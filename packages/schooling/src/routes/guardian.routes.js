import { activeSchoolId } from '@boti/core';
import {
  createGuardianSchema,
  updateGuardianSchema,
  guardianCandidateQuery,
} from '../schemas/guardian.schema.js';
import { guardianService } from '../services/guardian.service.js';

/**
 * Tuteurs (guardians) of a student — up to 2, each with a type (père/mère/tuteur)
 * and a "principal" flag. Nested under /api/students. Guarded by `student` perms,
 * scoped to the active établissement.
 *   GET    /:studentId/guardians
 *   POST   /:studentId/guardians
 *   PUT    /:studentId/guardians/:linkId
 *   DELETE /:studentId/guardians/:linkId
 */
export default async function guardianRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('student:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('student:write')] };
  const scope = (req) => activeSchoolId(req);

  fastify.get('/:studentId/guardians', canRead, async (r) => ({
    guardians: await guardianService.listForStudent(scope(r), r.params.studentId),
  }));

  // Existing guardians (Parents) that can be attached to this student.
  fastify.get('/:studentId/guardian-candidates', canRead, async (r) => ({
    candidates: await guardianService.searchCandidates(
      scope(r),
      r.params.studentId,
      guardianCandidateQuery.parse(r.query),
    ),
  }));

  // Fratrie: other students sharing a guardian.
  fastify.get('/:studentId/siblings', canRead, async (r) => ({
    siblings: await guardianService.listSiblings(scope(r), r.params.studentId),
  }));

  fastify.post('/:studentId/guardians', canWrite, async (r, reply) =>
    reply.code(201).send({
      guardian: await guardianService.add(scope(r), r.params.studentId, createGuardianSchema.parse(r.body)),
    }));

  fastify.put('/:studentId/guardians/:linkId', canWrite, async (r) => ({
    guardian: await guardianService.update(
      scope(r),
      r.params.studentId,
      r.params.linkId,
      updateGuardianSchema.parse(r.body),
    ),
  }));

  fastify.delete('/:studentId/guardians/:linkId', canWrite, async (r, reply) => {
    await guardianService.remove(scope(r), r.params.studentId, r.params.linkId);
    return reply.code(204).send();
  });
}
