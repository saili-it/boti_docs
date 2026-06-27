-- Revert multi-tenancy: the app manages a single group with multiple
-- établissements, so drop the PlatformOwner table and User.groupId.

-- NOTE: made idempotent (IF EXISTS) because the paired create-migration
-- (multi_tenancy) is absent from local history; this lets `migrate dev` replay
-- the history into the shadow DB without failing. Outcome is unchanged on any
-- DB that already applied this.

-- DropForeignKey
ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_groupId_fkey";

-- DropIndex
DROP INDEX IF EXISTS "users_groupId_idx";

-- AlterTable
ALTER TABLE "users" DROP COLUMN IF EXISTS "groupId";

-- DropTable
DROP TABLE IF EXISTS "platform_owners";
