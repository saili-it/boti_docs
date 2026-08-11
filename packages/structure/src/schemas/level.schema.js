import { z } from 'zod';

/**
 * Les types d'évaluation d'un niveau.
 *
 * Cinq valeurs figées par le ministère : une école ne les renomme pas et n'en
 * invente pas. Le vocabulaire vit donc EN CODE, comme les états de
 * recouvrement — une table aurait demandé un écran de paramétrage pour une
 * liste que personne ne peut modifier.
 */
export const EVALUATION_KINDS = [
  { code: 'controle_continu', label: 'Contrôle Continu' },
  { code: 'activite_integree', label: 'Activité Intégrée' },
  { code: 'examen_local', label: 'Examen Local' },
  { code: 'examen_regional', label: 'Examen Régional' },
  { code: 'examen_national', label: 'Examen National' },
];

const EVALUATION_CODES = EVALUATION_KINDS.map((k) => k.code);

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
