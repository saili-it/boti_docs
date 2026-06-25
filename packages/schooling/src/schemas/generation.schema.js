import { z } from 'zod';

/**
 * Class generation = bulk affectation. For a niveau + année, take the
 * enrolled-but-unassigned students and distribute them across sections,
 * creating the Class rows as needed. See module_01_foundation.md §5.2.
 */

// Preview: who would be distributed, and into how many sections.
export const previewGenerationSchema = z.object({
  levelId: z.string().min(1),
  academicYearId: z.string().min(1),
});

const sectionSchema = z.object({
  section: z.string().min(1).max(40), // label, e.g. "RED"
  displayName: z.string().min(1).max(80).optional(), // defaults to "<level> <section>"
  capacity: z.number().int().positive().max(500).optional(),
  siteId: z.string().min(1).optional().nullable(),
});

export const generateClassesSchema = z
  .object({
    levelId: z.string().min(1),
    academicYearId: z.string().min(1),
    // The sections to form. Must be at least one.
    sections: z.array(sectionSchema).min(1).max(50),
    // "balanced" -> round-robin auto-split across sections (default).
    // "manual"   -> caller supplies assignments[] (enrollmentId -> section).
    mode: z.enum(['balanced', 'manual']).default('balanced'),
    assignments: z
      .array(
        z.object({
          enrollmentId: z.string().min(1),
          section: z.string().min(1).max(40),
        })
      )
      .optional(),
    // If true, also pull in enrollments already assigned to a class (re-split).
    includeAssigned: z.boolean().default(false),
  })
  .refine((d) => d.mode !== 'manual' || (d.assignments && d.assignments.length > 0), {
    message: 'manual mode requires a non-empty assignments[]',
    path: ['assignments'],
  })
  .refine(
    (d) =>
      d.mode !== 'manual' ||
      d.assignments.every((a) => d.sections.some((s) => s.section === a.section)),
    { message: 'every assignment.section must match a declared section', path: ['assignments'] }
  );
