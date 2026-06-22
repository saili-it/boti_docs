import { z } from 'zod';

// Accept ISO date strings or full datetimes; coerce to Date for Prisma.
const dateField = z.coerce.date();

export const createAcademicYearSchema = z.object({
  // schoolId comes from the active établissement (token), not the client.
  schoolId: z.string().min(1).optional(),
  label: z.string().min(1).max(40), // "2025/2026"
  startDate: dateField,
  endDate: dateField,
  isCurrent: z.boolean().optional(),
});

export const updateAcademicYearSchema = z
  .object({
    schoolId: z.string().min(1),
    label: z.string().min(1).max(40),
    startDate: dateField,
    endDate: dateField,
    isCurrent: z.boolean(),
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required',
  });

export const listAcademicYearQuery = z.object({
  schoolId: z.string().min(1).optional(),
});
