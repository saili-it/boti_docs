import {
  prisma,
  NotFoundError,
  BadRequestError,
  ForbiddenError,
  putObject,
  removeObject,
} from '@boti/core';

/**
 * Inscription documents — the uploaded pièces on a dossier. Files go to MinIO;
 * a row here records (inscription, type, objectKey). Re-uploading a type
 * replaces the previous file.
 */
export const documentService = {
  /** The checklist for a dossier: every active document type + the upload (if any). */
  async checklist(scope, inscriptionId) {
    const ins = await assertInscription(scope, inscriptionId);
    const [types, docs] = await Promise.all([
      prisma.documentType.findMany({
        where: { schoolId: scope, isActive: true },
        orderBy: [{ order: 'asc' }, { name: 'asc' }],
      }),
      prisma.inscriptionDocument.findMany({ where: { inscriptionId: ins.id } }),
    ]);
    const byType = new Map(docs.map((d) => [d.documentTypeId, d]));
    return types.map((t) => {
      const d = byType.get(t.id);
      return {
        documentTypeId: t.id,
        name: t.name,
        required: t.required,
        document: d
          ? { id: d.id, fileName: d.fileName, contentType: d.contentType, size: d.size, uploadedAt: d.uploadedAt }
          : null,
      };
    });
  },

  /**
   * Upload (or replace) a document for a (inscription, type). `file` is
   * { buffer, filename, mimetype }. Stores in MinIO and upserts the row.
   */
  async upload(scope, inscriptionId, documentTypeId, file) {
    const ins = await assertInscription(scope, inscriptionId);
    const type = await prisma.documentType.findUnique({ where: { id: documentTypeId } });
    if (!type || type.schoolId !== scope) throw new BadRequestError("Le type de document n'existe pas");
    if (!file?.buffer?.length) throw new BadRequestError('Aucun fichier fourni');

    const objectKey = `inscriptions/${ins.id}/docs/${documentTypeId}`;
    await putObject(objectKey, file.buffer, file.buffer.length, {
      'Content-Type': file.mimetype || 'application/octet-stream',
    });

    return prisma.inscriptionDocument.upsert({
      where: { inscriptionId_documentTypeId: { inscriptionId: ins.id, documentTypeId } },
      update: { objectKey, fileName: file.filename, contentType: file.mimetype, size: file.buffer.length },
      create: {
        inscriptionId: ins.id,
        documentTypeId,
        objectKey,
        fileName: file.filename,
        contentType: file.mimetype,
        size: file.buffer.length,
      },
    });
  },

  /**
   * Resolve the inscription a student came from (scope-checked). Used so the
   * Students page can show/upload the same documents as the dossier.
   */
  async inscriptionForStudent(scope, studentId) {
    const student = await prisma.student.findUnique({
      where: { id: studentId },
      select: { schoolId: true, inscriptions: { select: { id: true }, take: 1 } },
    });
    if (!student) throw new NotFoundError('Élève introuvable');
    if (student.schoolId !== scope) throw new ForbiddenError('Élève appartient à un autre établissement');
    const inscriptionId = student.inscriptions?.[0]?.id;
    if (!inscriptionId) throw new BadRequestError("Cet élève n'a pas d'inscription à laquelle attacher des documents");
    return inscriptionId;
  },

  /** Resolve a document's object key for serving (scope-checked). */
  async getForServe(scope, documentId) {
    const doc = await prisma.inscriptionDocument.findUnique({
      where: { id: documentId },
      include: { inscription: { select: { schoolId: true } } },
    });
    if (!doc) throw new NotFoundError('Document introuvable');
    if (doc.inscription.schoolId !== scope) throw new ForbiddenError('Document appartient à un autre établissement');
    return doc;
  },

  /** Delete a document (row + MinIO object). */
  async remove(scope, documentId) {
    const doc = await this.getForServe(scope, documentId);
    await removeObject(doc.objectKey);
    await prisma.inscriptionDocument.delete({ where: { id: doc.id } });
  },
};

async function assertInscription(scope, id) {
  const ins = await prisma.inscription.findUnique({ where: { id }, select: { id: true, schoolId: true } });
  if (!ins) throw new NotFoundError('Inscription introuvable');
  if (ins.schoolId !== scope) throw new ForbiddenError('Inscription appartient à un autre établissement');
  return ins;
}
