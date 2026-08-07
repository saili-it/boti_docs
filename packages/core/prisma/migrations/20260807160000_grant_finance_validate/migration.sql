-- Accorder `finance:validate` à la direction, sur chaque établissement.
--
-- POURQUOI UNE MIGRATION ET PAS UN SIMPLE AJOUT AU CATALOGUE.
--
-- `DEFAULT_ROLE_PERMISSIONS` ne sert QU'AU SEED d'un établissement neuf ; à
-- l'exécution, la base fait foi. Ajouter une permission au code ne la donne donc
-- à personne sur les écoles déjà créées. C'est exactement ce qui venait de se
-- produire : l'onglet « À valider » et les boutons Valider / Annuler du journal
-- étaient réservés à `finance:validate`, que PERSONNE ne détenait — seul l'admin
-- passait, par son joker `*`. Une école aurait enregistré des chèques que sa
-- direction n'aurait pas pu constater.
--
-- La direction, et pas le comptable : celui qui reçoit le chèque au comptoir ne
-- doit pas être celui qui déclare qu'il est passé. C'est la séparation des
-- tâches habituelle en caisse, et c'est ce qui rend l'annulation traçable — un
-- motif signé par quelqu'un d'autre que le saisisseur.
--
-- `ON CONFLICT DO NOTHING` : la contrainte d'unicité porte sur
-- (roleId, schoolId, permission), donc rejouer la migration ne duplique rien.
INSERT INTO "role_permissions" ("id", "roleId", "schoolId", "permission")
SELECT
  'seed_fin_validate_' || substr(md5(r."id" || s."id"), 1, 20),
  r."id",
  s."id",
  'finance:validate'
FROM "roles" r
CROSS JOIN "schools" s
WHERE r."name" = 'direction'
ON CONFLICT DO NOTHING;
