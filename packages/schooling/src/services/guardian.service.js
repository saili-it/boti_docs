import { prisma, NotFoundError, ForbiddenError, BadRequestError } from '@boti/core';

const MAX_GUARDIANS = 2;
const PARENT_SELECT = { id: true, firstName: true, lastName: true, phone: true, email: true, address: true };

/**
 * Tuteurs (guardians) of a student. A student may have up to 2, each with a
 * relationship (père/mère/tuteur) and an isPrimary flag. The primary link's
 * parent is mirrored onto Student.parentId so all single-parent reads keep
 * working. Coordinates live on the linked Parent record.
 */
export const guardianService = {
  /** Guardians of a student, primary first. Flattened link + parent shape. */
  async listForStudent(scope, studentId) {
    await assertStudentInScope(scope, studentId);
    const links = await prisma.studentGuardian.findMany({
      where: { studentId },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
      include: { parent: { select: PARENT_SELECT } },
    });
    return links.map(flatten);
  },

  /**
   * Add a guardian. With `data.parentId` it links an EXISTING guardian (shared
   * with a sibling); otherwise it creates a new Parent from the coordinates.
   * Max 2; the first guardian is always primary.
   */
  async add(scope, studentId, data) {
    await assertStudentInScope(scope, studentId);
    const existing = await prisma.studentGuardian.findMany({ where: { studentId } });
    if (existing.length >= MAX_GUARDIANS) {
      throw new BadRequestError('Un élève peut avoir au plus 2 tuteurs');
    }
    // First guardian is always primary; otherwise honour the requested flag.
    const makePrimary = existing.length === 0 ? true : Boolean(data.isPrimary);

    // Attaching an existing guardian: validate scope + no duplicate link.
    if (data.parentId) {
      const parent = await prisma.parent.findUnique({
        where: { id: data.parentId },
        select: { id: true, schoolId: true },
      });
      if (!parent) throw new NotFoundError('Tuteur introuvable');
      if (parent.schoolId !== scope) throw new ForbiddenError('Tuteur appartient à un autre établissement');
      const dup = await prisma.studentGuardian.findFirst({ where: { studentId, parentId: data.parentId } });
      if (dup) throw new BadRequestError('Ce tuteur est déjà lié à cet élève');
    }

    return prisma.$transaction(async (tx) => {
      if (makePrimary) {
        await tx.studentGuardian.updateMany({ where: { studentId }, data: { isPrimary: false } });
      }

      // Reuse the existing Parent, or create a new one from the coordinates.
      let parentId = data.parentId;
      if (!parentId) {
        const parent = await tx.parent.create({
          data: {
            schoolId: scope,
            firstName: data.firstName,
            lastName: data.lastName,
            phone: data.phone ?? null,
            email: data.email || null,
            address: data.address ?? null,
          },
        });
        parentId = parent.id;
      }

      const link = await tx.studentGuardian.create({
        data: { studentId, parentId, relationship: data.relationship, isPrimary: makePrimary },
        include: { parent: { select: PARENT_SELECT } },
      });
      await syncPrimaryPointer(tx, studentId);
      return flatten(link);
    });
  },

  /**
   * Existing guardians (Parents) in the school that can be attached to this
   * student — for the "tuteur existant" picker. Excludes parents already linked
   * to this student. Searchable by name/phone.
   */
  async searchCandidates(scope, studentId, { q, limit = 20 } = {}) {
    await assertStudentInScope(scope, studentId);
    const linked = await prisma.studentGuardian.findMany({ where: { studentId }, select: { parentId: true } });
    const linkedIds = linked.map((l) => l.parentId);
    const parents = await prisma.parent.findMany({
      where: {
        schoolId: scope,
        ...(linkedIds.length ? { id: { notIn: linkedIds } } : {}),
        ...(q
          ? {
              OR: [
                { firstName: { contains: q, mode: 'insensitive' } },
                { lastName: { contains: q, mode: 'insensitive' } },
                { phone: { contains: q } },
              ],
            }
          : {}),
      },
      select: { ...PARENT_SELECT, _count: { select: { students: true } } },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      take: limit,
    });
    return parents.map((p) => ({
      parentId: p.id,
      firstName: p.firstName,
      lastName: p.lastName,
      phone: p.phone,
      email: p.email,
      address: p.address,
      studentCount: p._count.students,
    }));
  },

  /**
   * The student's fratrie: other active students in the school who share at
   * least one guardian (same parentId in student_guardians). Half-siblings
   * (sharing only one of two guardians) included. De-duplicated by student.
   */
  async listSiblings(scope, studentId) {
    await assertStudentInScope(scope, studentId);
    const links = await prisma.studentGuardian.findMany({ where: { studentId }, select: { parentId: true } });
    const parentIds = links.map((l) => l.parentId);
    if (!parentIds.length) return [];

    const sibLinks = await prisma.studentGuardian.findMany({
      where: {
        parentId: { in: parentIds },
        studentId: { not: studentId },
        student: { is: { schoolId: scope, status: 'active' } },
      },
      select: { studentId: true, student: { select: { id: true, firstName: true, lastName: true } } },
    });

    // De-dupe: a full sibling sharing 2 parents appears twice.
    const byId = new Map();
    for (const l of sibLinks) {
      if (!byId.has(l.studentId)) byId.set(l.studentId, l.student);
    }
    return [...byId.values()].sort((a, b) =>
      `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`, 'fr')
    );
  },

  /** Update a guardian's relationship / coordinates / primary flag. */
  async update(scope, studentId, linkId, data) {
    await assertStudentInScope(scope, studentId);
    const link = await prisma.studentGuardian.findUnique({ where: { id: linkId } });
    if (!link || link.studentId !== studentId) throw new NotFoundError('Tuteur introuvable');

    return prisma.$transaction(async (tx) => {
      // Parent coordinates (only the provided fields).
      const parentPatch = {};
      if (data.firstName !== undefined) parentPatch.firstName = data.firstName;
      if (data.lastName !== undefined) parentPatch.lastName = data.lastName;
      if (data.phone !== undefined) parentPatch.phone = data.phone ?? null;
      if (data.email !== undefined) parentPatch.email = data.email || null;
      if (data.address !== undefined) parentPatch.address = data.address ?? null;
      if (Object.keys(parentPatch).length) {
        await tx.parent.update({ where: { id: link.parentId }, data: parentPatch });
      }

      // Promote to primary if requested (demote the others). We never demote via
      // an explicit false — the primary changes only by promoting another.
      if (data.isPrimary === true) {
        await tx.studentGuardian.updateMany({ where: { studentId }, data: { isPrimary: false } });
      }
      const updated = await tx.studentGuardian.update({
        where: { id: linkId },
        data: {
          ...(data.relationship !== undefined ? { relationship: data.relationship } : {}),
          ...(data.isPrimary === true ? { isPrimary: true } : {}),
        },
        include: { parent: { select: PARENT_SELECT } },
      });
      await syncPrimaryPointer(tx, studentId);
      return flatten(updated);
    });
  },

  /** Remove a guardian; promote the oldest remaining if the primary was removed. */
  async remove(scope, studentId, linkId) {
    await assertStudentInScope(scope, studentId);
    const link = await prisma.studentGuardian.findUnique({ where: { id: linkId } });
    if (!link || link.studentId !== studentId) throw new NotFoundError('Tuteur introuvable');

    await prisma.$transaction(async (tx) => {
      await tx.studentGuardian.delete({ where: { id: linkId } });

      // If we removed the primary, promote the oldest remaining guardian.
      if (link.isPrimary) {
        const next = await tx.studentGuardian.findFirst({
          where: { studentId },
          orderBy: { createdAt: 'asc' },
        });
        if (next) {
          await tx.studentGuardian.update({ where: { id: next.id }, data: { isPrimary: true } });
        }
      }

      // Delete the Parent if it's now orphaned (no students, prospects, links).
      const parent = await tx.parent.findUnique({
        where: { id: link.parentId },
        include: { _count: { select: { students: true, prospects: true, guardianLinks: true } } },
      });
      if (parent && parent._count.students === 0 && parent._count.prospects === 0 && parent._count.guardianLinks === 0) {
        await tx.parent.delete({ where: { id: link.parentId } });
      }

      await syncPrimaryPointer(tx, studentId);
    });
  },
};

/* ------------------------------------------------------------------ helpers */

function flatten(link) {
  const p = link.parent ?? {};
  return {
    id: link.id,
    relationship: link.relationship,
    isPrimary: link.isPrimary,
    parentId: link.parentId,
    firstName: p.firstName ?? null,
    lastName: p.lastName ?? null,
    phone: p.phone ?? null,
    email: p.email ?? null,
    address: p.address ?? null,
  };
}

async function assertStudentInScope(scope, studentId) {
  const student = await prisma.student.findUnique({ where: { id: studentId }, select: { id: true, schoolId: true } });
  if (!student) throw new NotFoundError('Élève introuvable');
  if (student.schoolId !== scope) throw new ForbiddenError('Élève appartient à un autre établissement');
  return student;
}

/**
 * Keep Student.parentId pointing at the primary guardian's parent (or NULL when
 * the student has no guardians). Runs inside the caller's transaction.
 */
async function syncPrimaryPointer(tx, studentId) {
  const primary = await tx.studentGuardian.findFirst({ where: { studentId, isPrimary: true } });
  await tx.student.update({ where: { id: studentId }, data: { parentId: primary?.parentId ?? null } });
}
