import { prisma, NotFoundError, ConflictError, BadRequestError } from '@boti/core';

const INCLUDE = {
  nextLevel: { select: { id: true, labelFr: true } },
  _count: { select: { classes: true } },
};

export const levelService = {
  async list() {
    return prisma.level.findMany({
      orderBy: { order: 'asc' },
      include: INCLUDE,
    });
  },

  async getById(id) {
    const level = await prisma.level.findUnique({
      where: { id },
      include: INCLUDE,
    });
    if (!level) throw new NotFoundError('Niveau introuvable');
    return level;
  },

  async create(data) {
    if (data.nextLevelId) await assertNextLevel(data.nextLevelId, null);
    return prisma.level.create({ data, include: INCLUDE });
  },

  async update(id, data) {
    await this.getById(id);
    if (data.nextLevelId) await assertNextLevel(data.nextLevelId, id);
    return prisma.level.update({ where: { id }, data, include: INCLUDE });
  },

  async remove(id) {
    await this.getById(id);
    // A level is referenced by classes, enrollments and inscriptions. Block the
    // delete with a clear message rather than letting the DB raise a FK error.
    const [classes, enrollments, inscriptions] = await Promise.all([
      prisma.class.count({ where: { levelId: id } }),
      prisma.enrollment.count({ where: { levelId: id } }),
      prisma.inscription.count({ where: { levelId: id } }),
    ]);
    const blockers = [
      classes && `${classes} classe(s)`,
      enrollments && `${enrollments} inscription(s)`,
      inscriptions && `${inscriptions} inscription(s)`,
    ].filter(Boolean);
    if (blockers.length > 0) {
      throw new ConflictError(
        `Impossible de supprimer le niveau : il est utilisé par ${blockers.join(', ')}`
      );
    }
    await prisma.level.delete({ where: { id } });
  },
};

/** The next level must exist and cannot be the level itself. */
async function assertNextLevel(nextLevelId, selfId) {
  if (selfId && nextLevelId === selfId) {
    throw new BadRequestError('Un niveau ne peut pas être son propre niveau suivant');
  }
  const exists = await prisma.level.findUnique({ where: { id: nextLevelId } });
  if (!exists) throw new BadRequestError("Le niveau suivant référencé n'existe pas");
}
