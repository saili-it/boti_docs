-- Enrollment becomes niveau-level: add required `levelId`, make `classId` nullable.
-- Affectation (assigning a section) is a separate, later step, so an enrolled
-- student may have classId = NULL. See docs/modules/module_01_foundation.md §C-critical.
-- (enrollments table is empty at this point, so the NOT NULL add is safe.)

-- DropIndex (old uniqueness was per-class)
DROP INDEX "enrollments_studentId_classId_academicYearId_key";

-- DropForeignKey (classId FK is recreated with ON DELETE SET NULL)
ALTER TABLE "enrollments" DROP CONSTRAINT "enrollments_classId_fkey";

-- AlterTable: add levelId, make classId nullable
ALTER TABLE "enrollments" ADD COLUMN "levelId" TEXT NOT NULL;
ALTER TABLE "enrollments" ALTER COLUMN "classId" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "enrollments_studentId_levelId_academicYearId_key" ON "enrollments"("studentId", "levelId", "academicYearId");
CREATE INDEX "enrollments_levelId_academicYearId_idx" ON "enrollments"("levelId", "academicYearId");
CREATE INDEX "enrollments_classId_idx" ON "enrollments"("classId");

-- AddForeignKey
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES "levels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_classId_fkey" FOREIGN KEY ("classId") REFERENCES "classes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
