import { prisma, BadRequestError } from '@boti/core';

/**
 * Semester schedule = ONE template per établissement (jour+mois pattern for S1
 * and S2). Every année derives its concrete Period rows from it automatically —
 * no per-année setup. Editing the template re-syncs periods across all années.
 * See module_01 §D.
 */

const DEFAULT_TEMPLATE = {
  s1StartDay: 1, s1StartMonth: 9, s1EndDay: 31, s1EndMonth: 1, // Sept → Jan
  s2StartDay: 1, s2StartMonth: 2, s2EndDay: 30, s2EndMonth: 6, // Feb → June
};

export const semesterTemplateService = {
  /** Get the école's template (creating the default on first access). */
  async get(scope) {
    return prisma.semesterTemplate.upsert({
      where: { schoolId: scope },
      update: {},
      create: { schoolId: scope, ...DEFAULT_TEMPLATE },
    });
  },

  /** Save the template, then re-sync Period rows for every année of the école. */
  async save(scope, data) {
    const tpl = await prisma.semesterTemplate.upsert({
      where: { schoolId: scope },
      update: data,
      create: { schoolId: scope, ...DEFAULT_TEMPLATE, ...data },
    });
    await syncAllYears(scope, tpl);
    return tpl;
  },

  /**
   * Ensure the Period rows for ONE année match the template (idempotent). Called
   * when années are listed so periods exist without any manual step.
   */
  async ensurePeriods(scope, year) {
    const tpl = await this.get(scope);
    await syncYear(year, tpl);
  },

  /** The periods of an année (generated from the template). */
  async listForYear(scope, academicYearId) {
    const year = await prisma.academicYear.findUnique({ where: { id: academicYearId } });
    if (!year || year.schoolId !== scope) {
      throw new BadRequestError('Année scolaire introuvable dans cet établissement');
    }
    await this.ensurePeriods(scope, year);
    return prisma.period.findMany({
      where: { academicYearId: year.id },
      orderBy: { order: 'asc' },
    });
  },
};

/** Re-sync periods for all années of an école to the template. */
async function syncAllYears(scope, tpl) {
  const years = await prisma.academicYear.findMany({ where: { schoolId: scope } });
  for (const y of years) await syncYear(y, tpl);
}

/** Upsert the 2 semester Period rows of an année from the template. */
async function syncYear(year, tpl) {
  const startCalYear = year.startDate.getUTCFullYear();
  const anchorMonth = year.startDate.getUTCMonth() + 1;
  const yearFor = (month) => (month >= anchorMonth ? startCalYear : startCalYear + 1);
  const mk = (sd, sm, ed, em) => ({
    startDate: new Date(Date.UTC(yearFor(sm), sm - 1, sd)),
    endDate: new Date(Date.UTC(yearFor(em), em - 1, ed)),
  });

  const semesters = [
    { order: 1, label: 'Semestre 1', ...mk(tpl.s1StartDay, tpl.s1StartMonth, tpl.s1EndDay, tpl.s1EndMonth) },
    { order: 2, label: 'Semestre 2', ...mk(tpl.s2StartDay, tpl.s2StartMonth, tpl.s2EndDay, tpl.s2EndMonth) },
  ];

  for (const s of semesters) {
    await prisma.period.upsert({
      where: { academicYearId_order: { academicYearId: year.id, order: s.order } },
      update: { label: s.label, startDate: s.startDate, endDate: s.endDate, type: 'Semestre' },
      create: {
        academicYearId: year.id,
        order: s.order,
        label: s.label,
        type: 'Semestre',
        startDate: s.startDate,
        endDate: s.endDate,
      },
    });
  }
}
