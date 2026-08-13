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
    if (!student) throw new NotFoundError('Élève introuvable');
    if (student.schoolId !== activeSchoolId(r)) throw new ForbiddenError('Élève appartient à un autre établissement');
    if (!student.photo) throw new NotFoundError("L'élève n'a pas de photo");
    const stream = await getObjectStream(student.photo);
    reply.header('Content-Type', 'image/*');
    return reply.send(stream);
  });

  /* ------------------------------------------------------ dossier employé -- */
  //
  // Gardés par `employee:read` et NON par `enrollment:read` : le CV et la CIN
  // d'un salarié ne regardent pas qui gère les inscriptions. Le dépôt, lui,
  // vit sur les routes /employees — ici on ne fait que SERVIR.

  const canReadEmployee = { preHandler: [fastify.authenticate, fastify.authorize('employee:read')] };

  fastify.get('/employee/:id/photo', canReadEmployee, async (r, reply) => {
    const e = await prisma.employee.findUnique({ where: { id: r.params.id } });
    if (!e) throw new NotFoundError('Employé introuvable');
    if (e.schoolId !== activeSchoolId(r)) throw new ForbiddenError("L'employé appartient à un autre établissement");
    if (!e.photo) throw new NotFoundError("L'employé n'a pas de photo");
    reply.header('Content-Type', 'image/*');
    return reply.send(await getObjectStream(e.photo));
  });

  fastify.get('/employee-document/:id', canReadEmployee, async (r, reply) => {
    const doc = await prisma.employeeDocument.findUnique({ where: { id: r.params.id } });
    if (!doc) throw new NotFoundError('Pièce introuvable');
    if (doc.schoolId !== activeSchoolId(r)) throw new ForbiddenError('La pièce appartient à un autre établissement');
    reply.header('Content-Type', doc.contentType || 'application/octet-stream');
    // `inline` : un PDF ou une image s'ouvre dans l'onglet plutôt que de
    // tomber dans les téléchargements — on consulte une CIN, on la range
    // rarement.
    reply.header('Content-Disposition', `inline; filename="${doc.fileName}"`);
    return reply.send(await getObjectStream(doc.objectKey));
  });

  /**
   * L'icône d'une rubrique de dépense.
   *
   * Gardée par `finance:read` : le paramétrage des dépenses appartient à la
   * finance, et l'icône se lit partout où la rubrique s'affiche.
   */
  fastify.get(
    '/rubrique/:id/icone',
    { preHandler: [fastify.authenticate, fastify.authorize('finance:read')] },
    async (r, reply) => {
      const rub = await prisma.expenseRubrique.findUnique({ where: { id: r.params.id } });
      if (!rub) throw new NotFoundError('Rubrique introuvable');
      if (rub.schoolId !== activeSchoolId(r)) {
        throw new ForbiddenError('La rubrique appartient à un autre établissement');
      }
      if (!rub.icon) throw new NotFoundError("La rubrique n'a pas d'icône");
      reply.header('Content-Type', 'image/*');
      return reply.send(await getObjectStream(rub.icon));
    }
  );

  /** Un justificatif de dépense — facture scannée, bon de commande, reçu. */
  fastify.get(
    '/expense-document/:id',
    { preHandler: [fastify.authenticate, fastify.authorize('finance:read')] },
    async (r, reply) => {
      const doc = await prisma.expenseDocument.findUnique({ where: { id: r.params.id } });
      if (!doc) throw new NotFoundError('Pièce introuvable');
      if (doc.schoolId !== activeSchoolId(r)) {
        throw new ForbiddenError('La pièce appartient à un autre établissement');
      }
      reply.header('Content-Type', doc.contentType || 'application/octet-stream');
      reply.header('Content-Disposition', `inline; filename="${doc.fileName}"`);
      return reply.send(await getObjectStream(doc.objectKey));
    }
  );

  // Upload (or replace) a student's photo. Multipart field "file".
  fastify.post('/student/:id/photo', canWrite, async (r, reply) => {
    const scope = activeSchoolId(r);
    const student = await prisma.student.findUnique({ where: { id: r.params.id } });
    if (!student) throw new NotFoundError('Élève introuvable');
    if (student.schoolId !== scope) throw new ForbiddenError('Élève appartient à un autre établissement');

    const part = await r.file();
    if (!part) throw new BadRequestError('Aucun fichier téléversé');
    if (!part.mimetype?.startsWith('image/')) throw new BadRequestError('Le fichier doit être une image');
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
