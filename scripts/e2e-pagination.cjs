/**
 * Pagination et plafonds du recouvrement, contre une pile qui tourne.
 *
 *   node scripts/e2e-pagination.cjs
 *
 * Le recouvrement est le seul écran finance qui balaie toute l'école. Les
 * listes étaient plafonnées côté serveur (50 dossiers, 100 relances, 200 lignes
 * d'agenda) et l'écran les affichait sans rien dire, pendant que la tuile
 * annonçait le vrai total : un clerc travaillait une liste qu'il croyait
 * complète. Ce script vérifie que ça ne peut plus arriver — le total annoncé
 * est celui de TOUTE la liste, les pages ne se recouvrent pas, et ce que
 * l'agenda ne montre pas, il le dit.
 *
 * Le volume est semé DIRECTEMENT EN BASE, pas par l'API : 120 créations en
 * rafale déclenchent le limiteur de débit (100 requêtes/minute), qui fait
 * correctement son travail. Seule la lecture passe par HTTP.
 *
 * Prérequis : `docker compose exec -T postgres psql -U boti_user -d boti_dev`
 * doit répondre. Le script sème, vérifie, puis efface ce qu'il a semé.
 */
const { execFileSync } = require('node:child_process');

const API = 'http://localhost:3003/api';
const MARK = 'PAGER-E2E';
const SEEDED = 120;

const psql = (sql) =>
  execFileSync(
    'docker',
    ['compose', 'exec', '-T', 'postgres', 'psql', '-U', 'boti_user', '-d', 'boti_dev', '-t', '-c', sql],
    { encoding: 'utf8' }
  ).trim();

const j = async (r) => {
  const t = await r.text();
  try { return JSON.parse(t); } catch { return t; }
};
let TOKEN = '';
const call = (p, o = {}) =>
  fetch(API + p, {
    ...o,
    headers: {
      'Content-Type': 'application/json',
      ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
      ...(o.headers || {}),
    },
  }).then(j);

const ok = [];
const ko = [];
const check = (label, actual, expected) => {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  (pass ? ok : ko).push(
    `${pass ? 'OK ' : 'KO '} ${label} — attendu ${JSON.stringify(expected)}, obtenu ${JSON.stringify(actual)}`
  );
};

const cleanup = () => psql(`delete from recouvrement_actions where remark = '${MARK}';`);

(async () => {
  cleanup();
  psql(`
    insert into recouvrement_actions
      (id, "schoolId", "inscriptionId", action, result, state, "actedAt", remark,
       "nextActionAt", "studentLabel", "createdAt", "updatedAt")
    select 'pagere2e' || lpad(g::text, 4, '0'), i."schoolId", i.id, 'appel', 'joint', 'open',
           now(), '${MARK}', current_date - 1, 'test ' || g, now(), now()
    from generate_series(1, ${SEEDED}) g
    cross join lateral (select id, "schoolId" from inscriptions order by id limit 1) i;
  `);

  try {
    TOKEN = (await call('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@boti.test', password: 'admin123' }),
    })).token;
    const school = (await call('/schools')).schools[0].id;
    TOKEN = (await call('/auth/select-school', {
      method: 'POST',
      body: JSON.stringify({ schoolId: school }),
    })).token;

    // --- le journal pagine et annonce le VRAI total ---
    const p1 = await call('/finance/recouvrement/actions?take=50&skip=0');
    const p2 = await call('/finance/recouvrement/actions?take=50&skip=50');
    const p3 = await call('/finance/recouvrement/actions?take=50&skip=100');
    check('page 1 pleine', p1.actions.length, 50);
    check('page 2 pleine', p2.actions.length, 50);
    check('le total annoncé dépasse une page', p1.count >= SEEDED, true);
    check('le total est le même sur toutes les pages', [p2.count, p3.count], [p1.count, p1.count]);
    const ids = [...p1.actions, ...p2.actions, ...p3.actions].map((a) => a.id);
    check('aucun doublon entre les pages', new Set(ids).size, ids.length);

    // --- l'agenda dit ce qu'il cache ---
    const small = await call('/finance/recouvrement/agenda?take=20');
    const full = await call('/finance/recouvrement/agenda?take=500');
    check('agenda plafonné à ce qu’on lui demande', small.scheduled.length, 20);
    check('agenda annonce ce qu’il cache', small.hiddenScheduled > 0, true);
    check('sans plafond, plus rien de caché', full.hiddenScheduled, 0);
    check('caché + affiché = total', small.hiddenScheduled + small.scheduled.length, full.scheduled.length);

    // --- les impayés paginent, et leur compte est le total ---
    const a1 = await call('/finance/recouvrement/impayes?asOf=2027-06-01&take=2&skip=0');
    const a2 = await call('/finance/recouvrement/impayes?asOf=2027-06-01&take=2&skip=2');
    check('le compte des impayés est le TOTAL, pas la page', a1.count > a1.arrears.length, true);
    check('les totaux ne bougent pas d’une page à l’autre', a2.totalDue, a1.totalDue);
    check(
      'page 2 est distincte de la page 1',
      a1.arrears.some((r) => a2.arrears.find((s) => s.inscriptionId === r.inscriptionId)),
      false
    );
    const past = await call(`/finance/recouvrement/impayes?asOf=2027-06-01&take=2&skip=${a1.count}`);
    check('au-delà du total, la page est vide et non une erreur', past.arrears.length, 0);
  } finally {
    cleanup();
  }

  check('données de test retirées', Number(psql(`select count(*) from recouvrement_actions where remark = '${MARK}';`)), 0);

  console.log([...ko, ...ok].join('\n'));
  console.log(`\n${ok.length} passées, ${ko.length} échouées`);
  process.exit(ko.length ? 1 : 0);
})();
