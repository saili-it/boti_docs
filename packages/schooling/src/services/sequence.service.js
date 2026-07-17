/**
 * Human-facing document numbers (FAC-2026-0001, REC-2026-0001, MAT-2026-0001).
 *
 * We don't have a dedicated counter table, so we derive the next number by
 * counting existing rows of that kind for the school and incrementing. This runs
 * inside the same transaction as the insert, so two concurrent validations get
 * distinct counts; the per-école unique index on (schoolId, number) is the
 * final backstop (a collision would roll the transaction back to retry).
 *
 * For MATRICULE we count only inscriptions that already have a matricule
 * assigned (i.e. validated students), so rejected/pending dossiers don't burn
 * numbers and the sequence stays gap-free.
 */
const PREFIX = { FACTURE: 'FAC', RECEIPT: 'REC', MATRICULE: 'MAT' };

export async function nextSequence(tx, schoolId, kind) {
  const year = new Date().getFullYear();
  const prefix = PREFIX[kind] ?? 'DOC';

  let count;
  if (kind === 'RECEIPT') {
    count = await tx.receipt.count({ where: { schoolId } });
  } else if (kind === 'MATRICULE') {
    count = await tx.inscription.count({ where: { schoolId, matricule: { not: null } } });
  } else {
    count = await tx.facture.count({ where: { schoolId } });
  }

  const seq = String(count + 1).padStart(4, '0');
  return `${prefix}-${year}-${seq}`;
}
