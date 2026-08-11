/**
 * Le calendrier scolaire de bout en bout, contre une pile qui tourne.
 *
 *   node scripts/e2e-calendrier.cjs
 *
 * Les tests unitaires de packages/core couvrent la RÈGLE — pure, rapide,
 * balayée sur une année entière. Celui-ci couvre ce qu'elle devient une fois
 * traversées les routes, Zod, Prisma et la base : que les bornes d'une
 * fermeture restent incluses après un aller-retour en base, qu'une date avec
 * heure soit refusée à l'entrée, et que l'API réponde la même chose que la
 * fonction pure.
 *
 * L'assertion qui compte le plus est la dernière : `/jour` et `/jours` doivent
 * s'accorder. L'une garde l'écriture d'une absence, l'autre grise le
 * calendrier ; un désaccord d'un jour, et un professeur voit une date ouverte
 * puis se fait refuser sa saisie.
 *
 * Il ÉCRIT en base et efface ce qu'il a créé. Réservé au développement.
 */
const API = 'http://localhost:3003/api';
const MARK = 'ZZ-E2E';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return t; } };
let T = '';
const call = (p, o = {}) =>
  fetch(API + p, {
    ...o,
    headers: { 'Content-Type': 'application/json', ...(T ? { Authorization: `Bearer ${T}` } : {}) },
  }).then(j);

const ok = [];
const ko = [];
const check = (l, a, e) => {
  const p = JSON.stringify(a) === JSON.stringify(e);
  (p ? ok : ko).push(`${p ? 'OK ' : 'KO '} ${l} — attendu ${JSON.stringify(e)}, obtenu ${JSON.stringify(a)}`);
};

(async () => {
  T = (await call('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@boti.test', password: 'admin123' }),
  })).token;
  const school = (await call('/schools')).schools[0].id;
  T = (await call('/auth/select-school', { method: 'POST', body: JSON.stringify({ schoolId: school }) })).token;

  const years = (await call('/academic-years')).academicYears;
  const year = years.find((y) => y.isCurrent) ?? years[0];
  const CYCLE = 'Primaire';

  // --- 1. La grille de séances N'EXISTE PLUS ---
  // Elle a été retirée : le rythme d'une journée viendra de l'emploi du temps.
  // L'assertion vaut la peine parce qu'une route oubliée continuerait à servir
  // un rythme que plus personne ne règle, et l'écran d'appel s'en servirait.
  // « Not Found » et non « NOT_FOUND » : c'est Fastify qui répond avant tout
  // code à nous, ce qui est précisément la preuve que la route n'existe plus.
  const grilles = await call('/calendrier/grilles');
  check('la route des grilles a disparu', grilles.error, 'Not Found');

  // --- 2. Une date avec heure est refusée à l'entrée ---
  const withTime = await call('/calendrier/fermetures', {
    method: 'POST',
    body: JSON.stringify({
      academicYearId: year.id, title: `${MARK} horodatée`, startDate: '2026-11-06T23:00:00Z',
    }),
  });
  check('une date avec heure est refusée', withTime.error, 'BAD_REQUEST');

  // --- 3. Un férié d'un jour : bornes incluses, après aller-retour en base ---
  const ferie = await call('/calendrier/fermetures', {
    method: 'POST',
    body: JSON.stringify({
      academicYearId: year.id, title: `${MARK} Marche verte`, kind: 'ferie', startDate: '2026-11-06',
    }),
  });
  check('férié créé sans date de fin', !!ferie.holiday?.id, true);
  check('la fin vaut le début', ferie.holiday?.endDate?.slice(0, 10), '2026-11-06');

  const vac = await call('/calendrier/fermetures', {
    method: 'POST',
    body: JSON.stringify({
      academicYearId: year.id, title: `${MARK} Vacances`, startDate: '2026-10-19', endDate: '2026-10-26',
    }),
  });
  check('vacances créées', !!vac.holiday?.id, true);

  const inverse = await call('/calendrier/fermetures', {
    method: 'POST',
    body: JSON.stringify({
      academicYearId: year.id, title: `${MARK} inversée`, startDate: '2026-10-26', endDate: '2026-10-19',
    }),
  });
  check('une fin avant le début est refusée', inverse.error, 'BAD_REQUEST');

  // --- 4. La règle, à travers l'API ---
  const q = (date) => `/calendrier/jour?date=${date}&cycle=${CYCLE}&academicYearId=${year.id}`;

  const premier = await call(q('2026-10-19'));
  check('le PREMIER jour de vacances est fermé', premier.open, false);
  check('… et dit lequel', premier.label, `${MARK} Vacances`);
  const dernier = await call(q('2026-10-26'));
  check('le DERNIER jour de vacances est fermé', dernier.open, false);
  const lendemain = await call(q('2026-10-27'));
  check('le lendemain est ouvert', lendemain.open, true);

  const ferieJour = await call(q('2026-11-06'));
  check('le férié est fermé', ferieJour.reason, 'ferie');
  const dimanche = await call(q('2026-11-08'));
  check('le dimanche est fermé', dimanche.reason, 'week-end');
  // LE CALENDRIER SUIT LE CANEVAS DE L'EMPLOI DU TEMPS. Il retombait
  // auparavant sur un lundi–samedi présumé faute de savoir, et une école fermée
  // le samedi voyait ses samedis comptés comme jours d'école — donc un
  // dénominateur d'assiduité faux. On l'éprouve dans les deux sens plutôt que
  // de supposer un défaut.
  const canevasInitial = await call('/edt/canevas');

  await call('/edt/canevas', { method: 'PUT', body: JSON.stringify({ teachingDays: [1, 2, 3, 4, 5, 6] }) });
  check('samedi travaillé : le calendrier l’ouvre', (await call(q('2026-11-07'))).open, true);

  await call('/edt/canevas', { method: 'PUT', body: JSON.stringify({ teachingDays: [1, 2, 3, 4, 5] }) });
  const samediFerme = await call(q('2026-11-07'));
  check('samedi retiré du canevas : le calendrier le ferme', samediFerme.open, false);
  check('… en le nommant « non travaillé », pas « vacances »', samediFerme.reason, 'week-end');

  await call('/edt/canevas', {
    method: 'PUT', body: JSON.stringify({ teachingDays: canevasInitial.teachingDays }),
  });
  const juillet = await call(q('2026-07-15'));
  check('juillet est hors année', juillet.reason, 'hors-annee');

  // --- 5. LES DEUX LECTURES S'ACCORDENT ---
  const from = '2026-10-15';
  const to = '2026-10-31';
  const plage = await call(`/calendrier/jours?from=${from}&to=${to}&cycle=${CYCLE}&academicYearId=${year.id}`);
  const listés = new Set(plage.days ?? []);
  let desaccords = 0;
  for (let d = new Date(Date.UTC(2026, 9, 15)); d <= new Date(Date.UTC(2026, 9, 31)); d = new Date(d.getTime() + 86400000)) {
    const key = d.toISOString().slice(0, 10);
    const un = await call(q(key));
    if (un.open !== listés.has(key)) { desaccords += 1; console.log('  désaccord le', key); }
  }
  check('« ce jour » et « la plage » disent la même chose, chaque jour', desaccords, 0);

  // --- ménage ---
  for (const h of [ferie.holiday?.id, vac.holiday?.id]) {
    if (h) await call(`/calendrier/fermetures/${h}`, { method: 'DELETE' });
  }

  const reste = (await call(`/calendrier/fermetures?academicYearId=${year.id}`)).holidays
    .filter((h) => h.title.includes(MARK)).length;
  check('fermetures de test retirées', reste, 0);

  console.log([...ko, ...ok].join('\n'));
  console.log(`\n${ok.length} passées, ${ko.length} échouées`);
  process.exit(ko.length ? 1 : 0);
})();
