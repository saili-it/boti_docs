-- Une note libre sur l'élève, et une pièce qu'on n'exige que de ceux qui
-- viennent d'ailleurs.
--
-- ---------------------------------------------------------------------------
-- LA NOTE
-- ---------------------------------------------------------------------------
-- Ce que la scolarité écrivait jusqu'ici dans le seul champ libre disponible —
-- `archiveReason` — ou nulle part : allergie, garde alternée, « ne repart
-- qu'avec sa grand-mère ». `archiveReason` justifie un ÉTAT et disparaît de la
-- lecture courante d'un élève actif ; ces phrases-là doivent rester visibles
-- tant que l'élève est là.
--
-- ---------------------------------------------------------------------------
-- LA PIÈCE CONDITIONNELLE
-- ---------------------------------------------------------------------------
-- Le certificat de radiation n'a de sens que pour un élève qui quitte un autre
-- établissement. Exigé de tous, il produisait la seule chose qu'une case
-- « obligatoire » ne doit jamais produire : un dossier signalé incomplet pour
-- une pièce qui n'existe pas — un enfant qui entre en PS n'a rien à radier.
-- L'équipe apprenait donc à ignorer le compteur de pièces manquantes, ce qui
-- désarme aussi l'alerte le jour où il manque un vrai acte de naissance.
--
-- On n'ajoute PAS un état à trois valeurs à `required` : ce booléen est lu à
-- plusieurs endroits, y compris pour les documents de sortie, et le réécrire
-- reviendrait à toucher au départ d'un élève pour régler une question
-- d'admission. Une seconde colonne dit à quelle CONDITION l'obligation
-- s'applique, et ne fait que la rétrécir.

ALTER TABLE "students" ADD COLUMN "note" TEXT;

ALTER TABLE "document_types" ADD COLUMN "requiredIf" TEXT;

-- La provenance recueillie DÈS le dossier de famille. La colonne existait déjà
-- sur l'inscription et sur l'élève, mais rien ne la remplissait : l'écran qui
-- ouvre une admission ne la demandait pas. Une condition portant sur une donnée
-- que personne ne saisit ne se déclenche jamais — la pièce n'aurait été
-- réclamée à personne, ce qui ressemble beaucoup à un réglage qui marche.
ALTER TABLE "prospect_students" ADD COLUMN "previousSchool" TEXT;

-- Reprise : là où l'école a déjà configuré un certificat de radiation ou de
-- départ, l'exigence existait — elle était simplement trop large. La rétrécir
-- ici évite de demander à chaque établissement de rouvrir ses paramètres pour
-- obtenir le comportement qu'il décrivait déjà.
--
-- Le filtre porte sur `required` : une pièce que l'école avait rendue
-- facultative le reste, la condition ne la réveille pas.
UPDATE "document_types"
SET "requiredIf" = 'previous_school'
WHERE "category" = 'inscription'
  AND "required" = true
  AND (
    "name" ILIKE '%radiation%'
    OR "name" ILIKE '%départ%'
    OR "name" ILIKE '%depart%'
  );
