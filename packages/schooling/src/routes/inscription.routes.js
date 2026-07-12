import { z } from 'zod';
import { activeSchoolId } from '@boti/core';
import {
  createInscriptionSchema,
  updateInscriptionSchema,
  listInscriptionQuery,
  setAdmissionSchema,
  directionDecisionSchema,
} from '../schemas/inscription.schema.js';
import { inscriptionService } from '../services/inscription.service.js';

/**
 * Inscriptions (admissions for NEW students). An inscription waits "en attente de
 * validation"; validating it creates the Student + niveau-level Enrollment.
 * Guarded by `enrollment` perms. Scoped to the active établissement.
 */
export default async function inscriptionRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('enrollment:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('enrollment:write')] };
  const canDelete = { preHandler: [fastify.authenticate, fastify.authorize('enrollment:delete')] };

  const clean = (b) => ({ ...b, contactEmail: b.contactEmail || null });

  fastify.get('/', canRead, async (request) => {
    const scope = activeSchoolId(request);
    const query = listInscriptionQuery.parse(request.query);
    return { inscriptions: await inscriptionService.list(scope, query) };
  });

  fastify.get('/:id', canRead, async (request) => ({
    inscription: await inscriptionService.getById(activeSchoolId(request), request.params.id),
  }));

  fastify.post('/', canWrite, async (request, reply) => {
    const scope = activeSchoolId(request);
    const body = createInscriptionSchema.parse(request.body);
    const inscription = await inscriptionService.create(scope, clean(body));
    return reply.code(201).send({ inscription });
  });

  fastify.put('/:id', canWrite, async (request) => {
    const scope = activeSchoolId(request);
    const body = updateInscriptionSchema.parse(request.body);
    return { inscription: await inscriptionService.update(scope, request.params.id, clean(body)) };
  });

  // Validation gate: generate the facture (services + mandatory scolarité).
  // Optional body { tuitionMonths: 1 | 2 } — 2 (1er + dernier mois) by default,
  // 1 keeps only the 1er mois (facilité). Body may be absent.
  const validateBody = z.object({ tuitionMonths: z.union([z.literal(1), z.literal(2)]).optional() });
  fastify.put('/:id/validate', canWrite, async (request) => {
    const opts = validateBody.parse(request.body ?? {});
    return {
      inscription: await inscriptionService.validate(activeSchoolId(request), request.params.id, opts),
    };
  });

  fastify.put('/:id/reject', canWrite, async (request) => ({
    inscription: await inscriptionService.reject(activeSchoolId(request), request.params.id),
  }));

  // Admission decision (manual, after the test score is shown): admis | non_admis.
  fastify.put('/:id/admission', canWrite, async (request) => {
    const body = setAdmissionSchema.parse(request.body);
    return {
      inscription: await inscriptionService.setAdmission(
        activeSchoolId(request),
        request.params.id,
        body.admissionResult
      ),
    };
  });

  // Direction's decision on a non-admis dossier: accepted | rejected(+motif) | retest.
  fastify.put('/:id/direction-decision', canWrite, async (request) => {
    const body = directionDecisionSchema.parse(request.body);
    return {
      inscription: await inscriptionService.setDirectionDecision(
        activeSchoolId(request),
        request.params.id,
        body
      ),
    };
  });

  fastify.delete('/:id', canDelete, async (request, reply) => {
    const reason = request.body?.reason ?? null;
    await inscriptionService.remove(activeSchoolId(request), request.params.id, reason);
    return reply.code(204).send();
  });
}
