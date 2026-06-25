import { z } from 'zod';

export const createSchoolSchema = z.object({
  groupId: z.string().min(1),
  name: z.string().min(1).max(120),
  nAutorisation: z.string().max(80).optional().nullable(),
  ville: z.string().max(120).optional().nullable(),
  address: z.string().max(255).optional().nullable(),
  phone: z.string().max(40).optional().nullable(),
  email: z.string().email().optional().nullable(),
  logo: z.string().url().optional().nullable(),
});

export const updateSchoolSchema = createSchoolSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field is required' }
);

// Optional ?groupId= filter on the list endpoint.
export const listSchoolQuery = z.object({
  groupId: z.string().min(1).optional(),
});
