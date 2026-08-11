#!/usr/bin/env node
/**
 * La maquette horaire.
 *
 * Ce que ce script protège au-delà du CRUD :
 *  - que TOUTES les unités soient rendues, y compris à zéro — on remplit une
 *    grille, on ne l'assemble pas ligne par ligne
 *  - que ZÉRO ne se stocke pas : une ligne en base veut dire « enseigné »
 *  - que le total soit CALCULÉ et jamais figé
 *  - que la grille s'enregistre d'un seul geste, sans état intermédiaire
 *  - que recopier par-dessus un niveau rempli soit refusé, pas silencieux
 *  - que l'aperçu montre le niveau dont la grille est restée VIDE
 *  - que les SÉANCES se remplacent et se renumérotent, sans trou
 *  - que l'écart heures / séances soit SIGNALÉ mais jamais bloquant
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

  const year = (await call('/academic-years')).academicYears.find((y) => y.isCurrent);

  /* --------------------------------------------------------- le décor -- */

  const uA = (await call('/teaching/unites', {
    method: 'POST', body: JSON.stringify({ labelFr: `${MARK} Arabe` }),
  })).unite;
  const uB = (await call('/teaching/unites', {
    method: 'POST', body: JSON.stringify({ labelFr: `${MARK} Sport` }),
  })).unite;

  const n1 = (await call('/levels', {
    method: 'POST',
    body: JSON.stringify({ cycle: 'Primaire', code: 'zzm1', labelFr: `${MARK} Niveau M1`, order: 960 }),
  })).level;
  const n2 = (await call('/levels', {
    method: 'POST',
    body: JSON.stringify({ cycle: 'Primaire', code: 'zzm2', labelFr: `${MARK} Niveau M2`, order: 961 }),
  })).level;
  check('le décor est en place', !!uA?.id && !!uB?.id && !!n1?.id && !!n2?.id, true);

  const q = `academicYearId=${year.id}&levelId=${n1.id}`;

  const apercuAvant = await call(`/maquette/apercu?academicYearId=${year.id}`);
  const neuf = apercuAvant.levels.find((l) => l.id === n1.id);
  check('un niveau tout neuf est signalé VIDE', neuf?.vide, true);
  check('… et son total est zéro', neuf?.total, 0);

  /* ------------------------------------------------ la grille se remplit */

  const vide = await call(`/maquette?${q}`);
  check(
    'TOUTES les unités sont rendues, même sans heures',
    vide.lignes?.some((l) => l.unite.id === uA.id) && vide.lignes?.some((l) => l.unite.id === uB.id),
    true
  );
  check('elles valent zéro tant que rien n’est saisi', vide.lignes.find((l) => l.unite.id === uA.id)?.heures, 0);
  check('le total part de zéro', vide.total, 0);
  check('aucune unité n’est enseignée', vide.enseignees, 0);

  const enr = await call('/maquette', {
    method: 'PUT',
    body: JSON.stringify({
      academicYearId: year.id,
      levelId: n1.id,
      lignes: [
        // 8 h en 6 séances de durées DIFFÉRENTES : 2 × 2 h + 4 × 1 h. C'est ce
        // qu'un « nombre × durée uniforme » n'aurait pas su exprimer.
        {
          uniteId: uA.id,
          heures: 8,
          seances: [
            { minutes: 120 }, { minutes: 120 },
            { minutes: 60 }, { minutes: 60 }, { minutes: 60 }, { minutes: 60 },
          ],
        },
        // Une heure et demie de sport : c'est pour ça que les heures sont un
        // flottant et non un entier.
        { uniteId: uB.id, heures: 1.5, note: 'Deux séances', seances: [{ minutes: 90 }] },
      ],
    }),
  });
  check('les heures sont enregistrées', enr.lignes.find((l) => l.unite.id === uA.id)?.heures, 8);
  check('une demi-heure passe', enr.lignes.find((l) => l.unite.id === uB.id)?.heures, 1.5);
  check('la note suit', enr.lignes.find((l) => l.unite.id === uB.id)?.note, 'Deux séances');
  check('le total est CALCULÉ', enr.total, 9.5);
  check('deux unités enseignées', enr.enseignees, 2);

  /* ------------------------------------------------------- les séances -- */

  const arabe = enr.lignes.find((l) => l.unite.id === uA.id);
  check('six séances de durées libres', arabe?.seances?.map((x) => x.minutes), [120, 120, 60, 60, 60, 60]);
  check('les rangs sont 0..n-1', arabe?.seances?.map((x) => x.order), [0, 1, 2, 3, 4, 5]);
  check('le compte tombe juste', arabe?.ecartMinutes, 0);
  check('aucune ligne incohérente', enr.incoherentes, 0);
  check('le total des séances est compté', enr.seancesTotal, 7);

  // Rejouer REMPLACE : passer de six séances à deux est UNE décision, et une
  // fusion laisserait les quatre dernières orphelines.
  const moins = await call('/maquette', {
    method: 'PUT',
    body: JSON.stringify({
      academicYearId: year.id, levelId: n1.id,
      lignes: [
        { uniteId: uA.id, heures: 8, seances: [{ minutes: 240 }, { minutes: 240 }] },
        { uniteId: uB.id, heures: 1.5, seances: [{ minutes: 90 }] },
      ],
    }),
  });
  check('rejouer REMPLACE les séances', moins.lignes.find((l) => l.unite.id === uA.id)?.seances?.length, 2);
  check('… et renumérote sans trou', moins.lignes.find((l) => l.unite.id === uA.id)?.seances?.map((x) => x.order), [0, 1]);

  // L'ÉCART EST SIGNALÉ, JAMAIS BLOQUANT. C'est l'assertion qui compte : une
  // école saisit sa grille en plusieurs fois, et refuser l'enregistrement
  // l'empêcherait de sauvegarder un travail à moitié fait.
  const bancal = await call('/maquette', {
    method: 'PUT',
    body: JSON.stringify({
      academicYearId: year.id, levelId: n1.id,
      lignes: [
        { uniteId: uA.id, heures: 8, seances: [{ minutes: 60 }, { minutes: 60 }, { minutes: 60 }] },
        { uniteId: uB.id, heures: 1.5, seances: [{ minutes: 90 }] },
      ],
    }),
  });
  check('3 h posées pour 8 h dues : l’enregistrement PASSE', bancal.lignes?.length > 0, true);
  check('… et l’écart est signalé', bancal.lignes.find((l) => l.unite.id === uA.id)?.ecartMinutes, 300);
  check('… et compté', bancal.incoherentes, 1);

  // Une séance de zéro minute n'existe pas ; le plafond attrape la faute de frappe.
  const nulle = await call('/maquette', {
    method: 'PUT',
    body: JSON.stringify({
      academicYearId: year.id, levelId: n1.id,
      lignes: [{ uniteId: uA.id, heures: 8, seances: [{ minutes: 0 }] }],
    }),
  });
  check('une séance de zéro minute est refusée', nulle.error, 'BAD_REQUEST');

  // On remet une grille propre pour la suite.
  await call('/maquette', {
    method: 'PUT',
    body: JSON.stringify({
      academicYearId: year.id, levelId: n1.id,
      lignes: [
        { uniteId: uA.id, heures: 8, seances: [{ minutes: 240 }, { minutes: 240 }] },
        { uniteId: uB.id, heures: 0 },
      ],
    }),
  });

  /* ------------------------------------------------ zéro ne se stocke pas */

  const remis = await call('/maquette', {
    method: 'PUT',
    body: JSON.stringify({
      academicYearId: year.id,
      levelId: n1.id,
      lignes: [
        { uniteId: uA.id, heures: 8, seances: [{ minutes: 240 }, { minutes: 240 }] },
        { uniteId: uB.id, heures: 0 },
      ],
    }),
  });
  check('remettre à zéro retire l’unité du compte', remis.enseignees, 1);
  check('… et emporte ses séances', remis.lignes.find((l) => l.unite.id === uB.id)?.seances?.length, 0);
  check('… mais elle reste affichée, à zéro', remis.lignes.find((l) => l.unite.id === uB.id)?.heures, 0);
  check('… et sans identifiant : plus de ligne en base', remis.lignes.find((l) => l.unite.id === uB.id)?.id, null);
  check('le total suit', remis.total, 8);

  /* ------------------------------------------------------- les refus -- */

  const doublon = await call('/maquette', {
    method: 'PUT',
    body: JSON.stringify({
      academicYearId: year.id, levelId: n1.id,
      lignes: [{ uniteId: uA.id, heures: 3 }, { uniteId: uA.id, heures: 5 }],
    }),
  });
  check('la même unité deux fois est refusée', doublon.error, 'BAD_REQUEST');

  const trop = await call('/maquette', {
    method: 'PUT',
    body: JSON.stringify({
      academicYearId: year.id, levelId: n1.id,
      lignes: [{ uniteId: uA.id, heures: 400 }],
    }),
  });
  check('400 h est une faute de frappe, pas une école exigeante', trop.error, 'BAD_REQUEST');

  const apres = await call(`/maquette?${q}`);
  check('… et aucun de ces refus n’a modifié la grille', apres.total, 8);

  /* --------------------------------------------------------- la copie -- */

  const copie = await call('/maquette/copier', {
    method: 'POST',
    body: JSON.stringify({ academicYearId: year.id, fromLevelId: n1.id, toLevelId: n2.id }),
  });
  check('la grille est recopiée sur l’autre niveau', copie.total, 8);
  check(
    '… AVEC ses séances : une maquette sans séances a l’air complète et ne se lit pas',
    copie.lignes.find((l) => l.unite.id === uA.id)?.seances?.map((x) => x.minutes),
    [240, 240]
  );

  const ecrase = await call('/maquette/copier', {
    method: 'POST',
    body: JSON.stringify({ academicYearId: year.id, fromLevelId: n1.id, toLevelId: n2.id }),
  });
  check('recopier par-dessus un niveau rempli est REFUSÉ', ecrase.error, 'BAD_REQUEST');

  const soiMeme = await call('/maquette/copier', {
    method: 'POST',
    body: JSON.stringify({ academicYearId: year.id, fromLevelId: n1.id, toLevelId: n1.id }),
  });
  check('se recopier sur soi-même est refusé', soiMeme.error, 'BAD_REQUEST');

  /* -------------------------------------------------------- l'aperçu -- */

  const apercu = await call(`/maquette/apercu?academicYearId=${year.id}`);
  const l1 = apercu.levels.find((l) => l.id === n1.id);
  check('l’aperçu donne le total du niveau', l1?.total, 8);
  check('… et ne le dit pas vide', l1?.vide, false);

  // Le chiffre qu'on cherche en septembre : le niveau qu'on a oublié. On
  // l'éprouve sur une grille qu'on VIDE nous-mêmes, plutôt que d'espérer qu'il
  // en traîne une quelque part dans l'école.
  await call('/maquette', {
    method: 'PUT',
    body: JSON.stringify({
      academicYearId: year.id, levelId: n1.id,
      lignes: [{ uniteId: uA.id, heures: 0 }, { uniteId: uB.id, heures: 0 }],
    }),
  });
  const apercuVide = await call(`/maquette/apercu?academicYearId=${year.id}`);
  check(
    'vider une grille la fait ressortir dans l’aperçu',
    apercuVide.levels.find((l) => l.id === n1.id)?.vide,
    true
  );

  /* ------------------------------------------------------------ ménage -- */

  for (const id of [n1.id, n2.id]) await call(`/levels/${id}`, { method: 'DELETE' });
  for (const id of [uA.id, uB.id]) await call(`/teaching/unites/${id}`, { method: 'DELETE' });

  const restesN = (await call('/levels')).levels.filter((l) => l.labelFr.includes(MARK)).length;
  const restesU = (await call('/teaching/unites')).unites.filter((u) => u.labelFr.includes(MARK)).length;
  check('décor de test retiré', restesN + restesU, 0);

  console.log([...ko, ...ok].join('\n'));
  console.log(`\n${ok.length} passées, ${ko.length} échouées`);
  process.exit(ko.length ? 1 : 0);
})();
