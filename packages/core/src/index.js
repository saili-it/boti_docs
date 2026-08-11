// Database
export { prisma, PrismaClient } from './db/index.js';

// Config
export { config, loadConfig } from './config/index.js';

// Errors
export {
  AppError,
  BadRequestError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
} from './errors/index.js';

// Auth
export {
  authPlugin,
  hashPassword,
  verifyPassword,
  ROLES,
  ROLE_LABELS,
  PERMISSION_CATALOG,
  PERMISSION_ACTIONS,
  actionMetaFor,
  PERMISSION_SECTIONS,
  ALL_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  isValidPermission,
  permissionsForRole,
  roleHasPermission,
  loadPermissions,
  refreshPermissions,
} from './auth/index.js';

// Request scope helpers (active établissement, membership context)
export { activeSchoolId, userContext } from './scope/index.js';

// Archived-year write-lock (shared by schooling & finance)
export { assertYearWritable, isYearLocked } from './scope/year-lock.js';

// Money helpers (shared remise calculation — see frontend/src/lib/remise.js)
export {
  round2,
  computeRemise,
  computeRemises,
  remiseBase,
  remiseLabel,
  remiseLine,
  discountableBase,
  isLineDiscountable,
  appliesToMonthly,
  DISCOUNT_TIERS,
  DISCOUNT_POLICIES,
  DISCOUNT_RECURRENCES,
  TUITION_DISCOUNT_POLICY,
  spreadOverLines,
} from './money/index.js';

// Quand un mois d'échéancier devient exigible. Partagé avec l'écran via le
// sous-chemin @boti/core/echeance — le service décide qui est en retard,
// l'écran affiche la date que la même règle produit.
export {
  monthStart,
  chaseDay,
  dueBefore,
  dueDate,
  dueLabel,
  isOverdue,
} from './echeance/index.js';

// Quand l'école a lieu. Partagé avec l'écran via @boti/core/seances — le
// service refuse une absence un jour fermé, le calendrier grise ce jour, et
// c'est la MÊME règle.
export {
  toDay,
  dayKey,
  isoDay,
  inHoliday,
  schoolDayStatus,
  isSchoolDay,
  schoolDaysBetween,
  classSchoolDays,
  attendanceRate,
  summarize,
} from './seances/index.js';

// Qui peut travailler, quand. Partagé avec l'écran via @boti/core/hr — l'emploi
// du temps refuse un cours hors disponibilités, l'écran grise le créneau, et
// c'est la MÊME règle.
export {
  minutes,
  hhmm,
  overlaps,
  durationHours,
  currentContract,
  requiresAvailability,
  availabilityOn,
  canWorkAt,
  weeklyAvailableHours,
} from './hr/index.js';

// Qui proposer pour enseigner quoi. Partagé avec l'écran via
// @boti/core/affectation — la règle vivait dans l'écran, où aucun test ne
// pouvait l'atteindre.
export {
  declareMatiere,
  horsSpecialite,
  proposables,
  nbMasques,
} from './affectation/index.js';

// Poser un cours : où il tient, et ce qui l'en empêche. Partagé avec l'écran
// via @boti/core/edt — l'écran grise une case AVANT le dépôt, le serveur
// répond APRÈS, et c'est la MÊME règle.
export {
  chevauche,
  creneaux,
  hauteur,
  conflits,
  peutPoser,
  resteAPoser,
} from './edt/index.js';

// Per-request user-state revalidation (deactivation / revocation take effect
// within ~1 min; call invalidateUserState after access-changing mutations).
export { getUserState, invalidateUserState } from './auth/user-state.js';

// Document numbering (atomic counters — never derived by counting rows).
export {
  nextDocumentNumber,
  nextSequenceValue,
  SEQUENCE_PREFIX,
} from './services/sequence.service.js';

// The teaching calendar (périodes), which is what the scolarité is billed on —
// not the année's administrative start/end.
export { teachingRange, cycleOfLevel } from './calendar/index.js';

// Object storage (MinIO)
export {
  storageClient,
  ensureBucket,
  putObject,
  getObjectStream,
  statObject,
  removeObject,
} from './storage/index.js';
