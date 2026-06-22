import { z } from 'zod';

/** Create/edit a utilisateur. Password optional on edit (blank = keep). */
export const userSchema = z.object({
  employeeId: z.string().optional(), // optional link — a user can exist standalone
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email'),
  password: z.string().min(8, 'At least 8 characters').optional().or(z.literal('')),
  role: z.string().min(1, 'Role is required'),
  phone: z.string().optional(),
  isActive: z.boolean().optional(),
});
