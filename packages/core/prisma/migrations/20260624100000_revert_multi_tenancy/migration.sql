-- Revert multi-tenancy: the app manages a single group with multiple
-- établissements, so drop the PlatformOwner table and User.groupId.

-- DropForeignKey
ALTER TABLE "users" DROP CONSTRAINT "users_groupId_fkey";

-- DropIndex
DROP INDEX "users_groupId_idx";

-- AlterTable
ALTER TABLE "users" DROP COLUMN "groupId";

-- DropTable
DROP TABLE "platform_owners";
