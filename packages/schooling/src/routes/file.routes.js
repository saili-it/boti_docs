import {
  activeSchoolId,
  prisma,
  getObjectStream,
  putObject,
  NotFoundError,
  ForbiddenError,
  BadRequestError,
} from '@boti/core';
import { documentService } from '../services/document.service.js';

/**
 * File serving + photo upload. Files are PROXIED from MinIO through the backend
 * (MinIO stays private). Mounted under /api/files.
 */
export default async function fileRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('enrollment:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('student:write')] };

  // Stream an inscription document.
  fastify.get('/document/:id', canRead, async (r, reply) => {
    const doc = await documentService.getForServe(activeSchoolId(r), r.params.id);
    const stream = await getObjectStream(doc.objectKey);
    reply.header('Content-Type', doc.contentType || 'application/octet-stream');
    reply.header('Content-Disposition', `inline; filename="${doc.fileName}"`);
    return reply.send(stream);
  });

  // Stream a student's photo.
  fastify.get('/student/:id/photo', canRead, async (r, reply) => {
    const student = await prisma.student.findUnique({ where: { id: r.params.id } });
    if (!student) throw new NotFoundError('Student not found');
    if (student.schoolId !== activeSchoolId(r)) throw new ForbiddenError('Student belongs to another établissement');
    if (!student.photo) throw new NotFoundError('Student has no photo');
    const stream = await getObjectStream(student.photo);
    reply.header('Content-Type', 'image/*');
    return reply.send(stream);
  });

  // Upload (or replace) a student's photo. Multipart field "file".
  fastify.post('/student/:id/photo', canWrite, async (r, reply) => {
    const scope = activeSchoolId(r);
    const student = await prisma.student.findUnique({ where: { id: r.params.id } });
    if (!student) throw new NotFoundError('Student not found');
    if (student.schoolId !== scope) throw new ForbiddenError('Student belongs to another établissement');

    const part = await r.file();
    if (!part) throw new BadRequestError('No file uploaded');
    if (!part.mimetype?.startsWith('image/')) throw new BadRequestError('File must be an image');
    const buffer = await part.toBuffer();

    const objectKey = `students/${student.id}/photo`;
    await putObject(objectKey, buffer, buffer.length, { 'Content-Type': part.mimetype });
    const updated = await prisma.student.update({
      where: { id: student.id },
      data: { photo: objectKey },
    });
    return reply.code(201).send({ student: { id: updated.id, photo: updated.photo } });
  });
}
