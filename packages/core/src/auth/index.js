// Barrel for the auth domain. Implementation lives in the layered folders:
//   middleware/auth.plugin.js  — the Fastify auth plugin
//   services/password.service.js — password hashing
//   services/rbac.service.js     — roles, permissions, runtime cache
export { default as authPlugin } from '../middleware/auth.plugin.js';
export { hashPassword, verifyPassword } from '../services/password.service.js';
export {
  ROLES,
  ROLE_LABELS,
  PERMISSION_CATALOG,
  PERMISSION_ACTIONS,
  actionMetaFor,
  PERMISSION_SECTIONS,
  ALL_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  isValidPermission,
  permissionsForRole,
  roleHasPermission,
  loadPermissions,
  refreshPermissions,
} from '../services/rbac.service.js';
