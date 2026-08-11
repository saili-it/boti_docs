#!/usr/bin/env node
/**
 * L'emploi du temps.
 *
 * Ce que ce script protège au-delà du CRUD :
 *  - que les conflits soient RENDUS et non opposés — une école pose sa grille
 *    en plusieurs passes
 *  - que déposer une unité reprenne l'enseignant de son AFFECTATION
 *  - qu'une unité hors maquette soit refusée
 *  - que le « reste à poser » vienne de la MAQUETTE, jamais de la grille
 *  - que le canevas borne la grille, et que le calendrier le suive
 *  - qu'AUCUN VACATAIRE ne soit disponible à plein temps : sans disponibilités
 *    saisies, aucune case ne l'accepte
 */

const BASE = process.env.API_URL || 'http://localhost:3003/api';
const MARK = 'ZZ-EDT';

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
    body: JSON.stringify({ cycle: 'Primaire', code: 'zzt', labelFr: `${MARK} Niveau`, order: 980 }),
  })).level;

  const classeA = (await call('/classes', {
    method: 'POST',
    body: JSON.stringify({
      levelId: niveau.id, academicYearId: year.id, section: 'ZTA',
      displayName: `${MARK} Classe A`, capacity: 20,
    }),
  })).class;
  const classeB = (await call('/classes', {
    method: 'POST',
    body: JSON.stringify({
      levelId: niveau.id, academicYearId: year.id, section: 'ZTB',
      displayName: `${MARK} Classe B`, capacity: 20,
    }),
  })).class;

  const poste = (await call('/postes', {
    method: 'POST', body: JSON.stringify({ label: `${MARK} Professeur`, family: 'teacher' }),
  })).poste;
  const prof = (await call('/employees', {
    method: 'POST',
    body: JSON.stringify({ firstName: `${MARK}-Assia`, lastName: 'FAHINE', posteId: poste.id }),
  })).employee;
  await call(`/employees/${prof.id}/matieres`, {
    method: 'PUT', body: JSON.stringify({ uniteIds: [uArabe.id, uSport.id] }),
  });
  // Un plafond de 2 h par jour : de quoi éprouver le garde-fou du contrat.
  await call(`/employees/${prof.id}/contrats`, {
    method: 'POST',
    body: JSON.stringify({ kind: 'cdi', startDate: '2020-09-01', weeklyHours: 20, maxHoursPerDay: 2 }),
  });

  // Maquette : 4 h d'arabe, 2 h de sport, en blocs d'une heure.
  const vueMaq = await call(`/maquette?academicYearId=${year.id}&levelId=${niveau.id}`);
  await call('/maquette', {
    method: 'PUT',
    body: JSON.stringify({
      academicYearId: year.id, levelId: niveau.id,
      lignes: vueMaq.lignes.map((l) => ({
        uniteId: l.unite.id,
        heures: l.unite.id === uArabe.id ? 4 : l.unite.id === uSport.id ? 2 : 0,
        seances: l.unite.id === uArabe.id
          ? [{ minutes: 60 }, { minutes: 60 }, { minutes: 60 }, { minutes: 60 }]
          : l.unite.id === uSport.id ? [{ minutes: 60 }, { minutes: 60 }] : [],
      })),
    }),
  });

  // Affectation : l'arabe de la classe A revient à ce professeur.
  await call('/affectation-prof', {
    method: 'POST',
    body: JSON.stringify({
      classId: classeA.id, uniteId: uArabe.id, employeeId: prof.id, academicYearId: year.id,
    }),
  });

  /* -------------------------------------------------------- le canevas -- */

  const canevasInitial = await call('/edt/canevas');
  check('le canevas est servi', typeof canevasInitial.slotMinutes, 'number');

  await call('/edt/canevas', {
    method: 'PUT',
    body: JSON.stringify({ teachingDays: [1, 2, 3, 4, 5], dayStartTime: '08:00', dayEndTime: '17:00', slotMinutes: 30 }),
  });

  const pasBizarre = await call('/edt/canevas', {
    method: 'PUT', body: JSON.stringify({ slotMinutes: 7 }),
  });
  check('un pas qui ne divise pas l’heure est refusé', pasBizarre.error, 'BAD_REQUEST');

  const inverse = await call('/edt/canevas', {
    method: 'PUT', body: JSON.stringify({ dayStartTime: '18:00', dayEndTime: '08:00' }),
  });
  check('une journée inversée est refusée', inverse.error, 'BAD_REQUEST');

  /* ------------------------------------------------------- poser un cours */

  const q = `classId=${classeA.id}&academicYearId=${year.id}`;
  const vide = await call(`/edt/classe?${q}`);
  check('la grille part vide', vide.cours?.length, 0);
  check('le reste à poser vient de la MAQUETTE', vide.minutesDues, 360);
  check('… et rien n’est posé', vide.minutesPosees, 0);
  const resteArabe = vide.reste.find((r) => r.uniteId === uArabe.id);
  check('les blocs proposés sont ceux de la maquette', resteArabe?.seances, [60, 60, 60, 60]);
  check('l’enseignant vient de l’affectation', resteArabe?.employee?.id, prof.id);

  // On ne précise PAS l'enseignant : il doit venir de l'affectation.
  const c1 = await call('/edt', {
    method: 'POST',
    body: JSON.stringify({
      academicYearId: year.id, classId: classeA.id, uniteId: uArabe.id,
      weekday: 1, startTime: '08:00', endTime: '09:00',
    }),
  });
  check('cours posé', !!c1.cours?.id, true);
  check('l’enseignant est REPRIS de l’affectation', c1.cours?.employeeId, prof.id);
  check('sans conflit', c1.conflits, []);

  const horsMaquette = await call('/edt', {
    method: 'POST',
    body: JSON.stringify({
      academicYearId: year.id, classId: classeA.id, uniteId: uHors.id,
      weekday: 1, startTime: '10:00', endTime: '11:00',
    }),
  });
  check('une unité hors maquette est refusée', horsMaquette.error, 'BAD_REQUEST');

  const finAvantDebut = await call('/edt', {
    method: 'POST',
    body: JSON.stringify({
      academicYearId: year.id, classId: classeA.id, uniteId: uArabe.id,
      weekday: 1, startTime: '10:00', endTime: '09:00',
    }),
  });
  check('une fin avant le début est refusée', finAvantDebut.error, 'BAD_REQUEST');

  /* ------------------------------------------------------- les conflits -- */

  // Consécutif : 09:00–10:00 juste après 08:00–09:00. AUCUN conflit — la
  // convention inverse rendrait toute grille impossible à remplir.
  const c2 = await call('/edt', {
    method: 'POST',
    body: JSON.stringify({
      academicYearId: year.id, classId: classeA.id, uniteId: uArabe.id,
      weekday: 1, startTime: '09:00', endTime: '10:00',
    }),
  });
  check('deux cours CONSÉCUTIFS ne se signalent pas', c2.conflits, []);

  // Superposé sur la même classe : signalé, mais ENREGISTRÉ.
  const c3 = await call('/edt', {
    method: 'POST',
    body: JSON.stringify({
      academicYearId: year.id, classId: classeA.id, uniteId: uSport.id,
      weekday: 1, startTime: '08:30', endTime: '09:30',
    }),
  });
  check('le cours superposé est bel et bien ENREGISTRÉ', !!c3.cours?.id, true);
  check('… et le conflit est RENDU', c3.conflits?.some((x) => x.type === 'classe-occupee'), true);
  check('… avec un libellé lisible', typeof c3.conflits?.[0]?.label, 'string');

  // Le même professeur, dans une AUTRE classe, au même moment.
  const c4 = await call('/edt', {
    method: 'POST',
    body: JSON.stringify({
      academicYearId: year.id, classId: classeB.id, uniteId: uArabe.id,
      employeeId: prof.id, weekday: 1, startTime: '08:00', endTime: '09:00',
    }),
  });
  check('un professeur pris ailleurs est signalé', c4.conflits?.some((x) => x.type === 'professeur-occupe'), true);

  // Le plafond journalier : 2 h au contrat, on en pose une troisième.
  const c5 = await call('/edt', {
    method: 'POST',
    body: JSON.stringify({
      academicYearId: year.id, classId: classeB.id, uniteId: uSport.id,
      employeeId: prof.id, weekday: 1, startTime: '14:00', endTime: '15:00',
    }),
  });
  check('le plafond journalier du contrat est signalé', c5.conflits?.some((x) => x.type === 'plafond-journalier'), true);

  /* ------------------------------- le vacataire sans disponibilités ---- */

  // AUCUN VACATAIRE N'EST DISPONIBLE À PLEIN TEMPS. Tant que ses disponibilités
  // ne sont pas saisies, une liste vide veut dire « on ne sait pas encore », et
  // le poser reviendrait à inventer sa disponibilité. La règle vivait côté RH ;
  // le moteur de l'emploi du temps la laissait passer.
  const vacataire = (await call('/employees', {
    method: 'POST',
    body: JSON.stringify({ firstName: `${MARK}-Karim`, lastName: 'IDRISSI', posteId: poste.id }),
  })).employee;
  await call(`/employees/${vacataire.id}/contrats`, {
    method: 'POST',
    body: JSON.stringify({ kind: 'vacataire', startDate: '2020-09-01', weeklyHours: 6 }),
  });

  const sansDispo = await call('/edt/verifier', {
    method: 'POST',
    body: JSON.stringify({
      academicYearId: year.id, classId: classeA.id, employeeId: vacataire.id,
      weekday: 3, startTime: '10:00', endTime: '11:00',
    }),
  });
  check(
    'un vacataire sans disponibilités est refusé partout',
    sansDispo.conflits?.some((x) => x.type === 'disponibilites-non-saisies'),
    true
  );

  // Un PERMANENT dans la même situation ne l'est pas : il est là toute la
  // semaine, et ne rien avoir déclaré n'empêche rien.
  const permanent = (await call('/employees', {
    method: 'POST',
    body: JSON.stringify({ firstName: `${MARK}-Laila`, lastName: 'BENNANI', posteId: poste.id }),
  })).employee;
  await call(`/employees/${permanent.id}/contrats`, {
    method: 'POST',
    body: JSON.stringify({ kind: 'cdi', startDate: '2020-09-01', weeklyHours: 20 }),
  });
  const permanentSansDispo = await call('/edt/verifier', {
    method: 'POST',
    body: JSON.stringify({
      academicYearId: year.id, classId: classeA.id, employeeId: permanent.id,
      weekday: 3, startTime: '10:00', endTime: '11:00',
    }),
  });
  check('un permanent sans disponibilités n’est PAS refusé', permanentSansDispo.conflits, []);

  // Une fois ses heures déclarées, le vacataire redevient posable — dedans.
  await call(`/employees/${vacataire.id}/disponibilites`, {
    method: 'PUT',
    body: JSON.stringify({
      academicYearId: year.id,
      slots: [{ weekday: 3, startTime: '10:00', endTime: '12:00' }],
    }),
  });
  const dedans = await call('/edt/verifier', {
    method: 'POST',
    body: JSON.stringify({
      academicYearId: year.id, classId: classeA.id, employeeId: vacataire.id,
      weekday: 3, startTime: '10:00', endTime: '11:00',
    }),
  });
  check('… et posable une fois ses heures déclarées', dedans.conflits, []);

  const dehors = await call('/edt/verifier', {
    method: 'POST',
    body: JSON.stringify({
      academicYearId: year.id, classId: classeA.id, employeeId: vacataire.id,
      weekday: 3, startTime: '14:00', endTime: '15:00',
    }),
  });
  check('… mais toujours refusé en dehors', dehors.conflits?.some((x) => x.type === 'hors-disponibilite'), true);

  // L'écran reçoit ces contraintes pour teinter ses cases AVANT le dépôt.
  const vue = await call(`/edt/classe?${q}`);
  check('l’écran reçoit les contraintes de chaque enseignant', typeof vue.enseignants, 'object');

  // Hors du canevas : samedi (jour fermé) et 17h30 (après la fermeture).
  const samedi = await call('/edt/verifier', {
    method: 'POST',
    body: JSON.stringify({
      academicYearId: year.id, classId: classeA.id,
      weekday: 6, startTime: '08:00', endTime: '09:00',
    }),
  });
  check('un jour non travaillé est signalé', samedi.conflits?.some((x) => x.type === 'jour-ferme'), true);

  const tard = await call('/edt/verifier', {
    method: 'POST',
    body: JSON.stringify({
      academicYearId: year.id, classId: classeA.id,
      weekday: 1, startTime: '17:00', endTime: '18:00',
    }),
  });
  check('hors de la journée d’école est signalé', tard.conflits?.some((x) => x.type === 'hors-journee'), true);

  // Le cours qu'on DÉPLACE ne se signale pas LUI-MÊME. Il peut parfaitement
  // rester en conflit avec un autre — c'est le cas ici, un cours de sport
  // chevauche sa place — et l'assertion doit porter sur la bonne chose : aucun
  // conflit ne doit le désigner. Sans cette exclusion, déplacer un cours d'une
  // minute le signalerait comme occupant sa propre case.
  const soiMeme = await call('/edt/verifier', {
    method: 'POST',
    body: JSON.stringify({
      academicYearId: year.id, id: c1.cours.id, classId: classeA.id,
      employeeId: prof.id, weekday: 1, startTime: '08:00', endTime: '09:00',
    }),
  });
  check(
    'le cours déplacé ne se signale pas LUI-MÊME',
    soiMeme.conflits?.some((x) => x.cours?.id === c1.cours.id),
    false
  );
  check(
    '… mais reste en conflit avec les autres, s’il y en a',
    soiMeme.conflits?.some((x) => x.cours?.id === c3.cours.id),
    true
  );

  /* -------------------------------------------------- déplacer, retirer -- */

  const deplace = await call(`/edt/${c1.cours.id}`, {
    method: 'PUT', body: JSON.stringify({ weekday: 2, startTime: '10:00', endTime: '11:00' }),
  });
  check('un cours se déplace', [deplace.cours?.weekday, deplace.cours?.startTime], [2, '10:00']);

  const apres = await call(`/edt/classe?${q}`);
  check('trois cours sur la classe A', apres.cours?.length, 3);
  // 2 h d'arabe + 1 h de sport posées.
  check('les minutes posées se recomptent', apres.minutesPosees, 180);
  const resteApres = apres.reste.find((r) => r.uniteId === uArabe.id);
  check('il reste 2 h d’arabe', resteApres?.minutesRestantes, 120);

  /* -------------------------------------------------- les autres vues -- */

  const vueProf = await call(`/edt/enseignant?employeeId=${prof.id}&academicYearId=${year.id}`);
  check('la grille du professeur croise ses classes', vueProf.cours?.length >= 3, true);
  // Sans ce drapeau, la fiche d'une séance ne peut pas distinguer « rien à
  // déclarer » (permanent) de « rien de saisi » (vacataire), et se tairait
  // exactement là où il faut alerter.
  check(
    'la vue enseignant dit si le contrat exige les disponibilités',
    typeof vueProf.disponibilitesRequises,
    'boolean'
  );
  check('un permanent ne les exige pas', vueProf.disponibilitesRequises, false);

  const salles = await call('/edt/salles');
  check('les salles sont servies pour la palette', Array.isArray(salles.rooms), true);

  /* ------------------------------------------------------------ ménage -- */

  for (const c of [c1, c2, c3, c4, c5]) {
    if (c.cours?.id) await call(`/edt/${c.cours.id}`, { method: 'DELETE' });
  }
  const finGrille = await call(`/edt/classe?${q}`);
  check('la grille est vidée', finGrille.cours?.length, 0);

  await call('/edt/canevas', {
    method: 'PUT',
    body: JSON.stringify({
      teachingDays: canevasInitial.teachingDays,
      dayStartTime: canevasInitial.dayStartTime,
      dayEndTime: canevasInitial.dayEndTime,
      slotMinutes: canevasInitial.slotMinutes,
    }),
  });

  for (const c of [classeA.id, classeB.id]) await call(`/classes/${c}`, { method: 'DELETE' });
  for (const id of [prof.id, vacataire.id, permanent.id]) {
    await call(`/employees/${id}`, { method: 'DELETE', body: JSON.stringify({ reason: 'e2e' }) });
  }
  await call(`/levels/${niveau.id}`, { method: 'DELETE' });
  await call(`/postes/${poste.id}`, { method: 'DELETE' });
  for (const u of [uArabe.id, uSport.id, uHors.id]) {
    await call(`/teaching/unites/${u}`, { method: 'DELETE' });
  }

  const restes = (await call('/levels')).levels.filter((l) => l.labelFr.includes(MARK)).length
    + (await call('/teaching/unites')).unites.filter((u) => u.labelFr.includes(MARK)).length;
  check('décor de test retiré', restes, 0);

  console.log([...ko, ...ok].join('\n'));
  console.log(`\n${ok.length} passées, ${ko.length} échouées`);
  process.exit(ko.length ? 1 : 0);
})();
