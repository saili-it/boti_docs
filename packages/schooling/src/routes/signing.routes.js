import { activeSchoolId } from '@boti/core';
import { signingService } from '../services/signing.service.js';

/**
 * Signature of the (fully-paid) facture — the terminal step of the inscription
 * workflow: issues the Reçu and creates the élève + enrollment. Mounted under
 * /api/billing alongside @boti/finance's billing routes so the API is unchanged.
 * Guarded by the `finance` permission, like the rest of billing.
 */
export default async function signingRoutes(fastify) {
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('finance:write')] };

  fastify.put('/factures/:id/sign', canWrite, async (r) => ({
    facture: await signingService.sign(activeSchoolId(r), r.params.id),
  }));
}
