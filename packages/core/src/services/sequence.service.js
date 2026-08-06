/**
 * Human-facing document numbers — FAC-2026-0001, REC-2026-0001, ENC-2026-0001,
 * MAT-2026-0001, FAM-2026-0001.
 *
 * Backed by a real counter per (école, kind, year), NOT by counting rows.
 * Counting was wrong twice over:
 *   - deleting a document rewound the count, so the next one reused a number
 *     already on file and the unique index rejected the write — the clerk
 *     simply could not record the payment;
 *   - the count was all-time while the prefix carried the year, so the first
 *     document of 2027 continued 2026's run.
 *
 * The increment is a single atomic statement (INSERT … ON CONFLICT DO UPDATE …
 * RETURNING), so two concurrent transactions can never be handed the same
 * value. Deleting a document leaves a GAP, which is the correct behaviour for a
 * financial document: a number that was issued must never be issued again.
 *
 * Always call this INSIDE the transaction that writes the document, passing the
 * transaction client as `tx`.
 */

export const SEQUENCE_PREFIX = Object.freeze({
  FACTURE: 'FAC',
  RECEIPT: 'REC',
  MATRICULE: 'MAT',
  ENCAISSEMENT: 'ENC',
  FAMILY: 'FAM',
  // Note de crédit. Numérotée comme les autres documents remis à un parent :
  // un avoir efface une créance et doit être référençable par écrit.
  AVOIR: 'AVO',
});

/**
 * Reserve the next number for a kind of document.
 *
 * @param {import('@prisma/client').Prisma.TransactionClient} tx
 * @param {string} schoolId
 * @param {keyof typeof SEQUENCE_PREFIX} kind
 * @param {number} [year] defaults to the current civil year
 * @returns {Promise<string>} e.g. "ENC-2026-0007"
 */
export async function nextDocumentNumber(tx, schoolId, kind, year) {
  const prefix = SEQUENCE_PREFIX[kind];
  if (!prefix) throw new Error(`Type de document inconnu : ${kind}`);
  const y = year ?? new Date().getFullYear();

  // One statement: create the counter or bump it, and hand back the new value.
  // `RETURNING` makes the read and the write the same operation, which is what
  // removes the race a SELECT-then-UPDATE would leave open.
  const rows = await tx.$queryRaw`
    INSERT INTO "document_sequences" ("id", "schoolId", "kind", "year", "lastValue", "updatedAt")
    VALUES (gen_random_uuid()::text, ${schoolId}, ${kind}, ${y}, 1, CURRENT_TIMESTAMP)
    ON CONFLICT ("schoolId", "kind", "year")
    DO UPDATE SET "lastValue" = "document_sequences"."lastValue" + 1,
                  "updatedAt" = CURRENT_TIMESTAMP
    RETURNING "lastValue"
  `;

  const value = Number(rows?.[0]?.lastValue);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`Numérotation ${kind} indisponible`);
  }
  return `${prefix}-${y}-${String(value).padStart(4, '0')}`;
}
