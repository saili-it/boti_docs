import { activeSchoolId } from '@boti/core';
import { documentService } from '../services/document.service.js';

/**
 * Inscription documents (the dossier pièces). Mounted under
 * /api/inscription-documents. Uploads are multipart; files go to MinIO.
 * Guarded by `enrollment` perms.
 */
export default async function documentRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('enrollment:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('enrollment:write')] };

  // The checklist for an inscription (all types + uploaded files).
  fastify.get('/inscription/:inscriptionId', canRead, async (r) => ({
    checklist: await documentService.checklist(activeSchoolId(r), r.params.inscriptionId),
  }));

  // Upload (or replace) a document for a (inscription, type). Multipart:
  // field "file" + the documentTypeId in the URL.
  fastify.post('/inscription/:inscriptionId/type/:documentTypeId', canWrite, async (r, reply) => {
    const part = await r.file();
    if (!part) return reply.code(400).send({ error: 'BAD_REQUEST', message: 'Aucun fichier téléversé' });
    const buffer = await part.toBuffer();
    const doc = await documentService.upload(
      activeSchoolId(r),
      r.params.inscriptionId,
      r.params.documentTypeId,
      { buffer, filename: part.filename, mimetype: part.mimetype }
    );
    return reply.code(201).send({ document: doc });
  });

  // --- Student-scoped views (resolve to the student's inscription) -----------
  // The Students page shows/uploads the same documents via the student id.
  fastify.get('/student/:studentId', canRead, async (r) => {
    const scope = activeSchoolId(r);
    const inscriptionId = await documentService.inscriptionForStudent(scope, r.params.studentId);
    return { checklist: await documentService.checklist(scope, inscriptionId) };
  });

  fastify.post('/student/:studentId/type/:documentTypeId', canWrite, async (r, reply) => {
    const scope = activeSchoolId(r);
    const inscriptionId = await documentService.inscriptionForStudent(scope, r.params.studentId);
    const part = await r.file();
    if (!part) return reply.code(400).send({ error: 'BAD_REQUEST', message: 'Aucun fichier téléversé' });
    const buffer = await part.toBuffer();
    const doc = await documentService.upload(scope, inscriptionId, r.params.documentTypeId, {
      buffer,
      filename: part.filename,
      mimetype: part.mimetype,
    });
    return reply.code(201).send({ document: doc });
  });

  fastify.delete('/:id', canWrite, async (r, reply) => {
    await documentService.remove(activeSchoolId(r), r.params.id);
    return reply.code(204).send();
  });
}
