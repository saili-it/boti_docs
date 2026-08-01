-- Scolarité and services are collected apart, one échéance each per month.
--
-- A month used to be ONE row worth scolarité + services. That merged figure was
-- the source of two confusions: a parent who had settled the schooling but still
-- owed transport showed as a bare "partiel", and the facture's "1er + dernier
-- mois" — a SCOLARITÉ arrangement — left the month looking partly unpaid because
-- its transport had not been prepaid.
--
-- Each month now carries up to two rows:
--   kind = 'scolarite' — the schooling
--   kind = 'services'  — the services billed monthly (transport, cantine…)
--
-- SPLITTING EXISTING DATA
-- Only months carrying NO money are split: their service lines move to a new
-- 'services' row and the original keeps the scolarité. A month that has already
-- received money keeps its lines exactly as they are (still 'scolarite'), because
-- dividing a payment after the fact would mean deciding which half the parent
-- had settled — a guess with real balances behind it. Those months stay merged
-- until they are cleared; every month generated from now on is split.

ALTER TABLE "echeances" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'scolarite';

DROP INDEX IF EXISTS "echeances_inscriptionId_period_key";
CREATE UNIQUE INDEX "echeances_inscriptionId_period_kind_key"
  ON "echeances"("inscriptionId", "period", "kind");

-- 1. A 'services' row for every untouched month that has service lines.
INSERT INTO "echeances" (
  "id", "schoolId", "inscriptionId", "period", "kind", "label",
  "amount", "paidAmount", "status", "createdAt", "updatedAt"
)
SELECT gen_random_uuid()::text, e."schoolId", e."inscriptionId", e."period", 'services', e."label",
       COALESCE(SUM(l."amount"), 0), 0, 'pending', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "echeances" e
JOIN "echeance_lines" l ON l."echeanceId" = e."id" AND l."serviceId" IS NOT NULL
WHERE e."paidAmount" = 0
GROUP BY e."id", e."schoolId", e."inscriptionId", e."period", e."label"
HAVING COALESCE(SUM(l."amount"), 0) > 0;

-- 2. Move those service lines onto their new row.
UPDATE "echeance_lines" l
   SET "echeanceId" = svc."id"
  FROM "echeances" old
  JOIN "echeances" svc
    ON svc."inscriptionId" = old."inscriptionId"
   AND svc."period" = old."period"
   AND svc."kind" = 'services'
 WHERE l."echeanceId" = old."id"
   AND old."kind" = 'scolarite'
   AND old."paidAmount" = 0
   AND l."serviceId" IS NOT NULL;

-- 3. The scolarité row is now worth what is left on it.
UPDATE "echeances" e
   SET "amount" = COALESCE((
         SELECT SUM(l."amount") FROM "echeance_lines" l WHERE l."echeanceId" = e."id"
       ), 0)
 WHERE e."kind" = 'scolarite'
   AND e."paidAmount" = 0;
