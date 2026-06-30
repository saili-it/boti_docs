import { prisma, BadRequestError, ForbiddenError } from '@boti/core';
import { academicYearService } from './academic-year.service.js';

/**
 * Planification — enrollment objectives per niveau (module_01 §5.4).
 *
 * The grid shows two années side by side for the active établissement:
 *   - CURRENT année (réel, read-only): inscrits, classes ouvertes, moyenne/classe
 *       computed from validated enrollments + classes.
 *   - NEXT année (objectifs, editable): Classes ciblées + Moyenne par classe,
 *       with Effectif cible = classes × moyenne (auto). Saved per niveau.
 */
export const planificationService = {
  /** The grid: one row per active niveau, with actuals (current) + targets (next). */
  async grid(scope, { currentYearId, nextYearId } = {}) {
    // Ensure the current + next année exist and isCurrent is flagged, regardless
    // of whether the Academic Years page was opened first. Idempotent.
    await academicYearService.list(scope);

    const [current, next] = await Promise.all([
      resolveYear(scope, currentYearId, true),
      resolveYear(scope, nextYearId, false),
    ]);

    const levels = await prisma.level.findMany({
      where: { isActive: true },
      orderBy: { order: 'asc' },
      select: { id: true, labelFr: true, cycle: true, order: true },
    });

    // Actuals for the CURRENT année + already-enrolled for the NEXT année (the
    // progress toward target as réinscriptions/inscriptions for next year land).
    const [actualsByLevel, nextByLevel] = await Promise.all([
      current ? computeActuals(scope, current.id) : Promise.resolve({}),
      next ? computeActuals(scope, next.id) : Promise.resolve({}),
    ]);

    // Saved targets for the NEXT année.
    const targets = next
      ? await prisma.enrollmentObjective.findMany({
          where: { schoolId: scope, academicYearId: next.id },
        })
      : [];
    const targetByLevel = Object.fromEntries(targets.map((t) => [t.levelId, t]));

    const rows = levels.map((lvl) => {
      const a = actualsByLevel[lvl.id] || { inscriptions: 0, classes: 0 };
      const t = targetByLevel[lvl.id];
      const targetHeadcount = t?.targetHeadcount ?? 0;
      // Already enrolled (validated) for next year — progress against the target.
      const enrolled = nextByLevel[lvl.id]?.inscriptions ?? 0;
      return {
        level: lvl,
        actual: {
          inscriptions: a.inscriptions,
          classes: a.classes,
          avgPerClass: a.classes > 0 ? Math.round(a.inscriptions / a.classes) : 0,
        },
        target: {
          targetClasses: t?.targetClasses ?? 0,
          targetAvgPerClass: t?.targetAvgPerClass ?? 0,
          targetHeadcount,
        },
        progress: {
          enrolled, // validated enrollments for next année
          remaining: Math.max(0, targetHeadcount - enrolled),
          pct: targetHeadcount > 0 ? Math.round((enrolled / targetHeadcount) * 100) : 0,
        },
      };
    });

    return {
      currentYear: current ? { id: current.id, label: current.label } : null,
      nextYear: next ? { id: next.id, label: next.label } : null,
      rows,
    };
  },

  /**
   * Capacity status for a (niveau, année) vs its planification target. Used to
   * warn during inscription: remaining seats, full, or waitlist. Soft — never
   * blocks; planification can change anytime.
   */
  async capacity(scope, { levelId, academicYearId }) {
    const objective = await prisma.enrollmentObjective.findUnique({
      where: { schoolId_academicYearId_levelId: { schoolId: scope, academicYearId, levelId } },
    });
    const target = objective?.targetHeadcount ?? 0;

    // Count pending + validated + completed inscriptions for this niveau/année
    // (a dossier in progress already "takes a seat").
    const taken = await prisma.inscription.count({
      where: {
        schoolId: scope,
        levelId,
        academicYearId,
        status: { in: ['pending_validation', 'validated', 'completed'] },
      },
    });

    const remaining = target > 0 ? Math.max(0, target - taken) : null;
    let status = 'no_target'; // no plan set → no limit
    if (target > 0) {
      if (taken >= target) status = 'full';
      else if (remaining <= Math.max(1, Math.ceil(target * 0.1))) status = 'almost_full';
      else status = 'open';
    }
    return { target, taken, remaining, status, waitlist: target > 0 && taken >= target };
  },

  /** Save the target for one niveau (next année). Effectif = classes × moyenne. */
  async saveTarget(scope, { academicYearId, levelId, targetClasses, targetAvgPerClass }) {
    await assertYearInScope(scope, academicYearId);
    const level = await prisma.level.findUnique({ where: { id: levelId } });
    if (!level) throw new BadRequestError("Le niveau référencé n'existe pas");

    const classes = Math.max(0, targetClasses | 0);
    const avg = Math.max(0, targetAvgPerClass | 0);
    const headcount = classes * avg;

    return prisma.enrollmentObjective.upsert({
      where: {
        schoolId_academicYearId_levelId: { schoolId: scope, academicYearId, levelId },
      },
      update: { targetClasses: classes, targetAvgPerClass: avg, targetHeadcount: headcount },
      create: {
        schoolId: scope,
        academicYearId,
        levelId,
        targetClasses: classes,
        targetAvgPerClass: avg,
        targetHeadcount: headcount,
      },
    });
  },
};

/** Enrollments + classes per niveau for an année (the "réel" side). */
async function computeActuals(scope, academicYearId) {
  const [enrollGroups, classGroups] = await Promise.all([
    prisma.enrollment.groupBy({
      by: ['levelId'],
      where: { academicYearId, student: { schoolId: scope } },
      _count: { _all: true },
    }),
    prisma.class.groupBy({
      by: ['levelId'],
      where: { academicYearId, schoolId: scope },
      _count: { _all: true },
    }),
  ]);
  const out = {};
  for (const g of enrollGroups) {
    out[g.levelId] = { inscriptions: g._count._all, classes: 0 };
  }
  for (const g of classGroups) {
    out[g.levelId] = { ...(out[g.levelId] || { inscriptions: 0 }), classes: g._count._all };
  }
  return out;
}

/** Resolve an année by id (validated in scope) or fall back to current/next by flag. */
async function resolveYear(scope, id, wantCurrent) {
  if (id) {
    const y = await prisma.academicYear.findUnique({ where: { id } });
    if (!y || y.schoolId !== scope) {
      throw new ForbiddenError("L'année scolaire appartient à un autre établissement");
    }
    return y;
  }
  if (wantCurrent) {
    return prisma.academicYear.findFirst({ where: { schoolId: scope, isCurrent: true } });
  }
  // next = the année right after the current one (by startDate).
  const current = await prisma.academicYear.findFirst({
    where: { schoolId: scope, isCurrent: true },
  });
  if (!current) return null;
  return prisma.academicYear.findFirst({
    where: { schoolId: scope, startDate: { gt: current.startDate } },
    orderBy: { startDate: 'asc' },
  });
}

async function assertYearInScope(scope, academicYearId) {
  const y = await prisma.academicYear.findUnique({ where: { id: academicYearId } });
  if (!y) throw new BadRequestError("L'année scolaire référencée n'existe pas");
  if (y.schoolId !== scope) {
    throw new ForbiddenError("L'année scolaire appartient à un autre établissement");
  }
}
