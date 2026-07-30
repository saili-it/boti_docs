-- Several remises per dossier, each optionally targeting one service, and each
-- optionally coming back every month on the échéancier.
--
-- Before: an Inscription carried ONE remise, in five columns, applied once on
-- the inscription facture. A parent with a remise fratrie paid full price every
-- month afterwards.
--
-- After: inscription_discounts holds as many remises as the dossier was granted.
--   serviceId    null = the whole eligible base (the old behaviour), or one
--                service, so a "remise transport" cannot touch the scolarité.
--   recurrence   "facture" (the old behaviour) | "monthly" | "both".
--   startPeriod  the first month a recurring remise reduces — set to the first
--                month carrying no money, so granting one in January never
--                rewrites the months already paid.
--
-- Every existing remise is carried over as a single "facture" row, so no dossier
-- changes amount.

CREATE TABLE "inscription_discounts" (
    "id" TEXT NOT NULL,
    "inscriptionId" TEXT NOT NULL,
    "discountId" TEXT,
    "serviceId" TEXT,
    "label" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'percent',
    "value" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "tier" TEXT NOT NULL DEFAULT 'standard',
    "note" TEXT,
    "recurrence" TEXT NOT NULL DEFAULT 'facture',
    "startPeriod" TIMESTAMP(3),
    "endPeriod" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inscription_discounts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "inscription_discounts_inscriptionId_idx" ON "inscription_discounts"("inscriptionId");
CREATE INDEX "inscription_discounts_discountId_idx" ON "inscription_discounts"("discountId");
-- NULLs are distinct in Postgres, so this blocks granting the same CATALOGUE
-- remise twice while still allowing several remises négociées on one dossier.
CREATE UNIQUE INDEX "inscription_discounts_inscriptionId_discountId_key" ON "inscription_discounts"("inscriptionId", "discountId");

ALTER TABLE "inscription_discounts" ADD CONSTRAINT "inscription_discounts_inscriptionId_fkey"
    FOREIGN KEY ("inscriptionId") REFERENCES "inscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "inscription_discounts" ADD CONSTRAINT "inscription_discounts_discountId_fkey"
    FOREIGN KEY ("discountId") REFERENCES "discounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "inscription_discounts" ADD CONSTRAINT "inscription_discounts_serviceId_fkey"
    FOREIGN KEY ("serviceId") REFERENCES "services"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- When a remise applies, proposed to the clerk when granting it. Defaults to
-- "facture": every remise that exists today keeps behaving exactly as it does.
ALTER TABLE "discounts" ADD COLUMN "defaultRecurrence" TEXT NOT NULL DEFAULT 'facture';

-- ---------------------------------------------------------------- backfill --
-- One row per dossier that carried a remise. A dossier had at most one, so the
-- (inscriptionId, discountId) unique cannot be violated here.
--
-- `tier` comes from the catalogue row when there is one; a remise négociée is
-- standard, exactly as the services treated it before.
INSERT INTO "inscription_discounts" (
    "id", "inscriptionId", "discountId", "serviceId",
    "label", "type", "value", "tier", "note",
    "recurrence", "createdAt", "updatedAt"
)
SELECT
    gen_random_uuid()::text,
    i."id",
    i."discountId",
    NULL,
    COALESCE(i."discountReason", d."name", 'Remise'),
    COALESCE(i."discountType", 'percent'),
    COALESCE(i."discountValue", 0)::decimal(10,2),
    COALESCE(d."tier", 'standard'),
    i."discountNote",
    'facture',
    i."createdAt",
    CURRENT_TIMESTAMP
FROM "inscriptions" i
LEFT JOIN "discounts" d ON d."id" = i."discountId"
WHERE COALESCE(i."discountValue", 0) > 0;

-- The five columns are now dead: inscription_discounts is the source of truth.
DROP INDEX IF EXISTS "inscriptions_discountId_idx";
ALTER TABLE "inscriptions" DROP CONSTRAINT IF EXISTS "inscriptions_discountId_fkey";
ALTER TABLE "inscriptions" DROP COLUMN "discountId";
ALTER TABLE "inscriptions" DROP COLUMN "discountValue";
ALTER TABLE "inscriptions" DROP COLUMN "discountType";
ALTER TABLE "inscriptions" DROP COLUMN "discountReason";
ALTER TABLE "inscriptions" DROP COLUMN "discountNote";
