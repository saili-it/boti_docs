import { z } from 'zod';
import { GUARDIAN_RELATIONSHIPS } from './guardian.schema.js';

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

// Admission-test outcome (chosen manually after the score is shown).
export const ADMISSION_RESULT = { ADMIS: 'admis', NON_ADMIS: 'non_admis' };
// The direction's call on a non-admis applicant.
export const DIRECTION_DECISION = { ACCEPTED: 'accepted', REJECTED: 'rejected', RETEST: 'retest' };

// Set the admission result. "non_admis" then goes to the direction (see below).
export const setAdmissionSchema = z.object({
  admissionResult: z.enum(Object.values(ADMISSION_RESULT)),
});

// The direction's decision on a non-admis dossier. A rejection needs a motif; a
// retest generates a fresh test attempt/link (handled in the service).
export const directionDecisionSchema = z
  .object({
    decision: z.enum(Object.values(DIRECTION_DECISION)),
    rejectionReason: z.string().max(500).optional().nullable(),
  })
  .refine((d) => d.decision !== DIRECTION_DECISION.REJECTED || (d.rejectionReason && d.rejectionReason.trim()), {
    message: 'Un motif est requis pour rejeter',
    path: ['rejectionReason'],
  });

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
  // matricule is NOT accepted as input — it is auto-generated (MAT-YYYY-0001) on
  // validation. See inscription.service.validate + sequence.service.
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
  // The prospect (parent captured at step 1). When set, its coordinates are
  // snapshotted into the contact* fields at creation.
  prospectId: z.string().min(1).optional().nullable(),
  // Type du tuteur principal (père/mère/tuteur). Sur sign(), l'élève créé reçoit
  // un StudentGuardian primaire avec ce type (défaut 'tuteur' si absent).
  guardianRelationship: z.enum(GUARDIAN_RELATIONSHIPS).optional().nullable(),
  // Remise captured during inscription — for traçabilité. Applied as a negative
  // FactureLine on validation. Either a catalogue remise (discountId, whose
  // value/type/motif are resolved server-side) or a one-off négociée amount.
  discountId: z.string().min(1).optional().nullable(),
  discountValue: z.number().nonnegative().max(1000000).optional().nullable(),
  discountType: z.enum(['percent', 'fixed']).optional().nullable(),
  discountReason: z.string().max(160).optional().nullable(),
  discountNote: z.string().max(500).optional().nullable(),
});

// Edit while pending (correct/complete data). Same fields, all optional.
export const updateInscriptionSchema = createInscriptionSchema
  .omit({ preinscriptionId: true, prospectId: true })
  .partial()
  .refine((d) => Object.keys(d).length > 0, { message: 'At least one field is required' });

export const listInscriptionQuery = z.object({
  status: z.enum(INSCRIPTION_STATUSES).optional(),
  type: z.enum(Object.values(INSCRIPTION_TYPE)).optional(),
  levelId: z.string().min(1).optional(),
  academicYearId: z.string().min(1).optional(),
});

export { INSCRIPTION_STATUSES };
