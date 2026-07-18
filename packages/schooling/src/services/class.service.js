import {
  prisma,
  NotFoundError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  assertYearWritable,
} from '@boti/core';
import { ENROLLMENT_STATUS } from '../schemas/enrollment.schema.js';
import { CLASS_STATUS } from '../schemas/class.schema.js';

const DETAIL_INCLUDE = {
  school: { select: { id: true, name: true } },
  level: { select: { id: true, labelFr: true, cycle: true } },
  academicYear: { select: { id: true, label: true } },
  site: { select: { id: true, name: true } },
  _count: { select: { enrollments: true } },
};

/**
 * Every method takes `scope` = the active établissement id from the token.
 * Lists are forced to that école; creates are pinned to it; get/update/delete
 * verify the row belongs to it. This is the tenant enforcement layer.
 */
export const classService = {
  async list(scope, { siteId, academicYearId, levelId, status } = {}) {
    const statusFilter = status ? { status } : { status: CLASS_STATUS.ACTIVE };
    const classes = await prisma.class.findMany({
      where: {
        schoolId: scope,
        ...statusFilter,
        ...(siteId ? { siteId } : {}),
        ...(academicYearId ? { academicYearId } : {}),
        ...(levelId ? { levelId } : {}),
      },
      orderBy: { displayName: 'asc' },
      include: DETAIL_INCLUDE,
    });
    if (!classes.length) return classes;

    // Attach a per-class gender breakdown (active enrollments only) so the UI can
    // show "Filles X% · Garçons Y%". One query for all classes, aggregated in JS.
    const ids = classes.map((c) => c.id);
    const rows = await prisma.enrollment.findMany({
      where: { classId: { in: ids }, status: ENROLLMENT_STATUS.ACTIVE },
      select: { classId: true, student: { select: { gender: true } } },
    });
    const stats = new Map(ids.map((id) => [id, { total: 0, male: 0, female: 0, unknown: 0 }]));
    for (const r of rows) {
      const s = stats.get(r.classId);
      s.total += 1;
      if (r.student?.gender === 'M') s.male += 1;
      else if (r.student?.gender === 'F') s.female += 1;
      else s.unknown += 1;
    }
    return classes.map((c) => ({ ...c, stats: stats.get(c.id) }));
  },

  async getById(scope, id) {
    const cls = await prisma.class.findUnique({
      where: { id },
      include: DETAIL_INCLUDE,
    });
    if (!cls) throw new NotFoundError('Classe introuvable');
    if (cls.schoolId !== scope) {
      throw new ForbiddenError('Classe appartient à un autre établissement');
    }
    return cls;
  },

  /** A class with its enrolled students (for the class detail page). */
  async getWithStudents(scope, id) {
    const cls = await this.getById(scope, id);
    const enrollments = await prisma.enrollment.findMany({
      where: { classId: id, status: ENROLLMENT_STATUS.ACTIVE },
      include: {
        student: {
          select: { id: true, firstName: true, lastName: true, gender: true, masarCode: true },
        },
      },
      orderBy: [{ student: { lastName: 'asc' } }, { student: { firstName: 'asc' } }],
    });
    const students = enrollments.map((e) => ({ enrollmentId: e.id, ...e.student }));
    const stats = {
      total: students.length,
      male: students.filter((s) => s.gender === 'M').length,
      female: students.filter((s) => s.gender === 'F').length,
      unknown: students.filter((s) => s.gender !== 'M' && s.gender !== 'F').length,
    };
    return { ...cls, students, stats };
  },

  async create(scope, data) {
    // Force the class into the active école regardless of client input.
    const payload = { ...data, schoolId: scope };
    await assertRefs(payload);
    await assertYearWritable(payload.academicYearId, scope);
    try {
      return await prisma.class.create({ data: payload, include: DETAIL_INCLUDE });
    } catch (err) {
      throw mapUniqueError(err);
    }
  },

  async update(scope, id, data) {
    const current = await this.getById(scope, id);
    // Never allow moving a class out of the active école.
    const payload = { ...data, schoolId: scope };
    await assertRefs({ ...current, ...payload });
    try {
      return await prisma.class.update({ where: { id }, data: payload, include: DETAIL_INCLUDE });
    } catch (err) {
      throw mapUniqueError(err);
    }
  },

  /** Archive a class (soft, reversible) with a motif. */
  async archive(scope, id, reason) {
    const cls = await this.getById(scope, id);
    if (cls.status === CLASS_STATUS.ARCHIVED) {
      throw new BadRequestError('La classe est déjà archivée');
    }
    return prisma.class.update({
      where: { id },
      data: { status: CLASS_STATUS.ARCHIVED, archiveReason: reason ?? null, archivedAt: new Date() },
      include: DETAIL_INCLUDE,
    });
  },

  /** Restore an archived class to active. */
  async restore(scope, id) {
    await this.getById(scope, id);
    return prisma.class.update({
      where: { id },
      data: { status: CLASS_STATUS.ACTIVE, archiveReason: null, archivedAt: null },
      include: DETAIL_INCLUDE,
    });
  },

  /**
   * Hard delete — removes the class permanently. Enrollments are NOT deleted:
   * the FK on enrollment.classId is SetNull, so students are simply unassigned.
   * The reason is for the audit log.
   */
  async remove(scope, id, reason) {
    const cls = await this.getById(scope, id);
    console.info(
      `[class:delete] ${cls.displayName} (${id}) dans l'école ${scope} — motif: ${reason ?? '—'}`
    );
    await prisma.class.delete({ where: { id } });
  },
};

/** Verify every referenced entity exists (and that site belongs to the school). */
async function assertRefs(data) {
  const { schoolId, levelId, academicYearId, siteId } = data;

  const [school, level, year] = await Promise.all([
    prisma.school.findUnique({ where: { id: schoolId } }),
    prisma.level.findUnique({ where: { id: levelId } }),
    prisma.academicYear.findUnique({ where: { id: academicYearId } }),
  ]);
  if (!school) throw new BadRequestError("L'établissement référencé n'existe pas");
  if (!level) throw new BadRequestError("Le niveau référencé n'existe pas");
  if (!year) throw new BadRequestError("L'année scolaire référencée n'existe pas");
  if (year.schoolId !== schoolId) {
    throw new BadRequestError("L'année scolaire n'appartient pas à cet établissement");
  }

  if (siteId) {
    const site = await prisma.site.findUnique({ where: { id: siteId } });
    if (!site) throw new BadRequestError("Le site référencé n'existe pas");
    if (site.schoolId !== schoolId) {
      throw new BadRequestError("Le site n'appartient pas à cet établissement");
    }
  }
}

/** Turn Prisma's P2002 unique-violation into a friendly Conflict. */
function mapUniqueError(err) {
  if (err?.code === 'P2002') {
    return new ConflictError(
      'Une classe avec ce niveau, cette section et ce site existe déjà pour cette année scolaire'
    );
  }
  return err;
}
