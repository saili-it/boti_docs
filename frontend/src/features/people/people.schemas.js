import { z } from 'zod';

/**
 * Employee types (shared by the schema and the form's type select).
 * Keep in sync with the backend source of truth: packages/hr/src/schemas/employee.schema.js.
 */
export const EMPLOYEE_TYPES = ['teacher', 'admin', 'support', 'staff'];

export const employeeSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  phone: z.string().optional(),
  jobTitle: z.string().optional(),
  type: z.enum(EMPLOYEE_TYPES),
  hireDate: z.string().optional(),
  isActive: z.boolean().optional(),
});
