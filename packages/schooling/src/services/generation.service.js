import { prisma, BadRequestError, ForbiddenError, NotFoundError, assertYearWritable } from '@boti/core';

// Default section names for plan-based generation (PS-GREEN, PS-RED…).
const SECTION_NAMES = ['GREEN', 'RED', 'WHITE', 'BLUE', 'YELLOW', 'ORANGE', 'PURPLE', 'PINK'];

/**
 * Bulk affectation ("génération des classes"). For a niveau + année, takes the
 * enrolled students and distributes them across sections, creating/reusing the
 * Class rows and setting each enrollment's classId in one transaction.
 *
 * This is where *inscription* becomes *affectation* (module_01 §5.2).
 */
export const generationService = {
  /** Show what a generation would act on, without changing anything. */
  async preview(scope, { levelId, academicYearId }) {
    const { level, year } = await assertLevelAndYear(scope, levelId, academicYearId);

    const [unassigned, assigned, existingClasses] = await Promise.all([
      prisma.enrollment.count({
        where: { levelId, academicYearId, classId: null, student: { schoolId: scope } },
      }),
      prisma.enrollment.count({
        where: {
          levelId,
          academicYearId,
          classId: { not: null },
          student: { schoolId: scope },
        },
      }),
      prisma.class.findMany({
        where: { schoolId: scope, levelId, academicYearId },
        select: { id: true, section: true, displayName: true, capacity: true },
        orderBy: { section: 'asc' },
      }),
    ]);

    return {
      level: { id: level.id, labelFr: level.labelFr },
      academicYear: { id: year.id, label: year.label },
      unassignedCount: unassigned,
      assignedCount: assigned,
      existingClasses,
    };
  },

  /**
   * Generate classes straight from the planification target for a niveau/année:
   * creates `targetClasses` sections at `targetAvgPerClass` capacity, auto-named
   * (PS-GREEN, PS-RED…), and balances any unassigned enrolled students across
   * them. Returns the created classes + affected count.
   */
  async generateFromPlan(scope, { levelId, academicYearId }) {
    const { level } = await assertLevelAndYear(scope, levelId, academicYearId);

    const objective = await prisma.enrollmentObjective.findUnique({
      where: { schoolId_academicYearId_levelId: { schoolId: scope, academicYearId, levelId } },
    });
    if (!objective || objective.targetClasses < 1) {
      throw new BadRequestError(
        'Aucun objectif de planification pour ce niveau. Définissez d\'abord "Classes ciblées".'
      );
    }

    const capacity = objective.targetAvgPerClass > 0 ? objective.targetAvgPerClass : null;
    const sections = Array.from({ length: objective.targetClasses }, (_, i) => ({
      section: SECTION_NAMES[i] ?? `S${i + 1}`,
      displayName: `${level.labelFr} ${SECTION_NAMES[i] ?? `S${i + 1}`}`,
      capacity,
      siteId: null,
    }));

    // Balanced distribution of unassigned enrollments (assigned ones stay put).
    // allowEmpty: still create the sections even if no students are enrolled yet
    // (the "générer d'abord, remplir ensuite" flow).
    return this.generate(scope, {
      levelId,
      academicYearId,
      sections,
      mode: 'balanced',
      assignments: [],
      includeAssigned: false,
      allowEmpty: true,
    });
  },

  /** Run the distribution. Returns the created/updated classes + affected count. */
  async generate(scope, input) {
    const { levelId, academicYearId, sections, mode, assignments, includeAssigned, allowEmpty } = input;
    const { level } = await assertLevelAndYear(scope, levelId, academicYearId);
    await assertYearWritable(academicYearId, scope);

    // Validate any provided sites belong to the école.
    const siteIds = [...new Set(sections.map((s) => s.siteId).filter(Boolean))];
    if (siteIds.length) {
      const ok = await prisma.site.count({ where: { id: { in: siteIds }, schoolId: scope } });
      if (ok !== siteIds.length) {
        throw new BadRequestError("Un ou plusieurs sites n'appartiennent pas à cet établissement");
      }
    }

    // Pull the enrollments to distribute.
    const enrollments = await prisma.enrollment.findMany({
      where: {
        levelId,
        academicYearId,
        student: { schoolId: scope },
        ...(includeAssigned ? {} : { classId: null }),
      },
      orderBy: [{ student: { lastName: 'asc' } }, { student: { firstName: 'asc' } }],
      select: { id: true },
    });
    if (enrollments.length === 0 && !allowEmpty) {
      throw new BadRequestError('Aucune inscription à répartir pour ce niveau / année');
    }

    // Build the section -> enrollmentIds plan.
    const plan = buildPlan({ enrollments, sections, mode, assignments });

    // Capacity guard (only for sections that declare a capacity).
    for (const s of sections) {
      const count = plan.get(s.section)?.length ?? 0;
      if (s.capacity != null && count > s.capacity) {
        throw new BadRequestError(
          `La section "${s.section}" contiendrait ${count} élèves, dépassant la capacité ${s.capacity}`
        );
      }
    }

    // One transaction: upsert each Class, then point its enrollments at it.
    const result = await prisma.$transaction(async (tx) => {
      const classes = [];
      let affected = 0;

      for (const s of sections) {
        const ids = plan.get(s.section) ?? [];
        const cls = await upsertClass(tx, {
          scope,
          levelId,
          academicYearId,
          section: s.section,
          displayName: s.displayName ?? `${level.labelFr} ${s.section}`,
          capacity: s.capacity,
          siteId: s.siteId ?? null,
        });
        if (ids.length) {
          const upd = await tx.enrollment.updateMany({
            where: { id: { in: ids } },
            data: { classId: cls.id },
          });
          affected += upd.count;
        }
        classes.push({ ...cls, assignedCount: ids.length });
      }

      return { affected, classes };
    });

    return result;
  },
};

/** Distribute enrollments into sections per the chosen mode. */
function buildPlan({ enrollments, sections, mode, assignments }) {
  const plan = new Map(sections.map((s) => [s.section, []]));

  if (mode === 'manual') {
    const known = new Set(enrollments.map((e) => e.id));
    for (const a of assignments) {
      if (!known.has(a.enrollmentId)) {
        throw new BadRequestError(
          `L'inscription ${a.enrollmentId} n'est pas une inscription éligible (non affectée) pour ce niveau`
        );
      }
      plan.get(a.section).push(a.enrollmentId);
    }
    return plan;
  }

  // balanced: round-robin across sections for an even split.
  const labels = sections.map((s) => s.section);
  enrollments.forEach((e, i) => {
    plan.get(labels[i % labels.length]).push(e.id);
  });
  return plan;
}

/** Create the Class for (école, niveau, année, section, site) or reuse if it exists. */
async function upsertClass(tx, { scope, levelId, academicYearId, section, displayName, capacity, siteId }) {
  const existing = await tx.class.findFirst({
    where: { schoolId: scope, levelId, academicYearId, section, siteId },
  });
  if (existing) {
    return tx.class.update({
      where: { id: existing.id },
      data: { displayName, ...(capacity != null ? { capacity } : {}) },
    });
  }
  return tx.class.create({
    data: {
      schoolId: scope,
      levelId,
      academicYearId,
      section,
      displayName,
      siteId,
      ...(capacity != null ? { capacity } : {}),
    },
  });
}

async function assertLevelAndYear(scope, levelId, academicYearId) {
  const [level, year] = await Promise.all([
    prisma.level.findUnique({ where: { id: levelId } }),
    prisma.academicYear.findUnique({ where: { id: academicYearId } }),
  ]);
  if (!level) throw new NotFoundError('Niveau introuvable');
  if (!year) throw new NotFoundError('Année scolaire introuvable');
  if (year.schoolId !== scope) {
    throw new ForbiddenError("L'année scolaire appartient à un autre établissement");
  }
  return { level, year };
}
