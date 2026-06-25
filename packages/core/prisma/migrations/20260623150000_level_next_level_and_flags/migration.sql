-- Levels gain: an explicit next-niveau (for réinscription "passed"), a short code,
-- an admission-test flag, and an active flag. nextLevelId is a self-FK so promotion
-- can branch / cross cycles (e.g. GS -> CP, CE6 -> 1AC) instead of guessing by order.

-- AlterTable
ALTER TABLE "levels" ADD COLUMN     "admissionTest" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "code" TEXT,
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "nextLevelId" TEXT;

-- AddForeignKey
ALTER TABLE "levels" ADD CONSTRAINT "levels_nextLevelId_fkey" FOREIGN KEY ("nextLevelId") REFERENCES "levels"("id") ON DELETE SET NULL ON UPDATE CASCADE;
