import { prisma, NotFoundError, ForbiddenError, BadRequestError } from '@boti/core';

const INCLUDE = {
  school: { select: { id: true, name: true } },
};

/**
 * Bank accounts (Comptes bancaires) are group-level: managed from Paramétrage
 * and explicitly linked to an établissement via `schoolId`. Reads are
 * membership-scoped; writes pick the école. `ctx` = { userId, isAdmin }.
 */
export const bankAccountService = {
  async list(ctx, { schoolId } = {}) {
    const where = {
      ...(schoolId ? { schoolId } : {}),
      ...(ctx.isAdmin ? {} : { school: { memberships: { some: { userId: ctx.userId } } } }),
    };
    return prisma.bankAccount.findMany({ where, orderBy: { banque: 'asc' }, include: INCLUDE });
  },

  async getById(ctx, id) {
    const acc = await prisma.bankAccount.findUnique({ where: { id }, include: INCLUDE });
    if (!acc) throw new NotFoundError('Compte bancaire introuvable');
    await assertSchoolAccess(ctx, acc.schoolId);
    return acc;
  },

  async create(ctx, data) {
    const { schoolId, ...rest } = data;
    if (!schoolId) throw new BadRequestError('Un établissement est requis');
    await assertSchoolAccess(ctx, schoolId);
    return prisma.bankAccount.create({ data: { ...rest, schoolId }, include: INCLUDE });
  },

  async update(ctx, id, data) {
    await this.getById(ctx, id);
    if (data.schoolId) await assertSchoolAccess(ctx, data.schoolId);
    return prisma.bankAccount.update({ where: { id }, data, include: INCLUDE });
  },

  async remove(ctx, id) {
    await this.getById(ctx, id);
    await prisma.bankAccount.delete({ where: { id } });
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
