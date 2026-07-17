// The 4 fixed grandes catégories a school expense is classified into.
// Codes are stored on Expense.category / ExpenseRubrique.category; labels are FR.
// This is the single source of truth shared by the backend (validation) and the
// frontend (display) — keep the codes in sync with the frontend mirror.

export const EXPENSE_CATEGORIES = Object.freeze([
  { code: 'PERSONNEL', label: 'Personnel' },
  { code: 'FONCTIONNEMENT', label: 'Fonctionnement' },
  { code: 'INVESTISSEMENT', label: 'Investissement' },
  { code: 'DIVERS', label: 'Divers' },
]);

/** Just the category codes (e.g. for a Zod enum). */
export const EXPENSE_CATEGORY_CODES = Object.freeze(EXPENSE_CATEGORIES.map((c) => c.code));

/** Is `code` one of the 4 known categories? */
export function isExpenseCategory(code) {
  return EXPENSE_CATEGORY_CODES.includes(code);
}
