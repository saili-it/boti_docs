-- Prospect becomes the family admission file: it carries a secretary note
-- (visible to finance), a lifecycle status, and its students (ProspectStudent),
-- each with a desired niveau/année, an admission decision and its admission test.
-- On "Valider tous" each ProspectStudent is converted into an Inscription.

ALTER TABLE "prospects" ADD COLUMN "note" TEXT;
ALTER TABLE "prospects" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'nouveau';

-- A test attempt now belongs to EITHER an inscription (legacy) or a prospect student.
ALTER TABLE "test_attempts" ADD COLUMN "prospectStudentId" TEXT;
ALTER TABLE "test_attempts" ALTER COLUMN "inscriptionId" DROP NOT NULL;

CREATE TABLE "prospect_students" (
    "id" TEXT NOT NULL,
    "prospectId" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "firstNameAr" TEXT,
    "lastNameAr" TEXT,
    "gender" TEXT,
    "dateOfBirth" TIMESTAMP(3),
    "birthPlace" TEXT,
    "masarCode" TEXT,
    "academicYearId" TEXT NOT NULL,
    "levelId" TEXT NOT NULL,
    "admissionResult" TEXT NOT NULL DEFAULT 'pending',
    "inscriptionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "prospect_students_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "prospect_students_inscriptionId_key" ON "prospect_students"("inscriptionId");
CREATE INDEX "prospect_students_prospectId_idx" ON "prospect_students"("prospectId");
CREATE INDEX "test_attempts_prospectStudentId_idx" ON "test_attempts"("prospectStudentId");

ALTER TABLE "test_attempts" ADD CONSTRAINT "test_attempts_prospectStudentId_fkey" FOREIGN KEY ("prospectStudentId") REFERENCES "prospect_students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prospect_students" ADD CONSTRAINT "prospect_students_prospectId_fkey" FOREIGN KEY ("prospectId") REFERENCES "prospects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prospect_students" ADD CONSTRAINT "prospect_students_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prospect_students" ADD CONSTRAINT "prospect_students_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES "levels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "prospect_students" ADD CONSTRAINT "prospect_students_inscriptionId_fkey" FOREIGN KEY ("inscriptionId") REFERENCES "inscriptions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
