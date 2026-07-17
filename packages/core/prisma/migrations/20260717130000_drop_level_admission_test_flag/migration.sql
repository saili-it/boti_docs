-- Drop the dead `admissionTest` flag: nothing ever read it. Whether a niveau
-- requires an admission test is derived from the existence of an active
-- TestTemplate for (école, niveau) — the single source of truth.
ALTER TABLE "levels" DROP COLUMN "admissionTest";
