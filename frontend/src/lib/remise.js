/**
 * Remise (discount) rules for the UI previews. Mirror of packages/core/src/money
 * — the two MUST stay in sync, otherwise the amount the clerk sees on screen
 * differs from the amount the server writes on the facture.
 */

/* -------------------------------------------------------------- remise tiers */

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

// Admin outranks standard: an admin remise unlocks more services, never fewer.
const POLICY_RANK = { none: 0, standard: 1, admin: 2 };
const TIER_RANK = { standard: 1, admin: 2 };

/** The scolarité is not a Service; it behaves like a "standard" one. */
export const TUITION_DISCOUNT_POLICY = 'standard';

/** May a remise of `tier` reduce a line whose service has `policy`? */
export function isLineDiscountable(policy, tier) {
  const p = POLICY_RANK[policy ?? 'standard'] ?? POLICY_RANK.standard;
  if (p === 0) return false;
  return (TIER_RANK[tier ?? 'standard'] ?? TIER_RANK.standard) >= p;
}

/**
 * The portion of a facture a remise of `tier` may reduce — the base a percentage
 * is taken on and the ceiling a fixed amount is clamped to.
 *
 * @param {Array<{amount:number, discountPolicy?:string}>} lines positive lines only
 */
export function discountableBase(lines, tier) {
  return (lines || []).reduce(
    (sum, l) => (isLineDiscountable(l.discountPolicy, tier) ? sum + (Number(l.amount) || 0) : sum),
    0
  );
}

/* ------------------------------------------------------------------- amounts */

export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

/** The remise amount to deduct, given the ELIGIBLE base (see discountableBase). */
export function computeRemise(base, value, type) {
  const v = Number(value) || 0;
  const b = Number(base) || 0;
  if (v <= 0 || b <= 0) return 0;
  const raw = type === 'percent' ? (b * v) / 100 : v;
  return Math.min(round2(raw), b);
}

/** Human label for a remise, e.g. "20 %" or "500 DH". */
export function remiseLabel(value, type) {
  const v = Number(value) || 0;
  return type === 'percent' ? `${v} %` : `${v} DH`;
}
