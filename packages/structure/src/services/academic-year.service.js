import { prisma, NotFoundError, BadRequestError, ConflictError, ForbiddenError } from '@boti/core';

const INCLUDE = {
  school: { select: { id: true, name: true } },
  _count: { select: { classes: true, enrollments: true } },
};

/** All methods are scoped to the active établissement (`scope`). */
export const academicYearService = {
  async list(scope) {
    return prisma.academicYear.findMany({
      where: { schoolId: scope },
      orderBy: { startDate: 'desc' },
      include: INCLUDE,
    });
  },

  async getById(scope, id) {
    const year = await prisma.academicYear.findUnique({ where: { id }, include: INCLUDE });
    if (!year) throw new NotFoundError('Academic year not found');
    if (year.schoolId !== scope) {
      throw new ForbiddenError('Academic year belongs to another établissement');
    }
    return year;
  },

  async create(scope, data) {
    assertDateOrder(data.startDate, data.endDate);

    if (data.isCurrent) {
      await prisma.academicYear.updateMany({
        where: { schoolId: scope, isCurrent: true },
        data: { isCurrent: false },
      });
    }
    return prisma.academicYear.create({ data: { ...data, schoolId: scope } });
  },

  async update(scope, id, data) {
    const current = await this.getById(scope, id);
    const { schoolId, ...rest } = data; // école is fixed by scope

    const start = rest.startDate ?? current.startDate;
    const end = rest.endDate ?? current.endDate;
    assertDateOrder(start, end);

    if (rest.isCurrent) {
      await prisma.academicYear.updateMany({
        where: { schoolId: scope, isCurrent: true, id: { not: id } },
        data: { isCurrent: false },
      });
    }
    return prisma.academicYear.update({ where: { id }, data: rest });
  },

  async remove(scope, id) {
    await this.getById(scope, id);
    const classes = await prisma.class.count({ where: { academicYearId: id } });
    if (classes > 0) {
      throw new ConflictError(
        `Academic year has ${classes} class(es) and cannot be deleted`
      );
    }
    await prisma.academicYear.delete({ where: { id } });
  },
};

function assertDateOrder(start, end) {
  if (new Date(start) >= new Date(end)) {
    throw new BadRequestError('startDate must be before endDate');
  }
}
