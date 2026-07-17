import { z } from 'zod';

export const createBankAccountSchema = z.object({
  // The établissement this account is linked to (chosen in Paramétrage).
  schoolId: z.string().min(1),
  banque: z.string().min(1).max(120),
  agence: z.string().max(120).optional().nullable(),
  rib: z.string().min(1).max(60),
});

export const updateBankAccountSchema = createBankAccountSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field is required' }
);

export const listBankAccountQuery = z.object({
  schoolId: z.string().min(1).optional(),
});
