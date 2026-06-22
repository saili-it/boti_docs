import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const ROLES_KEY = ['/admin/roles'];

/** The permission catalog (groups of resource:action) for the grid. */
export function usePermissionCatalog() {
  return useQuery({
    queryKey: ['/admin/permissions'],
    queryFn: async () => (await api.get('/admin/permissions')).catalog,
  });
}

/** All roles with their current permission sets. */
export function useRoles() {
  return useQuery({
    queryKey: ROLES_KEY,
    queryFn: async () => (await api.get('/admin/roles')).roles,
  });
}

/** Replace a role's permission set. */
export function useSetRolePermissions() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, permissions }) =>
      api.put(`/admin/roles/${id}/permissions`, { permissions }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ROLES_KEY }),
  });
}
