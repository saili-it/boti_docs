import { Navigate, useLocation } from 'react-router';
import { useAuthStore } from '@/stores/auth.store';

/**
 * Gate for the app. Requires both:
 *   1. a token (else -> /login, remembering the target)
 *   2. an active établissement (else -> /select-school)
 */
export default function ProtectedRoute({ children }) {
  const token = useAuthStore((s) => s.token);
  const activeSchoolId = useAuthStore((s) => s.activeSchoolId);
  const isAdminLike = useAuthStore((s) => s.isAdminLike);
  const location = useLocation();

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  // An owner or group admin can enter the app without an active école — they
  // manage the platform/group (e.g. créate an établissement) independently of one.
  if (!activeSchoolId && !isAdminLike()) {
    return <Navigate to="/select-school" replace />;
  }
  return children;
}
