/**
 * Role-Based Access Control.
 *
 * Roles map to a set of permissions. Routes guard on PERMISSIONS, not roles,
 * so the role->permission mapping can evolve without touching route code.
 *
 * Permission convention: "<resource>:<action>" (e.g. "student:read").
 * "*" is a wildcard meaning "all permissions" (super admin).
 */

export const ROLES = Object.freeze({
  ADMIN: 'admin',
  DIRECTION: 'direction',
  TEACHER: 'teacher',
  ENCADRANT: 'encadrant',
  ACCOUNTANT: 'accountant',
  TRANSPORT: 'transport',
  PARENT: 'parent',
});

/** Permissions granted to each role. Extend per module as features land. */
export const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.ADMIN]: ['*'],
  [ROLES.DIRECTION]: [
    'user:read',
    'student:read',
    'student:write',
    'class:read',
    'class:write',
    'enrollment:read',
    'enrollment:write',
    'evaluation:read',
    'report:read',
  ],
  [ROLES.TEACHER]: [
    'student:read',
    'class:read',
    'evaluation:read',
    'evaluation:write',
    'attendance:read',
    'attendance:write',
  ],
  [ROLES.ENCADRANT]: [
    'student:read',
    'class:read',
    'attendance:read',
    'attendance:write',
  ],
  [ROLES.ACCOUNTANT]: [
    'student:read',
    'finance:read',
    'finance:write',
    'report:read',
  ],
  [ROLES.TRANSPORT]: ['student:read', 'transport:read', 'transport:write'],
  [ROLES.PARENT]: ['self:read'],
});

/** Resolve the flat permission list for a role (unknown role -> none). */
export function permissionsForRole(role) {
  return ROLE_PERMISSIONS[role] ?? [];
}

/** Does this role hold the given permission (honouring the "*" wildcard)? */
export function roleHasPermission(role, permission) {
  const perms = permissionsForRole(role);
  return perms.includes('*') || perms.includes(permission);
}
