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
  ROLE_LABELS,
  PERMISSION_CATALOG,
  ALL_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  isValidPermission,
  permissionsForRole,
  roleHasPermission,
  loadPermissions,
  refreshPermissions,
} from './auth/index.js';

// Request scope helpers (active établissement, membership context)
export { activeSchoolId, userContext } from './scope/index.js';

// Finance domain constants
export {
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_CODES,
  isExpenseCategory,
} from './finance/expense-categories.js';

// Object storage (MinIO)
export {
  storageClient,
  ensureBucket,
  putObject,
  getObjectStream,
  statObject,
  removeObject,
} from './storage/index.js';
