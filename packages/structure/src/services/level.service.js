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

  /**
   * Delete a level — ONLY when nothing references it. Some FKs would raise
   * (classes/enrollments/inscriptions/objectives), others cascade silently
   * (grille/scolarité/tests wiped) or set-null silently (levels pointing here as
   * their nextLevel — the progression chain breaks). Any reference blocks the
   * delete; deactivate (isActive:false) to retire a niveau while keeping it.
   */
  async remove(id) {
    await this.getById(id);
    const [
      classes,
      enrollments,
      inscriptions,
      preinscriptions,
      objectives,
      grille,
      tuitions,
      tests,
      prevLevels,
    ] = await Promise.all([
      prisma.class.count({ where: { levelId: id } }),
      prisma.enrollment.count({ where: { levelId: id } }),
      prisma.inscription.count({ where: { levelId: id } }),
      prisma.preinscription.count({ where: { levelId: id } }),
      prisma.enrollmentObjective.count({ where: { levelId: id } }),
      prisma.grilleTarif.count({ where: { levelId: id } }),
      prisma.levelTuition.count({ where: { levelId: id } }),
      prisma.testTemplate.count({ where: { levelId: id } }),
      prisma.level.count({ where: { nextLevelId: id } }),
    ]);
    const blockers = [
      classes && `${classes} classe(s)`,
      enrollments && `${enrollments} enrôlement(s)`,
      inscriptions && `${inscriptions} inscription(s)`,
      preinscriptions && `${preinscriptions} préinscription(s)`,
      objectives && `${objectives} objectif(s) de planification`,
      grille && `${grille} ligne(s) de grille tarifaire`,
      tuitions && `${tuitions} tarif(s) de scolarité`,
      tests && `${tests} test(s) d'admission`,
      prevLevels && `${prevLevels} niveau(x) qui le référencent comme niveau suivant`,
    ].filter(Boolean);
    if (blockers.length > 0) {
      throw new ConflictError(
        `Impossible de supprimer le niveau : il est utilisé par ${blockers.join(', ')}. ` +
          `Désactivez-le plutôt pour le retirer sans casser ces liens.`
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
