-- One payment settling several children of the same family.
--
-- A parent with two élèves hands over one amount at the desk. The money cannot
-- live on a single row: an Echeance belongs to one dossier, and each child's
-- balance, échéancier and reçu have to stay individually correct. So a family
-- payment is stored as one Encaissement per child — the split is computed by
-- allocating the amount oldest-month-first ACROSS the family — and the rows are
-- tied together by a shared reference so the journal can show them as the single
-- operation they were.
--
-- Null on every existing row: they are all single-élève payments, which is what
-- a null familyRef means.

ALTER TABLE "encaissements" ADD COLUMN "familyRef" TEXT;

CREATE INDEX "encaissements_schoolId_familyRef_idx" ON "encaissements"("schoolId", "familyRef");
