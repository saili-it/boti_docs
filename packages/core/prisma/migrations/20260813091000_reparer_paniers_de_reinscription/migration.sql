-- Les réinscriptions nées d'une décision de fin d'année partaient à la finance
-- AVEC UN PANIER VIDE.
--
-- `inscriptionService.create()` attache les services obligatoires du niveau ;
-- `endOfYearService.decide()` ne le faisait pas. Une réinscription arrivait
-- donc à la validation sans une seule ligne, et la facture générée aurait été
-- vide — sans que rien ne le signale, puisqu'une facture à 0 DH est une facture
-- valide.
--
-- Le code est corrigé. Cette migration rattrape les dossiers déjà créés.
--
-- Deux garde-fous délibérés :
--
--   `status = 'pending_validation'` — on ne touche QUE les dossiers pas encore
--   validés. Une inscription déjà facturée a des lignes de facture figées à son
--   prix ; lui ajouter des services après coup ferait diverger le panier de la
--   facture, et c'est la facture qui fait foi.
--
--   `ON CONFLICT DO NOTHING` — un dossier partiellement complété à la main
--   garde ce qu'un humain y a mis.

INSERT INTO "inscription_services" ("id", "inscriptionId", "serviceId", "obligatoire", "createdAt")
SELECT
  -- Prisma génère des cuid ; ici l'id doit seulement être unique et stable.
  'rep_' || substr(md5(i."id" || g."serviceId"), 1, 20),
  i."id",
  g."serviceId",
  TRUE,
  NOW()
FROM "inscriptions" i
JOIN "end_of_year_decisions" d ON d."inscriptionId" = i."id"
JOIN "grille_tarifs" g
  ON g."levelId"  = i."levelId"
 AND g."schoolId" = i."schoolId"
 AND g."obligatoire" = TRUE
WHERE i."status" = 'pending_validation'
  AND NOT EXISTS (
    SELECT 1 FROM "inscription_services" s WHERE s."inscriptionId" = i."id"
  )
ON CONFLICT ("inscriptionId", "serviceId") DO NOTHING;
