-- Planification: enrollment objectives (targets) per niveau per année scolaire.
-- See docs/modules/module_01_foundation.md §5.4.

-- CreateTable
CREATE TABLE "enrollment_objectives" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "levelId" TEXT NOT NULL,
    "targetClasses" INTEGER NOT NULL DEFAULT 0,
    "targetAvgPerClass" INTEGER NOT NULL DEFAULT 0,
    "targetHeadcount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "enrollment_objectives_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "enrollment_objectives_academicYearId_idx" ON "enrollment_objectives"("academicYearId");

-- CreateIndex
CREATE UNIQUE INDEX "enrollment_objectives_schoolId_academicYearId_levelId_key" ON "enrollment_objectives"("schoolId", "academicYearId", "levelId");

-- AddForeignKey
ALTER TABLE "enrollment_objectives" ADD CONSTRAINT "enrollment_objectives_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollment_objectives" ADD CONSTRAINT "enrollment_objectives_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollment_objectives" ADD CONSTRAINT "enrollment_objectives_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES "levels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
