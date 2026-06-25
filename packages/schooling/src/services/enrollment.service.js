import {
  prisma,
  NotFoundError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
} from '@boti/core';

const INCLUDE = {
  student: { select: { id: true, firstName: true, lastName: true, masarCode: true } },
  level: { select: { id: true, labelFr: true, cycle: true } },
  class: { select: { id: true, displayName: true, section: true } },
  academicYear: { select: { id: true, label: true } },
};

/**
 * Enrollments register a student into a NIVEAU for an année (classId nullable).
 * There is no schoolId column — scope is enforced via the student's école and
 * by checking every referenced row belongs to the active établissement.
 */
export const enrollmentService = {
  async list(scope, { levelId, academicYearId, classId, unassigned, status } = {}) {
    return prisma.enrollment.findMany({
      where: {
        student: { schoolId: scope },
        ...(levelId ? { levelId } : {}),
        ...(academicYearId ? { academicYearId } : {}),
        ...(classId ? { classId } : {}),
        ...(unassigned ? { classId: null } : {}),
        ...(status ? { status } : {}),
      },
      orderBy: [{ level: { order: 'asc' } }, { student: { lastName: 'asc' } }],
      include: INCLUDE,
    });
  },

  async getById(scope, id) {
    const enr = await prisma.enrollment.findUnique({
      where: { id },
      include: { ...INCLUDE, student: { select: { id: true, schoolId: true } } },
    });
    if (!enr) throw new NotFoundError('Enrollment not found');
    if (enr.student.schoolId !== scope) {
      throw new ForbiddenError('Enrollment belongs to another établissement');
    }
    // Re-fetch with the display include now that scope is verified.
    return prisma.enrollment.findUnique({ where: { id }, include: INCLUDE });
  },

  async create(scope, data) {
    const { studentId, levelId, academicYearId, classId, status } = data;
    await assertRefs(scope, { studentId, levelId, academicYearId, classId });
    try {
      return await prisma.enrollment.create({
        data: { studentId, levelId, academicYearId, classId: classId ?? null, status },
        include: INCLUDE,
      });
    } catch (err) {
      throw mapUniqueError(err);
    }
  },

  async update(scope, id, data) {
    await this.getById(scope, id);
    return prisma.enrollment.update({ where: { id }, data, include: INCLUDE });
  },

  /** Affectation: set or clear the class of a single enrollment. */
  async affect(scope, id, classId) {
    const enr = await this.getById(scope, id);
    if (classId) {
      const cls = await assertClassInScope(scope, classId);
      // The class must be for the same niveau + année as the enrollment.
      if (cls.levelId !== enr.levelId) {
        throw new BadRequestError('Class is not for the same niveau as the enrollment');
      }
      if (cls.academicYearId !== enr.academicYearId) {
        throw new BadRequestError('Class is not for the same année as the enrollment');
      }
    }
    return prisma.enrollment.update({ where: { id }, data: { classId }, include: INCLUDE });
  },

  /**
   * Batch affectation: assign one class (or clear, with null) to many
   * enrollments at once. All must be in scope and, when assigning, match the
   * class's niveau + année. Runs in a single transaction.
   */
  async affectMany(scope, enrollmentIds, classId) {
    const ids = [...new Set(enrollmentIds)];
    if (ids.length === 0) throw new BadRequestError('No enrollments given');

    const rows = await prisma.enrollment.findMany({
      where: { id: { in: ids } },
      include: { student: { select: { schoolId: true } } },
    });
    if (rows.length !== ids.length) {
      throw new BadRequestError('One or more enrollments do not exist');
    }
    for (const r of rows) {
      if (r.student.schoolId !== scope) {
        throw new ForbiddenError('An enrollment belongs to another établissement');
      }
    }

    if (classId) {
      const cls = await assertClassInScope(scope, classId);
      for (const r of rows) {
        if (cls.levelId !== r.levelId) {
          throw new BadRequestError('Class niveau does not match every selected enrollment');
        }
        if (cls.academicYearId !== r.academicYearId) {
          throw new BadRequestError('Class année does not match every selected enrollment');
        }
      }
    }

    const result = await prisma.enrollment.updateMany({
      where: { id: { in: ids } },
      data: { classId },
    });
    return { affected: result.count };
  },

  async remove(scope, id) {
    await this.getById(scope, id);
    await prisma.enrollment.delete({ where: { id } });
  },
};

/** Validate that student/level/year (and optional class) all exist and are in scope. */
async function assertRefs(scope, { studentId, levelId, academicYearId, classId }) {
  const [student, level, year] = await Promise.all([
    prisma.student.findUnique({ where: { id: studentId } }),
    prisma.level.findUnique({ where: { id: levelId } }),
    prisma.academicYear.findUnique({ where: { id: academicYearId } }),
  ]);
  if (!student) throw new BadRequestError('Referenced student does not exist');
  if (student.schoolId !== scope) {
    throw new ForbiddenError('Student belongs to another établissement');
  }
  if (!level) throw new BadRequestError('Referenced level does not exist');
  if (!year) throw new BadRequestError('Referenced academic year does not exist');
  if (year.schoolId !== scope) {
    throw new BadRequestError('Academic year does not belong to this établissement');
  }

  if (classId) {
    const cls = await assertClassInScope(scope, classId);
    if (cls.levelId !== levelId) {
      throw new BadRequestError('Class is not for the same niveau as the enrollment');
    }
    if (cls.academicYearId !== academicYearId) {
      throw new BadRequestError('Class is not for the same année as the enrollment');
    }
  }
}

async function assertClassInScope(scope, classId) {
  const cls = await prisma.class.findUnique({ where: { id: classId } });
  if (!cls) throw new BadRequestError('Referenced class does not exist');
  if (cls.schoolId !== scope) {
    throw new ForbiddenError('Class belongs to another établissement');
  }
  return cls;
}

/** A student can be enrolled at most once per niveau per année. */
function mapUniqueError(err) {
  if (err?.code === 'P2002') {
    return new ConflictError('Student is already enrolled in this niveau for this année');
  }
  return err;
}
