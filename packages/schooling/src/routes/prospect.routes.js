import { activeSchoolId, ForbiddenError } from '@boti/core';
import {
  createProspectSchema,
  updateProspectSchema,
  listProspectQuery,
  setNoteSchema,
  setAdmissionSchema,
  archiveProspectSchema,
  deleteProspectSchema,
} from '../schemas/prospect.schema.js';
import { prospectService } from '../services/prospect.service.js';

/**
 * Prospects = the family admission file. Writes are the secretary's
 * (`enrollment:write`); reads are open to enrollment OR finance readers, so the
 * finance team can consult the family fiche + its note. Scoped to the école.
 */
export default async function prospectRoutes(fastify) {
  // Read = enrollment:read OR finance:read (or admin). The finance team reads
  // the secretary's note on the fiche.
  const readEnrollmentOrFinance = async (request) => {
    const perms = request.permissions || [];
    if (perms.includes('*') || perms.includes('enrollment:read') || perms.includes('finance:read')) {
      return;
    }
    throw new ForbiddenError('Permission de lecture requise (inscriptions ou finance)');
  };

  const canRead = { preHandler: [fastify.authenticate, readEnrollmentOrFinance] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('enrollment:write')] };
  const canDelete = { preHandler: [fastify.authenticate, fastify.authorize('enrollment:delete')] };

  fastify.get('/', canRead, async (request) => {
    const scope = activeSchoolId(request);
    const query = listProspectQuery.parse(request.query);
    return { prospects: await prospectService.list(scope, query) };
  });

  fastify.get('/:id', canRead, async (request) => ({
    prospect: await prospectService.getById(activeSchoolId(request), request.params.id),
  }));

  fastify.post('/', canWrite, async (request, reply) => {
    const scope = activeSchoolId(request);
    const body = createProspectSchema.parse(request.body);
    const prospect = await prospectService.create(scope, body);
    return reply.code(201).send({ prospect });
  });

  fastify.put('/:id', canWrite, async (request) => {
    const scope = activeSchoolId(request);
    const body = updateProspectSchema.parse(request.body);
    return { prospect: await prospectService.update(scope, request.params.id, body) };
  });

  // Archive (soft, reversible) with a motif — the lead that went nowhere.
  fastify.put('/:id/archive', canWrite, async (request) => {
    const { reason } = archiveProspectSchema.parse(request.body);
    return { prospect: await prospectService.archive(activeSchoolId(request), request.params.id, reason) };
  });

  // Restore an archived family file to the active CRM list.
  fastify.put('/:id/restore', canWrite, async (request) => ({
    prospect: await prospectService.restore(activeSchoolId(request), request.params.id),
  }));

  // Hard delete — blocked once a child has been sent to finance.
  fastify.delete('/:id', canDelete, async (request, reply) => {
    const { reason } = deleteProspectSchema.parse(request.body ?? {});
    await prospectService.remove(activeSchoolId(request), request.params.id, reason);
    return reply.code(204).send();
  });

  // Finance-visible secretary note.
  fastify.put('/:id/note', canWrite, async (request) => {
    const { note } = setNoteSchema.parse(request.body);
    return { prospect: await prospectService.setNote(activeSchoolId(request), request.params.id, note) };
  });

  // Admission decision on one student's test (admis / non_admis / pending).
  fastify.put('/:id/admission', canWrite, async (request) => {
    const { prospectStudentId, admissionResult } = setAdmissionSchema.parse(request.body);
    return {
      prospect: await prospectService.setAdmission(
        activeSchoolId(request), request.params.id, prospectStudentId, admissionResult
      ),
    };
  });

  // Attach the niveau's test to a student that has none — the catch-up for when
  // the test template was created AFTER the prospect.
  fastify.post('/:id/students/:studentId/test', canWrite, async (request, reply) => {
    const prospect = await prospectService.assignTest(
      activeSchoolId(request), request.params.id, request.params.studentId
    );
    return reply.code(201).send({ prospect });
  });

  // "Valider tous" — convert the family file to finance (one inscription/student).
  fastify.put('/:id/validate', canWrite, async (request) => ({
    prospect: await prospectService.validateAll(activeSchoolId(request), request.params.id),
  }));
}
