export { default as authRoutes } from './routes/auth.routes.js';
export { authService } from './services/auth.service.js';
export { registerSchema, loginSchema, selectSchoolSchema } from './schemas/auth.schema.js';

export { default as roleRoutes } from './routes/role.routes.js';
export { roleService } from './services/role.service.js';
export { createRoleSchema, setPermissionsSchema } from './schemas/role.schema.js';

export { default as userRoutes } from './routes/user.routes.js';
export { userService } from './services/user.service.js';
export { createUserSchema, updateUserSchema } from './schemas/user.schema.js';
export { membershipService } from './services/membership.service.js';
