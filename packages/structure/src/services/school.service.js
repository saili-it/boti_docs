import {
  prisma,
  NotFoundError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  DEFAULT_ROLE_PERMISSIONS,
  refreshPermissions,
  ROLES,
} from '@boti/core';

const INCLUDE = {
  group: { select: { id: true, name: true } },
  _count: { select: { sites: true, classes: true } },
};

/**
 * Schools = the établissements. Access is membership-based:
 *   - an admin (wildcard) sees/manages every school
 *   - everyone else only sees schools they're a member of
 * `ctx` = { userId, isAdmin }.
 */
export const schoolService = {
  async list(ctx, { groupId } = {}) {
    const where = {
      ...(groupId ? { groupId } : {}),
      ...(ctx.isAdmin ? {} : { memberships: { some: { userId: ctx.userId } } }),
    };
    return prisma.school.findMany({
      where,
      orderBy: { name: 'asc' },
      include: INCLUDE,
    });
  },

  async getById(ctx, id) {
    const school = await prisma.school.findUnique({ where: { id }, include: INCLUDE });
    if (!school) throw new NotFoundError('Établissement introuvable');
    if (ctx.isAdmin) return school;
    const member = await prisma.userSchool.findUnique({
      where: { userId_schoolId: { userId: ctx.userId, schoolId: id } },
    });
    if (!member) throw new ForbiddenError("Vous n'avez pas accès à cet établissement");
    return school;
  },

  /**
   * Create a school. The creator is auto-enrolled as a member (with role
   * 'direction' for non-admins) so they can immediately enter it.
   */
  /**
   * Create a school. The creator is auto-enrolled as a member (with role
   * 'direction' for non-admins) so they can immediately enter it.
   */
  async create(ctx, data) {
    await assertGroupExists(data.groupId);
    const school = await prisma.school.create({ data });

    // Auto-enroll the creator so they can immediately enter the new école.
    await prisma.userSchool.upsert({
      where: { userId_schoolId: { userId: ctx.userId, schoolId: school.id } },
      update: {},
      create: {
        userId: ctx.userId,
        schoolId: school.id,
        role: ctx.isAdmin ? ROLES.ADMIN : ROLES.DIRECTION,
      },
    });

    // Seed the default role->permission set for this new établissement.
    await seedDefaultPermissions(school.id);
    await refreshPermissions();

    return prisma.school.findUnique({ where: { id: school.id }, include: INCLUDE });
  },

  async update(ctx, id, data) {
    await this.getById(ctx, id);
    if (data.groupId) await assertGroupExists(data.groupId);
    return prisma.school.update({ where: { id }, data, include: INCLUDE });
  },

  /**
   * Delete an établissement. By default this is BLOCKED if it has any dependent
   * data — the error carries a breakdown so the UI can warn. Passing `force`
   * deletes the school AND everything under it (DB cascades wipe sites, classes,
   * students, users, etc.). A deliberate, confirmed action.
   */
  async remove(ctx, id, { force = false } = {}) {
    await this.getById(ctx, id);

    const counts = await countDependents(id);
    const total = Object.values(counts).reduce((a, b) => a + b, 0);

    if (total > 0 && !force) {
      throw new ConflictError(
        "L'établissement a des données liées et ne peut pas être supprimé sans confirmation",
        counts
      );
    }

    await prisma.school.delete({ where: { id } });
    // Role-permission rows for this école are gone (cascade) — refresh the cache.
    await refreshPermissions();
  },
};

/**
 * Count the data that would be DESTROYED by deleting a school (drives the
 * warning). Users are intentionally excluded: they are detached (schoolId set
 * to null), not deleted, so they would not be lost.
 */
async function countDependents(schoolId) {
  const [sites, classes, academicYears, students, employees, inscriptions, preinscriptions, bankAccounts] =
    await Promise.all([
      prisma.site.count({ where: { schoolId } }),
      prisma.class.count({ where: { schoolId } }),
      prisma.academicYear.count({ where: { schoolId } }),
      prisma.student.count({ where: { schoolId } }),
      prisma.employee.count({ where: { schoolId } }),
      prisma.inscription.count({ where: { schoolId } }),
      prisma.preinscription.count({ where: { schoolId } }),
      prisma.bankAccount.count({ where: { schoolId } }),
    ]);
  return {
    sites,
    classes,
    academicYears,
    students,
    employees,
    inscriptions,
    preinscriptions,
    bankAccounts,
  };
}

async function assertGroupExists(groupId) {
  const group = await prisma.group.findUnique({ where: { id: groupId } });
  if (!group) throw new BadRequestError("Le groupe référencé n'existe pas");
}

/** Seed the default role->permission grants for a freshly-created école. */
async function seedDefaultPermissions(schoolId) {
  const roles = await prisma.role.findMany({ select: { id: true, name: true } });
  const byName = Object.fromEntries(roles.map((r) => [r.name, r.id]));
  const rows = [];
  for (const [name, perms] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
    const roleId = byName[name];
    if (!roleId) continue;
    for (const permission of perms) rows.push({ roleId, schoolId, permission });
  }
  if (rows.length > 0) {
    await prisma.rolePermission.createMany({ data: rows, skipDuplicates: true });
  }
}
