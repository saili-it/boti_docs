import { ForbiddenError } from '../errors/index.js';
import { roleHasPermission } from '../auth/index.js';

/**
 * The établissement the request is acting within, taken from the active token
 * (set by /auth/select-school). Throws if no école is selected yet — scoped
 * actions require an active école.
 */
export function activeSchoolId(request) {
  const schoolId = request.user?.schoolId;
  if (!schoolId) {
    throw new ForbiddenError(
      'Aucun établissement sélectionné. Appelez d’abord /auth/select-school.'
    );
  }
  return schoolId;
}

/**
 * User context for membership-based access (used by School routes, which span
 * établissements). isAdmin = an admin (User.role 'admin', manages the whole group,
 * école-independent) OR the active per-école role holds the "*" wildcard.
 */
export function userContext(request) {
  const userId = request.user?.sub;
  const role = request.user?.role;
  const schoolId = request.user?.schoolId;
  const isAdmin =
    request.user?.isAdmin || (role && schoolId ? roleHasPermission(schoolId, role, '*') : false);
  return { userId, isAdmin };
}
