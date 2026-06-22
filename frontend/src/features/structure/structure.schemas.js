import { z } from 'zod';

/** Validation schemas for the structure entities. */

export const groupSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  code: z.string().optional(),
  address: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
});

export const schoolSchema = z.object({
  groupId: z.string().min(1, 'Group is required'),
  name: z.string().min(1, 'Name is required'),
  address: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
});

export const siteSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  address: z.string().optional(),
});

export const levelSchema = z.object({
  cycle: z.string().min(1, 'Cycle is required'),
  labelFr: z.string().min(1, 'Label (FR) is required'),
  labelAr: z.string().optional(),
  order: z.number({ invalid_type_error: 'Order is required' }).int().min(0),
});

export const academicYearSchema = z.object({
  label: z.string().min(1, 'Label is required'),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().min(1, 'End date is required'),
  isCurrent: z.boolean().optional(),
});

export const classSchema = z.object({
  levelId: z.string().min(1, 'Level is required'),
  academicYearId: z.string().min(1, 'Academic year is required'),
  siteId: z.string().optional(),
  section: z.string().min(1, 'Section is required'),
  displayName: z.string().min(1, 'Display name is required'),
  capacity: z
    .number({ invalid_type_error: 'Capacity must be a number' })
    .int()
    .positive()
    .optional(),
});

/** Cycle options for levels (used by the Levels form). */
export const LEVEL_CYCLES = ['Préscolaire', 'Primaire', 'Collège', 'Lycée'];
