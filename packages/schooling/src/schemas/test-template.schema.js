import { z } from 'zod';

// A quiz template for a niveau. Questions are multiple-choice; one OR MORE
// options may be correct. The whole quiz (questions + options) is sent in one
// payload — the service replaces the set on update.

const optionSchema = z.object({
  text: z.string().min(1).max(500),
  isCorrect: z.boolean().default(false),
});

const questionSchema = z
  .object({
    text: z.string().min(1).max(1000),
    note: z.string().max(1000).optional().nullable(),
    points: z.number().positive().max(1000).default(1),
    options: z.array(optionSchema).min(2, 'Au moins 2 réponses').max(10),
  })
  .refine((q) => q.options.some((o) => o.isCorrect), {
    message: 'Chaque question doit avoir au moins une bonne réponse',
    path: ['options'],
  });

export const createTestTemplateSchema = z.object({
  levelId: z.string().min(1),
  title: z.string().min(1).max(160),
  isActive: z.boolean().default(true),
  questions: z.array(questionSchema).min(1, 'Au moins une question').max(200),
});

// Update: everything optional except that if `questions` is provided it fully
// replaces the existing set.
export const updateTestTemplateSchema = z
  .object({
    title: z.string().min(1).max(160).optional(),
    isActive: z.boolean().optional(),
    questions: z.array(questionSchema).min(1).max(200).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'At least one field is required' });

export const listTestTemplateQuery = z.object({
  levelId: z.string().min(1).optional(),
  isActive: z.coerce.boolean().optional(),
});
