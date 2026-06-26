import { activeSchoolId } from '@boti/core';
import {
  createClassSchema,
  updateClassSchema,
  listClassQuery,
  archiveClassSchema,
  deleteClassSchema,
} from '../schemas/class.schema.js';
import { classService } from '../services/class.service.js';

/** CRUD for Classes — scoped to the active établissement. */
export default async function classRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('class:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('class:write')] };
  const canDelete = { preHandler: [fastify.authenticate, fastify.authorize('class:delete')] };

  fastify.get('/', canRead, async (request) => {
    const scope = activeSchoolId(request);
    const query = listClassQuery.parse(request.query);
    return { classes: await classService.list(scope, query) };
  });

  fastify.get('/:id', canRead, async (request) => ({
    class: await classService.getById(activeSchoolId(request), request.params.id),
  }));

  // Class detail with its enrolled students (for the class detail page).
  fastify.get('/:id/students', canRead, async (request) => ({
    class: await classService.getWithStudents(activeSchoolId(request), request.params.id),
  }));

  fastify.post('/', canWrite, async (request, reply) => {
    const scope = activeSchoolId(request);
    const body = createClassSchema.parse(request.body);
    const created = await classService.create(scope, body);
    return reply.code(201).send({ class: created });
  });

  fastify.put('/:id', canWrite, async (request) => {
    const scope = activeSchoolId(request);
    const body = updateClassSchema.parse(request.body);
    return { class: await classService.update(scope, request.params.id, body) };
  });

  fastify.put('/:id/archive', canWrite, async (request) => {
    const { reason } = archiveClassSchema.parse(request.body);
    return { class: await classService.archive(activeSchoolId(request), request.params.id, reason) };
  });

  fastify.put('/:id/restore', canWrite, async (request) => ({
    class: await classService.restore(activeSchoolId(request), request.params.id),
  }));

  fastify.delete('/:id', canDelete, async (request, reply) => {
    const { reason } = deleteClassSchema.parse(request.body ?? {});
    await classService.remove(activeSchoolId(request), request.params.id, reason);
    return reply.code(204).send();
  });
}
