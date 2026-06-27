import { z } from 'zod';
import { activeSchoolId } from '@boti/core';
import { planificationService } from '../services/planification.service.js';

const gridQuery = z.object({
  currentYearId: z.string().min(1).optional(),
  nextYearId: z.string().min(1).optional(),
});

const saveTargetSchema = z.object({
  academicYearId: z.string().min(1),
  levelId: z.string().min(1),
  targetClasses: z.number().int().min(0).max(200),
  targetAvgPerClass: z.number().int().min(0).max(200),
});

/**
 * Planification (objectifs d'inscriptions par niveau). Mounted under
 * /api/planification. Guarded by academicYear perms. Scoped to active école.
 */
export default async function planificationRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('academicYear:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('academicYear:write')] };

  // The two-year grid: actuals (current) + targets (next), per niveau.
  fastify.get('/', canRead, async (request) => {
    const scope = activeSchoolId(request);
    const query = gridQuery.parse(request.query);
    return planificationService.grid(scope, query);
  });

  // Save the target for one niveau (next année).
  fastify.put('/target', canWrite, async (request) => {
    const scope = activeSchoolId(request);
    const body = saveTargetSchema.parse(request.body);
    return { objective: await planificationService.saveTarget(scope, body) };
  });

  // Capacity status for a (niveau, année) vs target — for the inscription warning.
  fastify.get('/capacity', canRead, async (request) => {
    const scope = activeSchoolId(request);
    const q = z.object({ levelId: z.string().min(1), academicYearId: z.string().min(1) }).parse(request.query);
    return planificationService.capacity(scope, q);
  });
}
