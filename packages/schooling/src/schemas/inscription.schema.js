import { z } from 'zod';

// Single source of truth for inscription statuses: named values + derived list.
//   pending_validation -> validated (facture generated) -> completed (paid+signed,
//   student created) | rejected.
export const INSCRIPTION_STATUS = {
  PENDING: 'pending_validation',
  VALIDATED: 'validated',
  COMPLETED: 'completed',
  REJECTED: 'rejected',
};
const INSCRIPTION_STATUSES = Object.values(INSCRIPTION_STATUS);

// Inscription `type` discriminator.
export const INSCRIPTION_TYPE = { NEW: 'new', REINSCRIPTION: 'reinscription' };

// Create a NEW inscription (en attente de validation). Full applicant "infos
// personnel" + the optional services chosen. No student exists yet — it is
// created only once the facture is fully paid and signed.
export const createInscriptionSchema = z.object({
  levelId: z.string().min(1),
  academicYearId: z.string().min(1),
  firstName: z.string().min(1).max(80),
  lastName: z.string().min(1).max(80),
  firstNameAr: z.string().max(80).optional().nullable(),
  lastNameAr: z.string().max(80).optional().nullable(),
  dateOfBirth: z.coerce.date().optional().nullable(),
  birthPlace: z.string().max(120).optional().nullable(),
  gender: z.enum(['M', 'F']).optional().nullable(),
  masarCode: z.string().max(40).optional().nullable(),
  matricule: z.string().max(40).optional().nullable(),
  previousSchool: z.string().max(160).optional().nullable(),
  frenchLanguage: z.boolean().optional(),
  address: z.string().max(240).optional().nullable(),
  inscriptionDate: z.coerce.date().optional().nullable(),
  entryDate: z.coerce.date().optional().nullable(),
  contactName: z.string().max(120).optional().nullable(),
  contactPhone: z.string().max(40).optional().nullable(),
  contactEmail: z.string().email().optional().nullable().or(z.literal('')),
  notes: z.string().max(1000).optional().nullable(),
  // Chosen optionnel services (obligatoires are added automatically). A list of
  // service ids. The grille drives the price + obligatoire flag per niveau.
  serviceIds: z.array(z.string().min(1)).max(50).optional(),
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
  type: z.enum(Object.values(INSCRIPTION_TYPE)).optional(),
  levelId: z.string().min(1).optional(),
  academicYearId: z.string().min(1).optional(),
});

export { INSCRIPTION_STATUSES };
