import { z } from 'zod';
import { ABSENCE_CODES } from '@boti/core/appel';

/**
 * L'appel — ce que le serveur accepte.
 *
 * ------------------------------------------------------------------------
 * UNE DATE EST « AAAA-MM-JJ », ET RIEN D'AUTRE.
 * ------------------------------------------------------------------------
 *
 * `new Date('2026-09-12')` donne le 11 à 23 h UTC dans la moitié des fuseaux.
 * L'unicité `(cours, date)` ne tiendrait plus, la même séance recevrait deux
 * feuilles, et les absences atterriraient le mauvais jour — invisiblement,
 * jusqu'au conseil de classe. Le format est donc imposé ici, et le service
 * épingle ensuite à minuit UTC avec le `toDay()` partagé.
 */
const jour = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Une date au format AAAA-MM-JJ est attendue');

export const feuilleQuery = z.object({
  coursId: z.string().min(1),
  date: jour,
});

export const enregistrerSchema = z
  .object({
    coursId: z.string().min(1),
    date: jour,
    entries: z
      .array(
        z
          .object({
            studentId: z.string().min(1),
            kind: z.enum(ABSENCE_CODES),
            // Les minutes n'ont de sens que pour un retard ; le service les
            // ignore pour une absence plutôt que de refuser, parce qu'un écran
            // qui bascule « retard » en « absent » laisse la valeur derrière.
            minutes: z.coerce.number().int().min(0).max(600).optional().nullable(),
            note: z.string().max(500).optional().nullable(),
          })
          .strict()
      )
      .default([]),
    note: z.string().max(1000).optional().nullable(),
  })
  .strict();

export const seancesQuery = z.object({
  date: jour,
  academicYearId: z.string().min(1),
  employeeId: z.string().min(1).optional(),
  classId: z.string().min(1).optional(),
});

export const manquantesQuery = z.object({
  from: jour,
  to: jour,
  academicYearId: z.string().min(1),
  employeeId: z.string().min(1).optional(),
});

export const lignesQuery = z.object({
  from: jour.optional(),
  to: jour.optional(),
  classId: z.string().min(1).optional(),
  academicYearId: z.string().min(1).optional(),
  // « non justifiées seulement » est LE filtre du responsable pédagogique.
  justified: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  take: z.coerce.number().int().min(1).max(200).optional(),
  cursor: z.string().min(1).optional(),
});

export const suiviEleveQuery = z.object({
  studentId: z.string().min(1),
  from: jour.optional(),
  to: jour.optional(),
});

export const justifierSchema = z
  .object({
    justified: z.boolean(),
    note: z.string().max(1000).optional().nullable(),
  })
  .strict();

export const demandeSchema = z
  .object({
    reason: z.string().min(3).max(1000),
  })
  .strict();

export const decisionSchema = z
  .object({
    state: z.enum(['accepted', 'refused']),
    note: z.string().max(1000).optional().nullable(),
  })
  .strict();

export const demandesQuery = z.object({
  state: z.enum(['pending', 'accepted', 'refused']).optional(),
  take: z.coerce.number().int().min(1).max(200).optional(),
  cursor: z.string().min(1).optional(),
});
