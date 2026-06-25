import { z } from 'zod';

/**
 * Create/edit a utilisateur. Password optional on edit (blank = keep).
 * No role here — a user's role is attached PER ÉTABLISSEMENT via the access
 * dialog (role X in établissement X). The backend defaults the base role.
 */
export const userSchema = z.object({
  employeeId: z.string().optional(), // optional link — a user can exist standalone
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email'),
  password: z.string().min(8, 'At least 8 characters').optional().or(z.literal('')),
  phone: z.string().optional(),
  isActive: z.boolean().optional(),
});
