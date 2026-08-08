/**
 * Quand l'école a-t-elle lieu, et quelles séances porte une journée.
 *
 * Ce module est PUR — il n'importe rien, pas même de Node — parce que les deux
 * côtés posent la même question : le service refuse d'enregistrer une absence un
 * jour fermé, et le sélecteur de date grise ce jour à l'écran. Écrite deux fois,
 * la règle divergerait d'un jour et personne ne saurait laquelle ment.
 *
 * Il s'importe côté navigateur par le sous-chemin `@boti/core/seances` :
 * l'entrée `.` de @boti/core embarque Prisma. Même montage que
 * `@boti/core/echeance`.
 *
 * LA DATE EST UN JOUR, PAS UN INSTANT. Tout passe par `toDay()`, qui épingle à
 * minuit UTC. C'est la précaution la plus importante du fichier : le navigateur
 * envoie « 2026-09-12 », et un `new Date('2026-09-12')` interprété en heure
 * locale peut retomber le 11 à 23 h. La feuille d'appel serait alors classée la
 * veille — invisiblement, jusqu'au rapport de trimestre.
 */

/** Le jour d'une date ou d'un « AAAA-MM-JJ », épinglé à minuit UTC. */
export function toDay(value) {
  if (value instanceof Date) {
    return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  }
  const s = String(value ?? '').slice(0, 10);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

/** « 2026-09-12 » — la forme que le client envoie et que l'URL porte. */
export function dayKey(value) {
  const d = toDay(value);
  if (!d) return null;
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${d.getUTCFullYear()}-${mm}-${dd}`;
}

/**
 * Le jour de la semaine, norme ISO : 1 = lundi … 7 = dimanche.
 *
 * Et pas la numérotation de `getUTCDay()`, qui place dimanche à 0 — une école
 * marocaine travaille du lundi au samedi, et une semaine qui commence le
 * dimanche décale toute la grille.
 */
export function isoDay(value) {
  const d = toDay(value);
  if (!d) return null;
  return d.getUTCDay() === 0 ? 7 : d.getUTCDay();
}

/** Le jour suivant. */
const nextDay = (d) => new Date(d.getTime() + 86400000);

/**
 * La date tombe-t-elle dans une fermeture ?
 *
 * LES BORNES SONT INCLUSES DES DEUX CÔTÉS. Un férié d'un jour a `startDate`
 * égal à `endDate`, exactement comme sur la plateforme de référence
 * (« Du 06/11/2025 Au 06/11/2025 »). Un intervalle demi-ouvert fermerait
 * l'école un jour de trop ou un jour de moins, et personne ne le verrait avant
 * le rapport de fin de trimestre.
 *
 * Une fermeture sans cycle vaut pour toute l'école.
 */
export function inHoliday(date, holidays, cycle) {
  const d = toDay(date);
  if (!d) return null;
  for (const h of holidays ?? []) {
    if (h.cycle && cycle && h.cycle !== cycle) continue;
    const from = toDay(h.startDate);
    const to = toDay(h.endDate ?? h.startDate);
    if (!from || !to) continue;
    if (d >= from && d <= to) return { title: h.title ?? null, kind: h.kind ?? 'vacances' };
  }
  return null;
}

/**
 * L'école est-elle ouverte ce jour-là, et sinon POURQUOI.
 *
 * La raison compte autant que la réponse : l'écran doit pouvoir afficher
 * « vacances de mi-année » plutôt que refuser sans rien dire.
 *
 * L'ORDRE DES RAISONS EST FIGÉ, parce que plusieurs peuvent s'appliquer le même
 * jour et que le libellé affiché en dépend :
 *   1. hors-annee — au-delà de la période d'enseignement, rien d'autre ne compte
 *   2. vacances / ferie — plus informatif qu'un week-end, et c'est ce que le
 *      parent et le clerc reconnaissent
 *   3. week-end — le cas ordinaire, qui n'a pas de nom à donner
 */
export function schoolDayStatus(date, { teachingDays, holidays, range, cycle } = {}) {
  const d = toDay(date);
  if (!d) return { open: false, reason: 'hors-annee', label: 'Date invalide' };

  if (range?.start && d < toDay(range.start)) {
    return { open: false, reason: 'hors-annee', label: "Avant la rentrée" };
  }
  if (range?.end && d > toDay(range.end)) {
    return { open: false, reason: 'hors-annee', label: "Après la fin de l'année" };
  }

  const h = inHoliday(d, holidays, cycle);
  if (h) {
    return {
      open: false,
      reason: h.kind === 'ferie' ? 'ferie' : 'vacances',
      label: h.title ?? (h.kind === 'ferie' ? 'Jour férié' : 'Vacances'),
    };
  }

  // `teachingDays` omis vaut lundi–samedi, le rythme marocain courant. Une école
  // qui ne travaille pas le samedi le déclare ; l'inverse — supposer cinq jours —
  // fermerait un jour d'école sans que personne ne l'ait demandé.
  const days = teachingDays?.length ? teachingDays : [1, 2, 3, 4, 5, 6];
  if (!days.includes(isoDay(d))) {
    return { open: false, reason: 'week-end', label: 'Jour non travaillé' };
  }

  return { open: true, reason: null, label: null };
}

/** Raccourci quand seule la réponse compte. */
export function isSchoolDay(date, opts) {
  return schoolDayStatus(date, opts).open;
}

/**
 * Tous les jours d'école entre deux dates, BORNES INCLUSES.
 *
 * Sert au tableau des feuilles manquantes et au dénominateur d'un taux
 * d'absentéisme. La boucle avance jour par jour plutôt que de calculer : un
 * calcul devrait tenir compte des fériés, des vacances et du rythme
 * hebdomadaire à la fois, et se tromperait un jour sur un cas limite.
 */
export function schoolDaysBetween(from, to, opts = {}) {
  const start = toDay(from);
  const end = toDay(to);
  if (!start || !end || start > end) return [];

  const out = [];
  for (let d = start; d <= end; d = nextDay(d)) {
    if (isSchoolDay(d, opts)) out.push(d);
  }
  return out;
}

/**
 * Les séances que porte une journée.
 *
 * Sans emploi du temps, c'est la grille seule : les ordinaux 1..n avec leurs
 * libellés et leurs horaires. La séance EST un ordinal — « Séance 1 » vaut
 * 08h30-10h45 pour une classe et 08h30-09h15 pour une autre — et c'est ce qui
 * permet de saisir une absence par séance sans qu'un emploi du temps existe.
 */
export function seancesForDay(date, { grid } = {}) {
  const d = toDay(date);
  if (!d || !grid) return [];
  return [...(grid.slots ?? [])]
    .sort((a, b) => a.order - b.order)
    .map((s) => ({
      seance: s.order,
      label: s.label || `Séance ${s.order}`,
      startTime: s.startTime ?? null,
      endTime: s.endTime ?? null,
    }));
}

/**
 * Les feuilles d'appel ATTENDUES sur une période.
 *
 * C'est ce que le tableau des oublis compare au saisi : chaque classe, chaque
 * jour d'école de son cycle, chaque séance de la grille de ce cycle. Une classe
 * dont le cycle n'a pas de grille n'attend rien — plutôt que d'inventer un
 * rythme qu'on lui imposerait.
 */
export function expectedRollCalls(from, to, { classes, grids, holidays, range } = {}) {
  const byCycle = new Map((grids ?? []).map((g) => [g.cycle, g]));
  const out = [];

  for (const cls of classes ?? []) {
    const grid = byCycle.get(cls.cycle);
    if (!grid) continue;
    const days = schoolDaysBetween(from, to, {
      teachingDays: grid.teachingDays,
      holidays,
      range,
      cycle: cls.cycle,
    });
    for (const day of days) {
      for (const s of seancesForDay(day, { grid })) {
        out.push({ classId: cls.id, cycle: cls.cycle, date: day, seance: s.seance });
      }
    }
  }
  return out;
}

/**
 * Le taux de présence d'une feuille.
 *
 * Jamais stocké : il se recalcule, et une valeur figée se mettrait à mentir dès
 * qu'une absence est corrigée. Même raisonnement que pour les impayés, qui ne
 * sont jamais un drapeau en base.
 */
export function attendanceRate({ expectedCount, absentCount } = {}) {
  const total = Number(expectedCount) || 0;
  if (total <= 0) return 0;
  const present = Math.max(0, total - (Number(absentCount) || 0));
  return Math.round((present / total) * 1000) / 10;
}

/**
 * Le compte d'un élève sur une plage, à partir de ses seules exceptions.
 *
 * `justifié` est ORTHOGONAL à `absence`/`retard` : justifier une absence la
 * déplace entre deux compteurs et laisse le total inchangé. C'est ce que le test
 * vérifie, parce que c'est l'erreur qu'on ferait en additionnant naïvement.
 */
export function summarize(entries, { from, to } = {}) {
  const start = from ? toDay(from) : null;
  const end = to ? toDay(to) : null;

  const acc = {
    absences: 0,
    absencesJustifiees: 0,
    absencesNonJustifiees: 0,
    retards: 0,
    retardsJustifies: 0,
    minutesRetard: 0,
  };

  for (const e of entries ?? []) {
    const d = toDay(e.date);
    if (!d) continue;
    if (start && d < start) continue;
    if (end && d > end) continue;

    if (e.kind === 'retard') {
      acc.retards += 1;
      if (e.justified) acc.retardsJustifies += 1;
      acc.minutesRetard += Number(e.minutes) || 0;
    } else {
      acc.absences += 1;
      if (e.justified) acc.absencesJustifiees += 1;
      else acc.absencesNonJustifiees += 1;
    }
  }
  return acc;
}
