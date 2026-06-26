import { prisma, NotFoundError, ForbiddenError, ConflictError } from '@boti/core';

/** Configurable inscription document types, scoped to the active établissement. */
export const documentTypeService = {
  async list(scope) {
    return prisma.documentType.findMany({
      where: { schoolId: scope },
      orderBy: [{ order: 'asc' }, { name: 'asc' }],
    });
  },

  async getById(scope, id) {
    const row = await prisma.documentType.findUnique({ where: { id } });
    if (!row) throw new NotFoundError('Document type not found');
    if (row.schoolId !== scope) throw new ForbiddenError('Document type belongs to another établissement');
    return row;
  },

  async create(scope, data) {
    try {
      return await prisma.documentType.create({ data: { ...data, schoolId: scope } });
    } catch (e) {
      if (e?.code === 'P2002') throw new ConflictError('A document type with this name already exists');
      throw e;
    }
  },

  async update(scope, id, data) {
    await this.getById(scope, id);
    try {
      return await prisma.documentType.update({ where: { id }, data });
    } catch (e) {
      if (e?.code === 'P2002') throw new ConflictError('A document type with this name already exists');
      throw e;
    }
  },

  async remove(scope, id) {
    await this.getById(scope, id);
    await prisma.documentType.delete({ where: { id } });
  },
};
