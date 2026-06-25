import { useMutation } from '@tanstack/react-query';
import { authApi } from './auth.api';
import { useAuthStore } from '@/stores/auth.store';

/** Login: stores identity token + memberships (no école active yet). */
export function useLogin() {
  const setLogin = useAuthStore((s) => s.setLogin);
  return useMutation({
    mutationFn: async (credentials) => {
      const { token, user, memberships } = await authApi.login(credentials);
      setLogin({ token, user, memberships });
      return { user, memberships };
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
