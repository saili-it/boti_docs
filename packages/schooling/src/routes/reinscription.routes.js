import { activeSchoolId } from '@boti/core';
import { cohortQuery, createReinscriptionsSchema } from '../schemas/reinscription.schema.js';
import { reinscriptionService } from '../services/reinscription.service.js';

/**
 * Réinscription (re-enrolling existing students into another année). Produces
 * `reinscription`-type inscriptions that go through the normal validation gate.
 * Guarded by `enrollment` perms (same domain as inscriptions). Scoped to école.
 */
export default async function reinscriptionRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('enrollment:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('enrollment:write')] };

  // GET /cohort?fromYearId=&toYearId=&fromLevelId= -> students eligible to re-enroll
  fastify.get('/cohort', canRead, async (request) => {
    const scope = activeSchoolId(request);
    const query = cohortQuery.parse(request.query);
    return { cohort: await reinscriptionService.cohort(scope, query) };
  });

  // POST / -> create réinscriptions (pending_validation) for the selected students
  fastify.post('/', canWrite, async (request, reply) => {
    const scope = activeSchoolId(request);
    const body = createReinscriptionsSchema.parse(request.body);
    const result = await reinscriptionService.create(scope, body);
    return reply.code(201).send(result);
  });
}
