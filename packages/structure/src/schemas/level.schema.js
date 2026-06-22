import { z } from 'zod';

export const createLevelSchema = z.object({
  cycle: z.string().min(1).max(40), // "Préscolaire", "Primaire", "Collège", "Lycée"
  labelFr: z.string().min(1).max(80),
  labelAr: z.string().max(80).optional().nullable(),
  labelMassar: z.string().max(80).optional().nullable(),
  order: z.number().int().min(0),
});

export const updateLevelSchema = createLevelSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field is required' }
);
