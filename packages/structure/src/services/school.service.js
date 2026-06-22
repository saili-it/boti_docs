import {
  prisma,
  NotFoundError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  DEFAULT_ROLE_PERMISSIONS,
  refreshPermissions,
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
    if (!school) throw new NotFoundError('School not found');
    if (!ctx.isAdmin) {
      const member = await prisma.userSchool.findUnique({
        where: { userId_schoolId: { userId: ctx.userId, schoolId: id } },
      });
      if (!member) throw new ForbiddenError('You do not have access to this établissement');
    }
    return school;
  },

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
      create: { userId: ctx.userId, schoolId: school.id, role: ctx.isAdmin ? 'admin' : 'direction' },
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

  async remove(ctx, id) {
    await this.getById(ctx, id);
    const sites = await prisma.site.count({ where: { schoolId: id } });
    const classes = await prisma.class.count({ where: { schoolId: id } });
    if (sites > 0 || classes > 0) {
      throw new ConflictError(
        `School has ${sites} site(s) and ${classes} class(es) and cannot be deleted`
      );
    }
    await prisma.school.delete({ where: { id } });
  },
};

async function assertGroupExists(groupId) {
  const group = await prisma.group.findUnique({ where: { id: groupId } });
  if (!group) throw new BadRequestError('Referenced group does not exist');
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
