/**
 * Référentiel pédagogique de bout en bout, contre une pile qui tourne.
 *
 *   node scripts/e2e-teaching.cjs
 *
 * Le référentiel a trois niveaux — Discipline › Unité › Matière — et ce script
 * protège ce que cette forme implique : qu'une unité soit unique par école,
 * qu'une matière porte un numéro attribué par le SERVEUR et jamais réutilisé,
 * que supprimer une unité emporte ses matières mais soit refusée si l'une
 * d'elles est enseignée.
 *
 * Il couvre aussi les DEUX contraintes d'unicité de l'affectation, dont celle
 * que Prisma ne sait pas exprimer : l'index partiel qui interdit deux titulaires
 * sur une même classe, Postgres traitant les NULL comme distincts.
 *
 * Et surtout : que le périmètre enseignant ÉCHOUE FERMÉ. Sans affectation, la
 * liste des classes autorisées est vide — jamais complète.
 *
 * Il crée sa propre classe de test, la base de dev n'en ayant aucune, et efface
 * tout derrière lui. Réservé au développement.
 */
const API = 'http://localhost:3003/api';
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

  const levels = (await call('/levels')).levels;
  const years = (await call('/academic-years')).academicYears;
  const year = years.find((y) => y.isCurrent) ?? years[0];
  const level = levels[0];
  const employees = (await call('/employees')).employees ?? [];
  if (!employees.length) { console.log('aucun employé — test impossible'); process.exit(0); }
  const emp = employees[0];

  // --- 1. Les sept familles sont semées par la migration ---
  const fam = await call('/teaching/disciplines');
  check('les familles usuelles sont semées', fam.count >= 7, true);
  const litteraires = fam.disciplines.find((d) => d.label.includes('littéraires'));
  check('« Matières littéraires » en fait partie', !!litteraires, true);

  // --- 2. Une unité, unique par école ---
  const u1 = await call('/teaching/unites', {
    method: 'POST',
    body: JSON.stringify({
      labelFr: 'ZZ Français test', labelAr: 'اختبار', disciplineId: litteraires?.id,
      colorBg: '#0051f1', colorText: '#ffffff',
    }),
  });
  check("création d'une unité", u1.unite?.labelFr, 'ZZ Français test');
  check('la couleur de fond est conservée', u1.unite?.colorBg, '#0051f1');
  const dupU = await call('/teaching/unites', {
    method: 'POST',
    body: JSON.stringify({ labelFr: 'ZZ Français test' }),
  });
  check('même intitulé d’unité refusé', dupU.error, 'CONFLICT');

  const badColor = await call('/teaching/unites', {
    method: 'POST',
    body: JSON.stringify({ labelFr: 'ZZ couleur', colorBg: 'bleu' }),
  });
  check('couleur mal formée refusée', badColor.error, 'BAD_REQUEST');

  // --- 3. Les matières, numérotées par le serveur ---
  const s1 = await call('/teaching/subjects', {
    method: 'POST',
    body: JSON.stringify({ uniteId: u1.unite.id, labelFr: 'ZZ Lecture', isPrincipale: true }),
  });
  check('création d’une matière', s1.subject?.labelFr, 'ZZ Lecture');
  check('le serveur attribue un numéro', Number.isInteger(s1.subject?.ref), true);

  const s2 = await call('/teaching/subjects', {
    method: 'POST',
    body: JSON.stringify({ uniteId: u1.unite.id, labelFr: 'ZZ Dictée' }),
  });
  check('le numéro suivant est le précédent + 1', s2.subject?.ref, s1.subject.ref + 1);

  const dupS = await call('/teaching/subjects', {
    method: 'POST',
    body: JSON.stringify({ uniteId: u1.unite.id, labelFr: 'ZZ Lecture' }),
  });
  check('même intitulé dans la même unité refusé', dupS.error, 'CONFLICT');

  // Le numéro ne se réutilise pas : on supprime la dernière et on recrée.
  await call(`/teaching/subjects/${s2.subject.id}`, { method: 'DELETE' });
  const s3 = await call('/teaching/subjects', {
    method: 'POST',
    body: JSON.stringify({ uniteId: u1.unite.id, labelFr: 'ZZ Vocabulaire' }),
  });
  check('un numéro supprimé n’est PAS réutilisé', s3.subject?.ref > s2.subject.ref, true);

  // --- 4. Les affectations, et leurs deux contraintes ---
  let cls = (await call('/classes')).classes?.find((c) => c.section === 'ZTEST');
  if (!cls) {
    const r = await call('/classes', {
      method: 'POST',
      body: JSON.stringify({
        levelId: level.id, academicYearId: year.id, section: 'ZTEST',
        displayName: `${level.labelFr} ZTEST`, capacity: 30,
      }),
    });
    cls = r.class ?? r;
  }

  const a1 = await call('/teaching/assignments', {
    method: 'POST',
    body: JSON.stringify({ employeeId: emp.id, classId: cls.id, subjectId: s1.subject.id, weeklyHours: 6 }),
  });
  check('affectation matière créée', a1.assignment?.subject?.labelFr, 'ZZ Lecture');
  check('l’année vient de la classe', a1.assignment?.academicYearId, cls.academicYearId);

  const a1b = await call('/teaching/assignments', {
    method: 'POST',
    body: JSON.stringify({ employeeId: emp.id, classId: cls.id, subjectId: s1.subject.id }),
  });
  check('même enseignant + classe + matière refusé', a1b.error, 'CONFLICT');

  const t1 = await call('/teaching/assignments', {
    method: 'POST',
    body: JSON.stringify({ employeeId: emp.id, classId: cls.id }),
  });
  check('titulaire créé (sans matière)', t1.assignment?.isTitulaire, true);
  const t2 = await call('/teaching/assignments', {
    method: 'POST',
    body: JSON.stringify({ employeeId: emp.id, classId: cls.id }),
  });
  check('DEUXIÈME titulaire refusé (index partiel)', t2.error, 'CONFLICT');

  // --- 5. Les suppressions protégées ---
  const delS = await call(`/teaching/subjects/${s1.subject.id}`, { method: 'DELETE' });
  check('matière enseignée non supprimable', delS.error, 'CONFLICT');
  const delU = await call(`/teaching/unites/${u1.unite.id}`, { method: 'DELETE' });
  check('unité dont une matière est enseignée non supprimable', delU.error, 'CONFLICT');

  // --- 6. Le périmètre, la vraie raison d'être ---
  const mine = await call('/teaching/mes-classes');
  check('l’admin n’a AUCUNE classe affectée (échoue fermé)', mine.count, 0);

  const svc = await call(`/teaching/employees/${emp.id}/service?academicYearId=${cls.academicYearId}`);
  check('le service compte les classes', svc.classCount, 1);
  check('le service somme les heures', svc.weeklyHours, 6);

  // --- ménage ---
  for (const a of [a1.assignment?.id, t1.assignment?.id]) {
    if (a) await call(`/teaching/assignments/${a}`, { method: 'DELETE' });
  }
  // Supprimer l'unité emporte ses matières — une fois qu'aucune n'est enseignée.
  await call(`/teaching/unites/${u1.unite.id}`, { method: 'DELETE' });
  await call(`/classes/${cls.id}`, { method: 'DELETE' });

  const leftU = (await call('/teaching/unites?q=ZZ')).count;
  const leftS = (await call('/teaching/subjects?q=ZZ')).count;
  check('unités de test retirées', leftU, 0);
  check('matières emportées par leur unité', leftS, 0);

  console.log([...ko, ...ok].join('\n'));
  console.log(`\n${ok.length} passées, ${ko.length} échouées`);
  process.exit(ko.length ? 1 : 0);
})();
