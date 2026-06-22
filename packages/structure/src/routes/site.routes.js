import { createSiteSchema, updateSiteSchema } from '../schemas/site.schema.js';
import { siteService } from '../services/site.service.js';
import { activeSchoolId } from '../lib/scope.js';

/** CRUD for Sites — scoped to the active établissement. */
export default async function siteRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('site:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('site:write')] };

  fastify.get('/', canRead, async (request) => ({
    sites: await siteService.list(activeSchoolId(request)),
  }));

  fastify.get('/:id', canRead, async (request) => ({
    site: await siteService.getById(activeSchoolId(request), request.params.id),
  }));

  fastify.post('/', canWrite, async (request, reply) => {
    const scope = activeSchoolId(request);
    const body = createSiteSchema.parse(request.body);
    const site = await siteService.create(scope, body);
    return reply.code(201).send({ site });
  });

  fastify.put('/:id', canWrite, async (request) => {
    const scope = activeSchoolId(request);
    const body = updateSiteSchema.parse(request.body);
    return { site: await siteService.update(scope, request.params.id, body) };
  });

  fastify.delete('/:id', canWrite, async (request, reply) => {
    await siteService.remove(activeSchoolId(request), request.params.id);
    return reply.code(204).send();
  });
}
