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
