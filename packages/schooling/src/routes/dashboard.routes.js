import { activeSchoolId } from '@boti/core';
import { dashboardService } from '../services/dashboard.service.js';

/**
 * Dashboard aggregates for the active établissement. Any authenticated member
 * of the école can read its own overview (counts, gender split, revenue,
 * recent inscriptions). Scoped to the active school.
 */
export default async function dashboardRoutes(fastify) {
  const auth = { preHandler: [fastify.authenticate] };

  fastify.get('/', auth, async (request) => dashboardService.overview(activeSchoolId(request)));
}
