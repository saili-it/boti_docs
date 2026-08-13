/**
 * Le départ d'un élève — ce qui l'autorise, et ce qui le retient.
 *
 * Ce module ne touche NI la base NI le réseau : c'est la raison pour laquelle
 * il peut être importé par le navigateur ET par le serveur. L'écran grise le
 * bouton avec `refusDeDepart()`, la route refuse avec `refusDeDepart()`. Écrite
 * deux fois, la règle divergerait d'un cas — et c'est toujours le cas
 * intéressant qui manquerait d'un côté.
 *
 * Deux verrous, de natures différentes :
 *
 *   les DOCUMENTS  — un manque administratif, qui se corrige en remettant le
 *                    document. Personne ne peut passer outre.
 *   l'ARGENT       — une créance. Elle peut être abandonnée, mais c'est une
 *                    décision comptable lourde, pas un clic de secrétariat.
 *
 * D'où l'asymétrie : la dérogation ne lève QUE le verrou de l'argent.
 */

/** Ce que l'école regarde : l'année qui se termine, et elle seule. */
export const PERIMETRE_SOLDE = 'annee-qui-se-termine';

/** Les raisons de refus, dans l'ordre où on les rencontre. */
export const MOTIFS_DE_REFUS = {
  PAS_UN_DEPART: 'pas-un-depart',
  DOCUMENTS: 'documents-manquants',
  IMPAYE: 'impaye',
  DEROGATION_SANS_DROIT: 'derogation-sans-droit',
  DEROGATION_SANS_MOTIF: 'derogation-sans-motif',
};

/**
 * Reste-t-il quelque chose à réclamer ?
 *
 * On compare à un CENTIME près, pas à zéro. Les montants traversent des
 * divisions (une remise en pourcentage, un échéancier en dix mensualités) et
 * un solde de 0,000000001 DH n'est pas une dette — c'est un arrondi. Bloquer
 * un départ là-dessus serait incompréhensible au guichet.
 */
export function resteDu(solde) {
  return Number(solde ?? 0) > 0.005;
}

/**
 * La question complète : cette décision peut-elle être confirmée ?
 *
 * Rend `null` quand oui, sinon un refus qui porte de quoi l'AFFICHER — le
 * montant, le nombre d'échéances, les documents nommés. Un refus qui dit
 * seulement « impossible » oblige la personne au guichet à deviner, et elle
 * appellera l'administration.
 *
 * @param {object} etat
 * @param {string} etat.decision           la décision en base (doit valoir 'departed')
 * @param {number} etat.solde              reste dû de l'année qui se termine
 * @param {number} [etat.echeancesDues]    combien d'échéances le composent
 * @param {string[]} [etat.documentsManquants] documents de sortie obligatoires non remis
 * @param {object} [derogation]
 * @param {boolean} [derogation.demandee]  la dérogation est-elle invoquée ?
 * @param {boolean} [derogation.autorisee] l'auteur détient-il `finance:avoir` ?
 * @param {string}  [derogation.motif]     pourquoi la créance est abandonnée
 */
export function refusDeDepart(etat = {}, derogation = {}) {
  const {
    decision = null,
    solde = 0,
    echeancesDues = 0,
    documentsManquants = [],
  } = etat;

  if (decision !== 'departed') {
    return {
      motif: MOTIFS_DE_REFUS.PAS_UN_DEPART,
      label: "Cette décision n'est pas un départ",
      derogeable: false,
    };
  }

  // Les documents d'abord : c'est le verrou qu'aucun droit ne lève, et
  // l'annoncer en premier évite de faire signer une dérogation à quelqu'un qui
  // serait de toute façon bloqué ensuite.
  if (documentsManquants.length) {
    return {
      motif: MOTIFS_DE_REFUS.DOCUMENTS,
      label:
        documentsManquants.length === 1
          ? `Document de sortie non remis : ${documentsManquants[0]}`
          : `${documentsManquants.length} documents de sortie obligatoires non remis`,
      documents: documentsManquants,
      derogeable: false,
    };
  }

  if (!resteDu(solde)) return null;

  const montant = Number(solde);

  // À partir d'ici l'élève doit de l'argent. Sans dérogation invoquée, on
  // refuse en disant COMBIEN — c'est le chiffre qui permet d'agir.
  if (!derogation.demandee) {
    return {
      motif: MOTIFS_DE_REFUS.IMPAYE,
      label: `${montant.toFixed(2)} DH restent dus sur l'année qui se termine`,
      montant,
      echeancesDues,
      derogeable: true,
    };
  }

  // La dérogation est invoquée. Le droit se vérifie AVANT le motif : reprocher
  // un motif manquant à quelqu'un qui n'a de toute façon pas le droit serait
  // l'envoyer écrire un texte pour rien.
  if (!derogation.autorisee) {
    return {
      motif: MOTIFS_DE_REFUS.DEROGATION_SANS_DROIT,
      label: "Abandonner une créance demande le droit « Émettre un avoir » (finance:avoir)",
      montant,
      derogeable: false,
    };
  }

  if (!String(derogation.motif ?? '').trim()) {
    return {
      motif: MOTIFS_DE_REFUS.DEROGATION_SANS_MOTIF,
      label: 'Un motif est obligatoire pour laisser partir un élève non soldé',
      montant,
      derogeable: false,
    };
  }

  return null;
}

/**
 * Le départ passe-t-il ? Enveloppe lisible de `refusDeDepart`, pour les appels
 * où l'on ne veut qu'un booléen.
 */
export function departAutorise(etat, derogation) {
  return refusDeDepart(etat, derogation) === null;
}

/**
 * Ce départ a-t-il été autorisé MALGRÉ un impayé ?
 *
 * Sert à l'enregistrement : c'est cette réponse qui décide si l'on grave une
 * dérogation sur la décision. Un départ soldé n'en porte pas, même si la case
 * a été cochée par erreur — on ne trace pas un abandon de créance qui n'a pas
 * eu lieu.
 */
export function derogationEffective(etat = {}, derogation = {}) {
  return Boolean(derogation.demandee) && resteDu(etat.solde);
}
