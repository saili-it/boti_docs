-- Établissement settings: School gains n° autorisation + ville; Site gains gsm,
-- email, description, isActive; new BankAccount (Comptes bancaires) per école.

-- AlterTable
ALTER TABLE "schools" ADD COLUMN     "nAutorisation" TEXT,
ADD COLUMN     "ville" TEXT;

-- AlterTable
ALTER TABLE "sites" ADD COLUMN     "description" TEXT,
ADD COLUMN     "email" TEXT,
ADD COLUMN     "gsm" TEXT,
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "bank_accounts" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "banque" TEXT NOT NULL,
    "agence" TEXT,
    "rib" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bank_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "bank_accounts_schoolId_idx" ON "bank_accounts"("schoolId");

-- AddForeignKey
ALTER TABLE "bank_accounts" ADD CONSTRAINT "bank_accounts_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
