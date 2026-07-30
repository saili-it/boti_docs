-- Catalogue-level service targeting for a remise.
--
--   discounts.defaultServiceId
--     Which service the remise reduces, chosen once when the remise is created
--     in Tarification → Remises. NULL (the default, and every existing row)
--     means the whole eligible base — exactly what every remise did before, so
--     nothing changes for current data.
--
--     It only SEEDS the grant: InscriptionDiscount.serviceId is still the
--     authority for a given dossier, and may override it.
--
-- ON DELETE RESTRICT rather than SET NULL: silently widening a "remise
-- transport" back to the whole base would let it reduce the scolarité. Deleting
-- a targeted service is refused until the remise is retargeted or removed.

ALTER TABLE "discounts" ADD COLUMN "defaultServiceId" TEXT;

CREATE INDEX "discounts_defaultServiceId_idx" ON "discounts"("defaultServiceId");

ALTER TABLE "discounts"
  ADD CONSTRAINT "discounts_defaultServiceId_fkey"
  FOREIGN KEY ("defaultServiceId") REFERENCES "services"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
