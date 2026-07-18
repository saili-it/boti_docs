-- Per-school academic-year calendar (day+month pattern). Academic years are
-- generated automatically from it — the admin sets the pattern once instead of
-- creating each year by hand. Default 01 September → 30 June.
ALTER TABLE "schools" ADD COLUMN "yearStartDay"   INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "schools" ADD COLUMN "yearStartMonth" INTEGER NOT NULL DEFAULT 9;
ALTER TABLE "schools" ADD COLUMN "yearEndDay"     INTEGER NOT NULL DEFAULT 30;
ALTER TABLE "schools" ADD COLUMN "yearEndMonth"   INTEGER NOT NULL DEFAULT 6;
