import { activeSchoolId } from '@boti/core';
import {
  createPreinscriptionSchema,
  updatePreinscriptionSchema,
  acceptPreinscriptionSchema,
  listPreinscriptionQuery,
  scheduleFollowupSchema,
  recontactFollowupSchema,
  lostFollowupSchema,
} from '../schemas/preinscription.schema.js';
import { preinscriptionService } from '../services/preinscription.service.js';

/**
 * Préinscriptions (optional front-door applications). Accepting one creates an
 * Inscription. Guarded by `preinscription` perms. Scoped to the active école.
 */
export default async function preinscriptionRoutes(fastify) {
  const canRead = {
    preHandler: [fastify.authenticate, fastify.authorize('preinscription:read')],
  };
  const canWrite = {
    preHandler: [fastify.authenticate, fastify.authorize('preinscription:write')],
  };

  const clean = (b) => ({ ...b, contactEmail: b.contactEmail || null });

  fastify.get('/', canRead, async (request) => {
    const scope = activeSchoolId(request);
    const query = listPreinscriptionQuery.parse(request.query);
    return { preinscriptions: await preinscriptionService.list(scope, query) };
  });

  fastify.get('/:id', canRead, async (request) => ({
    preinscription: await preinscriptionService.getById(activeSchoolId(request), request.params.id),
  }));

  fastify.post('/', canWrite, async (request, reply) => {
    const scope = activeSchoolId(request);
    const body = createPreinscriptionSchema.parse(request.body);
    const preinscription = await preinscriptionService.create(scope, clean(body));
    return reply.code(201).send({ preinscription });
  });

  fastify.put('/:id', canWrite, async (request) => {
    const scope = activeSchoolId(request);
    const body = updatePreinscriptionSchema.parse(request.body);
    return {
      preinscription: await preinscriptionService.update(scope, request.params.id, clean(body)),
    };
  });

  // Accept → spawn an Inscription (pending_validation).
  fastify.put('/:id/accept', canWrite, async (request, reply) => {
    const scope = activeSchoolId(request);
    const { levelId } = acceptPreinscriptionSchema.parse(request.body);
    const inscription = await preinscriptionService.accept(scope, request.params.id, levelId);
    return reply.code(201).send({ inscription });
  });

  // Follow-up (commercial calls the lead and records the outcome).
  fastify.put('/:id/schedule', canWrite, async (request) => {
    const body = scheduleFollowupSchema.parse(request.body);
    return {
      preinscription: await preinscriptionService.schedule(activeSchoolId(request), request.params.id, body),
    };
  });

  fastify.put('/:id/recontact', canWrite, async (request) => {
    const body = recontactFollowupSchema.parse(request.body);
    return {
      preinscription: await preinscriptionService.recontact(activeSchoolId(request), request.params.id, body),
    };
  });

  fastify.put('/:id/lost', canWrite, async (request) => {
    const body = lostFollowupSchema.parse(request.body);
    return {
      preinscription: await preinscriptionService.markLost(activeSchoolId(request), request.params.id, body),
    };
  });

  fastify.put('/:id/reject', canWrite, async (request) => ({
    preinscription: await preinscriptionService.reject(activeSchoolId(request), request.params.id),
  }));

  fastify.delete('/:id', canWrite, async (request, reply) => {
    await preinscriptionService.remove(activeSchoolId(request), request.params.id);
    return reply.code(204).send();
  });
}
