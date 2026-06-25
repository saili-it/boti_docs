import { userContext } from '@boti/core';
import { createSiteSchema, updateSiteSchema, listSiteQuery } from '../schemas/site.schema.js';
import { siteService } from '../services/site.service.js';

/**
 * CRUD for Sites — group-level (managed in Paramétrage). A site is linked to an
 * établissement via schoolId. Reads are membership-scoped; writes pick the école.
 */
export default async function siteRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('site:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('site:write')] };

  fastify.get('/', canRead, async (request) => {
    const query = listSiteQuery.parse(request.query);
    return { sites: await siteService.list(userContext(request), query) };
  });

  fastify.get('/:id', canRead, async (request) => ({
    site: await siteService.getById(userContext(request), request.params.id),
  }));

  fastify.post('/', canWrite, async (request, reply) => {
    const body = createSiteSchema.parse(request.body);
    const site = await siteService.create(userContext(request), body);
    return reply.code(201).send({ site });
  });

  fastify.put('/:id', canWrite, async (request) => {
    const body = updateSiteSchema.parse(request.body);
    return { site: await siteService.update(userContext(request), request.params.id, body) };
  });

  fastify.delete('/:id', canWrite, async (request, reply) => {
    await siteService.remove(userContext(request), request.params.id);
    return reply.code(204).send();
  });
}
