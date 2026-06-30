import { z } from 'zod';

export const DOCUMENT_CATEGORIES = ['inscription', 'sortie'];

export const createDocumentTypeSchema = z.object({
  name: z.string().min(1).max(120),
  category: z.enum(DOCUMENT_CATEGORIES).optional(),
  required: z.boolean().optional(),
  order: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

export const updateDocumentTypeSchema = createDocumentTypeSchema.partial().refine(
  (d) => Object.keys(d).length > 0,
  { message: 'At least one field is required' }
);

export const listDocumentTypeQuery = z.object({
  category: z.enum(DOCUMENT_CATEGORIES).optional(),
});
