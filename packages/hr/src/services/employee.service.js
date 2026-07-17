import { prisma, NotFoundError, ForbiddenError, BadRequestError, ConflictError } from '@boti/core';
import { EMPLOYEE_STATUS } from '../schemas/employee.schema.js';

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
  async list(scope, { status } = {}) {
    const statusFilter = status ? { status } : { status: EMPLOYEE_STATUS.ACTIVE };
    return prisma.employee.findMany({
      where: { schoolId: scope, ...statusFilter },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      include: INCLUDE,
    });
  },

  async getById(scope, id) {
    const emp = await prisma.employee.findUnique({ where: { id }, include: INCLUDE });
    if (!emp) throw new NotFoundError('Employé introuvable');
    if (emp.schoolId !== scope) {
      throw new ForbiddenError("L'employé appartient à un autre établissement");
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

  /** Archive an employee (soft, reversible) with a motif. */
  async archive(scope, id, reason) {
    const emp = await this.getById(scope, id);
    if (emp.status === EMPLOYEE_STATUS.ARCHIVED) {
      throw new BadRequestError("L'employé est déjà archivé");
    }
    return prisma.employee.update({
      where: { id },
      data: { status: EMPLOYEE_STATUS.ARCHIVED, archiveReason: reason ?? null, archivedAt: new Date() },
      include: INCLUDE,
    });
  },

  /** Restore an archived employee to active. */
  async restore(scope, id) {
    await this.getById(scope, id);
    return prisma.employee.update({
      where: { id },
      data: { status: EMPLOYEE_STATUS.ACTIVE, archiveReason: null, archivedAt: null },
      include: INCLUDE,
    });
  },

  /**
   * Hard delete — removes the employee permanently. Reserved for records created
   * by mistake: BLOCKED once the employee has login accounts, whose identity link
   * (User.employeeId) would be SetNull'd, leaving orphaned logins that display by
   * email only. Archive (soft, reversible) is the correct path for real staff.
   * The `reason` is for the audit log.
   */
  async remove(scope, id, reason) {
    const emp = await this.getById(scope, id);
    const accounts = await prisma.user.count({ where: { employeeId: id } });
    if (accounts > 0) {
      throw new ConflictError(
        `Impossible de supprimer définitivement l'employé : il a ${accounts} compte(s) de connexion liés. ` +
          `Archivez-le plutôt pour conserver l'historique et le lien des comptes.`
      );
    }
    console.info(
      `[employee:delete] ${emp.firstName} ${emp.lastName} (${id}) dans l'école ${scope} — motif : ${reason ?? '—'}`
    );
    await prisma.employee.delete({ where: { id } });
  },
};
