-- BACKFILL of the original (lost) multi_tenancy migration. It introduced a
-- platform-owner concept + User.groupId, which the very next migration
-- (revert_multi_tenancy) undoes. Reconstructed here so the local migration
-- history is complete and `migrate dev` can replay it into the shadow DB
-- without failing. Guarded with IF NOT EXISTS so it is safe to (re)apply.

-- CreateTable
CREATE TABLE IF NOT EXISTS "platform_owners" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "platform_owners_pkey" PRIMARY KEY ("id")
);

-- AlterTable: add User.groupId
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "groupId" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "users_groupId_idx" ON "users"("groupId");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'users_groupId_fkey'
  ) THEN
    ALTER TABLE "users" ADD CONSTRAINT "users_groupId_fkey"
      FOREIGN KEY ("groupId") REFERENCES "groups"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
