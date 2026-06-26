import { z } from 'zod';

// Single source of truth for enrollment statuses: named values + derived list.
export const ENROLLMENT_STATUS = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
  ARCHIVED: 'archived',
};
const ENROLLMENT_STATUSES = Object.values(ENROLLMENT_STATUS);

// Inscription: register a student into a NIVEAU for an année. No class here —
// affectation is a separate step (see module_01_foundation.md §C-critical).
export const createEnrollmentSchema = z.object({
  studentId: z.string().min(1),
  levelId: z.string().min(1),
  academicYearId: z.string().min(1),
  status: z.enum(ENROLLMENT_STATUSES).default('active'),
  // Optional: affect to a class immediately (e.g. mid-year arrival, §5.3).
  classId: z.string().min(1).optional().nullable(),
});

export const updateEnrollmentSchema = z
  .object({
    status: z.enum(ENROLLMENT_STATUSES).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'At least one field is required' });

// Affectation: set (or clear) the class for a single enrollment.
export const affectEnrollmentSchema = z.object({
  classId: z.string().min(1).nullable(),
});

// Batch affectation: assign (or clear) one class for many enrollments at once.
export const affectManySchema = z.object({
  enrollmentIds: z.array(z.string().min(1)).min(1).max(500),
  classId: z.string().min(1).nullable(),
});

export const listEnrollmentQuery = z.object({
  levelId: z.string().min(1).optional(),
  academicYearId: z.string().min(1).optional(),
  classId: z.string().min(1).optional(),
  unassigned: z.coerce.boolean().optional(), // classId IS NULL
  status: z.enum(ENROLLMENT_STATUSES).optional(),
});

export { ENROLLMENT_STATUSES };
