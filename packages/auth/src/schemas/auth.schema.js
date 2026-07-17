import { z } from 'zod';
import { ROLES } from '@boti/core';

const roleEnum = z.enum(Object.values(ROLES));

// Internal provisioning (POST /auth/register, INTERNAL_API_TOKEN-guarded).
// schoolId is optional: an admin is école-independent; any other role
// requires the école the membership is created in.
export const registerSchema = z
  .object({
    schoolId: z.string().min(1).optional(),
    email: z.string().email(),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    role: roleEnum.default(ROLES.PARENT),
  })
  .refine((d) => d.role === ROLES.ADMIN || Boolean(d.schoolId), {
    message: 'schoolId est requis pour un rôle non-admin',
    path: ['schoolId'],
  });

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

// Self-service password change (the user proves the current password).
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Mot de passe actuel requis'),
  newPassword: z.string().min(8, 'Le nouveau mot de passe doit faire au moins 8 caractères'),
});

export const selectSchoolSchema = z.object({
  schoolId: z.string().min(1),
});
