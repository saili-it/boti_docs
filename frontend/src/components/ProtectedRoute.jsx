import { Navigate, useLocation } from 'react-router';
import { useAuthStore } from '@/stores/auth.store';

// Routes a no-école admin may reach WITHOUT selecting an établissement — i.e.
// the org-setup pages needed to create/select the first one. Everything else
// requires an active école (otherwise scoped API calls 403).
const NO_SCHOOL_ALLOWED = ['/settings/groups', '/settings/etablissement', '/profile'];

/**
 * Gate for the app. Requires:
 *   1. a token (else -> /login, remembering the target)
 *   2. an active établissement — UNLESS the user is an admin AND is on an
 *      org-setup page (so they can create the first établissement). Any other
 *      page with no active école sends them to /select-school (which auto-selects
 *      a single membership, or offers to create one).
 */
export default function ProtectedRoute({ children }) {
  const token = useAuthStore((s) => s.token);
  const activeSchoolId = useAuthStore((s) => s.activeSchoolId);
  const isAdminLike = useAuthStore((s) => s.isAdminLike);
  const location = useLocation();

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!activeSchoolId) {
    const onSetupPage =
      isAdminLike() && NO_SCHOOL_ALLOWED.some((p) => location.pathname.startsWith(p));
    if (!onSetupPage) {
      return <Navigate to="/select-school" replace />;
    }
  }
  return children;
}
