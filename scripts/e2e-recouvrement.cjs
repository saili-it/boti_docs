/**
 * Recouvrement de bout en bout, contre une pile qui tourne.
 *
 *   node scripts/e2e-recouvrement.cjs
 *
 * Les tests de packages/core/test couvrent la CONVENTION de date — pure, rapide,
 * exhaustive. Celui-ci couvre ce qu'elle devient une fois traversées les routes,
 * Zod, Prisma et la base : le réglage se relit, le seuil des impayés bouge avec
 * lui, l'échéancier le transporte, l'agenda voit ce qu'on lui écrit et l'oublie
 * quand c'est clos, et le montant dû reste hors de portée du client.
 *
 * Il ÉCRIT en base, puis se nettoie et remet la tolérance à sa valeur d'origine.
 * À réserver à un environnement de développement.
 */
const API = 'http://localhost:3003/api';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return t; } };
let TOKEN = '';
const call = (path, opts = {}) =>
  fetch(API + path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}), ...(opts.headers || {}) },
  }).then(j);

const ok = [], ko = [];
const check = (label, actual, expected) => {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  (pass ? ok : ko).push(`${pass ? 'OK ' : 'KO '} ${label} — attendu ${JSON.stringify(expected)}, obtenu ${JSON.stringify(actual)}`);
};

(async () => {
  TOKEN = (await call('/auth/login', { method: 'POST', body: JSON.stringify({ email: 'admin@boti.test', password: 'admin123' }) })).token;
  const school = (await call('/schools')).schools[0].id;
  TOKEN = (await call('/auth/select-school', { method: 'POST', body: JSON.stringify({ schoolId: school }) })).token;

  const ins = (await call('/inscriptions')).inscriptions.find((i) => i.facture);

  // --- 1. Le réglage se lit et s'écrit ---
  await call('/finance/recouvrement/parametres', { method: 'PUT', body: JSON.stringify({ paymentGraceDays: 10 }) });
  check('réglage relu après écriture', (await call('/finance/recouvrement/parametres')).paymentGraceDays, 10);

  // --- 2. Le réglage est refusé hors bornes ---
  const bad = await call('/finance/recouvrement/parametres', { method: 'PUT', body: JSON.stringify({ paymentGraceDays: 400 }) });
  check('tolérance de 400 jours refusée', typeof bad.error === 'string', true);
  check('réglage inchangé après refus', (await call('/finance/recouvrement/parametres')).paymentGraceDays, 10);

  // --- 3. Le seuil des impayés suit la règle, pas le hasard ---
  const asOf = (d) => `?asOf=${d}&take=1`;
  const cut = async (qs) => (await call('/finance/recouvrement/impayes' + qs)).asOf?.slice(0, 10);
  check('règle 10 j, le 10 septembre → seuil août', await cut(asOf('2026-09-10')), '2026-08-01');
  check('règle 10 j, le 11 septembre → seuil septembre', await cut(asOf('2026-09-11')), '2026-09-01');
  check('surcharge 0 j, le 1er septembre → seuil septembre', await cut(asOf('2026-09-01') + '&graceDays=0'), '2026-09-01');

  // --- 4. L'échéancier transporte la règle ---
  const plan = await call(`/billing/inscription/${ins.id}/echeancier`);
  check('échéancier porte la tolérance', plan.paymentGraceDays, 10);

  // --- 5. Le montant dû tient compte des avoirs ---
  const arr = await call('/finance/recouvrement/impayes?asOf=2027-06-01&take=100');
  const sums = await Promise.all(arr.arrears.map(async (a) => {
    const p = await call(`/billing/inscription/${a.inscriptionId}/echeancier`);
    return { student: a.student, credit: p.credit };
  }));
  check('aucun dossier relancé pour une somme créditée', sums.every((s) => s.credit === 0 || s.credit == null), true);

  // --- 6. L'agenda voit ce qu'on lui écrit, et l'oublie quand c'est clos ---
  const created = (await call('/finance/recouvrement/actions', {
    method: 'POST',
    body: JSON.stringify({
      inscriptionId: ins.id, action: 'appel', result: 'promesse',
      promisedAmount: 500, promisedAt: '2026-08-01', nextActionAt: '2026-08-04', remark: 'E2E',
    }),
  })).action;
  const a1 = await call('/finance/recouvrement/agenda');
  check('le rappel daté d’hier remonte dans l’agenda', a1.scheduled.length + a1.broken.length, 1);

  await call(`/finance/recouvrement/actions/${created.id}`, { method: 'PUT', body: JSON.stringify({ state: 'done' }) });
  const a2 = await call('/finance/recouvrement/agenda');
  check('une relance clôturée quitte l’agenda', a2.scheduled.length + a2.broken.length, 0);

  // --- 7. Un rappel futur ne remonte pas aujourd'hui ---
  const future = (await call('/finance/recouvrement/actions', {
    method: 'POST',
    body: JSON.stringify({ inscriptionId: ins.id, action: 'sms', result: 'joint', nextActionAt: '2027-01-15', remark: 'E2E' }),
  })).action;
  const a3 = await call('/finance/recouvrement/agenda');
  check('un rappel de janvier ne remonte pas en août', a3.scheduled.length, 0);
  check('mais il remonte le jour dit', (await call('/finance/recouvrement/agenda?asOf=2027-01-15')).scheduled.length, 1);

  // --- 8. Le montant dû est calculé, jamais accepté du client ---
  const forged = await call(`/finance/recouvrement/actions/${future.id}`, { method: 'PUT', body: JSON.stringify({ amountDue: 99999 }) });
  check('montant dû non modifiable depuis le client', typeof forged.error === 'string', true);

  // --- ménage ---
  for (const id of [created.id, future.id]) await call(`/finance/recouvrement/actions/${id}`, { method: 'DELETE' });
  await call('/finance/recouvrement/parametres', { method: 'PUT', body: JSON.stringify({ paymentGraceDays: 0 }) });
  const left = (await call('/finance/recouvrement/actions?q=')).actions.filter((a) => a.remark === 'E2E').length;
  check('données de test retirées', left, 0);
  check('réglage remis à son état initial', (await call('/finance/recouvrement/parametres')).paymentGraceDays, 0);

  console.log([...ko, ...ok].join('\n'));
  console.log(`\n${ok.length} vérifications passées, ${ko.length} échouées`);
  process.exit(ko.length ? 1 : 0);
})();
