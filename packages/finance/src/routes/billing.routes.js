import { activeSchoolId, userContext } from '@boti/core';
import {
  createPaymentSchema,
  paymentsJournalQuery,
  generateFactureSchema,
  setRemisesSchema,
  collectSchema,
  encaissementsQuery,
} from '../schemas/billing.schema.js';
import { billingService } from '../services/billing.service.js';
import { echeancierService } from '../services/echeancier.service.js';
import { remiseService } from '../services/remise.service.js';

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
  // Conditional guard: can't live in a preHandler because it depends on WHICH
  // remise the body asks for. "*" is the admin wildcard.
  const canDiscountAdmin = (r) =>
    (r.permissions || []).some((p) => p === '*' || p === 'finance:discountAdmin');

  // Payments journal — all payments across the école (finance-owned view).
  fastify.get('/payments', canRead, async (r) => {
    const query = paymentsJournalQuery.parse(r.query);
    return billingService.listPayments(scope(r), query);
  });

  // The facture for an inscription (the dossier view loads this).
  fastify.get('/inscription/:inscriptionId/facture', canRead, async (r) => ({
    facture: await billingService.getFactureForInscription(scope(r), r.params.inscriptionId),
  }));

  // Available services (grille) for a niveau + the niveau's monthly tuition —
  // the finance service picker and its remise preview.
  fastify.get('/grille-services', canRead, async (r) =>
    billingService.grilleServices(scope(r), r.query?.levelId, r.query?.academicYearId));

  // Generate the facture for a pending inscription (services + remise chosen here).
  fastify.post('/inscription/:inscriptionId/facture', canWrite, async (r, reply) => {
    const body = generateFactureSchema.parse(r.body);
    const facture = await billingService.generateFacture(scope(r), r.params.inscriptionId, {
      ...body,
      // Only a holder of finance:discountAdmin may grant an "admin" remise (or
      // reduce a service that only such a remise may touch). Resolved from the
      // caller's permissions here, never from the request body.
      canDiscountAdmin: canDiscountAdmin(r),
    });
    return reply.code(201).send({ facture });
  });

  fastify.get('/factures/:id', canRead, async (r) => ({
    facture: await billingService.getFacture(scope(r), r.params.id),
  }));

  // The remises granted to a dossier — several may coexist, and a "monthly" one
  // comes back on every échéance.
  fastify.get('/inscription/:inscriptionId/remises', canRead, async (r) => ({
    remises: await remiseService.list(r.params.inscriptionId),
  }));

  // Replace them, then re-price BOTH documents a remise can reach:
  //   - l'échéancier, which only rewrites months carrying no money;
  //   - la facture d'inscription, but only while it is untouched (nothing
  //     received, no reçu, not signed).
  // The facture used to be left alone entirely, so a remise scoped to it and
  // granted after validation did nothing at all — silently. `facture` says what
  // actually happened, so the screen can stop claiming otherwise.
  fastify.put('/inscription/:inscriptionId/remises', canWrite, async (r) => {
    const { discounts } = setRemisesSchema.parse(r.body);
    const remises = await remiseService.set(scope(r), r.params.inscriptionId, discounts, {
      canDiscountAdmin: canDiscountAdmin(r),
    });
    const facture = await billingService.repriceFacture(scope(r), r.params.inscriptionId);
    await echeancierService.applyDiscounts(scope(r), r.params.inscriptionId);
    return { remises, facture };
  });

  // Record an installment.
  fastify.post('/factures/:id/payments', canWrite, async (r, reply) => {
    const body = createPaymentSchema.parse(r.body);
    const facture = await billingService.addPayment(scope(r), r.params.id, body, {
      userId: userContext(r).userId,
      label: body.actorLabel ?? null,
    });
    return reply.code(201).send({ facture });
  });

  // Remove a payment (correction).
  fastify.delete('/payments/:id', canWrite, async (r) => ({
    facture: await billingService.removePayment(scope(r), r.params.id),
  }));

  // ---- Échéancier & encaissements (scolarité mensuelle) ---------------------

  // The dossier's monthly scolarité plan. Generated on first read (idempotent),
  // so dossiers created before the échéancier existed get one too.
  fastify.get('/inscription/:inscriptionId/echeancier', canRead, async (r) =>
    echeancierService.get(scope(r), r.params.inscriptionId));

  // The encaissements journal (all dossiers, most recent first).
  fastify.get('/encaissements', canRead, async (r) =>
    echeancierService.listEncaissements(scope(r), encaissementsQuery.parse(r.query)));

  // POST /encaissements and /encaissements/famille lived here. Both settled the
  // months alone; /collect below settles the facture AND the months in one
  // transaction and had already replaced them everywhere.

  // One collection covering the facture (services) AND the months, for one élève
  // or a whole family. Writes a Payment per facture and an Encaissement per
  // child, all in a single transaction.
  fastify.post('/collect', canWrite, async (r, reply) => {
    const body = collectSchema.parse(r.body);
    return reply.code(201).send(
      await echeancierService.collect(scope(r), body, {
        userId: userContext(r).userId,
        label: body.actorLabel ?? null,
      })
    );
  });

  // Delete an encaissement (correction) — the months it settled go back to due.
  fastify.delete('/encaissements/:id', canWrite, async (r, reply) => {
    await echeancierService.removeEncaissement(scope(r), r.params.id);
    return reply.code(204).send();
  });
}
