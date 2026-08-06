import { z } from 'zod';
import {
  RECOUVREMENT_ACTION_CODES,
  RECOUVREMENT_RESULT_CODES,
  RECOUVREMENT_STATE_CODES,
} from '../constants/recouvrement.js';

/**
 * Qui relancer. `asOf` + `graceDays` disent ce que « en retard » veut dire : un
 * mois compte à partir du 1er de son propre mois, moins la tolérance.
 *
 * `graceDays` est désormais FACULTATIF au sens fort : omis, le service prend la
 * politique de l'établissement (`School.paymentGraceDays`). Il reste accepté
 * pour permettre un « et sans tolérance, ça donne quoi ? » ponctuel, mais ce
 * n'est plus lui qui définit la règle — sinon deux postes affichent deux
 * chiffres d'impayés le même jour.
 */
export const arrearsQuery = z.object({
  q: z.string().max(120).optional(),
  levelId: z.string().min(1).optional(),
  academicYearId: z.string().min(1).optional(),
  asOf: z.coerce.date().optional(),
  graceDays: z.coerce.number().int().min(0).max(180).optional(),
  minAmount: z.coerce.number().min(0).optional(),
  take: z.coerce.number().int().min(1).max(500).optional(),
  skip: z.coerce.number().int().min(0).optional(),
});

/** L'agenda du jour : rappels arrivés à échéance et promesses dépassées. */
export const agendaQuery = z.object({
  asOf: z.coerce.date().optional(),
  take: z.coerce.number().int().min(1).max(500).optional(),
});

/** La politique de relance de l'établissement. */
export const recouvrementSettingsSchema = z.object({
  // 0 = exigible dès le 1er du mois. Plafonné à 60 : au-delà, ce n'est plus une
  // tolérance, c'est un mois d'échéance décalé, et il faudrait le dire ainsi.
  paymentGraceDays: z.coerce.number().int().min(0).max(60),
});

/** Le journal des relances. */
export const actionsQuery = z.object({
  q: z.string().max(120).optional(),
  action: z.enum(RECOUVREMENT_ACTION_CODES).optional(),
  result: z.enum(RECOUVREMENT_RESULT_CODES).optional(),
  state: z.enum(RECOUVREMENT_STATE_CODES).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  inscriptionId: z.string().min(1).optional(),
  take: z.coerce.number().int().min(1).max(500).optional(),
  skip: z.coerce.number().int().min(0).optional(),
});

/**
 * Une relance. `amountDue` is deliberately absent: the server computes what was
 * owed at the moment of the call, so a screen left open cannot record a stale
 * figure as history.
 */
export const createActionSchema = z.object({
  inscriptionId: z.string().min(1),
  action: z.enum(RECOUVREMENT_ACTION_CODES),
  result: z.enum(RECOUVREMENT_RESULT_CODES).optional(),
  state: z.enum(RECOUVREMENT_STATE_CODES).optional(),
  period: z.coerce.date().optional().nullable(),
  actedAt: z.coerce.date().optional(),
  remark: z.string().max(1000).optional().nullable(),
  promisedAt: z.coerce.date().optional().nullable(),
  promisedAmount: z.number().positive().max(10000000).optional().nullable(),
  nextActionAt: z.coerce.date().optional().nullable(),
  employeeId: z.string().min(1).optional().nullable(),
  collaboratorLabel: z.string().max(160).optional().nullable(),
});

/**
 * Corriger une relance : la remarque, l'issue, sa clôture. Jamais le montant.
 *
 * `.strict()` n'est pas décoratif. Le service refuse explicitement un
 * `amountDue` reçu du client — mais Zod, par défaut, SUPPRIME les clés
 * inconnues : la clé disparaissait avant d'atteindre ce refus, qui n'a donc
 * jamais pu s'exécuter. Le montant n'était pas falsifiable pour autant, il
 * était simplement ignoré en silence, et l'appelant croyait avoir réussi ce
 * qu'on voulait justement lui interdire. En strict, il reçoit un 400 qui le
 * dit, et le garde-fou du service redevient atteignable.
 */
export const updateActionSchema = createActionSchema
  .omit({ inscriptionId: true, action: true })
  .partial()
  .extend({ action: z.enum(RECOUVREMENT_ACTION_CODES).optional() })
  .strict();
