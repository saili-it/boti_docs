import { z } from 'zod';

// A role name is a short machine slug (lowercase letters, digits, hyphen/underscore).
const roleName = z
  .string()
  .min(2)
  .max(32)
  .regex(/^[a-z][a-z0-9_-]*$/, 'Use lowercase letters, digits, "-" or "_"');

const permission = z.string().min(1);

export const createRoleSchema = z.object({
  name: roleName,
  label: z.string().min(1).max(64),
  permissions: z.array(permission).default([]),
});

export const setPermissionsSchema = z.object({
  permissions: z.array(permission),
});
