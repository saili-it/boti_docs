-- Échéancier: the monthly scolarité, tracked separately from the facture.
--
-- Until now the facture billed only the 1er/dernier mois of scolarité and there
-- was no way to record the rest of the year. These three tables add it:
--
--   echeances            one row per month owed by a dossier
--   encaissements        a cash movement settling scolarité (ENC-2026-0001)
--   echeance_allocations how much of an encaissement went to which month
--
-- The allocation table is what lets ONE payment cover 3/6/12 months, and one
-- month be settled by two payments, without either side having to guess.
--
-- Purely additive: no existing table or row is touched. Échéanciers are
-- generated lazily on first read, so existing dossiers pick one up too.

CREATE TABLE "echeances" (
    "id"            TEXT NOT NULL,
    "schoolId"      TEXT NOT NULL,
    "inscriptionId" TEXT NOT NULL,
    "period"        TIMESTAMP(3) NOT NULL,
    "label"         TEXT NOT NULL,
    "amount"        DECIMAL(10,2) NOT NULL DEFAULT 0,
    "paidAmount"    DECIMAL(10,2) NOT NULL DEFAULT 0,
    "status"        TEXT NOT NULL DEFAULT 'pending',
    "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"     TIMESTAMP(3) NOT NULL,

    CONSTRAINT "echeances_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "encaissements" (
    "id"            TEXT NOT NULL,
    "schoolId"      TEXT NOT NULL,
    "inscriptionId" TEXT NOT NULL,
    "number"        TEXT NOT NULL,
    "amount"        DECIMAL(10,2) NOT NULL,
    "method"        TEXT NOT NULL DEFAULT 'cash',
    "reference"     TEXT,
    "paidAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note"          TEXT,
    "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "encaissements_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "echeance_allocations" (
    "id"             TEXT NOT NULL,
    "encaissementId" TEXT NOT NULL,
    "echeanceId"     TEXT NOT NULL,
    "amount"         DECIMAL(10,2) NOT NULL,

    CONSTRAINT "echeance_allocations_pkey" PRIMARY KEY ("id")
);

-- One échéance per (dossier, mois): this is what makes generation idempotent,
-- so re-reading an échéancier only ever fills gaps.
CREATE UNIQUE INDEX "echeances_inscriptionId_period_key" ON "echeances"("inscriptionId", "period");
CREATE INDEX "echeances_schoolId_status_idx" ON "echeances"("schoolId", "status");

CREATE UNIQUE INDEX "encaissements_schoolId_number_key" ON "encaissements"("schoolId", "number");
CREATE INDEX "encaissements_schoolId_paidAt_idx" ON "encaissements"("schoolId", "paidAt");
CREATE INDEX "encaissements_inscriptionId_idx" ON "encaissements"("inscriptionId");

CREATE UNIQUE INDEX "echeance_allocations_encaissementId_echeanceId_key" ON "echeance_allocations"("encaissementId", "echeanceId");
CREATE INDEX "echeance_allocations_echeanceId_idx" ON "echeance_allocations"("echeanceId");

ALTER TABLE "echeances" ADD CONSTRAINT "echeances_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "echeances" ADD CONSTRAINT "echeances_inscriptionId_fkey"
    FOREIGN KEY ("inscriptionId") REFERENCES "inscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "encaissements" ADD CONSTRAINT "encaissements_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "encaissements" ADD CONSTRAINT "encaissements_inscriptionId_fkey"
    FOREIGN KEY ("inscriptionId") REFERENCES "inscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Deleting an encaissement gives its money back to the months it had settled,
-- so its allocations must go with it.
ALTER TABLE "echeance_allocations" ADD CONSTRAINT "echeance_allocations_encaissementId_fkey"
    FOREIGN KEY ("encaissementId") REFERENCES "encaissements"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "echeance_allocations" ADD CONSTRAINT "echeance_allocations_echeanceId_fkey"
    FOREIGN KEY ("echeanceId") REFERENCES "echeances"("id") ON DELETE CASCADE ON UPDATE CASCADE;
