import { z } from 'zod';
import { ROLES } from '@boti/core';

const roleEnum = z.enum(Object.values(ROLES));

export const registerSchema = z.object({
  schoolId: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  phone: z.string().optional(),
  role: roleEnum.default(ROLES.PARENT),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const selectSchoolSchema = z.object({
  schoolId: z.string().min(1),
});
