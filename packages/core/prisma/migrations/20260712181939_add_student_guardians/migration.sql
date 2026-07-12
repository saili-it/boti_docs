-- CreateTable
CREATE TABLE "student_guardians" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "relationship" TEXT NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_guardians_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "student_guardians_studentId_idx" ON "student_guardians"("studentId");

-- CreateIndex
CREATE INDEX "student_guardians_parentId_idx" ON "student_guardians"("parentId");

-- CreateIndex
CREATE UNIQUE INDEX "student_guardians_studentId_parentId_key" ON "student_guardians"("studentId", "parentId");

-- AddForeignKey
ALTER TABLE "student_guardians" ADD CONSTRAINT "student_guardians_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_guardians" ADD CONSTRAINT "student_guardians_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "parents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: every student that already has a parentId gets a primary guardian
-- link (relationship unknown historically -> "tuteur"). Keeps existing records
-- visible in the new tuteurs UI and consistent with Student.parentId.
INSERT INTO "student_guardians" ("id","studentId","parentId","relationship","isPrimary","createdAt","updatedAt")
SELECT md5(random()::text || clock_timestamp()::text), s."id", s."parentId", 'tuteur', true, now(), now()
FROM "students" s
WHERE s."parentId" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "student_guardians" g WHERE g."studentId" = s."id" AND g."parentId" = s."parentId");

-- Backfill: every student that already has a parentId gets a primary guardian
-- link (relationship unknown historically -> "tuteur"). Keeps existing records
-- visible in the new tuteurs UI and consistent with Student.parentId.
INSERT INTO "student_guardians" ("id","studentId","parentId","relationship","isPrimary","createdAt","updatedAt")
SELECT md5(random()::text || clock_timestamp()::text), s."id", s."parentId", 'tuteur', true, now(), now()
FROM "students" s
WHERE s."parentId" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "student_guardians" g WHERE g."studentId" = s."id" AND g."parentId" = s."parentId");
