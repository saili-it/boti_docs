import { activeSchoolId } from '@boti/core';
import { createPaymentSchema, paymentsJournalQuery } from '../schemas/billing.schema.js';
import { billingService } from '../services/billing.service.js';

/**
 * Billing for the inscription dossier — the facture ("commande"), its payments
 * (installments) and signature (which issues the Reçu + creates the élève).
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

  // Sign the (fully-paid) facture → Reçu + élève created.
  fastify.put('/factures/:id/sign', canWrite, async (r) => ({
    facture: await billingService.sign(scope(r), r.params.id),
  }));
}
