import { z } from 'zod';

export const DOCUMENT_CATEGORIES = ['inscription', 'sortie'];

/**
 * Les conditions qui peuvent RÉTRÉCIR une obligation.
 *
 * `null` = l'obligation vaut pour tout le monde. Une valeur ci-dessous la
 * réserve à une partie des dossiers. Une condition n'a jamais l'effet inverse :
 * elle ne rend pas obligatoire une pièce que l'école a laissée facultative.
 */
export const DOCUMENT_CONDITIONS = ['previous_school'];

export const createDocumentTypeSchema = z.object({
  name: z.string().min(1).max(120),
  category: z.enum(DOCUMENT_CATEGORIES).optional(),
  required: z.boolean().optional(),
  // Chaîne vide acceptée et ramenée à null : les formulaires envoient '' quand
  // on repasse de « seulement si… » à « toujours ».
  requiredIf: z
    .union([z.enum(DOCUMENT_CONDITIONS), z.literal(''), z.null()])
    .optional()
    .transform((v) => (v === '' ? null : v)),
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
