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

export const ROLES = Object.freeze({
  ADMIN: 'admin',
  DIRECTION: 'direction',
  TEACHER: 'teacher',
  ENCADRANT: 'encadrant',
  ACCOUNTANT: 'accountant',
  TRANSPORT: 'transport',
  PARENT: 'parent',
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
  validate: {
    label: 'Valider un règlement',
    hint: "Constater en banque un chèque ou un virement, et annuler un règlement avec son motif. Volontairement séparé de « Modifier » : celui qui reçoit le chèque au comptoir ne doit pas être celui qui déclare qu'il est passé.",
  },
});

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
  { section: 'scolarite', resource: 'class', label: 'Classes', actions: ['read', 'write', 'delete'] },
  { section: 'scolarite', resource: 'preinscription', label: 'Prospects & préinscriptions', actions: ['read', 'write'] },
  { section: 'scolarite', resource: 'enrollment', label: 'Inscriptions & affectations', actions: ['read', 'write', 'delete'] },
  // RÉSERVÉES — les modules Absences et Évaluations ne sont pas construits.
  // Elles restent au catalogue parce que les rôles teacher et encadrant sont
  // pré-configurés pour eux ; les retirer viderait ces rôles et il faudrait
  // tout ré-attribuer à la livraison des modules. `reserved` permet à l'écran
  // des rôles de le dire, au lieu de laisser croire qu'une case cochée agit.
  { section: 'scolarite', resource: 'attendance', label: 'Absences', actions: ['read', 'write'], reserved: true },
  { section: 'scolarite', resource: 'evaluation', label: 'Évaluations', actions: ['read', 'write'], reserved: true },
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
    'class:write',
    'class:delete',
    'preinscription:read',
    'preinscription:write',
    'enrollment:read',
    'enrollment:write',
    'enrollment:delete',
    'evaluation:read',
    // La direction VOIT la finance sans y agir : les rapports financiers, le
    // recouvrement et les reçus lui sont destinés, et elle n'y avait aucun
    // accès — elle voyait les comptes bancaires mais pas les encaissements.
    // Pas de finance:write : encaisser reste le métier du comptable.
    'finance:read',
    'finance:avoir',
    // Constater les chèques et virements, et annuler un règlement. C'est le
    // contrôle que le comptable ne peut pas s'accorder à lui-même.
    'finance:validate',
  ],
  [ROLES.TEACHER]: [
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
});

/** Human-readable labels for the system roles (used when seeding). */
export const ROLE_LABELS = Object.freeze({
  [ROLES.ADMIN]: 'Administrator',
  [ROLES.DIRECTION]: 'Direction',
  [ROLES.TEACHER]: 'Teacher',
  [ROLES.ENCADRANT]: 'Encadrant',
  [ROLES.ACCOUNTANT]: 'Accountant',
  [ROLES.TRANSPORT]: 'Transport',
  [ROLES.PARENT]: 'Parent',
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
