import { prisma, NotFoundError, ForbiddenError } from '@boti/core';

const INCLUDE = {
  parent: { select: { id: true } },
  _count: { select: { inscriptions: true } },
};

/**
 * Prospects (leads) — the parent captured at step 1 of an inscription. Persisted
 * as soon as step 1 is completed (so a lead is kept even if the inscription is
 * abandoned) and reused across siblings. Scoped to the active établissement.
 */
export const prospectService = {
  async list(scope, { source, q } = {}) {
    return prisma.prospect.findMany({
      where: {
        schoolId: scope,
        ...(source ? { source } : {}),
        ...(q
          ? {
              OR: [
                { firstName: { contains: q, mode: 'insensitive' } },
                { lastName: { contains: q, mode: 'insensitive' } },
                { phone: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      include: INCLUDE,
    });
  },

  async getById(scope, id) {
    const prospect = await prisma.prospect.findUnique({ where: { id }, include: INCLUDE });
    if (!prospect) throw new NotFoundError('Prospect introuvable');
    if (prospect.schoolId !== scope) {
      throw new ForbiddenError('Prospect appartient à un autre établissement');
    }
    return prospect;
  },

  async create(scope, data) {
    return prisma.prospect.create({
      data: { ...normalize(data), schoolId: scope },
      include: INCLUDE,
    });
  },

  async update(scope, id, data) {
    await this.getById(scope, id);
    return prisma.prospect.update({ where: { id }, data: normalize(data), include: INCLUDE });
  },

  async remove(scope, id) {
    await this.getById(scope, id);
    // Inscriptions referencing this prospect keep their snapshotted contact*
    // fields; the FK is SET NULL on delete.
    await prisma.prospect.delete({ where: { id } });
  },
};

/** Normalise empty strings to null for the optional fields. */
function normalize(data) {
  const out = { ...data };
  for (const k of ['phone', 'email', 'address', 'sourceDetail']) {
    if (out[k] === '') out[k] = null;
  }
  return out;
}
