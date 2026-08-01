import { prisma } from '../db/index.js';
import { ConflictError, NotFoundError, ForbiddenError } from '../errors/index.js';

/**
 * Cross-cutting write-lock for archived académic years. An année becomes
 * "archived" (read-only) once its endDate has passed; an admin can temporarily
 * re-open it (reopenedAt) for exceptional corrections. Every write path that
 * touches year-scoped data (inscriptions, factures/paiements, enrollments,
 * classes, réinscriptions…) calls assertYearWritable so archived years stay an
 * immutable snapshot. Lives in core so schooling and finance share one guard.
 */

/** True when the year is archived and not currently re-opened by an admin. */
export function isYearLocked(year) {
  return year?.status === 'archived' && !year?.reopenedAt;
}

/**
 * Throw if the given année is archived (locked). No-op for active/upcoming
 * years or an archived year an admin has re-opened. Pass the scope to also
 * verify the year belongs to the active établissement.
 */
export async function assertYearWritable(academicYearId, scope) {
  if (!academicYearId) return;
  const year = await prisma.academicYear.findUnique({
    where: { id: academicYearId },
    select: { id: true, schoolId: true, label: true, status: true, reopenedAt: true },
  });
  if (!year) throw new NotFoundError('Année scolaire introuvable');
  // A year from another établissement used to be waved through on the grounds
  // that scope errors are raised elsewhere. That made the guard fail OPEN: if a
  // caller ever reached here with a mismatched year, the archive lock silently
  // did not apply. Refuse instead — a write aimed at another école's année is
  // wrong whether or not that année happens to be locked.
  if (scope && year.schoolId !== scope) {
    throw new ForbiddenError("L'année scolaire appartient à un autre établissement");
  }
  if (isYearLocked(year)) {
    throw new ConflictError(
      `L'année scolaire ${year.label} est archivée (lecture seule). ` +
        `Ré-ouvrez-la pour y apporter des modifications.`
    );
  }
}
