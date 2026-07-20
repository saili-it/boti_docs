import { activeSchoolId } from '@boti/core';
import {
  createPaymentSchema,
  paymentsJournalQuery,
  generateFactureSchema,
} from '../schemas/billing.schema.js';
import { billingService } from '../services/billing.service.js';

/**
 * Billing for the inscription dossier — the facture ("commande"), its payments
 * (installments) and the payments journal. The signature step (Reçu + création
 * de l'élève) is an inscription-workflow concern and lives in @boti/schooling.
 * Mounted under /api/billing. Guarded by the `finance` permission.
 */
export default async function billingRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('finance:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('finance:write')] };
  const scope = (r) => activeSchoolId(r);

  // Payments journal — all payments across the école (finance-owned view).
  fastify.get('/payments', canRead, async (r) => {
    const query = paymentsJournalQuery.parse(r.query);
    return billingService.listPayments(scope(r), query);
  });

  // The facture for an inscription (the dossier view loads this).
  fastify.get('/inscription/:inscriptionId/facture', canRead, async (r) => ({
    facture: await billingService.getFactureForInscription(scope(r), r.params.inscriptionId),
  }));

  // Available services (grille) for a niveau — the finance service picker.
  fastify.get('/grille-services', canRead, async (r) => ({
    services: await billingService.grilleServices(scope(r), r.query?.levelId),
  }));

  // Generate the facture for a pending inscription (services + remise chosen here).
  fastify.post('/inscription/:inscriptionId/facture', canWrite, async (r, reply) => {
    const body = generateFactureSchema.parse(r.body);
    const facture = await billingService.generateFacture(scope(r), r.params.inscriptionId, body);
    return reply.code(201).send({ facture });
  });

  fastify.get('/factures/:id', canRead, async (r) => ({
    facture: await billingService.getFacture(scope(r), r.params.id),
  }));

  // Record an installment.
  fastify.post('/factures/:id/payments', canWrite, async (r, reply) => {
    const body = createPaymentSchema.parse(r.body);
    const facture = await billingService.addPayment(scope(r), r.params.id, body);
    return reply.code(201).send({ facture });
  });

  // Remove a payment (correction).
  fastify.delete('/payments/:id', canWrite, async (r) => ({
    facture: await billingService.removePayment(scope(r), r.params.id),
  }));
}
