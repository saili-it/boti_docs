import { activeSchoolId } from '@boti/core';
import {
  boardQuery,
  decideSchema,
  departSchema,
  setExitDocSchema,
} from '../schemas/end-of-year.schema.js';
import { endOfYearService } from '../services/end-of-year.service.js';

/**
 * Gestion de fin d'année — the decision board (passe/redouble/départ) + the
 * départ workflow (exit docs → archive). Mounted under /api/end-of-year.
 * Guarded by `enrollment` perms.
 */
export default async function endOfYearRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('enrollment:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('enrollment:write')] };

  // The board for a (fromYear, toYear).
  fastify.get('/board', canRead, async (r) =>
    endOfYearService.board(activeSchoolId(r), boardQuery.parse(r.query)));

  // Passe / Redouble → records decision + creates réinscription.
  fastify.post('/decide', canWrite, async (r) => ({
    decision: await endOfYearService.decide(activeSchoolId(r), decideSchema.parse(r.body), r.user?.sub),
  }));

  // Start a départ (marks departed + seeds exit-docs checklist).
  fastify.post('/depart', canWrite, async (r) => ({
    decision: await endOfYearService.startDepart(activeSchoolId(r), departSchema.parse(r.body)),
  }));

  // Exit-docs checklist for a départ decision.
  fastify.get('/decisions/:id/exit-documents', canRead, async (r) => ({
    checklist: await endOfYearService.departChecklist(activeSchoolId(r), r.params.id),
  }));

  // Toggle one exit document as handed-over.
  fastify.put('/decisions/:id/exit-documents', canWrite, async (r) => {
    const { documentTypeId, handedOver } = setExitDocSchema.parse(r.body);
    return { document: await endOfYearService.setExitDoc(activeSchoolId(r), r.params.id, documentTypeId, handedOver) };
  });

  // Confirm départ → archive the student.
  fastify.put('/decisions/:id/confirm-depart', canWrite, async (r) =>
    endOfYearService.confirmDepart(activeSchoolId(r), r.params.id));

  // Reset a decision back to pending.
  fastify.put('/decisions/:id/reset', canWrite, async (r) => ({
    decision: await endOfYearService.reset(activeSchoolId(r), r.params.id),
  }));
}
