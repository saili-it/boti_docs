/**
 * Role-Based Access Control.
 *
 * Roles map to a set of permissions. Routes guard on PERMISSIONS, not roles,
 * so the role->permission mapping can evolve without touching route code.
 *
 * Permission convention: "<resource>:<action>" (e.g. "student:read").
 * "*" is a wildcard meaning "all permissions" (super admin).
 *
 * The role->permission MAPPING is stored in the database (Role / RolePermission
 * tables) so an admin can edit it from the UI. This module keeps an in-memory
 * cache of that mapping for fast per-request checks; call `loadPermissions()`
 * once at boot and `refreshPermissions()` whenever the mapping changes.
 *
 * The PERMISSION CATALOG below (what permissions exist) stays in code: it only
 * grows when developers add features.
 */
import { prisma } from '../db/index.js';

/**
 * Les rôles de l'établissement.
 *
 * Ce sont les fonctions RÉELLES d'une école, telles qu'elles nous ont été
 * données. Les sept premiers slugs sont ceux d'origine : ils sont conservés
 * intacts parce que `User.role` les stocke en clair et que du code s'y réfère
 * (`ROLES.ADMIN` au démarrage, `ROLES.PARENT` par défaut à la création d'un
 * compte). Seul leur LIBELLÉ change, pour dire le métier plutôt que le code.
 *
 * `parent` ne figure pas dans la liste de l'école, mais il reste : c'est le
 * rôle par défaut de tout compte créé, et le retirer casserait la création
 * d'utilisateurs. Il n'ouvre rien d'autre que sa propre fiche.
 */
export const ROLES = Object.freeze({
  ADMIN: 'admin',
  DIRECTION: 'direction',
  TEACHER: 'teacher',
  ENCADRANT: 'encadrant',
  ACCOUNTANT: 'accountant',
  TRANSPORT: 'transport',
  PARENT: 'parent',
  // Les fonctions ajoutées à la demande de l'établissement.
  RESPONSABLE_FINANCIER: 'responsable_financier',
  ASSISTANT_FINANCIER_PEDAGO: 'assistant_financier_pedago',
  RESPONSABLE_PEDAGOGIQUE: 'responsable_pedagogique',
  ASSISTANT: 'assistant',
  EDUCATRICE: 'educatrice',
  ASSISTANT_RH: 'assistant_rh',
  COMMUNICATION: 'communication',
  SURVEILLANT_GENERAL: 'surveillant_general',
  CENSEUR: 'censeur',
  AGENT_SORTIE: 'agent_sortie',
  RESPONSABLE_IT: 'responsable_it',
  RESPONSABLE_ETAGE: 'responsable_etage',
  ADMISSION: 'admission',
});

/**
 * Ce que chaque ACTION veut dire, en français.
 *
 * La grille des rôles affichait le code brut en en-tête de colonne :
 * « discountAdmin », « avoir », « validate ». Un directeur d'établissement ne
 * peut pas décider d'accorder « avoir » — il ne sait pas ce qu'il donne. Et
 * accorder une permission qu'on ne comprend pas est la façon la plus ordinaire
 * d'ouvrir un accès qu'on ne voulait pas ouvrir.
 *
 * `hint` dit le GESTE que la case autorise, pas l'écran qu'elle ouvre : c'est
 * la question que se pose celui qui coche.
 */
export const PERMISSION_ACTIONS = Object.freeze({
  read: { label: 'Consulter', hint: 'Voir les écrans du module, sans rien y changer.' },
  write: { label: 'Modifier', hint: 'Créer, modifier et enregistrer dans le module.' },
  delete: { label: 'Supprimer', hint: 'Supprimer définitivement un élément du module.' },
  discountAdmin: {
    label: 'Remises réservées',
    hint: "Accorder une remise marquée « réservée à l'administration », et réduire les services que seule une telle remise peut toucher. Un comptable ordinaire ne l'a pas.",
  },
  avoir: {
    label: 'Avoirs',
    hint: "Effacer une créance sans qu'un dirham entre : mois exonéré, service annulé, erreur de facturation. Le geste le plus lourd du module financier.",
  },
  planValidate: {
    label: 'Valider une évaluation',
    hint: "Approuver ou refuser la date d'un contrôle proposé par un enseignant. Séparé de « Modifier » : celui qui pose la date ne voit que sa matière, et seul un regard sur la semaine de la classe empêche trois épreuves le même mardi.",
  },
  justify: {
    label: 'Décider d’un justificatif',
    hint: "Accepter ou refuser une demande de justification d'absence, avec son motif. Délibérément séparé de « Modifier » : celui qui saisit l'appel n'est pas celui qui décide si l'absence est excusée.",
  },
  allClasses: {
    label: 'Toutes les classes',
    hint: "Voir et modifier TOUTES les classes de l'établissement. Sans elle, on ne voit que les classes où l'on enseigne — et un enseignant sans affectation ne voit RIEN, jamais tout. C'est la direction, la vie scolaire et le responsable pédagogique qui la détiennent.",
  },
  validate: {
    label: 'Valider un règlement',
    hint: "Constater en banque un chèque ou un virement, et annuler un règlement avec son motif. Volontairement séparé de « Modifier » : celui qui reçoit le chèque au comptoir ne doit pas être celui qui déclare qu'il est passé.",
  },
});

/**
 * Ce que l'action veut dire POUR CETTE RESSOURCE.
 *
 * `PERMISSION_ACTIONS` est indexé par action seule, ce qui suffisait tant qu'une
 * action n'existait que sur une ressource. Ça a cessé d'être vrai : « valider »
 * veut dire « constater un chèque en banque » en finance et voudra dire tout
 * autre chose ailleurs. Afficher le libellé financier sur une autre ressource
 * ferait exactement ce que cet écran cherche à empêcher — accorder un droit
 * qu'on croit comprendre.
 *
 * Une entrée du catalogue peut donc porter `actionHints: { validate: '…' }`,
 * que la grille des rôles préfère au dictionnaire global. Rien à faire pour les
 * ressources dont les actions gardent leur sens ordinaire.
 */
export function actionMetaFor(group, action) {
  const base = PERMISSION_ACTIONS[action] ?? { label: action, hint: '' };
  const own = group?.actionHints?.[action];
  return own ? { ...base, ...(typeof own === 'string' ? { hint: own } : own) } : base;
}

/**
 * Catalog of every permission the app understands, grouped by resource.
 * Drives the admin UI grid and validates incoming permission writes.
 * `*` is intentionally NOT listed here — it's reserved for the admin role.
 */
/**
 * Les grandes familles de modules, dans l'ordre où on les lit.
 *
 * Dix-neuf modules alignés à plat font un mur : celui qui attribue des droits
 * cherche « le comptable peut-il valider un chèque ? », pas la quinzième ligne
 * d'un tableau. Quatre blocs se parcourent, dix-neuf lignes se subissent.
 */
export const PERMISSION_SECTIONS = Object.freeze([
  { code: 'scolarite', label: 'Scolarité', hint: 'Élèves, classes, inscriptions.' },
  { code: 'finance', label: 'Finance', hint: 'Facturation, encaissements, rapports.' },
  { code: 'rh', label: 'Personnel', hint: "Les employés de l'établissement." },
  { code: 'structure', label: 'Établissement', hint: 'Sites, niveaux, années scolaires.' },
  { code: 'admin', label: 'Administration', hint: 'Comptes utilisateurs et droits.' },
  { code: 'autres', label: 'Autres', hint: 'Modules complémentaires.' },
]);

export const PERMISSION_CATALOG = Object.freeze([
  { section: 'admin', resource: 'role', label: 'Rôles & accès', actions: ['read', 'write'] },
  { section: 'admin', resource: 'user', label: 'Utilisateurs', actions: ['read', 'write'] },
  { section: 'rh', resource: 'employee', label: 'Personnel', actions: ['read', 'write', 'delete'] },
  { section: 'structure', resource: 'group', label: 'Groupes scolaires', actions: ['read', 'write'] },
  { section: 'structure', resource: 'school', label: 'Établissements', actions: ['read', 'write'] },
  { section: 'structure', resource: 'site', label: 'Sites & bâtiments', actions: ['read', 'write'] },
  { section: 'structure', resource: 'room', label: 'Salles', actions: ['read', 'write'] },
  { section: 'finance', resource: 'bankAccount', label: 'Comptes bancaires', actions: ['read', 'write'] },
  { section: 'structure', resource: 'level', label: 'Niveaux', actions: ['read', 'write'] },
  { section: 'structure', resource: 'academicYear', label: 'Années scolaires & planification', actions: ['read', 'write'] },
  { section: 'scolarite', resource: 'student', label: 'Élèves', actions: ['read', 'write', 'delete'] },
  // `allClasses` est le PÉRIMÈTRE, pas un geste : elle ne dit pas quoi faire,
  // elle dit sur combien de classes. Rangée sur `class` parce qu'un périmètre
  // EST un ensemble de classes — les élèves et l'emploi du temps suivent la
  // leur. Une permission par module aurait donné quatre cases que personne
  // n'aurait jamais cochées différemment.
  {
    section: 'scolarite',
    resource: 'class',
    label: 'Classes',
    actions: ['read', 'write', 'delete', 'allClasses'],
  },
  { section: 'scolarite', resource: 'preinscription', label: 'Prospects & préinscriptions', actions: ['read', 'write'] },
  { section: 'scolarite', resource: 'enrollment', label: 'Inscriptions & affectations', actions: ['read', 'write', 'delete'] },
  // Matières, affectations d'enseignement — et l'emploi du temps quand il
  // viendra. UNE ressource et pas trois : personne n'accorderait « les matières
  // oui, les affectations non », et le dépôt a déjà supprimé `report:read` au
  // motif qu'une permission qui ne contrôle rien est pire qu'absente.
  //
  // Et pas `class:write` non plus : le responsable pédagogique qui bâtit le
  // service des enseignants n'a pas à créer ou supprimer des classes.
  {
    section: 'scolarite',
    resource: 'teaching',
    label: 'Matières & enseignement',
    actions: ['read', 'write'],
  },
  // L'appel est LIVRÉ : `reserved` est tombé, et les huit rôles qui
  // détenaient `attendance:read` ouvrent enfin un écran.
  //
  // `justify` est séparée de `write` parce que ce sont deux métiers : le
  // professeur saisit l'appel, le responsable pédagogique décide si l'absence
  // est excusée. Les fondre donnerait à chaque enseignant le pouvoir d'effacer
  // les absences de ses propres élèves.
  //
  // Pas de `attendance:allClasses` : le périmètre est UN concept, porté par
  // `class:allClasses`. Les feuilles suivent les classes qu'on a le droit de
  // voir — une seconde permission de périmètre aurait pu les contredire.
  {
    section: 'scolarite',
    resource: 'attendance',
    label: 'Absences',
    actions: ['read', 'write', 'justify'],
  },
  // Le planning des évaluations est LIVRÉ : `reserved` tombe.
  //
  // `planValidate` est le seul circuit d'approbation du module pédagogique —
  // l'appel n'en a pas, l'école ayant tranché que la saisie fait foi. Ici elle
  // en veut un, et pour une raison précise : trois professeurs peuvent poser
  // chacun un contrôle le même mardi sans qu'aucun ne voie les deux autres.
  {
    section: 'scolarite',
    resource: 'evaluation',
    label: 'Évaluations',
    actions: ['read', 'write', 'planValidate'],
    actionHints: {
      write: "Déclarer la date d'un contrôle pour ses propres classes. La déclaration part en attente : elle n'est annoncée qu'une fois validée.",
    },
  },
  // discountAdmin: grant a remise marked "réservée à l'admin", and reduce the
  // services that only such a remise may touch. Deliberately NOT part of
  // finance:write — an ordinary accountant has write but not this.
  // avoir : émettre une note de crédit. DÉLIBÉRÉMENT hors de finance:write —
  // un avoir efface une créance sans qu'un dirham entre, c'est le geste le plus
  // lourd du module. Même raisonnement que discountAdmin.
  // validate : constater en banque un chèque ou un virement, et annuler un
  // règlement. Hors de finance:write pour la raison que l'école a demandée :
  // celui qui reçoit le chèque au comptoir ne doit pas être celui qui déclare
  // qu'il est passé. C'est la séparation des tâches habituelle en caisse, et
  // c'est aussi ce qui rend l'annulation traçable — un motif signé par
  // quelqu'un d'autre que le saisisseur.
  {
    section: 'finance',
    resource: 'finance',
    label: 'Gestion financière',
    actions: ['read', 'write', 'discountAdmin', 'avoir', 'validate'],
  },
  { section: 'autres', resource: 'transport', label: 'Transport', actions: ['read', 'write'], reserved: true },
  // `report:read` a été RETIRÉ : aucune route ne l'exigeait, il était détenu par
  // direction et accountant, et son nom laissait croire qu'il donnait accès aux
  // rapports. Les rapports financiers sont des données financières et sont
  // gardés par `finance:read`, comme la série de recettes du tableau de bord.
  // Une permission qui ne contrôle rien est pire qu'absente : on la coche en
  // croyant avoir accordé quelque chose.
  { section: 'autres', resource: 'self', label: 'Mon profil', actions: ['read'], reserved: true },
]);

/** Flat list of all valid permission strings (excludes the "*" wildcard). */
export const ALL_PERMISSIONS = Object.freeze(
  PERMISSION_CATALOG.flatMap((g) => g.actions.map((a) => `${g.resource}:${a}`))
);

const VALID = new Set(ALL_PERMISSIONS);

/** Is `permission` a known catalog entry (or the wildcard)? */
export function isValidPermission(permission) {
  return permission === '*' || VALID.has(permission);
}

/**
 * Default role->permission mapping. Used ONLY by the seed script to populate
 * the database on first run; the database is the source of truth at runtime.
 */
export const DEFAULT_ROLE_PERMISSIONS = Object.freeze({
  [ROLES.ADMIN]: ['*'],
  [ROLES.DIRECTION]: [
    'user:read',
    'user:write',
    'employee:read',
    'employee:write',
    'employee:delete',
    'group:read',
    'school:read',
    'school:write',
    'site:read',
    'site:write',
    'room:read',
    'room:write',
    'bankAccount:read',
    'bankAccount:write',
    'level:read',
    'level:write',
    'academicYear:read',
    'academicYear:write',
    'student:read',
    'student:write',
    'student:delete',
    'class:read',
    'class:allClasses',
    'attendance:read',
    'attendance:justify',
    'class:write',
    'class:delete',
    'preinscription:read',
    'preinscription:write',
    'enrollment:read',
    'enrollment:write',
    'enrollment:delete',
    'evaluation:read',
    'evaluation:planValidate',
    // La direction VOIT la finance sans y agir : les rapports financiers, le
    // recouvrement et les reçus lui sont destinés, et elle n'y avait aucun
    // accès — elle voyait les comptes bancaires mais pas les encaissements.
    // Pas de finance:write : encaisser reste le métier du comptable.
    'finance:read',
    'finance:avoir',
    // Constater les chèques et virements, et annuler un règlement. C'est le
    // contrôle que le comptable ne peut pas s'accorder à lui-même.
    'finance:validate',
    // Le référentiel pédagogique : matières et service des enseignants.
    'teaching:read',
    'teaching:write',
  ],
  [ROLES.TEACHER]: [
    // Voir SON service — les matières et les classes qui lui sont affectées.
    // En lecture seule : un enseignant ne s'attribue pas une classe.
    'teaching:read',
    'school:read',
    'site:read',
    'level:read',
    'academicYear:read',
    'student:read',
    'class:read',
    'evaluation:read',
    'evaluation:write',
    'attendance:read',
    'attendance:write',
  ],
  [ROLES.ENCADRANT]: [
    'student:read',
    'class:read',
    'class:allClasses',
    'attendance:read',
    'attendance:write',
  ],
  [ROLES.ACCOUNTANT]: [
    'student:read',
    'finance:read',
    'finance:write',
  ],
  [ROLES.TRANSPORT]: ['student:read', 'transport:read', 'transport:write'],
  [ROLES.PARENT]: ['self:read'],

  // ---------------------------------------------------------------------
  // Les fonctions ajoutées à la demande de l'établissement.
  //
  // Principe tenu partout : on part du GESTE quotidien de la personne, et on
  // n'accorde rien « au cas où ». Un droit accordé par confort se remarque le
  // jour où il a servi à quelque chose qu'on ne voulait pas.
  //
  // Ces listes ne servent qu'à l'amorçage. Une fois créées, les permissions se
  // règlent depuis Rôles & accès, école par école — c'est la base qui fait foi.
  // ---------------------------------------------------------------------

  // Le chef de la finance : tout le module, y compris les gestes lourds.
  [ROLES.RESPONSABLE_FINANCIER]: [
    'student:read',
    'level:read',
    'academicYear:read',
    'bankAccount:read',
    'bankAccount:write',
    'finance:read',
    'finance:write',
    'finance:discountAdmin',
    'finance:avoir',
    'finance:validate',
  ],
  // À cheval sur les deux métiers : encaisse, et suit les dossiers d'admission.
  // Sans les gestes lourds — ni avoir, ni validation.
  [ROLES.ASSISTANT_FINANCIER_PEDAGO]: [
    'student:read',
    'class:read',
    'class:allClasses',
    'preinscription:read',
    'preinscription:write',
    'enrollment:read',
    'finance:read',
    'finance:write',
  ],
  // Le chef de la pédagogie : les élèves, les classes, la vie scolaire.
  // Aucun accès à l'argent.
  [ROLES.RESPONSABLE_PEDAGOGIQUE]: [
    // C'est lui qui bâtit le service des enseignants.
    'teaching:read',
    'teaching:write',
    'employee:read',
    'level:read',
    'academicYear:read',
    'student:read',
    'student:write',
    'class:read',
    'class:allClasses',
    'class:write',
    'class:delete',
    'enrollment:read',
    'enrollment:write',
    'evaluation:read',
    'evaluation:planValidate',
    'evaluation:write',
    'attendance:read',
    'attendance:write',
    'attendance:justify',
  ],
  // Secrétariat : reçoit les familles, monte les dossiers, ne touche pas
  // à l'argent.
  [ROLES.ASSISTANT]: [
    'student:read',
    'class:read',
    'class:allClasses',
    'preinscription:read',
    'preinscription:write',
    'enrollment:read',
  ],
  [ROLES.EDUCATRICE]: [
    'student:read',
    'class:read',
    'class:allClasses',
    'attendance:read',
    'attendance:write',
  ],
  // Les dossiers du personnel, et rien d'autre : ni élèves, ni argent.
  [ROLES.ASSISTANT_RH]: [
    'employee:read',
    'employee:write',
    'user:read',
  ],
  // En lecture seule sur les personnes : le module Communication n'existe pas
  // encore, et accorder des écritures qui n'ouvrent aucun écran serait accorder
  // un droit qu'on croit donner.
  [ROLES.COMMUNICATION]: [
    'student:read',
    'class:read',
    'class:allClasses',
    'preinscription:read',
  ],
  [ROLES.SURVEILLANT_GENERAL]: [
    // Savoir qui enseigne où, sans y toucher.
    'teaching:read',
    'student:read',
    'class:read',
    'class:allClasses',
    'enrollment:read',
    'attendance:read',
    'attendance:write',
    'attendance:justify',
  ],
  // Le censeur arbitre la scolarité : il corrige un dossier et une classe.
  [ROLES.CENSEUR]: [
    'teaching:read',
    'teaching:write',
    'level:read',
    'academicYear:read',
    'student:read',
    'student:write',
    'class:read',
    'class:allClasses',
    'class:write',
    'evaluation:read',
    'evaluation:planValidate',
    'evaluation:write',
    'attendance:read',
    'attendance:write',
    'attendance:justify',
  ],
  // Contrôle les sorties : il lui faut reconnaître un élève et sa classe,
  // rien de plus.
  [ROLES.AGENT_SORTIE]: [
    'student:read',
    'class:read',
    'class:allClasses',
    'attendance:read',
  ],
  // L'informatique gère les comptes et la structure, PAS l'argent ni les
  // dossiers d'élèves : administrer un système ne donne pas à en lire le
  // contenu.
  [ROLES.RESPONSABLE_IT]: [
    'role:read',
    'role:write',
    'user:read',
    'user:write',
    'school:read',
    'site:read',
    'site:write',
    'room:read',
    'room:write',
    'level:read',
    'academicYear:read',
  ],
  [ROLES.RESPONSABLE_ETAGE]: [
    'student:read',
    'class:read',
    'class:allClasses',
    'attendance:read',
    'attendance:write',
  ],
  // L'admission monte le dossier jusqu'à la facture. `finance:read` lui permet
  // de LA VOIR ; encaisser reste le métier de la caisse.
  [ROLES.ADMISSION]: [
    'level:read',
    'academicYear:read',
    'preinscription:read',
    'preinscription:write',
    'student:read',
    'student:write',
    'enrollment:read',
    'enrollment:write',
    'class:read',
    'class:allClasses',
    'finance:read',
  ],
});

/**
 * Le nom que l'école donne à chaque fonction.
 *
 * C'est ce que lit l'utilisateur ; le slug ne sort jamais de la base. Les
 * libellés étaient en anglais (« Accountant », « Teacher ») dans un produit
 * entièrement en français.
 */
export const ROLE_LABELS = Object.freeze({
  [ROLES.ADMIN]: 'Administrateur',
  [ROLES.DIRECTION]: 'Direction Générale',
  [ROLES.TEACHER]: 'Professeur',
  [ROLES.ENCADRANT]: 'Encadrant pédagogique',
  [ROLES.ACCOUNTANT]: 'Agent Financier (caissier)',
  [ROLES.TRANSPORT]: 'Agent de transport',
  [ROLES.PARENT]: 'Parent',
  [ROLES.RESPONSABLE_FINANCIER]: 'Responsable financier',
  [ROLES.ASSISTANT_FINANCIER_PEDAGO]: 'Assistant Financier & Pédagogique',
  [ROLES.RESPONSABLE_PEDAGOGIQUE]: 'Responsable Pédagogique',
  [ROLES.ASSISTANT]: 'Assistant',
  [ROLES.EDUCATRICE]: 'Educatrice',
  [ROLES.ASSISTANT_RH]: 'Assistant(e) RH',
  [ROLES.COMMUNICATION]: 'Communication',
  [ROLES.SURVEILLANT_GENERAL]: 'Surveillant général',
  [ROLES.CENSEUR]: 'Censeur',
  [ROLES.AGENT_SORTIE]: 'Agent de sortie',
  [ROLES.RESPONSABLE_IT]: 'Responsable IT',
  [ROLES.RESPONSABLE_ETAGE]: 'Resp-étage',
  [ROLES.ADMISSION]: 'Admission',
});

// ---------------------------------------------------------------------------
// Runtime cache, loaded from the database.
//
// Permissions are PER ÉTABLISSEMENT: the same role can grant different
// permissions in different écoles. The cache is keyed by "schoolId role".
// ---------------------------------------------------------------------------

/** @type {Map<string, Set<string>>}  key = `${schoolId} ${role}` */
let cache = new Map();
let loaded = false;

const key = (schoolId, role) => `${schoolId} ${role}`;

/** Load (or reload) the (école, role) -> permissions mapping from the database. */
export async function refreshPermissions() {
  const rows = await prisma.rolePermission.findMany({
    select: { schoolId: true, permission: true, role: { select: { name: true } } },
  });
  const next = new Map();
  for (const r of rows) {
    const k = key(r.schoolId, r.role.name);
    if (!next.has(k)) next.set(k, new Set());
    next.get(k).add(r.permission);
  }
  cache = next;
  loaded = true;
  return cache;
}

/** Load the cache once, lazily. Safe to call repeatedly. */
export async function loadPermissions() {
  if (!loaded) await refreshPermissions();
  return cache;
}

/** Permission list for a role within an école (unknown -> []). */
export function permissionsForRole(schoolId, role) {
  const perms = cache.get(key(schoolId, role));
  return perms ? [...perms] : [];
}

/** Does this role hold the permission IN THIS ÉCOLE (honouring "*" wildcard)? */
export function roleHasPermission(schoolId, role, permission) {
  const perms = cache.get(key(schoolId, role));
  if (!perms) return false;
  return perms.has('*') || perms.has(permission);
}
