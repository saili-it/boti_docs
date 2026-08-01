import { prisma, BadRequestError } from '@boti/core';

/**
 * Période schedule = ONE PeriodTemplate per (établissement, cycle). Each cycle
 * picks 2 semestres OR 3 trimestres, with the day+month bounds of each held as
 * slots. Every année derives its concrete Period rows from these templates
 * automatically — no per-année setup. Editing a cycle's template re-syncs its
 * periods across all années. See module_01 §D.
 */

// Expected slot count per découpage.
const SLOTS_BY_TYPE = { Semestre: 2, Trimestre: 3 };

// Default = 2 semestres (Sept → Jan, Feb → June), matching the legacy behaviour.
const DEFAULT_SLOTS = [
  { order: 1, startDay: 1, startMonth: 9, endDay: 31, endMonth: 1 },
  { order: 2, startDay: 1, startMonth: 2, endDay: 30, endMonth: 6 },
];

/** The cycles in use across the group (levels are group-global). */
async function listCycles() {
  const rows = await prisma.level.findMany({
    where: { isActive: true },
    distinct: ['cycle'],
    select: { cycle: true },
    orderBy: { cycle: 'asc' },
  });
  return rows.map((r) => r.cycle);
}

const withSlots = { slots: { orderBy: { order: 'asc' } } };

export const periodTemplateService = {
  /**
   * All cycle templates for the école (auto-creating the default 2-semestre
   * template for any cycle that doesn't have one yet).
   */
  async list(scope) {
    const cycles = await listCycles();
    const existing = await prisma.periodTemplate.findMany({
      where: { schoolId: scope },
      include: withSlots,
    });
    const byCycle = new Map(existing.map((t) => [t.cycle, t]));

    const result = [];
    for (const cycle of cycles) {
      result.push(byCycle.get(cycle) ?? (await createDefault(scope, cycle)));
    }
    return result;
  },

  /**
   * Save one cycle's template (type + slots). Slot count must match the type
   * (Semestre → 2, Trimestre → 3). Re-syncs that cycle's periods everywhere.
   */
  async save(scope, cycle, { type, slots }) {
    const expected = SLOTS_BY_TYPE[type];
    if (!expected) throw new BadRequestError('Type de découpage invalide (Semestre ou Trimestre)');
    if (!Array.isArray(slots) || slots.length !== expected) {
      throw new BadRequestError(`${type} attend exactement ${expected} périodes`);
    }

    const tpl = await prisma.$transaction(async (tx) => {
      const saved = await tx.periodTemplate.upsert({
        where: { schoolId_cycle: { schoolId: scope, cycle } },
        create: { schoolId: scope, cycle, type },
        update: { type },
      });
      // Replace slots wholesale (order is 1..N).
      await tx.periodTemplateSlot.deleteMany({ where: { templateId: saved.id } });
      await tx.periodTemplateSlot.createMany({
        data: slots.map((s, i) => ({
          templateId: saved.id,
          order: i + 1,
          startDay: s.startDay,
          startMonth: s.startMonth,
          endDay: s.endDay,
          endMonth: s.endMonth,
        })),
      });
      return tx.periodTemplate.findUnique({ where: { id: saved.id }, include: withSlots });
    });

    await syncCycleAllYears(scope, tpl);
    return tpl;
  },

  /** Ensure every cycle's Period rows for ONE année match the templates. */
  async ensurePeriods(scope, year) {
    const templates = await this.list(scope);
    for (const tpl of templates) await syncYear(year, tpl);
  },

  /** The generated periods of an année (all cycles), ordered by cycle then order. */
  async listForYear(scope, academicYearId) {
    const year = await prisma.academicYear.findUnique({ where: { id: academicYearId } });
    if (!year || year.schoolId !== scope) {
      throw new BadRequestError('Année scolaire introuvable dans cet établissement');
    }
    await this.ensurePeriods(scope, year);
    return prisma.period.findMany({
      where: { academicYearId: year.id },
      orderBy: [{ cycle: 'asc' }, { order: 'asc' }],
    });
  },
};

/** Create the default 2-semestre template for a cycle. */
async function createDefault(scope, cycle) {
  return prisma.periodTemplate.create({
    data: {
      schoolId: scope,
      cycle,
      type: 'Semestre',
      slots: { create: DEFAULT_SLOTS },
    },
    include: withSlots,
  });
}

/** Re-sync one cycle's periods for all années of the école. */
async function syncCycleAllYears(scope, tpl) {
  const years = await prisma.academicYear.findMany({ where: { schoolId: scope } });
  for (const y of years) await syncYear(y, tpl);
}

/**
 * Upsert a cycle's period rows for an année from its template, and delete any
 * stale rows left over from a previous découpage (e.g. Trimestre → Semestre
 * drops the 3rd period).
 */
async function syncYear(year, tpl) {
  const startCalYear = year.startDate.getUTCFullYear();
  const anchorMonth = year.startDate.getUTCMonth() + 1;
  const yearFor = (month) => (month >= anchorMonth ? startCalYear : startCalYear + 1);
  const dateFor = (day, month) => new Date(Date.UTC(yearFor(month), month - 1, day));

  /**
   * A slot holds a day+month only; the calendar year is inferred from where the
   * month falls relative to the année's start month. That inference alone is
   * wrong for a période that ENDS in the anchor month or earlier: with an année
   * opening in juillet, "Trimestre 2, 1 fév → 30 juil" derived 1 fév 2027 →
   * 30 juil 2026, an end BEFORE its own start. Pushing the end forward a year
   * whenever it lands before the start resolves the ambiguity the day+month
   * cannot express.
   */
  const boundsFor = (slot) => {
    const startDate = dateFor(slot.startDay, slot.startMonth);
    let endDate = dateFor(slot.endDay, slot.endMonth);
    if (endDate < startDate) {
      endDate = new Date(
        Date.UTC(endDate.getUTCFullYear() + 1, endDate.getUTCMonth(), endDate.getUTCDate())
      );
    }
    return { startDate, endDate };
  };

  for (const slot of tpl.slots) {
    const label = `${tpl.type} ${slot.order}`;
    const { startDate, endDate } = boundsFor(slot);
    await prisma.period.upsert({
      where: {
        academicYearId_cycle_order: {
          academicYearId: year.id,
          cycle: tpl.cycle,
          order: slot.order,
        },
      },
      update: {
        label,
        type: tpl.type,
        startDate,
        endDate,
      },
      create: {
        academicYearId: year.id,
        cycle: tpl.cycle,
        order: slot.order,
        label,
        type: tpl.type,
        startDate,
        endDate,
      },
    });
  }

  // Drop periods beyond the template's slot count (découpage shrank).
  await prisma.period.deleteMany({
    where: {
      academicYearId: year.id,
      cycle: tpl.cycle,
      order: { gt: tpl.slots.length },
    },
  });
}
