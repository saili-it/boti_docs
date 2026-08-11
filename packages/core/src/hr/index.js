/**
 * Qui peut travailler, quand.
 *
 * Ce module est PUR — il n'importe rien, pas même de Node — parce que les deux
 * côtés poseront la même question : l'emploi du temps refusera de poser un
 * cours hors des disponibilités du professeur, et l'écran grisera le créneau
 * avant même qu'on l'essaie. Écrite deux fois, la règle divergerait et
 * personne ne saurait laquelle ment.
 *
 * Il s'importe côté navigateur par le sous-chemin `@boti/core/hr` : l'entrée
 * `.` de @boti/core embarque Prisma. Même montage que `@boti/core/seances`.
 *
 * LES HEURES SONT DES ÉTIQUETTES MURALES, « HH:MM », jamais des instants. Une
 * disponibilité n'a pas de date : « le lundi de 8h à 12h » vaut toute l'année.
 * Un DateTime pour 08:30 serait un piège de fuseau pour une donnée qui n'en a
 * pas besoin.
 */

/** « 08:30 » → 510. Le seul format accepté ; tout le reste rend null. */
export function minutes(hhmm) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(hhmm ?? '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** 510 → « 08:30 », pour réafficher ce qu'on vient de calculer. */
export function hhmm(mins) {
  const n = Number(mins);
  if (!Number.isFinite(n) || n < 0) return null;
  return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
}

/**
 * Deux plages se chevauchent-elles ?
 *
 * BORNES OUVERTES À LA FIN : un cours de 8h à 10h et un autre de 10h à 12h ne
 * se chevauchent pas. C'est la convention inverse de celle des fermetures, où
 * les deux bornes sont incluses — et c'est voulu : une fermeture est un jour
 * entier, un créneau est un intervalle. Les confondre interdirait deux cours
 * consécutifs, ce que fait toute école du monde.
 */
export function overlaps(aStart, aEnd, bStart, bEnd) {
  const a1 = minutes(aStart); const a2 = minutes(aEnd);
  const b1 = minutes(bStart); const b2 = minutes(bEnd);
  if (a1 == null || a2 == null || b1 == null || b2 == null) return false;
  return a1 < b2 && b1 < a2;
}

/** La durée d'une plage, en heures décimales — 08:30→10:00 vaut 1.5. */
export function durationHours(start, end) {
  const a = minutes(start); const b = minutes(end);
  if (a == null || b == null || b <= a) return 0;
  return Math.round(((b - a) / 60) * 100) / 100;
}

/**
 * Le contrat en vigueur à une date donnée.
 *
 * DÉDUIT DES DATES, jamais un drapeau. Un drapeau « courant » se désynchronise
 * dès qu'on oublie de l'éteindre, et deux contrats courants donneraient deux
 * volumes horaires à la même personne.
 *
 * Si plusieurs conviennent — un renouvellement saisi en double, ça arrive — on
 * garde le plus récemment commencé. Rendre le premier venu ferait dépendre le
 * volume horaire de l'ordre de lecture de la base.
 */
export function currentContract(contracts, at = new Date()) {
  const t = at instanceof Date ? at.getTime() : Date.parse(at);
  if (!Number.isFinite(t)) return null;

  const eligibles = (contracts ?? []).filter((c) => {
    const start = Date.parse(c.startDate);
    if (!Number.isFinite(start) || start > t) return false;
    if (!c.endDate) return true;
    const end = Date.parse(c.endDate);
    return !Number.isFinite(end) || end >= t;
  });
  if (!eligibles.length) return null;

  return eligibles.reduce((best, c) =>
    Date.parse(c.startDate) > Date.parse(best.startDate) ? c : best);
}

/**
 * Ce contrat exige-t-il des disponibilités saisies ?
 *
 * Le vacataire enseigne ailleurs : ses heures chez nous sont un sous-ensemble
 * négocié, et une fiche vide veut dire « on ne sait pas encore », pas « libre
 * tout le temps ». Un permanent, lui, est là toute la semaine par défaut.
 *
 * C'est ce qui empêche le garde-fou d'échouer OUVERT — le défaut exact que la
 * plateforme a déjà corrigé sur le verrou d'année et sur le périmètre des
 * professeurs.
 */
export function requiresAvailability(contract) {
  return (contract?.kind ?? null) === 'vacataire';
}

/** Les plages déclarées un jour donné, triées. */
export function availabilityOn(rows, weekday) {
  return (rows ?? [])
    .filter((r) => Number(r.weekday) === Number(weekday))
    .sort((a, b) => (minutes(a.startTime) ?? 0) - (minutes(b.startTime) ?? 0));
}

/**
 * L'employé peut-il travailler ce jour-là, à cette heure-là ?
 *
 * LA RÈGLE, en une phrase : des plages existent = ce sont les SEULS moments
 * utilisables ; aucune plage = disponible, SAUF si le contrat exige qu'elles
 * soient saisies.
 *
 * La raison compte autant que la réponse : l'emploi du temps doit pouvoir dire
 * « disponibilités non saisies » plutôt que refuser sans rien expliquer, sinon
 * le responsable pédagogique cherche l'erreur ailleurs.
 *
 * Une plage demandée doit tenir ENTIÈREMENT dans une plage déclarée. Accepter
 * un chevauchement partiel poserait un cours dont la seconde moitié tombe
 * pendant que le professeur est au lycée public.
 */
export function canWorkAt({ contract, availability } = {}, weekday, startTime, endTime) {
  const from = minutes(startTime);
  const to = minutes(endTime);
  if (from == null || to == null || to <= from) {
    return { ok: false, reason: 'plage-invalide', label: 'Plage horaire invalide' };
  }

  const jour = availabilityOn(availability, weekday);

  if (!jour.length) {
    // Rien ce jour-là. Deux lectures opposées selon le contrat, et c'est tout
    // l'intérêt de distinguer les deux cas.
    if ((availability ?? []).length) {
      return { ok: false, reason: 'jour-non-declare', label: 'Non disponible ce jour-là' };
    }
    if (requiresAvailability(contract)) {
      return { ok: false, reason: 'non-saisies', label: 'Disponibilités non saisies' };
    }
    return { ok: true, reason: null, label: null };
  }

  const couvre = jour.some((r) => minutes(r.startTime) <= from && minutes(r.endTime) >= to);
  return couvre
    ? { ok: true, reason: null, label: null }
    : { ok: false, reason: 'hors-plage', label: 'Hors des heures déclarées' };
}

/**
 * Le volume déclaré disponible sur la semaine, en heures.
 *
 * Sert à l'avertissement qui compte : un vacataire à qui l'on doit 9 h et qui
 * n'en a déclaré que 6 rend l'emploi du temps impossible — mieux vaut le dire
 * en saisissant les disponibilités qu'au moment de placer le dernier cours.
 */
export function weeklyAvailableHours(rows) {
  return Math.round(
    (rows ?? []).reduce((sum, r) => sum + durationHours(r.startTime, r.endTime), 0) * 100
  ) / 100;
}
