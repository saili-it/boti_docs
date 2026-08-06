import { z } from 'zod';
import {
  RECOUVREMENT_ACTION_CODES,
  RECOUVREMENT_RESULT_CODES,
  RECOUVREMENT_STATE_CODES,
} from '../constants/recouvrement.js';

/**
 * Qui relancer. `asOf` + `graceDays` decide what "late" means: a month counts
 * from the first day of its own month, minus the grace. Both are parameters
 * rather than a school setting because nobody has asked for a per-école policy
 * yet, and a query parameter is the cheapest thing to promote later.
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

/** Corriger une relance : la remarque, l'issue, sa clôture. Jamais le montant. */
export const updateActionSchema = createActionSchema
  .omit({ inscriptionId: true, action: true })
  .partial()
  .extend({ action: z.enum(RECOUVREMENT_ACTION_CODES).optional() });
