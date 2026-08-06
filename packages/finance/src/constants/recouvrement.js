/**
 * The vocabularies of a relance.
 *
 * Code-owned rather than table-owned, and mirrored on the frontend the way the
 * expense categories are (see expense-categories.js): these are a fixed
 * business vocabulary, not something an école configures. A table would invite
 * per-school variants that every report would then have to reconcile.
 */

/** WHAT was done. */
export const RECOUVREMENT_ACTIONS = [
  { code: 'appel', label: 'Appel téléphonique' },
  { code: 'sms', label: 'SMS' },
  { code: 'whatsapp', label: 'WhatsApp' },
  { code: 'email', label: 'Email' },
  { code: 'courrier', label: 'Courrier' },
  { code: 'convocation', label: 'Convocation' },
  { code: 'visite', label: 'Visite / entretien' },
  { code: 'mise_en_demeure', label: 'Mise en demeure' },
];

/** HOW IT WENT. */
export const RECOUVREMENT_RESULTS = [
  { code: 'joint', label: 'Parent joint' },
  { code: 'injoignable', label: 'Injoignable' },
  { code: 'promesse', label: 'Promesse de paiement' },
  { code: 'refus', label: 'Refus' },
  { code: 'litige', label: 'Litige / contestation' },
  { code: 'regle', label: 'Réglé' },
  { code: 'sans_suite', label: 'Sans suite' },
];

/** Is the relance still live? */
export const RECOUVREMENT_STATES = [
  { code: 'open', label: 'En cours' },
  { code: 'done', label: 'Clôturée' },
  { code: 'cancelled', label: 'Annulée' },
];

export const RECOUVREMENT_ACTION_CODES = RECOUVREMENT_ACTIONS.map((a) => a.code);
export const RECOUVREMENT_RESULT_CODES = RECOUVREMENT_RESULTS.map((r) => r.code);
export const RECOUVREMENT_STATE_CODES = RECOUVREMENT_STATES.map((s) => s.code);
