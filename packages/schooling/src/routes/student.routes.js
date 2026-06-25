import { activeSchoolId } from '@boti/core';
import {
  createStudentSchema,
  updateStudentSchema,
  listStudentQuery,
} from '../schemas/student.schema.js';
import { studentService } from '../services/student.service.js';

/** CRUD for Students (Élèves) — scoped to the active établissement. */
export default async function studentRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('student:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('student:write')] };

  fastify.get('/', canRead, async (request) => {
    const scope = activeSchoolId(request);
    const query = listStudentQuery.parse(request.query);
    return { students: await studentService.list(scope, query) };
  });

  fastify.get('/:id', canRead, async (request) => ({
    student: await studentService.getById(activeSchoolId(request), request.params.id),
  }));

  fastify.post('/', canWrite, async (request, reply) => {
    const scope = activeSchoolId(request);
    const body = createStudentSchema.parse(request.body);
    const student = await studentService.create(scope, body);
    return reply.code(201).send({ student });
  });

  fastify.put('/:id', canWrite, async (request) => {
    const scope = activeSchoolId(request);
    const body = updateStudentSchema.parse(request.body);
    return { student: await studentService.update(scope, request.params.id, body) };
  });

  fastify.delete('/:id', canWrite, async (request, reply) => {
    await studentService.remove(activeSchoolId(request), request.params.id);
    return reply.code(204).send();
  });
}
