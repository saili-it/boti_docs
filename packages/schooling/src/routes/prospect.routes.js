import { activeSchoolId } from '@boti/core';
import {
  createProspectSchema,
  updateProspectSchema,
  listProspectQuery,
} from '../schemas/prospect.schema.js';
import { prospectService } from '../services/prospect.service.js';

/**
 * Prospects (leads / parents captured at step 1 of an inscription). Guarded by
 * `enrollment` perms (same as inscriptions). Scoped to the active établissement.
 */
export default async function prospectRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('enrollment:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('enrollment:write')] };
  const canDelete = { preHandler: [fastify.authenticate, fastify.authorize('enrollment:delete')] };

  fastify.get('/', canRead, async (request) => {
    const scope = activeSchoolId(request);
    const query = listProspectQuery.parse(request.query);
    return { prospects: await prospectService.list(scope, query) };
  });

  fastify.get('/:id', canRead, async (request) => ({
    prospect: await prospectService.getById(activeSchoolId(request), request.params.id),
  }));

  fastify.post('/', canWrite, async (request, reply) => {
    const scope = activeSchoolId(request);
    const body = createProspectSchema.parse(request.body);
    const prospect = await prospectService.create(scope, body);
    return reply.code(201).send({ prospect });
  });

  fastify.put('/:id', canWrite, async (request) => {
    const scope = activeSchoolId(request);
    const body = updateProspectSchema.parse(request.body);
    return { prospect: await prospectService.update(scope, request.params.id, body) };
  });

  fastify.delete('/:id', canDelete, async (request, reply) => {
    await prospectService.remove(activeSchoolId(request), request.params.id);
    return reply.code(204).send();
  });
}
