import { prisma, NotFoundError, ForbiddenError, BadRequestError } from '@boti/core';
import { STUDENT_STATUS } from '../schemas/student.schema.js';
import { ENROLLMENT_STATUS } from '../schemas/enrollment.schema.js';

const INCLUDE = {
  parent: {
    select: {
      id: true,
      user: { select: { id: true, firstName: true, lastName: true, email: true } },
    },
  },
  _count: { select: { enrollments: true } },
  // Active enrollments (most recent first) to derive the current class + niveau.
  enrollments: {
    where: { status: ENROLLMENT_STATUS.ACTIVE },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      level: { select: { id: true, labelFr: true, cycle: true } },
      class: { select: { id: true, displayName: true } },
      academicYear: { select: { id: true, label: true } },
    },
  },
  // The inscription a student came from (to reach their uploaded documents).
  inscriptions: { select: { id: true, documents: { select: { documentTypeId: true } } } },
};

/** Pull out the "current" enrollment (most recent active) as class+level. */
function currentScolarite(enrollments) {
  const e = enrollments?.[0];
  if (!e) return null;
  return {
    levelId: e.level?.id ?? null,
    levelLabel: e.level?.labelFr ?? null,
    cycle: e.level?.cycle ?? null,
    classId: e.class?.id ?? null,
    className: e.class?.displayName ?? null,
    academicYear: e.academicYear?.label ?? null,
  };
}

/**
 * Attach a `documents` summary to each student: how many REQUIRED document types
 * the école has, how many the student provided (via their inscription) and which
 * are missing. Students without an inscription get a null summary.
 */
async function withDocumentSummary(scope, students) {
  if (!students.length) return students;
  const requiredTypes = await prisma.documentType.findMany({
    where: { schoolId: scope, isActive: true, required: true },
    select: { id: true, name: true },
  });
  const requiredIds = requiredTypes.map((t) => t.id);

  return students.map((s) => {
    const { inscriptions, enrollments, ...rest } = s;
    const current = currentScolarite(enrollments);
    const insc = inscriptions?.[0];

    let documents = null;
    if (insc && requiredIds.length > 0) {
      const provided = new Set(insc.documents.map((d) => d.documentTypeId));
      const missing = requiredTypes.filter((t) => !provided.has(t.id));
      documents = {
        required: requiredIds.length,
        provided: requiredIds.filter((id) => provided.has(id)).length,
        missing: missing.length,
        missingNames: missing.map((t) => t.name),
      };
    }
    return { ...rest, inscriptionId: insc?.id ?? null, current, documents };
  });
}

/**
 * Students are scoped to the active établissement (`scope`). A student's class
 * is NOT stored here — it lives on their Enrollment (which may be unassigned).
 */
export const studentService = {
  async list(scope, { levelId, academicYearId, unassigned, status } = {}) {
    // When any enrollment filter is given, constrain via the enrollments relation.
    const enrollmentFilter =
      levelId || academicYearId || unassigned
        ? {
            enrollments: {
              some: {
                ...(levelId ? { levelId } : {}),
                ...(academicYearId ? { academicYearId } : {}),
                ...(unassigned ? { classId: null } : {}),
              },
            },
          }
        : {};

    // Default to active students only; pass status to see archived ones.
    const statusFilter = status ? { status } : { status: STUDENT_STATUS.ACTIVE };

    const students = await prisma.student.findMany({
      where: { schoolId: scope, ...statusFilter, ...enrollmentFilter },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      include: INCLUDE,
    });
    return withDocumentSummary(scope, students);
  },

  async getById(scope, id) {
    const student = await prisma.student.findUnique({ where: { id }, include: INCLUDE });
    if (!student) throw new NotFoundError('Student not found');
    if (student.schoolId !== scope) {
      throw new ForbiddenError('Student belongs to another établissement');
    }
    const [enriched] = await withDocumentSummary(scope, [student]);
    return enriched;
  },

  /**
   * Full student detail for the profile page: identity + complete scolarité
   * (enrollment history, all statuses) + the originating inscription's facture
   * (the dossier/paiements link).
   */
  async getDetail(scope, id) {
    const student = await prisma.student.findUnique({
      where: { id },
      include: {
        enrollments: {
          orderBy: [{ academicYear: { startDate: 'desc' } }, { createdAt: 'desc' }],
          select: {
            id: true,
            status: true,
            level: { select: { id: true, labelFr: true, cycle: true } },
            class: { select: { id: true, displayName: true } },
            academicYear: { select: { id: true, label: true } },
          },
        },
        inscriptions: {
          select: {
            id: true,
            status: true,
            facture: { select: { id: true, number: true, status: true, totalAmount: true, paidAmount: true } },
          },
        },
      },
    });
    if (!student) throw new NotFoundError('Student not found');
    if (student.schoolId !== scope) {
      throw new ForbiddenError('Student belongs to another établissement');
    }
    const inscription = student.inscriptions?.[0] ?? null;
    const { inscriptions, ...rest } = student;
    return {
      ...rest,
      enrollments: student.enrollments,
      inscription: inscription
        ? { id: inscription.id, status: inscription.status, facture: inscription.facture }
        : null,
    };
  },

  async create(scope, data) {
    if (data.parentId) await assertParentExists(data.parentId);
    return prisma.student.create({ data: { ...data, schoolId: scope }, include: INCLUDE });
  },

  async update(scope, id, data) {
    await this.getById(scope, id);
    const { schoolId, ...rest } = data; // école fixed by scope
    if (rest.parentId) await assertParentExists(rest.parentId);
    return prisma.student.update({ where: { id }, data: rest, include: INCLUDE });
  },

  /**
   * Archive a student (soft, reversible) with a motif. The student is kept in the
   * DB but drops out of the default (active) lists. Enrollments are untouched.
   */
  async archive(scope, id, reason) {
    const student = await this.getById(scope, id);
    if (student.status === STUDENT_STATUS.ARCHIVED) {
      throw new BadRequestError('Student is already archived');
    }
    return prisma.student.update({
      where: { id },
      data: {
        status: STUDENT_STATUS.ARCHIVED,
        archiveReason: reason ?? null,
        archivedAt: new Date(),
      },
      include: INCLUDE,
    });
  },

  /** Restore an archived student back to active. */
  async restore(scope, id) {
    await this.getById(scope, id);
    return prisma.student.update({
      where: { id },
      data: { status: STUDENT_STATUS.ACTIVE, archiveReason: null, archivedAt: null },
      include: INCLUDE,
    });
  },

  /**
   * Hard delete — removes the student permanently from the DB. Enrollments,
   * attendances and grades cascade (per the schema FKs), so there is no
   * "remove enrollments first" step. The `reason` is for the audit log only
   * (the row itself is gone).
   */
  async remove(scope, id, reason) {
    const student = await this.getById(scope, id);
    // Audit line (the row is about to be physically removed).
    console.info(
      `[student:delete] ${student.firstName} ${student.lastName} (${id}) in école ${scope} — motif: ${reason ?? '—'}`
    );
    await prisma.student.delete({ where: { id } });
  },
};

async function assertParentExists(parentId) {
  const parent = await prisma.parent.findUnique({ where: { id: parentId } });
  if (!parent) throw new BadRequestError('Referenced parent does not exist');
}
