import { z } from 'zod';
import { activeSchoolId } from '@boti/core';
import { semesterTemplateService } from '../services/period.service.js';

const day = z.number().int().min(1).max(31);
const month = z.number().int().min(1).max(12);

// The semester template: jour+mois for S1 and S2 (applies to every année).
const saveTemplateSchema = z.object({
  s1StartDay: day, s1StartMonth: month, s1EndDay: day, s1EndMonth: month,
  s2StartDay: day, s2StartMonth: month, s2EndDay: day, s2EndMonth: month,
});

/**
 * Gestion des périodes — a single semester TEMPLATE per établissement that auto-
 * applies to all années. Mounted under /api/periods. Guarded by academicYear perms.
 */
export default async function periodRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('academicYear:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('academicYear:write')] };

  // Get the semester template (default created on first access).
  fastify.get('/template', canRead, async (request) => ({
    template: await semesterTemplateService.get(activeSchoolId(request)),
  }));

  // Save the template — re-syncs Period rows for every année.
  fastify.put('/template', canWrite, async (request) => {
    const scope = activeSchoolId(request);
    const body = saveTemplateSchema.parse(request.body);
    return { template: await semesterTemplateService.save(scope, body) };
  });

  // The generated periods of a specific année (handy for grades/bulletins later).
  fastify.get('/', canRead, async (request) => {
    const scope = activeSchoolId(request);
    const { academicYearId } = z
      .object({ academicYearId: z.string().min(1) })
      .parse(request.query);
    return { periods: await semesterTemplateService.listForYear(scope, academicYearId) };
  });
}
