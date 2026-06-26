import { z } from 'zod';

export const createClassSchema = z.object({
  // schoolId is taken from the active établissement (token), not the client.
  schoolId: z.string().min(1).optional(),
  levelId: z.string().min(1),
  academicYearId: z.string().min(1),
  siteId: z.string().min(1).optional().nullable(),
  section: z.string().min(1).max(40),
  displayName: z.string().min(1).max(80),
  masarTitle: z.string().max(80).optional().nullable(),
  capacity: z.number().int().positive().max(500).optional(),
});

export const updateClassSchema = createClassSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field is required' }
);

export const CLASS_STATUS = { ACTIVE: 'active', ARCHIVED: 'archived' };
export const archiveClassSchema = z.object({ reason: z.string().min(1, 'Motif requis').max(300) });
export const deleteClassSchema = z.object({ reason: z.string().max(300).optional().nullable() });

export const listClassQuery = z.object({
  schoolId: z.string().min(1).optional(),
  siteId: z.string().min(1).optional(),
  academicYearId: z.string().min(1).optional(),
  levelId: z.string().min(1).optional(),
  status: z.enum([CLASS_STATUS.ACTIVE, CLASS_STATUS.ARCHIVED]).optional(),
});
