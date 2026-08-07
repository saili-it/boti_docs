import { activeSchoolId, userContext } from '@boti/core';
import {
  createDisciplineSchema,
  updateDisciplineSchema,
  unitesQuery,
  createUniteSchema,
  updateUniteSchema,
  subjectsQuery,
  createSubjectSchema,
  updateSubjectSchema,
  assignmentsQuery,
  createAssignmentSchema,
  updateAssignmentSchema,
} from '../schemas/teaching.schema.js';
import { teachingService } from '../services/teaching.service.js';

/**
 * Référentiel pédagogique et service des enseignants.
 *
 * Gardé par `teaching:read` / `teaching:write`, une ressource distincte de
 * `class:*` : le responsable pédagogique qui bâtit le service n'a pas à créer ou
 * supprimer des classes. Le professeur, lui, a la lecture — il consulte son
 * propre service sans pouvoir s'attribuer une classe.
 *
 * Monté sous /api/teaching.
 */
export default async function teachingRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('teaching:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('teaching:write')] };
  const scope = (r) => activeSchoolId(r);

  /* --------------------------------------------------------- disciplines */

  fastify.get('/disciplines', canRead, async (r) => teachingService.listDisciplines(scope(r)));

  fastify.post('/disciplines', canWrite, async (r, reply) => {
    const discipline = await teachingService.createDiscipline(
      scope(r),
      createDisciplineSchema.parse(r.body)
    );
    return reply.code(201).send({ discipline });
  });

  fastify.put('/disciplines/:id', canWrite, async (r) => ({
    discipline: await teachingService.updateDiscipline(
      scope(r),
      r.params.id,
      updateDisciplineSchema.parse(r.body)
    ),
  }));

  fastify.delete('/disciplines/:id', canWrite, async (r, reply) => {
    await teachingService.removeDiscipline(scope(r), r.params.id);
    return reply.code(204).send();
  });

  /* -------------------------------------------------------------- unités */

  fastify.get('/unites', canRead, async (r) =>
    teachingService.listUnites(scope(r), unitesQuery.parse(r.query)));

  fastify.post('/unites', canWrite, async (r, reply) => {
    const unite = await teachingService.createUnite(scope(r), createUniteSchema.parse(r.body));
    return reply.code(201).send({ unite });
  });

  fastify.put('/unites/:id', canWrite, async (r) => ({
    unite: await teachingService.updateUnite(scope(r), r.params.id, updateUniteSchema.parse(r.body)),
  }));

  fastify.delete('/unites/:id', canWrite, async (r, reply) => {
    await teachingService.removeUnite(scope(r), r.params.id);
    return reply.code(204).send();
  });

  /* ------------------------------------------------------------ matières */

  fastify.get('/subjects', canRead, async (r) =>
    teachingService.listSubjects(scope(r), subjectsQuery.parse(r.query)));

  fastify.post('/subjects', canWrite, async (r, reply) => {
    const subject = await teachingService.createSubject(scope(r), createSubjectSchema.parse(r.body));
    return reply.code(201).send({ subject });
  });

  fastify.put('/subjects/:id', canWrite, async (r) => ({
    subject: await teachingService.updateSubject(
      scope(r),
      r.params.id,
      updateSubjectSchema.parse(r.body)
    ),
  }));

  fastify.delete('/subjects/:id', canWrite, async (r, reply) => {
    await teachingService.removeSubject(scope(r), r.params.id);
    return reply.code(204).send();
  });

  /* -------------------------------------------------------- affectations */

  fastify.get('/assignments', canRead, async (r) =>
    teachingService.listAssignments(scope(r), assignmentsQuery.parse(r.query)));

  fastify.post('/assignments', canWrite, async (r, reply) => {
    const assignment = await teachingService.createAssignment(
      scope(r),
      createAssignmentSchema.parse(r.body)
    );
    return reply.code(201).send({ assignment });
  });

  fastify.put('/assignments/:id', canWrite, async (r) => ({
    assignment: await teachingService.updateAssignment(
      scope(r),
      r.params.id,
      updateAssignmentSchema.parse(r.body)
    ),
  }));

  fastify.delete('/assignments/:id', canWrite, async (r, reply) => {
    await teachingService.removeAssignment(scope(r), r.params.id);
    return reply.code(204).send();
  });

  /* ---------------------------------------------------------- mon service */

  /**
   * Les classes que L'UTILISATEUR CONNECTÉ a le droit d'ouvrir.
   *
   * `teaching:read` et pas `write` : c'est une lecture de sa propre situation.
   * Elle échoue fermé — sans employé rattaché ou sans affectation, la liste est
   * vide, jamais complète.
   */
  fastify.get('/mes-classes', canRead, async (r) => {
    const { userId } = userContext(r);
    const classIds = await teachingService.assignedClassIds(
      scope(r),
      userId,
      r.query?.academicYearId
    );
    return { classIds, count: classIds.length };
  });

  /** Le service d'un enseignant — volume horaire et classes. */
  fastify.get('/employees/:employeeId/service', canRead, async (r) =>
    teachingService.serviceOf(scope(r), r.params.employeeId, r.query?.academicYearId));
}
