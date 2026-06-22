import { prisma, NotFoundError, ConflictError } from '@boti/core';

export const groupService = {
  async list() {
    return prisma.group.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { schools: true } } },
    });
  },

  async getById(id) {
    const group = await prisma.group.findUnique({
      where: { id },
      include: { _count: { select: { schools: true } } },
    });
    if (!group) throw new NotFoundError('Group not found');
    return group;
  },

  async create(data) {
    if (data.code) {
      const existing = await prisma.group.findUnique({ where: { code: data.code } });
      if (existing) throw new ConflictError('A group with this code already exists');
    }
    return prisma.group.create({ data });
  },

  async update(id, data) {
    await this.getById(id);
    if (data.code) {
      const existing = await prisma.group.findUnique({ where: { code: data.code } });
      if (existing && existing.id !== id) {
        throw new ConflictError('A group with this code already exists');
      }
    }
    return prisma.group.update({ where: { id }, data });
  },

  async remove(id) {
    await this.getById(id);
    const schools = await prisma.school.count({ where: { groupId: id } });
    if (schools > 0) {
      throw new ConflictError(
        `Group has ${schools} school(s) and cannot be deleted`
      );
    }
    await prisma.group.delete({ where: { id } });
  },
};
