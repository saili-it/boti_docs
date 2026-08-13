#!/usr/bin/env node
/**
 * L'appel, séance par séance.
 *
 * Ce que ce script protège au-delà du CRUD :
 *  - qu'une feuille avec 2 absents sur 8 crée DEUX lignes, pas huit : c'est
 *    l'assertion qui garde le choix « on n'écrit que l'exception »
 *  - que rejouer le même appel METTE À JOUR au lieu de créer une seconde
 *    feuille — deux feuilles donneraient deux effectifs et deux vérités
 *  - qu'une feuille du MAUVAIS JOUR soit refusée : la séance du lundi ne
 *    s'enregistre pas un mardi, et l'école fermée refuse aussi
 *  - que l'effectif reste FIGÉ après un départ : « 2 sur 8 » ne devient pas
 *    « 2 sur 7 » en janvier
 *  - que justifier DÉPLACE sans retirer : le total ne bouge pas
 *  - qu'un refus de justification garde sa trace
 *  - que supprimer le cours n'efface PAS la feuille — c'est de l'histoire
 *  - que « ce qui manque » se calcule, et diminue quand on fait l'appel
 *  - que le PÉRIMÈTRE tienne : huit rôles détiennent attendance:write
 */

const BASE = process.env.API_URL || 'http://localhost:3003/api';
const MARK = 'ZZ-ABS';

const ok = [];
const ko = [];
const check = (label, got, want) => {
  const pass = JSON.stringify(got) === JSON.stringify(want);
  (pass ? ok : ko).push(
    `${pass ? 'OK ' : 'KO'}  ${label} — attendu ${JSON.stringify(want)}, obtenu ${JSON.stringify(got)}`
  );
};

let T = null;
async function brut(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(T ? { Authorization: `Bearer ${T}` } : {}),
      ...(opts.headers || {}),
    },
  });
  const body = res.status === 204 ? {} : await res.json().catch(() => ({}));
  return { status: res.status, body };
}
const call = async (p, o) => (await brut(p, o)).body;
const statut = async (p, o) => (await brut(p, o)).status;

const iso = (d) => d.toISOString().slice(0, 10);
const jourDe = (s) => {
  const d = new Date(`${s}T00:00:00Z`);
  return d.getUTCDay() === 0 ? 7 : d.getUTCDay();
};

/**
 * Un VRAI jour d'école, demandé au calendrier.
 *
 * Prendre « le prochain lundi » depuis aujourd'hui semblait suffire, et
 * échouait tout l'été : en août l'année n'a pas commencé, et le service refuse
 * — à raison — un appel hors année. Le script interroge donc le MÊME calendrier
 * que celui qui l'arbitre, sans quoi il passerait ou casserait selon le mois où
 * on le lance.
 */
async function joursDEcole(appel, { academicYearId, cycle, apres }) {
  const debut = apres ?? iso(new Date());
  const fin = iso(new Date(new Date(`${debut}T00:00:00Z`).getTime() + 200 * 86400000));
  const r = await appel(
    `/calendrier/jours?from=${debut}&to=${fin}`
    + `&cycle=${encodeURIComponent(cycle)}&academicYearId=${academicYearId}`
  );
  return r.days ?? [];
}

(async () => {
  T = (await call('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@boti.test', password: 'admin123' }),
  })).token;
  const school = (await call('/schools')).schools[0].id;
  T = (await call('/auth/select-school', { method: 'POST', body: JSON.stringify({ schoolId: school }) })).token;
  const jetonAdmin = T;
  const year = (await call('/academic-years')).academicYears.find((y) => y.isCurrent);

  /* ------------------------------------------------------ purge d'entrée -- */
  for (const s of (await call('/students')).students ?? []) {
    if (s.firstName?.includes(MARK)) {
      // L'enrôlement d'abord : `DELETE /students` refuse tant qu'il existe, et
      // l'échec était silencieux — les élèves des exécutions passées ne
      // partaient jamais.
      const det = await call(`/students/${s.id}/detail`);
      for (const en of det.student?.enrollments ?? []) {
        await call(`/enrollments/${en.id}`, { method: 'DELETE' });
      }
      await call(`/students/${s.id}`, { method: 'DELETE', body: JSON.stringify({ reason: 'purge' }) });
    }
  }
  for (const u of (await call('/users')).users ?? []) {
    if (u.email?.startsWith('zz-abs')) await call(`/users/${u.id}`, { method: 'DELETE' });
  }
  for (const c of (await call('/classes')).classes ?? []) {
    if (c.displayName?.includes(MARK)) await call(`/classes/${c.id}`, { method: 'DELETE' });
  }
  for (const e of (await call('/employees')).employees ?? []) {
    if (e.firstName?.includes(MARK)) {
      await call(`/employees/${e.id}`, { method: 'DELETE', body: JSON.stringify({ reason: 'purge' }) });
    }
  }
  for (const p of (await call('/postes')).postes ?? []) {
    if (p.label?.includes(MARK)) await call(`/postes/${p.id}`, { method: 'DELETE' });
  }
  for (const u of (await call('/teaching/unites')).unites ?? []) {
    if (u.labelFr?.includes(MARK)) await call(`/teaching/unites/${u.id}`, { method: 'DELETE' });
  }
  for (const l of (await call('/levels')).levels ?? []) {
    if (l.labelFr?.includes(MARK)) await call(`/levels/${l.id}`, { method: 'DELETE' });
  }

  /* ------------------------------------------------------------- le décor -- */

  const unite = (await call('/teaching/unites', {
    method: 'POST', body: JSON.stringify({ labelFr: `${MARK} Arabe`, colorBg: '#7c3aed' }),
  })).unite;
  const niveau = (await call('/levels', {
    method: 'POST',
    body: JSON.stringify({ cycle: 'Primaire', code: 'zza', labelFr: `${MARK} Niveau`, order: 978 }),
  })).level;

  const mkClasse = async (sec, nom) => (await call('/classes', {
    method: 'POST',
    body: JSON.stringify({
      levelId: niveau.id, academicYearId: year.id, section: sec,
      displayName: `${MARK} ${nom}`, capacity: 30,
    }),
  })).class;
  const classeA = await mkClasse('ZAA', 'Classe A');
  const classeB = await mkClasse('ZAB', 'Classe B');

  const poste = (await call('/postes', {
    method: 'POST', body: JSON.stringify({ label: `${MARK} Professeur`, family: 'teacher' }),
  })).poste;
  const prof = (await call('/employees', {
    method: 'POST',
    body: JSON.stringify({ firstName: `${MARK}-Nadia`, lastName: 'ALAMI', posteId: poste.id }),
  })).employee;

  // Huit élèves dans la classe A : l'effectif que la feuille doit figer.
  const eleves = [];
  for (let i = 1; i <= 8; i += 1) {
    const el = (await call('/students', {
      method: 'POST',
      body: JSON.stringify({
        firstName: `${MARK}-E${i}`, lastName: 'ELEVE', gender: i % 2 ? 'M' : 'F',
        levelId: niveau.id, academicYearId: year.id,
      }),
    })).student;
    const detail = (await call(`/students/${el.id}/detail`)).student;
    const insc = (detail?.enrollments ?? [])[0];
    if (insc) {
      await call(`/enrollments/${insc.id}/affect`, {
        method: 'PUT', body: JSON.stringify({ classId: classeA.id }),
      });
    }
    eleves.push({ ...el, enrollmentId: insc?.id ?? null });
  }
  check('huit élèves inscrits en classe A', eleves.filter((e) => e.enrollmentId).length, 8);

  // Maquette + affectation : l'emploi du temps s'appuie dessus.
  const vueMaq = await call(`/maquette?academicYearId=${year.id}&levelId=${niveau.id}`);
  await call('/maquette', {
    method: 'PUT',
    body: JSON.stringify({
      academicYearId: year.id, levelId: niveau.id,
      lignes: (vueMaq.lignes ?? []).map((l) => ({
        uniteId: l.unite.id,
        heures: l.unite.id === unite.id ? 4 : 0,
        seances: l.unite.id === unite.id ? [{ minutes: 60 }, { minutes: 60 }] : [],
      })),
    }),
  });
  for (const cl of [classeA, classeB]) {
    await call('/affectation-prof', {
      method: 'POST',
      body: JSON.stringify({
        classId: cl.id, uniteId: unite.id, employeeId: prof.id, academicYearId: year.id,
      }),
    });
  }

  // Le canevas : lundi → vendredi, pour que le samedi refuse.
  await call('/edt/canevas', {
    method: 'PUT',
    body: JSON.stringify({
      teachingDays: [1, 2, 3, 4, 5], dayStartTime: '08:00', dayEndTime: '18:00', slotMinutes: 30,
    }),
  });

  // Le premier vrai jour d'école, et un autre d'un jour de semaine différent.
  const jours = await joursDEcole(call, { academicYearId: year.id, cycle: 'Primaire' });
  check('le calendrier ouvre des jours d’école', jours.length > 5, true);

  const JOUR = jours[0];
  const WEEKDAY = jourDe(JOUR);
  // Un jour d'école d'un AUTRE jour de semaine : c'est lui qui doit refuser la
  // séance, sans que l'école fermée s'en mêle.
  const AUTRE = jours.find((j) => jourDe(j) !== WEEKDAY);
  // Un jour que le canevas ferme : le samedi, absent de teachingDays.
  const FERME = (() => {
    const d = new Date(`${JOUR}T00:00:00Z`);
    for (let i = 1; i <= 7; i += 1) {
      const j = new Date(d.getTime() + i * 86400000);
      if ((j.getUTCDay() === 0 ? 7 : j.getUTCDay()) === 6) return iso(j);
    }
    return null;
  })();
  check('trois dates de travail distinctes', Boolean(JOUR && AUTRE && FERME), true);

  const mkCours = async (classe, weekday, start, end) => (await call('/edt', {
    method: 'POST',
    body: JSON.stringify({
      classId: classe.id, uniteId: unite.id, academicYearId: year.id,
      employeeId: prof.id, weekday, startTime: start, endTime: end,
    }),
  })).cours;
  const coursA = await mkCours(classeA, WEEKDAY, '08:00', '09:00');
  const coursB = await mkCours(classeB, WEEKDAY, '10:00', '11:00');
  check('les deux séances sont posées', Boolean(coursA?.id && coursB?.id), true);

  // Un COLLÈGUE, sur la MÊME classe A. C'est le cas que le périmètre de classe
  // laissait passer : deux professeurs partagent une classe sans partager ses
  // heures, et l'appel appartient à celui qui assure l'heure.
  const collegue = (await call('/employees', {
    method: 'POST',
    body: JSON.stringify({ firstName: `${MARK}-Omar`, lastName: 'TAZI', posteId: poste.id }),
  })).employee;
  const coursCollegue = (await call('/edt', {
    method: 'POST',
    body: JSON.stringify({
      classId: classeA.id, uniteId: unite.id, academicYearId: year.id,
      employeeId: collegue.id, weekday: WEEKDAY, startTime: '16:00', endTime: '17:00',
    }),
  })).cours;
  check('la séance du collègue est posée dans la même classe', Boolean(coursCollegue?.id), true);


  /* ================================================== 1. faire l'appel ==== */

  const vue = await call(`/appel/feuille?coursId=${coursA.id}&date=${JOUR}`);
  check('la feuille propose les huit élèves', vue.eleves?.length, 8);
  check('aucune feuille n’existe encore', vue.feuille, null);
  check('et rien ne s’y oppose', vue.refus?.length, 0);

  const deuxAbsents = {
    coursId: coursA.id, date: JOUR,
    entries: [
      { studentId: eleves[0].id, kind: 'absent' },
      { studentId: eleves[1].id, kind: 'retard', minutes: 10 },
    ],
  };
  const saisie = await call('/appel/feuille', { method: 'PUT', body: JSON.stringify(deuxAbsents) });
  check('l’effectif est figé à 8', saisie.feuille?.expectedCount, 8);
  // L'ASSERTION qui protège le choix « on n'écrit que l'exception ».
  check('DEUX LIGNES ÉCRITES, PAS HUIT', saisie.feuille?.entries?.length, 2);
  check('un absent', saisie.etat?.absents, 1);
  check('un retard', saisie.etat?.retards, 1);
  check('sept présents déduits — un retard était là', saisie.etat?.presents, 7);

  /* ============================ 2. rejouer MET À JOUR, sans dédoubler ==== */

  const rejoue = await call('/appel/feuille', {
    method: 'PUT',
    body: JSON.stringify({
      coursId: coursA.id, date: JOUR,
      entries: [{ studentId: eleves[0].id, kind: 'absent' }],
    }),
  });
  check('la feuille est la MÊME', rejoue.feuille?.id, saisie.feuille?.id);
  check('retirer un signalement supprime sa ligne', rejoue.feuille?.entries?.length, 1);
  check('et le compteur suit', rejoue.etat?.absents, 1);
  check('les retards sont retombés à zéro', rejoue.etat?.retards, 0);

  /* ================================= 3. le mauvais jour est REFUSÉ ======= */

  const mauvaisJour = await brut('/appel/feuille', {
    method: 'PUT',
    body: JSON.stringify({ coursId: coursA.id, date: AUTRE, entries: [] }),
  });
  check('UNE SÉANCE NE S’ENREGISTRE PAS UN AUTRE JOUR DE SEMAINE', mauvaisJour.status, 400);
  check('et la raison est nommée', /jour/i.test(mauvaisJour.body?.message ?? ''), true);

  const samedi = await brut('/appel/feuille', {
    method: 'PUT',
    body: JSON.stringify({ coursId: coursA.id, date: FERME, entries: [] }),
  });
  check('ni un samedi, que le canevas ferme', samedi.status, 400);

  const dateFolle = await brut('/appel/feuille', {
    method: 'PUT',
    body: JSON.stringify({ coursId: coursA.id, date: '12/09/2026', entries: [] }),
  });
  check('une date au mauvais format est refusée AVANT tout', dateFolle.status, 400);

  /* ============================ 4. un élève d’une autre classe est refusé */

  const eleveEtranger = (await call('/students', {
    method: 'POST',
    body: JSON.stringify({
      firstName: `${MARK}-Etranger`, lastName: 'ELEVE', gender: 'M',
      levelId: niveau.id, academicYearId: year.id,
    }),
  })).student;
  const intrus = await brut('/appel/feuille', {
    method: 'PUT',
    body: JSON.stringify({
      coursId: coursA.id, date: JOUR,
      entries: [{ studentId: eleveEtranger.id, kind: 'absent' }],
    }),
  });
  check('un élève non inscrit dans la classe est refusé', intrus.status, 400);

  /* ============================================== 5. ce qui manque ======= */

  const manque = await call(
    `/appel/manquantes?from=${JOUR}&to=${JOUR}&academicYearId=${year.id}`
  );
  const misA = (manque.manquantes ?? []).some((m) => m.coursId === coursA.id);
  const misB = (manque.manquantes ?? []).some((m) => m.coursId === coursB.id);
  check('la séance dont l’appel est fait ne manque plus', misA, false);
  check('celle qui reste à faire manque bien', misB, true);

  /* ================================= 6. justifier DÉPLACE, ne retire pas = */

  const ligneId = rejoue.feuille.entries[0].id;
  const suiviAvant = await call(`/appel/eleve?studentId=${eleves[0].id}`);
  check('une absence au relevé', suiviAvant.resume?.absences, 1);
  check('non justifiée', suiviAvant.resume?.absencesNonJustifiees, 1);

  await call(`/appel/lignes/${ligneId}/justifier`, {
    method: 'PUT', body: JSON.stringify({ justified: true, note: 'Certificat médical' }),
  });
  const suiviApres = await call(`/appel/eleve?studentId=${eleves[0].id}`);
  check('LE TOTAL NE BOUGE PAS', suiviApres.resume?.absences, 1);
  check('elle a changé de colonne', suiviApres.resume?.absencesJustifiees, 1);
  check('et n’est plus non justifiée', suiviApres.resume?.absencesNonJustifiees, 0);

  /* ============ 7. une justification accordée survit à une re-saisie ===== */

  await call('/appel/feuille', {
    method: 'PUT',
    body: JSON.stringify({
      coursId: coursA.id, date: JOUR,
      entries: [
        { studentId: eleves[0].id, kind: 'absent' },
        { studentId: eleves[2].id, kind: 'absent' },
      ],
    }),
  });
  const apresResaisie = await call(`/appel/eleve?studentId=${eleves[0].id}`);
  check(
    'LE PROF CORRIGE L’APPEL, PAS LES DÉCISIONS DU RESPONSABLE',
    apresResaisie.resume?.absencesJustifiees, 1
  );

  /* ====================== 8. la demande, et le refus qui laisse sa trace = */

  const feuilleCourante = await call(`/appel/feuille?coursId=${coursA.id}&date=${JOUR}`);
  const ligneE3 = feuilleCourante.feuille.entries.find((e) => e.studentId === eleves[2].id);
  const demande = (await call(`/appel/lignes/${ligneE3.id}/demande`, {
    method: 'POST', body: JSON.stringify({ reason: 'Rendez-vous chez le dentiste' }),
  })).demande;
  check('la demande est en attente', demande?.state, 'pending');

  const enAttente = await call('/appel/demandes?state=pending');
  check('elle apparaît dans la file', (enAttente.demandes ?? []).some((d) => d.id === demande.id), true);

  await call(`/appel/demandes/${demande.id}`, {
    method: 'PUT', body: JSON.stringify({ state: 'refused', note: 'Sans justificatif écrit' }),
  });
  const suiviE3 = await call(`/appel/eleve?studentId=${eleves[2].id}`);
  check('UN REFUS NE JUSTIFIE PAS', suiviE3.resume?.absencesNonJustifiees, 1);
  const trace = (await call('/appel/demandes?state=refused')).demandes ?? [];
  check('mais il garde sa trace', trace.some((d) => d.id === demande.id), true);
  check('avec son auteur', Boolean(trace.find((d) => d.id === demande.id)?.decidedByLabel), true);

  const rejouerDecision = await brut(`/appel/demandes/${demande.id}`, {
    method: 'PUT', body: JSON.stringify({ state: 'accepted' }),
  });
  check('une demande déjà tranchée ne se re-tranche pas', rejouerDecision.status, 400);

  /* ======================= 9. l’effectif reste FIGÉ après un départ ====== */

  // Un départ en cours d'année est un ARCHIVAGE : la suppression est refusée
  // tant que l'élève a une inscription, et c'est bien ainsi — son historique
  // de scolarité et ses factures doivent survivre.
  const depart = await brut(`/students/${eleves[7].id}/archive`, {
    method: 'PUT', body: JSON.stringify({ reason: 'Déménagement — départ e2e' }),
  });
  check('l’élève part en cours d’année', depart.status, 200);

  const apresDepart = await call(`/appel/feuille?coursId=${coursA.id}&date=${JOUR}`);
  check('L’EFFECTIF NE SE RECALCULE PAS', apresDepart.feuille?.expectedCount, 8);
  // Et on ne l'appelle plus : sa colonne le suivrait jusqu'en juin, absent tous
  // les jours, et fausserait chaque taux d'assiduité de la classe.
  check('l’élève parti sort de la liste d’appel', apresDepart.eleves?.length, 7);

  /* ============ 10. le PÉRIMÈTRE : huit rôles détiennent write ========== */

  const compte = (await call('/users', {
    method: 'POST',
    body: JSON.stringify({
      email: 'zz-abs-prof@boti.test', password: 'absences123',
      role: 'teacher', employeeId: prof.id,
    }),
  })).user;
  await call(`/users/${compte.id}/memberships`, {
    method: 'POST', body: JSON.stringify({ schoolId: school, role: 'teacher' }),
  });

  // On lui retire la classe B : il ne doit plus pouvoir en faire l'appel.
  const vueClasseB = await call(
    `/affectation-prof/classe?classId=${classeB.id}&academicYearId=${year.id}`
  );
  // La vue rend  et l'employé complet, pas un  nu.
  const aRetirer = (vueClasseB.lignes ?? [])
    .filter((l) => l.assignmentId && l.employee?.id === prof.id)
    .map((l) => ({ id: l.assignmentId }));
  check('l’affectation à retirer est trouvée', aRetirer.length >= 1, true);
  for (const a of aRetirer) await call(`/affectation-prof/${a.id}`, { method: 'DELETE' });

  T = (await call('/auth/login', {
    method: 'POST', body: JSON.stringify({ email: 'zz-abs-prof@boti.test', password: 'absences123' }),
  })).token;
  T = (await call('/auth/select-school', { method: 'POST', body: JSON.stringify({ schoolId: school }) })).token;

  check(
    'le professeur ouvre la feuille de SA classe',
    await statut(`/appel/feuille?coursId=${coursA.id}&date=${JOUR}`), 200
  );
  check(
    'CELLE D’UNE CLASSE QUI N’EST PAS LA SIENNE EST REFUSÉE',
    await statut(`/appel/feuille?coursId=${coursB.id}&date=${JOUR}`), 403
  );
  const ecrireAilleurs = await brut('/appel/feuille', {
    method: 'PUT', body: JSON.stringify({ coursId: coursB.id, date: JOUR, entries: [] }),
  });
  check('et il ne peut pas y saisir l’appel', ecrireAilleurs.status, 403);

  const sesSeances = await call(`/appel/seances?date=${JOUR}&academicYearId=${year.id}`);
  const vues = (sesSeances.seances ?? []).map((s) => s.cours.id);
  check('il ne voit qu’une séance ce jour-là', vues.length, 1);
  check('et c’est la sienne', vues[0], coursA.id);
  // L'assertion qui compte : la classe est la sienne, l'heure ne l'est pas.
  check(
    'UNE CLASSE PARTAGÉE N’EST PAS UNE SÉANCE PARTAGÉE',
    vues.includes(coursCollegue.id), false
  );
  check(
    'la feuille du collègue lui est refusée',
    await statut(`/appel/feuille?coursId=${coursCollegue.id}&date=${JOUR}`), 403
  );
  const ecrireCollegue = await brut('/appel/feuille', {
    method: 'PUT', body: JSON.stringify({ coursId: coursCollegue.id, date: JOUR, entries: [] }),
  });
  check('et il ne peut pas réécrire son appel', ecrireCollegue.status, 403);

  // `justify` ne lui appartient pas : il saisit, il ne décide pas.
  const tenteDeJustifier = await brut(`/appel/lignes/${ligneE3.id}/justifier`, {
    method: 'PUT', body: JSON.stringify({ justified: true }),
  });
  check('IL NE PEUT PAS JUSTIFIER SES PROPRES ABSENCES', tenteDeJustifier.status, 403);

  /* ============ 11. supprimer le cours n’efface PAS la feuille ========== */

  T = jetonAdmin;
  const avantSuppression = await call(`/appel/eleve?studentId=${eleves[0].id}`);
  check('l’élève a bien son absence avant', avantSuppression.lignes?.length >= 1, true);

  await call(`/edt/${coursA.id}`, { method: 'DELETE' });
  const apresSuppression = await call(`/appel/eleve?studentId=${eleves[0].id}`);
  check(
    'SUPPRIMER LA SÉANCE N’EFFACE PAS L’HISTOIRE',
    apresSuppression.lignes?.length, avantSuppression.lignes?.length
  );
  check(
    'et la feuille dit encore de quelle classe il s’agissait',
    apresSuppression.lignes?.[0]?.rollCall?.classLabel?.includes(MARK), true
  );

  /* ============================================================ ménage == */

  await call(`/users/${compte.id}`, { method: 'DELETE' });
  for (const e of [...eleves, eleveEtranger]) {
    // Même détour qu'à la purge : l'enrôlement bloque la suppression.
    const detFin = await call(`/students/${e.id}/detail`);
    for (const en of detFin.student?.enrollments ?? []) {
      await call(`/enrollments/${en.id}`, { method: 'DELETE' });
    }
    await call(`/students/${e.id}`, { method: 'DELETE', body: JSON.stringify({ reason: 'ménage e2e' }) });
  }
  await call(`/edt/${coursB.id}`, { method: 'DELETE' });
  await call(`/edt/${coursCollegue.id}`, { method: 'DELETE' });
  await call(`/employees/${collegue.id}`, {
    method: 'DELETE', body: JSON.stringify({ reason: 'ménage e2e' }),
  });
  for (const c of [classeA, classeB]) await call(`/classes/${c.id}`, { method: 'DELETE' });
  await call(`/employees/${prof.id}`, { method: 'DELETE', body: JSON.stringify({ reason: 'ménage e2e' }) });
  await call(`/postes/${poste.id}`, { method: 'DELETE' });
  await call(`/teaching/unites/${unite.id}`, { method: 'DELETE' });
  await call(`/levels/${niveau.id}`, { method: 'DELETE' });

  const restes = ((await call('/classes')).classes ?? []).filter((c) => c.displayName?.includes(MARK));
  check('décor de test retiré', restes.length, 0);
  // ET LES ÉLÈVES ET LES NIVEAUX. Ne compter que les classes laissait ce
  // contrôle passer alors que la suppression des élèves échouait en silence —
  // faute d'avoir retiré l'enrôlement d'abord. Un ménage qui ne vérifie qu'une
  // partie de ce qu'il a créé n'est pas un ménage, c'est une impression.
  const elevesRestants = ((await call('/students')).students ?? []).filter((s) => s.firstName?.includes(MARK));
  check('… élèves du décor compris', elevesRestants.length, 0);
  const niveauxRestants = ((await call('/levels')).levels ?? []).filter((l) => l.labelFr?.includes(MARK));
  check('… et niveaux', niveauxRestants.length, 0);

  for (const l of [...ok, ...ko]) console.log(l);
  console.log(`\n${ok.length} passées, ${ko.length} échouées`);
  process.exit(ko.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
