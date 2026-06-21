export { default as authPlugin } from './plugin.js';
export { hashPassword, verifyPassword } from './password.js';
export {
  ROLES,
  ROLE_PERMISSIONS,
  permissionsForRole,
  roleHasPermission,
} from './rbac.js';
