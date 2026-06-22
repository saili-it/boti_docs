import { prisma, NotFoundError, ConflictError } from '@boti/core';

export const levelService = {
  async list() {
    return prisma.level.findMany({
      orderBy: { order: 'asc' },
      include: { _count: { select: { classes: true } } },
    });
  },

  async getById(id) {
    const level = await prisma.level.findUnique({
      where: { id },
      include: { _count: { select: { classes: true } } },
    });
    if (!level) throw new NotFoundError('Level not found');
    return level;
  },

  async create(data) {
    return prisma.level.create({ data });
  },

  async update(id, data) {
    await this.getById(id);
    return prisma.level.update({ where: { id }, data });
  },

  async remove(id) {
    await this.getById(id);
    const classes = await prisma.class.count({ where: { levelId: id } });
    if (classes > 0) {
      throw new ConflictError(
        `Level is used by ${classes} class(es) and cannot be deleted`
      );
    }
    await prisma.level.delete({ where: { id } });
  },
};
