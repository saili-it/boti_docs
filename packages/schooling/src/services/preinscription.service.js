import {
  prisma,
  NotFoundError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  assertYearWritable,
} from '@boti/core';
import { PREINSCRIPTION_STATUS } from '../schemas/preinscription.schema.js';
import { inscriptionService } from './inscription.service.js';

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
    await assertYearWritable(academicYearId, scope);
    if (levelId) await assertLevel(levelId);
    return prisma.preinscription.create({
      data: { ...data, schoolId: scope, status: PREINSCRIPTION_STATUS.PENDING },
      include: INCLUDE,
    });
  },

  async update(scope, id, data) {
    const pre = await this.getById(scope, id);
    this._assertOpen(pre);
    if (data.academicYearId) await assertYear(scope, data.academicYearId);
    if (data.levelId) await assertLevel(data.levelId);
    return prisma.preinscription.update({ where: { id }, data, include: INCLUDE });
  },

  /** Statuses from which the lead is still "open" and can be worked/converted. */
  _assertOpen(pre) {
    const open = [
      PREINSCRIPTION_STATUS.PENDING,
      PREINSCRIPTION_STATUS.SCHEDULED,
      PREINSCRIPTION_STATUS.TO_RECONTACT,
    ];
    if (!open.includes(pre.status)) {
      throw new ConflictError(`Préinscription est déjà ${pre.status}`);
    }
  },

  /** Schedule a rendez-vous for the parent to come do the inscription. */
  async schedule(scope, id, { appointmentAt, followupNote }) {
    const pre = await this.getById(scope, id);
    this._assertOpen(pre);
    return prisma.preinscription.update({
      where: { id },
      data: {
        status: PREINSCRIPTION_STATUS.SCHEDULED,
        appointmentAt,
        lastContactedAt: new Date(),
        ...(followupNote !== undefined ? { followupNote } : {}),
      },
      include: INCLUDE,
    });
  },

  /** Called but undecided — mark to recontact, log the call. */
  async recontact(scope, id, { followupNote }) {
    const pre = await this.getById(scope, id);
    this._assertOpen(pre);
    return prisma.preinscription.update({
      where: { id },
      data: {
        status: PREINSCRIPTION_STATUS.TO_RECONTACT,
        lastContactedAt: new Date(),
        ...(followupNote !== undefined ? { followupNote } : {}),
      },
      include: INCLUDE,
    });
  },

  /** Parent no longer interested — a lost lead (distinct from a school reject). */
  async markLost(scope, id, { lostReason }) {
    const pre = await this.getById(scope, id);
    this._assertOpen(pre);
    return prisma.preinscription.update({
      where: { id },
      data: {
        status: PREINSCRIPTION_STATUS.LOST,
        lastContactedAt: new Date(),
        ...(lostReason !== undefined ? { lostReason } : {}),
      },
      include: INCLUDE,
    });
  },

  /**
   * Accept → create an Inscription from this lead, running the SAME pipeline as a
   * normal inscription (prospect/contact snapshot, obligatoire services, admission
   * test auto-assignment). Delegates to inscriptionService.create, which also
   * flips this lead to CONVERTED via the preinscriptionId. The target niveau is
   * required.
   *
   * NOTE: the primary UI path seeds the 3-step wizard (which calls create directly
   * with a prospect). This server-side accept is kept as a safety net for direct
   * API use so it can never produce the old "bare" inscription.
   */
  async accept(scope, id, levelId) {
    const pre = await this.getById(scope, id);
    this._assertOpen(pre);
    await assertLevel(levelId);

    return inscriptionService.create(scope, {
      levelId,
      academicYearId: pre.academicYearId,
      firstName: pre.firstName,
      lastName: pre.lastName,
      contactName: pre.contactName,
      contactPhone: pre.contactPhone,
      contactEmail: pre.contactEmail,
      notes: pre.notes,
      preinscriptionId: pre.id,
    });
  },

  async reject(scope, id) {
    const pre = await this.getById(scope, id);
    this._assertOpen(pre);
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
