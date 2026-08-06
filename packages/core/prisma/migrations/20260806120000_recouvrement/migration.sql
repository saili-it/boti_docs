-- Recouvrement — le journal des relances.
--
-- Purely additive: one new table and one index. Nothing existing is rewritten,
-- so this migration cannot move a balance.
--
-- WHO IS LATE is not stored. It is computed from the rest on the facture plus
-- the échéances still settleable whose month has come — storing it would create
-- a second source of truth about money that every payment, avoir and re-pricing
-- would have to keep in sync.
--
-- The label columns (studentLabel, parentLabel, collaboratorLabel…) are
-- SNAPSHOTS. A user deleted or a prospect renamed must not blank a line of the
-- journal, the same reasoning as expenses.rubriqueLabel.

CREATE TABLE "recouvrement_actions" (
  "id"                TEXT NOT NULL,
  "schoolId"          TEXT NOT NULL,
  "inscriptionId"     TEXT NOT NULL,

  "action"            TEXT NOT NULL,
  "result"            TEXT NOT NULL DEFAULT 'injoignable',
  "state"             TEXT NOT NULL DEFAULT 'open',

  "period"            TIMESTAMP(3),
  "amountDue"         DECIMAL(10,2),

  "actedAt"           TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "remark"            TEXT,

  "promisedAt"        TIMESTAMP(3),
  "promisedAmount"    DECIMAL(10,2),
  "nextActionAt"      TIMESTAMP(3),

  "studentLabel"      TEXT,
  "parentLabel"       TEXT,
  "parentPhone"       TEXT,
  "userId"            TEXT,
  "employeeId"        TEXT,
  "collaboratorLabel" TEXT,

  "createdAt"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"         TIMESTAMP(3) NOT NULL,

  CONSTRAINT "recouvrement_actions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "recouvrement_actions_schoolId_actedAt_idx"
  ON "recouvrement_actions"("schoolId", "actedAt");
CREATE INDEX "recouvrement_actions_schoolId_state_idx"
  ON "recouvrement_actions"("schoolId", "state");
CREATE INDEX "recouvrement_actions_inscriptionId_actedAt_idx"
  ON "recouvrement_actions"("inscriptionId", "actedAt");

ALTER TABLE "recouvrement_actions"
  ADD CONSTRAINT "recouvrement_actions_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "recouvrement_actions"
  ADD CONSTRAINT "recouvrement_actions_inscriptionId_fkey"
  FOREIGN KEY ("inscriptionId") REFERENCES "inscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- The actor may be deleted without taking the journal line with them: the name
-- is snapshotted in collaboratorLabel.
ALTER TABLE "recouvrement_actions"
  ADD CONSTRAINT "recouvrement_actions_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "recouvrement_actions"
  ADD CONSTRAINT "recouvrement_actions_employeeId_fkey"
  FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- The worklist scans échéances by (école, statut, mois échu). Without the month
-- in the index this is the one finance query that walks the whole école.
CREATE INDEX "echeances_schoolId_status_period_idx"
  ON "echeances"("schoolId", "status", "period");
