import { activeSchoolId } from '@boti/core';
import {
  createEnrollmentSchema,
  updateEnrollmentSchema,
  affectEnrollmentSchema,
  affectManySchema,
  listEnrollmentQuery,
} from '../schemas/enrollment.schema.js';
import { enrollmentService } from '../services/enrollment.service.js';

/**
 * Enrollments (inscriptions) — register a student into a niveau for an année.
 * Affectation (class assignment) is a separate action: PUT /:id/affect.
 * Guarded by the `enrollment` permission. Scoped to the active établissement.
 */
export default async function enrollmentRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('enrollment:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('enrollment:write')] };

  fastify.get('/', canRead, async (request) => {
    const scope = activeSchoolId(request);
    const query = listEnrollmentQuery.parse(request.query);
    return { enrollments: await enrollmentService.list(scope, query) };
  });

  fastify.get('/:id', canRead, async (request) => ({
    enrollment: await enrollmentService.getById(activeSchoolId(request), request.params.id),
  }));

  fastify.post('/', canWrite, async (request, reply) => {
    const scope = activeSchoolId(request);
    const body = createEnrollmentSchema.parse(request.body);
    const enrollment = await enrollmentService.create(scope, body);
    return reply.code(201).send({ enrollment });
  });

  fastify.put('/:id', canWrite, async (request) => {
    const scope = activeSchoolId(request);
    const body = updateEnrollmentSchema.parse(request.body);
    return { enrollment: await enrollmentService.update(scope, request.params.id, body) };
  });

  // Affectation: assign (or clear, with null) the section for one enrollment.
  fastify.put('/:id/affect', canWrite, async (request) => {
    const scope = activeSchoolId(request);
    const { classId } = affectEnrollmentSchema.parse(request.body);
    return { enrollment: await enrollmentService.affect(scope, request.params.id, classId) };
  });

  // Batch affectation: assign (or clear) one class for many enrollments at once.
  fastify.put('/affect-batch', canWrite, async (request) => {
    const scope = activeSchoolId(request);
    const { enrollmentIds, classId } = affectManySchema.parse(request.body);
    return enrollmentService.affectMany(scope, enrollmentIds, classId);
  });

  fastify.delete('/:id', canWrite, async (request, reply) => {
    await enrollmentService.remove(activeSchoolId(request), request.params.id);
    return reply.code(204).send();
  });
}
