import {
  prisma,
  NotFoundError,
  BadRequestError,
  ForbiddenError,
  assertYearWritable,
} from '@boti/core';
import { INSCRIPTION_STATUS, INSCRIPTION_TYPE } from '../schemas/inscription.schema.js';

/**
 * Réinscription = re-enrolling EXISTING students into another année. It produces
 * `reinscription`-type Inscriptions (which then go through the same validation
 * gate as new inscriptions). Bulk by nature: the year-end cohort workflow.
 *
 * Promotion (next niveau vs repeat) is an INPUT here — the caller supplies the
 * target levelId per student. The future notes/bulletins module will decide it.
 */
export const reinscriptionService = {
  /**
   * The cohort to re-enroll: students who have an enrollment in `fromYearId`
   * (optionally filtered to a source niveau). For each, suggest a default target
   * niveau (next by `order`) and flag whether they're already handled for the
   * target année (existing inscription) so the UI can skip them.
   */
  async cohort(scope, { fromYearId, toYearId, fromLevelId }) {
    await assertYearInScope(scope, fromYearId);
    await assertYearInScope(scope, toYearId);

    const enrollments = await prisma.enrollment.findMany({
      where: {
        academicYearId: fromYearId,
        student: { schoolId: scope },
        ...(fromLevelId ? { levelId: fromLevelId } : {}),
      },
      include: {
        student: { select: { id: true, firstName: true, lastName: true, masarCode: true } },
        level: { select: { id: true, labelFr: true, order: true } },
      },
      orderBy: [{ level: { order: 'asc' } }, { student: { lastName: 'asc' } }],
    });

    // All levels (to compute "next" by order) and which students already have an
    // inscription for the target année (so we don't offer them twice).
    const levels = await prisma.level.findMany({ orderBy: { order: 'asc' } });
    const nextOf = buildNextLevelMap(levels);

    const studentIds = enrollments.map((e) => e.student.id);
    const already = await prisma.inscription.findMany({
      where: { academicYearId: toYearId, studentId: { in: studentIds } },
      select: { studentId: true },
    });
    const handled = new Set(already.map((a) => a.studentId));

    return enrollments.map((e) => ({
      studentId: e.student.id,
      firstName: e.student.firstName,
      lastName: e.student.lastName,
      masarCode: e.student.masarCode,
      currentLevel: e.level ? { id: e.level.id, labelFr: e.level.labelFr } : null,
      suggestedLevelId: e.levelId ? nextOf.get(e.levelId) ?? e.levelId : null,
      alreadyHandled: handled.has(e.student.id),
    }));
  },

  /**
   * Create réinscription inscriptions (pending_validation) for the given items.
   * Each item = { studentId, levelId }. Skips students already inscribed for the
   * target année. Returns counts.
   */
  async create(scope, { toYearId, items }) {
    await assertYearInScope(scope, toYearId);
    await assertYearWritable(toYearId, scope);
    if (!items?.length) throw new BadRequestError('Aucun élève à réinscrire');

    const studentIds = [...new Set(items.map((i) => i.studentId))];
    const levelIds = [...new Set(items.map((i) => i.levelId))];

    // Validate all students belong to the école.
    const students = await prisma.student.findMany({
      where: { id: { in: studentIds } },
      select: { id: true, schoolId: true, firstName: true, lastName: true, dateOfBirth: true, gender: true, masarCode: true },
    });
    const studentMap = new Map(students.map((s) => [s.id, s]));
    for (const id of studentIds) {
      const s = studentMap.get(id);
      if (!s) throw new BadRequestError("Un élève référencé n'existe pas");
      if (s.schoolId !== scope) throw new ForbiddenError('Un élève appartient à un autre établissement');
    }

    // Validate all target levels exist.
    const levelCount = await prisma.level.count({ where: { id: { in: levelIds } } });
    if (levelCount !== levelIds.length) {
      throw new BadRequestError("Un niveau référencé n'existe pas");
    }

    // Skip students already inscribed for the target année.
    const existing = await prisma.inscription.findMany({
      where: { academicYearId: toYearId, studentId: { in: studentIds } },
      select: { studentId: true },
    });
    const skip = new Set(existing.map((e) => e.studentId));

    const toCreate = items.filter((i) => !skip.has(i.studentId));
    let created = 0;
    await prisma.$transaction(async (tx) => {
      for (const item of toCreate) {
        const s = studentMap.get(item.studentId);
        await tx.inscription.create({
          data: {
            schoolId: scope,
            academicYearId: toYearId,
            levelId: item.levelId,
            type: INSCRIPTION_TYPE.REINSCRIPTION,
            studentId: s.id,
            // Mirror identity for display/consistency.
            firstName: s.firstName,
            lastName: s.lastName,
            dateOfBirth: s.dateOfBirth,
            gender: s.gender,
            masarCode: s.masarCode,
            status: INSCRIPTION_STATUS.PENDING,
          },
        });
        created += 1;
      }
    });

    return { created, skipped: skip.size, requested: items.length };
  },
};

/**
 * Map levelId -> next levelId. Prefers the explicit `nextLevelId` set on the
 * level (so promotion can branch / cross cycles); falls back to next-by-order
 * when a level has no explicit next niveau configured.
 */
function buildNextLevelMap(levels) {
  const sorted = [...levels].sort((a, b) => a.order - b.order);
  const byOrder = new Map();
  for (let i = 0; i < sorted.length - 1; i++) {
    byOrder.set(sorted[i].id, sorted[i + 1].id);
  }
  const map = new Map();
  for (const l of levels) {
    map.set(l.id, l.nextLevelId ?? byOrder.get(l.id) ?? null);
  }
  return map;
}

async function assertYearInScope(scope, yearId) {
  const year = await prisma.academicYear.findUnique({ where: { id: yearId } });
  if (!year) throw new NotFoundError('Année scolaire introuvable');
  if (year.schoolId !== scope) {
    throw new ForbiddenError("L'année scolaire appartient à un autre établissement");
  }
}
