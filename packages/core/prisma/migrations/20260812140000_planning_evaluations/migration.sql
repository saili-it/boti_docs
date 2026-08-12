-- Le planning des évaluations : QUAND aura lieu ce que la programmation a
-- seulement compté.
--
-- La table programmation_evaluations déclare « CE1, trimestre 1, Arabe : 4
-- contrôles continus, coefficient 1 ».
-- Ici on pose les DATES, classe par classe. Le quota n'est PAS recopié : il se
-- relit à la programmation, sinon la modifier laisserait des plannings qui
-- comptent faux.
--
-- Un circuit de validation, le seul du module pédagogique — l'appel n'en a pas.
-- Le danger n'est pas qu'un professeur invente un contrôle, c'est que la classe
-- en subisse trois le même mardi : aucun des trois professeurs ne peut le voir
-- depuis sa matière, seul celui qui regarde la semaine de la classe le peut.
--
-- Les libellés sont recopiés (classe, unité, enseignant) et les liens en SET
-- NULL : supprimer une classe ne doit pas effacer l'historique de ses épreuves.
--
-- La charge d'évaluation (max par jour, par semaine) rejoint les autres règles
-- d'école. NULLES par défaut : une école qui n'a rien choisi ne doit pas se voir
-- imposer un chiffre qu'elle n'a jamais écrit.

-- AlterTable
ALTER TABLE "schools" ADD COLUMN     "maxEvaluationsPerDay" INTEGER,
ADD COLUMN     "maxEvaluationsPerWeek" INTEGER;

-- CreateTable
CREATE TABLE "evaluations" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "classId" TEXT,
    "classLabel" TEXT NOT NULL,
    "uniteId" TEXT,
    "uniteLabel" TEXT NOT NULL,
    "uniteColorBg" TEXT,
    "periodId" TEXT,
    "kind" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "startTime" TEXT,
    "duration" INTEGER,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "state" TEXT NOT NULL DEFAULT 'proposed',
    "teacherId" TEXT,
    "teacherLabel" TEXT,
    "decidedById" TEXT,
    "decidedByLabel" TEXT,
    "decidedAt" TIMESTAMP(3),
    "decisionNote" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "evaluations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "evaluations_schoolId_academicYearId_classId_date_idx" ON "evaluations"("schoolId", "academicYearId", "classId", "date");

-- CreateIndex
CREATE INDEX "evaluations_schoolId_academicYearId_state_date_idx" ON "evaluations"("schoolId", "academicYearId", "state", "date");

-- CreateIndex
CREATE INDEX "evaluations_schoolId_teacherId_date_idx" ON "evaluations"("schoolId", "teacherId", "date");

-- AddForeignKey
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_classId_fkey" FOREIGN KEY ("classId") REFERENCES "classes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_uniteId_fkey" FOREIGN KEY ("uniteId") REFERENCES "unites"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE CASCADE;
