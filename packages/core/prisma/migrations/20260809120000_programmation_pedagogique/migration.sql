-- La programmation pédagogique — comment un niveau est noté, période par période.
--
-- La pièce qui manquait entre le référentiel (quelles matières existent) et les
-- bulletins (quelle note pour qui) : sans elle, un bulletin ne sait ni combien
-- de notes attendre, ni comment les pondérer.
--
-- PAR PÉRIODE, pas par « semestre » codé en dur : les périodes sont par CYCLE,
-- et un cycle à 2 semestres coexiste avec un cycle à 3 trimestres dans la même
-- école. Figer deux semestres aurait rendu la programmation impossible pour le
-- second.

CREATE TABLE "programmation_unites" (
  "id"             TEXT NOT NULL,
  "schoolId"       TEXT NOT NULL,
  "academicYearId" TEXT NOT NULL,
  "levelId"        TEXT NOT NULL,
  "periodId"       TEXT NOT NULL,
  "uniteId"        TEXT NOT NULL,
  "base"           INTEGER NOT NULL DEFAULT 10,
  "coefInterne"    DOUBLE PRECISION NOT NULL DEFAULT 1,
  "coefMassar"     DOUBLE PRECISION NOT NULL DEFAULT 1,
  "order"          INTEGER NOT NULL DEFAULT 0,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL,
  CONSTRAINT "programmation_unites_pkey" PRIMARY KEY ("id")
);
-- Une seule programmation par (niveau, période, unité) : deux lignes « Arabe »
-- pour le même semestre donneraient deux barèmes au même bulletin.
CREATE UNIQUE INDEX "programmation_unites_levelId_periodId_uniteId_key"
  ON "programmation_unites"("levelId", "periodId", "uniteId");
CREATE INDEX "programmation_unites_scope_idx"
  ON "programmation_unites"("schoolId", "academicYearId", "levelId", "periodId");

ALTER TABLE "programmation_unites" ADD CONSTRAINT "programmation_unites_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "programmation_unites" ADD CONSTRAINT "programmation_unites_academicYearId_fkey"
  FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "programmation_unites" ADD CONSTRAINT "programmation_unites_levelId_fkey"
  FOREIGN KEY ("levelId") REFERENCES "levels"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "programmation_unites" ADD CONSTRAINT "programmation_unites_periodId_fkey"
  FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "programmation_unites" ADD CONSTRAINT "programmation_unites_uniteId_fkey"
  FOREIGN KEY ("uniteId") REFERENCES "unites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Une LIGNE par type d'évaluation, pas des colonnes fixes : les types viennent
-- des `evaluationKinds` du niveau. Un niveau qui déclare « Examen Régional »
-- doit voir sa colonne apparaître sans migration.
CREATE TABLE "programmation_evaluations" (
  "id"                   TEXT NOT NULL,
  "programmationUniteId" TEXT NOT NULL,
  "kind"                 TEXT NOT NULL,
  "nombre"               INTEGER NOT NULL DEFAULT 0,
  "coef"                 DOUBLE PRECISION NOT NULL DEFAULT 1,
  CONSTRAINT "programmation_evaluations_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "programmation_evaluations_programmationUniteId_kind_key"
  ON "programmation_evaluations"("programmationUniteId", "kind");
ALTER TABLE "programmation_evaluations" ADD CONSTRAINT "programmation_evaluations_programmationUniteId_fkey"
  FOREIGN KEY ("programmationUniteId") REFERENCES "programmation_unites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Le détail d'une unité. Un INTERRUPTEUR par coefficient plutôt qu'un
-- coefficient à zéro : zéro et « non pris en compte » se ressemblent à
-- l'affichage mais pas au calcul, et une matière désactivée doit garder sa
-- valeur pour le jour où on la réactive.
CREATE TABLE "programmation_matieres" (
  "id"                   TEXT NOT NULL,
  "schoolId"             TEXT NOT NULL,
  "programmationUniteId" TEXT NOT NULL,
  "subjectId"            TEXT NOT NULL,
  "coefInterneActive"    BOOLEAN NOT NULL DEFAULT false,
  "coefInterne"          DOUBLE PRECISION NOT NULL DEFAULT 1,
  "coefMassarActive"     BOOLEAN NOT NULL DEFAULT false,
  "coefMassar"           DOUBLE PRECISION NOT NULL DEFAULT 1,
  "order"                INTEGER NOT NULL DEFAULT 0,
  "createdAt"            TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"            TIMESTAMP(3) NOT NULL,
  CONSTRAINT "programmation_matieres_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "programmation_matieres_programmationUniteId_subjectId_key"
  ON "programmation_matieres"("programmationUniteId", "subjectId");
CREATE INDEX "programmation_matieres_schoolId_subjectId_idx"
  ON "programmation_matieres"("schoolId", "subjectId");

ALTER TABLE "programmation_matieres" ADD CONSTRAINT "programmation_matieres_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "programmation_matieres" ADD CONSTRAINT "programmation_matieres_programmationUniteId_fkey"
  FOREIGN KEY ("programmationUniteId") REFERENCES "programmation_unites"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "programmation_matieres" ADD CONSTRAINT "programmation_matieres_subjectId_fkey"
  FOREIGN KEY ("subjectId") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
