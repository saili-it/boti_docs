-- Semester schedule defined once per établissement (SemesterTemplate). Période
-- rows are generated from it per année, so périodes are no longer per-cycle nor
-- entered by hand. See module_01 §D.

-- AlterTable: périodes are template-generated; drop the per-cycle field.
ALTER TABLE "periods" DROP COLUMN "cycle";

-- CreateTable
CREATE TABLE "semester_templates" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "s1StartDay" INTEGER NOT NULL DEFAULT 1,
    "s1StartMonth" INTEGER NOT NULL DEFAULT 9,
    "s1EndDay" INTEGER NOT NULL DEFAULT 31,
    "s1EndMonth" INTEGER NOT NULL DEFAULT 1,
    "s2StartDay" INTEGER NOT NULL DEFAULT 1,
    "s2StartMonth" INTEGER NOT NULL DEFAULT 2,
    "s2EndDay" INTEGER NOT NULL DEFAULT 30,
    "s2EndMonth" INTEGER NOT NULL DEFAULT 6,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "semester_templates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "semester_templates_schoolId_key" ON "semester_templates"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "periods_academicYearId_order_key" ON "periods"("academicYearId", "order");

-- AddForeignKey
ALTER TABLE "semester_templates" ADD CONSTRAINT "semester_templates_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
