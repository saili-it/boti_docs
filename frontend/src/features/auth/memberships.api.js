import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

/** Écoles the current admin can grant (for the picker). */
export function useGrantableSchools() {
  return useQuery({
    queryKey: ['/users/grantable-schools'],
    queryFn: async () => (await api.get('/users/grantable-schools')).schools,
  });
}

/** A user's memberships. */
export function useUserMemberships(userId) {
  return useQuery({
    enabled: Boolean(userId),
    queryKey: ['/users', userId, 'memberships'],
    queryFn: async () => (await api.get(`/users/${userId}/memberships`)).memberships,
  });
}

export function useAddMembership(userId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post(`/users/${userId}/memberships`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['/users', userId, 'memberships'] }),
  });
}

export function useUpdateMembershipRole(userId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ schoolId, role }) =>
      api.put(`/users/${userId}/memberships/${schoolId}`, { role }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['/users', userId, 'memberships'] }),
  });
}

export function useRemoveMembership(userId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (schoolId) => api.del(`/users/${userId}/memberships/${schoolId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['/users', userId, 'memberships'] }),
  });
}
