import { z } from 'zod';
import { ROLES } from '@boti/core';

const roleEnum = z.enum(Object.values(ROLES));

// A User is login access linked (optionally) to an Employee — not a person.
// No name of its own: identity comes from the employee (or the email).
export const createUserSchema = z.object({
  employeeId: z.string().min(1).optional().nullable(),
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: roleEnum.default(ROLES.PARENT), // home/default role
  isActive: z.boolean().optional(),
});

export const updateUserSchema = z
  .object({
    employeeId: z.string().min(1).nullable(), // null = detach from employee
    email: z.string().email(),
    password: z.string().min(8),
    role: roleEnum,
    isActive: z.boolean(),
  })
  .partial()
  .refine((d) => Object.keys(d).length > 0, { message: 'At least one field is required' });
