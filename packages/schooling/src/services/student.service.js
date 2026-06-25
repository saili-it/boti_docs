import { prisma, NotFoundError, ForbiddenError, BadRequestError } from '@boti/core';

const INCLUDE = {
  parent: {
    select: {
      id: true,
      user: { select: { id: true, firstName: true, lastName: true, email: true } },
    },
  },
  _count: { select: { enrollments: true } },
};

/**
 * Students are scoped to the active établissement (`scope`). A student's class
 * is NOT stored here — it lives on their Enrollment (which may be unassigned).
 */
export const studentService = {
  async list(scope, { levelId, academicYearId, unassigned } = {}) {
    // When any enrollment filter is given, constrain via the enrollments relation.
    const enrollmentFilter =
      levelId || academicYearId || unassigned
        ? {
            enrollments: {
              some: {
                ...(levelId ? { levelId } : {}),
                ...(academicYearId ? { academicYearId } : {}),
                ...(unassigned ? { classId: null } : {}),
              },
            },
          }
        : {};

    return prisma.student.findMany({
      where: { schoolId: scope, ...enrollmentFilter },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      include: INCLUDE,
    });
  },

  async getById(scope, id) {
    const student = await prisma.student.findUnique({ where: { id }, include: INCLUDE });
    if (!student) throw new NotFoundError('Student not found');
    if (student.schoolId !== scope) {
      throw new ForbiddenError('Student belongs to another établissement');
    }
    return student;
  },

  async create(scope, data) {
    if (data.parentId) await assertParentExists(data.parentId);
    return prisma.student.create({ data: { ...data, schoolId: scope }, include: INCLUDE });
  },

  async update(scope, id, data) {
    await this.getById(scope, id);
    const { schoolId, ...rest } = data; // école fixed by scope
    if (rest.parentId) await assertParentExists(rest.parentId);
    return prisma.student.update({ where: { id }, data: rest, include: INCLUDE });
  },

  async remove(scope, id) {
    await this.getById(scope, id);
    const enrollments = await prisma.enrollment.count({ where: { studentId: id } });
    if (enrollments > 0) {
      throw new BadRequestError(
        `Student has ${enrollments} enrollment(s); remove those first`
      );
    }
    await prisma.student.delete({ where: { id } });
  },
};

async function assertParentExists(parentId) {
  const parent = await prisma.parent.findUnique({ where: { id: parentId } });
  if (!parent) throw new BadRequestError('Referenced parent does not exist');
}
