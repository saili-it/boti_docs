import {
  prisma,
  roleHasPermission,
  refreshPermissions,
  invalidateUserState,
  NotFoundError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
} from '@boti/core';

/**
 * Manage a user's per-établissement memberships (which écoles they can enter
 * and the role they hold in each).
 *
 * `ctx` describes the acting admin: { userId, role, schoolId, isAdmin }.
 * Grants are limited to écoles the admin can REACH:
 *   - an admin (wildcard "*") can grant any école
 *   - otherwise, only écoles the admin is themselves a member of
 */

const SCHOOL_SELECT = { id: true, name: true, groupId: true };

function toMembership(m) {
  return { schoolId: m.schoolId, role: m.role, school: m.school };
}

/** Build the acting admin's context from the request token. */
export function adminContext(request) {
  const role = request.user?.role;
  const schoolId = request.user?.schoolId;
  return {
    userId: request.user?.sub,
    role,
    schoolId,
    isAdmin: role && schoolId ? roleHasPermission(schoolId, role, '*') : false,
  };
}

/** The set of écoles the acting admin may grant. */
async function reachableSchools(ctx) {
  if (ctx.isAdmin) {
    return prisma.school.findMany({ select: SCHOOL_SELECT, orderBy: { name: 'asc' } });
  }
  const rows = await prisma.userSchool.findMany({
    where: { userId: ctx.userId },
    select: { school: { select: SCHOOL_SELECT } },
  });
  return rows.map((r) => r.school);
}

export const membershipService = {
  /** Écoles the admin can grant (for the picker). */
  reachable: reachableSchools,

  /** A user's memberships (écoles + role each). */
  async listForUser(userId) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError('Utilisateur introuvable');
    const rows = await prisma.userSchool.findMany({
      where: { userId },
      include: { school: { select: SCHOOL_SELECT } },
      orderBy: { school: { name: 'asc' } },
    });
    return rows.map(toMembership);
  },

  /** Grant a user access to an école with a role. */
  async add(ctx, userId, { schoolId, role }) {
    await assertUserExists(userId);
    await assertRoleExists(role);
    await assertReachable(ctx, schoolId);

    const existing = await prisma.userSchool.findUnique({
      where: { userId_schoolId: { userId, schoolId } },
    });
    if (existing) {
      throw new ConflictError("L'utilisateur a déjà accès à cet établissement");
    }
    await prisma.userSchool.create({ data: { userId, schoolId, role } });
    await refreshPermissions();
    invalidateUserState(userId);
    return this.listForUser(userId);
  },

  /** Change the user's role in a école they already belong to. */
  async updateRole(ctx, userId, schoolId, role) {
    await assertRoleExists(role);
    await assertReachable(ctx, schoolId);
    const m = await prisma.userSchool.findUnique({
      where: { userId_schoolId: { userId, schoolId } },
    });
    if (!m) throw new NotFoundError('Accès introuvable');
    await prisma.userSchool.update({
      where: { userId_schoolId: { userId, schoolId } },
      data: { role },
    });
    await refreshPermissions();
    invalidateUserState(userId);
    return this.listForUser(userId);
  },

  /** Revoke a user's access to an école. */
  async remove(ctx, userId, schoolId) {
    await assertReachable(ctx, schoolId);
    const m = await prisma.userSchool.findUnique({
      where: { userId_schoolId: { userId, schoolId } },
    });
    if (!m) throw new NotFoundError('Accès introuvable');
    await prisma.userSchool.delete({
      where: { userId_schoolId: { userId, schoolId } },
    });
    await refreshPermissions();
    invalidateUserState(userId);
    return this.listForUser(userId);
  },
};

async function assertUserExists(userId) {
  const u = await prisma.user.findUnique({ where: { id: userId } });
  if (!u) throw new NotFoundError('Utilisateur introuvable');
}

async function assertRoleExists(role) {
  const r = await prisma.role.findUnique({ where: { name: role } });
  if (!r) throw new BadRequestError('Rôle inconnu');
}

async function assertReachable(ctx, schoolId) {
  if (ctx.isAdmin) {
    const exists = await prisma.school.findUnique({ where: { id: schoolId } });
    if (!exists) throw new BadRequestError("L'établissement référencé n'existe pas");
    return;
  }
  const member = await prisma.userSchool.findUnique({
    where: { userId_schoolId: { userId: ctx.userId, schoolId } },
  });
  if (!member) {
    throw new ForbiddenError("Vous ne pouvez pas accorder l'accès à cet établissement");
  }
}
