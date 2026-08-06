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

/**
 * WHEN a remise applies (Discount.defaultRecurrence / InscriptionDiscount.recurrence).
 *   facture — the inscription commande only. The default: it is what every
 *             remise did before recurrence existed.
 *   monthly — every month of scolarité. That means each échéance AND the
 *             1er/dernier mois lines of the facture, which are échéancier months
 *             collected up front. It never touches the frais d'inscription or a
 *             one-off service.
 *   both    — the whole facture AND every month.
 * A remise fratrie is "monthly"; a remise exceptionnelle d'inscription is
 * "facture".
 */
export const DISCOUNT_RECURRENCES = Object.freeze(['facture', 'monthly', 'both']);

/** Does it come back on every month of the échéancier? */
export const appliesToMonthly = (r) => (r ?? 'facture') !== 'facture';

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

/* ------------------------------------------------------ several remises --- */

/**
 * May this remise reduce this line? Three independent gates:
 *   - targeting: a remise carrying a `serviceId` only ever touches that service
 *     (a remise "transport"); without one it works on the whole eligible base,
 *     which is what every remise did before targeting existed.
 *   - scope: a "monthly" remise reduces MONTHS, wherever they happen to be
 *     billed — see `monthlyScope` below.
 *   - eligibility: the service's own discountPolicy vs the remise's tier.
 */
function touches(line, remise) {
  if (remise.serviceId && line.serviceId !== remise.serviceId) return false;
  // A "monthly" remise follows the month, not the document. Every line of an
  // échéance is a month (monthlyScope), and so are the "Scolarité — 1er/dernier
  // mois" lines of the facture: those months are collected up front but they are
  // still months of the échéancier. Skipping them billed the 1er/dernier mois at
  // full price while the échéancier priced them net — the parent paid the
  // difference twice over.
  if ((remise.recurrence ?? 'facture') === 'monthly') {
    if (!line.monthlyScope) return false;
    // Untargeted, it is the remise dropped on the SCOLARITÉ row of the facture
    // builder — "scolarité, chaque mois". It reduces the tuition of each month
    // (serviceId null), not the services billed alongside it: a 200 DH remise
    // famille was also taking 200 off the transport of every month, because on
    // the échéancier a monthly service line is a month too.
    // Targeted (`serviceId` set) it still reaches its own service every month.
    if (!remise.serviceId && line.serviceId !== null) return false;
  }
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
 * What ONE remise actually takes off.
 *
 * A percentage is the same however the lines are grouped, so it is simply taken
 * on the base. A FIXED amount is not: "200 DH chaque mois" means 200 DH PER
 * MONTH, and taking it once on the combined base of several months valued the
 * remise differently depending on where it was computed — the facture bills the
 * 1er + dernier mois together and deducted 200 once, while the échéancier prices
 * one month at a time and deducted 200 from each. The same remise was worth 200
 * on one screen and 400 across the year.
 *
 * So a fixed recurring remise is applied per month: the touched lines are
 * grouped by their `period`, and each group gets its own deduction, clamped to
 * what that month is worth. Lines without a period (a single month's breakdown
 * on the échéancier, or the one-off services of a "both" remise) form a single
 * group, which is exactly one application.
 */
/**
 * A stable grouping key for a line's month.
 *
 * Accepts a Date (what the server builds) or an ISO string (what the previews
 * build), and falls back to the raw value for anything that is not a date —
 * without that fallback two unparseable markers would both become NaN, which
 * Map treats as ONE key, silently merging two months into one.
 */
function periodKey(period) {
  if (!period) return 'single';
  const t = new Date(period).getTime();
  return Number.isFinite(t) ? `t${t}` : `k${String(period)}`;
}

function remiseAmount(lines, remise, base) {
  const isFixedRecurring = remise.type === 'fixed' && appliesToMonthly(remise.recurrence);
  if (!isFixedRecurring) return computeRemise(base, remise.value, remise.type);

  const perPeriod = new Map();
  for (const l of lines || []) {
    if (!touches(l, remise)) continue;
    perPeriod.set(
      periodKey(l.period),
      round2((perPeriod.get(periodKey(l.period)) ?? 0) + (Number(l.amount) || 0))
    );
  }

  let total = 0;
  for (const monthTotal of perPeriod.values()) {
    total = round2(total + computeRemise(monthTotal, remise.value, 'fixed'));
  }
  return total;
}

/**
 * Apply SEVERAL remises to the same set of lines.
 *
 * Every remise is computed on the ORIGINAL base, never on what an earlier one
 * left behind. Two consequences, both deliberate:
 *   - the order the clerk enters them in cannot change the total (it can, as
 *     soon as a percentage and a fixed amount are chained);
 *   - each negative facture line states a self-contained number, so "Remise
 *     fratrie −300" reads as 300 whatever else is on the page.
 *
 * The ceiling is the union of the lines reached by at least one remise — the
 * most that can possibly come off. Past it the remises are scaled down
 * proportionally rather than dropped, so a dossier granted 60 % + 60 % pays 0
 * instead of going negative, and both remises still show on the facture.
 *
 * Callers pass EVERY remise granted to the dossier — the gates in `touches`
 * decide what each one reaches, so there is no filtering to do beforehand. Mark
 * a line `monthlyScope: true` when it represents a month of scolarité; that is
 * what a "monthly" remise is allowed to reduce.
 *
 * @param {Array<{serviceId?:string|null, amount:number, discountPolicy?:string,
 *   monthlyScope?:boolean}>} lines positive lines only
 * @param {Array<{value:number, type:'percent'|'fixed', tier?:string,
 *   serviceId?:string|null, recurrence?:string}>} remises
 * @returns {{remises:Array, total:number, clamped:boolean}} `remises` carries a
 *   computed `amount` per entry; entries reducing nothing are dropped.
 */
export function computeRemises(lines, remises) {
  const rows = (remises || [])
    .map((r) => {
      const base = remiseBase(lines, r);
      return { ...r, base, amount: remiseAmount(lines, r, base) };
    })
    .filter((r) => r.amount > 0);

  const raw = round2(rows.reduce((s, r) => s + r.amount, 0));
  // The union base: a line counts once even when several remises reach it.
  const ceiling = round2(
    (lines || []).reduce(
      (sum, l) => (rows.some((r) => touches(l, r)) ? sum + (Number(l.amount) || 0) : sum),
      0
    )
  );
  if (raw <= ceiling) return { remises: rows, total: raw, clamped: false };

  // Over the ceiling — scale proportionally. The last row takes the rounding
  // remainder so the parts always add up to exactly `ceiling`.
  let left = ceiling;
  const scaled = rows.map((r, i) => {
    const amount = i === rows.length - 1 ? round2(left) : round2((r.amount * ceiling) / raw);
    left = round2(left - amount);
    return { ...r, amount };
  });
  return { remises: scaled, total: ceiling, clamped: true };
}

/**
 * Attribute a payment across the lines of the document it settled.
 *
 * "Combien le transport a-t-il rapporté ce mois-ci ?" cannot be read off the
 * data: a Payment settles a FACTURE and an EcheanceAllocation settles a MONTH —
 * neither names a service. Only the lines do. So the received amount is spread
 * over them.
 *
 * PRO-RATA, not FIFO. A payment of 500 against a month worth 1 000 (scolarité
 * 700 + transport 300) is attributed 350 / 150, not "700 of scolarité settled
 * first". Two reasons:
 *   - it is order-independent, the same property computeRemises was built
 *     around: the figure a school quotes must not depend on the order lines
 *     happen to sit in;
 *   - a partial payment does not mean the parent chose to pay the scolarité and
 *     not the transport. They handed over what they had.
 *
 * Negative lines (a remise) reduce the base rather than forming a bucket: the
 * revenue of a service is what it actually brought in, net of what was granted
 * on it. The last positive line takes the rounding remainder, so the parts
 * always add back to `amount` exactly.
 *
 * @param {number} amount received against the document
 * @param {Array<{serviceId?: string|null, label?: string, amount: number}>} lines
 * @returns {Array<{serviceId: string|null, label: string, amount: number}>}
 *   one entry per positive line, in input order; empty when there is nothing
 *   to attribute to.
 */
export function spreadOverLines(amount, lines) {
  const value = Number(amount) || 0;
  const rows = (lines || []).filter((l) => Number(l.amount) > 0);
  if (value <= 0 || !rows.length) return [];

  // A remise on a service comes off that service; an untargeted one comes off
  // the whole base. Either way the base is what the parent was actually billed.
  const credits = (lines || []).filter((l) => Number(l.amount) < 0);
  const byService = new Map();
  let general = 0;
  for (const c of credits) {
    const v = -Number(c.amount);
    if (c.serviceId) byService.set(c.serviceId, (byService.get(c.serviceId) ?? 0) + v);
    else general += v;
  }

  const base = rows.map((l) => {
    const own = byService.get(l.serviceId ?? null) ?? 0;
    return Math.max(0, round2(Number(l.amount) - own));
  });
  let total = round2(base.reduce((s, b) => s + b, 0) - general);
  // Everything was written off; there is no base to attribute against, so fall
  // back to the gross lines rather than dividing by zero.
  if (total <= 0) total = round2(base.reduce((s, b) => s + b, 0));
  if (total <= 0) return [];

  let left = round2(value);
  return rows.map((l, i) => {
    const share =
      i === rows.length - 1 ? round2(left) : round2((value * base[i]) / total);
    left = round2(left - share);
    return {
      serviceId: l.serviceId ?? null,
      label: l.label ?? 'Ligne',
      amount: share,
    };
  });
}

/** Human label for a remise, e.g. "20 %" or "500 DH". */
export function remiseLabel(value, type) {
  const v = Number(value) || 0;
  return type === 'percent' ? `${v} %` : `${v} DH`;
}

/**
 * The negative facture/échéance line a computed remise becomes.
 *
 * A targeted remise names the service it reduced ("Remise — Fratrie
 * (Transport)"): the same motif can now be granted on several services of one
 * dossier, so the motif alone no longer identifies which line went down.
 */
export function remiseLine(remise) {
  const motif = remise.label ? ` — ${remise.label}` : '';
  const target = remise.serviceLabel ? ` (${remise.serviceLabel})` : '';
  return { serviceId: null, label: `Remise${motif}${target}`, amount: -remise.amount };
}
