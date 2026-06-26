import {
  prisma,
  NotFoundError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
} from '@boti/core';
import { INSCRIPTION_STATUS, INSCRIPTION_TYPE } from '../schemas/inscription.schema.js';
import { ENROLLMENT_STATUS } from '../schemas/enrollment.schema.js';
import { PREINSCRIPTION_STATUS } from '../schemas/preinscription.schema.js';

const INCLUDE = {
  level: { select: { id: true, labelFr: true, cycle: true } },
  academicYear: { select: { id: true, label: true } },
  student: { select: { id: true, firstName: true, lastName: true } },
  enrollment: { select: { id: true, classId: true } },
};

/**
 * Inscriptions are applications for NEW students. They hold applicant data until
 * VALIDATION, which atomically creates the Student + niveau-level Enrollment.
 * Scoped to the active établissement (`scope`). See module_03 plan.
 */
export const inscriptionService = {
  async list(scope, { status, type, levelId, academicYearId } = {}) {
    return prisma.inscription.findMany({
      where: {
        schoolId: scope,
        ...(status ? { status } : {}),
        ...(type ? { type } : {}),
        ...(levelId ? { levelId } : {}),
        ...(academicYearId ? { academicYearId } : {}),
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      include: INCLUDE,
    });
  },

  async getById(scope, id) {
    const ins = await prisma.inscription.findUnique({ where: { id }, include: INCLUDE });
    if (!ins) throw new NotFoundError('Inscription not found');
    if (ins.schoolId !== scope) {
      throw new ForbiddenError('Inscription belongs to another établissement');
    }
    return ins;
  },

  async create(scope, data) {
    const { levelId, academicYearId, preinscriptionId, ...rest } = data;
    await assertLevelAndYear(scope, levelId, academicYearId);
    if (preinscriptionId) await assertPreinscriptionInScope(scope, preinscriptionId);

    return prisma.inscription.create({
      data: {
        ...rest,
        levelId,
        academicYearId,
        schoolId: scope,
        preinscriptionId: preinscriptionId ?? null,
        status: INSCRIPTION_STATUS.PENDING,
      },
      include: INCLUDE,
    });
  },

  async update(scope, id, data) {
    const ins = await this.getById(scope, id);
    if (ins.status !== INSCRIPTION_STATUS.PENDING) {
      throw new ConflictError('Only a pending inscription can be edited');
    }
    // If level/year are being changed, re-validate them.
    if (data.levelId || data.academicYearId) {
      await assertLevelAndYear(
        scope,
        data.levelId ?? ins.levelId,
        data.academicYearId ?? ins.academicYearId
      );
    }
    return prisma.inscription.update({ where: { id }, data, include: INCLUDE });
  },

  /**
   * VALIDATE — the gate. In one transaction, create the niveau-level Enrollment
   * (classId = NULL) and mark the inscription validated. Forks on `type`:
   *   - "new"           -> also create the Student from the applicant data.
   *   - "reinscription" -> the student already exists (studentId set at creation).
   */
  async validate(scope, id) {
    const ins = await this.getById(scope, id);
    if (ins.status !== INSCRIPTION_STATUS.PENDING) {
      throw new ConflictError(`Inscription is already ${ins.status}`);
    }
    if (ins.type === INSCRIPTION_TYPE.REINSCRIPTION && !ins.studentId) {
      throw new ConflictError('Réinscription is missing its student link');
    }

    return prisma.$transaction(async (tx) => {
      // For a new student, create them now; for a réinscription, reuse the link.
      let studentId = ins.studentId;
      if (ins.type !== INSCRIPTION_TYPE.REINSCRIPTION) {
        const student = await tx.student.create({
          data: {
            schoolId: scope,
            firstName: ins.firstName,
            lastName: ins.lastName,
            dateOfBirth: ins.dateOfBirth,
            gender: ins.gender,
            masarCode: ins.masarCode,
          },
        });
        studentId = student.id;
      }

      const enrollment = await tx.enrollment.create({
        data: {
          studentId,
          levelId: ins.levelId,
          academicYearId: ins.academicYearId,
          classId: null,
          status: ENROLLMENT_STATUS.ACTIVE,
        },
      });

      const updated = await tx.inscription.update({
        where: { id },
        data: {
          status: INSCRIPTION_STATUS.VALIDATED,
          studentId,
          enrollmentId: enrollment.id,
        },
        include: INCLUDE,
      });

      // If this came from a préinscription, mark it converted.
      if (ins.preinscriptionId) {
        await tx.preinscription.update({
          where: { id: ins.preinscriptionId },
          data: { status: PREINSCRIPTION_STATUS.CONVERTED },
        });
      }

      return updated;
    });
  },

  async reject(scope, id) {
    const ins = await this.getById(scope, id);
    if (ins.status !== INSCRIPTION_STATUS.PENDING) {
      throw new ConflictError(`Inscription is already ${ins.status}`);
    }
    return prisma.inscription.update({
      where: { id },
      data: { status: INSCRIPTION_STATUS.REJECTED },
      include: INCLUDE,
    });
  },

  async remove(scope, id) {
    const ins = await this.getById(scope, id);
    if (ins.status === INSCRIPTION_STATUS.VALIDATED) {
      throw new ConflictError(
        'A validated inscription cannot be deleted; manage the student/enrollment instead'
      );
    }
    await prisma.inscription.delete({ where: { id } });
  },
};

async function assertLevelAndYear(scope, levelId, academicYearId) {
  const [level, year] = await Promise.all([
    prisma.level.findUnique({ where: { id: levelId } }),
    prisma.academicYear.findUnique({ where: { id: academicYearId } }),
  ]);
  if (!level) throw new BadRequestError('Referenced level does not exist');
  if (!year) throw new BadRequestError('Referenced academic year does not exist');
  if (year.schoolId !== scope) {
    throw new BadRequestError('Academic year does not belong to this établissement');
  }
}

async function assertPreinscriptionInScope(scope, preinscriptionId) {
  const pre = await prisma.preinscription.findUnique({ where: { id: preinscriptionId } });
  if (!pre) throw new BadRequestError('Referenced préinscription does not exist');
  if (pre.schoolId !== scope) {
    throw new ForbiddenError('Préinscription belongs to another établissement');
  }
}
