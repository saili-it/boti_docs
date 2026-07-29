-- Link a dossier to the remise catalogue (Tarification → Remises).
--
-- Until now the Discount table was write-only: the director configured remises
-- there, but the finance clerk retyped the value and the motif by hand on the
-- facture screen. This FK makes a catalogue remise selectable and countable.
--
-- Nullable + ON DELETE SET NULL on purpose:
--   - existing dossiers keep their hand-typed remise (discountId stays NULL);
--   - a one-off "remise négociée" is still allowed with no catalogue row;
--   - deleting a remise from the catalogue must never delete dossiers. The amount
--     actually billed survives in inscriptions.discountValue/Type/Reason, which
--     are a snapshot taken at facture generation.

ALTER TABLE "inscriptions" ADD COLUMN "discountId" TEXT;

CREATE INDEX "inscriptions_discountId_idx" ON "inscriptions"("discountId");

ALTER TABLE "inscriptions"
  ADD CONSTRAINT "inscriptions_discountId_fkey"
  FOREIGN KEY ("discountId") REFERENCES "discounts"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
