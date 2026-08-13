/**
 * Les demandes de dépense : proposer, attendre, trancher.
 *
 * L'assertion qui compte : UNE DEMANDE EN ATTENTE NE COMPTE DANS AUCUN TOTAL.
 * Sans elle, l'école verrait une charge qui n'a pas encore été autorisée — et
 * pourrait ne jamais l'être.
 */
const BASE = 'http://localhost:3003/api';
let T = null;
const brut = async (p, o = {}) => {
  const r = await fetch(BASE + p, {
    ...o,
    headers: { 'Content-Type': 'application/json', ...(T ? { Authorization: 'Bearer ' + T } : {}) },
  });
  return { s: r.status, b: r.status === 204 ? {} : await r.json().catch(() => ({})) };
};
const call = async (p, o) => (await brut(p, o)).b;

const ok = []; const ko = [];
const check = (label, got, want) => {
  const pass = JSON.stringify(got) === JSON.stringify(want);
  (pass ? ok : ko).push(`${pass ? 'OK ' : 'KO '} ${label} — attendu ${JSON.stringify(want)}, obtenu ${JSON.stringify(got)}`);
};

T = (await call('/auth/login', {
  method: 'POST', body: JSON.stringify({ email: 'admin@boti.test', password: 'admin123' }),
})).token;
const ecole = (await call('/schools')).schools.find((s) => s.name.includes('Centre'));
T = (await call('/auth/select-school', { method: 'POST', body: JSON.stringify({ schoolId: ecole.id }) })).token;
const jetonAdmin = T;

const MARK = 'ZZ-DMD';
for (const e of (await call('/finance/expenses?state=pending')).expenses ?? []) {
  if (e.label?.startsWith(MARK)) await brut(`/finance/expenses/${e.id}`, { method: 'DELETE' });
}
for (const e of (await call('/finance/expenses')).expenses ?? []) {
  if (e.label?.startsWith(MARK)) await brut(`/finance/expenses/${e.id}`, { method: 'DELETE' });
}
for (const u of (await call('/users')).users ?? []) {
  if (u.email?.startsWith('zz-dmd')) await brut(`/users/${u.id}`, { method: 'DELETE' });
}

/* Le total AVANT — c'est la référence de toutes les comparaisons. */
const avant = (await call('/finance/expenses/summary')).total ?? 0;

/* 1. proposer */
const dem = await brut('/finance/expense-requests', {
  method: 'POST',
  body: JSON.stringify({
    category: 'FONCTIONNEMENT', label: `${MARK} Nettoyage des vitres`,
    amount: 800, note: 'Devis reçu', method: 'cash',
  }),
});
check('proposer une dépense', dem.s, 201);
check('… elle naît EN ATTENTE', dem.b.expense?.state, 'pending');
check('… et porte son demandeur', Boolean(dem.b.expense?.createdByLabel), true);
const id = dem.b.expense?.id;

/* 2. LE TOTAL N'A PAS BOUGÉ */
const pendantAttente = (await call('/finance/expenses/summary')).total ?? 0;
check('LE TOTAL IGNORE LA DEMANDE EN ATTENTE', pendantAttente, avant);

/* 3. elle n'est pas dans la liste des dépenses… */
const liste = (await call('/finance/expenses')).expenses ?? [];
check('… et elle ne figure pas parmi les dépenses', liste.some((e) => e.id === id), false);

/* 4. …mais bien dans la file des demandes */
const file = (await call('/finance/expenses?state=pending')).expenses ?? [];
check('… mais bien dans la file des demandes', file.some((e) => e.id === id), true);

/* 5. refuser sans motif */
const sansMotif = await brut(`/finance/expense-requests/${id}/decision`, {
  method: 'PUT', body: JSON.stringify({ state: 'refused' }),
});
check('refuser SANS MOTIF est refusé', sansMotif.s, 400);

/* 6. un compte SANS finance:validate ne peut pas trancher */
const compte = await brut('/users', {
  method: 'POST',
  body: JSON.stringify({
    email: 'zz-dmd-comptable@boti.test', password: 'secret123',
    role: 'accountant', schoolIds: [ecole.id],
  }),
});
const jetonCompta = (await call('/auth/login', {
  method: 'POST', body: JSON.stringify({ email: 'zz-dmd-comptable@boti.test', password: 'secret123' }),
})).token;
T = jetonCompta;
const choisi = await call('/auth/select-school', { method: 'POST', body: JSON.stringify({ schoolId: ecole.id }) });
T = choisi.token ?? jetonCompta;
check('le comptable n’a PAS finance:validate',
  (choisi.permissions ?? []).includes('finance:validate'), false);

const tentative = await brut(`/finance/expense-requests/${id}/decision`, {
  method: 'PUT', body: JSON.stringify({ state: 'approved' }),
});
check('LE COMPTABLE NE PEUT PAS S’AUTORISER LUI-MÊME', [403, 401].includes(tentative.s), true);

T = jetonAdmin;
const toujours = (await call(`/finance/expenses/${id}`)).expense;
check('… la demande est restée en attente', toujours?.state, 'pending');

/* 7. autoriser */
const oui = await brut(`/finance/expense-requests/${id}/decision`, {
  method: 'PUT', body: JSON.stringify({ state: 'approved', note: 'Vu, devis correct' }),
});
check('autoriser', oui.s, 200);
check('… état autorisé', oui.b.expense?.state, 'approved');
check('… et le signataire est gravé', Boolean(oui.b.expense?.decidedByLabel), true);

/* 8. LE TOTAL A MONTÉ DE 800 */
const apres = (await call('/finance/expenses/summary')).total ?? 0;
check('LE TOTAL INTÈGRE LA DÉPENSE AUTORISÉE', Math.round((apres - avant) * 100) / 100, 800);

/* 9. on ne tranche pas deux fois */
const encore = await brut(`/finance/expense-requests/${id}/decision`, {
  method: 'PUT', body: JSON.stringify({ state: 'refused', note: 'je change d’avis' }),
});
check('une décision ne se rejoue pas', encore.s, 409);

/* 10. un refus conserve son motif */
const dem2 = await brut('/finance/expense-requests', {
  method: 'POST',
  body: JSON.stringify({ category: 'DIVERS', label: `${MARK} Machine à café`, amount: 4000 }),
});
const non = await brut(`/finance/expense-requests/${dem2.b.expense.id}/decision`, {
  method: 'PUT', body: JSON.stringify({ state: 'refused', note: 'Hors budget cette année' }),
});
check('refuser avec motif', non.s, 200);
check('… le motif est conservé', non.b.expense?.decisionNote, 'Hors budget cette année');
const apresRefus = (await call('/finance/expenses/summary')).total ?? 0;
check('LE TOTAL IGNORE LA DEMANDE REFUSÉE', apresRefus, apres);

/* ménage */
for (const x of [id, dem2.b.expense?.id]) if (x) await brut(`/finance/expenses/${x}`, { method: 'DELETE' });
if (compte.b.user?.id) await brut(`/users/${compte.b.user.id}`, { method: 'DELETE' });
const fin = (await call('/finance/expenses/summary')).total ?? 0;
check('ménage : le total revient à son point de départ', fin, avant);

console.log([...ok, ...ko].join('\n'));
console.log(`\n${ok.length} OK · ${ko.length} KO`);
process.exitCode = ko.length ? 1 : 0;
