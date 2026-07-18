import { prisma, NotFoundError, BadRequestError, ConflictError, ForbiddenError } from '@boti/core';

const INCLUDE = {
  school: { select: { id: true, name: true } },
  _count: { select: { classes: true, enrollments: true } },
};

/** All methods are scoped to the active établissement (`scope`). */
export const academicYearService = {
  /**
   * List the école's academic years. Management is fully automatic: the admin
   * defines each year by its dates, and this derives every year's lifecycle
   * status (upcoming/active/archived) + the operating year from today's date on
   * each load. No auto-creation, no manual "current"/"next" flag.
   */
  async list(scope, refDate = new Date()) {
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

  /**
   * Create a year from its dates. The label is auto-derived when omitted and the
   * status is derived from the dates — the admin only supplies start + end.
   */
  async create(scope, data) {
    assertDateOrder(data.startDate, data.endDate);
    const label = data.label || deriveLabel(data.startDate, data.endDate);
    try {
      return await prisma.academicYear.create({
        data: {
          schoolId: scope,
          label,
          startDate: data.startDate,
          endDate: data.endDate,
          status: deriveStatus(data.startDate, data.endDate),
        },
        include: INCLUDE,
      });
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

    // Re-derive the label from the (new) dates unless one was explicitly given.
    const patch = { ...rest };
    if (rest.startDate || rest.endDate) {
      if (!rest.label) patch.label = deriveLabel(start, end);
      patch.status = deriveStatus(start, end);
    }
    try {
      return await prisma.academicYear.update({ where: { id }, data: patch, include: INCLUDE });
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

/** Auto-derived label from the dates, e.g. Sept 2025 → June 2026 = "2025/2026". */
function deriveLabel(startDate, endDate) {
  const a = new Date(startDate).getUTCFullYear();
  const b = new Date(endDate).getUTCFullYear();
  return a === b ? `${a}` : `${a}/${b}`;
}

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
