-- Prospect lifecycle: soft "archivé" state with a motif (reversible). The family
-- file leaves the active CRM list without losing its students/tests. Deletion
-- stays a hard remove (no column needed for that path).
ALTER TABLE "prospects" ADD COLUMN     "archiveReason" TEXT,
ADD COLUMN     "archivedAt" TIMESTAMP(3);
