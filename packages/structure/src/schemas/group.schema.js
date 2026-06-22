import { z } from 'zod';

const optionalEmail = z.string().email().optional().nullable();

export const createGroupSchema = z.object({
  name: z.string().min(1).max(120),
  code: z.string().min(1).max(32).optional().nullable(),
  address: z.string().max(255).optional().nullable(),
  phone: z.string().max(40).optional().nullable(),
  email: optionalEmail,
  logo: z.string().url().optional().nullable(),
});

// All fields optional on update; at least one must be present.
export const updateGroupSchema = createGroupSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field is required' }
);
