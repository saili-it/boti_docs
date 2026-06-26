import {
  prisma,
  hashPassword,
  roleHasPermission,
  ConflictError,
  NotFoundError,
  BadRequestError,
  ForbiddenError,
  ROLES,
} from '@boti/core';

/** Never expose the password hash. */
const PUBLIC_SELECT = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
  isActive: true,
  schoolId: true,
  employeeId: true,
  employee: { select: { id: true, firstName: true, lastName: true } },
  createdAt: true,
};

/**
 * User (utilisateur) management, scoped to the active établissement (`scope`).
 * A user belongs to one employee (User.employeeId); an employee may have many
 * users. Listed users are those whose home école is the active one OR who are
 * attached to an employee of the active école.
 */
export const userService = {
  async list(scope) {
    return prisma.user.findMany({
      where: {
        OR: [{ schoolId: scope }, { employee: { schoolId: scope } }],
      },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      select: PUBLIC_SELECT,
    });
  },

  async getById(scope, id) {
    const user = await prisma.user.findUnique({ where: { id }, select: PUBLIC_SELECT });
    if (!user) throw new NotFoundError('User not found');
    if (user.schoolId !== scope && user.employee?.id == null) {
      throw new ForbiddenError('User belongs to another établissement');
    }
    return user;
  },

  /**
   * Create a utilisateur. The employee link is OPTIONAL — a user can exist
   * standalone. With an employee, home école = the employee's; without one,
   * home école = the active établissement.
   */
  async create(scope, data) {
    const employee = data.employeeId
      ? await assertEmployeeInScope(data.employeeId, scope)
      : null;

    if (await prisma.user.findUnique({ where: { email: data.email } })) {
      throw new ConflictError('A user with this email already exists');
    }

    const password = await hashPassword(data.password);
    const role = data.role ?? ROLES.PARENT;
    const homeSchoolId = employee ? employee.schoolId : scope;

    return prisma.user.create({
      data: {
        email: data.email,
        password,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone ?? null,
        role,
        isActive: data.isActive ?? true,
        schoolId: homeSchoolId,
        employeeId: employee ? employee.id : null,
        // Grant access: a membership in the home école with this role, so the
        // user can immediately log in and enter that établissement.
        memberships: { create: { schoolId: homeSchoolId, role } },
      },
      select: PUBLIC_SELECT,
    });
  },

  async update(scope, id, data) {
    await this.getById(scope, id);

    const patch = {};
    if (data.firstName !== undefined) patch.firstName = data.firstName;
    if (data.lastName !== undefined) patch.lastName = data.lastName;
    if (data.phone !== undefined) patch.phone = data.phone || null;
    if (data.role !== undefined) patch.role = data.role;
    if (data.isActive !== undefined) patch.isActive = data.isActive;
    if (data.password) patch.password = await hashPassword(data.password);

    if (data.employeeId !== undefined) {
      if (data.employeeId === null) {
        patch.employeeId = null; // detach
      } else {
        const employee = await assertEmployeeInScope(data.employeeId, scope);
        patch.employeeId = employee.id;
      }
    }

    if (data.email !== undefined) {
      const existing = await prisma.user.findUnique({ where: { email: data.email } });
      if (existing && existing.id !== id) {
        throw new ConflictError('A user with this email already exists');
      }
      patch.email = data.email;
    }

    return prisma.user.update({ where: { id }, data: patch, select: PUBLIC_SELECT });
  },

  async remove(scope, id) {
    await this.getById(scope, id);
    await prisma.user.delete({ where: { id } });
  },
};

async function assertEmployeeInScope(employeeId, scope) {
  if (!employeeId) throw new BadRequestError('An employee is required');
  const employee = await prisma.employee.findUnique({ where: { id: employeeId } });
  if (!employee) throw new BadRequestError('Referenced employee does not exist');
  if (employee.schoolId !== scope) {
    throw new ForbiddenError('Employee belongs to another établissement');
  }
  return employee;
}
