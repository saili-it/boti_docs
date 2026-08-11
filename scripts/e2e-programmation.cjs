#!/usr/bin/env node
/**
 * La programmation pédagogique.
 *
 * Ce que ce script protège au-delà du CRUD :
 *  - que les colonnes viennent du NIVEAU et non d'une liste en dur
 *  - qu'un type non déclaré par le niveau soit REFUSÉ
 *  - qu'affecter une unité reprenne ses matières, DÉSACTIVÉES
 *  - qu'une période d'un autre cycle soit refusée
 *  - que recopier par-dessus une période remplie soit refusé, pas silencieux
 *  - que retirer l'unité emporte son détail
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

  const years = (await call('/academic-years')).academicYears;
  const year = years.find((y) => y.isCurrent) ?? years[0];

  /* --------------------------------------------------------- le décor -- */

  const disc = (await call('/teaching/disciplines')).disciplines[0];
  const u1 = (await call('/teaching/unites', {
    method: 'POST',
    body: JSON.stringify({ labelFr: `${MARK} Éducation islamique`, disciplineId: disc?.id ?? null }),
  })).unite;
  const m1 = (await call('/teaching/subjects', {
    method: 'POST',
    body: JSON.stringify({ uniteId: u1.id, labelFr: `${MARK} Coran` }),
  })).subject;
  const m2 = (await call('/teaching/subjects', {
    method: 'POST',
    body: JSON.stringify({ uniteId: u1.id, labelFr: `${MARK} Hadith` }),
  })).subject;
  check('deux matières créées dans l’unité', !!m1?.id && !!m2?.id, true);

  // Un niveau à nous, avec DEUX types d'évaluation seulement.
  const niveau = (await call('/levels', {
    method: 'POST',
    body: JSON.stringify({
      cycle: 'Primaire', code: 'zzp', labelFr: `${MARK} Niveau P`, order: 950,
      evaluationKinds: ['controle_continu', 'activite_integree'],
    }),
  })).level;
  check('niveau de test créé', !!niveau?.id, true);

  const q = `levelId=${niveau.id}&academicYearId=${year.id}`;

  /* ------------------------------------------- les colonnes du niveau -- */

  const vue = await call(`/programmation?${q}`);
  check(
    'les types affichés sont ceux du NIVEAU',
    vue.evaluationKinds,
    ['controle_continu', 'activite_integree']
  );
  const periodes = vue.periods ?? [];
  if (!periodes.length) {
    check('des périodes existent pour le cycle Primaire', 'aucune', 'au moins une');
    console.log([...ko, ...ok].join('\n'));
    await call(`/levels/${niveau.id}`, { method: 'DELETE' });
    await call(`/teaching/unites/${u1.id}`, { method: 'DELETE' });
    process.exit(1);
  }
  check('les périodes viennent du cycle du niveau', periodes.every((p) => p.cycle === 'Primaire'), true);
  check('l’unité est proposée à l’affectation', vue.available.some((u) => u.id === u1.id), true);

  const p1 = periodes[0];

  /* ----------------------------------------------------- l'affectation -- */

  const aff = await call('/programmation/unites', {
    method: 'POST',
    body: JSON.stringify({ levelId: niveau.id, academicYearId: year.id, periodId: p1.id, uniteId: u1.id }),
  });
  check('unité affectée', !!aff.unite?.id, true);
  check('une ligne d’évaluation par type déclaré', aff.unite?.evaluations?.length, 2);
  check('les matières de l’unité sont reprises', aff.unite?.matieres?.length, 2);
  check(
    '… et DÉSACTIVÉES : rien ne pèse tant que personne ne l’a validé',
    aff.unite?.matieres?.every((m) => !m.coefInterneActive && !m.coefMassarActive),
    true
  );

  const doublon = await call('/programmation/unites', {
    method: 'POST',
    body: JSON.stringify({ levelId: niveau.id, academicYearId: year.id, periodId: p1.id, uniteId: u1.id }),
  });
  check('affecter deux fois la même unité est refusé', doublon.error, 'CONFLICT');

  /* ------------------------------------------------ la ligne d'unité -- */

  const enr = await call(`/programmation/unites/${aff.unite.id}`, {
    method: 'PUT',
    body: JSON.stringify({
      base: 20, coefInterne: 2, coefMassar: 1,
      evaluations: [
        { kind: 'controle_continu', nombre: 3, coef: 1 },
        { kind: 'activite_integree', nombre: 1, coef: 0.5 },
      ],
    }),
  });
  check('le barème est enregistré', enr.unite?.base, 20);
  check('les deux coefficients cohabitent', [enr.unite?.coefInterne, enr.unite?.coefMassar], [2, 1]);
  const cc = enr.unite?.evaluations?.find((e) => e.kind === 'controle_continu');
  check('3 contrôles continus', [cc?.nombre, cc?.coef], [3, 1]);

  const horsNiveau = await call(`/programmation/unites/${aff.unite.id}`, {
    method: 'PUT',
    body: JSON.stringify({ evaluations: [{ kind: 'examen_national', nombre: 1, coef: 1 }] }),
  });
  check('un type non déclaré par le niveau est REFUSÉ', horsNiveau.error, 'BAD_REQUEST');

  const baseFlottante = await call(`/programmation/unites/${aff.unite.id}`, {
    method: 'PUT',
    body: JSON.stringify({ base: 12.5 }),
  });
  check('un barème flottant est refusé', baseFlottante.error, 'BAD_REQUEST');

  /* -------------------------------------------------------- les matières */

  const mat = aff.unite.matieres[0];
  const majMat = await call(`/programmation/matieres/${mat.id}`, {
    method: 'PUT',
    body: JSON.stringify({ coefInterneActive: true, coefInterne: 2 }),
  });
  check('la matière est activée', majMat.matiere?.coefInterneActive, true);
  check('… et garde sa valeur', majMat.matiere?.coefInterne, 2);

  // Désactiver ne doit PAS effacer la valeur : elle attend la réactivation.
  const off = await call(`/programmation/matieres/${mat.id}`, {
    method: 'PUT',
    body: JSON.stringify({ coefInterneActive: false }),
  });
  check('désactiver garde la valeur', [off.matiere?.coefInterneActive, off.matiere?.coefInterne], [false, 2]);

  const ids = aff.unite.matieres.map((m) => m.id);
  const inverse = await call(`/programmation/unites/${aff.unite.id}/matieres/reorder`, {
    method: 'PUT',
    body: JSON.stringify({ ids: [...ids].reverse() }),
  });
  check('les matières se réordonnent', inverse.unite?.matieres?.map((m) => m.id), [...ids].reverse());
  check('les rangs sont 0..n-1', inverse.unite?.matieres?.map((m) => m.order), [0, 1]);

  const partielle = await call(`/programmation/unites/${aff.unite.id}/matieres/reorder`, {
    method: 'PUT',
    body: JSON.stringify({ ids: [ids[0]] }),
  });
  check('une liste incomplète est refusée', partielle.error, 'BAD_REQUEST');

  /* ----------------------------------------------------------- la copie */

  if (periodes.length > 1) {
    const p2 = periodes[1];
    const copie = await call('/programmation/copier', {
      method: 'POST',
      body: JSON.stringify({
        levelId: niveau.id, academicYearId: year.id, fromPeriodId: p1.id, toPeriodId: p2.id,
      }),
    });
    check('la période est recopiée', copie.unites?.length, 1);
    check('… avec son barème', copie.unites?.[0]?.base, 20);
    check('… et son détail par matière', copie.unites?.[0]?.matieres?.length, 2);

    const ecrase = await call('/programmation/copier', {
      method: 'POST',
      body: JSON.stringify({
        levelId: niveau.id, academicYearId: year.id, fromPeriodId: p1.id, toPeriodId: p2.id,
      }),
    });
    check('recopier par-dessus une période remplie est REFUSÉ', ecrase.error, 'CONFLICT');
  }

  /* --------------------------------------------------- le mauvais cycle */

  const autreCycle = (await call('/levels')).levels.find((l) => l.cycle && l.cycle !== 'Primaire');
  if (autreCycle) {
    const mauvaise = await call('/programmation/unites', {
      method: 'POST',
      body: JSON.stringify({
        levelId: autreCycle.id, academicYearId: year.id, periodId: p1.id, uniteId: u1.id,
      }),
    });
    check('une période d’un autre cycle est refusée', mauvaise.error, 'BAD_REQUEST');
  }

  /* ------------------------------------------------------------ ménage -- */

  await call(`/programmation/unites/${aff.unite.id}`, { method: 'DELETE' });
  const apres = await call(`/programmation?${q}&periodId=${p1.id}`);
  check('l’unité est retirée', apres.unites?.length, 0);
  check('… et redevient affectable', apres.available.some((u) => u.id === u1.id), true);

  await call(`/levels/${niveau.id}`, { method: 'DELETE' });
  await call(`/teaching/unites/${u1.id}`, { method: 'DELETE' });

  const restes = (await call('/levels')).levels.filter((l) => l.labelFr.includes(MARK)).length
    + (await call('/teaching/unites')).unites.filter((u) => u.labelFr.includes(MARK)).length;
  check('décor de test retiré', restes, 0);

  console.log([...ko, ...ok].join('\n'));
  console.log(`\n${ok.length} passées, ${ko.length} échouées`);
  process.exit(ko.length ? 1 : 0);
})();
