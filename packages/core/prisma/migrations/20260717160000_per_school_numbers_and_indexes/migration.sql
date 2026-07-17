-- 1) Facture/receipt numbers are sequenced PER ÉCOLE (FAC-2026-0001 restarts
--    for each school), but the unique index was GLOBAL — the first facture of a
--    second école would collide and roll back. Scope uniqueness to the école.
DROP INDEX "factures_number_key";
CREATE UNIQUE INDEX "factures_schoolId_number_key" ON "factures"("schoolId", "number");

DROP INDEX "receipts_number_key";
CREATE UNIQUE INDEX "receipts_schoolId_number_key" ON "receipts"("schoolId", "number");

-- Matricules were sequenced per école but had no constraint at all.
-- (NULLs are exempt from Postgres unique indexes, so pending dossiers are fine.)
CREATE UNIQUE INDEX "inscriptions_schoolId_matricule_key" ON "inscriptions"("schoolId", "matricule");

-- 2) Missing schoolId indexes on hot multi-tenant tables (Postgres does not
--    index FK columns automatically).
CREATE INDEX "students_schoolId_idx" ON "students"("schoolId");
CREATE INDEX "classes_schoolId_idx" ON "classes"("schoolId");
CREATE INDEX "sites_schoolId_idx" ON "sites"("schoolId");
