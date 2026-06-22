-- Make role permissions per-établissement.
-- role_permissions was emptied beforehand, so these changes are safe.

-- DropIndex (old unique on roleId+permission)
DROP INDEX IF EXISTS "role_permissions_roleId_permission_key";

-- AlterTable: add schoolId
ALTER TABLE "role_permissions" ADD COLUMN "schoolId" TEXT NOT NULL;

-- CreateIndex
CREATE INDEX "role_permissions_schoolId_idx" ON "role_permissions"("schoolId");

-- CreateIndex (new unique scoped by school)
CREATE UNIQUE INDEX "role_permissions_roleId_schoolId_permission_key" ON "role_permissions"("roleId", "schoolId", "permission");

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
