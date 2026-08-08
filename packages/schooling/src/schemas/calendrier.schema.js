import { z } from 'zod';

/**
 * Le calendrier de l'école.
 *
 * `jourSeul` n'accepte QUE « AAAA-MM-JJ », jamais un horodatage. C'est le
 * garde-fou le plus important de ce fichier : accepter un instant laisserait
 * passer « 2026-09-12T23:00:00Z », que le serveur rangerait au 12 et le
 * navigateur du clerc au 13 selon son fuseau. Une feuille d'appel serait alors
 * classée la veille, invisiblement, jusqu'au rapport de trimestre.
 */
const jourSeul = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Une date s\'écrit AAAA-MM-JJ, sans heure');

/** Une heure murale, telle qu'on l'écrit sur un emploi du temps. */
const heure = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Une heure s\'écrit HH:MM')
  .optional()
  .nullable();

export const HOLIDAY_KINDS = ['vacances', 'ferie', 'fermeture'];
export const CYCLES = ['Préscolaire', 'Primaire', 'Collège', 'Lycée'];

/* ----------------------------------------------------------- fermetures -- */

export const holidaysQuery = z.object({
  academicYearId: z.string().min(1).optional(),
  cycle: z.enum(CYCLES).optional(),
});

export const createHolidaySchema = z
  .object({
    academicYearId: z.string().min(1),
    title: z.string().trim().min(2).max(160),
    kind: z.enum(HOLIDAY_KINDS).default('vacances'),
    startDate: jourSeul,
    // Omise, la fermeture dure un jour. C'est le cas le plus fréquent — un
    // férié — et l'écran n'a pas à faire saisir deux fois la même date.
    endDate: jourSeul.optional(),
    cycle: z.enum(CYCLES).optional().nullable(),
  })
  .refine((d) => !d.endDate || d.endDate >= d.startDate, {
    message: 'La fin ne peut pas précéder le début',
    path: ['endDate'],
  });

export const updateHolidaySchema = z
  .object({
    title: z.string().trim().min(2).max(160).optional(),
    kind: z.enum(HOLIDAY_KINDS).optional(),
    startDate: jourSeul.optional(),
    endDate: jourSeul.optional(),
    cycle: z.enum(CYCLES).optional().nullable(),
  })
  .strict();

/* ----------------------------------------------------- rythme et séances -- */

/**
 * La grille d'un cycle : ses jours travaillés et ses séances, enregistrées d'un
 * seul geste.
 *
 * Un seul appel plutôt qu'un par séance : ajouter la 7e séance et retirer la 8e
 * est UNE décision de l'école, et deux requêtes laisseraient une grille
 * incohérente si la seconde échouait.
 */
export const saveGridSchema = z.object({
  cycle: z.enum(CYCLES),
  teachingDays: z.array(z.number().int().min(1).max(7)).min(1).max(7),
  slots: z
    .array(
      z.object({
        order: z.coerce.number().int().min(1).max(12),
        label: z.string().trim().max(60).optional().nullable(),
        startTime: heure,
        endTime: heure,
      })
    )
    .max(12),
});

/** « L'école est-elle ouverte ce jour-là ? » */
export const dayQuery = z.object({
  date: jourSeul,
  cycle: z.enum(CYCLES).optional(),
  academicYearId: z.string().min(1).optional(),
});

/** Un mois de calendrier — l'écran en peint la grille d'un seul appel. */
export const monthQuery = z.object({
  year: z.coerce.number().int().min(2000).max(2100),
  month: z.coerce.number().int().min(1).max(12),
  cycle: z.enum(CYCLES).optional(),
  academicYearId: z.string().min(1).optional(),
});
