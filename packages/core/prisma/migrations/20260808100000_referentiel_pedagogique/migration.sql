-- Référentiel pédagogique : les matières, et qui les enseigne à qui.
--
-- Purement additive : deux tables neuves, aucune colonne touchée ailleurs.
-- Rien ici ne peut déplacer une donnée existante.
--
-- POURQUOI MAINTENANT. Le module Absences décide que l'enseignant fait l'appel
-- de SA classe. Rien dans le produit ne dit laquelle est la sienne : `classes`
-- n'a pas d'enseignant, `employees` n'a pas de classe. Sans ce lien,
-- `attendance:write` — déjà détenu par huit rôles — donnerait toutes les
-- classes de l'école à tout le monde.
--
-- La table `subjects` avait été créée par 0_init puis supprimée par
-- 20260717150000_drop_unused_skeleton_tables, dont le commentaire annonçait que
-- le futur module pédagogique définirait son propre schéma « quand il serait
-- vraiment construit ». La voici, avec le sien : portée par école ET par
-- niveau, ce que l'ancienne n'était pas.

CREATE TABLE "subjects" (
    "id"          TEXT NOT NULL,
    "schoolId"    TEXT NOT NULL,
    "levelId"     TEXT NOT NULL,
    "code"        TEXT NOT NULL,
    "labelFr"     TEXT NOT NULL,
    "labelAr"     TEXT,
    "labelMassar" TEXT,
    "order"       INTEGER NOT NULL DEFAULT 0,
    "isActive"    BOOLEAN NOT NULL DEFAULT true,
    "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"   TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subjects_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "teaching_assignments" (
    "id"             TEXT NOT NULL,
    "schoolId"       TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "employeeId"     TEXT NOT NULL,
    "classId"        TEXT NOT NULL,
    "subjectId"      TEXT,
    "isTitulaire"    BOOLEAN NOT NULL DEFAULT false,
    "weeklyHours"    DECIMAL(4,1),
    "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"      TIMESTAMP(3) NOT NULL,

    CONSTRAINT "teaching_assignments_pkey" PRIMARY KEY ("id")
);

-- Une matière par (école, niveau, code). Le code traverse les niveaux — c'est
-- lui qui regroupe l'arabe du CP et celui du CE1 dans un rapport d'école.
CREATE UNIQUE INDEX "subjects_schoolId_levelId_code_key" ON "subjects"("schoolId", "levelId", "code");
CREATE INDEX "subjects_schoolId_levelId_order_idx" ON "subjects"("schoolId", "levelId", "order");

CREATE UNIQUE INDEX "teaching_assignments_classId_employeeId_subjectId_key"
  ON "teaching_assignments"("classId", "employeeId", "subjectId");
CREATE INDEX "teaching_assignments_schoolId_academicYearId_idx"
  ON "teaching_assignments"("schoolId", "academicYearId");
-- « Quelles classes cet enseignant a-t-il le droit d'ouvrir ? » — la requête
-- que fait chaque appel, sur chaque écran de saisie.
CREATE INDEX "teaching_assignments_employeeId_academicYearId_idx"
  ON "teaching_assignments"("employeeId", "academicYearId");
CREATE INDEX "teaching_assignments_classId_idx" ON "teaching_assignments"("classId");

-- L'INDEX QUE PRISMA NE SAIT PAS ÉCRIRE.
--
-- Postgres traite les NULL comme DISTINCTS dans un index unique : la contrainte
-- (classId, employeeId, subjectId) ci-dessus n'empêche donc pas d'enregistrer
-- DEUX fois le même titulaire sur la même classe, puisque subjectId y est NULL
-- les deux fois. Un index partiel ferme le trou.
CREATE UNIQUE INDEX "teaching_assignments_titulaire_unique"
  ON "teaching_assignments"("classId", "employeeId")
  WHERE "subjectId" IS NULL;

ALTER TABLE "subjects" ADD CONSTRAINT "subjects_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "subjects" ADD CONSTRAINT "subjects_levelId_fkey"
  FOREIGN KEY ("levelId") REFERENCES "levels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "teaching_assignments" ADD CONSTRAINT "teaching_assignments_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "teaching_assignments" ADD CONSTRAINT "teaching_assignments_academicYearId_fkey"
  FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "teaching_assignments" ADD CONSTRAINT "teaching_assignments_employeeId_fkey"
  FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- CASCADE sur la classe, et c'est l'INVERSE du choix que fera la feuille
-- d'appel : une affectation à une classe supprimée ne veut rien dire, alors
-- qu'une absence qu'on y a saisie reste de l'histoire.
ALTER TABLE "teaching_assignments" ADD CONSTRAINT "teaching_assignments_classId_fkey"
  FOREIGN KEY ("classId") REFERENCES "classes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- SetNull : supprimer une matière du référentiel ne doit pas effacer le fait
-- que cette personne enseigne à cette classe.
ALTER TABLE "teaching_assignments" ADD CONSTRAINT "teaching_assignments_subjectId_fkey"
  FOREIGN KEY ("subjectId") REFERENCES "subjects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
