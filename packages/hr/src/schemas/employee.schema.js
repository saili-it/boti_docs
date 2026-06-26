import { z } from 'zod';

const EMPLOYEE_TYPES = ['teacher', 'admin', 'support', 'staff'];

export const createEmployeeSchema = z.object({
  firstName: z.string().min(1).max(80),
  lastName: z.string().min(1).max(80),
  email: z.string().email().optional().nullable().or(z.literal('')),
  phone: z.string().max(40).optional().nullable(),
  jobTitle: z.string().max(120).optional().nullable(),
  type: z.enum(EMPLOYEE_TYPES).default('staff'),
  hireDate: z.coerce.date().optional().nullable(),
  isActive: z.boolean().optional(),
});

export const updateEmployeeSchema = createEmployeeSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field is required' }
);

// Lifecycle.
export const EMPLOYEE_STATUS = { ACTIVE: 'active', ARCHIVED: 'archived' };
export const archiveEmployeeSchema = z.object({ reason: z.string().min(1, 'Motif requis').max(300) });
export const deleteEmployeeSchema = z.object({ reason: z.string().max(300).optional().nullable() });
export const listEmployeeQuery = z.object({
  status: z.enum([EMPLOYEE_STATUS.ACTIVE, EMPLOYEE_STATUS.ARCHIVED]).optional(),
});

export { EMPLOYEE_TYPES };
