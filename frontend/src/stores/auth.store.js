/**
 * Auth state for multi-établissement access.
 *
 * Flow:
 *   login        -> store `token` (identity) + `memberships` (écoles the user can enter)
 *   select école -> store the new `token` (now carries schoolId + role) + `activeSchoolId`
 *   /me          -> refresh `user` + `permissions` (for the active école)
 *
 * Persisted so a refresh keeps both the session and the active école.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useAuthStore = create(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      memberships: [],
      activeSchoolId: null,
      role: null,
      permissions: [],

      /** After login: identity token + the list of écoles. No école active yet. */
      setLogin: ({ token, user, memberships }) =>
        set({
          token,
          user,
          memberships: memberships || [],
          activeSchoolId: null,
          role: null,
          permissions: [],
        }),

      /** After selecting an école: a token scoped to it. */
      setActiveSchool: ({ token, schoolId, role }) =>
        set({ token, activeSchoolId: schoolId, role }),

      /** Refresh profile + permissions (from /me). */
      setMe: ({ user, permissions = [], memberships, activeSchoolId, role }) =>
        set((s) => ({
          user: user ?? s.user,
          permissions,
          memberships: memberships ?? s.memberships,
          activeSchoolId: activeSchoolId ?? s.activeSchoolId,
          role: role ?? s.role,
        })),

      logout: () =>
        set({
          token: null,
          user: null,
          memberships: [],
          activeSchoolId: null,
          role: null,
          permissions: [],
        }),

      isAuthenticated: () => Boolean(get().token),
      hasActiveSchool: () => Boolean(get().activeSchoolId),

      /** Does the current user hold a permission (honours the "*" wildcard)? */
      can: (permission) => {
        const perms = get().permissions || [];
        return perms.includes('*') || perms.includes(permission);
      },
    }),
    {
      name: 'boti-auth',
      partialize: (s) => ({
        token: s.token,
        user: s.user,
        memberships: s.memberships,
        activeSchoolId: s.activeSchoolId,
        role: s.role,
        permissions: s.permissions,
      }),
    }
  )
);
