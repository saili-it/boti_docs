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

const nullableStr = (max) => z.string().max(max).optional().nullable();

// A parent to create inline when none is selected (all optional; created only
// when at least a name/phone is present — see student.service).
const newParentSchema = z
  .object({
    firstName: nullableStr(80),
    lastName: nullableStr(80),
    phone: nullableStr(40),
    email: z.string().email().optional().nullable().or(z.literal('')),
    address: nullableStr(300),
  })
  .optional()
  .nullable();

export const createStudentSchema = z.object({
  // schoolId is taken from the active établissement (token), not the client.
  firstName: z.string().min(1).max(80),
  lastName: z.string().min(1).max(80),
  firstNameAr: nullableStr(80),
  lastNameAr: nullableStr(80),
  dateOfBirth: z.coerce.date().optional().nullable(),
  birthPlace: nullableStr(120),
  masarCode: nullableStr(40),
  matricule: nullableStr(40),
  cin: nullableStr(40),
  gender: z.enum(GENDERS).optional().nullable(),
  email: z.string().email().optional().nullable().or(z.literal('')),
  phone: nullableStr(40),
  address: nullableStr(300),
  quartier: nullableStr(120),
  previousSchool: nullableStr(120),
  inscriptionDate: z.coerce.date().optional().nullable(),
  entryDate: z.coerce.date().optional().nullable(),
  // Note libre de la scolarité (allergie, garde alternée, consigne de sortie).
  // Longue exprès : on y écrit une phrase, pas un mot-clé.
  note: nullableStr(2000),
  photo: nullableStr(500),
  // Direct enrollment (optional): niveau + année create an Enrollment.
  academicYearId: z.string().min(1).optional().nullable(),
  levelId: z.string().min(1).optional().nullable(),
  // Parent: pick an existing one (parentId) OR create one (newParent).
  parentId: z.string().min(1).optional().nullable(),
  newParent: newParentSchema,
  relationship: z.enum(['pere', 'mere', 'tuteur']).optional().nullable(),
});

export const updateStudentSchema = createStudentSchema
  .omit({ academicYearId: true, levelId: true, newParent: true, relationship: true })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required',
  });

export const searchParentsQuery = z.object({
  q: z.string().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
});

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
