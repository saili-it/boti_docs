-- Le référentiel pédagogique prend sa vraie forme : trois niveaux.
--
--   Discipline  « Matières littéraires »   — la famille
--   Unité       « Français »               — ce que l'emploi du temps colore
--   Matière     « Dictée/orthographe »     — ce qui reçoit une note
--
-- La première version aplatissait tout sur une seule table portée par un
-- niveau. C'était faux sur deux points : l'emploi du temps colore une UNITÉ
-- alors que les notes se saisissent par MATIÈRE — les fusionner impose de
-- choisir entre une grille illisible et un bulletin sans détail — et le
-- catalogue est celui de l'ÉCOLE, pas d'un niveau. Ce qui est propre à un
-- niveau, c'est le programme, et il appartient aux Évaluations.
--
-- `subjects` est REMODELÉE et non migrée : elle est vide (0 ligne), la
-- fonctionnalité n'ayant jamais été mise entre les mains de personne. Convertir
-- des colonnes pour zéro ligne aurait coûté du code de migration que personne
-- ne pourra jamais relire utilement.

CREATE TABLE "disciplines" (
    "id"        TEXT NOT NULL,
    "schoolId"  TEXT NOT NULL,
    "label"     TEXT NOT NULL,
    "order"     INTEGER NOT NULL DEFAULT 0,
    "isActive"  BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "disciplines_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "unites" (
    "id"           TEXT NOT NULL,
    "schoolId"     TEXT NOT NULL,
    "disciplineId" TEXT,
    "labelFr"      TEXT NOT NULL,
    "labelAr"      TEXT,
    "labelMassar"  TEXT,
    "isRtl"        BOOLEAN NOT NULL DEFAULT false,
    -- Deux couleurs et pas une : un fond sombre demande un texte clair, et un
    -- contraste laissé au hasard rend l'emploi du temps illisible.
    "colorBg"      TEXT,
    "colorText"    TEXT,
    "logo"         TEXT,
    "order"        INTEGER NOT NULL DEFAULT 0,
    "isActive"     BOOLEAN NOT NULL DEFAULT true,
    "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"    TIMESTAMP(3) NOT NULL,

    CONSTRAINT "unites_pkey" PRIMARY KEY ("id")
);

-- Les affectations pointent sur les matières : on détache avant de remodeler.
ALTER TABLE "teaching_assignments" DROP CONSTRAINT IF EXISTS "teaching_assignments_subjectId_fkey";
DROP TABLE "subjects";

CREATE TABLE "subjects" (
    "id"           TEXT NOT NULL,
    "schoolId"     TEXT NOT NULL,
    "uniteId"      TEXT NOT NULL,
    -- Le numéro que l'école manipule et écrit sur ses documents papier. Il ne
    -- se réutilise pas : le voir changer parce qu'une matière a été supprimée
    -- serait pire que de laisser un trou dans la suite.
    "ref"          INTEGER NOT NULL,
    "labelFr"      TEXT NOT NULL,
    "labelAr"      TEXT,
    "labelMassar"  TEXT,
    -- La matière qui porte le nom de son unité — « Français » dans l'unité
    -- Français — par opposition à ses composantes (dictée, lecture…).
    "isPrincipale" BOOLEAN NOT NULL DEFAULT false,
    "order"        INTEGER NOT NULL DEFAULT 0,
    "isActive"     BOOLEAN NOT NULL DEFAULT true,
    "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"    TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subjects_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "disciplines_schoolId_label_key" ON "disciplines"("schoolId", "label");
CREATE INDEX "disciplines_schoolId_order_idx" ON "disciplines"("schoolId", "order");

CREATE UNIQUE INDEX "unites_schoolId_labelFr_key" ON "unites"("schoolId", "labelFr");
CREATE INDEX "unites_schoolId_order_idx" ON "unites"("schoolId", "order");

CREATE UNIQUE INDEX "subjects_schoolId_ref_key" ON "subjects"("schoolId", "ref");
CREATE UNIQUE INDEX "subjects_schoolId_uniteId_labelFr_key" ON "subjects"("schoolId", "uniteId", "labelFr");
CREATE INDEX "subjects_schoolId_uniteId_order_idx" ON "subjects"("schoolId", "uniteId", "order");

ALTER TABLE "disciplines" ADD CONSTRAINT "disciplines_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "unites" ADD CONSTRAINT "unites_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- SetNull : supprimer une famille ne doit pas emporter les unités qu'elle
-- regroupait, seulement les laisser sans famille.
ALTER TABLE "unites" ADD CONSTRAINT "unites_disciplineId_fkey"
  FOREIGN KEY ("disciplineId") REFERENCES "disciplines"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "subjects" ADD CONSTRAINT "subjects_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- Cascade : une matière sans unité n'existe pas. Supprimer une unité emporte
-- ses composantes, ce que l'écran annonce avant de le faire.
ALTER TABLE "subjects" ADD CONSTRAINT "subjects_uniteId_fkey"
  FOREIGN KEY ("uniteId") REFERENCES "unites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "teaching_assignments" ADD CONSTRAINT "teaching_assignments_subjectId_fkey"
  FOREIGN KEY ("subjectId") REFERENCES "subjects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Les sept familles usuelles, sur chaque établissement.
--
-- Semées plutôt que laissées vides : ce sont les mêmes dans toutes les écoles
-- marocaines, et faire retaper sept lignes identiques à chacune est du travail
-- qu'on lui impose sans rien lui apprendre. Elles restent modifiables et
-- désactivables — c'est un point de départ, pas une contrainte.
INSERT INTO "disciplines" ("id", "schoolId", "label", "order", "isActive", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, s."id", v.label, v.ord, true, now(), now()
FROM "schools" s
CROSS JOIN (VALUES
  ('Matières scientifiques', 1),
  ('Matières littéraires', 2),
  ('Matières artistiques', 3),
  ('Matières sportives', 4),
  ('Matières parascolaires', 5),
  ('Ingénierie', 6),
  ('Extra', 7)
) AS v(label, ord)
WHERE NOT EXISTS (
  SELECT 1 FROM "disciplines" d WHERE d."schoolId" = s."id" AND d."label" = v.label
);
