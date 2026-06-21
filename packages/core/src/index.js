// Database
export { prisma, PrismaClient } from './db/index.js';

// Config
export { config, loadConfig } from './config/index.js';

// Errors
export {
  AppError,
  BadRequestError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
} from './errors/index.js';

// Auth
export {
  authPlugin,
  hashPassword,
  verifyPassword,
  ROLES,
  ROLE_PERMISSIONS,
  permissionsForRole,
  roleHasPermission,
} from './auth/index.js';
