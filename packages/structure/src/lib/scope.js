import { ForbiddenError, roleHasPermission } from '@boti/core';

/**
 * User context for membership-based access (used by School routes, which span
 * établissements). isAdmin = the active role holds the "*" wildcard.
 */
export function userContext(request) {
  const userId = request.user?.sub;
  const role = request.user?.role;
  const schoolId = request.user?.schoolId;
  return {
    userId,
    isAdmin: role && schoolId ? roleHasPermission(schoolId, role, '*') : false,
  };
}

/**
 * The établissement the request is acting within, taken from the active token
 * (set by /auth/select-school). Throws if no école is selected yet — scoped
 * actions require an active école.
 */
export function activeSchoolId(request) {
  const schoolId = request.user?.schoolId;
  if (!schoolId) {
    throw new ForbiddenError(
      'No établissement selected. Call /auth/select-school first.'
    );
  }
  return schoolId;
}
