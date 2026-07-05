import { activeSchoolId } from '@boti/core';
import {
  createTestTemplateSchema,
  updateTestTemplateSchema,
  listTestTemplateQuery,
} from '../schemas/test-template.schema.js';
import { testTemplateService } from '../services/test-template.service.js';

/**
 * Test templates (admission quizzes per niveau — "Gestion des tests"). Guarded by
 * `enrollment` perms. Scoped to the active établissement.
 */
export default async function testTemplateRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('enrollment:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('enrollment:write')] };
  const canDelete = { preHandler: [fastify.authenticate, fastify.authorize('enrollment:delete')] };

  fastify.get('/', canRead, async (request) => {
    const scope = activeSchoolId(request);
    const query = listTestTemplateQuery.parse(request.query);
    return { testTemplates: await testTemplateService.list(scope, query) };
  });

  fastify.get('/:id', canRead, async (request) => ({
    testTemplate: await testTemplateService.getById(activeSchoolId(request), request.params.id),
  }));

  fastify.post('/', canWrite, async (request, reply) => {
    const scope = activeSchoolId(request);
    const body = createTestTemplateSchema.parse(request.body);
    const testTemplate = await testTemplateService.create(scope, body);
    return reply.code(201).send({ testTemplate });
  });

  fastify.put('/:id', canWrite, async (request) => {
    const scope = activeSchoolId(request);
    const body = updateTestTemplateSchema.parse(request.body);
    return { testTemplate: await testTemplateService.update(scope, request.params.id, body) };
  });

  fastify.delete('/:id', canDelete, async (request, reply) => {
    await testTemplateService.remove(activeSchoolId(request), request.params.id);
    return reply.code(204).send();
  });
}
