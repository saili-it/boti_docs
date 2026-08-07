/**
 * Référentiel pédagogique de bout en bout, contre une pile qui tourne.
 *
 *   node scripts/e2e-teaching.cjs
 *
 * Ce qu'il protège, au-delà du CRUD : qu'un code de matière soit unique PAR
 * NIVEAU, qu'une matière d'un autre niveau ne puisse pas être affectée à une
 * classe, et surtout les DEUX contraintes d'unicité de l'affectation — dont
 * celle que Prisma ne sait pas exprimer, l'index partiel qui interdit deux
 * titulaires sur une même classe (Postgres traite les NULL comme distincts).
 *
 * Il vérifie aussi que le périmètre enseignant ÉCHOUE FERMÉ : sans affectation,
 * la liste des classes autorisées est vide, jamais complète.
 *
 * Il crée sa propre classe de test — la base de dev n'en a aucune — et efface
 * tout derrière lui. Réservé au développement.
 */
const API = 'http://localhost:3003/api';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return t; } };
let T = '';
const call = (p, o = {}) => fetch(API + p, { ...o, headers: { 'Content-Type': 'application/json', ...(T ? { Authorization: `Bearer ${T}` } : {}) } }).then(j);
const ok = [], ko = [];
const check = (l, a, e) => { const p = JSON.stringify(a) === JSON.stringify(e); (p ? ok : ko).push(`${p ? 'OK ' : 'KO '} ${l} — attendu ${JSON.stringify(e)}, obtenu ${JSON.stringify(a)}`); };

(async () => {
  T = (await call('/auth/login', { method: 'POST', body: JSON.stringify({ email: 'admin@boti.test', password: 'admin123' }) })).token;
  const school = (await call('/schools')).schools[0].id;
  T = (await call('/auth/select-school', { method: 'POST', body: JSON.stringify({ schoolId: school }) })).token;

  const levels = (await call('/levels')).levels;
  const years = (await call('/academic-years')).academicYears;
  const year = years.find((y) => y.isCurrent) ?? years[0];
  const level = levels[0];
  const employees = (await call('/employees')).employees ?? [];
  if (!employees.length) { console.log('aucun employé — test impossible'); process.exit(0); }
  const emp = employees[0];

  // Une classe de test : la base n'en a aucune.
  let cls = (await call('/classes')).classes?.find((c) => c.section === 'ZTEST');
  if (!cls) {
    const r = await call('/classes', { method: 'POST', body: JSON.stringify({ levelId: level.id, academicYearId: year.id, section: 'ZTEST', displayName: `${level.labelFr} ZTEST`, capacity: 30 }) });
    cls = r.class ?? r;
  }
  check('classe de test disponible', !!cls?.id, true);

  // --- Matières ---
  const s1 = await call('/teaching/subjects', { method: 'POST', body: JSON.stringify({ levelId: level.id, code: 'arabe', labelFr: 'Arabe', labelAr: 'اللغة العربية', order: 1 }) });
  check('création d’une matière', s1.subject?.code, 'arabe');
  const dup = await call('/teaching/subjects', { method: 'POST', body: JSON.stringify({ levelId: level.id, code: 'arabe', labelFr: 'Arabe bis' }) });
  check('même code au même niveau refusé', dup.error, 'CONFLICT');
  const bad = await call('/teaching/subjects', { method: 'POST', body: JSON.stringify({ levelId: level.id, code: 'Éveil Scientifique', labelFr: 'x' }) });
  check('code accentué refusé', bad.error, 'BAD_REQUEST');

  const s2 = await call('/teaching/subjects', { method: 'POST', body: JSON.stringify({ levelId: level.id, code: 'maths', labelFr: 'Mathématiques', order: 2 }) });

  // --- Affectations ---
  const a1 = await call('/teaching/assignments', { method: 'POST', body: JSON.stringify({ employeeId: emp.id, classId: cls.id, subjectId: s1.subject.id, weeklyHours: 6 }) });
  check('affectation matière créée', a1.assignment?.subject?.code, 'arabe');
  check('l’année vient de la classe', a1.assignment?.academicYearId, cls.academicYearId);

  const a1b = await call('/teaching/assignments', { method: 'POST', body: JSON.stringify({ employeeId: emp.id, classId: cls.id, subjectId: s1.subject.id }) });
  check('même enseignant + classe + matière refusé', a1b.error, 'CONFLICT');

  const t1 = await call('/teaching/assignments', { method: 'POST', body: JSON.stringify({ employeeId: emp.id, classId: cls.id }) });
  check('titulaire créé (sans matière)', t1.assignment?.isTitulaire, true);
  const t2 = await call('/teaching/assignments', { method: 'POST', body: JSON.stringify({ employeeId: emp.id, classId: cls.id }) });
  check('DEUXIÈME titulaire refusé (index partiel)', t2.error, 'CONFLICT');

  // Une matière d'un autre niveau n'a rien à faire sur cette classe.
  if (levels[1]) {
    const other = await call('/teaching/subjects', { method: 'POST', body: JSON.stringify({ levelId: levels[1].id, code: 'zztest', labelFr: 'Test autre niveau' }) });
    const wrong = await call('/teaching/assignments', { method: 'POST', body: JSON.stringify({ employeeId: emp.id, classId: cls.id, subjectId: other.subject.id }) });
    check('matière d’un autre niveau refusée', wrong.error, 'BAD_REQUEST');
    await call(`/teaching/subjects/${other.subject.id}`, { method: 'DELETE' });
  }

  // --- Le périmètre, la vraie raison d'être ---
  const mine = await call('/teaching/mes-classes');
  check('l’admin n’a AUCUNE classe affectée (échoue fermé)', mine.count, 0);

  const svc = await call(`/teaching/employees/${emp.id}/service?academicYearId=${cls.academicYearId}`);
  check('le service compte les classes', svc.classCount, 1);
  check('le service somme les heures', svc.weeklyHours, 6);

  // --- Suppression protégée ---
  const del = await call(`/teaching/subjects/${s1.subject.id}`, { method: 'DELETE' });
  check('matière enseignée non supprimable', del.error, 'CONFLICT');

  // --- ménage ---
  for (const a of [a1.assignment?.id, t1.assignment?.id]) if (a) await call(`/teaching/assignments/${a}`, { method: 'DELETE' });
  for (const s of [s1.subject?.id, s2.subject?.id]) if (s) await call(`/teaching/subjects/${s}`, { method: 'DELETE' });
  await call(`/classes/${cls.id}`, { method: 'DELETE' });
  const left = (await call('/teaching/subjects')).count;
  check('données de test retirées', left, 0);

  console.log([...ko, ...ok].join('\n'));
  console.log(`\n${ok.length} passées, ${ko.length} échouées`);
  process.exit(ko.length ? 1 : 0);
})();
