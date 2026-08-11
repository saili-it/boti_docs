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
      roleLabel: null,
      permissions: [],

      /** After login: identity token + the list of écoles. No école active yet. */
      setLogin: ({ token, user, memberships }) =>
        set({
          token,
          user,
          memberships: memberships || [],
          activeSchoolId: null,
          role: null,
          roleLabel: null,
          permissions: [],
        }),

      /** After selecting an école: a token scoped to it. */
      setActiveSchool: ({ token, schoolId, role, roleLabel }) =>
        set({ token, activeSchoolId: schoolId, role, roleLabel: roleLabel ?? null }),

      /** Refresh profile + permissions (from /me). */
      setMe: ({ user, permissions = [], memberships, activeSchoolId, role, roleLabel }) =>
        set((s) => ({
          user: user ?? s.user,
          permissions,
          memberships: memberships ?? s.memberships,
          activeSchoolId: activeSchoolId ?? s.activeSchoolId,
          role: role ?? s.role,
          roleLabel: roleLabel ?? s.roleLabel ?? null,
        })),

      logout: () =>
        set({
          token: null,
          user: null,
          memberships: [],
          activeSchoolId: null,
          role: null,
          roleLabel: null,
          permissions: [],
        }),

      isAuthenticated: () => Boolean(get().token),
      hasActiveSchool: () => Boolean(get().activeSchoolId),

      /** An admin (User.role 'admin') manages the whole group, école-independent. */
      isAdminLike: () => get().user?.role === 'admin',

      /**
       * Does the current user hold a permission (honours the "*" wildcard)?
       * An admin can do anything, even before selecting an école.
       */
      can: (permission) => {
        if (get().user?.role === 'admin') return true;
        const perms = get().permissions || [];
        return perms.includes('*') || perms.includes(permission);
      },
    }),
    {
      name: 'boti-auth',
      // Bump when the token/session shape changes so old persisted sessions are
      // discarded on load (forces a fresh login with up-to-date token claims).
      version: 2,
      migrate: () => ({
        // Drop any pre-v2 session entirely (its token may carry stale claims).
        token: null,
        user: null,
        memberships: [],
        activeSchoolId: null,
        role: null,
        roleLabel: null,
        permissions: [],
      }),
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
