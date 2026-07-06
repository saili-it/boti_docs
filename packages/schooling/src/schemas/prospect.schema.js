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

// A prospect (parent/lead) — captured at step 1 of an inscription. Reusable
// across siblings. `sourceDetail` is only meaningful when source = "other".
export const createProspectSchema = z
  .object({
    firstName: z.string().min(1).max(80),
    lastName: z.string().min(1).max(80),
    phone: z.string().max(40).optional().nullable(),
    email: z.string().email().max(160).optional().nullable().or(z.literal('')),
    address: z.string().max(240).optional().nullable(),
    source: z.enum(PROSPECT_SOURCES),
    sourceDetail: z.string().max(160).optional().nullable(),
  })
  .refine((d) => d.source !== PROSPECT_SOURCE.OTHER || (d.sourceDetail && d.sourceDetail.trim()), {
    message: 'Précisez la source quand « Autre » est sélectionné',
    path: ['sourceDetail'],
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
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'At least one field is required' });

export const listProspectQuery = z.object({
  source: z.enum(PROSPECT_SOURCES).optional(),
  q: z.string().max(120).optional(),
});

export { PROSPECT_SOURCES };
