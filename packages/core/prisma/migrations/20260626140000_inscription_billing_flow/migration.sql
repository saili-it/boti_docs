-- Inscription billing flow: richer applicant fields + Facture / FactureLine /
-- Payment / Receipt / InscriptionService. The validated inscription generates a
-- facture ("commande"), paid in installments; once paid+signed a receipt is
-- issued and the student is created.

-- AlterTable: richer "infos personnel" on the inscription
ALTER TABLE "inscriptions" ADD COLUMN     "address" TEXT,
ADD COLUMN     "birthPlace" TEXT,
ADD COLUMN     "entryDate" TIMESTAMP(3),
ADD COLUMN     "firstNameAr" TEXT,
ADD COLUMN     "frenchLanguage" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "inscriptionDate" TIMESTAMP(3),
ADD COLUMN     "lastNameAr" TEXT,
ADD COLUMN     "matricule" TEXT,
ADD COLUMN     "previousSchool" TEXT;

-- CreateTable
CREATE TABLE "factures" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "inscriptionId" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "totalAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "paidAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'unpaid',
    "signedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "factures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "facture_lines" (
    "id" TEXT NOT NULL,
    "factureId" TEXT NOT NULL,
    "serviceId" TEXT,
    "label" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "obligatoire" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "facture_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" TEXT NOT NULL,
    "factureId" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "method" TEXT NOT NULL DEFAULT 'cash',
    "reference" TEXT,
    "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "receipts" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "factureId" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "receipts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inscription_services" (
    "id" TEXT NOT NULL,
    "inscriptionId" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "obligatoire" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inscription_services_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "factures_inscriptionId_key" ON "factures"("inscriptionId");

-- CreateIndex
CREATE UNIQUE INDEX "factures_number_key" ON "factures"("number");

-- CreateIndex
CREATE INDEX "factures_schoolId_status_idx" ON "factures"("schoolId", "status");

-- CreateIndex
CREATE INDEX "facture_lines_factureId_idx" ON "facture_lines"("factureId");

-- CreateIndex
CREATE INDEX "payments_factureId_idx" ON "payments"("factureId");

-- CreateIndex
CREATE UNIQUE INDEX "receipts_factureId_key" ON "receipts"("factureId");

-- CreateIndex
CREATE UNIQUE INDEX "receipts_number_key" ON "receipts"("number");

-- CreateIndex
CREATE INDEX "receipts_schoolId_idx" ON "receipts"("schoolId");

-- CreateIndex
CREATE INDEX "inscription_services_inscriptionId_idx" ON "inscription_services"("inscriptionId");

-- CreateIndex
CREATE UNIQUE INDEX "inscription_services_inscriptionId_serviceId_key" ON "inscription_services"("inscriptionId", "serviceId");

-- AddForeignKey
ALTER TABLE "factures" ADD CONSTRAINT "factures_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "factures" ADD CONSTRAINT "factures_inscriptionId_fkey" FOREIGN KEY ("inscriptionId") REFERENCES "inscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "facture_lines" ADD CONSTRAINT "facture_lines_factureId_fkey" FOREIGN KEY ("factureId") REFERENCES "factures"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "facture_lines" ADD CONSTRAINT "facture_lines_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "services"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_factureId_fkey" FOREIGN KEY ("factureId") REFERENCES "factures"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "receipts" ADD CONSTRAINT "receipts_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "receipts" ADD CONSTRAINT "receipts_factureId_fkey" FOREIGN KEY ("factureId") REFERENCES "factures"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscription_services" ADD CONSTRAINT "inscription_services_inscriptionId_fkey" FOREIGN KEY ("inscriptionId") REFERENCES "inscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscription_services" ADD CONSTRAINT "inscription_services_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "services"("id") ON DELETE CASCADE ON UPDATE CASCADE;
