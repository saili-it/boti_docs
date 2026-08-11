/**
 * Le périmètre : quelles classes une personne a le droit de voir.
 *
 * ------------------------------------------------------------------------
 * LA RÈGLE ÉCHOUE FERMÉ, ET C'EST TOUT L'INTÉRÊT DU MODULE.
 * ------------------------------------------------------------------------
 *
 * La version qui vient naturellement à l'esprit — « restreindre à ses
 * affectations S'IL EN A » — donne l'école entière à un enseignant dont les
 * affectations ne sont pas encore saisies. Elle échoue OUVERT, silencieusement,
 * et précisément le jour de la rentrée où personne n'a encore rien saisi.
 *
 * Ce dépôt a déjà corrigé ce défaut une fois, dans `scope/year-lock.js`. Ici la
 * règle est donc écrite à l'envers : le périmètre est VIDE par défaut, et ne
 * s'ouvre que sur une permission explicite ou sur des affectations existantes.
 * Aucune liste vide ne se lit jamais comme « tout ».
 *
 * Trois cas, dans cet ordre :
 *
 *   1. `toutesLesClasses`     → tout. C'est la direction, la vie scolaire, le
 *                               responsable pédagogique — ceux dont le métier
 *                               est de voir l'établissement.
 *   2. pas d'`employeeId`     → RIEN. Un compte qui n'est rattaché à aucun
 *                               employé ne peut être le titulaire d'aucune
 *                               classe. Ce n'est pas une erreur à contourner :
 *                               c'est un compte mal configuré, et lui ouvrir
 *                               l'école « en attendant » est exactement le
 *                               défaut qu'on évite.
 *   3. sinon                  → ses affectations, et rien qu'elles. Zéro
 *                               affectation reste zéro classe.
 *
 * Le module est PUR : le navigateur l'importe pour griser ce qu'il ne peut pas
 * ouvrir, le serveur pour le refuser. Écrite deux fois, la règle finirait par
 * dire deux choses — et celle des deux qui ment serait celle du serveur.
 */

/**
 * Le périmètre d'une personne.
 *
 * @param {object}   options
 * @param {boolean}  options.toutesLesClasses  détient la permission de tout voir
 * @param {string?}  options.employeeId        l'employé derrière ce compte
 * @param {string[]} options.classIdsAffectes  les classes où elle enseigne
 * @returns {{ toutes: boolean, classIds: string[], employeeId: string|null, raison: string }}
 */
export function perimetreClasses({
  toutesLesClasses = false,
  employeeId = null,
  classIdsAffectes = null,
} = {}) {
  if (toutesLesClasses) {
    return { toutes: true, classIds: [], employeeId, raison: 'permission' };
  }
  if (!employeeId) {
    // Ni employé, ni permission : le compte n'a aucun titre à voir une classe.
    return { toutes: false, classIds: [], employeeId: null, raison: 'compte-sans-employe' };
  }
  const ids = [...new Set((classIdsAffectes ?? []).filter(Boolean))].sort();
  return {
    toutes: false,
    classIds: ids,
    // QUI est ce périmètre. Le porter permet de descendre de la classe à la
    // SÉANCE — deux professeurs partagent une classe sans partager ses heures.
    employeeId,
    // La raison sert le message d'écran : « aucune classe » et « pas encore
    // affecté » demandent deux gestes différents de la part de qui le lit.
    raison: ids.length ? 'affectations' : 'aucune-affectation',
  };
}

/** Cette classe est-elle dans le périmètre ? */
export function autoriseClasse(perimetre, classId) {
  if (!perimetre || !classId) return false;
  if (perimetre.toutes) return true;
  return (perimetre.classIds ?? []).includes(classId);
}

/**
 * Le périmètre laisse-t-il quoi que ce soit passer ?
 *
 * Sert à distinguer, à l'écran, « aucun résultat » (la recherche n'a rien
 * trouvé) de « aucun droit » (il n'y avait rien à chercher). Les deux affichent
 * une liste vide, et les confondre envoie l'utilisateur chercher une donnée
 * qu'on ne lui montrera jamais.
 */
export function perimetreVide(perimetre) {
  return !perimetre?.toutes && !(perimetre?.classIds ?? []).length;
}

/**
 * Le message qui explique un périmètre vide.
 *
 * Ici parce que les deux côtés l'affichent, et qu'un « Accès refusé » nu envoie
 * l'utilisateur ouvrir un ticket alors que le geste correctif tient en une
 * phrase.
 */
export function messagePerimetre(perimetre) {
  switch (perimetre?.raison) {
    case 'compte-sans-employe':
      return "Ce compte n'est rattaché à aucun employé : il ne peut être titulaire d'aucune classe. "
        + 'Rattachez-le depuis la fiche de l’employé, onglet « Comptes ».';
    case 'aucune-affectation':
      return "Aucune classe ne vous est affectée pour cette année scolaire. "
        + 'L’affectation se fait depuis « Affectation des enseignants ».';
    default:
      return '';
  }
}

/**
 * Cette SÉANCE est-elle la sienne ?
 *
 * Plus fin que `autoriseClasse`, et il le fallait : deux professeurs partagent
 * une classe sans partager ses heures. Le mardi, le CE1 a cinq heures d'arabe
 * et une de français ; le professeur de français n'a pas à faire l'appel des
 * cinq autres, et surtout pas à corriger celui qu'un collègue a saisi.
 *
 * La permission de tout voir passe outre — c'est elle que détient la vie
 * scolaire, qui saisit pour un absent ou un remplaçant.
 */
export function autoriseSeance(perimetre, cours) {
  if (!perimetre || !cours) return false;
  if (perimetre.toutes) return true;
  if (!autoriseClasse(perimetre, cours.classId)) return false;
  // Une séance SANS enseignant n'est à personne en particulier : la refuser à
  // tout le monde la rendrait impossible à saisir, alors que c'est justement
  // celle qu'il faut rattraper.
  if (!cours.employeeId) return true;
  return Boolean(perimetre.employeeId) && cours.employeeId === perimetre.employeeId;
}
