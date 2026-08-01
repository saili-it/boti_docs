import { prisma } from '@boti/core';

/** Short FR month labels for the revenue chart (index 0 = Jan). */
const MONTHS_FR = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];

/**
 * Dashboard aggregates for the active établissement. Everything is scoped to
 * `scope` (the active schoolId) and, where it makes sense, to the current
 * academic year (AcademicYear.isCurrent). Computed server-side so the client
 * makes a single call instead of pulling several full lists.
 */
export const dashboardService = {
  async overview(scope, { includeRevenue = true } = {}) {
    const currentYear = await prisma.academicYear.findFirst({
      where: { schoolId: scope, isCurrent: true },
      select: { id: true, label: true, startDate: true },
    });
    const yearId = currentYear?.id;

    const [
      studentsActive,
      male,
      female,
      employeesActive,
      classesActive,
      inscriptionsPending,
      enrollmentsThisYear,
    ] = await Promise.all([
      prisma.student.count({ where: { schoolId: scope, status: 'active' } }),
      prisma.student.count({ where: { schoolId: scope, status: 'active', gender: 'M' } }),
      prisma.student.count({ where: { schoolId: scope, status: 'active', gender: 'F' } }),
      prisma.employee.count({ where: { schoolId: scope, status: 'active' } }),
      // A Class has no `status` column — it exists for an année or it does not,
      // and filtering on one made Prisma reject the query, which 500'd the whole
      // dashboard. Scoping to the current année is the filter that was meant.
      prisma.class.count({
        where: { schoolId: scope, ...(yearId ? { academicYearId: yearId } : {}) },
      }),
      prisma.inscription.count({ where: { schoolId: scope, status: 'pending_validation' } }),
      yearId
        ? prisma.enrollment.count({ where: { student: { schoolId: scope }, academicYearId: yearId } })
        : Promise.resolve(0),
    ]);

    const noGender = Math.max(studentsActive - male - female, 0);

    return {
      year: currentYear ?? null,
      counts: {
        students: studentsActive,
        employees: employeesActive,
        classes: classesActive,
        inscriptionsPending,
        enrollmentsThisYear,
      },
      gender: { male, female, unknown: noGender },
      // Money is only returned to a caller allowed to see it; the rest of the
      // dashboard is the same for everyone (see dashboard.routes).
      revenue: includeRevenue ? await monthlyRevenue(scope, currentYear?.startDate) : null,
      recentInscriptions: await recentInscriptions(scope),
    };
  },
};

/**
 * Revenue per month over the 12 months starting at the academic year's start
 * (falls back to the trailing 12 calendar months). Sums Payment.amount by the
 * month the money was actually received (paidAt).
 */
async function monthlyRevenue(scope, yearStart) {
  const start = startOfMonth(yearStart ? new Date(yearStart) : monthsAgo(11));
  const end = addMonths(start, 12);

  const payments = await prisma.payment.findMany({
    where: { facture: { schoolId: scope }, paidAt: { gte: start, lt: end } },
    select: { amount: true, paidAt: true },
  });

  // 12 buckets aligned to the window.
  const buckets = Array.from({ length: 12 }, (_, i) => {
    const d = addMonths(start, i);
    return { key: MONTHS_FR[d.getMonth()], total: 0 };
  });
  for (const p of payments) {
    const idx = monthDiff(start, new Date(p.paidAt));
    if (idx >= 0 && idx < 12) buckets[idx].total += p.amount;
  }
  return buckets;
}

/** The 6 most recent inscription dossiers (for the activity list). */
async function recentInscriptions(scope) {
  const rows = await prisma.inscription.findMany({
    where: { schoolId: scope },
    orderBy: { createdAt: 'desc' },
    take: 6,
    select: {
      id: true,
      firstName: true,
      lastName: true,
      type: true,
      status: true,
      createdAt: true,
      level: { select: { labelFr: true } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    name: `${r.lastName ?? ''} ${r.firstName ?? ''}`.trim() || '—',
    level: r.level?.labelFr ?? null,
    type: r.type,
    status: r.status,
    createdAt: r.createdAt,
  }));
}

// --- date helpers (UTC-agnostic, local month boundaries) ---
function startOfMonth(d) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
function addMonths(d, n) {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}
function monthsAgo(n) {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() - n, 1);
}
function monthDiff(from, to) {
  return (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
}
