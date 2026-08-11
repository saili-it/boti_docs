#!/usr/bin/env node
/**
 * Postes, contrats et disponibilités.
 *
 * Ce que ce script protège vraiment, au-delà du CRUD :
 *  - qu'un poste renommé corrige les fiches au lieu de laisser la faute
 *  - que choisir un poste DÉDUISE le type, sans qu'on l'ait saisi
 *  - que supprimer un poste laisse le métier lisible sur la fiche
 *  - que deux contrats ne se chevauchent pas
 *  - que le contrat courant vienne des DATES et non d'un drapeau
 *  - que la semaine de disponibilités se remplace, jamais ne s'empile
 *  - et surtout : que le vide se lise dans les DEUX SENS selon le contrat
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

  /* ------------------------------------------------------------- postes -- */

  const seeded = await call('/postes');
  check('le référentiel est pré-rempli par la migration', seeded.count > 10, true);
  // Sur la FAMILLE et non sur un libellé : une école renomme ses postes comme
  // elle veut — celle-ci a déjà transformé « Professeur » en « Ensienant » — et
  // une assertion sur le texte échoue alors sans qu'aucun code n'ait bougé. Ce
  // qui compte est qu'il existe un poste de nature enseignante, sans quoi
  // personne ne peut recevoir de classe.
  check(
    'il existe au moins un poste de nature enseignante',
    seeded.postes.some((p) => p.family === 'teacher'),
    true
  );

  // Une matière, pour que « professeur d'arabe » soit autre chose qu'une chaîne.
  const disc = (await call('/teaching/disciplines')).disciplines[0];
  const u1 = await call('/teaching/unites', {
    method: 'POST',
    body: JSON.stringify({ labelFr: `${MARK} Arabe`, disciplineId: disc?.id ?? null }),
  });
  check('matière créée', !!u1.unite?.id, true);

  const p1 = await call('/postes', {
    method: 'POST',
    body: JSON.stringify({
      label: `${MARK} Proffesseur`, family: 'teacher', order: 900,
    }),
  });
  check('poste créé', !!p1.poste?.id, true);
  // Le POSTE ne porte plus de matière : il dit la fonction — professeur,
  // secrétaire, agent de sortie. Ce qu'un professeur enseigne se déclare sur sa
  // fiche, où il peut y en avoir plusieurs.
  check('le poste ne porte aucune matière', 'uniteId' in (p1.poste ?? {}), false);

  const pAdmin = await call('/postes', {
    method: 'POST',
    body: JSON.stringify({ label: `${MARK} Secrétaire`, family: 'admin' }),
  });
  check('poste administratif créé', !!pAdmin.poste?.id, true);

  const dup = await call('/postes', {
    method: 'POST',
    body: JSON.stringify({ label: `${MARK} Proffesseur`, family: 'teacher' }),
  });
  check('un poste en double est refusé', dup.error, 'CONFLICT');

  /* ------------------------------------------------- l'employé et son poste */

  const emp = await call('/employees', {
    method: 'POST',
    body: JSON.stringify({
      firstName: `${MARK}-Assia`,
      lastName: 'FAHINE',
      posteId: p1.poste.id,
      // On NE saisit PAS le type : il doit se déduire de la famille du poste.
    }),
  });
  check('employé créé', !!emp.employee?.id, true);
  check('le type est DÉDUIT du poste', emp.employee?.type, 'teacher');
  check('et le libellé du poste est recopié sur la fiche', emp.employee?.posteLabel, `${MARK} Proffesseur`);

  // Corriger la faute doit corriger la fiche : le libellé recopié existe pour
  // survivre à une SUPPRESSION, pas pour figer une coquille.
  await call(`/postes/${p1.poste.id}`, {
    method: 'PUT',
    body: JSON.stringify({ label: `${MARK} Professeur` }),
  });
  const apresRenommage = await call(`/employees/${emp.employee.id}`);
  check('renommer le poste corrige la fiche', apresRenommage.employee?.posteLabel, `${MARK} Professeur`);
  // Les matières se déclarent sur la PERSONNE, et il peut y en avoir plusieurs.
  const avecMatiere = await call(`/employees/${emp.employee.id}/matieres`, {
    method: 'PUT', body: JSON.stringify({ uniteIds: [u1.unite.id] }),
  });
  check('la matière est déclarée sur la personne', avecMatiere.employee?.unites?.length, 1);

  // Et elle SURVIT à un changement de poste : le poste dit la fonction, pas ce
  // qu'on enseigne.
  await call(`/postes/${p1.poste.id}`, {
    method: 'PUT', body: JSON.stringify({ family: 'admin' }),
  });
  const apresBascule = await call(`/employees/${emp.employee.id}`);
  check('la matière survit au changement de poste', apresBascule.employee?.unites?.length, 1);
  await call(`/postes/${p1.poste.id}`, {
    method: 'PUT', body: JSON.stringify({ family: 'teacher' }),
  });

  /* ----------------------------------------------------------- contrats -- */

  const c1 = await call(`/employees/${emp.employee.id}/contrats`, {
    method: 'POST',
    body: JSON.stringify({
      kind: 'cdd', startDate: '2024-09-01', endDate: '2025-06-30', weeklyHours: 12,
    }),
  });
  check('contrat passé créé', !!c1.contract?.id, true);

  const chevauche = await call(`/employees/${emp.employee.id}/contrats`, {
    method: 'POST',
    body: JSON.stringify({ kind: 'cdi', startDate: '2025-01-01' }),
  });
  check('deux contrats qui se chevauchent sont refusés', chevauche.error, 'CONFLICT');

  const c2 = await call(`/employees/${emp.employee.id}/contrats`, {
    method: 'POST',
    body: JSON.stringify({
      kind: 'vacataire', startDate: '2025-09-01', endDate: '2027-06-30', weeklyHours: 9, maxHoursPerDay: 4,
    }),
  });
  check('contrat courant créé', !!c2.contract?.id, true);

  const zero = await call(`/employees/${emp.employee.id}/contrats`, {
    method: 'POST',
    body: JSON.stringify({ kind: 'cdi', startDate: '2030-09-01', weeklyHours: 0 }),
  });
  check('zéro heure est refusé (NULL et 0 ne disent pas la même chose)', zero.error, 'BAD_REQUEST');

  const horodate = await call(`/employees/${emp.employee.id}/contrats`, {
    method: 'POST',
    body: JSON.stringify({ kind: 'cdi', startDate: '2030-09-01T23:00:00Z' }),
  });
  check('une date avec heure est refusée', horodate.error, 'BAD_REQUEST');

  const liste = await call(`/employees/${emp.employee.id}/contrats`);
  check('les deux contrats sont là', liste.count, 2);
  check('le COURANT vient des dates, pas d’un drapeau', liste.currentId, c2.contract.id);

  const fiche = await call(`/employees/${emp.employee.id}`);
  check('la fiche désigne le contrat courant', fiche.employee?.currentContract?.kind, 'vacataire');

  /* ---------------------------------------------------- disponibilités -- */

  const vide = await call(`/employees/${emp.employee.id}/disponibilites?academicYearId=${year.id}`);
  check('un vacataire sans disponibilités est signalé INCOMPLET', vide.complete, false);
  check('… et l’écran sait que c’est exigé', vide.required, true);

  const chevauchent = await call(`/employees/${emp.employee.id}/disponibilites`, {
    method: 'PUT',
    body: JSON.stringify({
      academicYearId: year.id,
      slots: [
        { weekday: 1, startTime: '08:00', endTime: '12:00' },
        { weekday: 1, startTime: '11:00', endTime: '14:00' },
      ],
    }),
  });
  check('deux plages qui se chevauchent le même jour sont refusées', chevauchent.error, 'BAD_REQUEST');

  const inversee = await call(`/employees/${emp.employee.id}/disponibilites`, {
    method: 'PUT',
    body: JSON.stringify({
      academicYearId: year.id,
      slots: [{ weekday: 1, startTime: '12:00', endTime: '08:00' }],
    }),
  });
  check('une plage inversée est refusée', inversee.error, 'BAD_REQUEST');

  const semaine = await call(`/employees/${emp.employee.id}/disponibilites`, {
    method: 'PUT',
    body: JSON.stringify({
      academicYearId: year.id,
      slots: [
        { weekday: 1, startTime: '08:00', endTime: '12:00', note: 'Libre le matin' },
        { weekday: 3, startTime: '14:00', endTime: '17:00' },
        { weekday: 5, startTime: '08:00', endTime: '10:00' },
      ],
    }),
  });
  check('la semaine est enregistrée', semaine.slots?.length, 3);
  check('le volume déclaré est calculé', semaine.weeklyHours, 9);
  check('… et le vacataire n’est plus incomplet', semaine.complete, true);
  check(
    'il couvre bien les 9 h de son contrat',
    semaine.weeklyHours >= semaine.contractWeeklyHours,
    true
  );

  // Rejouer REMPLACE, sinon la semaine s'empilerait à chaque enregistrement.
  const rejoue = await call(`/employees/${emp.employee.id}/disponibilites`, {
    method: 'PUT',
    body: JSON.stringify({
      academicYearId: year.id,
      slots: [{ weekday: 2, startTime: '08:00', endTime: '10:00' }],
    }),
  });
  check('rejouer REMPLACE la semaine', rejoue.slots?.length, 1);
  check('… et recalcule le volume', rejoue.weeklyHours, 2);

  /* ------------------------------------------- le poste supprimé survit -- */

  // Supprimer l'unité emporte la déclaration de matière, pas la fiche.
  await call(`/teaching/unites/${u1.unite.id}`, { method: 'DELETE' });
  const sansMatiere = await call(`/employees/${emp.employee.id}`);
  check('supprimer l’unité retire la matière de la fiche', sansMatiere.employee?.unites?.length, 0);
  check('… sans effacer l’employé', sansMatiere.employee?.lastName, 'FAHINE');

  await call(`/postes/${p1.poste.id}`, { method: 'DELETE' });
  await call(`/postes/${pAdmin.poste.id}`, { method: 'DELETE' });
  const orphelin = await call(`/employees/${emp.employee.id}`);
  check('le poste supprimé laisse le métier lisible', orphelin.employee?.posteLabel, `${MARK} Professeur`);
  check('… et la référence est détachée, pas cassée', orphelin.employee?.posteId, null);

  /* ------------------------------------------------------------- ménage -- */

  await call(`/employees/${emp.employee.id}`, {
    method: 'DELETE',
    body: JSON.stringify({ reason: 'e2e' }),
  });

  const restesEmp = (await call('/employees')).employees.filter((e) => e.firstName?.includes(MARK)).length;
  check('employé de test retiré', restesEmp, 0);
  const restesPostes = (await call('/postes?includeInactive=true')).postes.filter((p) => p.label.includes(MARK)).length;
  check('postes de test retirés', restesPostes, 0);
  // La cascade doit avoir emporté contrats et disponibilités avec la personne.
  const contratOrphelin = await call(`/employees/contrats/${c2.contract.id}`, {
    method: 'PUT',
    body: JSON.stringify({ kind: 'cdi' }),
  });
  check('les contrats partent avec l’employé', contratOrphelin.error, 'NOT_FOUND');

  console.log([...ko, ...ok].join('\n'));
  console.log(`\n${ok.length} passées, ${ko.length} échouées`);
  process.exit(ko.length ? 1 : 0);
})();
