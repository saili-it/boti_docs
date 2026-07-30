import { z } from 'zod';
import {
  activeSchoolId,
  DISCOUNT_TIERS,
  DISCOUNT_POLICIES,
  DISCOUNT_RECURRENCES,
} from '@boti/core';
import {
  serviceService,
  discountReasonService,
  discountService,
  grilleTarifService,
  tuitionService,
} from '../services/tarification.service.js';

const tarifLine = z.object({
  levelId: z.string().min(1),
  price: z.number().min(0).max(1000000),
  obligatoire: z.boolean(),
});
const serviceBody = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(500).optional().nullable(),
  frequency: z.enum(['unique', 'mensuel', 'annuel']).optional(),
  // Which remise this service accepts — "Remise acceptée" on the service form.
  discountPolicy: z.enum(DISCOUNT_POLICIES).optional(),
  isActive: z.boolean().optional(),
  tarifs: z.array(tarifLine).max(100).optional(),
});
const reasonBody = z.object({ name: z.string().min(1).max(120), isActive: z.boolean().optional() });
// Plain object (no .refine) so .partial() still works for PUT. The "a percentage
// can't exceed 100" rule needs the MERGED row on update — it lives in
// discountService, which sees both the patch and the existing record.
const discountBody = z.object({
  name: z.string().min(1).max(120),
  type: z.enum(['percent', 'fixed']).default('percent'),
  value: z.number().min(0).max(1000000),
  // Who may grant it: "admin" needs finance:discountAdmin at application time.
  tier: z.enum(DISCOUNT_TIERS).optional(),
  // When it applies, proposed when the remise is granted to a dossier:
  // "facture" only, "monthly" on every échéance, or "both".
  defaultRecurrence: z.enum(DISCOUNT_RECURRENCES).optional(),
  // WHICH service it reduces, also proposed at grant time. null = the whole
  // eligible base. discountService refuses a target the remise could never
  // reduce (see assertTargetDiscountable).
  defaultServiceId: z.string().min(1).optional().nullable(),
  reasonId: z.string().min(1).optional().nullable(),
  isActive: z.boolean().optional(),
});
const lineBody = z.object({
  levelId: z.string().min(1),
  serviceId: z.string().min(1),
  price: z.number().min(0).max(1000000),
  obligatoire: z.boolean(),
});

/**
 * Tarification (financial config). Mounted under /api/finance. Guarded by the
 * `finance` permission. Scoped to the active établissement. Four areas:
 *   /services        — catalog (Services de l'école)
 *   /grille          — per-niveau pricing (Grille tarifaire)
 *   /discount-reasons— motifs (Motif des Remises)
 *   /discounts       — remises (Remises)
 */
export default async function financeRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('finance:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('finance:write')] };
  const scope = (req) => activeSchoolId(req);

  // ---- Services (with per-niveau tarif lines) -------------------------------
  fastify.get('/services', canRead, async (r) => ({ services: await serviceService.list(scope(r)) }));
  fastify.get('/services/:id', canRead, async (r) => ({
    service: await serviceService.getWithTarifs(scope(r), r.params.id),
  }));
  fastify.post('/services', canWrite, async (r, reply) =>
    reply.code(201).send({ service: await serviceService.createWithTarifs(scope(r), serviceBody.parse(r.body)) }));
  fastify.put('/services/:id', canWrite, async (r) => ({
    service: await serviceService.updateWithTarifs(scope(r), r.params.id, serviceBody.partial().parse(r.body)),
  }));
  fastify.delete('/services/:id', canWrite, async (r, reply) => {
    await serviceService.remove(scope(r), r.params.id);
    return reply.code(204).send();
  });

  // ---- Grille tarifaire = monthly tuition per niveau ------------------------
  fastify.get('/tuition', canRead, async (r) => ({ tuition: await tuitionService.list(scope(r)) }));
  fastify.put('/tuition', canWrite, async (r) => {
    const b = z.object({ levelId: z.string().min(1), monthlyTuition: z.number().min(0).max(1000000) }).parse(r.body);
    return { level: await tuitionService.save(scope(r), b) };
  });

  // ---- Service price matrix (used by the Services dialog) -------------------
  fastify.get('/grille', canRead, async (r) => {
    const q = z.object({ levelId: z.string().min(1).optional() }).parse(r.query);
    return grilleTarifService.grid(scope(r), q);
  });
  fastify.put('/grille/line', canWrite, async (r) => ({
    tarif: await grilleTarifService.saveLine(scope(r), lineBody.parse(r.body)),
  }));
  fastify.delete('/grille/line', canWrite, async (r, reply) => {
    const b = z.object({ levelId: z.string().min(1), serviceId: z.string().min(1) }).parse(r.body);
    await grilleTarifService.removeLine(scope(r), b);
    return reply.code(204).send();
  });

  // ---- Discount reasons (motifs) -------------------------------------------
  fastify.get('/discount-reasons', canRead, async (r) => ({
    reasons: await discountReasonService.list(scope(r)),
  }));
  fastify.post('/discount-reasons', canWrite, async (r, reply) =>
    reply.code(201).send({ reason: await discountReasonService.create(scope(r), reasonBody.parse(r.body)) }));
  fastify.put('/discount-reasons/:id', canWrite, async (r) => ({
    reason: await discountReasonService.update(scope(r), r.params.id, reasonBody.partial().parse(r.body)),
  }));
  fastify.delete('/discount-reasons/:id', canWrite, async (r, reply) => {
    await discountReasonService.remove(scope(r), r.params.id);
    return reply.code(204).send();
  });

  // ---- Discounts (remises) --------------------------------------------------
  fastify.get('/discounts', canRead, async (r) => ({ discounts: await discountService.list(scope(r)) }));
  fastify.post('/discounts', canWrite, async (r, reply) =>
    reply.code(201).send({ discount: await discountService.create(scope(r), discountBody.parse(r.body)) }));
  fastify.put('/discounts/:id', canWrite, async (r) => ({
    discount: await discountService.update(scope(r), r.params.id, discountBody.partial().parse(r.body)),
  }));
  fastify.delete('/discounts/:id', canWrite, async (r, reply) => {
    await discountService.remove(scope(r), r.params.id);
    return reply.code(204).send();
  });
}
