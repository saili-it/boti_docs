import { z } from 'zod';
import { activeSchoolId } from '@boti/core';
import { previewGenerationSchema, generateClassesSchema } from '../schemas/generation.schema.js';
import { generationService } from '../services/generation.service.js';

const fromPlanSchema = z.object({
  levelId: z.string().min(1),
  academicYearId: z.string().min(1),
});

/**
 * Class generation (bulk affectation). Mounted under /api/class-generation.
 *   POST /preview  -> who would be distributed (no changes)
 *   POST /         -> form sections and distribute enrolled students
 * Guarded by `class:write` (it creates classes and assigns students).
 */
export default async function generationRoutes(fastify) {
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('class:write')] };

  fastify.post('/preview', canWrite, async (request) => {
    const scope = activeSchoolId(request);
    const body = previewGenerationSchema.parse(request.body);
    return generationService.preview(scope, body);
  });

  fastify.post('/', canWrite, async (request, reply) => {
    const scope = activeSchoolId(request);
    const body = generateClassesSchema.parse(request.body);
    const result = await generationService.generate(scope, body);
    return reply.code(201).send(result);
  });

  // Generate classes straight from the planification target (Générer les classes).
  fastify.post('/from-plan', canWrite, async (request, reply) => {
    const scope = activeSchoolId(request);
    const body = fromPlanSchema.parse(request.body);
    const result = await generationService.generateFromPlan(scope, body);
    return reply.code(201).send(result);
  });
}
