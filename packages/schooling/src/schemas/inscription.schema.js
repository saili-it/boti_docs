import { z } from 'zod';

const INSCRIPTION_STATUSES = ['pending_validation', 'validated', 'rejected'];

// Create a NEW inscription (en attente de validation). Minimal applicant data;
// the rest is completed later. No student exists yet — created on validation.
export const createInscriptionSchema = z.object({
  levelId: z.string().min(1),
  academicYearId: z.string().min(1),
  firstName: z.string().min(1).max(80),
  lastName: z.string().min(1).max(80),
  dateOfBirth: z.coerce.date().optional().nullable(),
  gender: z.enum(['M', 'F']).optional().nullable(),
  masarCode: z.string().max(40).optional().nullable(),
  contactName: z.string().max(120).optional().nullable(),
  contactPhone: z.string().max(40).optional().nullable(),
  contactEmail: z.string().email().optional().nullable().or(z.literal('')),
  notes: z.string().max(1000).optional().nullable(),
  // Optional origin (when converting from a préinscription).
  preinscriptionId: z.string().min(1).optional().nullable(),
});

// Edit while pending (correct/complete data). Same fields, all optional.
export const updateInscriptionSchema = createInscriptionSchema
  .omit({ preinscriptionId: true })
  .partial()
  .refine((d) => Object.keys(d).length > 0, { message: 'At least one field is required' });

export const listInscriptionQuery = z.object({
  status: z.enum(INSCRIPTION_STATUSES).optional(),
  type: z.enum(['new', 'reinscription']).optional(),
  levelId: z.string().min(1).optional(),
  academicYearId: z.string().min(1).optional(),
});

export { INSCRIPTION_STATUSES };
