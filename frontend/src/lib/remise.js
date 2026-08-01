/**
 * Remise (discount) rules for the UI.
 *
 * The CALCULATION is not defined here: it is imported from the same module the
 * server bills with (`packages/core/src/money`, aliased to `@money` in
 * vite.config.js). That module is pure — no imports, no Prisma — so it runs
 * unchanged in the browser.
 *
 * This file used to be a hand-written mirror of it. Two copies of the rounding,
 * the eligibility gates and the clamping meant any fix had to be made twice, and
 * a missed one would show the clerk a different total from the one the facture
 * was written with. Only the display labels live here now.
 */
export {
  round2,
  computeRemise,
  computeRemises,
  remiseBase,
  remiseLabel,
  discountableBase,
  isLineDiscountable,
  appliesToMonthly,
  TUITION_DISCOUNT_POLICY,
} from '@money';

import { DISCOUNT_RECURRENCES as RECURRENCE_VALUES } from '@money';

/* --------------------------------------------------------------- UI labels */

/** WHO may grant a remise (Discount.tier). */
export const DISCOUNT_TIERS = [
  { value: 'standard', label: 'Remise' },
  { value: 'admin', label: 'Remise admin' },
];

/** WHAT a service accepts (Service.discountPolicy) — the dropdown on a service. */
export const DISCOUNT_POLICIES = [
  { value: 'none', label: 'Aucune remise' },
  { value: 'standard', label: 'Remise' },
  { value: 'admin', label: 'Remise admin' },
];

export const tierLabel = (t) => DISCOUNT_TIERS.find((x) => x.value === t)?.label ?? 'Remise';
export const policyLabel = (p) =>
  DISCOUNT_POLICIES.find((x) => x.value === (p ?? 'standard'))?.label ?? 'Remise';

/** WHEN a remise applies (Discount.defaultRecurrence) — labels for the values. */
const RECURRENCE_LABEL = {
  facture: "Facture d'inscription uniquement",
  monthly: 'Chaque mois (échéancier)',
  both: 'Facture + chaque mois',
};

/** Built from the shared list, so a new recurrence cannot be missed here. */
export const DISCOUNT_RECURRENCES = RECURRENCE_VALUES.map((value) => ({
  value,
  label: RECURRENCE_LABEL[value] ?? value,
}));

export const recurrenceLabel = (r) => RECURRENCE_LABEL[r ?? 'facture'] ?? 'Facture';
