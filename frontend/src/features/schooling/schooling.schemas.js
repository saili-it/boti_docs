import { z } from 'zod';

/** Validation schemas for the schooling entities (students, inscriptions). */

export const GENDERS = ['M', 'F'];

export const studentSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  dateOfBirth: z.string().min(1, 'Date of birth is required'),
  masarCode: z.string().optional(),
  gender: z.enum(GENDERS).optional().or(z.literal('')),
  parentId: z.string().optional(),
});

export const enrollmentSchema = z.object({
  studentId: z.string().min(1, 'Student is required'),
  levelId: z.string().min(1, 'Level is required'),
  academicYearId: z.string().min(1, 'Academic year is required'),
});
