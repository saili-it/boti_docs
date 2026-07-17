import {
  prisma,
  hashPassword,
  roleHasPermission,
  ConflictError,
  NotFoundError,
  BadRequestError,
  ForbiddenError,
  ROLES,
  invalidateUserState,
} from '@boti/core';

/** Never expose the password hash. */
const PUBLIC_SELECT = {
  id: true,
  email: true,
  role: true,
  isActive: true,
  schoolId: true,
  employeeId: true,
  employee: { select: { id: true, firstName: true, lastName: true } },
  createdAt: true,
};

/** A User has no name — display from its employee, else the email local part. */
function withDisplayName(user) {
  if (!user) return user;
  const emp = user.employee;
  const name = emp ? `${emp.firstName} ${emp.lastName}`.trim() : user.email?.split('@')[0];
  return { ...user, name };
}

/**
 * User (utilisateur) management, scoped to the active établissement (`scope`).
 * A user belongs to one employee (User.employeeId); an employee may have many
 * users. Listed users are those whose home école is the active one OR who are
 * attached to an employee of the active école.
 */
export const userService = {
  async list(scope) {
    const users = await prisma.user.findMany({
      where: {
        OR: [{ schoolId: scope }, { employee: { schoolId: scope } }],
      },
      orderBy: { email: 'asc' },
      select: PUBLIC_SELECT,
    });
    return users.map(withDisplayName);
  },

  async getById(scope, id) {
    const user = await prisma.user.findUnique({ where: { id }, select: PUBLIC_SELECT });
    if (!user) throw new NotFoundError('Utilisateur introuvable');
    if (user.schoolId !== scope && user.employee?.id == null) {
      throw new ForbiddenError("L'utilisateur appartient à un autre établissement");
    }
    return withDisplayName(user);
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
      throw new ConflictError('Un utilisateur avec cet email existe déjà');
    }

    const password = await hashPassword(data.password);
    const role = data.role ?? ROLES.PARENT;
    const homeSchoolId = employee ? employee.schoolId : scope;

    const user = await prisma.user.create({
      data: {
        email: data.email,
        password,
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
    return withDisplayName(user);
  },

  async update(scope, id, data) {
    await this.getById(scope, id);

    const patch = {};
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
        throw new ConflictError('Un utilisateur avec cet email existe déjà');
      }
      patch.email = data.email;
    }

    const updated = await prisma.user.update({ where: { id }, data: patch, select: PUBLIC_SELECT });
    // Deactivation / role change must bite immediately, not after the cache TTL.
    invalidateUserState(id);
    return withDisplayName(updated);
  },

  async remove(scope, id) {
    await this.getById(scope, id);
    await prisma.user.delete({ where: { id } });
    invalidateUserState(id);
  },
};

async function assertEmployeeInScope(employeeId, scope) {
  if (!employeeId) throw new BadRequestError('Un employé est requis');
  const employee = await prisma.employee.findUnique({ where: { id: employeeId } });
  if (!employee) throw new BadRequestError("L'employé référencé n'existe pas");
  if (employee.schoolId !== scope) {
    throw new ForbiddenError("L'employé appartient à un autre établissement");
  }
  return employee;
}
