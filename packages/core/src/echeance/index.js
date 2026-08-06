/**
 * Quand un mois d'échéancier devient exigible.
 *
 * Une Echeance ne porte pas de date d'exigibilité : elle porte `period`, le 1er
 * du mois qu'elle couvre, et son libellé est « septembre 2026 ». Ce que le
 * parent demande — « c'est pour quand ? » — et ce que le recouvrement doit
 * savoir — « est-ce en retard ? » — se déduisent d'un seul réglage d'école,
 * `School.paymentGraceDays`.
 *
 * LA CONVENTION, une fois pour toutes :
 *
 *   tolérance N  →  dernier jour toléré = le N du mois
 *                →  relance à partir du N+1
 *   tolérance 0  →  exigible le 1er, relancé le jour même
 *
 * Ce module est pur — aucun accès base, aucune dépendance Node — parce que les
 * DEUX côtés en dépendent : le service de recouvrement décide qui figure dans
 * les impayés, et l'écran affiche la date que cette même règle produit. Écrite
 * deux fois, elle aurait divergé d'un jour et personne n'aurait su lequel des
 * deux mentait. Même raison d'être que le module money : c'est de l'arithmétique
 * d'argent, elle se teste.
 */

/** Le 1er du mois dans lequel tombe `d`, épinglé en UTC. */
export function monthStart(d) {
  const x = new Date(d);
  return new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), 1));
}

/** Le jour du mois à partir duquel un mois non réglé bascule en impayé. */
export function chaseDay(graceDays) {
  return 1 + Math.max(0, Number(graceDays) || 0);
}

/**
 * Le seuil des impayés : tout mois dont la `period` est ≤ ce 1er est échu.
 *
 * Ce seuil compte plus qu'il n'en a l'air. `echeancierService.ensure` génère
 * TOUS les mois de l'année d'avance ; sans lui, l'école entière serait en
 * impayé dès le 1er septembre, avec dix mois de dette chacun.
 *
 * La tolérance s'applique à AUJOURD'HUI, pas au mois : « 5 jours » veut dire
 * qu'on ne relance qu'à partir du 6.
 */
export function dueBefore({ asOf, graceDays = 0 } = {}) {
  const base = asOf ? new Date(asOf) : new Date();
  base.setDate(base.getDate() - Math.max(0, Number(graceDays) || 0));
  return monthStart(base);
}

/**
 * Le dernier jour toléré d'un mois, ou null quand il est exigible dès son 1er.
 *
 * Null plutôt que « le 1er » : répéter la date à côté de « septembre 2026 »
 * n'apprendrait rien à personne.
 */
export function dueDate(period, graceDays) {
  const grace = Math.max(0, Number(graceDays) || 0);
  if (!period || grace <= 0) return null;
  const d = new Date(period);
  // On part du 1er et on avance de (N − 1) jours pour atteindre le N.
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), grace);
}

/** « au plus tard le 10/09 », ou null s'il n'y a rien à ajouter au libellé. */
export function dueLabel(period, graceDays) {
  const d = dueDate(period, graceDays);
  if (!d) return null;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  // « au plus tard le 10 » ne se lit que d'une façon, là où « avant le 10 »
  // laisse le 10 lui-même dans le flou.
  return `au plus tard le ${dd}/${mm}`;
}

/**
 * Le mois est-il dépassé, tolérance comprise ?
 *
 * Doit répondre exactement comme `dueBefore` — c'est la même question posée
 * d'un mois plutôt que de l'ensemble, et le test le vérifie mois par mois.
 */
export function isOverdue(period, graceDays, now = new Date()) {
  if (!period) return false;
  const p = new Date(period);
  return monthStart(p) <= dueBefore({ asOf: now, graceDays });
}
