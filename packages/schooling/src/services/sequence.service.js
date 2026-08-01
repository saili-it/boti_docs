import { nextDocumentNumber } from '@boti/core';

/**
 * Human-facing document numbers (FAC-2026-0001, REC-2026-0001, MAT-2026-0001).
 *
 * Thin wrapper kept for the existing callers; the numbering itself lives in
 * @boti/core so factures, reçus, matricules and encaissements all draw from the
 * same atomic counters.
 *
 * These used to be derived by counting rows, which reused a number as soon as a
 * document was deleted — see nextDocumentNumber for why that had to go.
 */
export async function nextSequence(tx, schoolId, kind) {
  return nextDocumentNumber(tx, schoolId, kind);
}
