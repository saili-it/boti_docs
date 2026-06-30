import {
  prisma,
  NotFoundError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
} from '@boti/core';
import { PREINSCRIPTION_STATUS } from '../schemas/preinscription.schema.js';
import { INSCRIPTION_STATUS } from '../schemas/inscription.schema.js';

const INCLUDE = {
  level: { select: { id: true, labelFr: true } },
  academicYear: { select: { id: true, label: true } },
  inscription: { select: { id: true, status: true } },
};

/**
 * Préinscriptions — the optional front door. Accepting one creates an Inscription
 * (which then goes through the validation gate). Scoped to the active école.
 */
export const preinscriptionService = {
  async list(scope, { status, academicYearId } = {}) {
    return prisma.preinscription.findMany({
      where: {
        schoolId: scope,
        ...(status ? { status } : {}),
        ...(academicYearId ? { academicYearId } : {}),
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      include: INCLUDE,
    });
  },

  async getById(scope, id) {
    const pre = await prisma.preinscription.findUnique({ where: { id }, include: INCLUDE });
    if (!pre) throw new NotFoundError('Préinscription introuvable');
    if (pre.schoolId !== scope) {
      throw new ForbiddenError('Préinscription appartient à un autre établissement');
    }
    return pre;
  },

  async create(scope, data) {
    const { academicYearId, levelId } = data;
    await assertYear(scope, academicYearId);
    if (levelId) await assertLevel(levelId);
    return prisma.preinscription.create({
      data: { ...data, schoolId: scope, status: PREINSCRIPTION_STATUS.PENDING },
      include: INCLUDE,
    });
  },

  async update(scope, id, data) {
    const pre = await this.getById(scope, id);
    if (pre.status !== PREINSCRIPTION_STATUS.PENDING) {
      throw new ConflictError('Seule une préinscription en attente peut être modifiée');
    }
    if (data.academicYearId) await assertYear(scope, data.academicYearId);
    if (data.levelId) await assertLevel(data.levelId);
    return prisma.preinscription.update({ where: { id }, data, include: INCLUDE });
  },

  /**
   * Accept → create an Inscription (pending_validation) from this application,
   * and mark the préinscription accepted. The target niveau is required here.
   */
  async accept(scope, id, levelId) {
    const pre = await this.getById(scope, id);
    if (pre.status !== PREINSCRIPTION_STATUS.PENDING) {
      throw new ConflictError(`Préinscription est déjà ${pre.status}`);
    }
    await assertLevel(levelId);

    return prisma.$transaction(async (tx) => {
      const inscription = await tx.inscription.create({
        data: {
          schoolId: scope,
          academicYearId: pre.academicYearId,
          levelId,
          firstName: pre.firstName,
          lastName: pre.lastName,
          contactName: pre.contactName,
          contactPhone: pre.contactPhone,
          contactEmail: pre.contactEmail,
          notes: pre.notes,
          status: INSCRIPTION_STATUS.PENDING,
          preinscriptionId: pre.id,
        },
      });
      await tx.preinscription.update({
        where: { id },
        data: { status: PREINSCRIPTION_STATUS.ACCEPTED },
      });
      return inscription;
    });
  },

  async reject(scope, id) {
    const pre = await this.getById(scope, id);
    if (pre.status !== PREINSCRIPTION_STATUS.PENDING) {
      throw new ConflictError(`Préinscription est déjà ${pre.status}`);
    }
    return prisma.preinscription.update({
      where: { id },
      data: { status: PREINSCRIPTION_STATUS.REJECTED },
      include: INCLUDE,
    });
  },

  async remove(scope, id) {
    await this.getById(scope, id);
    await prisma.preinscription.delete({ where: { id } });
  },
};

async function assertYear(scope, academicYearId) {
  const year = await prisma.academicYear.findUnique({ where: { id: academicYearId } });
  if (!year) throw new BadRequestError("L'année scolaire référencée n'existe pas");
  if (year.schoolId !== scope) {
    throw new BadRequestError("L'année scolaire n'appartient pas à cet établissement");
  }
}

async function assertLevel(levelId) {
  const level = await prisma.level.findUnique({ where: { id: levelId } });
  if (!level) throw new BadRequestError("Le niveau référencé n'existe pas");
}
