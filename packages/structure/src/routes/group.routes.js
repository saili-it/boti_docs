import { createGroupSchema, updateGroupSchema } from '../schemas/group.schema.js';
import { groupService } from '../services/group.service.js';

/** CRUD for Groups (groupes scolaires). Mount under e.g. /api/groups. */
export default async function groupRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('group:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('group:write')] };

  fastify.get('/', canRead, async () => ({ groups: await groupService.list() }));

  fastify.get('/:id', canRead, async (request) => ({
    group: await groupService.getById(request.params.id),
  }));

  fastify.post('/', canWrite, async (request, reply) => {
    const body = createGroupSchema.parse(request.body);
    const group = await groupService.create(body);
    return reply.code(201).send({ group });
  });

  fastify.put('/:id', canWrite, async (request) => {
    const body = updateGroupSchema.parse(request.body);
    return { group: await groupService.update(request.params.id, body) };
  });

  fastify.delete('/:id', canWrite, async (request, reply) => {
    await groupService.remove(request.params.id);
    return reply.code(204).send();
  });
}
