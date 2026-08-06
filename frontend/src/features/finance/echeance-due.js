/**
 * La date limite d'un mois d'échéancier.
 *
 * Une échéance ne porte pas de date d'exigibilité : elle porte `period`, le 1er
 * du mois qu'elle couvre, et son libellé est « septembre 2026 ». Le parent, lui,
 * demande « c'est pour quand ? ». La tolérance de l'établissement
 * (`School.paymentGraceDays`) est ce qui répond.
 *
 * La convention, tenue identique ici et dans recouvrement.service.js :
 *
 *   tolérance N  →  dernier jour toléré = le N du mois
 *                →  relance à partir du N+1
 *   tolérance 0  →  exigible le 1er, relancé le jour même
 *
 * Le vocabulaire compte : « avant le 10 » se lit de deux façons opposées selon
 * qu'on inclut le 10 ou non, alors que « au plus tard le 10 » ne se lit que
 * d'une.
 */

/** Le dernier jour toléré, ou null si le mois est exigible dès son 1er. */
export function dueDate(period, graceDays) {
  const grace = Number(graceDays) || 0;
  if (!period || grace <= 0) return null;
  const d = new Date(period);
  // Le mois porte le 1er ; on avance de (grace − 1) jours pour atteindre le N.
  // Date() reporte tout seul un 31 sur un mois de 30 jours.
  return new Date(d.getFullYear(), d.getMonth(), 1 + (grace - 1));
}

/**
 * « au plus tard le 10/09 », ou null quand il n'y a rien à ajouter au libellé.
 *
 * Sans tolérance, la date limite est le 1er du mois — la répéter à côté de
 * « septembre 2026 » n'apprendrait rien.
 */
export function dueLabel(period, graceDays) {
  const d = dueDate(period, graceDays);
  if (!d) return null;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `au plus tard le ${dd}/${mm}`;
}

/** Le mois est-il dépassé, tolérance comprise ? */
export function isOverdue(period, graceDays, now = new Date()) {
  if (!period) return false;
  const d = new Date(period);
  // La relance part le lendemain du dernier jour toléré.
  const chaseFrom = new Date(d.getFullYear(), d.getMonth(), 1 + (Number(graceDays) || 0));
  return now.setHours(0, 0, 0, 0) >= chaseFrom.setHours(0, 0, 0, 0);
}
