import { z } from 'zod';

// Accept ISO date strings or full datetimes; coerce to Date for Prisma.
const dateField = z.coerce.date();

// The admin defines a year by its dates only; the label ("2025/2026") is
// auto-derived, and the lifecycle status (upcoming/active/archived) is derived
// from the dates — nothing to set by hand.
export const createAcademicYearSchema = z.object({
  // schoolId comes from the active établissement (token), not the client.
  schoolId: z.string().min(1).optional(),
  label: z.string().min(1).max(40).optional(), // auto-derived when omitted
  startDate: dateField,
  endDate: dateField,
});

export const updateAcademicYearSchema = z
  .object({
    label: z.string().min(1).max(40).optional(),
    startDate: dateField,
    endDate: dateField,
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required',
  });

export const listAcademicYearQuery = z.object({
  schoolId: z.string().min(1).optional(),
});
