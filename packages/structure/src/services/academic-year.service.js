import { prisma, NotFoundError, BadRequestError, ConflictError, ForbiddenError } from '@boti/core';

const INCLUDE = {
  school: { select: { id: true, name: true } },
  _count: { select: { classes: true, enrollments: true } },
};

/**
 * Global default academic-year calendar: 01 September → 30 June. Overridable per
 * année when creating one manually (start/end dates). The current/next year is
 * derived automatically from today's date + this config — see ensureYears().
 */
export const ACADEMIC_YEAR_CONFIG = {
  startDay: 1,
  startMonth: 9, // September
  endDay: 30,
  endMonth: 6, // June
};

/** All methods are scoped to the active établissement (`scope`). */
export const academicYearService = {
  /**
   * List the école's academic years — but first AUTO-ENSURE the current and next
   * year exist (idempotent) and that `isCurrent` points at the year containing
   * today. This is what makes year management "automatic": opening the app keeps
   * the calendar up to date with no manual step. As Sept 1 passes, the new year
   * simply appears as current on the next load.
   */
  async list(scope, refDate = new Date()) {
    await ensureYears(scope, refDate);
    const years = await prisma.academicYear.findMany({
      where: { schoolId: scope },
      orderBy: { startDate: 'desc' },
      include: INCLUDE,
    });
    // Generate each année's semester periods from the template (idempotent), so
    // périodes exist automatically without any per-année setup.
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

  /** Manual create (dates overridable). Auto-create normally handles this. */
  async create(scope, data) {
    assertDateOrder(data.startDate, data.endDate);

    if (data.isCurrent) {
      await prisma.academicYear.updateMany({
        where: { schoolId: scope, isCurrent: true },
        data: { isCurrent: false },
      });
    }
    try {
      return await prisma.academicYear.create({ data: { ...data, schoolId: scope } });
    } catch (err) {
      throw mapDuplicate(err);
    }
  },

  async update(scope, id, data) {
    const current = await this.getById(scope, id);
    const { schoolId, ...rest } = data; // école is fixed by scope

    const start = rest.startDate ?? current.startDate;
    const end = rest.endDate ?? current.endDate;
    assertDateOrder(start, end);

    if (rest.isCurrent) {
      await prisma.academicYear.updateMany({
        where: { schoolId: scope, isCurrent: true, id: { not: id } },
        data: { isCurrent: false },
      });
    }
    try {
      return await prisma.academicYear.update({ where: { id }, data: rest });
    } catch (err) {
      throw mapDuplicate(err);
    }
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

/**
 * Compute an académic year's { startYear, label, startDate, endDate } for the
 * year that CONTAINS `date`, using the configured start/end day+month.
 */
export function computeYear(date = new Date(), cfg = ACADEMIC_YEAR_CONFIG) {
  const y = date.getUTCFullYear();
  // Has the start (e.g. Sep 1) already occurred this calendar year?
  const startThisYear = Date.UTC(y, cfg.startMonth - 1, cfg.startDay);
  const startYear = date.getTime() >= startThisYear ? y : y - 1;
  return yearFromStart(startYear, cfg);
}

/** Build the year descriptor from its start (calendar) year. */
function yearFromStart(startYear, cfg = ACADEMIC_YEAR_CONFIG) {
  const startDate = new Date(Date.UTC(startYear, cfg.startMonth - 1, cfg.startDay));
  const endDate = new Date(Date.UTC(startYear + 1, cfg.endMonth - 1, cfg.endDay));
  return { startYear, label: `${startYear}/${startYear + 1}`, startDate, endDate };
}

/**
 * Ensure the current année (and next) exist for `scope` and that exactly the
 * current one is flagged isCurrent. Idempotent — safe to call on every list.
 */
async function ensureYears(scope, refDate) {
  const current = computeYear(refDate);
  const next = yearFromStart(current.startYear + 1);

  // Upsert both (create if missing; never clobber manual date overrides).
  for (const y of [current, next]) {
    await prisma.academicYear.upsert({
      where: { schoolId_label: { schoolId: scope, label: y.label } },
      update: {},
      create: {
        schoolId: scope,
        label: y.label,
        startDate: y.startDate,
        endDate: y.endDate,
        status: 'upcoming',
        isCurrent: false,
      },
    });
  }

  // Derive each année's lifecycle status from its dates (auto clôture by date):
  //   before start → upcoming · within → active · after end → archived (locked).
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

function assertDateOrder(start, end) {
  if (new Date(start) >= new Date(end)) {
    throw new BadRequestError('La date de début doit être antérieure à la date de fin');
  }
}

function mapDuplicate(err) {
  if (err?.code === 'P2002') {
    return new ConflictError('Une année scolaire avec ce libellé existe déjà');
  }
  return err;
}
