import { z } from 'zod';

export const createSiteSchema = z.object({
  // schoolId comes from the active établissement (token), not the client.
  schoolId: z.string().min(1).optional(),
  name: z.string().min(1).max(120),
  address: z.string().max(255).optional().nullable(),
});

export const updateSiteSchema = createSiteSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field is required' }
);

export const listSiteQuery = z.object({
  schoolId: z.string().min(1).optional(),
});
