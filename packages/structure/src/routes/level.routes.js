import { createLevelSchema, updateLevelSchema } from '../schemas/level.schema.js';
import { levelService } from '../services/level.service.js';

/** CRUD for Levels (grades/cycles). Mount under e.g. /api/levels. */
export default async function levelRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('level:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('level:write')] };

  fastify.get('/', canRead, async () => ({ levels: await levelService.list() }));

  fastify.get('/:id', canRead, async (request) => ({
    level: await levelService.getById(request.params.id),
  }));

  fastify.post('/', canWrite, async (request, reply) => {
    const body = createLevelSchema.parse(request.body);
    const level = await levelService.create(body);
    return reply.code(201).send({ level });
  });

  fastify.put('/:id', canWrite, async (request) => {
    const body = updateLevelSchema.parse(request.body);
    return { level: await levelService.update(request.params.id, body) };
  });

  fastify.delete('/:id', canWrite, async (request, reply) => {
    await levelService.remove(request.params.id);
    return reply.code(204).send();
  });
}
