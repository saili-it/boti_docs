-- Réinscription support: Inscriptions become typed ("new" | "reinscription").
-- studentId is no longer globally unique (a student is re-inscribed each année);
-- uniqueness is now per (student, année): at most one inscription per student/year.

-- DropIndex
DROP INDEX "inscriptions_studentId_key";

-- AlterTable
ALTER TABLE "inscriptions" ADD COLUMN     "type" TEXT NOT NULL DEFAULT 'new';

-- CreateIndex
CREATE UNIQUE INDEX "inscriptions_studentId_academicYearId_key" ON "inscriptions"("studentId", "academicYearId");
