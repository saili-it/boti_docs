-- Periods become per-cycle: each cycle picks 2 semestres or 3 trimestres.
-- PeriodTemplate (per école, cycle) + its slots replace the single, 2-semester
-- SemesterTemplate. Period rows gain a `cycle` dimension.

-- New template tables.
CREATE TABLE "period_templates" (
    "id"        TEXT NOT NULL,
    "schoolId"  TEXT NOT NULL,
    "cycle"     TEXT NOT NULL,
    "type"      TEXT NOT NULL DEFAULT 'Semestre',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "period_templates_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "period_templates_schoolId_idx" ON "period_templates"("schoolId");
CREATE UNIQUE INDEX "period_templates_schoolId_cycle_key" ON "period_templates"("schoolId", "cycle");
ALTER TABLE "period_templates" ADD CONSTRAINT "period_templates_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "period_template_slots" (
    "id"         TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "order"      INTEGER NOT NULL,
    "startDay"   INTEGER NOT NULL,
    "startMonth" INTEGER NOT NULL,
    "endDay"     INTEGER NOT NULL,
    "endMonth"   INTEGER NOT NULL,
    CONSTRAINT "period_template_slots_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "period_template_slots_templateId_idx" ON "period_template_slots"("templateId");
CREATE UNIQUE INDEX "period_template_slots_templateId_order_key" ON "period_template_slots"("templateId", "order");
ALTER TABLE "period_template_slots" ADD CONSTRAINT "period_template_slots_templateId_fkey"
    FOREIGN KEY ("templateId") REFERENCES "period_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Period rows are DERIVED (regenerated from templates on next access), so wipe
-- them and rebuild the shape with the new (année, cycle, order) uniqueness.
DELETE FROM "periods";
DROP INDEX "periods_academicYearId_order_key";
ALTER TABLE "periods" ADD COLUMN "cycle" TEXT NOT NULL DEFAULT 'Primaire';
ALTER TABLE "periods" ALTER COLUMN "cycle" DROP DEFAULT;
CREATE UNIQUE INDEX "periods_academicYearId_cycle_order_key" ON "periods"("academicYearId", "cycle", "order");

-- The old single-template table is gone.
DROP TABLE "semester_templates";
