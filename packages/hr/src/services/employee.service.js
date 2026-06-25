import { prisma, NotFoundError, ForbiddenError } from '@boti/core';

// Show how many login accounts an employee has (an employee may have several).
const INCLUDE = {
  users: { select: { id: true, email: true, isActive: true, role: true } },
  _count: { select: { users: true } },
};

/**
 * Employees are HR records scoped to the active établissement (`scope`).
 * A user account points to its employee (User.employeeId); see the user module.
 * Roles live on the User, never on the employee.
 */
export const employeeService = {
  async list(scope) {
    return prisma.employee.findMany({
      where: { schoolId: scope },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      include: INCLUDE,
    });
  },

  async getById(scope, id) {
    const emp = await prisma.employee.findUnique({ where: { id }, include: INCLUDE });
    if (!emp) throw new NotFoundError('Employee not found');
    if (emp.schoolId !== scope) {
      throw new ForbiddenError('Employee belongs to another établissement');
    }
    return emp;
  },

  async create(scope, data) {
    return prisma.employee.create({ data: { ...data, schoolId: scope }, include: INCLUDE });
  },

  async update(scope, id, data) {
    await this.getById(scope, id);
    const { schoolId, ...rest } = data; // école fixed by scope
    return prisma.employee.update({ where: { id }, data: rest, include: INCLUDE });
  },

  async remove(scope, id) {
    await this.getById(scope, id);
    await prisma.employee.delete({ where: { id } });
  },
};
