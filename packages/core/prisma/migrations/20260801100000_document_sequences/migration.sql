-- Real counters for document numbers, replacing "count(*) + 1".
--
-- Counting rows breaks on delete: with ENC-2026-0001 and ENC-2026-0002 on file,
-- deleting the first leaves a count of 1, so the next encaissement is numbered
-- ENC-2026-0002 — a duplicate the unique index rejects, and the clerk simply
-- cannot record the payment. Counting also never reset per year: the first
-- document of 2027 carried on from 2026's total.
--
-- The counter is incremented atomically inside the caller's transaction, so a
-- deleted document leaves a GAP (correct for financial documents) and never a
-- reuse.

CREATE TABLE "document_sequences" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "lastValue" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "document_sequences_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "document_sequences_schoolId_kind_year_key"
  ON "document_sequences"("schoolId", "kind", "year");

ALTER TABLE "document_sequences" ADD CONSTRAINT "document_sequences_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ---------------------------------------------------------------- backfill --
-- Seed each counter from the HIGHEST number already issued, parsed out of the
-- existing "PREFIX-YYYY-NNNN" strings, so numbering continues where it stopped
-- instead of restarting at 0001 and colliding with a document already on file.
--
-- Numbers that do not match the expected shape are ignored rather than guessed.

INSERT INTO "document_sequences" ("id", "schoolId", "kind", "year", "lastValue", "updatedAt")
SELECT gen_random_uuid()::text, "schoolId", 'FACTURE',
       split_part("number", '-', 2)::int,
       MAX(split_part("number", '-', 3)::int),
       CURRENT_TIMESTAMP
FROM "factures"
WHERE "number" ~ '^[A-Z]+-[0-9]{4}-[0-9]+$'
GROUP BY "schoolId", split_part("number", '-', 2)::int;

INSERT INTO "document_sequences" ("id", "schoolId", "kind", "year", "lastValue", "updatedAt")
SELECT gen_random_uuid()::text, "schoolId", 'RECEIPT',
       split_part("number", '-', 2)::int,
       MAX(split_part("number", '-', 3)::int),
       CURRENT_TIMESTAMP
FROM "receipts"
WHERE "number" ~ '^[A-Z]+-[0-9]{4}-[0-9]+$'
GROUP BY "schoolId", split_part("number", '-', 2)::int;

INSERT INTO "document_sequences" ("id", "schoolId", "kind", "year", "lastValue", "updatedAt")
SELECT gen_random_uuid()::text, "schoolId", 'ENCAISSEMENT',
       split_part("number", '-', 2)::int,
       MAX(split_part("number", '-', 3)::int),
       CURRENT_TIMESTAMP
FROM "encaissements"
WHERE "number" ~ '^[A-Z]+-[0-9]{4}-[0-9]+$'
GROUP BY "schoolId", split_part("number", '-', 2)::int;

INSERT INTO "document_sequences" ("id", "schoolId", "kind", "year", "lastValue", "updatedAt")
SELECT gen_random_uuid()::text, "schoolId", 'FAMILY',
       split_part("familyRef", '-', 2)::int,
       MAX(split_part("familyRef", '-', 3)::int),
       CURRENT_TIMESTAMP
FROM "encaissements"
WHERE "familyRef" ~ '^[A-Z]+-[0-9]{4}-[0-9]+$'
GROUP BY "schoolId", split_part("familyRef", '-', 2)::int;

-- Matricules are sequenced per école but carry the year they were issued in.
INSERT INTO "document_sequences" ("id", "schoolId", "kind", "year", "lastValue", "updatedAt")
SELECT gen_random_uuid()::text, "schoolId", 'MATRICULE',
       split_part("matricule", '-', 2)::int,
       MAX(split_part("matricule", '-', 3)::int),
       CURRENT_TIMESTAMP
FROM "inscriptions"
WHERE "matricule" ~ '^[A-Z]+-[0-9]{4}-[0-9]+$'
GROUP BY "schoolId", split_part("matricule", '-', 2)::int;
