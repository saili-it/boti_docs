-- Périodes: optional cycle (null = applies to all cycles), default type Semestre.
ALTER TABLE "periods" ADD COLUMN     "cycle" TEXT,
ALTER COLUMN "type" SET DEFAULT 'Semestre';

-- CreateIndex
CREATE INDEX "periods_academicYearId_idx" ON "periods"("academicYearId");
