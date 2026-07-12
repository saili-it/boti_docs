import { z } from 'zod';

// A guardian's relationship to the student. "tuteur" covers legal guardians and
// any responsable who is neither the father nor the mother.
export const GUARDIAN_RELATIONSHIP = {
  FATHER: 'pere',
  MOTHER: 'mere',
  GUARDIAN: 'tuteur',
};
const GUARDIAN_RELATIONSHIPS = Object.values(GUARDIAN_RELATIONSHIP);

// A tuteur linked to a student. Two ways to add one:
//  - EXISTING guardian: pass `parentId` (a sibling's parent) — no coordinates.
//  - NEW guardian: pass firstName/lastName (+ optional coords), no parentId.
// `relationship` (the type of THIS student↔parent link) is required either way.
export const createGuardianSchema = z
  .object({
    relationship: z.enum(GUARDIAN_RELATIONSHIPS),
    isPrimary: z.boolean().optional(),
    parentId: z.string().min(1).optional(),
    firstName: z.string().min(1).max(80).optional(),
    lastName: z.string().min(1).max(80).optional(),
    phone: z.string().max(40).optional().nullable(),
    email: z.string().email().max(160).optional().nullable().or(z.literal('')),
    address: z.string().max(240).optional().nullable(),
  })
  .superRefine((d, ctx) => {
    if (!d.parentId) {
      if (!d.firstName) ctx.addIssue({ path: ['firstName'], code: 'custom', message: 'Prénom requis' });
      if (!d.lastName) ctx.addIssue({ path: ['lastName'], code: 'custom', message: 'Nom requis' });
    }
  });

// Search existing guardians (Parents) to attach to a student.
export const guardianCandidateQuery = z.object({
  q: z.string().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

export const updateGuardianSchema = z
  .object({
    relationship: z.enum(GUARDIAN_RELATIONSHIPS).optional(),
    isPrimary: z.boolean().optional(),
    firstName: z.string().min(1).max(80).optional(),
    lastName: z.string().min(1).max(80).optional(),
    phone: z.string().max(40).optional().nullable(),
    email: z.string().email().max(160).optional().nullable().or(z.literal('')),
    address: z.string().max(240).optional().nullable(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'At least one field is required' });

export { GUARDIAN_RELATIONSHIPS };
