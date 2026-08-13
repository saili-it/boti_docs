// Tarification (services, grille tarifaire, remises & raisons, tuition)
export { default as tarificationRoutes } from './routes/tarification.routes.js';
export {
  serviceService,
  discountReasonService,
  discountService,
  grilleTarifService,
  tuitionService,
} from './services/tarification.service.js';

// Remises GRANTED to a dossier (several per dossier, optionally recurring).
export { remiseService } from './services/remise.service.js';

// Dépenses (rubriques + transactions) & their fixed catégories
export { default as expenseRoutes } from './routes/expense.routes.js';
export {
  expenseService, expenseRubriqueService, expenseDocumentService,
  EXPENSE_STATES, EXPENSE_STATE_LABEL,
} from './services/expense.service.js';
export {
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_CODES,
  isExpenseCategory,
} from './constants/expense-categories.js';

// Bank accounts (comptes bancaires de l'école — used for payments)
export { default as bankAccountRoutes } from './routes/bank-account.routes.js';
export { bankAccountService } from './services/bank-account.service.js';
export {
  createBankAccountSchema,
  updateBankAccountSchema,
} from './schemas/bank-account.schema.js';

// Billing — facture / payments / journal. The signature step (which creates the
// élève) lives in @boti/schooling and calls into billingService; finance never
// imports schooling.
export { default as billingRoutes } from './routes/billing.routes.js';
export { billingService, FACTURE_INCLUDE } from './services/billing.service.js';
export { default as receiptRoutes } from './routes/receipt.routes.js';
export { receiptService } from './services/receipt.service.js';
export { default as recouvrementRoutes } from './routes/recouvrement.routes.js';
export { recouvrementService } from './services/recouvrement.service.js';
export { default as reportRoutes } from './routes/report.routes.js';
export { reportService } from './services/report.service.js';
export { default as avoirRoutes } from './routes/avoir.routes.js';
export { avoirService, AVOIR_MOTIFS } from './services/avoir.service.js';

// Validation et annulation des règlements — le chèque devient de l'argent ici.
export { default as reglementRoutes } from './routes/reglement.routes.js';
export { reglementService } from './services/reglement.service.js';
export {
  REGLEMENT_STATUS, REGLEMENT_STATUSES, initialStatus, needsValidation,
} from './constants/reglement.js';
export {
  RECOUVREMENT_ACTIONS,
  RECOUVREMENT_RESULTS,
  RECOUVREMENT_STATES,
} from './constants/recouvrement.js';
// WHO a financial document concerns — shared by every finance list that names a
// parent, so they cannot drift on the prospect-vs-contact-snapshot rule.
export { party, INSCRIPTION_PARTY_SELECT, inscriptionSearchFilter } from './services/party.js';
export { echeancierService, ECHEANCE_STATUS } from './services/echeancier.service.js';
export {
  FACTURE_STATUS,
  createPaymentSchema,
  paymentsJournalQuery,
  generateFactureSchema,
  remiseEntrySchema,
  setRemisesSchema,
  encaissementsQuery,
} from './schemas/billing.schema.js';

// L'arithmétique du solde, partagée hors du module finance.
//
// `stillOwed` déduit le payé, les avoirs ET les règlements remis mais pas
// encore constatés en banque : c'est « ce qu'il reste vraiment à réclamer ».
// La gestion de fin d'année s'en sert pour refuser le départ d'un élève non
// soldé. Recopier ce calcul ailleurs le ferait diverger le jour où un
// quatrième terme s'ajoute — et deux réponses au « combien doit-il ? » est
// pire qu'aucune.
export { stillOwed } from './services/caches.js';
