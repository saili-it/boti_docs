import { activeSchoolId } from '@boti/core';
import { createRoomSchema, updateRoomSchema, listRoomQuery } from '../schemas/room.schema.js';
import { roomService } from '../services/room.service.js';

/** CRUD for Salles (rooms) — scoped to the active établissement. */
export default async function roomRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('room:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('room:write')] };

  fastify.get('/', canRead, async (r) => ({
    rooms: await roomService.list(activeSchoolId(r), listRoomQuery.parse(r.query)),
  }));

  fastify.get('/:id', canRead, async (r) => ({
    room: await roomService.getById(activeSchoolId(r), r.params.id),
  }));

  fastify.post('/', canWrite, async (r, reply) => {
    const body = createRoomSchema.parse(r.body);
    return reply.code(201).send({ room: await roomService.create(activeSchoolId(r), body) });
  });

  fastify.put('/:id', canWrite, async (r) => {
    const body = updateRoomSchema.parse(r.body);
    return { room: await roomService.update(activeSchoolId(r), r.params.id, body) };
  });

  fastify.delete('/:id', canWrite, async (r, reply) => {
    await roomService.remove(activeSchoolId(r), r.params.id);
    return reply.code(204).send();
  });
}
