import { activeSchoolId } from '@boti/core';
import {
  createAcademicYearSchema,
  updateAcademicYearSchema,
} from '../schemas/academic-year.schema.js';
import { academicYearService } from '../services/academic-year.service.js';

/** CRUD for Academic Years — scoped to the active établissement. */
export default async function academicYearRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('academicYear:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('academicYear:write')] };

  fastify.get('/', canRead, async (request) => ({
    academicYears: await academicYearService.list(activeSchoolId(request)),
  }));

  fastify.get('/:id', canRead, async (request) => ({
    academicYear: await academicYearService.getById(activeSchoolId(request), request.params.id),
  }));

  fastify.post('/', canWrite, async (request, reply) => {
    const scope = activeSchoolId(request);
    const body = createAcademicYearSchema.parse(request.body);
    const academicYear = await academicYearService.create(scope, body);
    return reply.code(201).send({ academicYear });
  });

  fastify.put('/:id', canWrite, async (request) => {
    const scope = activeSchoolId(request);
    const body = updateAcademicYearSchema.parse(request.body);
    return { academicYear: await academicYearService.update(scope, request.params.id, body) };
  });

  fastify.delete('/:id', canWrite, async (request, reply) => {
    await academicYearService.remove(activeSchoolId(request), request.params.id);
    return reply.code(204).send();
  });

  // Re-open an archived année (temporarily writable) / re-lock it.
  fastify.put('/:id/reopen', canWrite, async (request) => ({
    academicYear: await academicYearService.reopen(activeSchoolId(request), request.params.id),
  }));

  fastify.put('/:id/relock', canWrite, async (request) => ({
    academicYear: await academicYearService.relock(activeSchoolId(request), request.params.id),
  }));
}
