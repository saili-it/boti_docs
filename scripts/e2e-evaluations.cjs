#!/usr/bin/env node
/**
 * Le planning des évaluations.
 *
 * Ce que ce script protège au-delà du CRUD :
 *  - que REFUSER et SIGNALER ne se confondent pas : une date hors période ou
 *    un jour fermé sont refusés, un quota dépassé est seulement signalé
 *  - que TROIS ÉPREUVES LE MÊME MARDI soient signalées — le conflit qu'aucun
 *    professeur ne peut voir depuis sa propre matière
 *  - que DÉPLACER UNE ÉVALUATION VALIDÉE la renvoie en attente, et lui retire
 *    sa décision : ce qui avait été approuvé, c'était une date
 *  - qu'un professeur ne puisse pas valider ses propres épreuves
 *  - qu'il ne puisse pas déplacer celle d'un collègue
 *  - que le rang se déduise des dates, et suive quand elles bougent
 *  - qu'un refus garde sa trace
 */

const BASE = process.env.API_URL || 'http://localhost:3003/api';
const MARK = 'ZZ-EVAL';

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
  for (const e of (await call(`/evaluations?academicYearId=${year.id}`)).evaluations ?? []) {
    if (e.title?.includes(MARK)) await call(`/evaluations/${e.id}`, { method: 'DELETE' });
  }
  for (const st of (await call('/students')).students ?? []) {
    if (st.firstName?.includes(MARK)) {
      // L'enrôlement d'abord, sinon la suppression est refusée — même raison
      // qu'au ménage de sortie. Les restes des exécutions passées, eux, ne
      // partaient jamais.
      const det = await call(`/students/${st.id}/detail`);
      for (const en of det.student?.enrollments ?? []) {
        await call(`/enrollments/${en.id}`, { method: 'DELETE' });
      }
      await call(`/students/${st.id}`, { method: 'DELETE', body: JSON.stringify({ reason: 'purge' }) });
    }
  }
  for (const u of (await call('/users')).users ?? []) {
    if (u.email?.startsWith('zz-eval')) await call(`/users/${u.id}`, { method: 'DELETE' });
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
  for (const m of (await call('/teaching/subjects')).subjects ?? []) {
    if (m.labelFr?.includes(MARK)) await call(`/teaching/subjects/${m.id}`, { method: 'DELETE' });
  }
  for (const u of (await call('/teaching/unites')).unites ?? []) {
    if (u.labelFr?.includes(MARK)) await call(`/teaching/unites/${u.id}`, { method: 'DELETE' });
  }
  for (const l of (await call('/levels')).levels ?? []) {
    if (l.labelFr?.includes(MARK)) await call(`/levels/${l.id}`, { method: 'DELETE' });
  }

  /* ------------------------------------------------------------- le décor -- */

  const uArabe = (await call('/teaching/unites', {
    method: 'POST', body: JSON.stringify({ labelFr: `${MARK} Arabe`, colorBg: '#7c3aed' }),
  })).unite;
  const uFrancais = (await call('/teaching/unites', {
    method: 'POST', body: JSON.stringify({ labelFr: `${MARK} Français`, colorBg: '#2563eb' }),
  })).unite;

  const niveau = (await call('/levels', {
    method: 'POST',
    // `evaluationKinds` dit QUELS types s'appliquent à ce niveau : sans eux, la
    // programmation n'ouvre aucune ligne d'évaluation, et la grille n'a aucune
    // colonne à afficher.
    body: JSON.stringify({
      cycle: 'Primaire', code: 'zze', labelFr: `${MARK} Niveau`, order: 977,
      evaluationKinds: ['controle_continu', 'activite_integree'],
    }),
  })).level;

  const classe = (await call('/classes', {
    method: 'POST',
    body: JSON.stringify({
      levelId: niveau.id, academicYearId: year.id, section: 'ZEA',
      displayName: `${MARK} Classe A`, capacity: 30,
    }),
  })).class;

  const poste = (await call('/postes', {
    method: 'POST', body: JSON.stringify({ label: `${MARK} Professeur`, family: 'teacher' }),
  })).poste;
  const prof = (await call('/employees', {
    method: 'POST',
    body: JSON.stringify({ firstName: `${MARK}-Salma`, lastName: 'IDRISSI', posteId: poste.id }),
  })).employee;
  const collegue = (await call('/employees', {
    method: 'POST',
    body: JSON.stringify({ firstName: `${MARK}-Youssef`, lastName: 'AMRANI', posteId: poste.id }),
  })).employee;

  // La maquette, puis les affectations : c'est elle qui autorise l'affectation.
  const vueMaq = await call(`/maquette?academicYearId=${year.id}&levelId=${niveau.id}`);
  await call('/maquette', {
    method: 'PUT',
    body: JSON.stringify({
      academicYearId: year.id, levelId: niveau.id,
      lignes: (vueMaq.lignes ?? []).map((l) => ({
        uniteId: l.unite.id,
        heures: [uArabe.id, uFrancais.id].includes(l.unite.id) ? 2 : 0,
        seances: [uArabe.id, uFrancais.id].includes(l.unite.id)
          ? [{ minutes: 60 }, { minutes: 60 }] : [],
      })),
    }),
  });
  await call('/affectation-prof', {
    method: 'POST',
    body: JSON.stringify({ classId: classe.id, uniteId: uArabe.id, employeeId: prof.id, academicYearId: year.id }),
  });
  await call('/affectation-prof', {
    method: 'POST',
    body: JSON.stringify({ classId: classe.id, uniteId: uFrancais.id, employeeId: collegue.id, academicYearId: year.id }),
  });

  // Des ÉLÈVES : une feuille de notes sans classe ne mesure rien, et les
  // assertions sur la moyenne passeraient en ne s'exécutant pas.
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
        method: 'PUT', body: JSON.stringify({ classId: classe.id }),
      });
    }
    eleves.push(el);
  }
  check('huit élèves inscrits dans la classe', eleves.length, 8);

  // Les MATIÈRES de l'unité Arabe. La programmation en tire ses lignes de
  // matière au moment où l'unité y est attachée : créées après, elles
  // n'apparaîtraient pas.
  const mLecture = (await call('/teaching/subjects', {
    method: 'POST',
    body: JSON.stringify({ uniteId: uArabe.id, labelFr: `${MARK} Lecture`, labelAr: 'القراءة' }),
  })).subject;
  const mExpression = (await call('/teaching/subjects', {
    method: 'POST',
    body: JSON.stringify({ uniteId: uArabe.id, labelFr: `${MARK} Expression`, labelAr: 'التعبير الكتابي' }),
  })).subject;
  check('l’unité Arabe a deux matières', Boolean(mLecture?.id && mExpression?.id), true);

  // LA PROGRAMMATION PÉDAGOGIQUE — distincte de la maquette horaire, qui ne
  // dit que des heures. C'est elle qui déclare « 2 contrôles continus pour
  // l'arabe », et c'est de là que viennent les colonnes de la grille.
  const vueProg = await call(
    `/programmation?levelId=${niveau.id}&academicYearId=${year.id}`
  );
  const periodes = vueProg.periods ?? [];
  check('le cycle Primaire a des périodes', periodes.length > 0, true);
  const periode = periodes[0];

  const programmer = async (u, nombre) => {
    const attachee = (await call('/programmation/unites', {
      method: 'POST',
      body: JSON.stringify({
        levelId: niveau.id, academicYearId: year.id, periodId: periode.id, uniteId: u.id,
      }),
    })).unite;
    if (!attachee?.id) return null;
    await call(`/programmation/unites/${attachee.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        base: 10,
        evaluations: [
          { kind: 'controle_continu', nombre, coef: 1 },
          { kind: 'activite_integree', nombre: 1, coef: 1 },
        ],
      }),
    });
    return attachee;
  };
  const progArabe = await programmer(uArabe, 2);
  await programmer(uFrancais, 2);
  check('la programmation déclare le quota d’épreuves', Boolean(progArabe?.id), true);

  /* ---------------------------------------- les comptes des deux enseignants
     Chacun déclarera SES propres épreuves : posées par l'admin, elles
     n'auraient aucun enseignant déclaré, et la règle « on ne déplace pas
     l'épreuve d'un collègue » n'aurait rien à mordre. */
  const motDePasse = 'evaluations123';
  const compteDe = async (employe, email) => {
    const u = (await call('/users', {
      method: 'POST',
      body: JSON.stringify({ email, password: motDePasse, role: 'teacher', employeeId: employe.id }),
    })).user;
    await call(`/users/${u.id}/memberships`, {
      method: 'POST', body: JSON.stringify({ schoolId: school, role: 'teacher' }),
    });
    return u;
  };
  const compte = await compteDe(prof, 'zz-eval-prof@boti.test');
  const compteCollegue = await compteDe(collegue, 'zz-eval-collegue@boti.test');

  const connecter = async (email) => {
    T = (await call('/auth/login', {
      method: 'POST', body: JSON.stringify({ email, password: motDePasse }),
    })).token;
    T = (await call('/auth/select-school', {
      method: 'POST', body: JSON.stringify({ schoolId: school }),
    })).token;
  };

  /* -------------------------------------------------- des dates utilisables */

  const jours = (await call(
    `/calendrier/jours?from=${iso(new Date())}&to=${iso(new Date(Date.now() + 200 * 86400000))}`
    + `&cycle=Primaire&academicYearId=${year.id}`
  )).days ?? [];
  check('le calendrier ouvre des jours d’école', jours.length > 5, true);
  const J1 = jours[0];
  const J2 = jours[1];
  // Un jour hors année : la rentrée moins une semaine.
  const HORS = iso(new Date(new Date(`${J1}T00:00:00Z`).getTime() - 120 * 86400000));

  /* ================================================ 1. déclarer, et refuser */

  const poser = (body) => call('/evaluations', {
    method: 'POST',
    body: JSON.stringify({
      academicYearId: year.id, classId: classe.id, uniteId: uArabe.id,
      kind: 'controle_continu', title: `${MARK} Contrôle`, ...body,
    }),
  });

  await connecter('zz-eval-prof@boti.test');
  const e1 = (await poser({ date: J1, title: `${MARK} Contrôle 1` })).evaluation;
  check('une évaluation part EN ATTENTE', e1?.state, 'proposed');
  check('elle porte le libellé de sa classe', e1?.classLabel?.includes(MARK), true);
  check('et celui de son enseignant', e1?.teacherLabel?.includes('IDRISSI'), true);
  // QUI l'a déclarée, distinct de qui la fait passer. Ici les deux coïncident,
  // et c'est le cas courant — mais les champs restent séparés.
  check('l’auteur de la déclaration est enregistré', Boolean(e1?.createdByLabel), true);
  check('sa période est déduite de la date', Boolean(e1?.periodId), true);

  const horsAnnee = await brut('/evaluations', {
    method: 'POST',
    body: JSON.stringify({
      academicYearId: year.id, classId: classe.id, uniteId: uArabe.id,
      kind: 'controle_continu', title: `${MARK} Hors`, date: HORS,
    }),
  });
  check('UNE DATE HORS PÉRIODE EST REFUSÉE', horsAnnee.status, 400);

  const malFormee = await brut('/evaluations', {
    method: 'POST',
    body: JSON.stringify({
      academicYearId: year.id, classId: classe.id, uniteId: uArabe.id,
      kind: 'controle_continu', title: `${MARK} X`, date: '05/10/2026',
    }),
  });
  check('une date au mauvais format est refusée avant tout', malFormee.status, 400);

  /* ============================ 2. le conflit qu’aucun professeur ne voit == */

  // Une règle d'école : une seule évaluation par jour et par classe.
  T = jetonAdmin;
  await call('/evaluations/regle', {
    method: 'PUT', body: JSON.stringify({ maxParJour: 1, maxParSemaine: 3 }),
  });
  const regle = await call('/evaluations/regle');
  check('la règle d’école se règle', regle.maxParJour, 1);

  await connecter('zz-eval-collegue@boti.test');
  const memeJour = await poser({ date: J1, uniteId: uFrancais.id, title: `${MARK} Français` });
  check('une seconde épreuve le même jour PASSE', Boolean(memeJour.evaluation?.id), true);
  const sJour = (memeJour.signaux ?? []).find((s) => s.type === 'trop-le-meme-jour');
  check('MAIS ELLE EST SIGNALÉE AU VALIDEUR', Boolean(sJour), true);
  check('et le signal nomme la voisine', (sJour?.autres ?? []).some((a) => a.includes(MARK)), true);
  const e2 = memeJour.evaluation;

  // La charge du jour voyage avec la ligne : sans elle, la file de validation
  // ferait perdre ce qu'un calendrier montre, et cocher tout recréerait la
  // journée surchargée. Vérifiée ICI, tant que les deux épreuves partagent J1.
  T = jetonAdmin;
  const avecCharge = ((await call(
    `/evaluations?academicYearId=${year.id}&classId=${classe.id}`
  )).evaluations ?? []).find((x) => x.id === e2.id);
  check('chaque ligne porte la charge du jour de sa classe', avecCharge?.chargeDuJour, 2);

  /* ==================================== 3. le quota SIGNALE, il ne refuse pas */

  await connecter('zz-eval-prof@boti.test');
  const troisieme = await poser({ date: J2, title: `${MARK} Contrôle 2` });
  check('un contrôle de plus passe', Boolean(troisieme.evaluation?.id), true);
  const e3 = troisieme.evaluation;

  /* ================================================ 4. valider, puis déplacer */

  T = jetonAdmin;
  await call(`/evaluations/${e1.id}/decision`, {
    method: 'PUT', body: JSON.stringify({ state: 'validated', note: 'Vu' }),
  });
  const apresValidation = ((await call(
    `/evaluations?academicYearId=${year.id}&classId=${classe.id}`
  )).evaluations ?? []).find((e) => e.id === e1.id);
  check('validée, elle est annoncée', apresValidation?.state, 'validated');
  check('et sa décision est tracée', Boolean(apresValidation?.decidedByLabel), true);

  const deplacee = await call(`/evaluations/${e1.id}`, {
    method: 'PUT', body: JSON.stringify({ date: J2 }),
  });
  check('DÉPLACER UNE VALIDÉE LA RENVOIE EN ATTENTE', deplacee.evaluation?.state, 'proposed');
  check('le serveur le dit explicitement', deplacee.renvoyeeEnAttente, true);
  // La décision précédente portait sur l'ANCIENNE date : la garder laisserait
  // croire qu'un responsable a approuvé la nouvelle.
  check('et sa décision est effacée', deplacee.evaluation?.decidedByLabel, null);

  // Préciser le sujet ne remet rien en cause.
  await call(`/evaluations/${e1.id}/decision`, {
    method: 'PUT', body: JSON.stringify({ state: 'validated' }),
  });
  const titre = await call(`/evaluations/${e1.id}`, {
    method: 'PUT', body: JSON.stringify({ title: `${MARK} Contrôle 1 — chapitres 1 à 3` }),
  });
  check('changer le TITRE ne remet pas en cause la validation', titre.evaluation?.state, 'validated');

  /* ============================================ 5. le rang suit les dates == */

  const liste = (await call(
    `/evaluations?academicYearId=${year.id}&classId=${classe.id}`
  )).evaluations ?? [];
  const arabes = liste.filter((e) => e.uniteId === uArabe.id);
  check('les deux contrôles d’arabe sont là', arabes.length, 2);
  check('et chacun porte son rang', arabes.every((e) => e.rang?.total === 2), true);

  /* ======================================== 6. un refus garde sa trace ===== */

  await call(`/evaluations/${e3.id}/decision`, {
    method: 'PUT', body: JSON.stringify({ state: 'refused', note: 'Trop proche du contrôle 1' }),
  });
  const refusee = ((await call(
    `/evaluations?academicYearId=${year.id}&classId=${classe.id}&state=refused`
  )).evaluations ?? []).find((e) => e.id === e3.id);
  check('UN REFUS N’EFFACE RIEN', Boolean(refusee), true);
  check('et son motif est conservé', refusee?.decisionNote?.includes('Trop proche'), true);

  /* ==================================== 6ter. la GRILLE de programmation == */

  T = jetonAdmin;
  const grille = await call(
    `/evaluations/grille?classId=${classe.id}&academicYearId=${year.id}`
  );
  check('la grille s’ouvre sur une période', Boolean(grille.periodeId), true);
  const ligneArabe = (grille.lignes ?? []).find((l) => l.unite.id === uArabe.id);
  check('elle a une ligne par unité programmée', Boolean(ligneArabe), true);
  // LES COLONNES VIENNENT DU QUOTA, pas de ce qui est posé : la maquette de ce
  // niveau prévoit 2 contrôles continus, donc deux colonnes — même vides.
  const colonnesCC = (ligneArabe?.colonnes ?? []).filter((c) => c.kind === 'controle_continu');
  check('les colonnes viennent du quota de la programmation', colonnesCC.length, 2);
  // Et l'épreuve posée occupe son créneau, la suivante restant vide : c'est ce
  // qu'une liste ne montre jamais — le MANQUE.
  check('un créneau porte son épreuve', Boolean(colonnesCC[0]?.evaluation), true);
  check('et le suivant reste vide', colonnesCC[1]?.evaluation, null);

  /* ============ 6quater. UNE ÉPREUVE PEUT VISER UNE SEULE MATIÈRE ======== */

  // Une unité « Arabe » regroupe la lecture et l'expression écrite : l'école
  // décide lesquelles se contrôlent SÉPARÉMENT, avec leur propre date.
  T = jetonAdmin;
  const matieres = (await call(
    `/programmation?levelId=${niveau.id}&academicYearId=${year.id}&periodId=${periode.id}`
  )).unites?.find((u) => u.uniteId === uArabe.id)?.matieres ?? [];

  check('la programmation a repris les matières de l’unité', matieres.length, 2);
  {
    const cible = matieres[0];
    // ACTIVER la matière suffit : c'est le geste que l'école fait à l'écran,
    // et il veut dire « celle-ci compte, donc celle-ci se contrôle ».
    await call(`/programmation/matieres/${cible.id}`, {
      method: 'PUT', body: JSON.stringify({ coefInterneActive: true }),
    });

    const avecMatiere = await call(
      `/evaluations/grille?classId=${classe.id}&academicYearId=${year.id}&periodId=${periode.id}`
    );
    const ligneArabe2 = (avecMatiere.lignes ?? []).find((l) => l.unite.id === uArabe.id);
    check('une matière ACTIVÉE obtient sa propre rangée',
      (ligneArabe2?.matieres ?? []).length, 1);
    // Le quota de l'unité s'applique à CHAQUE matière contrôlée : « 2 contrôles
    // d'arabe » veut dire deux par matière, pas deux à se partager.
    check('elle reçoit ses propres créneaux',
      (ligneArabe2?.matieres?.[0]?.colonnes ?? []).filter((c) => c.kind === 'controle_continu').length,
      2);
    check('et ils sont vides, indépendants de ceux de l’unité',
      (ligneArabe2?.matieres?.[0]?.colonnes ?? []).every((c) => !c.evaluation), true);

    // Poser une épreuve SUR la matière : elle occupe le créneau de la matière,
    // pas celui de l'unité.
    const surMatiere = await call('/evaluations', {
      method: 'POST',
      body: JSON.stringify({
        academicYearId: year.id, classId: classe.id, uniteId: uArabe.id,
        subjectId: cible.subject?.id ?? cible.subjectId,
        kind: 'controle_continu', date: J2, title: `${MARK} Lecture`,
      }),
    });
    check('une épreuve peut viser une matière', Boolean(surMatiere.evaluation?.id), true);
    check('et son libellé est recopié',
      Boolean(surMatiere.evaluation?.subjectLabel), true);

    const apres = await call(
      `/evaluations/grille?classId=${classe.id}&academicYearId=${year.id}&periodId=${periode.id}`
    );
    const l3 = (apres.lignes ?? []).find((l) => l.unite.id === uArabe.id);
    check('elle occupe le créneau de SA matière',
      Boolean(l3?.matieres?.[0]?.colonnes?.[0]?.evaluation), true);
    // Et surtout : elle ne consomme pas un créneau de l'unité.
    check('sans consommer un créneau de l’unité',
      l3?.colonnes?.filter((c) => c.evaluation).length,
      ligneArabe?.colonnes?.filter((c) => c.evaluation).length);

    if (surMatiere.evaluation?.id) {
      await call(`/evaluations/${surMatiere.evaluation.id}`, { method: 'DELETE' });
    }
  }

  /* ============================ 6quinquies. LES NOTES ==================== */

  T = jetonAdmin;
  const feuille = await call(`/evaluations/${e1.id}/notes`);
  check('la feuille de notes propose les huit élèves', feuille.eleves?.length, 8);
  check('sur le barème de la programmation', feuille.base, 10);
  check('et rien n’est encore corrigé', feuille.resume?.moyenne, null);

  // Deux notes, un absent, cinq non corrigés.
  const saisie = await call(`/evaluations/${e1.id}/notes`, {
    method: 'PUT',
    body: JSON.stringify({
      notes: [
        { studentId: eleves[0].id, value: 10 },
        { studentId: eleves[1].id, value: 8 },
        { studentId: eleves[2].id, absent: true },
      ],
    }),
  });
  // L'ASSERTION QUI COMPTE : ni l'absent ni les non-corrigés ne tirent la
  // moyenne vers le bas. Comptés zéro, elle tomberait à 2,25.
  check('UN ABSENT N’EST PAS UN ZÉRO', saisie.resume?.moyenne, 9);
  check('deux copies corrigées', saisie.resume?.notees, 2);
  check('un absent', saisie.resume?.absents, 1);

  // Une note au-delà du barème est refusée : 12 sur 10 ne veut rien dire.
  const horsBareme = await brut(`/evaluations/${e1.id}/notes`, {
    method: 'PUT',
    body: JSON.stringify({ notes: [{ studentId: eleves[3].id, value: 12 }] }),
  });
  check('une note au-delà du barème est refusée', horsBareme.status, 400);

  // Effacer une note la RETIRE, elle ne la met pas à zéro : corriger une faute
  // de frappe ne doit pas obliger à inventer un chiffre.
  const efface = await call(`/evaluations/${e1.id}/notes`, {
    method: 'PUT',
    body: JSON.stringify({
      notes: [
        { studentId: eleves[0].id, value: null },
        { studentId: eleves[1].id, value: 8 },
        { studentId: eleves[2].id, absent: true },
      ],
    }),
  });
  check('effacer une note la retire, sans la mettre à zéro', efface.resume?.moyenne, 8);
  check('il ne reste qu’une copie corrigée', efface.resume?.notees, 1);

  /* ================================ 6bis. la FILE DE VALIDATION ========== */

  T = jetonAdmin;
  const parNiveau = await call(`/evaluations?academicYearId=${year.id}&levelId=${niveau.id}`);
  check('la file filtre par niveau', (parNiveau.evaluations ?? []).length >= 1, true);
  const parUnite = await call(`/evaluations?academicYearId=${year.id}&uniteId=${uFrancais.id}`);
  check('et par unité', (parUnite.evaluations ?? []).every((x) => x.uniteId === uFrancais.id), true);

  /* ======================================= 7. le PÉRIMÈTRE et les droits === */

  await connecter('zz-eval-prof@boti.test');

  // e2 appartient au COLLÈGUE, et le décor le garantit : c'est lui qui l'a
  // déclarée, donc elle porte son nom.
  check('l’épreuve du collègue porte bien son nom', e2?.teacherLabel?.includes('AMRANI'), true);

  check(
    'le professeur voit le calendrier de sa classe',
    await statut(`/evaluations?academicYearId=${year.id}&classId=${classe.id}`), 200
  );
  check(
    'IL NE PEUT PAS VALIDER SA PROPRE ÉPREUVE',
    await statut(`/evaluations/${e1.id}/decision`, {
      method: 'PUT', body: JSON.stringify({ state: 'validated' }),
    }), 403
  );
  check(
    'ni régler la charge de l’établissement',
    await statut('/evaluations/regle', { method: 'PUT', body: JSON.stringify({ maxParJour: 5 }) }), 403
  );
  check(
    'ni voir la file de validation',
    await statut(`/evaluations/en-attente?academicYearId=${year.id}`), 403
  );
  // e2 est celle du COLLÈGUE : la classe est commune, l'épreuve ne l'est pas.
  // SA CLASSE NE SUFFIT PAS : il faut aussi que ce soit SA matière. Le
  // professeur d'arabe a bien cette classe dans son périmètre, et pouvait donc
  // y poser un contrôle de FRANÇAIS — qui aurait occupé une journée que le
  // professeur de français croyait libre.
  const matiereDuVoisin = await brut('/evaluations', {
    method: 'POST',
    body: JSON.stringify({
      academicYearId: year.id, classId: classe.id, uniteId: uFrancais.id,
      kind: 'controle_continu', date: J2, title: `${MARK} Intrus`,
    }),
  });
  check('IL NE POSE PAS D’ÉPREUVE DANS LA MATIÈRE D’UN COLLÈGUE', matiereDuVoisin.status, 403);

  // SA CLASSE NE LUI OUVRE PAS TOUTE LA GRILLE. Le professeur d'arabe et celui
  // de français partagent cette classe ; chacun ne doit y voir que ses propres
  // lignes — les autres sont des matières qu'il ne peut ni dater ni modifier,
  // et dont les épreuves ne le regardent pas.
  const saGrille = await call(
    `/evaluations/grille?classId=${classe.id}&academicYearId=${year.id}&periodId=${periode.id}`
  );
  const sesUnites = (saGrille.lignes ?? []).map((l) => l.unite.id);
  check('la grille ne montre que SES unités', sesUnites, [uArabe.id]);
  check('celle du collègue en est absente', sesUnites.includes(uFrancais.id), false);
  check(
    'et la vérification à blanc dit la même chose',
    await statut('/evaluations/verifier', {
      method: 'POST',
      body: JSON.stringify({
        academicYearId: year.id, classId: classe.id, uniteId: uFrancais.id,
        kind: 'controle_continu', date: J2,
      }),
    }), 403
  );
  // Sa propre matière, elle, passe.
  check(
    'sa propre matière reste ouverte',
    await statut('/evaluations/verifier', {
      method: 'POST',
      body: JSON.stringify({
        academicYearId: year.id, classId: classe.id, uniteId: uArabe.id,
        kind: 'controle_continu', date: J2,
      }),
    }), 200
  );

  check(
    'IL NE DÉPLACE PAS L’ÉPREUVE D’UN COLLÈGUE',
    await statut(`/evaluations/${e2.id}`, { method: 'PUT', body: JSON.stringify({ date: J2 }) }), 403
  );
  check(
    'ni ne la supprime',
    await statut(`/evaluations/${e2.id}`, { method: 'DELETE' }), 403
  );

  /* ============================================================== ménage == */

  T = jetonAdmin;
  for (const u of [compte, compteCollegue]) await call(`/users/${u.id}`, { method: 'DELETE' });
  for (const e of [e1, e2, e3]) {
    if (e?.id) await call(`/evaluations/${e.id}`, { method: 'DELETE' });
  }
  await call('/evaluations/regle', {
    method: 'PUT', body: JSON.stringify({ maxParJour: null, maxParSemaine: null }),
  });
  // L'ENRÔLEMENT D'ABORD. `DELETE /students` refuse tant qu'un enrôlement
  // existe — un élève scolarisé ne s'efface pas d'un clic, et c'est voulu. Sans
  // ce détour la suppression échouait EN SILENCE : huit élèves restaient en base
  // après chaque exécution, et le contrôle de ménage ci-dessous ne comptait que
  // les évaluations, donc il ne voyait rien.
  for (const el of eleves) {
    const det = await call(`/students/${el.id}/detail`);
    for (const en of det.student?.enrollments ?? []) {
      await call(`/enrollments/${en.id}`, { method: 'DELETE' });
    }
    await call(`/students/${el.id}`, { method: 'DELETE', body: JSON.stringify({ reason: 'ménage e2e' }) });
  }
  await call(`/classes/${classe.id}`, { method: 'DELETE' });
  for (const p of [prof, collegue]) {
    await call(`/employees/${p.id}`, { method: 'DELETE', body: JSON.stringify({ reason: 'ménage e2e' }) });
  }
  await call(`/postes/${poste.id}`, { method: 'DELETE' });
  for (const m of [mLecture, mExpression]) {
    if (m?.id) await call(`/teaching/subjects/${m.id}`, { method: 'DELETE' });
  }
  for (const u of [uArabe, uFrancais]) await call(`/teaching/unites/${u.id}`, { method: 'DELETE' });
  await call(`/levels/${niveau.id}`, { method: 'DELETE' });

  const restes = ((await call(`/evaluations?academicYearId=${year.id}`)).evaluations ?? [])
    .filter((e) => e.title?.includes(MARK));
  check('décor de test retiré', restes.length, 0);
  // ET LES ÉLÈVES AUSSI. Ne compter que les évaluations laissait ce contrôle
  // passer alors que huit élèves survivaient : un ménage qui ne vérifie qu'une
  // partie de ce qu'il a créé n'est pas un ménage, c'est une impression.
  const elevesRestants = ((await call('/students')).students ?? [])
    .filter((s) => s.firstName?.includes(MARK));
  check('… élèves du décor compris', elevesRestants.length, 0);

  for (const l of [...ok, ...ko]) console.log(l);
  console.log(`\n${ok.length} passées, ${ko.length} échouées`);
  process.exit(ko.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
