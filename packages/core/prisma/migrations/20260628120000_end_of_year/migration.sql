-- Gestion de fin d'année: per-student decision (passe/redouble/départ/pending) +
-- exit documents handed over on départ. Plus a category on DocumentType so exit
-- documents ("sortie") can be configured separately from inscription pièces.

-- DocumentType category (inscription | sortie)
ALTER TABLE "document_types" ADD COLUMN "category" TEXT NOT NULL DEFAULT 'inscription';

-- CreateTable
CREATE TABLE "end_of_year_decisions" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "fromYearId" TEXT NOT NULL,
    "toYearId" TEXT,
    "decision" TEXT NOT NULL DEFAULT 'pending',
    "motif" TEXT,
    "inscriptionId" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "end_of_year_decisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_exit_documents" (
    "id" TEXT NOT NULL,
    "decisionId" TEXT NOT NULL,
    "documentTypeId" TEXT NOT NULL,
    "handedOver" BOOLEAN NOT NULL DEFAULT false,
    "objectKey" TEXT,
    "fileName" TEXT,
    "handedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_exit_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "end_of_year_decisions_inscriptionId_key" ON "end_of_year_decisions"("inscriptionId");
CREATE INDEX "end_of_year_decisions_schoolId_fromYearId_decision_idx" ON "end_of_year_decisions"("schoolId", "fromYearId", "decision");
CREATE UNIQUE INDEX "end_of_year_decisions_studentId_fromYearId_key" ON "end_of_year_decisions"("studentId", "fromYearId");
CREATE INDEX "student_exit_documents_decisionId_idx" ON "student_exit_documents"("decisionId");
CREATE UNIQUE INDEX "student_exit_documents_decisionId_documentTypeId_key" ON "student_exit_documents"("decisionId", "documentTypeId");

-- AddForeignKey
ALTER TABLE "end_of_year_decisions" ADD CONSTRAINT "end_of_year_decisions_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "end_of_year_decisions" ADD CONSTRAINT "end_of_year_decisions_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "end_of_year_decisions" ADD CONSTRAINT "end_of_year_decisions_fromYearId_fkey" FOREIGN KEY ("fromYearId") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "end_of_year_decisions" ADD CONSTRAINT "end_of_year_decisions_toYearId_fkey" FOREIGN KEY ("toYearId") REFERENCES "academic_years"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "end_of_year_decisions" ADD CONSTRAINT "end_of_year_decisions_inscriptionId_fkey" FOREIGN KEY ("inscriptionId") REFERENCES "inscriptions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "student_exit_documents" ADD CONSTRAINT "student_exit_documents_decisionId_fkey" FOREIGN KEY ("decisionId") REFERENCES "end_of_year_decisions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "student_exit_documents" ADD CONSTRAINT "student_exit_documents_documentTypeId_fkey" FOREIGN KEY ("documentTypeId") REFERENCES "document_types"("id") ON DELETE CASCADE ON UPDATE CASCADE;
