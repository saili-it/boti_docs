import { prisma, NotFoundError, ConflictError, ForbiddenError } from '@boti/core';

const INCLUDE = {
  school: { select: { id: true, name: true } },
  _count: { select: { classes: true } },
};

/** All methods are scoped to the active établissement (`scope`). */
export const siteService = {
  async list(scope) {
    return prisma.site.findMany({
      where: { schoolId: scope },
      orderBy: { name: 'asc' },
      include: INCLUDE,
    });
  },

  async getById(scope, id) {
    const site = await prisma.site.findUnique({ where: { id }, include: INCLUDE });
    if (!site) throw new NotFoundError('Site not found');
    if (site.schoolId !== scope) {
      throw new ForbiddenError('Site belongs to another établissement');
    }
    return site;
  },

  async create(scope, data) {
    return prisma.site.create({ data: { ...data, schoolId: scope } });
  },

  async update(scope, id, data) {
    await this.getById(scope, id);
    // schoolId is fixed to the active école; ignore any client-sent value.
    const { schoolId, ...rest } = data;
    return prisma.site.update({ where: { id }, data: rest });
  },

  async remove(scope, id) {
    await this.getById(scope, id);
    const classes = await prisma.class.count({ where: { siteId: id } });
    if (classes > 0) {
      throw new ConflictError(`Site has ${classes} class(es) and cannot be deleted`);
    }
    await prisma.site.delete({ where: { id } });
  },
};
