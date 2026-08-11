#!/usr/bin/env node
/**
 * Niveaux : types d'évaluation, test d'admission, réordonnancement.
 *
 * Ce que ce script protège au-delà du CRUD :
 *  - qu'un type d'évaluation inconnu soit refusé, pas rangé
 *  - que la même puce deux fois n'en fasse qu'une
 *  - que réordonner soit IDEMPOTENT — rejouer donne le même résultat
 *  - que les rangs soient réécrits de 0 à n-1, sans trou ni ex æquo
 *  - qu'un identifiant inconnu fasse échouer TOUT le réordonnancement
 */

const BASE = process.env.API_URL || 'http://localhost:3003/api';
const MARK = 'ZZ-E2E';

const ok = [];
const ko = [];
const check = (label, got, want) => {
  const pass = JSON.stringify(got) === JSON.stringify(want);
  (pass ? ok : ko).push(
    `${pass ? 'OK ' : 'KO'}  ${label} — attendu ${JSON.stringify(want)}, obtenu ${JSON.stringify(got)}`
  );
};

let T = null;
async function call(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(T ? { Authorization: `Bearer ${T}` } : {}),
      ...(opts.headers || {}),
    },
  });
  if (res.status === 204) return {};
  return res.json().catch(() => ({}));
}

(async () => {
  T = (await call('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@boti.test', password: 'admin123' }),
  })).token;
  const school = (await call('/schools')).schools[0].id;
  T = (await call('/auth/select-school', { method: 'POST', body: JSON.stringify({ schoolId: school }) })).token;

  /* -------------------------------------------------------- vocabulaire -- */

  const vocab = await call('/levels/vocabulaires');
  check('les cinq types d’évaluation sont servis', vocab.evaluationKinds?.length, 5);
  check(
    'et « Examen Régional » en fait partie',
    vocab.evaluationKinds?.some((k) => k.label === 'Examen Régional'),
    true
  );

  // L'ordre d'origine, pour le restaurer à la fin.
  const avant = (await call('/levels')).levels;
  const ordreInitial = avant.map((l) => l.id);

  /* ------------------------------------------------ types et test admis -- */

  const n1 = await call('/levels', {
    method: 'POST',
    body: JSON.stringify({
      cycle: 'Primaire', code: 'zz1', labelFr: `${MARK} Niveau A`, order: 900,
      evaluationKinds: ['controle_continu', 'activite_integree'],
      admissionTestRequired: true,
    }),
  });
  check('niveau créé', !!n1.level?.id, true);
  check('les deux types sont gardés', n1.level?.evaluationKinds, ['controle_continu', 'activite_integree']);
  check('le test d’admission est un CHOIX, pas une déduction', n1.level?.admissionTestRequired, true);

  const inconnu = await call('/levels', {
    method: 'POST',
    body: JSON.stringify({
      cycle: 'Primaire', labelFr: `${MARK} Inconnu`, order: 901,
      evaluationKinds: ['examen_martien'],
    }),
  });
  check('un type inconnu est refusé', inconnu.error, 'BAD_REQUEST');

  const doublon = await call(`/levels/${n1.level.id}`, {
    method: 'PUT',
    body: JSON.stringify({ evaluationKinds: ['examen_local', 'examen_local', 'examen_national'] }),
  });
  check('la même puce deux fois n’en fait qu’une', doublon.level?.evaluationKinds, ['examen_local', 'examen_national']);

  const vide = await call(`/levels/${n1.level.id}`, {
    method: 'PUT',
    body: JSON.stringify({ evaluationKinds: [] }),
  });
  check('on peut tout retirer', vide.level?.evaluationKinds, []);

  /* ------------------------------------------------------ réordonnancer -- */

  const n2 = await call('/levels', {
    method: 'POST',
    body: JSON.stringify({ cycle: 'Primaire', code: 'zz2', labelFr: `${MARK} Niveau B`, order: 902 }),
  });
  const n3 = await call('/levels', {
    method: 'POST',
    body: JSON.stringify({ cycle: 'Primaire', code: 'zz3', labelFr: `${MARK} Niveau C`, order: 903 }),
  });

  const tous = (await call('/levels')).levels.map((l) => l.id);
  const iA = tous.indexOf(n1.level.id);
  const iC = tous.indexOf(n3.level.id);
  check('les trois niveaux sont dans la liste', iA >= 0 && iC >= 0, true);

  // Remonter C tout en haut.
  const remonte = [n3.level.id, ...tous.filter((id) => id !== n3.level.id)];
  const apres = await call('/levels/reorder', { method: 'PUT', body: JSON.stringify({ ids: remonte }) });
  check('C est passé en tête', apres.levels?.[0]?.id, n3.level.id);

  // Les rangs sont réécrits de 0 à n-1 : sans ça, des trous et des ex æquo
  // finissent par rendre l'ordre instable d'une lecture à l'autre.
  const rangs = apres.levels.map((l) => l.order);
  check('les rangs sont 0..n-1, sans trou', rangs, rangs.map((_, i) => i));

  // IDEMPOTENT : rejouer la même requête ne doit rien changer.
  const rejoue = await call('/levels/reorder', { method: 'PUT', body: JSON.stringify({ ids: remonte }) });
  check('rejouer le même ordre ne change rien', rejoue.levels.map((l) => l.id), apres.levels.map((l) => l.id));

  const bidon = await call('/levels/reorder', {
    method: 'PUT',
    body: JSON.stringify({ ids: [...remonte, 'niveau-qui-nexiste-pas'] }),
  });
  check('un identifiant inconnu fait tout échouer', bidon.error, 'BAD_REQUEST');
  const inchange = (await call('/levels')).levels.map((l) => l.id);
  check('… et l’ordre n’a pas bougé', inchange, apres.levels.map((l) => l.id));

  /* ------------------------------------------------------------ ménage -- */

  for (const id of [n1.level.id, n2.level?.id, n3.level.id]) {
    if (id) await call(`/levels/${id}`, { method: 'DELETE' });
  }
  await call('/levels/reorder', { method: 'PUT', body: JSON.stringify({ ids: ordreInitial }) });

  const fin = (await call('/levels')).levels;
  check('niveaux de test retirés', fin.filter((l) => l.labelFr.includes(MARK)).length, 0);
  check('ordre d’origine restauré', fin.map((l) => l.id), ordreInitial);

  console.log([...ko, ...ok].join('\n'));
  console.log(`\n${ok.length} passées, ${ko.length} échouées`);
  process.exit(ko.length ? 1 : 0);
})();
