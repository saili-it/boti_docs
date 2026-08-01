-- Where a family file stands is derived from its students, not stored.
--
-- `prospects.status` was flipped to "converti" by "Valider tous". That held only
-- until the next child was added to the file: the family kept reading "Converti"
-- on the CRM while the newly added élève had never been sent to finance, and the
-- "Prospects en cours" counters showed zero although a child was waiting.
--
-- A family-level flag cannot survive the file growing, so the column goes and
-- the state is computed from the children on read (familyStatus):
--   nouveau  — no student converted
--   partiel  — some converted, at least one still waiting
--   converti — every student has an inscription
--
-- Nothing is lost: ProspectStudent.inscriptionId already records, per child,
-- whether it reached finance — that is the fact the flag was trying to summarise.

ALTER TABLE "prospects" DROP COLUMN "status";
