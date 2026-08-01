-- One prospect file per Parent per école.
--
-- Picking "Parent existant" when creating a prospect used to COPY the parent's
-- coordinates onto a brand-new Prospect row and merely point both rows at the
-- same shared Parent. The CRM then listed the family twice — "assouli mohamed ·
-- 1 élève" and "assouli mohamed · 2 élèves" — with their children split between
-- the two files, and every subsequent pick created another one.
--
-- The service now adds the children to the existing file (see
-- prospect.service.create). This migration cleans up what the old behaviour left
-- behind and then makes the duplicate structurally impossible.
--
-- The canonical file for a Parent is the OLDEST one: it is the file the family
-- was first opened as, the one carrying the earliest history.

-- 1. Move every child of a duplicate onto the canonical file.
WITH canon AS (
  SELECT DISTINCT ON ("schoolId", "parentId") id, "schoolId", "parentId"
  FROM "prospects"
  WHERE "parentId" IS NOT NULL
  ORDER BY "schoolId", "parentId", "createdAt" ASC
),
dupes AS (
  SELECT p."id" AS dup_id, c."id" AS keep_id
  FROM "prospects" p
  JOIN canon c ON c."schoolId" = p."schoolId" AND c."parentId" = p."parentId"
  WHERE p."parentId" IS NOT NULL AND p."id" <> c."id"
)
UPDATE "prospect_students" ps
   SET "prospectId" = d.keep_id
  FROM dupes d
 WHERE ps."prospectId" = d.dup_id;

-- 2. Re-point the inscriptions raised from a duplicate file. Without this the FK
--    would SET NULL on delete and the dossier would lose its family entirely.
WITH canon AS (
  SELECT DISTINCT ON ("schoolId", "parentId") id, "schoolId", "parentId"
  FROM "prospects"
  WHERE "parentId" IS NOT NULL
  ORDER BY "schoolId", "parentId", "createdAt" ASC
),
dupes AS (
  SELECT p."id" AS dup_id, c."id" AS keep_id
  FROM "prospects" p
  JOIN canon c ON c."schoolId" = p."schoolId" AND c."parentId" = p."parentId"
  WHERE p."parentId" IS NOT NULL AND p."id" <> c."id"
)
UPDATE "inscriptions" i
   SET "prospectId" = d.keep_id
  FROM dupes d
 WHERE i."prospectId" = d.dup_id;

-- 3. Carry any note the duplicate held over to the canonical file, so nothing a
--    secretary wrote is lost when the row goes.
WITH canon AS (
  SELECT DISTINCT ON ("schoolId", "parentId") id, "schoolId", "parentId"
  FROM "prospects"
  WHERE "parentId" IS NOT NULL
  ORDER BY "schoolId", "parentId", "createdAt" ASC
),
dupes AS (
  SELECT p."id" AS dup_id, c."id" AS keep_id, p."note" AS dup_note
  FROM "prospects" p
  JOIN canon c ON c."schoolId" = p."schoolId" AND c."parentId" = p."parentId"
  WHERE p."parentId" IS NOT NULL AND p."id" <> c."id"
    AND p."note" IS NOT NULL AND btrim(p."note") <> ''
),
merged AS (
  SELECT keep_id, string_agg(dup_note, E'\n') AS extra
  FROM dupes GROUP BY keep_id
)
UPDATE "prospects" p
   SET "note" = btrim(concat_ws(E'\n', NULLIF(btrim(COALESCE(p."note", '')), ''), m.extra))
  FROM merged m
 WHERE p."id" = m.keep_id;

-- 4. The duplicates now hold nothing of their own — remove them.
WITH canon AS (
  SELECT DISTINCT ON ("schoolId", "parentId") id, "schoolId", "parentId"
  FROM "prospects"
  WHERE "parentId" IS NOT NULL
  ORDER BY "schoolId", "parentId", "createdAt" ASC
)
DELETE FROM "prospects" p
 USING canon c
 WHERE c."schoolId" = p."schoolId"
   AND c."parentId" = p."parentId"
   AND p."parentId" IS NOT NULL
   AND p."id" <> c."id";

-- 5. Enforce it from here on. NULLs are distinct in Postgres, so leads with no
--    Parent yet are unconstrained.
CREATE UNIQUE INDEX "prospects_schoolId_parentId_key"
  ON "prospects"("schoolId", "parentId");
