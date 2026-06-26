-- Student lifecycle: soft "archived" state with a motif (reversible). Deletion
-- stays a hard remove (no column needed for that path).
ALTER TABLE "students" ADD COLUMN     "archiveReason" TEXT,
ADD COLUMN     "archivedAt" TIMESTAMP(3),
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'active';
