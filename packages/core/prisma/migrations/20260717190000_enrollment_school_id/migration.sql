-- Enrollments were the only multi-tenant table scoped purely by join (via
-- student/class). Denormalize schoolId like everywhere else: simpler scoped
-- queries, indexable, harder to forget the tenant filter.

ALTER TABLE "enrollments" ADD COLUMN "schoolId" TEXT;

-- Backfill from the owning student.
UPDATE "enrollments" e
SET "schoolId" = s."schoolId"
FROM "students" s
WHERE e."studentId" = s."id";

ALTER TABLE "enrollments" ALTER COLUMN "schoolId" SET NOT NULL;

ALTER TABLE "enrollments"
  ADD CONSTRAINT "enrollments_schoolId_fkey" FOREIGN KEY ("schoolId")
  REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "enrollments_schoolId_idx" ON "enrollments"("schoolId");
