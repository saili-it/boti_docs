#!/usr/bin/env node
/**
 * Le périmètre d'un enseignant.
 *
 * L'assertion qui compte n'est pas « il voit sa classe » — c'est celle qui la
 * suit : UN ENSEIGNANT SANS AUCUNE AFFECTATION NE VOIT RIEN. La version naïve
 * du périmètre — « restreindre s'il a des affectations » — passe le premier
 * test et échoue le second en donnant l'école entière, sans message, sans
 * écran vide, sans rien qui se remarque.
 *
 * Ce script vérifie donc, pour un vrai compte enseignant connecté :
 *  - qu'il voit sa classe et RIEN d'autre, en liste comme en adresse directe
 *  - qu'il est refusé sur la classe du collègue — par les classes, par les
 *    élèves ET par l'emploi du temps, qui sont trois portes vers la même donnée
 *  - qu'il ne voit que les élèves de ses classes
 *  - qu'une fois l'affectation retirée, il ne voit PLUS RIEN
 *  - qu'un compte non rattaché à un employé ne voit rien non plus
 *  - que l'administrateur, lui, continue de tout voir (pas de régression)
 */

const BASE = process.env.API_URL || 'http://localhost:3003/api';
const MARK = 'ZZ-PERIM';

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

(async () => {
  /* ============================================ le décor, en admin ======= */

  const admin = (await call('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@boti.test', password: 'admin123' }),
  })).token;
  T = admin;
  const school = (await call('/schools')).schools[0].id;
  T = (await call('/auth/select-school', {
    method: 'POST', body: JSON.stringify({ schoolId: school }),
  })).token;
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
    if (u.email?.startsWith('zz-perim')) await call(`/users/${u.id}`, { method: 'DELETE' });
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

  /* ----------------------------------------------------------- le décor -- */

  const unite = (await call('/teaching/unites', {
    method: 'POST', body: JSON.stringify({ labelFr: `${MARK} Arabe` }),
  })).unite;

  const niveau = (await call('/levels', {
    method: 'POST',
    body: JSON.stringify({ cycle: 'Primaire', code: 'zzp', labelFr: `${MARK} Niveau`, order: 979 }),
  })).level;

  const mkClasse = async (sec, nom) => (await call('/classes', {
    method: 'POST',
    body: JSON.stringify({
      levelId: niveau.id, academicYearId: year.id, section: sec,
      displayName: `${MARK} ${nom}`, capacity: 20,
    }),
  })).class;
  const classeA = await mkClasse('ZPA', 'Classe A');
  const classeB = await mkClasse('ZPB', 'Classe B');

  const poste = (await call('/postes', {
    method: 'POST', body: JSON.stringify({ label: `${MARK} Professeur`, family: 'teacher' }),
  })).poste;
  const prof = (await call('/employees', {
    method: 'POST',
    body: JSON.stringify({ firstName: `${MARK}-Karim`, lastName: 'BENNANI', posteId: poste.id }),
  })).employee;

  // Un élève dans chaque classe : c'est la donnée qui doit vraiment se cloisonner.
  const mkEleve = async (prenom, classe) => {
    const eleve = (await call('/students', {
      method: 'POST',
      body: JSON.stringify({
        firstName: `${MARK}-${prenom}`, lastName: 'ELEVE', gender: 'M',
        levelId: niveau.id, academicYearId: year.id,
      }),
    })).student;
    // Par le DÉTAIL de l'élève : `GET /enrollments` n'accepte pas de filtre
    // `studentId`, et le passer quand même le fait ignorer en silence — on
    // rattacherait alors l'inscription de quelqu'un d'autre.
    const detail = (await call(`/students/${eleve.id}/detail`)).student;
    const insc = (detail?.enrollments ?? [])[0];
    if (insc) {
      await call(`/enrollments/${insc.id}/affect`, {
        method: 'PUT', body: JSON.stringify({ classId: classe.id }),
      });
    }
    return { ...eleve, enrollmentId: insc?.id ?? null };
  };
  const eleveA = await mkEleve('Amine', classeA);
  const eleveB = await mkEleve('Badr', classeB);

  check('le décor tient', Boolean(classeA?.id && classeB?.id && eleveA?.id && eleveB?.id), true);
  // Sans ce contrôle, un décor muet ferait passer les refus pour des succès :
  // un élève rattaché à aucune classe est refusé à tout le monde.
  check('chaque élève est bien inscrit dans sa classe',
    Boolean(eleveA.enrollmentId && eleveB.enrollmentId), true);

  // Le compte de l'enseignant, rattaché à son employé.
  const motDePasse = 'perimetre123';
  const compte = (await call('/users', {
    method: 'POST',
    body: JSON.stringify({
      email: 'zz-perim-prof@boti.test', password: motDePasse,
      role: 'teacher', employeeId: prof.id,
    }),
  })).user;
  await call(`/users/${compte.id}/memberships`, {
    method: 'POST', body: JSON.stringify({ schoolId: school, role: 'teacher' }),
  });

  // Un second compte, SANS employé : le cas du compte mal configuré.
  const orphelin = (await call('/users', {
    method: 'POST',
    body: JSON.stringify({ email: 'zz-perim-orphelin@boti.test', password: motDePasse, role: 'teacher' }),
  })).user;
  await call(`/users/${orphelin.id}/memberships`, {
    method: 'POST', body: JSON.stringify({ schoolId: school, role: 'teacher' }),
  });

  // La maquette du niveau : l'affectation la contrôle, parce qu'affecter
  // quelqu'un à une unité que la classe ne suit pas produit un service qui ne
  // se placera jamais dans un emploi du temps.
  const vueMaq = await call(`/maquette?academicYearId=${year.id}&levelId=${niveau.id}`);
  await call('/maquette', {
    method: 'PUT',
    body: JSON.stringify({
      academicYearId: year.id,
      levelId: niveau.id,
      lignes: (vueMaq.lignes ?? []).map((l) => ({
        uniteId: l.unite.id,
        heures: l.unite.id === unite.id ? 2 : 0,
        seances: l.unite.id === unite.id ? [{ minutes: 60 }, { minutes: 60 }] : [],
      })),
    }),
  });

  // Son affectation : la classe A, et elle seule.
  const affectation = (await call('/affectation-prof', {
    method: 'POST',
    body: JSON.stringify({
      classId: classeA.id, uniteId: unite.id,
      employeeId: prof.id, academicYearId: year.id,
    }),
  })).assignment;
  check('l’enseignant est affecté à la classe A', Boolean(affectation?.id), true);

  /* ============================================ vu par l'enseignant ====== */

  const connecter = async (email) => {
    T = (await call('/auth/login', {
      method: 'POST', body: JSON.stringify({ email, password: motDePasse }),
    })).token;
    T = (await call('/auth/select-school', {
      method: 'POST', body: JSON.stringify({ schoolId: school }),
    })).token;
  };
  await connecter('zz-perim-prof@boti.test');

  /* ---------------------------------------------------- le prérequis, dit --
     Le rôle « Professeur » se configure PAR ÉTABLISSEMENT depuis l'écran des
     rôles. Qu'on lui retire « teaching:read » sur l'école où ce script tourne,
     et l'emploi du temps répond 403 — un échec qui ressemble alors à un défaut
     de périmètre alors qu'il n'en est pas un. Nommé ici, il se diagnostique en
     une ligne au lieu d'une heure. */
  const droitsProf = (await call('/auth/me')).permissions ?? [];
  for (const requis of ['class:read', 'student:read', 'teaching:read']) {
    check(
      `prérequis — le rôle Professeur détient ${requis} sur cette école`,
      droitsProf.includes(requis),
      true
    );
  }

  const sesClasses = (await call('/classes')).classes ?? [];
  const sesIds = sesClasses.map((c) => c.id);
  check('il voit UNE classe', sesIds.length, 1);
  check('et c’est la sienne', sesIds[0], classeA.id);
  check('la classe du collègue n’est pas dans sa liste', sesIds.includes(classeB.id), false);

  check('il ouvre sa classe', await statut(`/classes/${classeA.id}`), 200);
  check('L’ADRESSE DIRECTE NE CONTOURNE PAS LA LISTE', await statut(`/classes/${classeB.id}`), 403);
  check('ni par la liste des élèves d’une classe', await statut(`/classes/${classeB.id}/students`), 403);

  // L'APERÇU D'AFFECTATION alimente le sélecteur de classe de plusieurs écrans
  // — emploi du temps, évaluations. Il ignorait le périmètre, et proposait donc
  // à l'enseignant des classes où il n'enseigne pas.
  const apercu = await call(`/affectation-prof/apercu?academicYearId=${year.id}`);
  const idsApercu = (apercu.classes ?? []).map((c) => c.id);
  check('l’aperçu d’affectation ne montre que sa classe', idsApercu, [classeA.id]);
  check(
    'et la vue d’une classe qui n’est pas la sienne est refusée',
    await statut(`/affectation-prof/classe?classId=${classeB.id}&academicYearId=${year.id}`),
    403
  );

  const sesEleves = (await call('/students')).students ?? [];
  const sesEleveIds = sesEleves.map((s) => s.id);
  check('il voit l’élève de sa classe', sesEleveIds.includes(eleveA.id), true);
  check('pas celui de la classe du collègue', sesEleveIds.includes(eleveB.id), false);
  check('la fiche de l’élève du collègue est refusée', await statut(`/students/${eleveB.id}`), 403);
  check('son détail aussi', await statut(`/students/${eleveB.id}/detail`), 403);
  check('celle de son propre élève passe', await statut(`/students/${eleveA.id}`), 200);

  // L'emploi du temps est une TROISIÈME porte vers la même classe. Filtrer les
  // deux premières et l'oublier laisserait tout ouvert par celle-ci.
  check(
    'l’emploi du temps de sa classe s’ouvre',
    await statut(`/edt/classe?classId=${classeA.id}&academicYearId=${year.id}`),
    200
  );
  check(
    'CELUI DU COLLÈGUE EST REFUSÉ',
    await statut(`/edt/classe?classId=${classeB.id}&academicYearId=${year.id}`),
    403
  );

  /* ======================= le TABLEAU DE BORD suit les mêmes règles ====== */

  // C'est la page d'accueil de tout le monde, donc l'endroit où une donnée
  // fuit le plus discrètement : personne ne pense à vérifier les droits d'un
  // chiffre. Un bloc interdit vaut `null`, JAMAIS zéro — « 0 employé » serait
  // un mensonge d'autant plus tenace qu'il a l'air d'une donnée.
  const tb = await call('/dashboard');
  check('le tableau de bord s’ouvre pour un professeur', Boolean(tb.counts), true);
  check('LES EMPLOYÉS LUI SONT RETENUS', tb.counts?.employees, null);
  check('les inscriptions aussi', tb.counts?.inscriptionsPending, null);
  check('et les recettes', tb.revenue, null);
  check('et les dernières inscriptions', tb.recentInscriptions, null);
  check('son périmètre est annoncé comme restreint', tb.perimetre?.toutes, false);
  // Les effectifs sont ceux de SES classes : un élève par classe, une seule
  // classe affectée.
  check('il ne compte que les élèves de ses classes', tb.counts?.students, 1);
  check('et que ses classes', tb.counts?.classes, 1);

  T = jetonAdmin;
  const tbAdmin = await call('/dashboard');
  check('l’administrateur, lui, voit les employés', typeof tbAdmin.counts?.employees, 'number');
  check('et les recettes', Array.isArray(tbAdmin.revenue), true);
  check('et son périmètre est complet', tbAdmin.perimetre?.toutes, true);
  await connecter('zz-perim-prof@boti.test');

  /* ====================== l'assertion qui compte : le défaut est FERMÉ === */

  T = jetonAdmin;
  await call(`/affectation-prof/${affectation.id}`, { method: 'DELETE' });
  // Le périmètre se lit à chaque requête, pas au moment de la connexion : le
  // retrait doit mordre tout de suite, sans reconnexion.
  await connecter('zz-perim-prof@boti.test');

  const apresRetrait = (await call('/classes')).classes ?? [];
  check('SANS AFFECTATION, IL NE VOIT AUCUNE CLASSE', apresRetrait.length, 0);
  check('et pas non plus la sienne d’hier', await statut(`/classes/${classeA.id}`), 403);
  check('ni aucun élève', ((await call('/students')).students ?? []).length, 0);
  check(
    'ni aucun emploi du temps',
    await statut(`/edt/classe?classId=${classeA.id}&academicYearId=${year.id}`),
    403
  );

  /* ---------------------------- un compte sans employé ne voit rien non plus */

  await connecter('zz-perim-orphelin@boti.test');
  check('un compte non rattaché ne voit aucune classe', ((await call('/classes')).classes ?? []).length, 0);
  check('ni aucun élève', ((await call('/students')).students ?? []).length, 0);

  /* ------------------------------------- et l'administrateur voit toujours */

  T = jetonAdmin;
  const vueAdmin = (await call('/classes')).classes ?? [];
  check('l’administrateur voit les deux classes',
    [classeA.id, classeB.id].every((id) => vueAdmin.some((c) => c.id === id)), true);
  const elevesAdmin = ((await call('/students')).students ?? []).map((s) => s.id);
  check('les deux élèves lui sont visibles',
    [eleveA.id, eleveB.id].every((id) => elevesAdmin.includes(id)), true);

  /* ============================================================ ménage === */

  for (const id of [compte.id, orphelin.id]) await call(`/users/${id}`, { method: 'DELETE' });
  for (const e of [eleveA, eleveB]) {
    // Même détour qu'à la purge : l'enrôlement bloque la suppression.
    const detFin = await call(`/students/${e.id}/detail`);
    for (const en of detFin.student?.enrollments ?? []) {
      await call(`/enrollments/${en.id}`, { method: 'DELETE' });
    }
    await call(`/students/${e.id}`, { method: 'DELETE', body: JSON.stringify({ reason: 'ménage e2e' }) });
  }
  for (const c of [classeA, classeB]) await call(`/classes/${c.id}`, { method: 'DELETE' });
  await call(`/employees/${prof.id}`, { method: 'DELETE', body: JSON.stringify({ reason: 'ménage e2e' }) });
  await call(`/postes/${poste.id}`, { method: 'DELETE' });
  await call(`/teaching/unites/${unite.id}`, { method: 'DELETE' });
  await call(`/levels/${niveau.id}`, { method: 'DELETE' });

  const restes = ((await call('/classes')).classes ?? []).filter((c) => c.displayName?.includes(MARK));
  check('décor de test retiré', restes.length, 0);
  const comptes = ((await call('/users')).users ?? []).filter((u) => u.email?.startsWith('zz-perim'));
  check('comptes de test retirés', comptes.length, 0);
  // ET LES ÉLÈVES ET LES NIVEAUX. Ne compter que classes et comptes laissait ce
  // contrôle passer alors que la suppression des élèves échouait en silence —
  // faute d'avoir retiré l'enrôlement d'abord. Des centaines de fiches
  // fantômes se sont accumulées ainsi, jusqu'à gonfler l'écran de fin d'année.
  const eleves = ((await call('/students')).students ?? []).filter((s) => s.firstName?.includes(MARK));
  check('… élèves du décor compris', eleves.length, 0);
  const niveaux = ((await call('/levels')).levels ?? []).filter((l) => l.labelFr?.includes(MARK));
  check('… et niveaux', niveaux.length, 0);

  /* ============================================================ verdict == */

  for (const l of [...ok, ...ko]) console.log(l);
  console.log(`\n${ok.length} passées, ${ko.length} échouées`);
  process.exit(ko.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
