#!/usr/bin/env node
/**
 * L'affectation des professeurs aux classes.
 *
 * Ce que ce script protège au-delà du CRUD :
 *  - que l'écran parte de la MAQUETTE, donc sache dire ce qui MANQUE
 *  - que les heures viennent de la maquette et ne soient jamais saisies
 *  - qu'une unité hors maquette soit refusée
 *  - qu'un non-enseignant soit refusé
 *  - qu'un seul professeur tienne une (classe, unité), et que réaffecter
 *    REMPLACE au lieu d'échouer
 *  - que le titulaire doive enseigner à la classe
 *  - que le dépassement de contrat soit SIGNALÉ, jamais bloquant
 *  - que la règle « N classes au plus par professeur » compte les CLASSES,
 *    distinctement des heures, et signale sans bloquer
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

  /* ------------------------------------------------- purge d'entrée -- */
  //
  // Une exécution interrompue laisse son décor derrière elle, et la suivante
  // échoue à créer une unité qui existe déjà — avec un message qui ne dit rien
  // de la vraie cause. On repart d'une table nette plutôt que de deviner.
  for (const c of (await call('/classes')).classes ?? []) {
    if (c.displayName?.includes(MARK)) await call(`/classes/${c.id}`, { method: 'DELETE' });
  }
  for (const e of (await call('/employees')).employees ?? []) {
    if (e.firstName?.includes(MARK)) {
      await call(`/employees/${e.id}`, { method: 'DELETE', body: JSON.stringify({ reason: 'purge' }) });
    }
  }
  for (const l of (await call('/levels')).levels ?? []) {
    if (l.labelFr?.includes(MARK)) await call(`/levels/${l.id}`, { method: 'DELETE' });
  }
  for (const x of (await call('/postes?includeInactive=true')).postes ?? []) {
    if (x.label?.includes(MARK)) await call(`/postes/${x.id}`, { method: 'DELETE' });
  }
  for (const u of (await call('/teaching/unites')).unites ?? []) {
    if (u.labelFr?.includes(MARK)) await call(`/teaching/unites/${u.id}`, { method: 'DELETE' });
  }

  /* --------------------------------------------------------- le décor -- */

  const uArabe = (await call('/teaching/unites', {
    method: 'POST', body: JSON.stringify({ labelFr: `${MARK} Arabe` }),
  })).unite;
  const uSport = (await call('/teaching/unites', {
    method: 'POST', body: JSON.stringify({ labelFr: `${MARK} Sport` }),
  })).unite;
  const uHors = (await call('/teaching/unites', {
    method: 'POST', body: JSON.stringify({ labelFr: `${MARK} Hors maquette` }),
  })).unite;

  const niveau = (await call('/levels', {
    method: 'POST',
    body: JSON.stringify({ cycle: 'Primaire', code: 'zza', labelFr: `${MARK} Niveau A`, order: 970 }),
  })).level;

  const classe = (await call('/classes', {
    method: 'POST',
    body: JSON.stringify({
      levelId: niveau.id, academicYearId: year.id, section: 'ZZE',
      displayName: `${MARK} Classe A`, capacity: 20,
    }),
  })).class;
  check('classe de test créée', !!classe?.id, true);

  // Un poste d'enseignant rattaché à l'arabe, et un poste administratif.
  const pProf = (await call('/postes', {
    method: 'POST',
    body: JSON.stringify({ label: `${MARK} Professeur`, family: 'teacher' }),
  })).poste;
  const pAdmin = (await call('/postes', {
    method: 'POST',
    body: JSON.stringify({ label: `${MARK} Secrétaire`, family: 'admin' }),
  })).poste;

  const prof = (await call('/employees', {
    method: 'POST',
    body: JSON.stringify({ firstName: `${MARK}-Assia`, lastName: 'FAHINE', posteId: pProf.id }),
  })).employee;
  const prof2 = (await call('/employees', {
    method: 'POST',
    body: JSON.stringify({ firstName: `${MARK}-Karim`, lastName: 'IDRISSI', posteId: pProf.id }),
  })).employee;
  const secretaire = (await call('/employees', {
    method: 'POST',
    body: JSON.stringify({ firstName: `${MARK}-Nadia`, lastName: 'BENALI', posteId: pAdmin.id }),
  })).employee;
  check('le type est déduit du poste', [prof?.type, secretaire?.type], ['teacher', 'admin']);

  // Un contrat de 6 h : le dépassement doit être visible, pas bloquant.
  await call(`/employees/${prof.id}/contrats`, {
    method: 'POST',
    body: JSON.stringify({ kind: 'vacataire', startDate: '2020-09-01', weeklyHours: 6 }),
  });

  // La maquette : 8 h d'arabe, 2 h de sport. L'unité « hors maquette » n'y est pas.
  const vueMaq = await call(`/maquette?academicYearId=${year.id}&levelId=${niveau.id}`);
  await call('/maquette', {
    method: 'PUT',
    body: JSON.stringify({
      academicYearId: year.id,
      levelId: niveau.id,
      lignes: vueMaq.lignes.map((l) => ({
        uniteId: l.unite.id,
        heures: l.unite.id === uArabe.id ? 8 : l.unite.id === uSport.id ? 2 : 0,
        seances: l.unite.id === uArabe.id
          ? [{ minutes: 60 }, { minutes: 60 }, { minutes: 60 }, { minutes: 60 },
             { minutes: 60 }, { minutes: 60 }, { minutes: 60 }, { minutes: 60 }]
          : l.unite.id === uSport.id ? [{ minutes: 120 }] : [],
      })),
    }),
  });

  const q = `classId=${classe.id}&academicYearId=${year.id}`;

  /* ------------------------------------------- l'écran part de la maquette */

  const vide = await call(`/affectation-prof/classe?${q}`);
  check('une ligne par unité de la MAQUETTE', vide.lignes?.length, 2);
  check('les heures viennent de la maquette', vide.lignes?.find((l) => l.unite.id === uArabe.id)?.heures, 8);
  check('le nombre de séances suit', vide.lignes?.find((l) => l.unite.id === uArabe.id)?.seances, 8);
  check('rien n’est pourvu', vide.couvertes, 0);
  check('… et l’écran sait combien d’heures n’ont personne', vide.heuresNonCouvertes, 10);

  /* --------------------------------------------------------- les refus -- */

  const horsMaquette = await call('/affectation-prof', {
    method: 'POST',
    body: JSON.stringify({
      classId: classe.id, uniteId: uHors.id, employeeId: prof.id, academicYearId: year.id,
    }),
  });
  check('une unité hors maquette est refusée', horsMaquette.error, 'BAD_REQUEST');

  const pasProf = await call('/affectation-prof', {
    method: 'POST',
    body: JSON.stringify({
      classId: classe.id, uniteId: uArabe.id, employeeId: secretaire.id, academicYearId: year.id,
    }),
  });
  check('un non-enseignant est refusé', pasProf.error, 'BAD_REQUEST');

  /* ---------------------------------------------------------- affecter -- */

  const aff = await call('/affectation-prof', {
    method: 'POST',
    body: JSON.stringify({
      classId: classe.id, uniteId: uArabe.id, employeeId: prof.id, academicYearId: year.id,
    }),
  });
  check('professeur affecté', !!aff.assignment?.id, true);

  const apres = await call(`/affectation-prof/classe?${q}`);
  check('la ligne porte son professeur', apres.lignes.find((l) => l.unite.id === uArabe.id)?.employee?.id, prof.id);
  check('une unité pourvue', apres.couvertes, 1);
  check('il reste 2 h sans personne', apres.heuresNonCouvertes, 2);

  // RÉAFFECTER REMPLACE : changer de professeur est le geste normal, et obliger
  // à retirer puis réaffecter serait deux clics pour une intention.
  const remplace = await call('/affectation-prof', {
    method: 'POST',
    body: JSON.stringify({
      classId: classe.id, uniteId: uArabe.id, employeeId: prof2.id, academicYearId: year.id,
    }),
  });
  check('réaffecter REMPLACE au lieu d’échouer', remplace.assignment?.employeeId, prof2.id);
  const uneSeule = await call(`/affectation-prof/classe?${q}`);
  check('… et il n’y a toujours qu’une affectation', uneSeule.couvertes, 1);

  // On remet la première pour la suite.
  await call('/affectation-prof', {
    method: 'POST',
    body: JSON.stringify({
      classId: classe.id, uniteId: uArabe.id, employeeId: prof.id, academicYearId: year.id,
    }),
  });

  /* -------------------------------------------- le service et le contrat */

  const service = await call(`/affectation-prof/enseignant?employeeId=${prof.id}&academicYearId=${year.id}`);
  check('le service est calculé depuis la maquette', service.total, 8);
  check('… sur une classe', service.classes, 1);
  // SIGNALÉ, JAMAIS BLOQUANT : 8 h affectées pour un contrat de 6 h.
  check('le dépassement de contrat est SIGNALÉ', service.depassement, true);
  check('… et chiffré', service.restant, -2);

  // On déclare l'arabe avant d'éprouver la spécialité : rien ne la sème plus.
  await call(`/employees/${prof.id}/matieres`, {
    method: 'PUT', body: JSON.stringify({ uniteIds: [uArabe.id] }),
  });
  const cands = await call(`/affectation-prof/candidats?academicYearId=${year.id}&uniteId=${uArabe.id}`);
  const moi = cands.candidates.find((c) => c.id === prof.id);
  check('le candidat porte sa charge', moi?.heuresAffectees, 8);
  check('… et son dépassement', moi?.depassement, true);
  check('sa spécialité vient des matières DÉCLARÉES', moi?.specialiste, true);
  check(
    'un professeur d’une autre spécialité reste proposé',
    cands.candidates.some((c) => c.id === prof2.id),
    true
  );
  check('la secrétaire n’est PAS proposée', cands.candidates.some((c) => c.id === secretaire.id), false);

  // Le filtre par spécialité est posé À L'ÉCRAN, pas ici : la liste dépend de
  // l'unité de CHAQUE ligne, et une seule requête les sert toutes. Mais il
  // repose entièrement sur ce que la charge utile porte — c'est ce contrat-là
  // qu'on éprouve, sans quoi le filtre masquerait tout le monde en silence.
  // Le POSTE ne porte plus de matière — il dit la fonction. Les matières se
  // déclarent sur la personne, et il y en a plusieurs : un titulaire de
  // primaire enseigne l'arabe ET le sport.
  await call(`/employees/${prof.id}/matieres`, {
    method: 'PUT',
    body: JSON.stringify({ uniteIds: [uArabe.id, uSport.id] }),
  });
  const deux = (await call(`/affectation-prof/candidats?academicYearId=${year.id}&uniteId=${uSport.id}`))
    .candidates.find((c) => c.id === prof.id);
  check('deux matières déclarées sur la personne', deux?.unites?.length, 2);
  check('… et il devient spécialiste du sport, que son poste ne nomme pas', deux?.specialiste, true);

  // Une liste VIDE est légitime : spécialité inconnue, proposé partout. C'est
  // l'inverse du refus par défaut des disponibilités, et c'est voulu — ne rien
  // savoir des matières de quelqu'un ne doit pas le rendre inaffectable.
  await call(`/employees/${prof2.id}/matieres`, {
    method: 'PUT', body: JSON.stringify({ uniteIds: [] }),
  });
  const sansRien = (await call(`/affectation-prof/candidats?academicYearId=${year.id}&uniteId=${uArabe.id}`))
    .candidates.find((c) => c.id === prof2.id);
  check('sans matière déclarée, aucune spécialité revendiquée', sansRien?.unites, []);

  const inconnue = await call(`/employees/${prof.id}/matieres`, {
    method: 'PUT', body: JSON.stringify({ uniteIds: ['unite-qui-nexiste-pas'] }),
  });
  check('une matière inconnue est refusée', inconnue.error, 'NOT_FOUND');

  // On remet l'arabe seul pour la suite.
  await call(`/employees/${prof.id}/matieres`, {
    method: 'PUT', body: JSON.stringify({ uniteIds: [uArabe.id] }),
  });

  /* --------------------------- la règle « N classes par professeur » ---- */

  // La règle appartient à l'ÉCOLE : elle survit d'une exécution à l'autre. On
  // note ce qu'elle valait pour la remettre en fin de suite, puis on part d'un
  // état connu — une assertion qui suppose l'état du monde passe sur une base
  // neuve et échoue sur une base utilisée.
  const regleInitiale = (await call('/affectation-prof/regle')).maxClassesPerTeacher ?? null;
  await call('/affectation-prof/regle', {
    method: 'PUT', body: JSON.stringify({ maxClassesPerTeacher: null }),
  });

  // Sans règle, aucun avertissement : toutes les écoles n'en ont pas, et un
  // plafond par défaut ferait clignoter des alertes chez celles qui n'ont rien
  // demandé.
  const sansRegle = await call(`/affectation-prof/candidats?academicYearId=${year.id}`);
  check('sans règle, aucun plafond', sansRegle.maxClassesPerTeacher, null);
  check('… et personne en dépassement', sansRegle.candidates.some((c) => c.depassementClasses), false);

  await call('/affectation-prof/regle', {
    method: 'PUT', body: JSON.stringify({ maxClassesPerTeacher: 1 }),
  });

  // Le compte AVANT : d'autres professeurs de l'école peuvent déjà dépasser un
  // plafond de 1, et une valeur absolue serait une assertion sur l'état du
  // monde plutôt que sur le code. C'est l'ÉCART qui prouve quelque chose.
  const surchargeAvant = (await call(`/affectation-prof/apercu?academicYearId=${year.id}`))
    .professeursEnSurcharge;

  // Une seconde classe pour le même professeur : il passe à 2, au-delà de 1.
  const classe2 = (await call('/classes', {
    method: 'POST',
    body: JSON.stringify({
      levelId: niveau.id, academicYearId: year.id, section: 'ZZF',
      displayName: `${MARK} Classe B`, capacity: 20,
    }),
  })).class;
  await call('/affectation-prof', {
    method: 'POST',
    body: JSON.stringify({
      classId: classe2.id, uniteId: uArabe.id, employeeId: prof.id, academicYearId: year.id,
    }),
  });

  const avecRegle = await call(`/affectation-prof/candidats?academicYearId=${year.id}`);
  check('la règle est servie à l’écran', avecRegle.maxClassesPerTeacher, 1);
  const surcharge = avecRegle.candidates.find((c) => c.id === prof.id);
  check('deux classes pour un plafond de 1', surcharge?.classesAffectees, 2);
  check('… le dépassement de CLASSES est signalé', surcharge?.depassementClasses, true);

  // Les deux plafonds sont INDÉPENDANTS : 16 h pour un contrat de 6 h, et
  // 2 classes pour un plafond de 1 — deux signaux distincts.
  check('… distinct du dépassement d’heures', surcharge?.depassement, true);
  check('… sur des heures qui, elles, viennent de la maquette', surcharge?.heuresAffectees, 16);

  const svcSurcharge = await call(`/affectation-prof/enseignant?employeeId=${prof.id}&academicYearId=${year.id}`);
  check('la fiche du professeur porte la même règle', svcSurcharge.maxClassesPerTeacher, 1);
  check('… et le même dépassement', svcSurcharge.depassementClasses, true);

  const ap0 = await call(`/affectation-prof/apercu?academicYearId=${year.id}`);
  check(
    'notre professeur s’ajoute au compte des surcharges',
    ap0.professeursEnSurcharge - surchargeAvant,
    1
  );

  // SIGNALÉ, JAMAIS BLOQUANT : on peut encore affecter par-dessus la règle.
  const encore = await call('/affectation-prof', {
    method: 'POST',
    body: JSON.stringify({
      classId: classe2.id, uniteId: uSport.id, employeeId: prof.id, academicYearId: year.id,
    }),
  });
  check('affecter au-delà de la règle reste POSSIBLE', !!encore.assignment?.id, true);

  const troisCents = await call('/affectation-prof/regle', {
    method: 'PUT', body: JSON.stringify({ maxClassesPerTeacher: 300 }),
  });
  check('un plafond de 300 est une faute de frappe', troisCents.error, 'BAD_REQUEST');

  // On retire la règle et la seconde classe pour la suite.
  await call('/affectation-prof/regle', {
    method: 'PUT', body: JSON.stringify({ maxClassesPerTeacher: null }),
  });
  check('la règle se retire', (await call('/affectation-prof/regle')).maxClassesPerTeacher, null);
  await call(`/classes/${classe2.id}`, { method: 'DELETE' });
  // On rend l'école dans l'état où on l'a trouvée.
  await call('/affectation-prof/regle', {
    method: 'PUT', body: JSON.stringify({ maxClassesPerTeacher: regleInitiale }),
  });

  /* -------------------------------------------------------- le titulaire */

  const pasEnseignant = await call('/affectation-prof/titulaire', {
    method: 'PUT',
    body: JSON.stringify({ classId: classe.id, employeeId: prof2.id, academicYearId: year.id }),
  });
  check('un titulaire qui n’enseigne pas à la classe est refusé', pasEnseignant.error, 'CONFLICT');

  const tit = await call('/affectation-prof/titulaire', {
    method: 'PUT',
    body: JSON.stringify({ classId: classe.id, employeeId: prof.id, academicYearId: year.id }),
  });
  check('titulaire désigné', tit.class?.titulaire?.id, prof.id);

  const retire = await call('/affectation-prof/titulaire', {
    method: 'PUT',
    body: JSON.stringify({ classId: classe.id, employeeId: null, academicYearId: year.id }),
  });
  check('… et retirable', retire.class?.titulaire, null);

  /* ----------------------------------------------------------- l'aperçu */

  const ap = await call(`/affectation-prof/apercu?academicYearId=${year.id}`);
  const ligne = ap.classes.find((c) => c.id === classe.id);
  check('l’aperçu compte les unités pourvues', [ligne?.pourvues, ligne?.attendues], [1, 2]);
  check('… et ce qui manque', ligne?.manquantes, 1);

  /* ------------------------------------------------------------ ménage -- */

  await call(`/affectation-prof/${aff.assignment.id}`, { method: 'DELETE' });
  const fin = await call(`/affectation-prof/classe?${q}`);
  check('l’affectation est retirée', fin.couvertes, 0);

  await call(`/classes/${classe.id}`, { method: 'DELETE' });
  for (const id of [prof.id, prof2.id, secretaire.id]) {
    await call(`/employees/${id}`, { method: 'DELETE', body: JSON.stringify({ reason: 'e2e' }) });
  }
  await call(`/levels/${niveau.id}`, { method: 'DELETE' });
  for (const id of [pProf.id, pAdmin.id]) await call(`/postes/${id}`, { method: 'DELETE' });
  for (const id of [uArabe.id, uSport.id, uHors.id]) {
    await call(`/teaching/unites/${id}`, { method: 'DELETE' });
  }

  const restes = (await call('/levels')).levels.filter((l) => l.labelFr.includes(MARK)).length
    + (await call('/teaching/unites')).unites.filter((u) => u.labelFr.includes(MARK)).length
    + (await call('/employees')).employees.filter((e) => e.firstName?.includes(MARK)).length;
  check('décor de test retiré', restes, 0);

  console.log([...ko, ...ok].join('\n'));
  console.log(`\n${ok.length} passées, ${ko.length} échouées`);
  process.exit(ko.length ? 1 : 0);
})();
