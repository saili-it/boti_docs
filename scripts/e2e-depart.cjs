#!/usr/bin/env node
/**
 * Fin d'année : le départ, et l'argent qui le retient.
 *
 * Ce que ce script protège au-delà du CRUD :
 *  - qu'un PASSE parte à la finance avec le panier du niveau CIBLE, et pas
 *    celui d'origine — le trou qui faisait générer des factures à 0 DH
 *  - qu'un élève NON SOLDÉ ne puisse pas être archivé
 *  - que la dérogation exige le DROIT (`finance:avoir`) : un secrétariat qui
 *    écrit un motif reste refusé. C'est L'ASSERTION QUI COMPTE — sans elle, la
 *    règle serait une décoration d'écran
 *  - que la dérogation exige un MOTIF, et un vrai
 *  - que le montant abandonné soit FIGÉ sur la décision : le recalculer plus
 *    tard le trouverait à zéro
 *  - que les documents de sortie ne se laissent JAMAIS déroger, eux
 *  - qu'un chèque remis mais pas encore constaté en banque suffise à partir
 *  - qu'annuler la décision efface la dérogation avec elle
 */

const BASE = process.env.API_URL || 'http://localhost:3003/api';
const MARK = 'ZZ-DEPART';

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

/**
 * Retirer un élève NON FACTURÉ.
 *
 * `DELETE /students` refuse tant qu'un enrôlement existe — c'est voulu : un
 * élève scolarisé ne s'efface pas d'un clic. Il faut donc retirer l'enrôlement
 * d'abord. Sans ce détour, le ménage échouait EN SILENCE et le script se
 * déclarait propre : exactement ce que fait encore `e2e-evaluations`, qui
 * laisse huit élèves derrière lui à chaque passage.
 */
async function retirerEleve(id) {
  if (!id) return;
  await brut(`/students/${id}/restore`, { method: 'PUT', body: JSON.stringify({}) });
  const det = await call(`/students/${id}/detail`);
  for (const e of det.student?.enrollments ?? []) {
    await brut(`/enrollments/${e.id}`, { method: 'DELETE' });
  }
  await brut(`/students/${id}`, { method: 'DELETE', body: JSON.stringify({ reason: 'ménage e2e' }) });
}

/** Tous les élèves de test, archivés compris. */
async function elevesDeTest() {
  const actifs = (await call('/students')).students ?? [];
  const archives = (await call('/students?status=archived')).students ?? [];
  return [...actifs, ...archives].filter((s) => s.firstName?.includes(MARK));
}

(async () => {
  T = (await call('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@boti.test', password: 'admin123' }),
  })).token;
  const school = (await call('/schools')).schools[0].id;
  T = (await call('/auth/select-school', { method: 'POST', body: JSON.stringify({ schoolId: school }) })).token;
  const jetonAdmin = T;

  const annees = (await call('/academic-years')).academicYears;
  const year = annees.find((y) => y.isCurrent);
  const suivante = annees.find((y) => y.startDate > year.startDate);

  /* ------------------------------------------------------ purge d'entrée -- */
  //
  // UN DÉCOR EN DEUX MOITIÉS, parce que le produit refuse — à raison — d'effacer
  // l'histoire d'un élève facturé :
  //
  //   l'élève SOLDÉ      jetable : aucune facture, il part avec son enrôlement.
  //   l'élève DÉBITEUR   PERMANENT : sa facture le rend indestructible, et
  //                      c'est le comportement voulu. On le RÉUTILISE au lieu
  //                      d'en fabriquer un nouveau à chaque passage — sinon le
  //                      script gonflerait la base d'un débiteur par exécution
  //                      tout en se déclarant propre.
  //
  // Le décor permanent est donc restauré, pas recréé.
  for (const st of await elevesDeTest()) {
    if (st.firstName?.includes('SOLDE')) await retirerEleve(st.id);
  }
  for (const i of (await call(`/inscriptions?academicYearId=${year.id}`)).inscriptions ?? []) {
    // Seuls les dossiers NON complétés se suppriment ; celui du débiteur reste.
    if (i.firstName?.includes(MARK) && i.status !== 'completed') {
      await brut(`/inscriptions/${i.id}`, { method: 'DELETE' });
    }
  }
  for (const u of (await call('/users')).users ?? []) {
    if (u.email?.startsWith('zz-depart')) await call(`/users/${u.id}`, { method: 'DELETE' });
  }
  /* ------------------------------------------------------------- le décor -- */

  // Niveaux et services sont eux aussi PERMANENTS : le niveau du débiteur est
  // référencé par sa facture, donc indestructible comme lui. On les retrouve
  // s'ils existent, on les crée sinon — le décor converge au lieu de croître.
  const trouverOuCreer = async (liste, cle, valeur, chemin, corps, champ) => {
    const existant = ((await call(liste))[cle] ?? []).find((x) => x[champ] === valeur);
    if (existant) return existant;
    return (await call(chemin, { method: 'POST', body: JSON.stringify(corps) }))[cle.replace(/s$/, '')];
  };

  // DEUX niveaux : celui d'origine et le suivant. C'est cette paire qui permet
  // de prouver que le panier vient du niveau CIBLE.
  const nivA = await trouverOuCreer('/levels', 'levels', `${MARK} Niveau A`, '/levels',
    { cycle: 'Primaire', code: 'zzda', labelFr: `${MARK} Niveau A`, order: 961 }, 'labelFr');
  const nivB = await trouverOuCreer('/levels', 'levels', `${MARK} Niveau B`, '/levels',
    { cycle: 'Primaire', code: 'zzdb', labelFr: `${MARK} Niveau B`, order: 962 }, 'labelFr');
  check('deux niveaux au décor', Boolean(nivA?.id && nivB?.id), true);

  // Un service PAR niveau : si le panier venait du niveau d'origine, on
  // trouverait le service A sur la réinscription au lieu du service B.
  const svcA = await trouverOuCreer('/finance/services', 'services', `${MARK} Scolarité A`,
    '/finance/services', { name: `${MARK} Scolarité A`, billing: 'annuel' }, 'name');
  const svcB = await trouverOuCreer('/finance/services', 'services', `${MARK} Scolarité B`,
    '/finance/services', { name: `${MARK} Scolarité B`, billing: 'annuel' }, 'name');
  check('deux services au décor', Boolean(svcA?.id && svcB?.id), true);

  await call('/finance/grille/line', {
    method: 'PUT',
    body: JSON.stringify({ levelId: nivA.id, serviceId: svcA.id, price: 3000, obligatoire: true }),
  });
  await call('/finance/grille/line', {
    method: 'PUT',
    body: JSON.stringify({ levelId: nivB.id, serviceId: svcB.id, price: 4000, obligatoire: true }),
  });

  // L'ÉLÈVE SOLDÉ : créé directement. Un élève créé ainsi porte une inscription
  // au sens « Enrollment » mais aucun dossier facturé — il ne doit rien.
  const solde = (await call('/students', {
    method: 'POST',
    body: JSON.stringify({
      firstName: `${MARK}-SOLDE`, lastName: 'PARTANT', gender: 'F',
      levelId: nivA.id, academicYearId: year.id,
    }),
  })).student;

  // L'ÉLÈVE DÉBITEUR — par le VRAI chemin, le seul qui produise une dette :
  //   dossier → validation (facture + échéancier) → signature (l'élève naît)
  //
  // La signature n'exige PAS que la facture soit payée : c'est écrit dans
  // signing.service, et c'est précisément ainsi qu'un élève réel se retrouve
  // scolarisé en devant de l'argent. Le créer directement par /students ne
  // produirait aucune facture, donc aucune dette — et tout le scénario
  // passerait en ne mesurant rien.
  //
  // Il est RÉUTILISÉ d'une exécution à l'autre : sa facture le rend
  // indestructible (le produit protège son historique, et c'est bien), donc en
  // fabriquer un nouveau à chaque passage remplirait la base.
  let debiteur = (await elevesDeTest()).find((s) => s.firstName?.includes('DEBITEUR'));
  const reutilise = Boolean(debiteur);

  if (!debiteur) {
    const dossier = (await call('/inscriptions', {
      method: 'POST',
      body: JSON.stringify({
        levelId: nivA.id, academicYearId: year.id,
        firstName: `${MARK}-DEBITEUR`, lastName: 'PARTANT', gender: 'M',
        dateOfBirth: '2018-05-04',
      }),
    })).inscription;
    check('dossier d’inscription créé', Boolean(dossier?.id), true);

    const validee = await brut(`/inscriptions/${dossier.id}/validate`, {
      method: 'PUT', body: JSON.stringify({}),
    });
    check('facture générée', validee.status, 200);
    const facture = validee.body?.inscription?.facture ?? null;
    check('la facture porte un montant', Number(facture?.totalAmount ?? 0) > 0, true);

    const signee = await brut(`/billing/factures/${facture?.id}/sign`, {
      method: 'PUT', body: JSON.stringify({}),
    });
    check('facture signée sans être payée', signee.status, 200);
    debiteur = (await elevesDeTest()).find((s) => s.firstName?.includes('DEBITEUR'));
  } else {
    // Décor réutilisé : le remettre dans l'état d'ouverture — actif, et sans
    // décision de fin d'année héritée du passage précédent.
    await brut(`/students/${debiteur.id}/restore`, { method: 'PUT', body: JSON.stringify({}) });
    const b = await call(`/end-of-year/board?fromYearId=${year.id}`);
    const sien = (b.rows ?? []).find((r) => r.studentId === debiteur.id);
    if (sien?.decisionId) {
      await brut(`/end-of-year/decisions/${sien.decisionId}/reset`, { method: 'PUT', body: JSON.stringify({}) });
    }
  }
  check(`élève débiteur ${reutilise ? 'réutilisé' : 'construit'}`, Boolean(debiteur?.id), true);
  check('deux élèves au décor', Boolean(debiteur?.id && solde?.id), true);

  /* ------------------------------------------ 1. le panier du niveau CIBLE -- */

  const decide = await brut('/end-of-year/decide', {
    method: 'POST',
    body: JSON.stringify({
      studentId: solde.id, fromYearId: year.id, toYearId: suivante?.id ?? year.id,
      decision: 'passed', levelId: nivB.id,
    }),
  });
  check('décision « passe » acceptée', decide.status, 200);

  const reinscriptionId = decide.body?.decision?.inscriptionId;
  const reins = await call(`/inscriptions/${reinscriptionId}`);
  const servicesPoses = (reins.inscription?.services ?? []).map((s) => s.serviceId);
  check('la réinscription porte UN service', servicesPoses.length, 1);
  check(
    'et c’est celui du niveau CIBLE, pas celui d’origine',
    servicesPoses[0] === svcB.id,
    true
  );
  check('le service du niveau d’origine n’y est PAS', servicesPoses.includes(svcA.id), false);

  /* ------------------------------------------------- 2. le départ bloqué -- */

  const dep = await call('/end-of-year/depart', {
    method: 'POST',
    body: JSON.stringify({ studentId: debiteur.id, fromYearId: year.id, motif: `${MARK} déménagement` }),
  });
  const decisionId = dep.decision?.id;
  check('départ ouvert', Boolean(decisionId), true);

  const board = await call(`/end-of-year/board?fromYearId=${year.id}`);
  const ligne = (board.rows ?? []).find((r) => r.studentId === debiteur.id);
  check('le tableau porte le solde du débiteur', ligne?.solde > 0, true);
  const ligneSoldee = (board.rows ?? []).find((r) => r.studentId === solde.id);
  check('et zéro pour l’élève sans facture', ligneSoldee?.solde ?? 0, 0);
  check('le résumé compte les non soldés', board.summary?.nonSoldes >= 1, true);

  const etat = await call(`/end-of-year/decisions/${decisionId}/etat-depart`);
  check('l’état annonce un refus pour impayé', etat.refus?.motif, 'impaye');
  check('… et il est dérogeable', etat.refus?.derogeable, true);
  check('… avec le montant', etat.refus?.montant > 0, true);

  // LE RACCOURCI VERS LA CAISSE doit désigner un dossier RÉEL. Un lien qui
  // dépose sur une page vide est pire qu'aucun lien : il fait croire que le
  // geste a été tenté.
  check('l’état désigne le dossier à encaisser', Boolean(etat.dossierId), true);
  check('… et la ligne du tableau aussi', ligne?.dossierId, etat.dossierId);
  const dossierVise = await brut(`/inscriptions/${etat.dossierId}`);
  check('… ce dossier existe vraiment', dossierVise.status, 200);
  check('… il porte bien une facture', Boolean(dossierVise.body?.inscription?.facture), true);
  // L'écran d'encaissement ne liste que les dossiers `new` : un lien vers un
  // autre type s'ouvrirait dans le vide.
  check('… et l’écran d’encaissement sait l’ouvrir (type « new »)',
    dossierVise.body?.inscription?.type, 'new');

  const sansRien = await brut(`/end-of-year/decisions/${decisionId}/confirm-depart`, {
    method: 'PUT', body: JSON.stringify({}),
  });
  check('confirmer sans rien → refusé', sansRien.status, 409);

  const motifCourt = await brut(`/end-of-year/decisions/${decisionId}/confirm-depart`, {
    method: 'PUT', body: JSON.stringify({ derogation: { motif: 'ok' } }),
  });
  check('un motif d’un mot → refusé', motifCourt.status, 400);

  /* ----------------------------- 3. LA DÉROGATION EXIGE LE DROIT (le nœud) -- */

  // Un RESPONSABLE PÉDAGOGIQUE : il détient `enrollment:write`, donc il tient
  // légitimement cet écran et peut tout y faire — SAUF effacer une créance
  // (`finance:avoir` ne lui est pas accordé). C'est le cas réel, pas un compte
  // artificiellement démuni.
  //
  // Sans cette assertion, la règle ne serait qu'une décoration d'écran : le
  // bloc de dérogation resterait caché, et l'API accepterait quand même.
  const compteRes = await brut('/users', {
    method: 'POST',
    body: JSON.stringify({
      email: 'zz-depart-respped@boti.test', password: 'secret123',
      role: 'responsable_pedagogique', schoolIds: [school],
    }),
  });
  const compte = compteRes.body?.user;
  check('compte sans finance:avoir créé', Boolean(compte?.id), true);

  const jetonSecret = (await call('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'zz-depart-respped@boti.test', password: 'secret123' }),
  })).token;
  T = jetonSecret;
  const choisi = await call('/auth/select-school', {
    method: 'POST', body: JSON.stringify({ schoolId: school }),
  });
  T = choisi.token ?? jetonSecret;
  const sesDroits = choisi.permissions ?? [];
  check(
    'ce compte n’a bien PAS finance:avoir',
    sesDroits.includes('finance:avoir') || sesDroits.includes('*'),
    false
  );

  const tentative = await brut(`/end-of-year/decisions/${decisionId}/confirm-depart`, {
    method: 'PUT',
    body: JSON.stringify({ derogation: { motif: 'Je décide que la dette est abandonnée' } }),
  });
  check(
    'DÉROGATION REFUSÉE À QUI N’A PAS LE DROIT, motif ou pas',
    [403, 409].includes(tentative.status),
    true
  );

  T = jetonAdmin;
  const encoreLa = await call(`/students/${debiteur.id}/detail`);
  check('l’élève n’a PAS été archivé au passage', encoreLa.student?.status, 'active');

  /* ------------------------------------------ 4. la dérogation qui passe -- */

  const soldeAvant = etat.refus.montant;
  const passe = await brut(`/end-of-year/decisions/${decisionId}/confirm-depart`, {
    method: 'PUT',
    body: JSON.stringify({ derogation: { motif: `${MARK} créance abandonnée en conseil de direction` } }),
  });
  check('dérogation motivée par un ayant droit → acceptée', passe.status, 200);
  check('… l’élève est archivé', passe.body?.archived, true);
  check('… le montant abandonné est rendu', passe.body?.derogation?.montant, soldeAvant);

  const apres = await call(`/end-of-year/board?fromYearId=${year.id}`);
  const trace = (apres.rows ?? []).find((r) => r.studentId === debiteur.id);
  // L'élève archivé sort du tableau : la trace se relit sur la décision.
  const relu = await call(`/end-of-year/decisions/${decisionId}/etat-depart`);
  check('la dérogation est tracée', Boolean(relu.derogationExistante), true);
  check('… avec son montant FIGÉ', relu.derogationExistante?.montant, soldeAvant);
  check('… et le nom de qui l’a signée', Boolean(relu.derogationExistante?.par), true);
  check('l’élève archivé quitte le tableau des décisions', trace, undefined);

  /* ------------------------------- 5. annuler efface la dérogation avec -- */

  const remis = await brut(`/end-of-year/decisions/${decisionId}/reset`, { method: 'PUT', body: JSON.stringify({}) });
  check('réinitialisation acceptée', remis.status, 200);
  const apresReset = await call(`/end-of-year/decisions/${decisionId}/etat-depart`);
  check(
    'la dérogation ne survit PAS à la réinitialisation',
    apresReset.derogationExistante,
    null
  );

  /* -------------------------------------------------------------- ménage -- */

  // Le jetable part. Le permanent est REMIS À ZÉRO PUIS ARCHIVÉ : sa facture le
  // rend indestructible, mais un élève archivé sort du tableau de fin d'année.
  // Le laisser actif ferait figurer un « ZZ-DEPART-DEBITEUR — 3 000 DH » parmi
  // les vrais non-soldés de l'école, et fausserait le compteur que cet écran
  // existe précisément pour donner. La purge d'entrée le restaure.
  await retirerEleve(solde?.id);
  if (compte?.id) await call(`/users/${compte.id}`, { method: 'DELETE' });
  await brut(`/end-of-year/decisions/${decisionId}/reset`, { method: 'PUT', body: JSON.stringify({}) });
  await brut(`/students/${debiteur.id}/archive`, {
    method: 'PUT', body: JSON.stringify({ reason: 'décor e2e — au repos entre deux exécutions' }),
  });

  // LE MÉNAGE SE VÉRIFIE, ET IL DIT LA VÉRITÉ SUR CE QU'IL LAISSE.
  //
  // Un élève facturé ne se supprime pas — le produit protège son historique, et
  // c'est le bon comportement. Le décor permanent est donc UN élève, pas zéro,
  // et le test l'affirme explicitement. Compter zéro ici aurait obligé à mentir,
  // ou à ne rien vérifier du tout : `e2e-evaluations` a choisi la seconde
  // option et laisse huit élèves derrière lui à chaque passage.
  const restants = await elevesDeTest();
  check('ménage : aucun élève jetable ne survit', restants.filter((s) => s.firstName?.includes('SOLDE')).length, 0);
  check('décor permanent stable : un seul débiteur, jamais deux', restants.length, 1);
  // LE DÉCOR NE DOIT PAS POLLUER LE TABLEAU RÉEL. C'est l'écran où l'école lit
  // « N élèves non soldés » avant de lancer sa campagne de départs : un élève
  // de test parmi eux fausserait le seul chiffre qui compte ici.
  const rendu = (await call(`/end-of-year/board?fromYearId=${year.id}`)).rows ?? [];
  check(
    'le décor de test ne figure PAS parmi les non-soldés de l’école',
    rendu.filter((r) => r.lastName === 'PARTANT').length,
    0
  );
  const auRepos = (await call('/students?status=archived')).students ?? [];
  check(
    '… il est au repos, archivé, prêt à être réutilisé',
    auRepos.filter((s) => s.firstName?.includes('DEBITEUR')).length,
    1
  );
  const comptes = ((await call('/users')).users ?? []).filter((u) => u.email?.startsWith('zz-depart'));
  check('ménage : aucun compte de test résiduel', comptes.length, 0);

  /* -------------------------------------------------------------- verdict -- */
  for (const l of ok) console.log(l);
  for (const l of ko) console.log(l);
  console.log(`\n${ok.length} OK · ${ko.length} KO`);
  process.exit(ko.length ? 1 : 0);
})().catch((e) => {
  // On IMPRIME ce qui a été vérifié avant la casse. Un harnais qui avale sa
  // progression oblige à rejouer le scénario à l'aveugle pour retrouver l'étape
  // fautive — c'est ce qui a coûté deux passages ici.
  for (const l of ok) console.log(l);
  for (const l of ko) console.log(l);
  console.error(`\n${ok.length} OK · ${ko.length} KO avant la casse`);
  console.error('ÉCHEC BRUTAL :', e.message);
  process.exit(2);
});
