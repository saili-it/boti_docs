import { toDay, isoDay, dayKey, schoolDayStatus, schoolDaysBetween } from '../seances/index.js';

/**
 * L'appel : qui le doit, quand, et ce qu'il manque.
 *
 * ------------------------------------------------------------------------
 * UNE FEUILLE EST (COURS, JOUR).
 * ------------------------------------------------------------------------
 *
 * Toute la logique de ce module tient dans cette identité. Le cours porte déjà
 * la classe, la matière, l'horaire et le professeur ; le jour porte le reste.
 * De là se déduisent, sans qu'on ait rien à ressaisir :
 *
 *   - QUI doit l'appel               → l'enseignant du cours
 *   - CE QU'IL MANQUE                → jours d'école × cours de ce jour-là,
 *                                      moins les feuilles déjà faites
 *   - SI UNE FEUILLE A UN SENS       → le jour tombe-t-il sur le bon jour de
 *                                      semaine, et l'école ouvre-t-elle ?
 *
 * Le module est PUR. Le navigateur s'en sert pour n'afficher que les séances
 * réellement dues, le serveur pour refuser les autres. Écrite deux fois, la
 * règle finirait par proposer une séance que le serveur refuse — et le
 * professeur croirait à une panne.
 *
 * Les compteurs (`summarize`, `attendanceRate`) vivent déjà dans
 * `@boti/core/seances` et ne sont pas redoublés ici.
 */

/**
 * Ce qu'on peut signaler. En code, jamais en enum Prisma : ajouter un motif
 * ne doit pas demander une migration.
 *
 * `justifié` n'est PAS dans cette liste — c'est un état orthogonal. Un retard
 * se justifie comme une absence, et en faire un troisième genre obligerait à
 * choisir entre « retard » et « retard justifié » au moment de la saisie, quand
 * on ne sait pas encore.
 */
export const ABSENCE_KINDS = Object.freeze([
  { code: 'absent', label: 'Absent', court: 'A' },
  { code: 'retard', label: 'Retard', court: 'R' },
]);

export const ABSENCE_CODES = Object.freeze(ABSENCE_KINDS.map((k) => k.code));

export function libelleKind(code) {
  return ABSENCE_KINDS.find((k) => k.code === code)?.label ?? code;
}

/** Les états d'une demande de justification. */
export const JUSTIFICATION_STATES = Object.freeze([
  { code: 'pending', label: 'En attente' },
  { code: 'accepted', label: 'Acceptée' },
  { code: 'refused', label: 'Refusée' },
]);

export const JUSTIFICATION_CODES = Object.freeze(JUSTIFICATION_STATES.map((s) => s.code));

/**
 * Les cours d'une date donnée.
 *
 * Le filtre est le JOUR DE SEMAINE : l'emploi du temps est une semaine type,
 * pas un calendrier. C'est aussi le garde-fou qui empêche une feuille du mardi
 * de se rattacher à un cours du lundi — l'erreur qu'on ne verrait jamais, parce
 * que la feuille s'enregistrerait sans broncher.
 */
export function coursDuJour(cours, date) {
  const j = isoDay(date);
  if (!j) return [];
  return (cours ?? [])
    .filter((c) => Number(c.weekday) === j)
    .sort((a, b) => String(a.startTime).localeCompare(String(b.startTime))
      || String(a.id).localeCompare(String(b.id)));
}

/** Ce cours a-t-il lieu ce jour-là ? */
export function coursTombeCeJour(cours, date) {
  return Boolean(cours) && isoDay(date) === Number(cours.weekday);
}

/**
 * Une feuille est-elle recevable pour ce cours et ce jour ?
 *
 * Rend une liste de RAISONS, jamais un booléen : « impossible » n'aide personne
 * quand on cherche pourquoi la séance du mardi refuse de s'enregistrer.
 *
 * `canevas` est facultatif — sans lui on ne peut pas dire si l'école est
 * ouverte, et on ne l'invente pas.
 */
export function refusDeFeuille(cours, date, { teachingDays, holidays, range, cycle } = {}) {
  const out = [];
  const d = toDay(date);
  if (!d) {
    out.push({ type: 'date-invalide', label: 'Date illisible' });
    return out;
  }
  if (!cours) {
    out.push({ type: 'cours-inconnu', label: 'Séance introuvable' });
    return out;
  }
  if (!coursTombeCeJour(cours, d)) {
    out.push({
      type: 'mauvais-jour',
      label: "Cette séance n'a pas lieu ce jour-là",
    });
  }
  if (teachingDays || holidays || range) {
    const statut = schoolDayStatus(d, { teachingDays, holidays, range, cycle });
    if (!statut.open) {
      out.push({ type: `ecole-${statut.reason}`, label: statut.label });
    }
  }
  return out;
}

/**
 * Les feuilles ATTENDUES sur une plage.
 *
 * C'est le tableau des oublis, et c'est lui qui installe l'habitude : sans un
 * endroit qui dise « il manque l'appel de la séance de 10 h », la saisie par
 * séance est abandonnée en deux semaines. On la calcule plutôt que de la
 * stocker — une feuille attendue n'existe pas, c'est un manque.
 *
 * `faites` est une liste de clés `coursId|AAAA-MM-JJ`, telles que `cleFeuille`
 * les fabrique.
 */
export function feuillesAttendues(from, to, {
  cours = [], faites = null, teachingDays, holidays, range, cycle,
} = {}) {
  const jours = schoolDaysBetween(from, to, { teachingDays, holidays, range, cycle });
  const dejaFaites = faites instanceof Set ? faites : new Set(faites ?? []);

  const out = [];
  for (const jour of jours) {
    for (const c of coursDuJour(cours, jour)) {
      const cle = cleFeuille(c.id, jour);
      out.push({
        cle,
        coursId: c.id,
        date: jour,
        weekday: Number(c.weekday),
        startTime: c.startTime,
        endTime: c.endTime,
        classId: c.classId ?? null,
        employeeId: c.employeeId ?? null,
        faite: dejaFaites.has(cle),
      });
    }
  }
  return out;
}

/** Ce qui manque, et rien d'autre. */
export function feuillesManquantes(from, to, options = {}) {
  return feuillesAttendues(from, to, options).filter((f) => !f.faite);
}

/** La clé d'une feuille — un cours, un jour. */
export function cleFeuille(coursId, date) {
  const k = dayKey(date);
  return coursId && k ? `${coursId}|${k}` : '';
}

/**
 * L'état d'une feuille faite : combien attendus, combien signalés.
 *
 * `presents` se DÉDUIT, il ne se compte pas — on n'enregistre que l'exception,
 * et une feuille sans ligne est une feuille où tout le monde était là. C'est
 * l'inverse qui serait un piège : zéro ligne pourrait aussi vouloir dire
 * « appel non fait », et seule l'existence de la feuille les sépare.
 */
export function etatFeuille({ expectedCount = 0, entries = [] } = {}) {
  const attendus = Number(expectedCount) || 0;
  const absents = entries.filter((e) => e.kind !== 'retard').length;
  const retards = entries.filter((e) => e.kind === 'retard').length;
  return {
    attendus,
    absents,
    retards,
    signales: entries.length,
    presents: Math.max(0, attendus - absents),
    nonJustifiees: entries.filter((e) => !e.justified).length,
  };
}

/**
 * Qui doit cet appel ?
 *
 * L'enseignant du cours, et personne d'autre — c'est tout l'intérêt d'avoir
 * identifié la feuille par le cours. Rend `null` quand le cours n'a pas
 * d'enseignant : la séance existe, l'appel est dû, mais on ne sait pas de qui
 * l'attendre. Ce n'est pas « personne », et le tableau des oublis doit pouvoir
 * le montrer plutôt que de la faire disparaître.
 */
export function quiDoitLAppel(cours) {
  return cours?.employeeId ?? null;
}
