import { useMutation } from '@tanstack/react-query';
import { authApi } from './auth.api';
import { useAuthStore } from '@/stores/auth.store';

/**
 * Login: stores identity token + memberships. If the backend auto-selected an
 * école (single membership → `activeToken`), adopt it immediately and fetch /me
 * so the user lands in the app already scoped (no manual selection step).
 */
export function useLogin() {
  const setLogin = useAuthStore((s) => s.setLogin);
  const setActiveSchool = useAuthStore((s) => s.setActiveSchool);
  const setMe = useAuthStore((s) => s.setMe);
  return useMutation({
    mutationFn: async (credentials) => {
      const { token, activeToken, user, memberships } = await authApi.login(credentials);
      setLogin({ token, user, memberships });

      if (activeToken) {
        const only = memberships[0];
        setActiveSchool({ token: activeToken, schoolId: only.schoolId, role: only.role });
        const me = await authApi.me();
        setMe(me);
        return { user, memberships, autoSelected: true };
      }
      return { user, memberships, autoSelected: false };
    },
  });
}

/**
 * Refresh the user's memberships from /me. Used by the select-school page so a
 * school created after login (stale in-memory list) shows up without re-login.
 */
export function useRefreshMemberships() {
  const setMe = useAuthStore((s) => s.setMe);
  return useMutation({
    mutationFn: async () => {
      const me = await authApi.me();
      setMe(me);
      return me.memberships ?? [];
    },
  });
}

/** Select an établissement: stores the scoped token, then fetches /me. */
export function useSelectSchool() {
  const setActiveSchool = useAuthStore((s) => s.setActiveSchool);
  const setMe = useAuthStore((s) => s.setMe);
  return useMutation({
    mutationFn: async (schoolId) => {
      const { token, membership } = await authApi.selectSchool(schoolId);
      setActiveSchool({ token, schoolId: membership.schoolId, role: membership.role });
      const me = await authApi.me();
      setMe(me);
      return membership;
    },
  });
}
