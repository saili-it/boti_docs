import { z } from 'zod';

/**
 * La programmation pédagogique.
 *
 * Le vocabulaire des types d'évaluation n'est PAS redéclaré ici : il vit avec
 * les niveaux (`@boti/structure`), qui décident lesquels s'appliquent. Le
 * service refuse un type que le niveau n'a pas déclaré — la validation de forme
 * accepte n'importe quelle chaîne, la validation de sens appartient au service,
 * qui seul connaît le niveau visé.
 */

const coef = z.coerce.number().min(0).max(100);

export const programmationQuery = z
  .object({
    levelId: z.string().min(1),
    academicYearId: z.string().min(1),
    periodId: z.string().min(1).optional(),
  })
  .strict();

export const attachUniteSchema = z
  .object({
    levelId: z.string().min(1),
    academicYearId: z.string().min(1),
    periodId: z.string().min(1),
    uniteId: z.string().min(1),
  })
  .strict();

export const saveUniteSchema = z
  .object({
    // Le barème est un ENTIER : personne ne note sur 12,5, et accepter un
    // flottant inviterait à essayer puis à découvrir que les bulletins
    // l'arrondissent ailleurs.
    base: z.coerce.number().int().min(1).max(100).optional(),
    coefInterne: coef.optional(),
    coefMassar: coef.optional(),
    evaluations: z
      .array(
        z
          .object({
            kind: z.string().min(1).max(40),
            // Zéro est une réponse légitime — « pas d'activité intégrée ce
            // semestre-là » — à ne pas confondre avec l'absence de ligne, qui
            // veut dire « ce type n'est pas déclaré pour ce niveau ».
            nombre: z.coerce.number().int().min(0).max(50),
            coef,
          })
          .strict()
      )
      .max(10)
      .optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, { message: 'Aucun champ à modifier' });

export const saveMatiereSchema = z
  .object({
    // « Cette matière se contrôle-t-elle séparément ? » — c'est l'école qui
    // tranche, matière par matière.
    evaluee: z.boolean().optional(),
    // Un interrupteur ET une valeur, pas un coefficient à zéro : zéro et « non
    // pris en compte » se ressemblent à l'affichage mais pas au calcul, et une
    // matière désactivée doit garder sa valeur pour le jour où on la réactive.
    coefInterneActive: z.boolean().optional(),
    coefInterne: coef.optional(),
    coefMassarActive: z.boolean().optional(),
    coefMassar: coef.optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, { message: 'Aucun champ à modifier' });

/** La liste COMPLÈTE des matières, dans le nouvel ordre — jamais « monte d'un cran ». */
export const reorderMatieresSchema = z
  .object({ ids: z.array(z.string().min(1)).min(1).max(100) })
  .strict();

export const copyPeriodSchema = z
  .object({
    levelId: z.string().min(1),
    academicYearId: z.string().min(1),
    fromPeriodId: z.string().min(1),
    toPeriodId: z.string().min(1),
  })
  .strict();
