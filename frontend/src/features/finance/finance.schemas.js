import { z } from 'zod';

export const bankAccountSchema = z.object({
  schoolId: z.string().min(1, 'Établissement is required'),
  banque: z.string().min(1, 'Bank is required'),
  agence: z.string().optional(),
  rib: z.string().min(1, 'RIB is required'),
});
