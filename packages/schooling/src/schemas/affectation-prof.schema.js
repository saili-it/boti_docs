import { z } from 'zod';

/**
 * L'affectation des professeurs aux classes.
 *
 * Aucun volume horaire n'est accepté ici, et c'est délibéré : il vient de la
 * maquette. L'accepter, même « pour information », aurait invité un client à
 * l'envoyer et fait diverger les deux sources.
 */

export const classQuery = z
  .object({
    classId: z.string().min(1),
    academicYearId: z.string().min(1),
  })
  .strict();

export const candidatesQuery = z
  .object({
    academicYearId: z.string().min(1),
    // Renseignée, elle marque les professeurs dont c'est la spécialité — elle
    // ne filtre pas : une école confie régulièrement une unité à quelqu'un dont
    // ce n'est pas le métier, et filtrer rendrait ce cas impossible.
    uniteId: z.string().min(1).optional(),
  })
  .strict();

export const teacherQuery = z
  .object({
    employeeId: z.string().min(1),
    academicYearId: z.string().min(1),
  })
  .strict();

export const overviewQuery = z
  .object({ academicYearId: z.string().min(1) })
  .strict();

export const assignSchema = z
  .object({
    classId: z.string().min(1),
    uniteId: z.string().min(1),
    employeeId: z.string().min(1),
    academicYearId: z.string().min(1),
  })
  .strict();

/** `employeeId: null` retire le titulaire. */
export const titulaireSchema = z
  .object({
    classId: z.string().min(1),
    employeeId: z.string().min(1).nullable(),
    academicYearId: z.string().min(1).optional(),
  })
  .strict();

/**
 * La règle de l'école : combien de classes au plus par professeur.
 *
 * `null` la retire. Le plafond à 20 est un garde-fou de frappe — une école qui
 * en déclare 200 s'est trompée de champ.
 */
export const regleSchema = z
  .object({
    maxClassesPerTeacher: z.coerce.number().int().min(1).max(20).nullable(),
  })
  .strict();
