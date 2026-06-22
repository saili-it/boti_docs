import { z } from 'zod';
import { ROLES } from '@boti/core';

const roleEnum = z.enum(Object.values(ROLES));

export const createUserSchema = z.object({
  // Optional link to an employee. A user can exist standalone (no employee).
  employeeId: z.string().min(1).optional().nullable(),
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  phone: z.string().optional().nullable(),
  role: roleEnum.default(ROLES.PARENT), // home/default role
  isActive: z.boolean().optional(),
});

export const updateUserSchema = z
  .object({
    employeeId: z.string().min(1).nullable(), // null = detach from employee
    email: z.string().email(),
    password: z.string().min(8),
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    phone: z.string().nullable(),
    role: roleEnum,
    isActive: z.boolean(),
  })
  .partial()
  .refine((d) => Object.keys(d).length > 0, { message: 'At least one field is required' });
