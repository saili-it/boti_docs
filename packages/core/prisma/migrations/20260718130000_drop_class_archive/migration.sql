-- Remove the (manual, soft) class archiving — classes are simply created or
-- deleted; no archive state.
ALTER TABLE "classes" DROP COLUMN "status";
ALTER TABLE "classes" DROP COLUMN "archiveReason";
ALTER TABLE "classes" DROP COLUMN "archivedAt";
