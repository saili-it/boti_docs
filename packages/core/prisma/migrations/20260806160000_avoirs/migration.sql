-- Avoirs — notes de crédit.
--
-- ADDITIF. Deux tables neuves et deux colonnes à DEFAULT 0 : aucune ligne
-- existante ne change de valeur, donc cette migration ne peut pas déplacer un
-- solde. Les soldes ne bougeront que lorsqu'un avoir sera effectivement imputé.
--
-- POURQUOI UNE COLONNE SÉPARÉE plutôt qu'un Payment marqué :
-- syncReceipt recopie factures.paidAmount sur le reçu. Faire passer un avoir
-- par paidAmount ferait imprimer au parent un reçu affirmant un encaissement
-- que l'école n'a jamais reçu — et les rapports de recettes compteraient de
-- l'argent effacé comme du chiffre d'affaires. `paidAmount` garde donc son
-- sens (argent reçu) et le solde devient total − paidAmount − creditAmount.

CREATE TABLE "avoirs" (
  "id"              TEXT NOT NULL,
  "schoolId"        TEXT NOT NULL,
  "inscriptionId"   TEXT NOT NULL,
  "number"          TEXT NOT NULL,
  "motif"           TEXT NOT NULL DEFAULT 'annulation',
  "note"            TEXT,
  "amount"          DECIMAL(10,2) NOT NULL,
  "usedAmount"      DECIMAL(10,2) NOT NULL DEFAULT 0,
  "status"          TEXT NOT NULL DEFAULT 'issued',
  "issuedAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdByUserId" TEXT,
  "createdByLabel"  TEXT,
  "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"       TIMESTAMP(3) NOT NULL,
  CONSTRAINT "avoirs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "avoirs_schoolId_number_key" ON "avoirs"("schoolId", "number");
CREATE INDEX "avoirs_schoolId_issuedAt_idx" ON "avoirs"("schoolId", "issuedAt");
CREATE INDEX "avoirs_inscriptionId_idx" ON "avoirs"("inscriptionId");

ALTER TABLE "avoirs" ADD CONSTRAINT "avoirs_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "avoirs" ADD CONSTRAINT "avoirs_inscriptionId_fkey"
  FOREIGN KEY ("inscriptionId") REFERENCES "inscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- L'émetteur peut être supprimé sans emporter la trace : le nom est snapshoté.
ALTER TABLE "avoirs" ADD CONSTRAINT "avoirs_createdByUserId_fkey"
  FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "avoir_allocations" (
  "id"         TEXT NOT NULL,
  "avoirId"    TEXT NOT NULL,
  "kind"       TEXT NOT NULL,
  "factureId"  TEXT,
  "echeanceId" TEXT,
  "amount"     DECIMAL(10,2) NOT NULL,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "avoir_allocations_pkey" PRIMARY KEY ("id")
);

-- Une imputation par (avoir, cible) : rend l'application idempotente, comme
-- (encaissementId, echeanceId) l'est pour les encaissements.
CREATE UNIQUE INDEX "avoir_allocations_avoirId_factureId_key"
  ON "avoir_allocations"("avoirId", "factureId");
CREATE UNIQUE INDEX "avoir_allocations_avoirId_echeanceId_key"
  ON "avoir_allocations"("avoirId", "echeanceId");
CREATE INDEX "avoir_allocations_factureId_idx" ON "avoir_allocations"("factureId");
CREATE INDEX "avoir_allocations_echeanceId_idx" ON "avoir_allocations"("echeanceId");

ALTER TABLE "avoir_allocations" ADD CONSTRAINT "avoir_allocations_avoirId_fkey"
  FOREIGN KEY ("avoirId") REFERENCES "avoirs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "avoir_allocations" ADD CONSTRAINT "avoir_allocations_factureId_fkey"
  FOREIGN KEY ("factureId") REFERENCES "factures"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "avoir_allocations" ADD CONSTRAINT "avoir_allocations_echeanceId_fkey"
  FOREIGN KEY ("echeanceId") REFERENCES "echeances"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Le cache du crédit imputé, en regard de paidAmount.
ALTER TABLE "factures"  ADD COLUMN "creditAmount" DECIMAL(10,2) NOT NULL DEFAULT 0;
ALTER TABLE "echeances" ADD COLUMN "creditAmount" DECIMAL(10,2) NOT NULL DEFAULT 0;
