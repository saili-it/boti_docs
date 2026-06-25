import { z } from 'zod';

// The cohort query: who is eligible to re-enroll from one année into the next.
export const cohortQuery = z.object({
  fromYearId: z.string().min(1),
  toYearId: z.string().min(1),
  fromLevelId: z.string().min(1).optional(),
});

// Bulk create réinscriptions. Each item carries the student + their target niveau
// (promotion decision is an input — supplied by the admin / future notes module).
export const createReinscriptionsSchema = z.object({
  toYearId: z.string().min(1),
  items: z
    .array(
      z.object({
        studentId: z.string().min(1),
        levelId: z.string().min(1),
      })
    )
    .min(1)
    .max(1000),
});
