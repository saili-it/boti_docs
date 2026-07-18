import {
  prisma,
  NotFoundError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  assertYearWritable,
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
    if (!enr) throw new NotFoundError('Inscription introuvable');
    if (enr.student.schoolId !== scope) {
      throw new ForbiddenError('Inscription appartient à un autre établissement');
    }
    // Re-fetch with the display include now that scope is verified.
    return prisma.enrollment.findUnique({ where: { id }, include: INCLUDE });
  },

  async create(scope, data) {
    const { studentId, levelId, academicYearId, classId, status } = data;
    await assertRefs(scope, { studentId, levelId, academicYearId, classId });
    await assertYearWritable(academicYearId, scope);
    try {
      return await prisma.enrollment.create({
        data: { schoolId: scope, studentId, levelId, academicYearId, classId: classId ?? null, status },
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
    await assertYearWritable(enr.academicYearId, scope);
    if (classId) {
      const cls = await assertClassInScope(scope, classId);
      // The class must be for the same niveau + année as the enrollment.
      if (cls.levelId !== enr.levelId) {
        throw new BadRequestError("La classe n'est pas pour le même niveau que l'inscription");
      }
      if (cls.academicYearId !== enr.academicYearId) {
        throw new BadRequestError("La classe n'est pas pour la même année que l'inscription");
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
    if (ids.length === 0) throw new BadRequestError('Aucune inscription fournie');

    const rows = await prisma.enrollment.findMany({
      where: { id: { in: ids } },
      include: { student: { select: { schoolId: true } } },
    });
    if (rows.length !== ids.length) {
      throw new BadRequestError("Une ou plusieurs inscriptions n'existent pas");
    }
    for (const r of rows) {
      if (r.student.schoolId !== scope) {
        throw new ForbiddenError('Une inscription appartient à un autre établissement');
      }
    }

    if (classId) {
      const cls = await assertClassInScope(scope, classId);
      for (const r of rows) {
        if (cls.levelId !== r.levelId) {
          throw new BadRequestError("Le niveau de la classe ne correspond pas à chaque inscription sélectionnée");
        }
        if (cls.academicYearId !== r.academicYearId) {
          throw new BadRequestError("L'année de la classe ne correspond pas à chaque inscription sélectionnée");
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
  if (!student) throw new BadRequestError("L'élève référencé n'existe pas");
  if (student.schoolId !== scope) {
    throw new ForbiddenError('Élève appartient à un autre établissement');
  }
  if (!level) throw new BadRequestError("Le niveau référencé n'existe pas");
  if (!year) throw new BadRequestError("L'année scolaire référencée n'existe pas");
  if (year.schoolId !== scope) {
    throw new BadRequestError("L'année scolaire n'appartient pas à cet établissement");
  }

  if (classId) {
    const cls = await assertClassInScope(scope, classId);
    if (cls.levelId !== levelId) {
      throw new BadRequestError("La classe n'est pas pour le même niveau que l'inscription");
    }
    if (cls.academicYearId !== academicYearId) {
      throw new BadRequestError("La classe n'est pas pour la même année que l'inscription");
    }
  }
}

async function assertClassInScope(scope, classId) {
  const cls = await prisma.class.findUnique({ where: { id: classId } });
  if (!cls) throw new BadRequestError("La classe référencée n'existe pas");
  if (cls.schoolId !== scope) {
    throw new ForbiddenError('Classe appartient à un autre établissement');
  }
  return cls;
}

/** A student can be enrolled at most once per niveau per année. */
function mapUniqueError(err) {
  if (err?.code === 'P2002') {
    return new ConflictError("L'élève est déjà inscrit dans ce niveau pour cette année");
  }
  return err;
}
