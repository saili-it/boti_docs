/**
 * Human-facing document numbers (FAC-2026-0001, REC-2026-0001).
 *
 * We don't have a dedicated counter table, so we derive the next number by
 * counting existing rows of that kind for the school and incrementing. This runs
 * inside the same transaction as the insert, so two concurrent validations get
 * distinct counts; the unique index on `number` is the final backstop (a
 * collision would roll the transaction back to retry).
 */
const PREFIX = { FACTURE: 'FAC', RECEIPT: 'REC' };

export async function nextSequence(tx, schoolId, kind) {
  const year = new Date().getFullYear();
  const prefix = PREFIX[kind] ?? 'DOC';

  const count =
    kind === 'RECEIPT'
      ? await tx.receipt.count({ where: { schoolId } })
      : await tx.facture.count({ where: { schoolId } });

  const seq = String(count + 1).padStart(4, '0');
  return `${prefix}-${year}-${seq}`;
}
