-- Academic years gain a lifecycle status (derived from their dates) so a past
-- year can be archived (locked, read-only) — the basis for archiving a year.
-- reopenedAt is the admin override that temporarily unlocks an archived year.

ALTER TABLE "academic_years" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'active';
ALTER TABLE "academic_years" ADD COLUMN "reopenedAt" TIMESTAMP(3);

-- Backfill status from the dates.
UPDATE "academic_years" SET "status" = 'upcoming' WHERE "startDate" > NOW();
UPDATE "academic_years" SET "status" = 'active'   WHERE "startDate" <= NOW() AND "endDate" >= NOW();
UPDATE "academic_years" SET "status" = 'archived' WHERE "endDate" < NOW();
