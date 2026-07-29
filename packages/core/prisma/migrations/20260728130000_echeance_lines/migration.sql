-- What a month of the échéancier is made of.
--
-- An échéance is not only the scolarité: it also carries every service the
-- dossier chose that is billed MONTHLY (transport, cantine…). Splitting it into
-- lines lets the clerk see the breakdown per month, and snapshots the prices at
-- generation — exactly like facture_lines — so a later grille change doesn't
-- silently rewrite months the parent was already quoted.
--
-- Also introduces the "facture" échéance status: the 1er/dernier mois paid up
-- front on the inscription facture. Those months are still listed (the clerk
-- needs the whole year in view) but are never collected again here.
--
-- Purely additive. Échéanciers are generated lazily on read, and only for
-- months that don't exist yet, so nothing already recorded is rewritten.

CREATE TABLE "echeance_lines" (
    "id"         TEXT NOT NULL,
    "echeanceId" TEXT NOT NULL,
    "serviceId"  TEXT,
    "label"      TEXT NOT NULL,
    "amount"     DECIMAL(10,2) NOT NULL DEFAULT 0,

    CONSTRAINT "echeance_lines_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "echeance_lines_echeanceId_idx" ON "echeance_lines"("echeanceId");

ALTER TABLE "echeance_lines" ADD CONSTRAINT "echeance_lines_echeanceId_fkey"
    FOREIGN KEY ("echeanceId") REFERENCES "echeances"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Deleting a service must not delete billing history: the line keeps its label
-- and amount snapshot and simply loses the link.
ALTER TABLE "echeance_lines" ADD CONSTRAINT "echeance_lines_serviceId_fkey"
    FOREIGN KEY ("serviceId") REFERENCES "services"("id") ON DELETE SET NULL ON UPDATE CASCADE;
