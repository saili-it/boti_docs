import {
  prisma,
  PERMISSION_CATALOG,
  PERMISSION_ACTIONS,
  PERMISSION_SECTIONS,
  isValidPermission,
  refreshPermissions,
  BadRequestError,
  NotFoundError,
  ConflictError,
} from '@boti/core';

/**
 * Roles are global (names/labels), but their PERMISSIONS are per-établissement.
 * Every method takes `scope` = the active école; permissions are read/written
 * for that école only.
 */

/** Shape a role + its permissions in the given école. */
function toPublicRole(role, scope) {
  return {
    id: role.id,
    name: role.name,
    label: role.label,
    isSystem: role.isSystem,
    permissions: role.permissions
      .filter((p) => p.schoolId === scope)
      .map((p) => p.permission),
  };
}

const includeForScope = (scope) => ({
  permissions: { where: { schoolId: scope }, select: { permission: true, schoolId: true } },
});

export const roleService = {
  /** The code-defined permission catalog (drives the admin UI grid). */
  catalog() {
    return PERMISSION_CATALOG;
  },

  /**
   * Ce que chaque action veut dire, en clair.
   *
   * La grille affichait le code brut en en-tête de colonne — « discountAdmin »,
   * « avoir », « validate ». Accorder une permission qu'on ne comprend pas est
   * la façon la plus ordinaire d'ouvrir un accès qu'on ne voulait pas ouvrir.
   */
  actions() {
    return PERMISSION_ACTIONS;
  },

  /**
   * Les grandes familles de modules.
   *
   * Dix-neuf modules à plat font un mur : celui qui attribue des droits cherche
   * « le comptable peut-il valider un chèque ? », pas la quinzième ligne d'un
   * tableau. Quatre blocs se parcourent, dix-neuf lignes se subissent.
   */
  sections() {
    return PERMISSION_SECTIONS;
  },

  /** All roles with their permission sets IN THE ACTIVE ÉCOLE. */
  async list(scope) {
    const roles = await prisma.role.findMany({
      include: includeForScope(scope),
      orderBy: { name: 'asc' },
    });
    return roles.map((r) => toPublicRole(r, scope));
  },

  async getById(scope, id) {
    const role = await prisma.role.findUnique({
      where: { id },
      include: includeForScope(scope),
    });
    if (!role) throw new NotFoundError('Rôle introuvable');
    return toPublicRole(role, scope);
  },

  /**
   * Create a custom (global) role, seeding its permissions for the active école.
   */
  async create(scope, { name, label, permissions = [] }) {
    if (await prisma.role.findUnique({ where: { name } })) {
      throw new ConflictError('Un rôle avec ce nom existe déjà');
    }
    validatePermissions(permissions);

    const role = await prisma.role.create({
      data: {
        name,
        label,
        isSystem: false,
        permissions: {
          create: permissions.map((p) => ({ permission: p, schoolId: scope })),
        },
      },
      include: includeForScope(scope),
    });
    await refreshPermissions();
    return toPublicRole(role, scope);
  },

  /** Replace a role's permission set FOR THE ACTIVE ÉCOLE. */
  async setPermissions(scope, id, permissions) {
    const role = await prisma.role.findUnique({ where: { id } });
    if (!role) throw new NotFoundError('Rôle introuvable');
    validatePermissions(permissions);
    if (permissions.includes('*') && !role.isSystem) {
      throw new BadRequestError('Le caractère générique "*" ne peut être accordé qu\'à un rôle système');
    }

    const unique = [...new Set(permissions)];
    await prisma.$transaction([
      prisma.rolePermission.deleteMany({ where: { roleId: id, schoolId: scope } }),
      prisma.rolePermission.createMany({
        data: unique.map((permission) => ({ roleId: id, schoolId: scope, permission })),
        skipDuplicates: true,
      }),
    ]);

    await refreshPermissions();
    return this.getById(scope, id);
  },

  /** Delete a custom role (global). System roles are protected. */
  async remove(id) {
    const role = await prisma.role.findUnique({ where: { id } });
    if (!role) throw new NotFoundError('Rôle introuvable');
    if (role.isSystem) {
      throw new BadRequestError('Les rôles système ne peuvent pas être supprimés');
    }
    const inUse = await prisma.user.count({ where: { role: role.name } });
    if (inUse > 0) {
      throw new ConflictError(
        `Impossible de supprimer le rôle : il est attribué à ${inUse} utilisateur(s)`
      );
    }
    await prisma.role.delete({ where: { id } });
    await refreshPermissions();
  },
};

/** Reject any permission not in the code catalog (or the "*" wildcard). */
function validatePermissions(permissions) {
  const invalid = permissions.filter((p) => !isValidPermission(p));
  if (invalid.length > 0) {
    throw new BadRequestError(`Permission(s) inconnue(s) : ${invalid.join(', ')}`, { invalid });
  }
}
