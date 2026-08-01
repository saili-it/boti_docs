import { activeSchoolId } from '@boti/core';
import { dashboardService } from '../services/dashboard.service.js';

/**
 * Dashboard aggregates for the active établissement.
 *
 * Guarded by `student:read` — the landing page of every STAFF role (direction,
 * enseignant, encadrant, comptable) but not something any authenticated account
 * should reach: it used to require only a valid token, so a parent session could
 * read the école's headcounts and its revenue curve.
 *
 * The revenue series is narrower still: it is money, so it is only computed for
 * a caller holding `finance:read`. Everyone else gets the same page without it,
 * rather than a 403 on their home screen.
 */
export default async function dashboardRoutes(fastify) {
  const canRead = {
    preHandler: [fastify.authenticate, fastify.authorize('student:read')],
  };

  fastify.get('/', canRead, async (request) => {
    const canSeeMoney = (request.permissions || []).some(
      (p) => p === '*' || p === 'finance:read'
    );
    return dashboardService.overview(activeSchoolId(request), { includeRevenue: canSeeMoney });
  });
}
