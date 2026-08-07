/**
 * Un paiement famille est UN geste — de bout en bout.
 *
 *   node scripts/e2e-paiement-famille.cjs
 *
 * Un parent tend un chèque pour ses trois enfants. La base en fait un
 * Encaissement PAR ENFANT, parce qu'une échéance appartient à un dossier et que
 * chaque solde doit rester juste — mais c'est une contrainte de stockage, pas ce
 * qui s'est passé au comptoir. Le journal montrait trois lignes là où le
 * comptable cherchait un chèque, et aucune ne portait le numéro du reçu remis
 * au parent.
 *
 * Ce script vérifie qu'il n'en reste qu'une, avec le bon montant et le bon
 * numéro, et que valider ou annuler agit sur le geste entier — valider un
 * enfant sur trois laisserait un tiers de chèque encaissé, ce qui ne veut rien
 * dire.
 *
 * Il ÉCRIT en base et annule ce qu'il a créé. Réservé au développement.
 */
const API = 'http://localhost:3003/api';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return t; } };
let T = '';
const call = (p, o = {}) =>
  fetch(API + p, {
    ...o,
    headers: { 'Content-Type': 'application/json', ...(T ? { Authorization: `Bearer ${T}` } : {}), ...(o.headers || {}) },
  }).then(j);

const ok = [], ko = [];
const check = (l, a, e) => {
  const p = JSON.stringify(a) === JSON.stringify(e);
  (p ? ok : ko).push(`${p ? 'OK ' : 'KO '} ${l} — attendu ${JSON.stringify(e)}, obtenu ${JSON.stringify(a)}`);
};

(async () => {
  T = (await call('/auth/login', { method: 'POST', body: JSON.stringify({ email: 'admin@boti.test', password: 'admin123' }) })).token;
  const school = (await call('/schools')).schools[0].id;
  T = (await call('/auth/select-school', { method: 'POST', body: JSON.stringify({ schoolId: school }) })).token;

  // Une fratrie : plusieurs dossiers facturés rattachés au même parent.
  const all = (await call('/inscriptions')).inscriptions.filter((i) => i.facture);
  const byParent = new Map();
  for (const i of all) {
    const k = i.contactPhone || i.contactName || i.parentId || 'x';
    if (!byParent.has(k)) byParent.set(k, []);
    byParent.get(k).push(i);
  }
  const fratrie = [...byParent.values()].find((g) => g.length >= 3)?.slice(0, 3);
  if (!fratrie) { console.log('pas de fratrie de 3 dans les données — test impossible'); process.exit(0); }

  // Une échéance par enfant, et le montant exact qui les couvre toutes trois :
  // c'est ce qui garantit un encaissement par enfant plutôt qu'un seul saturé.
  const cibles = [];
  for (const i of fratrie) {
    const plan = await call(`/billing/inscription/${i.id}/echeancier`);
    // Un mois RÉELLEMENT libre : réservé par un chèque en attente, il serait
    // légitimement refusé par le moteur, et le script prendrait ce refus correct
    // pour une panne. C'est ce qui arrivait quand deux suites s'enchaînaient.
    const libre = (x) =>
      Number(x.amount) - Number(x.paidAmount) - Number(x.creditAmount) - Number(x.pendingAmount ?? 0);
    const e = plan.echeances.find(
      (x) => (x.status === 'pending' || x.status === 'partial') && libre(x) > 0.01
    );
    if (e) {
      cibles.push({
        id: e.id,
        rest: libre(e),
      });
    }
  }
  if (cibles.length < 3) { console.log('pas assez de mois dus dans la fratrie'); process.exit(0); }

  const avant = {};
  for (const i of fratrie) {
    const plan = await call(`/billing/inscription/${i.id}/echeancier`);
    for (const e of plan.echeances) avant[e.id] = { paid: Number(e.paidAmount), pending: Number(e.pendingAmount ?? 0) };
  }
  const montant = Math.round(cibles.reduce((s, c) => s + c.rest, 0) * 100) / 100;
  const res = await call('/billing/collect', {
    method: 'POST',
    body: JSON.stringify({
      inscriptionIds: fratrie.map((i) => i.id),
      echeanceIds: cibles.map((c) => c.id),
      amount: montant, method: 'cheque', reference: 'CHQ-FAM-TEST',
      actorLabel: 'Caissier test',
    }),
  });
  const enfants = res.encaissements?.length ?? 0;
  check('un chèque famille crée un encaissement par enfant servi', enfants >= 2, true);
  check('… reliés par une référence famille', !!res.familyRef, true);
  const ref = res.familyRef;
  if (!ref) { console.log('collect n a pas produit de familyRef :', JSON.stringify(res).slice(0, 400)); process.exit(1); }

  // --- LE POINT : une seule ligne au journal ---
  const jn = await call('/billing/payments');
  const lignes = jn.payments.filter((p) => p.familyRef === ref);
  check('UNE seule ligne au journal pour ce chèque', lignes.length, 1);
  const l = lignes[0];
  check('… portant le montant total', l?.amount, montant);
  check('… le numéro famille comme n° de reçu', l?.label, ref);
  check('… le nombre d’enfants', l?.childCount, enfants);
  check('… tous les élèves nommés', (l?.student ?? '').split(', ').length, enfants);
  check('… et le type famille', l?.kind, 'famille');

  // --- La file d’attente groupe pareil ---
  const att = await call('/finance/reglements/en-attente');
  const enAttente = att.pending.filter((p) => p.number === ref);
  check('UNE seule ligne dans la file à valider', enAttente.length, 1);
  check('… avec le montant du chèque', enAttente[0]?.amount, montant);
  check('… et ses enfants', enAttente[0]?.childCount, enfants);

  // --- Valider agit sur le geste entier ---
  const v = await call(`/finance/reglements/famille/${ref}/valider`, { method: 'PUT', body: JSON.stringify({ actorLabel: 'Direction test' }) });
  check('validation du geste acceptée', v.reglement?.status, 'validated');
  const apres = await call('/billing/payments');
  const lv = apres.payments.filter((p) => p.familyRef === ref);
  check('toujours une seule ligne après validation', lv.length, 1);
  check('… désormais encaissée', lv[0]?.status, 'validated');
  check('la file d’attente est vidée de ce chèque',
    (await call('/finance/reglements/en-attente')).pending.filter((p) => p.number === ref).length, 0);

  // Les trois enfants doivent avoir été crédités, pas un seul.
  // La validation doit avoir crédité CHAQUE enfant servi, pas seulement le premier.
  let credites = 0;
  for (const i of fratrie) {
    const plan = await call(`/billing/inscription/${i.id}/echeancier`);
    for (const e of plan.echeances) {
      const a = avant[e.id];
      if (a && Number(e.paidAmount) > a.paid + 0.01) credites += 1;
    }
  }
  check('la validation a crédité chaque enfant servi', credites, enfants);

  // --- Annuler aussi ---
  const c = await call(`/finance/reglements/famille/${ref}/annuler`, { method: 'PUT', body: JSON.stringify({ reason: 'CHEQUE SANS PROVISION', actorLabel: 'Direction test' }) });
  check('annulation du geste acceptée', c.reglement?.status, 'cancelled');
  const fin = await call('/billing/payments');
  const lc = fin.payments.filter((p) => p.familyRef === ref);
  check('toujours une seule ligne après annulation', lc.length, 1);
  check('… avec son motif', lc[0]?.cancelReason, 'CHEQUE SANS PROVISION');
  check('… comptée en négatif', fin.totals.annule <= -montant, true);

  // Les soldes doivent être revenus à leur point de départ.
  const derives = [];
  for (const i of fratrie) {
    const plan = await call(`/billing/inscription/${i.id}/echeancier`);
    for (const e of plan.echeances) {
      const a = avant[e.id];
      if (!a) continue;
      if (Math.abs(Number(e.paidAmount) - a.paid) > 0.01 || Math.abs(Number(e.pendingAmount ?? 0) - a.pending) > 0.01) {
        derives.push(`${e.label}: payé ${a.paid}→${e.paidAmount}, réservé ${a.pending}→${e.pendingAmount}`);
      }
    }
  }
  check('après annulation, tous les soldes sont revenus à leur valeur initiale', derives, []);

  console.log([...ko, ...ok].join('\n'));
  console.log(`\n${ok.length} passées, ${ko.length} échouées`);
  process.exit(ko.length ? 1 : 0);
})();
