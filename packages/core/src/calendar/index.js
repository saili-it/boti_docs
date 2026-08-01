import { prisma } from '../db/index.js';

/**
 * When the SCHOOLING actually runs, as opposed to when the année is open.
 *
 * The two are not the same. An AcademicYear is an administrative container that
 * may open in juillet so dossiers can be taken over the summer, while teaching
 * starts in septembre and ends in juillet the following year. Billing the
 * scolarité off the année's calendar therefore offered months the élève is not
 * taught in — a facture proposing "juillet 2026" for a year whose classes begin
 * in septembre.
 *
 * The périodes (Gestion des périodes → trimestres/semestres, generated per cycle
 * from the établissement's template) are the real teaching calendar, so the
 * range spans the first période's start to the last one's end.
 *
 * Falls back to the année's own dates when a cycle has no périodes configured —
 * an école that has not set them up still gets a working échéancier rather than
 * an empty one.
 *
 * @param {string} academicYearId
 * @param {string|null} cycle e.g. "Primaire" — périodes are defined per cycle
 * @returns {Promise<{start: Date, end: Date, source: 'periods'|'year'} | null>}
 */
export async function teachingRange(academicYearId, cycle) {
  if (!academicYearId) return null;

  const [year, periods] = await Promise.all([
    prisma.academicYear.findUnique({
      where: { id: academicYearId },
      select: { startDate: true, endDate: true },
    }),
    cycle
      ? prisma.period.findMany({
          where: { academicYearId, cycle },
          select: { startDate: true, endDate: true },
        })
      : Promise.resolve([]),
  ]);

  if (periods.length) {
    // Min start / max end rather than first/last by `order`: a mis-ordered or
    // half-configured découpage still yields the range actually covered.
    const start = new Date(Math.min(...periods.map((p) => new Date(p.startDate).getTime())));
    const end = new Date(Math.max(...periods.map((p) => new Date(p.endDate).getTime())));
    if (start <= end) return { start, end, source: 'periods' };
  }

  if (!year?.startDate || !year?.endDate) return null;
  return { start: new Date(year.startDate), end: new Date(year.endDate), source: 'year' };
}

/** The cycle a niveau belongs to — périodes are defined per cycle. */
export async function cycleOfLevel(levelId) {
  if (!levelId) return null;
  const level = await prisma.level.findUnique({
    where: { id: levelId },
    select: { cycle: true },
  });
  return level?.cycle ?? null;
}
