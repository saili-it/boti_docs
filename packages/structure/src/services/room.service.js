import { prisma, NotFoundError, ForbiddenError, ConflictError, BadRequestError } from '@boti/core';

const INCLUDE = { site: { select: { id: true, name: true } } };

/** Salles (rooms), scoped to the active établissement. */
export const roomService = {
  async list(scope, { siteId } = {}) {
    return prisma.room.findMany({
      where: { schoolId: scope, ...(siteId ? { siteId } : {}) },
      orderBy: { name: 'asc' },
      include: INCLUDE,
    });
  },

  async getById(scope, id) {
    const room = await prisma.room.findUnique({ where: { id }, include: INCLUDE });
    if (!room) throw new NotFoundError('Salle introuvable');
    if (room.schoolId !== scope) throw new ForbiddenError("La salle appartient à un autre établissement");
    return room;
  },

  async create(scope, data) {
    if (data.siteId) await assertSite(scope, data.siteId);
    try {
      return await prisma.room.create({ data: { ...data, schoolId: scope }, include: INCLUDE });
    } catch (e) {
      throw mapDup(e);
    }
  },

  async update(scope, id, data) {
    await this.getById(scope, id);
    const { schoolId, ...rest } = data;
    if (rest.siteId) await assertSite(scope, rest.siteId);
    try {
      return await prisma.room.update({ where: { id }, data: rest, include: INCLUDE });
    } catch (e) {
      throw mapDup(e);
    }
  },

  async remove(scope, id) {
    await this.getById(scope, id);
    await prisma.room.delete({ where: { id } });
  },
};

async function assertSite(scope, siteId) {
  const site = await prisma.site.findUnique({ where: { id: siteId } });
  if (!site || site.schoolId !== scope) throw new BadRequestError("Le site référencé n'existe pas");
}

function mapDup(e) {
  if (e?.code === 'P2002') return new ConflictError('Une salle avec ce nom existe déjà');
  return e;
}
