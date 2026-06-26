import { z } from 'zod';

// Single source of truth for préinscription statuses: named values + derived list.
export const PREINSCRIPTION_STATUS = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected',
  CONVERTED: 'converted',
};
const PREINSCRIPTION_STATUSES = Object.values(PREINSCRIPTION_STATUS);

// An optional front-door application. Light data; levelId optional at this stage.
export const createPreinscriptionSchema = z.object({
  academicYearId: z.string().min(1),
  levelId: z.string().min(1).optional().nullable(),
  firstName: z.string().min(1).max(80),
  lastName: z.string().min(1).max(80),
  contactName: z.string().max(120).optional().nullable(),
  contactPhone: z.string().max(40).optional().nullable(),
  contactEmail: z.string().email().optional().nullable().or(z.literal('')),
  notes: z.string().max(1000).optional().nullable(),
});

export const updatePreinscriptionSchema = createPreinscriptionSchema
  .partial()
  .refine((d) => Object.keys(d).length > 0, { message: 'At least one field is required' });

// On accept, a target niveau is required (it's needed to create the inscription).
export const acceptPreinscriptionSchema = z.object({
  levelId: z.string().min(1),
});

export const listPreinscriptionQuery = z.object({
  status: z.enum(PREINSCRIPTION_STATUSES).optional(),
  academicYearId: z.string().min(1).optional(),
});

export { PREINSCRIPTION_STATUSES };
