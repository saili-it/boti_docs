import { z } from 'zod';

/**
 * La maquette horaire.
 *
 * Les heures sont un FLOTTANT, à la différence du barème d'évaluation : une
 * heure et demie de sport est banale, et forcer un entier obligerait à mentir
 * ou à saisir des minutes. Le plafond à 40 h est un garde-fou de frappe — une
 * unité à 400 h est une faute de saisie, pas une école exigeante.
 */

const heures = z.coerce.number().min(0).max(40);

export const maquetteQuery = z
  .object({
    academicYearId: z.string().min(1),
    levelId: z.string().min(1),
  })
  .strict();

export const overviewQuery = z
  .object({ academicYearId: z.string().min(1) })
  .strict();

/**
 * La grille entière, d'un seul geste.
 *
 * Une maquette est UNE décision — « voilà la répartition de l'année » — et la
 * saisir unité par unité laisserait une grille à moitié enregistrée si l'une
 * des requêtes échouait. Une grille à moitié enregistrée se lit comme une
 * grille voulue.
 */
export const saveMaquetteSchema = z
  .object({
    academicYearId: z.string().min(1),
    levelId: z.string().min(1),
    lignes: z
      .array(
        z
          .object({
            uniteId: z.string().min(1),
            heures,
            note: z.string().trim().max(200).optional().nullable(),
          })
          .strict()
      )
      .max(100),
  })
  .strict();

export const copyLevelSchema = z
  .object({
    academicYearId: z.string().min(1),
    fromLevelId: z.string().min(1),
    toLevelId: z.string().min(1),
  })
  .strict();
