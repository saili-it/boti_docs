import { z } from 'zod';
import { EVALUATION_KINDS, EVALUATION_KIND_CODES } from '@boti/core/evaluation';

/**
 * Les types d'évaluation d'un niveau.
 *
 * La liste vit dans `@boti/core/evaluation`, module pur : la programmation les
 * compte, le planning les date, et l'écran les propose. Réexportée ici parce
 * que c'est l'adresse que le reste du paquet connaît.
 */
export { EVALUATION_KINDS };

const EVALUATION_CODES = EVALUATION_KIND_CODES;

export const createLevelSchema = z.object({
  cycle: z.string().min(1).max(40), // "Préscolaire", "Primaire", "Collège", "Lycée"
  code: z.string().max(40).optional().nullable(),
  labelFr: z.string().min(1).max(80),
  labelAr: z.string().max(80).optional().nullable(),
  labelMassar: z.string().max(80).optional().nullable(),
  order: z.number().int().min(0),
  nextLevelId: z.string().min(1).optional().nullable(), // niveau a student passes to
  // Un tableau, parce qu'un niveau cumule : le CE1 fait du contrôle continu ET
  // de l'activité intégrée. Dédoublonné à l'enregistrement — deux fois la même
  // puce afficherait deux fois la même chose.
  evaluationKinds: z.array(z.enum(EVALUATION_CODES)).max(EVALUATION_CODES.length).optional(),
  admissionTestRequired: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const updateLevelSchema = createLevelSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field is required' }
);

/**
 * Réordonner : la liste COMPLÈTE des identifiants, dans le nouvel ordre.
 *
 * Pas « monte ce niveau d'un cran » : deux clics rapides sur la flèche
 * partiraient d'un même état et le second annulerait le premier. Envoyer
 * l'ordre entier rend l'opération idempotente — rejouer la même requête donne
 * le même résultat.
 */
export const reorderLevelsSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(200),
}).strict();
