import { prisma, NotFoundError, ConflictError, ForbiddenError, BadRequestError } from '@boti/core';

const INCLUDE = {
  school: { select: { id: true, name: true } },
  _count: { select: { classes: true } },
};

/**
 * Sites are group-level: managed from Paramétrage and explicitly linked to an
 * établissement via `schoolId`. Reads are membership-scoped (admins see all;
 * others see sites of écoles they belong to). Writes accept a chosen schoolId.
 * `ctx` = { userId, isAdmin }.
 */
export const siteService = {
  async list(ctx, { schoolId } = {}) {
    const where = {
      ...(schoolId ? { schoolId } : {}),
      ...(ctx.isAdmin ? {} : { school: { memberships: { some: { userId: ctx.userId } } } }),
    };
    return prisma.site.findMany({ where, orderBy: { name: 'asc' }, include: INCLUDE });
  },

  async getById(ctx, id) {
    const site = await prisma.site.findUnique({ where: { id }, include: INCLUDE });
    if (!site) throw new NotFoundError('Site introuvable');
    await assertSchoolAccess(ctx, site.schoolId);
    return site;
  },

  async create(ctx, data) {
    const { schoolId, ...rest } = data;
    if (!schoolId) throw new BadRequestError('Un établissement est requis');
    await assertSchoolAccess(ctx, schoolId);
    return prisma.site.create({ data: { ...rest, schoolId }, include: INCLUDE });
  },

  async update(ctx, id, data) {
    await this.getById(ctx, id);
    // If moving the site to another établissement, verify access to the target.
    if (data.schoolId) await assertSchoolAccess(ctx, data.schoolId);
    return prisma.site.update({ where: { id }, data, include: INCLUDE });
  },

  async remove(ctx, id) {
    await this.getById(ctx, id);
    const classes = await prisma.class.count({ where: { siteId: id } });
    if (classes > 0) {
      throw new ConflictError(`Impossible de supprimer le site : il a ${classes} classe(s)`);
    }
    await prisma.site.delete({ where: { id } });
  },
};

/** Verify the établissement exists and the user may act on it. */
async function assertSchoolAccess(ctx, schoolId) {
  const school = await prisma.school.findUnique({ where: { id: schoolId } });
  if (!school) throw new BadRequestError("L'établissement référencé n'existe pas");
  if (ctx.isAdmin) return;
  const member = await prisma.userSchool.findUnique({
    where: { userId_schoolId: { userId: ctx.userId, schoolId } },
  });
  if (!member) throw new ForbiddenError("Vous n'avez pas accès à cet établissement");
}
