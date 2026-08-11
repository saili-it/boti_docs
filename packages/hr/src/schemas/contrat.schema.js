import { z } from 'zod';

/**
 * Contrats et disponibilités.
 *
 * `jourSeul` n'accepte QUE « AAAA-MM-JJ ». Un contrat n'a pas d'heure de début,
 * et accepter un horodatage laisserait passer « 2026-09-01T23:00:00Z », rangé
 * au 1er par le serveur et affiché le 2 par le navigateur d'un clerc dans un
 * autre fuseau. Même garde-fou que sur les fermetures.
 */

const jourSeul = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Une date s\'écrit AAAA-MM-JJ, sans heure');

/** Une heure murale. Une disponibilité n'a pas de date : « le lundi de 8h à 12h ». */
const heure = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Une heure s\'écrit HH:MM');

export const CONTRACT_KINDS = ['cdi', 'cdd', 'vacataire', 'stage'];

export const CONTRACT_LABELS = {
  cdi: 'CDI',
  cdd: 'CDD',
  vacataire: 'Vacataire',
  stage: 'Stage',
};

/* ------------------------------------------------------------- contrats -- */

export const createContractSchema = z
  .object({
    kind: z.enum(CONTRACT_KINDS).default('cdi'),
    startDate: jourSeul,
    endDate: jourSeul.optional().nullable(),
    // NULL et 0 ne disent PAS la même chose : NULL veut dire « on ne compte pas
    // ses heures » (un poste administratif), 0 voudrait dire « aucune heure »,
    // ce que l'emploi du temps refuserait. D'où le minimum strictement positif.
    weeklyHours: z.coerce.number().positive().max(60).optional().nullable(),
    maxHoursPerDay: z.coerce.number().positive().max(12).optional().nullable(),
    note: z.string().trim().max(500).optional().nullable(),
  })
  .strict()
  .refine((d) => !d.endDate || d.endDate >= d.startDate, {
    message: 'La fin ne peut pas précéder le début',
    path: ['endDate'],
  });

export const updateContractSchema = z
  .object({
    kind: z.enum(CONTRACT_KINDS).optional(),
    startDate: jourSeul.optional(),
    endDate: jourSeul.optional().nullable(),
    weeklyHours: z.coerce.number().positive().max(60).optional().nullable(),
    maxHoursPerDay: z.coerce.number().positive().max(12).optional().nullable(),
    note: z.string().trim().max(500).optional().nullable(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, { message: 'Aucun champ à modifier' });

/* ------------------------------------------------------- disponibilités -- */

/**
 * Les disponibilités s'enregistrent EN BLOC, pour un employé et une année.
 *
 * Un seul appel plutôt qu'un par plage : le responsable pédagogique regarde
 * l'emploi du temps que le vacataire a apporté et décide de la semaine entière
 * d'un coup. Deux requêtes séparées laisseraient une semaine à moitié saisie si
 * la seconde échouait — et une semaine à moitié saisie se lit comme une semaine
 * de restrictions, pas comme une erreur.
 */
export const saveAvailabilitySchema = z
  .object({
    academicYearId: z.string().min(1),
    slots: z
      .array(
        z
          .object({
            weekday: z.coerce.number().int().min(1).max(7),
            startTime: heure,
            endTime: heure,
            note: z.string().trim().max(120).optional().nullable(),
          })
          .strict()
          .refine((s) => s.endTime > s.startTime, {
            message: 'La fin doit suivre le début',
            path: ['endTime'],
          })
      )
      .max(60),
  })
  .strict();

export const availabilityQuery = z.object({ academicYearId: z.string().min(1).optional() }).strict();

/**
 * Les matières qu'un employé enseigne, remplacées en bloc.
 *
 * Une liste VIDE est légitime : elle veut dire « spécialité inconnue », et
 * l'employé reste alors proposé pour toutes les unités. Ne rien savoir de
 * quelqu'un ne doit pas le rendre inaffectable.
 */
export const setUnitesSchema = z
  .object({ uniteIds: z.array(z.string().min(1)).max(30) })
  .strict();
