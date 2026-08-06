/**
 * Cycle de vie des règlements, de bout en bout, contre une pile qui tourne.
 *
 *   node scripts/e2e-reglements.cjs
 *
 * Ce que ce script protège tient en une phrase : UN CHÈQUE N'EST PAS DE
 * L'ARGENT. Il vérifie qu'un chèque enregistré ne réduit aucun solde, qu'il
 * réserve tout de même la somme pour qu'on ne l'encaisse pas deux fois, que la
 * validation seule la transforme en recette, qu'une annulation la rend au
 * solde sans effacer la ligne, et qu'un motif est exigé. Les espèces, elles,
 * doivent continuer à s'encaisser au comptoir comme avant.
 *
 * Il ÉCRIT en base et annule ce qu'il a créé. Réservé au développement.
 */
const API = 'http://localhost:3003/api';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return t; } };
let TOKEN = '';
const call = (p, o = {}) => fetch(API + p, { ...o, headers: { 'Content-Type': 'application/json', ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}), ...(o.headers || {}) } }).then(j);
const ok = [], ko = [];
const check = (l, a, e) => { const p = JSON.stringify(a) === JSON.stringify(e); (p ? ok : ko).push(`${p ? 'OK ' : 'KO '} ${l} — attendu ${JSON.stringify(e)}, obtenu ${JSON.stringify(a)}`); };
const plan = (id) => call(`/billing/inscription/${id}/echeancier`);

(async () => {
  TOKEN = (await call('/auth/login', { method: 'POST', body: JSON.stringify({ email: 'admin@boti.test', password: 'admin123' }) })).token;
  const school = (await call('/schools')).schools[0].id;
  TOKEN = (await call('/auth/select-school', { method: 'POST', body: JSON.stringify({ schoolId: school }) })).token;
  const ins = (await call('/inscriptions')).inscriptions.find((i) => i.facture);

  const before = await plan(ins.id);
  const due = before.echeances.find((e) => e.status === 'pending');
  const montant = 300;

  // --- 1. Un chèque n'encaisse pas ---
  const res = await call('/billing/collect', {
    method: 'POST',
    body: JSON.stringify({ inscriptionIds: [ins.id], echeanceIds: [due.id], amount: montant, method: 'cheque', reference: 'CHQ-TEST-1', actorLabel: 'Caissier test' }),
  });
  const enc = res.encaissements?.[0];
  check('un chèque crée bien un encaissement', !!enc, true);
  check('… mais en attente', enc?.status, 'pending');

  const after = await plan(ins.id);
  const m1 = after.echeances.find((e) => e.id === due.id);
  check('le mois n’est PAS encaissé', Number(m1.paidAmount), 0);
  check('la somme est réservée', Number(m1.pendingAmount), montant);
  check('le mois reste dû', m1.status, 'pending');
  check('le solde du plan est inchangé', after.balance, before.balance);

  // --- 2. La somme réservée n’est pas encaissable une 2e fois ---
  const dueRest = Number(due.amount) - Number(due.paidAmount) - Number(due.creditAmount);
  const twice = await call('/billing/collect', {
    method: 'POST',
    body: JSON.stringify({ inscriptionIds: [ins.id], echeanceIds: [due.id], amount: dueRest, method: 'cash' }),
  });
  check('impossible d’encaisser deux fois le même mois', typeof twice.error === 'string', true);

  // --- 3. La validation transforme le papier en argent ---
  const v = await call(`/finance/reglements/scolarite/${enc.id}/valider`, { method: 'PUT', body: JSON.stringify({ actorLabel: 'Direction test' }) });
  check('validation acceptée', v.reglement?.status, 'validated');
  const afterV = await plan(ins.id);
  const m2 = afterV.echeances.find((e) => e.id === due.id);
  check('le mois est maintenant encaissé', Number(m2.paidAmount), montant);
  check('la réservation est levée', Number(m2.pendingAmount), 0);
  check('le solde a baissé du montant', afterV.balance, Math.round((before.balance - montant) * 100) / 100);

  // --- 4. Annuler sans motif est refusé ---
  const noReason = await call(`/finance/reglements/scolarite/${enc.id}/annuler`, { method: 'PUT', body: JSON.stringify({}) });
  check('annulation sans motif refusée', typeof noReason.error === 'string', true);

  // --- 5. Annuler rend l’argent au solde, et garde la ligne ---
  const c = await call(`/finance/reglements/scolarite/${enc.id}/annuler`, { method: 'PUT', body: JSON.stringify({ reason: 'ERREUR DATE DE PAIEMENT', actorLabel: 'Direction test' }) });
  check('annulation acceptée', c.reglement?.status, 'cancelled');
  const afterC = await plan(ins.id);
  const m3 = afterC.echeances.find((e) => e.id === due.id);
  check('l’argent est rendu au solde', Number(m3.paidAmount), 0);
  check('le solde revient à son point de départ', afterC.balance, before.balance);

  const journal = await call('/billing/payments?take=500');
  const line = journal.payments.find((p) => p.id === enc.id);
  check('la ligne reste au journal', !!line, true);
  check('… avec son motif', line?.cancelReason, 'ERREUR DATE DE PAIEMENT');
  check('… et son saisisseur', line?.recordedByLabel, 'Caissier test');
  check('les annulations sont comptées à part', journal.totals?.annule, -montant);

  // --- 6. Espèces : encaissé immédiatement, comme avant ---
  const cash = await call('/billing/collect', {
    method: 'POST',
    body: JSON.stringify({ inscriptionIds: [ins.id], echeanceIds: [due.id], amount: montant, method: 'cash' }),
  });
  const encCash = cash.encaissements?.[0];
  check('les espèces sont validées d’emblée', encCash?.status, 'validated');
  const afterCash = await plan(ins.id);
  check('… et réduisent le solde tout de suite', afterCash.balance, Math.round((before.balance - montant) * 100) / 100);

  // ménage
  await call(`/finance/reglements/scolarite/${encCash.id}/annuler`, { method: 'PUT', body: JSON.stringify({ reason: 'nettoyage du test' }) });

  console.log([...ko, ...ok].join('\n'));
  console.log(`\n${ok.length} passées, ${ko.length} échouées`);
  process.exit(ko.length ? 1 : 0);
})();
