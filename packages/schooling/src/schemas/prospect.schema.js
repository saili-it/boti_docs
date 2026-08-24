import { z } from 'zod';

// "Comment avez-vous connu Jean Cocteau ?" — fixed channels + a free-text "other".
// "preinscription" tags a prospect converted from a préinscription lead.
export const PROSPECT_SOURCE = {
  FACEBOOK: 'fb',
  INSTAGRAM: 'ig',
  GOOGLE: 'google',
  RECOMMENDATION: 'reco',
  PREINSCRIPTION: 'preinscription',
  OTHER: 'other',
};
const PROSPECT_SOURCES = Object.values(PROSPECT_SOURCE);

export const ADMISSION_RESULT = { PENDING: 'pending', ADMIS: 'admis', NON_ADMIS: 'non_admis' };

// A student captured in the family file (parent + students).
const prospectStudentSchema = z.object({
  firstName: z.string().min(1).max(80),
  lastName: z.string().min(1).max(80),
  firstNameAr: z.string().max(80).optional().nullable(),
  lastNameAr: z.string().max(80).optional().nullable(),
  gender: z.enum(['M', 'F']).optional().nullable(),
  dateOfBirth: z.coerce.date().optional().nullable(),
  birthPlace: z.string().max(120).optional().nullable(),
  masarCode: z.string().max(40).optional().nullable(),
  // Ancien établissement : c'est lui qui décide si le certificat de radiation
  // figurera parmi les pièces obligatoires du dossier.
  previousSchool: z.string().max(120).optional().nullable(),
  academicYearId: z.string().min(1),
  levelId: z.string().min(1),
});

// A prospect = the family admission file: parent + one or more students, plus a
// finance-visible note. `sourceDetail` is only meaningful when source = "other".
//
// `parentProspectId` (optional): reuse an EXISTING parent. When set, the new file
// is linked to that parent's shared Parent client and the parent coordinate
// fields are copied server-side — so they may be omitted / blank here.
export const createProspectSchema = z
  .object({
    parentProspectId: z.string().min(1).optional().nullable(),
    firstName: z.string().max(80).optional(),
    lastName: z.string().max(80).optional(),
    phone: z.string().max(40).optional().nullable(),
    email: z.string().email().max(160).optional().nullable().or(z.literal('')),
    address: z.string().max(240).optional().nullable(),
    source: z.enum(PROSPECT_SOURCES).optional(),
    sourceDetail: z.string().max(160).optional().nullable(),
    note: z.string().max(1000).optional().nullable(),
    students: z.array(prospectStudentSchema).min(1, 'Au moins un élève est requis'),
  })
  // When creating a NEW parent (no parentProspectId), name + source are required.
  .refine((d) => Boolean(d.parentProspectId) || (d.firstName?.trim() && d.lastName?.trim()), {
    message: 'Nom et prénom du parent requis',
    path: ['lastName'],
  })
  .refine((d) => Boolean(d.parentProspectId) || Boolean(d.source), {
    message: 'La source est requise',
    path: ['source'],
  })
  .refine(
    (d) => Boolean(d.parentProspectId) || d.source !== PROSPECT_SOURCE.OTHER || (d.sourceDetail && d.sourceDetail.trim()),
    { message: 'Précisez la source quand « Autre » est sélectionné', path: ['sourceDetail'] }
  );

// Archive requires a motif; delete accepts an optional one (audit only) — same
// contract as the élèves (see student.schema).
export const archiveProspectSchema = z.object({
  reason: z.string().min(1, 'Motif requis').max(300),
});
export const deleteProspectSchema = z.object({
  reason: z.string().max(300).optional().nullable(),
});

export const setNoteSchema = z.object({ note: z.string().max(1000).optional().nullable() });
export const setAdmissionSchema = z.object({
  prospectStudentId: z.string().min(1),
  admissionResult: z.enum([ADMISSION_RESULT.PENDING, ADMISSION_RESULT.ADMIS, ADMISSION_RESULT.NON_ADMIS]),
});

export const updateProspectSchema = z
  .object({
    firstName: z.string().min(1).max(80).optional(),
    lastName: z.string().min(1).max(80).optional(),
    phone: z.string().max(40).optional().nullable(),
    email: z.string().email().max(160).optional().nullable().or(z.literal('')),
    address: z.string().max(240).optional().nullable(),
    source: z.enum(PROSPECT_SOURCES).optional(),
    sourceDetail: z.string().max(160).optional().nullable(),
    note: z.string().max(1000).optional().nullable(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'At least one field is required' });

export const listProspectQuery = z.object({
  source: z.enum(PROSPECT_SOURCES).optional(),
  // Derived from the students, not stored — "partiel" is a family whose
  // children have only partly been sent to finance.
  status: z.enum(['nouveau', 'partiel', 'converti']).optional(),
  // Archive is a separate axis from `status` (a converted family can be
  // archived too). Active files only unless "archived" is asked for.
  view: z.enum(['active', 'archived']).optional().default('active'),
  q: z.string().max(120).optional(),
});

export { PROSPECT_SOURCES };
