/**
 * The remise calculation — the arithmetic every facture and every échéance is
 * built from. Pure functions, no database, so they run with `node --test`.
 *
 * These cover the rules the code comments promise: computing each remise on the
 * ORIGINAL base so entry order cannot change a total, the eligibility gates
 * (service policy vs remise tier), the targeting gates (one service, or months
 * only), and the clamp that keeps a facture from going negative.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  round2,
  computeRemise,
  computeRemises,
  remiseBase,
  remiseLine,
  discountableBase,
  isLineDiscountable,
  appliesToMonthly,
  spreadOverLines,
} from '../src/money/index.js';

const service = (id, amount, discountPolicy = 'standard') => ({
  serviceId: id,
  amount,
  discountPolicy,
});
const month = (amount, discountPolicy = 'standard') => ({
  serviceId: null,
  amount,
  discountPolicy,
  monthlyScope: true,
});

/* ------------------------------------------------------------- primitives */

test('round2 kills float drift', () => {
  assert.equal(round2(0.1 + 0.2), 0.3);
  assert.equal(round2(1530.005), 1530.01);
  assert.equal(round2(1200), 1200);
});

test('computeRemise: percent of the base, fixed clamped to it', () => {
  assert.equal(computeRemise(1000, 10, 'percent'), 100);
  assert.equal(computeRemise(1000, 500, 'fixed'), 500);
  // A fixed amount larger than the base can never eat past it.
  assert.equal(computeRemise(300, 500, 'fixed'), 300);
  // Nothing to reduce, or nothing granted.
  assert.equal(computeRemise(0, 10, 'percent'), 0);
  assert.equal(computeRemise(1000, 0, 'percent'), 0);
  assert.equal(computeRemise(1000, -5, 'percent'), 0);
});

/* ------------------------------------------------------------ eligibility */

test('isLineDiscountable: admin outranks standard, none refuses everyone', () => {
  assert.equal(isLineDiscountable('standard', 'standard'), true);
  assert.equal(isLineDiscountable('standard', 'admin'), true);
  // An admin-only service refuses a standard remise.
  assert.equal(isLineDiscountable('admin', 'standard'), false);
  assert.equal(isLineDiscountable('admin', 'admin'), true);
  // "none" refuses whoever asks — les frais d'inscription, typically.
  assert.equal(isLineDiscountable('none', 'admin'), false);
  assert.equal(isLineDiscountable('none', 'standard'), false);
  // Missing policy behaves as standard.
  assert.equal(isLineDiscountable(undefined, 'standard'), true);
});

test('discountableBase only counts lines the tier may reduce', () => {
  const lines = [service('a', 1000, 'none'), service('b', 500), service('c', 800, 'admin')];
  assert.equal(discountableBase(lines, 'standard'), 500);
  assert.equal(discountableBase(lines, 'admin'), 1300);
});

/* --------------------------------------------------------------- targeting */

test('a remise targeting a service reduces that service alone', () => {
  const lines = [service('transport', 500), service('cantine', 800)];
  const r = { serviceId: 'transport', tier: 'standard' };
  assert.equal(remiseBase(lines, r), 500);
});

test('a monthly remise reduces months, never a one-off service', () => {
  const lines = [service('frais', 1200), month(1000), month(1000)];
  const monthly = { recurrence: 'monthly', tier: 'standard' };
  assert.equal(remiseBase(lines, monthly), 2000);

  const onFacture = { recurrence: 'facture', tier: 'standard' };
  assert.equal(remiseBase(lines, onFacture), 3200);
});

test('appliesToMonthly', () => {
  assert.equal(appliesToMonthly('facture'), false);
  assert.equal(appliesToMonthly(undefined), false);
  assert.equal(appliesToMonthly('monthly'), true);
  assert.equal(appliesToMonthly('both'), true);
});

/* ------------------------------------------------------- several remises */

test('each remise is computed on the ORIGINAL base, so order cannot matter', () => {
  const lines = [service('a', 1000)];
  const pct = { id: 'p', value: 10, type: 'percent', tier: 'standard' };
  const fixed = { id: 'f', value: 200, type: 'fixed', tier: 'standard' };

  const first = computeRemises(lines, [pct, fixed]);
  const second = computeRemises(lines, [fixed, pct]);

  assert.equal(first.total, 300); // 100 + 200, never 10% of (1000-200)
  assert.equal(first.total, second.total);
});

test('per-service remises: the same motif on two services is two reductions', () => {
  const lines = [
    service('frais', 1000),
    service('transport', 500),
    service('resto', 800),
  ];
  const a1 = { id: 'a1', serviceId: 'frais', value: 10, type: 'percent', tier: 'standard' };
  const b = { id: 'b', serviceId: 'transport', value: 200, type: 'fixed', tier: 'standard' };
  const a2 = { id: 'a2', serviceId: 'resto', value: 10, type: 'percent', tier: 'standard' };

  const { remises, total, clamped } = computeRemises(lines, [a1, b, a2]);
  assert.equal(remises.length, 3);
  assert.equal(total, 100 + 200 + 80);
  assert.equal(clamped, false);
});

test('a remise that reaches nothing is dropped, not billed as zero', () => {
  const lines = [service('frais', 1000, 'none')];
  const { remises, total } = computeRemises(lines, [
    { id: 'x', value: 50, type: 'percent', tier: 'standard' },
  ]);
  assert.equal(remises.length, 0);
  assert.equal(total, 0);
});

test('cumulated remises are scaled to the ceiling, never past it', () => {
  const lines = [service('a', 1000)];
  const { remises, total, clamped } = computeRemises(lines, [
    { id: '1', value: 60, type: 'percent', tier: 'standard' },
    { id: '2', value: 60, type: 'percent', tier: 'standard' },
  ]);
  // 600 + 600 = 1200 on a 1000 base: scaled down, and the parts still add up
  // exactly to the ceiling so the facture lands on 0 rather than negative.
  assert.equal(clamped, true);
  assert.equal(total, 1000);
  assert.equal(round2(remises.reduce((s, r) => s + r.amount, 0)), 1000);
  // Both remises survive on the facture instead of one being dropped.
  assert.equal(remises.length, 2);
});

test('the ceiling is the union of reached lines — a protected line stays whole', () => {
  const lines = [service('frais', 1000, 'none'), service('transport', 500)];
  const { total, clamped } = computeRemises(lines, [
    { id: '1', value: 100, type: 'percent', tier: 'standard' },
  ]);
  // 100% of what it may touch = transport only. The frais line is untouched.
  assert.equal(total, 500);
  assert.equal(clamped, false);
});

/* ------------------------------------- a fixed "chaque mois" remise recurs */

test('a fixed monthly remise is an amount PER MONTH, not once for all of them', () => {
  // The facture bills two months up front (juillet + juin), 1200 each.
  const lines = [
    { ...month(1200), period: '2026-07-01T00:00:00.000Z' },
    { ...month(1200), period: '2027-06-01T00:00:00.000Z' },
  ];
  const famille = {
    id: 'fam',
    value: 200,
    type: 'fixed',
    tier: 'standard',
    recurrence: 'monthly',
  };
  const { total } = computeRemises(lines, [famille]);
  // 200 off juillet AND 200 off juin — not 200 for the pair.
  assert.equal(total, 400);
});

test('the same remise on one month of the échéancier stays a single 200', () => {
  // A month's breakdown: scolarité + a monthly service. Both are the SAME month,
  // so the remise applies once — not once per line.
  const lines = [month(1200), { ...month(500), serviceId: 'transport' }];
  const famille = { id: 'fam', value: 200, type: 'fixed', tier: 'standard', recurrence: 'monthly' };
  assert.equal(computeRemises(lines, [famille]).total, 200);
});

test('an untargeted monthly remise reduces the scolarité, not the services of the month', () => {
  // Scolarité 1200 + transport 500, remise famille 200 dropped on the SCOLARITÉ
  // row (untargeted + "chaque mois"). It took 200 off the scolarité AND 200 off
  // the transport, so the parent saw 1000 + 300 instead of 1000 + 500.
  const lines = [month(1200), { ...month(500), serviceId: 'transport' }];
  const famille = { id: 'fam', value: 200, type: 'fixed', tier: 'standard', recurrence: 'monthly' };

  assert.equal(remiseBase(lines, famille), 1200);
  assert.equal(computeRemises(lines, [famille]).total, 200);

  // A percentage shows the same thing without the per-month clamp hiding it:
  // 10 % of the scolarité alone, not of scolarité + transport.
  const pct = { id: 'p', value: 10, type: 'percent', tier: 'standard', recurrence: 'monthly' };
  assert.equal(computeRemises(lines, [pct]).total, 120);
});

test('a monthly remise TARGETING a service still reaches it every month', () => {
  // The other half of the same gate: "remise transport, chaque mois" must keep
  // working — it is only the untargeted one that means "la scolarité".
  const lines = [month(1200), { ...month(500), serviceId: 'transport' }];
  const r = {
    id: 't', serviceId: 'transport', value: 100, type: 'fixed',
    tier: 'standard', recurrence: 'monthly',
  };
  assert.equal(remiseBase(lines, r), 500);
  assert.equal(computeRemises(lines, [r]).total, 100);
});

test('a fixed remise on the facture only is still a single deduction', () => {
  const lines = [service('frais', 1000), service('transport', 500)];
  const r = { id: 'r', value: 200, type: 'fixed', tier: 'standard', recurrence: 'facture' };
  assert.equal(computeRemises(lines, [r]).total, 200);
});

test('a percentage is unaffected — the same either way', () => {
  const lines = [
    { ...month(1200), period: '2026-07-01T00:00:00.000Z' },
    { ...month(1200), period: '2027-06-01T00:00:00.000Z' },
  ];
  const r = { id: 'p', value: 10, type: 'percent', tier: 'standard', recurrence: 'monthly' };
  assert.equal(computeRemises(lines, [r]).total, 240); // 120 + 120
});

test('a fixed monthly remise is clamped to each month, not to the year', () => {
  const lines = [
    { ...month(150), period: '2026-07-01T00:00:00.000Z' },
    { ...month(1200), period: '2027-06-01T00:00:00.000Z' },
  ];
  const r = { id: 'r', value: 200, type: 'fixed', tier: 'standard', recurrence: 'monthly' };
  // 150 (all the first month is worth) + 200.
  assert.equal(computeRemises(lines, [r]).total, 350);
});

/* ------------------------------------------------------------------ lines */

test('remiseLine names the motif and the service it reduced', () => {
  assert.deepEqual(remiseLine({ label: 'Fratrie', amount: 150 }), {
    serviceId: null,
    label: 'Remise — Fratrie',
    amount: -150,
  });
  assert.equal(
    remiseLine({ label: 'Fratrie', serviceLabel: 'Transport', amount: 50 }).label,
    'Remise — Fratrie (Transport)'
  );
});

/* ------------------------------------------------------ spreadOverLines --- */
/*
 * Attributing a payment to the services it settled. A Payment names a facture
 * and an allocation names a month — neither names a service — so the revenue
 * reports have to spread the money over the lines. These pin the two properties
 * the reports depend on: the parts add back to the amount exactly, and the
 * result does not depend on the order of the lines.
 */

test('a full payment is attributed to each line in proportion', () => {
  const lines = [
    { serviceId: null, label: 'Scolarité', amount: 700 },
    { serviceId: 'tr', label: 'Transport', amount: 300 },
  ];
  const out = spreadOverLines(1000, lines);
  assert.deepEqual(
    out.map((o) => [o.label, o.amount]),
    [['Scolarité', 700], ['Transport', 300]]
  );
});

test('a partial payment is spread pro-rata, not oldest-line-first', () => {
  const lines = [
    { serviceId: null, label: 'Scolarité', amount: 700 },
    { serviceId: 'tr', label: 'Transport', amount: 300 },
  ];
  const out = spreadOverLines(500, lines);
  assert.deepEqual(out.map((o) => o.amount), [350, 150]);
});

test('the parts always add back to the amount received', () => {
  // 1000/3 does not divide evenly: the last line takes the remainder so the
  // report can never total to something other than what came in.
  const lines = [
    { serviceId: 'a', label: 'A', amount: 100 },
    { serviceId: 'b', label: 'B', amount: 100 },
    { serviceId: 'c', label: 'C', amount: 100 },
  ];
  const out = spreadOverLines(100, lines);
  assert.equal(round2(out.reduce((s, o) => s + o.amount, 0)), 100);
});

test('order of the lines does not change what each service is credited', () => {
  const a = [
    { serviceId: null, label: 'Scolarité', amount: 700 },
    { serviceId: 'tr', label: 'Transport', amount: 300 },
  ];
  const b = [a[1], a[0]];
  const byService = (rows) =>
    Object.fromEntries(spreadOverLines(500, rows).map((o) => [o.label, o.amount]));
  assert.deepEqual(byService(a), byService(b));
});

test('a targeted remise reduces its own service, not the others', () => {
  // Transport 300 with a 100 remise on it: the parent paid 900, of which
  // transport is worth 200 and scolarité 700.
  const lines = [
    { serviceId: null, label: 'Scolarité', amount: 700 },
    { serviceId: 'tr', label: 'Transport', amount: 300 },
    { serviceId: 'tr', label: 'Remise — Fratrie (Transport)', amount: -100 },
  ];
  const out = spreadOverLines(900, lines);
  assert.deepEqual(
    out.map((o) => [o.label, o.amount]),
    [['Scolarité', 700], ['Transport', 200]]
  );
});

test('negative lines never become a bucket of their own', () => {
  const out = spreadOverLines(900, [
    { serviceId: null, label: 'Scolarité', amount: 1000 },
    { serviceId: null, label: 'Remise — Famille', amount: -100 },
  ]);
  assert.equal(out.length, 1);
  assert.equal(out[0].label, 'Scolarité');
  assert.equal(out[0].amount, 900);
});

test('nothing to attribute is an empty result, never a divide by zero', () => {
  assert.deepEqual(spreadOverLines(0, [{ label: 'A', amount: 100 }]), []);
  assert.deepEqual(spreadOverLines(100, []), []);
  assert.deepEqual(spreadOverLines(100, [{ label: 'R', amount: -50 }]), []);
});
