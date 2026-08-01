/**
 * What a month of scolarité is made of.
 *
 * An échéance carries its lines flat — the scolarité, each monthly service, and
 * any remise — which is right for the arithmetic but reads as an undifferentiated
 * list on screen. Finance bills and settles the scolarité and the services
 * SEPARATELY (the facture's "1er + dernier mois" covers the scolarité; a service
 * is billed once on its own), so the two have to be legible apart: "what is paid
 * and what is not" is otherwise a puzzle.
 *
 * Lives here rather than in a page so the dossier view and the fiche élève split
 * a month exactly the same way.
 */

/** A remise is a negative line; it belongs to neither part. */
const isRemise = (line) => Boolean(line.label?.startsWith('Remise'));

/**
 * Group an échéancier by month.
 *
 * The server keeps ONE row per (month, nature) — the scolarité and the services
 * are collected apart, each with its own amount, status and history. The screens
 * still read month by month, so they pair the two rows back up here rather than
 * each doing it their own way.
 *
 * @returns {Array<{period: string, label: string, scolarite: object|null,
 *   services: object|null, total: number, paid: number, rest: number}>}
 */
export function groupByMonth(echeances = []) {
  const months = new Map();
  for (const e of echeances) {
    const key = new Date(e.period).getTime();
    if (!months.has(key)) {
      months.set(key, { period: e.period, label: e.label, scolarite: null, services: null });
    }
    months.get(key)[e.kind === 'services' ? 'services' : 'scolarite'] = e;
  }

  const sum = (m, field) =>
    Number(m.scolarite?.[field] ?? 0) + Number(m.services?.[field] ?? 0);

  return [...months.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, m]) => {
      const total = sum(m, 'amount');
      const paid = sum(m, 'paidAmount');
      return { ...m, total, paid, rest: Math.round((total - paid) * 100) / 100 };
    });
}

/** Where one side of a month stands, for a badge. */
export function echeanceState(echeance) {
  if (!echeance) return null;
  const rest = Number(echeance.amount) - Number(echeance.paidAmount);
  if (echeance.status === 'facture') return 'facture';
  if (rest <= 0.001) return 'paid';
  return Number(echeance.paidAmount) > 0 ? 'partial' : 'due';
}

/**
 * @param {{lines?: Array<{label?: string, amount: number, serviceId?: string|null}>}} echeance
 * @returns {{scolarite: number, services: number, remise: number,
 *            serviceLines: Array, serviceNames: string}}
 */
export function splitEcheance(echeance) {
  const lines = echeance?.lines ?? [];
  const serviceLines = lines.filter((l) => l.serviceId && !isRemise(l));

  return {
    // The scolarité: the line that belongs to no service and is not a remise.
    scolarite: lines
      .filter((l) => !l.serviceId && !isRemise(l))
      .reduce((sum, l) => sum + Number(l.amount), 0),
    services: serviceLines.reduce((sum, l) => sum + Number(l.amount), 0),
    // Negative, as stored — the caller decides how to present the sign.
    remise: lines.filter(isRemise).reduce((sum, l) => sum + Number(l.amount), 0),
    serviceLines,
    serviceNames: serviceLines.map((l) => l.label).join(' · '),
  };
}
