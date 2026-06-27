import { z } from 'zod';

/**
 * Create/edit a utilisateur. Password optional on edit (blank = keep).
 * No role here — a user's role is attached PER ÉTABLISSEMENT via the access
 * dialog (role X in établissement X). The backend defaults the base role.
 */
// A User is login access (optionally linked to an employee) — not a person.
// No name of its own: identity comes from the employee or the email.
export const userSchema = z.object({
  employeeId: z.string().optional(), // optional link — a user can exist standalone
  email: z.string().email('Invalid email'),
  password: z.string().min(8, 'At least 8 characters').optional().or(z.literal('')),
  isActive: z.boolean().optional(),
});
