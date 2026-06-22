import { z } from 'zod';
import { ROLES } from '@boti/core';

const roleEnum = z.enum(Object.values(ROLES));

export const addMembershipSchema = z.object({
  schoolId: z.string().min(1),
  role: roleEnum,
});

export const updateMembershipSchema = z.object({
  role: roleEnum,
});
