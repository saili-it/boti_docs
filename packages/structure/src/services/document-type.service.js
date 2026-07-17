import { prisma, NotFoundError, ForbiddenError, ConflictError } from '@boti/core';

/** Configurable inscription document types, scoped to the active établissement. */
export const documentTypeService = {
  async list(scope, { category } = {}) {
    return prisma.documentType.findMany({
      where: { schoolId: scope, ...(category ? { category } : {}) },
      orderBy: [{ order: 'asc' }, { name: 'asc' }],
    });
  },

  async getById(scope, id) {
    const row = await prisma.documentType.findUnique({ where: { id } });
    if (!row) throw new NotFoundError('Type de document introuvable');
    if (row.schoolId !== scope) throw new ForbiddenError("Le type de document appartient à un autre établissement");
    return row;
  },

  async create(scope, data) {
    try {
      return await prisma.documentType.create({ data: { ...data, schoolId: scope } });
    } catch (e) {
      if (e?.code === 'P2002') throw new ConflictError('Un type de document avec ce nom existe déjà');
      throw e;
    }
  },

  async update(scope, id, data) {
    await this.getById(scope, id);
    try {
      return await prisma.documentType.update({ where: { id }, data });
    } catch (e) {
      if (e?.code === 'P2002') throw new ConflictError('Un type de document avec ce nom existe déjà');
      throw e;
    }
  },

  /**
   * Delete a document type — ONLY when nothing uses it. Its FKs cascade, so a
   * blind delete would wipe every uploaded pièce of this type across all
   * dossiers (inscription documents) and the exit-document records that
   * reference it. Any usage blocks it; deactivate (isActive:false) instead to
   * retire a type while keeping its history.
   */
  async remove(scope, id) {
    await this.getById(scope, id);
    const [uploaded, exitDocs] = await Promise.all([
      prisma.inscriptionDocument.count({ where: { documentTypeId: id } }),
      prisma.studentExitDocument.count({ where: { documentTypeId: id } }),
    ]);
    const blockers = [];
    if (uploaded > 0) blockers.push(`${uploaded} pièce(s) déposée(s)`);
    if (exitDocs > 0) blockers.push(`${exitDocs} document(s) de sortie`);
    if (blockers.length > 0) {
      throw new ConflictError(
        `Impossible de supprimer le type de document : il est utilisé par ${blockers.join(', ')}. ` +
          `Désactivez-le plutôt pour le retirer sans perdre l'historique.`
      );
    }
    await prisma.documentType.delete({ where: { id } });
  },
};
