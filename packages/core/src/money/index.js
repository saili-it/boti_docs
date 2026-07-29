/**
 * Money helpers shared by @boti/finance and @boti/schooling.
 *
 * The remise (discount) calculation used to be copy-pasted in four places
 * (billing.service, inscription.service and their two front-end previews) and
 * had already drifted on rounding. It lives here now so every caller applies
 * exactly the same rule. The front-end mirror is frontend/src/lib/remise.js —
 * keep the two in sync.
 */

/* -------------------------------------------------------------- remise tiers */

/**
 * WHO may grant a remise (Discount.tier).
 *   standard — any user with finance:write
 *   admin    — requires finance:discountAdmin (the admin role holds "*")
 */
export const DISCOUNT_TIERS = Object.freeze(['standard', 'admin']);

/**
 * WHAT a service accepts (Service.discountPolicy) — chosen when the service is
 * created, in the "Remise acceptée" dropdown.
 *   none     — never discounted, whoever asks (e.g. frais d'inscription)
 *   standard — accepts a normal remise (and, admin ≥ normal, an admin one too)
 *   admin    — only an admin remise may touch it
 */
export const DISCOUNT_POLICIES = Object.freeze(['none', 'standard', 'admin']);

// Admin outranks standard: an admin remise unlocks more services, never fewer.
const POLICY_RANK = { none: 0, standard: 1, admin: 2 };
const TIER_RANK = { standard: 1, admin: 2 };

/**
 * The mandatory scolarité is not a Service, so it carries no policy of its own.
 * It behaves like a "standard" service: a normal remise reduces it (this is what
 * a remise fratrie is for) and, by the hierarchy above, an admin one does too.
 */
export const TUITION_DISCOUNT_POLICY = 'standard';

/** May a remise of `tier` reduce a line whose service has `policy`? */
export function isLineDiscountable(policy, tier) {
  const p = POLICY_RANK[policy ?? 'standard'] ?? POLICY_RANK.standard;
  if (p === 0) return false; // "none" — nothing reduces this line
  return (TIER_RANK[tier ?? 'standard'] ?? TIER_RANK.standard) >= p;
}

/**
 * The portion of a facture a remise of `tier` is allowed to reduce.
 *
 * This is the base a percentage is taken on AND the ceiling a fixed amount is
 * clamped to — so a remise can never eat into a line the service refuses to
 * discount, and the facture total can never drop below the protected part.
 *
 * @param {Array<{amount:number, discountPolicy?:string}>} lines  positive lines only
 * @param {'standard'|'admin'} tier
 */
export function discountableBase(lines, tier) {
  return (lines || []).reduce(
    (sum, l) => (isLineDiscountable(l.discountPolicy, tier) ? sum + (Number(l.amount) || 0) : sum),
    0
  );
}

/* ------------------------------------------------------------------- amounts */

/** Round to 2 decimals to avoid float drift when comparing balances. */
export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

/**
 * The remise amount to deduct, given the ELIGIBLE base (see discountableBase).
 *
 * A "percent" remise takes `value`% of that base; a "fixed" one is `value` DH
 * flat. Either way the result is clamped to the base. Returns 0 for a
 * missing/zero/negative value.
 *
 * @param {number} base   sum of the lines this remise is allowed to reduce
 * @param {number|null} value
 * @param {'percent'|'fixed'|null} type
 * @returns {number} a positive amount to subtract (0 when there is no remise)
 */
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
