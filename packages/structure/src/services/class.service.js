import {
  prisma,
  NotFoundError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
} from '@boti/core';

const DETAIL_INCLUDE = {
  school: { select: { id: true, name: true } },
  level: { select: { id: true, labelFr: true, cycle: true } },
  academicYear: { select: { id: true, label: true } },
  site: { select: { id: true, name: true } },
  _count: { select: { enrollments: true } },
};

/**
 * Every method takes `scope` = the active établissement id from the token.
 * Lists are forced to that école; creates are pinned to it; get/update/delete
 * verify the row belongs to it. This is the tenant enforcement layer.
 */
export const classService = {
  async list(scope, { siteId, academicYearId, levelId } = {}) {
    return prisma.class.findMany({
      where: {
        schoolId: scope,
        ...(siteId ? { siteId } : {}),
        ...(academicYearId ? { academicYearId } : {}),
        ...(levelId ? { levelId } : {}),
      },
      orderBy: { displayName: 'asc' },
      include: DETAIL_INCLUDE,
    });
  },

  async getById(scope, id) {
    const cls = await prisma.class.findUnique({
      where: { id },
      include: DETAIL_INCLUDE,
    });
    if (!cls) throw new NotFoundError('Class not found');
    if (cls.schoolId !== scope) {
      throw new ForbiddenError('Class belongs to another établissement');
    }
    return cls;
  },

  async create(scope, data) {
    // Force the class into the active école regardless of client input.
    const payload = { ...data, schoolId: scope };
    await assertRefs(payload);
    try {
      return await prisma.class.create({ data: payload, include: DETAIL_INCLUDE });
    } catch (err) {
      throw mapUniqueError(err);
    }
  },

  async update(scope, id, data) {
    const current = await this.getById(scope, id);
    // Never allow moving a class out of the active école.
    const payload = { ...data, schoolId: scope };
    await assertRefs({ ...current, ...payload });
    try {
      return await prisma.class.update({ where: { id }, data: payload, include: DETAIL_INCLUDE });
    } catch (err) {
      throw mapUniqueError(err);
    }
  },

  async remove(scope, id) {
    await this.getById(scope, id);
    const enrollments = await prisma.enrollment.count({ where: { classId: id } });
    if (enrollments > 0) {
      throw new ConflictError(
        `Class has ${enrollments} enrollment(s) and cannot be deleted`
      );
    }
    await prisma.class.delete({ where: { id } });
  },
};

/** Verify every referenced entity exists (and that site belongs to the school). */
async function assertRefs(data) {
  const { schoolId, levelId, academicYearId, siteId } = data;

  const [school, level, year] = await Promise.all([
    prisma.school.findUnique({ where: { id: schoolId } }),
    prisma.level.findUnique({ where: { id: levelId } }),
    prisma.academicYear.findUnique({ where: { id: academicYearId } }),
  ]);
  if (!school) throw new BadRequestError('Referenced school does not exist');
  if (!level) throw new BadRequestError('Referenced level does not exist');
  if (!year) throw new BadRequestError('Referenced academic year does not exist');
  if (year.schoolId !== schoolId) {
    throw new BadRequestError('Academic year does not belong to this établissement');
  }

  if (siteId) {
    const site = await prisma.site.findUnique({ where: { id: siteId } });
    if (!site) throw new BadRequestError('Referenced site does not exist');
    if (site.schoolId !== schoolId) {
      throw new BadRequestError('Site does not belong to this établissement');
    }
  }
}

/** Turn Prisma's P2002 unique-violation into a friendly Conflict. */
function mapUniqueError(err) {
  if (err?.code === 'P2002') {
    return new ConflictError(
      'A class with this level, section and site already exists for this academic year'
    );
  }
  return err;
}
