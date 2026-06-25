import { z } from 'zod';

export const createSiteSchema = z.object({
  // The établissement this site is linked to (chosen by the admin in Paramétrage).
  schoolId: z.string().min(1),
  name: z.string().min(1).max(120),
  address: z.string().max(255).optional().nullable(),
  gsm: z.string().max(40).optional().nullable(),
  email: z.string().email().optional().nullable().or(z.literal('')),
  description: z.string().max(500).optional().nullable(),
  isActive: z.boolean().optional(),
});

export const updateSiteSchema = createSiteSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field is required' }
);

export const listSiteQuery = z.object({
  schoolId: z.string().min(1).optional(),
});
