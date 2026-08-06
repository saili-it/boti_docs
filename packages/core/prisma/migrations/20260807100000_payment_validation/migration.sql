-- Validation et annulation des règlements.
--
-- Un chèque ou un virement n'est pas de l'argent tant que la banque ne l'a pas
-- confirmé. Ils sont désormais ENREGISTRÉS puis VALIDÉS, au lieu d'être comptés
-- comme encaissés dès la saisie. Et une annulation n'efface plus la ligne :
-- elle l'éteint, avec sa date, son auteur et son motif.
--
-- Rétrocompatible par construction : tout ce qui existe passe en 'validated',
-- ce qui est exactement ce que le système affirmait jusqu'ici.

-- La troisième caisse : reçu, pas encore validé. Ne réduit pas le solde.
ALTER TABLE "factures"  ADD COLUMN "pendingAmount" DECIMAL(10,2) NOT NULL DEFAULT 0;
ALTER TABLE "echeances" ADD COLUMN "pendingAmount" DECIMAL(10,2) NOT NULL DEFAULT 0;

-- Cycle de vie des règlements de facture.
ALTER TABLE "payments" ADD COLUMN "status"           TEXT NOT NULL DEFAULT 'validated';
ALTER TABLE "payments" ADD COLUMN "validatedAt"      TIMESTAMP(3);
ALTER TABLE "payments" ADD COLUMN "validatedById"    TEXT;
ALTER TABLE "payments" ADD COLUMN "validatedByLabel" TEXT;
ALTER TABLE "payments" ADD COLUMN "cancelledAt"      TIMESTAMP(3);
ALTER TABLE "payments" ADD COLUMN "cancelledById"    TEXT;
ALTER TABLE "payments" ADD COLUMN "cancelledByLabel" TEXT;
ALTER TABLE "payments" ADD COLUMN "cancelReason"     TEXT;
ALTER TABLE "payments" ADD COLUMN "recordedById"     TEXT;
ALTER TABLE "payments" ADD COLUMN "recordedByLabel"  TEXT;

-- Idem pour les encaissements de scolarité.
ALTER TABLE "encaissements" ADD COLUMN "status"           TEXT NOT NULL DEFAULT 'validated';
ALTER TABLE "encaissements" ADD COLUMN "validatedAt"      TIMESTAMP(3);
ALTER TABLE "encaissements" ADD COLUMN "validatedById"    TEXT;
ALTER TABLE "encaissements" ADD COLUMN "validatedByLabel" TEXT;
ALTER TABLE "encaissements" ADD COLUMN "cancelledAt"      TIMESTAMP(3);
ALTER TABLE "encaissements" ADD COLUMN "cancelledById"    TEXT;
ALTER TABLE "encaissements" ADD COLUMN "cancelledByLabel" TEXT;
ALTER TABLE "encaissements" ADD COLUMN "cancelReason"     TEXT;
ALTER TABLE "encaissements" ADD COLUMN "recordedById"     TEXT;
ALTER TABLE "encaissements" ADD COLUMN "recordedByLabel"  TEXT;

-- L'historique est réputé validé : son argent est déjà dans paidAmount, et le
-- faire basculer en attente rouvrirait des créances que les écoles considèrent
-- réglées depuis des mois.
UPDATE "payments"      SET "validatedAt" = "paidAt" WHERE "status" = 'validated';
UPDATE "encaissements" SET "validatedAt" = "paidAt" WHERE "status" = 'validated';

CREATE INDEX "payments_status_idx" ON "payments"("status");
CREATE INDEX "encaissements_schoolId_status_idx" ON "encaissements"("schoolId", "status");
