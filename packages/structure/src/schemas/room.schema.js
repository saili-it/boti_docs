import { z } from 'zod';

export const ROOM_TYPES = ['classroom', 'lab', 'gym', 'other'];

export const createRoomSchema = z.object({
  name: z.string().min(1).max(120),
  code: z.string().max(40).optional().nullable(),
  capacity: z.number().int().min(0).max(2000).optional(),
  type: z.enum(ROOM_TYPES).optional(),
  siteId: z.string().min(1).optional().nullable(),
  isActive: z.boolean().optional(),
});

export const updateRoomSchema = createRoomSchema.partial().refine(
  (d) => Object.keys(d).length > 0,
  { message: 'At least one field is required' }
);

export const listRoomQuery = z.object({
  siteId: z.string().min(1).optional(),
});
