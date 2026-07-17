import { z } from 'zod';
import { activeSchoolId } from '@boti/core';
import { periodTemplateService } from '../services/period.service.js';

const day = z.number().int().min(1).max(31);
const month = z.number().int().min(1).max(12);

const slotSchema = z.object({
  startDay: day,
  startMonth: month,
  endDay: day,
  endMonth: month,
});

// One cycle's découpage: type + its 2 (Semestre) or 3 (Trimestre) slots.
// The service enforces slot count matches the type.
const saveTemplateSchema = z.object({
  type: z.enum(['Semestre', 'Trimestre']),
  slots: z.array(slotSchema).min(2).max(3),
});

/**
 * Gestion des périodes — one template per (établissement, cycle): 2 semestres or
 * 3 trimestres. Auto-applies to every année. Mounted under /api/periods.
 * Guarded by academicYear perms.
 */
export default async function periodRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('academicYear:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('academicYear:write')] };

  // All cycle templates (defaults auto-created on first access).
  fastify.get('/templates', canRead, async (request) => ({
    templates: await periodTemplateService.list(activeSchoolId(request)),
  }));

  // Save one cycle's template — re-syncs that cycle's Period rows everywhere.
  fastify.put('/templates/:cycle', canWrite, async (request) => {
    const scope = activeSchoolId(request);
    const { cycle } = z.object({ cycle: z.string().min(1) }).parse(request.params);
    const body = saveTemplateSchema.parse(request.body);
    return { template: await periodTemplateService.save(scope, cycle, body) };
  });

  // The generated periods of a specific année (all cycles).
  fastify.get('/', canRead, async (request) => {
    const scope = activeSchoolId(request);
    const { academicYearId } = z
      .object({ academicYearId: z.string().min(1) })
      .parse(request.query);
    return { periods: await periodTemplateService.listForYear(scope, academicYearId) };
  });
}
