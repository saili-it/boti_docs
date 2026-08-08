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

  // --- 1. La grille du cycle : jours travaillés et séances, d'un seul geste ---
  const g1 = await call('/calendrier/grilles', {
    method: 'PUT',
    body: JSON.stringify({
      cycle: CYCLE,
      teachingDays: [1, 2, 3, 4, 5, 6],
      slots: [
        { order: 1, label: 'Séance 1', startTime: '08:30', endTime: '10:30' },
        { order: 2, label: 'Séance 2', startTime: '10:45', endTime: '12:30' },
        { order: 3, startTime: '14:00', endTime: '16:00' },
      ],
    }),
  });
  check('la grille est enregistrée', g1.grid?.slots?.length, 3);
  check('les jours travaillés sont gardés', g1.grid?.teachingDays, [1, 2, 3, 4, 5, 6]);

  // Rejouer REMPLACE les séances au lieu de les empiler.
  const g2 = await call('/calendrier/grilles', {
    method: 'PUT',
    body: JSON.stringify({
      cycle: CYCLE,
      teachingDays: [1, 2, 3, 4, 5],
      slots: [{ order: 1, startTime: '08:30', endTime: '12:30' }],
    }),
  });
  check('rejouer la grille REMPLACE les séances', g2.grid?.slots?.length, 1);
  check('le samedi peut être retiré', g2.grid?.teachingDays, [1, 2, 3, 4, 5]);

  const badTime = await call('/calendrier/grilles', {
    method: 'PUT',
    body: JSON.stringify({ cycle: CYCLE, teachingDays: [1], slots: [{ order: 1, startTime: '25:00' }] }),
  });
  check('une heure impossible est refusée', badTime.error, 'BAD_REQUEST');

  // On remet six jours pour la suite.
  await call('/calendrier/grilles', {
    method: 'PUT',
    body: JSON.stringify({
      cycle: CYCLE,
      teachingDays: [1, 2, 3, 4, 5, 6],
      slots: [{ order: 1, startTime: '08:30', endTime: '10:30' }, { order: 2, startTime: '10:45', endTime: '12:30' }],
    }),
  });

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
  check('… et porte ses séances', lendemain.seances?.length, 2);

  const ferieJour = await call(q('2026-11-06'));
  check('le férié est fermé', ferieJour.reason, 'ferie');
  const dimanche = await call(q('2026-11-08'));
  check('le dimanche est fermé', dimanche.reason, 'week-end');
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
  await call(`/calendrier/grilles/${encodeURIComponent(CYCLE)}`, { method: 'DELETE' });

  const reste = (await call(`/calendrier/fermetures?academicYearId=${year.id}`)).holidays
    .filter((h) => h.title.includes(MARK)).length;
  check('fermetures de test retirées', reste, 0);
  check('grille de test retirée', (await call('/calendrier/grilles')).grids.some((g) => g.cycle === CYCLE), false);

  console.log([...ko, ...ok].join('\n'));
  console.log(`\n${ok.length} passées, ${ko.length} échouées`);
  process.exit(ko.length ? 1 : 0);
})();
