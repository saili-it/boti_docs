import { prisma, NotFoundError, BadRequestError, ConflictError, ForbiddenError } from '@boti/core';

const INCLUDE = {
  school: { select: { id: true, name: true } },
  _count: { select: { classes: true, enrollments: true } },
};

/** All methods are scoped to the active établissement (`scope`). */
export const academicYearService = {
  /**
   * List the école's academic years. Fully automatic: from the school's calendar
   * (a single start/end day+month pattern) it auto-generates the current + next
   * year (idempotent), then derives every year's lifecycle status
   * (upcoming/active/archived) + the operating year from today. No per-year
   * creation, no manual "current"/"next" flag.
   */
  async list(scope, refDate = new Date()) {
    await ensureYears(scope, refDate);
    await syncStatuses(scope, refDate);
    const years = await prisma.academicYear.findMany({
      where: { schoolId: scope },
      orderBy: { startDate: 'desc' },
      include: INCLUDE,
    });
    // Generate each année's semester periods from the template (idempotent).
    const { periodTemplateService } = await import('./period.service.js');
    for (const y of years) await periodTemplateService.ensurePeriods(scope, y);
    return years;
  },

  async getById(scope, id) {
    const year = await prisma.academicYear.findUnique({ where: { id }, include: INCLUDE });
    if (!year) throw new NotFoundError('Année scolaire introuvable');
    if (year.schoolId !== scope) {
      throw new ForbiddenError("L'année scolaire appartient à un autre établissement");
    }
    return year;
  },

  /** The école's academic-year calendar (start/end day+month pattern). */
  async getCalendar(scope) {
    const s = await prisma.school.findUnique({
      where: { id: scope },
      select: { yearStartDay: true, yearStartMonth: true, yearEndDay: true, yearEndMonth: true },
    });
    if (!s) throw new NotFoundError('Établissement introuvable');
    return s;
  },

  /**
   * Update the calendar pattern, then re-align the auto-managed (non-archived)
   * years to it so the change takes effect immediately. Past/archived years keep
   * their historical dates.
   */
  async updateCalendar(scope, cal) {
    assertDayMonth(cal.yearStartDay, cal.yearStartMonth);
    assertDayMonth(cal.yearEndDay, cal.yearEndMonth);
    await prisma.school.update({ where: { id: scope }, data: cal });
    // Regenerate current + next from the new pattern (updates their dates).
    await ensureYears(scope, new Date(), { realign: true });
    return this.getCalendar(scope);
  },

  /**
   * Delete an année — ONLY when it holds no history. Deleting cascades to
   * enrollments and inscriptions (and through them factures/payments/reçus),
   * i.e. the legal & academic archive of that year, so any data blocks it.
   */
  async remove(scope, id) {
    await this.getById(scope, id);
    const [classes, enrollments, inscriptions, preinscriptions] = await Promise.all([
      prisma.class.count({ where: { academicYearId: id } }),
      prisma.enrollment.count({ where: { academicYearId: id } }),
      prisma.inscription.count({ where: { academicYearId: id } }),
      prisma.preinscription.count({ where: { academicYearId: id } }),
    ]);
    const blockers = [];
    if (classes > 0) blockers.push(`${classes} classe(s)`);
    if (enrollments > 0) blockers.push(`${enrollments} enrôlement(s) d'élèves`);
    if (inscriptions > 0) blockers.push(`${inscriptions} inscription(s) (dossiers + factures)`);
    if (preinscriptions > 0) blockers.push(`${preinscriptions} préinscription(s)`);
    if (blockers.length > 0) {
      throw new ConflictError(
        `Impossible de supprimer l'année scolaire : elle contient ${blockers.join(', ')}. ` +
          `La supprimer détruirait cet historique.`
      );
    }
    await prisma.academicYear.delete({ where: { id } });
  },

  /**
   * Re-open an archived année for exceptional corrections (a late payment, a
   * fix). It becomes writable again until it is re-locked. Only archived years
   * can be re-opened.
   */
  async reopen(scope, id) {
    const year = await this.getById(scope, id);
    if (year.status !== 'archived') {
      throw new ConflictError("Seule une année archivée peut être ré-ouverte");
    }
    return prisma.academicYear.update({
      where: { id },
      data: { reopenedAt: new Date() },
      include: INCLUDE,
    });
  },

  /** Re-lock a re-opened année (back to read-only archive). */
  async relock(scope, id) {
    const year = await this.getById(scope, id);
    if (year.status !== 'archived' || !year.reopenedAt) {
      throw new ConflictError("Cette année n'est pas ré-ouverte");
    }
    return prisma.academicYear.update({
      where: { id },
      data: { reopenedAt: null },
      include: INCLUDE,
    });
  },
};

/** Lifecycle status from the dates: before start / within / after end. */
function deriveStatus(startDate, endDate, refDate = new Date()) {
  const now = refDate.getTime();
  if (now < new Date(startDate).getTime()) return 'upcoming';
  if (now <= new Date(endDate).getTime()) return 'active';
  return 'archived';
}

/**
 * Re-derive every year's lifecycle status + the operating year (isCurrent) from
 * today's date. No creation: the admin defines the years; this only keeps their
 * automatic state in sync. Idempotent — safe on every list.
 */
async function syncStatuses(scope, refDate) {
  const now = refDate.getTime();
  const rows = await prisma.academicYear.findMany({
    where: { schoolId: scope },
    orderBy: { startDate: 'asc' },
    select: { id: true, startDate: true, endDate: true, status: true, isCurrent: true, reopenedAt: true },
  });
  const withStatus = rows.map((y) => {
    let status;
    if (now < y.startDate.getTime()) status = 'upcoming';
    else if (now <= y.endDate.getTime()) status = 'active';
    else status = 'archived';
    return { ...y, nextStatus: status };
  });

  // The "operating" year (isCurrent) = the active year if there is one, else —
  // during the summer gap — the nearest upcoming year (that is where you enrol
  // for the coming rentrée), else the most recent archived year.
  const operating =
    withStatus.find((y) => y.nextStatus === 'active') ||
    withStatus.find((y) => y.nextStatus === 'upcoming') ||
    [...withStatus].reverse().find((y) => y.nextStatus === 'archived');

  for (const y of withStatus) {
    const isCurrent = operating?.id === y.id;
    // An archived year that becomes current again drops its re-open override.
    const reopenedAt = y.nextStatus === 'archived' ? y.reopenedAt : null;
    if (y.status !== y.nextStatus || y.isCurrent !== isCurrent || y.reopenedAt !== reopenedAt) {
      await prisma.academicYear.update({
        where: { id: y.id },
        data: { status: y.nextStatus, isCurrent, reopenedAt },
      });
    }
  }
}

function assertDayMonth(day, month) {
  if (!Number.isInteger(day) || day < 1 || day > 31) {
    throw new BadRequestError('Jour invalide (1–31)');
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new BadRequestError('Mois invalide (1–12)');
  }
}

/** The académic year that CONTAINS `date`, from the school's day+month pattern. */
function computeYear(cal, date) {
  const y = date.getUTCFullYear();
  const startThisYear = Date.UTC(y, cal.yearStartMonth - 1, cal.yearStartDay);
  const startYear = date.getTime() >= startThisYear ? y : y - 1;
  return yearFromStart(cal, startYear);
}

/** Build a year descriptor from its start (calendar) year + the pattern. */
function yearFromStart(cal, startYear) {
  const startDate = new Date(Date.UTC(startYear, cal.yearStartMonth - 1, cal.yearStartDay));
  // End is in the next calendar year when the end month is at/before the start.
  const endYear = cal.yearEndMonth > cal.yearStartMonth ? startYear : startYear + 1;
  const endDate = new Date(Date.UTC(endYear, cal.yearEndMonth - 1, cal.yearEndDay));
  const label = startYear === endYear ? `${startYear}` : `${startYear}/${endYear}`;
  return { label, startDate, endDate };
}

/**
 * Auto-generate the current + next académic year from the school's calendar.
 * Idempotent: creates them if missing. With { realign }, also refreshes the
 * dates/label of any existing NON-archived matching year to the new pattern
 * (used when the calendar changes). Archived years keep their historical dates.
 */
async function ensureYears(scope, refDate, { realign = false } = {}) {
  const cal = await prisma.school.findUnique({
    where: { id: scope },
    select: { yearStartDay: true, yearStartMonth: true, yearEndDay: true, yearEndMonth: true },
  });
  if (!cal) return; // école introuvable (rien à générer)

  const current = computeYear(cal, refDate);
  const next = yearFromStart(cal, new Date(current.startDate).getUTCFullYear() + 1);

  for (const y of [current, next]) {
    const existing = await prisma.academicYear.findUnique({
      where: { schoolId_label: { schoolId: scope, label: y.label } },
      select: { id: true, status: true },
    });
    if (!existing) {
      await prisma.academicYear.create({
        data: {
          schoolId: scope,
          label: y.label,
          startDate: y.startDate,
          endDate: y.endDate,
          status: deriveStatus(y.startDate, y.endDate, refDate),
        },
      });
    } else if (realign && existing.status !== 'archived') {
      await prisma.academicYear.update({
        where: { id: existing.id },
        data: { startDate: y.startDate, endDate: y.endDate },
      });
    }
  }
}
