-- AlterTable
ALTER TABLE "preinscriptions" ADD COLUMN     "appointmentAt" TIMESTAMP(3),
ADD COLUMN     "followupNote" TEXT,
ADD COLUMN     "lastContactedAt" TIMESTAMP(3),
ADD COLUMN     "lostReason" TEXT;
