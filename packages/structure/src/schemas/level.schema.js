import { z } from 'zod';

export const createLevelSchema = z.object({
  cycle: z.string().min(1).max(40), // "Préscolaire", "Primaire", "Collège", "Lycée"
  code: z.string().max(40).optional().nullable(),
  labelFr: z.string().min(1).max(80),
  labelAr: z.string().max(80).optional().nullable(),
  labelMassar: z.string().max(80).optional().nullable(),
  order: z.number().int().min(0),
  nextLevelId: z.string().min(1).optional().nullable(), // niveau a student passes to
  admissionTest: z.boolean().optional(),
  evaluationTypes: z.array(z.string().min(1).max(60)).max(20).optional(), // type d'évaluation
  isActive: z.boolean().optional(),
});

export const updateLevelSchema = createLevelSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field is required' }
);
