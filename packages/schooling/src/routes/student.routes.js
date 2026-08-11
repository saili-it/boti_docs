import { activeSchoolId } from '@boti/core';
import {
  createStudentSchema,
  updateStudentSchema,
  listStudentQuery,
  archiveStudentSchema,
  deleteStudentSchema,
  searchParentsQuery,
} from '../schemas/student.schema.js';
import { studentService } from '../services/student.service.js';
import { perimetreDeLaRequete } from '../services/perimetre.service.js';

/** CRUD for Students (Élèves) — scoped to the active établissement. */
export default async function studentRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('student:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('student:write')] };
  const canDelete = { preHandler: [fastify.authenticate, fastify.authorize('student:delete')] };

  // Un élève suit sa classe : l'enseignant voit ceux de ses classes, et
  // personne d'autre. C'est l'écart qui comptait — 800 fiches consultables
  // quand on en enseigne soixante.
  fastify.get('/', canRead, async (request) => {
    const scope = activeSchoolId(request);
    const perimetre = await perimetreDeLaRequete(request, scope);
    const query = listStudentQuery.parse(request.query);
    return { students: await studentService.list(scope, query, perimetre) };
  });

  // Search existing parents (for the "select existing parent" path in the form).
  fastify.get('/parents/search', canRead, async (request) => ({
    parents: await studentService.searchParents(activeSchoolId(request), searchParentsQuery.parse(request.query)),
  }));

  fastify.get('/:id', canRead, async (request) => {
    const scope = activeSchoolId(request);
    return {
      student: await studentService.getById(
        scope, request.params.id, await perimetreDeLaRequete(request, scope)
      ),
    };
  });

  // Full profile + scolarité + dossier link (for the detail page).
  fastify.get('/:id/detail', canRead, async (request) => {
    const scope = activeSchoolId(request);
    return {
      student: await studentService.getDetail(
        scope, request.params.id, await perimetreDeLaRequete(request, scope)
      ),
    };
  });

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

  // Archive (soft, reversible) with a motif.
  fastify.put('/:id/archive', canWrite, async (request) => {
    const { reason } = archiveStudentSchema.parse(request.body);
    return { student: await studentService.archive(activeSchoolId(request), request.params.id, reason) };
  });

  // Restore an archived student to active.
  fastify.put('/:id/restore', canWrite, async (request) => ({
    student: await studentService.restore(activeSchoolId(request), request.params.id),
  }));

  // Hard delete — removes the student permanently (requires student:delete).
  fastify.delete('/:id', canDelete, async (request, reply) => {
    const { reason } = deleteStudentSchema.parse(request.body ?? {});
    await studentService.remove(activeSchoolId(request), request.params.id, reason);
    return reply.code(204).send();
  });
}
