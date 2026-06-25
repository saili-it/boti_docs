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
  nAutorisation: z.string().optional(),
  ville: z.string().optional(),
  address: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
});

export const siteSchema = z.object({
  schoolId: z.string().min(1, 'Établissement is required'),
  name: z.string().min(1, 'Name is required'),
  address: z.string().optional(),
  gsm: z.string().optional(),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  description: z.string().optional(),
  isActive: z.boolean().optional(),
});

export const bankAccountSchema = z.object({
  schoolId: z.string().min(1, 'Établissement is required'),
  banque: z.string().min(1, 'Bank is required'),
  agence: z.string().optional(),
  rib: z.string().min(1, 'RIB is required'),
});

export const levelSchema = z.object({
  cycle: z.string().min(1, 'Cycle is required'),
  code: z.string().optional(),
  labelFr: z.string().min(1, 'Label (FR) is required'),
  labelAr: z.string().optional(),
  order: z.number({ invalid_type_error: 'Order is required' }).int().min(0),
  nextLevelId: z.string().optional(),
  admissionTest: z.boolean().optional(),
  // The form holds this as comma-separated text; toPayload converts to an array.
  evaluationTypes: z.string().optional(),
  isActive: z.boolean().optional(),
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

// Type d'évaluation options (placeholder — Scolarité module will manage these).
export const EVALUATION_TYPES = ['Contrôle Continu', 'Activité Intégrée', 'Examen'];
