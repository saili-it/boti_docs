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

/** WHEN a remise applies (Discount.defaultRecurrence). */
export const DISCOUNT_RECURRENCES = [
  { value: 'facture', label: "Facture d'inscription uniquement" },
  { value: 'monthly', label: 'Chaque mois (échéancier)' },
  { value: 'both', label: 'Facture + chaque mois' },
];

export const recurrenceLabel = (r) =>
  DISCOUNT_RECURRENCES.find((x) => x.value === (r ?? 'facture'))?.label ?? 'Facture';

export const appliesToMonthly = (r) => (r ?? 'facture') !== 'facture';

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

/* ------------------------------------------------------ several remises --- */

/**
 * May this remise reduce this line? Targeting (serviceId), then scope
 * (a "monthly" remise only reduces months — every échéance line, and the
 * 1er/dernier mois of the facture, which are months collected up front), then
 * eligibility (discountPolicy vs tier).
 */
function touches(line, remise) {
  if (remise.serviceId && line.serviceId !== remise.serviceId) return false;
  if ((remise.recurrence ?? 'facture') === 'monthly' && !line.monthlyScope) return false;
  return isLineDiscountable(line.discountPolicy, remise.tier);
}

/** The base of ONE remise: the lines it is allowed to reduce. */
export function remiseBase(lines, remise) {
  return (lines || []).reduce(
    (sum, l) => (touches(l, remise) ? sum + (Number(l.amount) || 0) : sum),
    0
  );
}

/**
 * Several remises at once — every one computed on the ORIGINAL base, so the
 * entry order never changes the total and each line states a real number. The
 * sum is clamped to the union of the lines reached by at least one remise.
 * Mirror of computeRemises in packages/core/src/money.
 */
export function computeRemises(lines, remises) {
  const rows = (remises || [])
    .map((r) => {
      const base = remiseBase(lines, r);
      return { ...r, base, amount: computeRemise(base, r.value, r.type) };
    })
    .filter((r) => r.amount > 0);

  const raw = round2(rows.reduce((s, r) => s + r.amount, 0));
  const ceiling = round2(
    (lines || []).reduce(
      (sum, l) => (rows.some((r) => touches(l, r)) ? sum + (Number(l.amount) || 0) : sum),
      0
    )
  );
  if (raw <= ceiling) return { remises: rows, total: raw, clamped: false };

  let left = ceiling;
  const scaled = rows.map((r, i) => {
    const amount = i === rows.length - 1 ? round2(left) : round2((r.amount * ceiling) / raw);
    left = round2(left - amount);
    return { ...r, amount };
  });
  return { remises: scaled, total: ceiling, clamped: true };
}

/** Human label for a remise, e.g. "20 %" or "500 DH". */
export function remiseLabel(value, type) {
  const v = Number(value) || 0;
  return type === 'percent' ? `${v} %` : `${v} DH`;
}
