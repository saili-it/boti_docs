import { z } from 'zod';

/**
 * L'emploi du temps.
 *
 * `heure` n'accepte que « HH:MM ». Un emploi du temps est une SEMAINE TYPE : le
 * lundi de 8 h à 9 h n'a pas de date, et accepter un horodatage aurait laissé
 * passer un instant dont le fuseau déciderait du jour.
 */

const heure = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Une heure s\'écrit HH:MM');

const weekday = z.coerce.number().int().min(1).max(7);

export const classQuery = z
  .object({ classId: z.string().min(1), academicYearId: z.string().min(1) })
  .strict();

export const teacherQuery = z
  .object({ employeeId: z.string().min(1), academicYearId: z.string().min(1) })
  .strict();

export const roomQuery = z
  .object({ roomId: z.string().min(1), academicYearId: z.string().min(1) })
  .strict();

export const createCoursSchema = z
  .object({
    academicYearId: z.string().min(1),
    classId: z.string().min(1),
    uniteId: z.string().min(1),
    // ABSENT et NULL ne disent pas la même chose : absent = « reprends celui de
    // l'affectation », null = « aucun, je le nommerai plus tard ».
    employeeId: z.string().min(1).nullable().optional(),
    roomId: z.string().min(1).nullable().optional(),
    weekday,
    startTime: heure,
    endTime: heure,
    note: z.string().trim().max(200).optional().nullable(),
  })
  .strict()
  .refine((d) => d.endTime > d.startTime, {
    message: 'La fin doit suivre le début',
    path: ['endTime'],
  });

export const updateCoursSchema = z
  .object({
    employeeId: z.string().min(1).nullable().optional(),
    roomId: z.string().min(1).nullable().optional(),
    weekday: weekday.optional(),
    startTime: heure.optional(),
    endTime: heure.optional(),
    note: z.string().trim().max(200).optional().nullable(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, { message: 'Aucun champ à modifier' })
  .refine((d) => !(d.startTime && d.endTime) || d.endTime > d.startTime, {
    message: 'La fin doit suivre le début',
    path: ['endTime'],
  });

/** Éprouver un placement sans l'enregistrer — ce que fait l'écran au survol. */
export const verifierSchema = z
  .object({
    academicYearId: z.string().min(1),
    id: z.string().min(1).optional(), // le cours qu'on DÉPLACE ne se signale pas lui-même
    classId: z.string().min(1),
    uniteId: z.string().min(1).optional(),
    employeeId: z.string().min(1).nullable().optional(),
    roomId: z.string().min(1).nullable().optional(),
    weekday,
    startTime: heure,
    endTime: heure,
  })
  .strict();

/**
 * Le canevas : quels jours, de quand à quand, à quel pas.
 *
 * Le pas est borné à des valeurs qui divisent l'heure — 5, 10, 15, 20, 30, 60.
 * Un pas de 7 minutes produirait une grille dont aucune ligne ne tombe sur une
 * heure ronde, et que personne ne saurait lire.
 */
export const canevasSchema = z
  .object({
    teachingDays: z.array(weekday).min(1).max(7).optional(),
    dayStartTime: heure.optional(),
    dayEndTime: heure.optional(),
    slotMinutes: z.union([
      z.literal(5), z.literal(10), z.literal(15), z.literal(20), z.literal(30), z.literal(60),
    ]).optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, { message: 'Aucun champ à modifier' })
  .refine((d) => !(d.dayStartTime && d.dayEndTime) || d.dayEndTime > d.dayStartTime, {
    message: 'La fin de journée doit suivre le début',
    path: ['dayEndTime'],
  });
