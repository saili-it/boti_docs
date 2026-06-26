-- Soft "archived" lifecycle (with motif) for Employees and Classes, matching the
-- Student archive pattern. Reversible; deletion remains a separate hard remove.
ALTER TABLE "employees" ADD COLUMN     "archiveReason" TEXT,
ADD COLUMN     "archivedAt" TIMESTAMP(3),
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'active';

ALTER TABLE "classes" ADD COLUMN     "archiveReason" TEXT,
ADD COLUMN     "archivedAt" TIMESTAMP(3),
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'active';
