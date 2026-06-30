import { activeSchoolId } from '@boti/core';
import {
  createDocumentTypeSchema,
  updateDocumentTypeSchema,
  listDocumentTypeQuery,
} from '../schemas/document-type.schema.js';
import { documentTypeService } from '../services/document-type.service.js';

/** Document types (Paramètres d'inscription). Guarded by `enrollment` perms. */
export default async function documentTypeRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('enrollment:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('enrollment:write')] };

  fastify.get('/', canRead, async (r) => ({
    documentTypes: await documentTypeService.list(activeSchoolId(r), listDocumentTypeQuery.parse(r.query)),
  }));

  fastify.post('/', canWrite, async (r, reply) => {
    const body = createDocumentTypeSchema.parse(r.body);
    return reply.code(201).send({ documentType: await documentTypeService.create(activeSchoolId(r), body) });
  });

  fastify.put('/:id', canWrite, async (r) => {
    const body = updateDocumentTypeSchema.parse(r.body);
    return { documentType: await documentTypeService.update(activeSchoolId(r), r.params.id, body) };
  });

  fastify.delete('/:id', canWrite, async (r, reply) => {
    await documentTypeService.remove(activeSchoolId(r), r.params.id);
    return reply.code(204).send();
  });
}
