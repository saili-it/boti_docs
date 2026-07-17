-- Separate tarification from structure: monthly tuition moves off the shared
-- `levels` table into its own finance-owned, école-scoped `level_tuitions`.

-- CreateTable
CREATE TABLE "level_tuitions" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "levelId" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "level_tuitions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "level_tuitions_schoolId_idx" ON "level_tuitions"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "level_tuitions_schoolId_levelId_key" ON "level_tuitions"("schoolId", "levelId");

-- AddForeignKey
ALTER TABLE "level_tuitions" ADD CONSTRAINT "level_tuitions_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "level_tuitions" ADD CONSTRAINT "level_tuitions_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES "levels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Data migration: tuition was global (one value per niveau, shared by every
-- école). Preserve behaviour by giving each école the niveau's current value.
INSERT INTO "level_tuitions" ("id", "schoolId", "levelId", "amount", "createdAt", "updatedAt")
SELECT
    'lt_' || substr(md5(s."id" || l."id"), 1, 24),
    s."id",
    l."id",
    l."monthlyTuition",
    NOW(),
    NOW()
FROM "schools" s
CROSS JOIN "levels" l
WHERE l."monthlyTuition" > 0;

-- AlterTable — only after the copy above.
ALTER TABLE "levels" DROP COLUMN "monthlyTuition";
