import { activeSchoolId } from '@boti/core';
import {
  createClassSchema,
  updateClassSchema,
  listClassQuery,
  deleteClassSchema,
} from '../schemas/class.schema.js';
import { classService } from '../services/class.service.js';
import { perimetreDeLaRequete } from '../services/perimetre.service.js';

/** CRUD for Classes — scoped to the active établissement. */
export default async function classRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('class:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('class:write')] };
  const canDelete = { preHandler: [fastify.authenticate, fastify.authorize('class:delete')] };

  // Le PÉRIMÈTRE accompagne chaque lecture : `class:read` dit qu'on peut lire
  // des classes, il ne dit pas lesquelles. Sans `class:allClasses`, ce sont
  // celles où l'on enseigne — et aucune quand on n'enseigne nulle part.
  fastify.get('/', canRead, async (request) => {
    const scope = activeSchoolId(request);
    const query = listClassQuery.parse(request.query);
    const perimetre = await perimetreDeLaRequete(request, scope);
    return { classes: await classService.list(scope, query, perimetre), perimetre };
  });

  fastify.get('/:id', canRead, async (request) => {
    const scope = activeSchoolId(request);
    const perimetre = await perimetreDeLaRequete(request, scope);
    return { class: await classService.getById(scope, request.params.id, perimetre) };
  });

  // Class detail with its enrolled students (for the class detail page).
  fastify.get('/:id/students', canRead, async (request) => {
    const scope = activeSchoolId(request);
    const perimetre = await perimetreDeLaRequete(request, scope);
    return { class: await classService.getWithStudents(scope, request.params.id, perimetre) };
  });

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

  fastify.delete('/:id', canDelete, async (request, reply) => {
    const { reason } = deleteClassSchema.parse(request.body ?? {});
    await classService.remove(activeSchoolId(request), request.params.id, reason);
    return reply.code(204).send();
  });
}
