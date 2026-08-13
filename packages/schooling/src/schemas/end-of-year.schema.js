import { z } from 'zod';

export const boardQuery = z.object({
  fromYearId: z.string().min(1),
  toYearId: z.string().min(1).optional(),
  fromLevelId: z.string().min(1).optional(),
});

export const decideSchema = z.object({
  studentId: z.string().min(1),
  fromYearId: z.string().min(1),
  toYearId: z.string().min(1),
  decision: z.enum(['passed', 'repeat']),
  levelId: z.string().min(1),
});

export const departSchema = z.object({
  studentId: z.string().min(1),
  fromYearId: z.string().min(1),
  motif: z.string().max(300).optional().nullable(),
});

export const setExitDocSchema = z.object({
  documentTypeId: z.string().min(1),
  handedOver: z.boolean(),
});

/**
 * Confirmer un départ.
 *
 * `derogation` n'est fournie QUE pour laisser partir un élève non soldé. Le
 * motif y est obligatoire et non vide (`.trim().min(10)`) : « ok » ou un espace
 * ne documentent pas l'abandon d'une créance, et c'est la seule chose qu'on
 * relira dans six mois pour comprendre. Le DROIT, lui, se vérifie côté service
 * — un schéma ne connaît pas l'auteur de la requête.
 */
export const confirmDepartSchema = z
  .object({
    derogation: z
      .object({
        motif: z
          .string()
          .trim()
          .min(10, 'Expliquez en une phrase pourquoi la créance est abandonnée')
          .max(1000),
      })
      .optional()
      .nullable(),
  })
  .partial()
  .strict();
