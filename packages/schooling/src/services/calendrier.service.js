import {
  prisma,
  NotFoundError,
  ForbiddenError,
  assertYearWritable,
  teachingRange,
  cycleOfLevel,
  toDay,
  dayKey,
  schoolDayStatus,
  schoolDaysBetween,
  seancesForDay,
} from '@boti/core';

/**
 * Le calendrier de l'école : les fermetures, le rythme hebdomadaire, les
 * séances.
 *
 * Ce service ne décide RIEN. Il charge les données et laisse
 * `packages/core/src/seances/` répondre — la même fonction que l'écran appelle
 * pour griser une date. Écrire la règle ici, en plus de là-bas, garantirait
 * qu'elles divergent d'un jour un jour ou l'autre.
 *
 * `teachingRange()` fournit la borne de l'année : c'est ce qui empêchera
 * d'enregistrer une absence en juillet. Elle est PAR CYCLE, parce que les
 * périodes le sont.
 */

const GRID_INCLUDE = { slots: { orderBy: { order: 'asc' } } };

/** Les fermetures d'une année, prêtes à être passées à la règle. */
async function holidaysOf(scope, academicYearId) {
  return prisma.schoolHoliday.findMany({
    where: { schoolId: scope, ...(academicYearId ? { academicYearId } : {}) },
    orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
  });
}

export const calendrierService = {
  /* ----------------------------------------------------------- fermetures */

  async listHolidays(scope, { academicYearId, cycle } = {}) {
    const holidays = await prisma.schoolHoliday.findMany({
      where: {
        schoolId: scope,
        ...(academicYearId ? { academicYearId } : {}),
        // Une fermeture d'école (cycle NULL) concerne tout le monde : la
        // filtrer par cycle la ferait disparaître de la liste du collège.
        ...(cycle ? { OR: [{ cycle }, { cycle: null }] } : {}),
      },
      // Le `id` départage : deux fermetures du même jour sortiraient sinon dans
      // un ordre arbitraire, différent d'une requête à l'autre.
      orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
      include: { academicYear: { select: { id: true, label: true } } },
    });
    return { holidays, count: holidays.length };
  },

  async createHoliday(scope, data) {
    await assertYear(scope, data.academicYearId);
    await assertYearWritable(data.academicYearId, scope);
    return prisma.schoolHoliday.create({
      data: {
        schoolId: scope,
        academicYearId: data.academicYearId,
        title: data.title,
        kind: data.kind ?? 'vacances',
        startDate: toDay(data.startDate),
        // Une fermeture d'un seul jour : début et fin au même jour. C'est la
        // convention « bornes incluses » du module de règle.
        endDate: toDay(data.endDate ?? data.startDate),
        cycle: data.cycle ?? null,
      },
    });
  },

  async updateHoliday(scope, id, patch) {
    const current = await this.getHoliday(scope, id);
    await assertYearWritable(current.academicYearId, scope);

    const startDate = patch.startDate ? toDay(patch.startDate) : current.startDate;
    const endDate = patch.endDate ? toDay(patch.endDate) : current.endDate;
    if (endDate < startDate) {
      throw new ForbiddenError('La fin ne peut pas précéder le début');
    }

    return prisma.schoolHoliday.update({
      where: { id: current.id },
      data: { ...patch, startDate, endDate },
    });
  },

  async getHoliday(scope, id) {
    const row = await prisma.schoolHoliday.findUnique({ where: { id } });
    if (!row) throw new NotFoundError('Fermeture introuvable');
    if (row.schoolId !== scope) {
      throw new ForbiddenError('Fermeture appartient à un autre établissement');
    }
    return row;
  },

  async removeHoliday(scope, id) {
    const row = await this.getHoliday(scope, id);
    await assertYearWritable(row.academicYearId, scope);
    await prisma.schoolHoliday.delete({ where: { id: row.id } });
  },

  /* ----------------------------------------------------- rythme et séances */

  async listGrids(scope) {
    const grids = await prisma.seanceGrid.findMany({
      where: { schoolId: scope },
      orderBy: [{ cycle: 'asc' }],
      include: GRID_INCLUDE,
    });
    return { grids, count: grids.length };
  },

  /**
   * Enregistrer la grille d'un cycle — jours travaillés ET séances, d'un seul
   * geste.
   *
   * Les séances sont REMPLACÉES, pas fusionnées : ajouter la 7e et retirer la 8e
   * est une seule décision de l'école, et deux opérations séparées laisseraient
   * une grille incohérente si la seconde échouait. Le tout dans une transaction,
   * pour la même raison.
   */
  async saveGrid(scope, { cycle, teachingDays, slots }) {
    return prisma.$transaction(async (tx) => {
      const grid = await tx.seanceGrid.upsert({
        where: { schoolId_cycle: { schoolId: scope, cycle } },
        create: { schoolId: scope, cycle, teachingDays },
        update: { teachingDays },
      });

      await tx.seanceSlot.deleteMany({ where: { gridId: grid.id } });
      if (slots?.length) {
        await tx.seanceSlot.createMany({
          data: slots.map((s) => ({
            gridId: grid.id,
            order: s.order,
            label: s.label ?? null,
            startTime: s.startTime ?? null,
            endTime: s.endTime ?? null,
          })),
        });
      }

      return tx.seanceGrid.findUnique({ where: { id: grid.id }, include: GRID_INCLUDE });
    });
  },

  async removeGrid(scope, cycle) {
    const grid = await prisma.seanceGrid.findUnique({
      where: { schoolId_cycle: { schoolId: scope, cycle } },
    });
    if (!grid) throw new NotFoundError('Grille introuvable');
    await prisma.seanceGrid.delete({ where: { id: grid.id } });
  },

  /* --------------------------------------------------------------- la règle */

  /**
   * « L'école est-elle ouverte le 12 janvier ? » — et si non, POURQUOI.
   *
   * La raison compte autant que la réponse : l'écran doit pouvoir afficher
   * « vacances de mi-année » plutôt que refuser sans rien dire.
   */
  async dayStatus(scope, { date, cycle, academicYearId }) {
    const year = academicYearId
      ? await assertYear(scope, academicYearId)
      : await currentYear(scope);

    const [holidays, grid] = await Promise.all([
      holidaysOf(scope, year?.id),
      cycle
        ? prisma.seanceGrid.findUnique({
            where: { schoolId_cycle: { schoolId: scope, cycle } },
            include: GRID_INCLUDE,
          })
        : null,
    ]);

    const range = year && cycle ? await teachingRange(year.id, cycle) : null;
    const status = schoolDayStatus(date, {
      teachingDays: grid?.teachingDays,
      holidays,
      range,
      cycle,
    });

    return {
      date: dayKey(date),
      ...status,
      seances: status.open ? seancesForDay(date, { grid }) : [],
      academicYearId: year?.id ?? null,
    };
  },

  /**
   * Les jours d'école d'une plage — le dénominateur de tout taux d'assiduité,
   * et ce que le calendrier grise à l'écran.
   */
  async schoolDays(scope, { from, to, cycle, academicYearId }) {
    const year = academicYearId
      ? await assertYear(scope, academicYearId)
      : await currentYear(scope);
    const [holidays, grid] = await Promise.all([
      holidaysOf(scope, year?.id),
      cycle
        ? prisma.seanceGrid.findUnique({
            where: { schoolId_cycle: { schoolId: scope, cycle } },
            include: GRID_INCLUDE,
          })
        : null,
    ]);
    const range = year && cycle ? await teachingRange(year.id, cycle) : null;

    const days = schoolDaysBetween(from, to, {
      teachingDays: grid?.teachingDays,
      holidays,
      range,
      cycle,
    });
    return { days: days.map(dayKey), count: days.length };
  },

  /**
   * Un mois entier, jour par jour — ce que la vue calendrier affiche.
   *
   * Un seul appel plutôt que trente : l'écran a besoin de la RAISON de chaque
   * fermeture pour la colorer et l'étiqueter, et interroger `/jour` par case
   * ferait trente allers-retours pour peindre une grille.
   *
   * Et surtout, le statut vient du MÊME `schoolDayStatus` que celui qui
   * refusera une absence saisie ce jour-là. Un calendrier qui se calculerait
   * autrement finirait par montrer une journée ouverte que le serveur rejette.
   */
  async month(scope, { year, month, cycle, academicYearId }) {
    const annee = academicYearId
      ? await assertYear(scope, academicYearId)
      : await currentYear(scope);

    const [holidays, grid] = await Promise.all([
      holidaysOf(scope, annee?.id),
      cycle
        ? prisma.seanceGrid.findUnique({
            where: { schoolId_cycle: { schoolId: scope, cycle } },
            include: GRID_INCLUDE,
          })
        : null,
    ]);
    const range = annee && cycle ? await teachingRange(annee.id, cycle) : null;

    // Le dernier jour du mois : le jour 0 du mois suivant, l'idiome qui évite
    // d'avoir à connaître les années bissextiles.
    const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const days = [];
    for (let d = 1; d <= last; d += 1) {
      const date = new Date(Date.UTC(year, month - 1, d));
      const status = schoolDayStatus(date, {
        teachingDays: grid?.teachingDays,
        holidays,
        range,
        cycle,
      });
      days.push({ date: dayKey(date), ...status });
    }

    return {
      year,
      month,
      days,
      seanceCount: grid?.slots?.length ?? 0,
      academicYearId: annee?.id ?? null,
    };
  },

  /** Le cycle d'un niveau — utile à l'écran pour choisir la bonne grille. */
  async cycleOf(levelId) {
    return { cycle: await cycleOfLevel(levelId) };
  },
};

/* ------------------------------------------------------------- helpers -- */

async function assertYear(scope, academicYearId) {
  const year = await prisma.academicYear.findUnique({
    where: { id: academicYearId },
    select: { id: true, schoolId: true, label: true },
  });
  if (!year) throw new NotFoundError('Année scolaire introuvable');
  if (year.schoolId !== scope) {
    throw new ForbiddenError('Année appartient à un autre établissement');
  }
  return year;
}

/** L'année courante de l'école, quand l'appelant ne la précise pas. */
async function currentYear(scope) {
  return (
    (await prisma.academicYear.findFirst({ where: { schoolId: scope, isCurrent: true } }))
    ?? (await prisma.academicYear.findFirst({
      where: { schoolId: scope },
      orderBy: { startDate: 'desc' },
    }))
  );
}
