import { z } from 'zod';

const GENDERS = ['M', 'F'];

// Student lifecycle states.
export const STUDENT_STATUS = { ACTIVE: 'active', ARCHIVED: 'archived' };

// Archive requires a motif; delete accepts an optional one (audit only).
export const archiveStudentSchema = z.object({
  reason: z.string().min(1, 'Motif requis').max(300),
});
export const deleteStudentSchema = z.object({
  reason: z.string().max(300).optional().nullable(),
});

export const createStudentSchema = z.object({
  // schoolId is taken from the active établissement (token), not the client.
  firstName: z.string().min(1).max(80),
  lastName: z.string().min(1).max(80),
  dateOfBirth: z.coerce.date(),
  masarCode: z.string().max(40).optional().nullable(),
  gender: z.enum(GENDERS).optional().nullable(),
  photo: z.string().max(500).optional().nullable(),
  parentId: z.string().min(1).optional().nullable(),
});

export const updateStudentSchema = createStudentSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field is required' }
);

export const listStudentQuery = z.object({
  // Filter to students enrolled in a given niveau / classe / année (optional).
  levelId: z.string().min(1).optional(),
  academicYearId: z.string().min(1).optional(),
  classId: z.string().min(1).optional(),
  // "unassigned" -> enrolled with no class yet (classId = NULL).
  unassigned: z.coerce.boolean().optional(),
  // Lifecycle filter; defaults to active when omitted.
  status: z.enum([STUDENT_STATUS.ACTIVE, STUDENT_STATUS.ARCHIVED]).optional(),
});

export { GENDERS };
