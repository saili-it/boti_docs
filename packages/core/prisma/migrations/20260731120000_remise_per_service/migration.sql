-- A remise is granted PER SERVICE, so the same motif may appear several times on
-- one dossier — once per service it reduces.
--
-- Before: (inscriptionId, discountId) was unique, i.e. a catalogue remise could
-- be granted to a dossier exactly once. That was fine while finance ticked
-- remises for the whole facture, but the picker is now service by service:
-- "frais d'inscription → remise A, transport → remise B, restaurant → remise A"
-- needs two rows for A.
--
-- After: the target is part of the key. NULLs stay distinct in Postgres, so two
-- untargeted rows for the same remise are not blocked here — remiseService.resolve
-- dedupes on (discountId, serviceId) before writing, which covers that case.
--
-- No data changes: every existing row keeps its (inscriptionId, discountId) pair,
-- which is still unique under the wider key.

DROP INDEX IF EXISTS "inscription_discounts_inscriptionId_discountId_key";

CREATE UNIQUE INDEX "inscription_discounts_inscriptionId_discountId_serviceId_key"
  ON "inscription_discounts"("inscriptionId", "discountId", "serviceId");
