/**
 * Le cycle de vie d'un règlement.
 *
 * Un chèque n'est pas de l'argent. Tant que la banque ne l'a pas confirmé,
 * l'école DÉTIENT un papier, elle n'a rien encaissé — et un chèque sans
 * provision effacerait une créance si on le comptait tout de suite. Les
 * espèces et la carte, elles, sont acquises au comptoir.
 *
 * D'où deux portes d'entrée pour un même geste : « Encaisser » quand l'argent
 * est là, « Enregistrer » quand il est promis par un moyen qui peut revenir.
 *
 * Le vocabulaire vit dans le code, comme les catégories de dépense et le
 * vocabulaire de relance : ce sont des règles métier, pas une configuration
 * d'école. Une table inviterait des variantes par établissement que chaque
 * rapport devrait ensuite réconcilier.
 */

export const REGLEMENT_STATUS = {
  /** Reçu, pas encore constaté en banque. Ne compte pas comme encaissé. */
  PENDING: 'pending',
  /** L'argent est acquis à l'école. */
  VALIDATED: 'validated',
  /** Éteint, avec son motif. La ligne reste au journal. */
  CANCELLED: 'cancelled',
};

export const REGLEMENT_STATUSES = [
  { code: REGLEMENT_STATUS.PENDING, label: 'En attente de validation' },
  { code: REGLEMENT_STATUS.VALIDATED, label: 'Validé' },
  { code: REGLEMENT_STATUS.CANCELLED, label: 'Annulé' },
];

export const REGLEMENT_STATUS_CODES = REGLEMENT_STATUSES.map((s) => s.code);

/**
 * Les moyens de paiement acquis au comptoir.
 *
 * Tout le reste — chèque, virement — passe par la validation. La liste est
 * écrite dans ce sens (ce qui est immédiat) plutôt que dans l'autre : ajouter
 * un moyen de paiement exotique demain doit le rendre différé PAR DÉFAUT, pas
 * l'encaisser en silence parce que personne n'a pensé à l'inscrire ici.
 */
export const IMMEDIATE_METHODS = new Set(['cash', 'carte']);

/** Le statut qu'un règlement prend à la saisie, selon son moyen. */
export const initialStatus = (method) =>
  IMMEDIATE_METHODS.has(method) ? REGLEMENT_STATUS.VALIDATED : REGLEMENT_STATUS.PENDING;

/** Ce moyen de paiement demande-t-il une validation ? */
export const needsValidation = (method) => !IMMEDIATE_METHODS.has(method);
