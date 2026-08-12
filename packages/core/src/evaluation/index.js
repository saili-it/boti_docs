import { toDay, dayKey, schoolDayStatus } from '../seances/index.js';

/**
 * Le planning des évaluations.
 *
 * ------------------------------------------------------------------------
 * DEUX FAMILLES QUI NE SE MÉLANGENT PAS : LES REFUS ET LES SIGNAUX.
 * ------------------------------------------------------------------------
 *
 * REFUSER, c'est pour l'incohérence matérielle — une épreuve un dimanche, ou
 * un contrôle du trimestre 1 posé en avril. Ces dates ne veulent rien dire, et
 * les accepter produirait un planning que personne ne peut suivre.
 *
 * SIGNALER, c'est pour tout le reste : le cinquième contrôle quand la
 * programmation en prévoit quatre, la deuxième épreuve du même jour, la semaine
 * surchargée. Ce sont des écarts RÉELS mais parfois justifiés — un rattrapage,
 * un examen national qui tombe le jour qu'il tombe. Les refuser obligerait à
 * mentir sur la programmation pour poser une date vraie.
 *
 * C'est pour ça que ce module a un valideur, et c'est à LUI que les signaux
 * s'adressent. Les refuser d'office lui retirerait la décision qu'on lui
 * demande de prendre.
 *
 * ------------------------------------------------------------------------
 * LE VRAI DANGER EST INVISIBLE DEPUIS UNE MATIÈRE.
 * ------------------------------------------------------------------------
 *
 * Trois professeurs posent chacun un contrôle le même mardi. Aucun des trois
 * ne fait d'erreur, aucun ne peut voir les deux autres, et la classe subit
 * trois épreuves dans la journée. `signaux()` compte donc TOUTES les épreuves
 * de la classe, pas celles de la matière.
 *
 * Le module est PUR : l'écran du professeur l'appelle pour avertir avant
 * d'envoyer, celui du valideur pour montrer ce qu'il approuve. Écrite deux
 * fois, la règle finirait par annoncer un conflit que le serveur ignore.
 */

/**
 * Les types d'évaluation.
 *
 * Cinq valeurs figées par le ministère : une école ne les renomme pas et n'en
 * invente pas. Le vocabulaire vit donc EN CODE, comme les états de
 * recouvrement — une table aurait demandé un écran de paramétrage pour une
 * liste que personne ne peut modifier.
 *
 * ICI, dans le module pur, parce que TROIS endroits le lisent : la
 * programmation qui compte les épreuves, le planning qui les date, et l'écran
 * qui les propose. Recopié dans chacun, il aurait divergé au premier type
 * ajouté — et c'est le genre d'écart qu'aucun test ne rattrape, puisque chaque
 * copie reste cohérente avec elle-même.
 */
export const EVALUATION_KINDS = Object.freeze([
  { code: 'controle_continu', label: 'Contrôle Continu' },
  { code: 'activite_integree', label: 'Activité Intégrée' },
  { code: 'examen_local', label: 'Examen Local' },
  { code: 'examen_regional', label: 'Examen Régional' },
  { code: 'examen_national', label: 'Examen National' },
]);

export const EVALUATION_KIND_CODES = Object.freeze(EVALUATION_KINDS.map((k) => k.code));

export const libelleKind = (code) =>
  EVALUATION_KINDS.find((k) => k.code === code)?.label ?? code;

/** Les états d'une évaluation. En code, jamais en enum Prisma. */
export const EVALUATION_STATES = Object.freeze([
  { code: 'proposed', label: 'Proposée', hint: "En attente de la décision du responsable pédagogique." },
  { code: 'validated', label: 'Validée', hint: "Annoncée : elle apparaît au calendrier de la classe." },
  { code: 'refused', label: 'Refusée', hint: 'Non annoncée. Le motif du refus est conservé.' },
]);

export const EVALUATION_STATE_CODES = Object.freeze(EVALUATION_STATES.map((s) => s.code));

export const libelleEtat = (code) =>
  EVALUATION_STATES.find((s) => s.code === code)?.label ?? code;

/**
 * Ce qui rend une date IMPOSSIBLE.
 *
 * Rend une liste de raisons nommées, jamais un booléen : « date invalide »
 * n'aide personne à comprendre pourquoi le 3 avril refuse un contrôle du
 * premier trimestre.
 */
export function refusDeDate(date, { periode, teachingDays, holidays, range, cycle } = {}) {
  const out = [];
  const d = toDay(date);
  if (!d) {
    out.push({ type: 'date-invalide', label: 'Date illisible' });
    return out;
  }

  // L'école est-elle ouverte ? Sans canevas ni calendrier, on ne prétend pas
  // le savoir — et on n'invente pas un refus.
  if (teachingDays || holidays || range) {
    const statut = schoolDayStatus(d, { teachingDays, holidays, range, cycle });
    if (!statut.open) out.push({ type: `ecole-${statut.reason}`, label: statut.label });
  }

  // La période borne l'épreuve : un contrôle du trimestre 1 posé en avril ne
  // compte dans aucune moyenne, et son quota se lirait sur la mauvaise ligne.
  if (periode?.startDate && periode?.endDate) {
    const debut = toDay(periode.startDate);
    const fin = toDay(periode.endDate);
    if (debut && fin && (d < debut || d > fin)) {
      out.push({
        type: 'hors-periode',
        label: `Hors de ${periode.label ?? 'la période'} (${dayKey(debut)} → ${dayKey(fin)})`,
      });
    }
  }

  return out;
}

/**
 * Ce qui mérite l'attention du valideur, sans empêcher la déclaration.
 *
 * @param {object}   evaluation          celle qu'on pose (ou déplace)
 * @param {object[]} autres              les évaluations DE LA CLASSE, toutes matières
 * @param {number?}  quota               ce que la programmation prévoit pour ce type
 * @param {number}   dejaDeCeType        combien de ce type sont déjà posées
 * @param {object}   regle               { maxParJour, maxParSemaine } — nulls = pas de limite
 */
export function signaux(evaluation, {
  autres = [], quota = null, dejaDeCeType = 0, regle = {},
} = {}) {
  const out = [];
  const d = toDay(evaluation?.date);
  if (!d) return out;

  // Ne jamais se compter soi-même : déplacer une épreuve la ferait entrer en
  // conflit avec elle-même, et le valideur chercherait longtemps le doublon.
  const voisines = (autres ?? []).filter((a) => a.id !== evaluation?.id && a.state !== 'refused');

  // Le quota de la programmation. `dejaDeCeType` exclut déjà celle-ci.
  if (quota != null && dejaDeCeType + 1 > quota) {
    out.push({
      type: 'quota-depasse',
      label: `${dejaDeCeType + 1}ᵉ de ce type alors que la programmation en prévoit ${quota}`,
    });
  }

  // La journée de la classe — le conflit qu'aucun professeur ne peut voir seul.
  const memeJour = voisines.filter((a) => sameDay(a.date, d));
  if (regle.maxParJour != null && memeJour.length + 1 > regle.maxParJour) {
    out.push({
      type: 'trop-le-meme-jour',
      label: `${memeJour.length + 1} évaluations le même jour pour cette classe (maximum ${regle.maxParJour})`,
      autres: memeJour.map((a) => a.uniteLabel ?? a.title).filter(Boolean),
    });
  } else if (memeJour.length > 0 && regle.maxParJour == null) {
    // Aucune règle déclarée : on ne fabrique pas de seuil, mais on ne tait pas
    // le fait qu'il y en a déjà une ce jour-là.
    out.push({
      type: 'deja-ce-jour',
      label: `Cette classe a déjà ${memeJour.length} évaluation${memeJour.length > 1 ? 's' : ''} ce jour-là`,
      autres: memeJour.map((a) => a.uniteLabel ?? a.title).filter(Boolean),
    });
  }

  // La semaine de la classe.
  if (regle.maxParSemaine != null) {
    const memeSemaine = voisines.filter((a) => sameWeek(a.date, d));
    if (memeSemaine.length + 1 > regle.maxParSemaine) {
      out.push({
        type: 'trop-la-meme-semaine',
        label: `${memeSemaine.length + 1} évaluations dans la semaine (maximum ${regle.maxParSemaine})`,
      });
    }
  }

  return out;
}

/**
 * Le rang d'une évaluation dans son type — « le 2ᵉ contrôle ».
 *
 * DÉDUIT DE L'ORDRE DES DATES, jamais stocké. Le stocker obligerait à
 * renuméroter tout le trimestre à chaque date déplacée — et une date qui bouge
 * est la chose la plus banale de ce module, puisque la déplacer est
 * précisément ce que la validation permet de discuter.
 */
export function rangDe(evaluations, id) {
  const memeType = [...(evaluations ?? [])]
    .filter((e) => e.state !== 'refused')
    .sort((a, b) => {
      const da = dayKey(a.date) ?? '';
      const db = dayKey(b.date) ?? '';
      return da.localeCompare(db) || String(a.id).localeCompare(String(b.id));
    });
  const i = memeType.findIndex((e) => e.id === id);
  return i < 0 ? null : { rang: i + 1, total: memeType.length };
}

/**
 * Modifier la date d'une évaluation validée la ramène en attente.
 *
 * Ce qui avait été approuvé, c'était une DATE — pas une intention. Et une date
 * déplacée peut créer ailleurs le conflit que la validation cherche à éviter :
 * la laisser validée reviendrait à approuver ce que personne n'a regardé.
 *
 * Le reste — titre, description, heure — ne remet rien en cause : préciser
 * « chapitres 1 à 3 » après coup ne change ni le jour, ni la charge de la
 * classe.
 */
export function etatApresModification(evaluation, changements = {}) {
  if (evaluation?.state !== 'validated') return evaluation?.state ?? 'proposed';
  const bougeDate = 'date' in changements
    && dayKey(changements.date) !== dayKey(evaluation.date);
  return bougeDate ? 'proposed' : 'validated';
}

/* ------------------------------------------------------------------ outils */

function sameDay(a, b) {
  const x = dayKey(a);
  const y = dayKey(b);
  return Boolean(x && y && x === y);
}

/** La semaine ISO, du lundi au dimanche. */
function sameWeek(a, b) {
  const x = toDay(a);
  const y = toDay(b);
  if (!x || !y) return false;
  return dayKey(lundiDe(x)) === dayKey(lundiDe(y));
}

function lundiDe(d) {
  const jour = d.getUTCDay() === 0 ? 7 : d.getUTCDay();
  return new Date(d.getTime() - (jour - 1) * 86400000);
}

/**
 * La moyenne d'une épreuve, et ce qu'il reste à corriger.
 *
 * ------------------------------------------------------------------------
 * UN ABSENT N'EST PAS UN ZÉRO, ET UN NON-SAISI N'EST NI L'UN NI L'AUTRE.
 * ------------------------------------------------------------------------
 *
 * Compter l'absent comme zéro punirait deux fois : l'élève de son absence, la
 * classe de sa moyenne. Compter le non-saisi comme zéro ferait s'effondrer la
 * moyenne d'une classe à moitié corrigée, et le professeur chercherait la
 * cause dans les copies.
 *
 * La moyenne ne porte donc QUE sur les notes réellement saisies, et le reste
 * est rendu à part pour que l'écran puisse dire « 12 sur 22 corrigées » plutôt
 * que d'afficher un chiffre qui a l'air d'être le bon.
 *
 * Jamais stockée : elle se recalcule, et une valeur figée se met à mentir dès
 * qu'une note est corrigée.
 */
export function moyenneEpreuve(notes = [], { base = 20 } = {}) {
  const lignes = notes ?? [];
  const notees = lignes.filter((n) => !n.absent && n.value != null && Number.isFinite(Number(n.value)));
  const absents = lignes.filter((n) => n.absent).length;
  const somme = notees.reduce((t, n) => t + Number(n.value), 0);

  return {
    base,
    notees: notees.length,
    absents,
    // Arrondie à deux décimales, comme la référence l'affiche — mais calculée
    // sur les valeurs exactes : arrondir avant de sommer décale la moyenne.
    moyenne: notees.length ? Math.round((somme / notees.length) * 100) / 100 : null,
    // La plus haute et la plus basse, qui disent si la moyenne cache un écart.
    min: notees.length ? Math.min(...notees.map((n) => Number(n.value))) : null,
    max: notees.length ? Math.max(...notees.map((n) => Number(n.value))) : null,
  };
}

/** Une note est-elle recevable sur ce barème ? */
export function noteValide(valeur, base = 20) {
  if (valeur == null || valeur === '') return true; // « pas encore saisie »
  const n = Number(valeur);
  return Number.isFinite(n) && n >= 0 && n <= Number(base);
}
