import { activeSchoolId } from '@boti/core';
import { z } from 'zod';
import { reportService } from '../services/report.service.js';
import { PAYMENT_METHODS } from '../schemas/billing.schema.js';

const revenueQuery = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  method: z.enum(PAYMENT_METHODS).optional(),
  groupBy: z.enum(['periode', 'service', 'niveau']).optional(),
});

const yearQuery = z.object({ academicYearId: z.string().min(1).optional() });
const rangeQuery = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

/**
 * Rapports financiers — lecture seule.
 *
 * Guarded by finance:read rather than the generic report:read: these are
 * finance figures, and the dashboard already gates its revenue series the same
 * way.
 */
export default async function reportRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('finance:read')] };
  const scope = (r) => activeSchoolId(r);

  // Ce qui est entré (base caisse), par mois / service / niveau.
  fastify.get('/reports/revenue', canRead, async (r) =>
    reportService.revenue(scope(r), revenueQuery.parse(r.query)));

  // Droits constatés vs encaissé.
  fastify.get('/reports/facturation', canRead, async (r) =>
    reportService.facturation(scope(r), yearQuery.parse(r.query)));

  // Ce qui reste à recouvrer.
  fastify.get('/reports/impayes', canRead, async (r) =>
    reportService.impayes(scope(r), {}));

  // Recettes contre dépenses.
  fastify.get('/reports/resultat', canRead, async (r) =>
    reportService.resultat(scope(r), rangeQuery.parse(r.query)));
}
