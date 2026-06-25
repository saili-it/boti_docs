-- A label ("2025/2026") is unique per établissement, so the academic year can be
-- auto-created/upserted without duplicates.
CREATE UNIQUE INDEX "academic_years_schoolId_label_key" ON "academic_years"("schoolId", "label");
