import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const ROLES_KEY = ['/admin/roles'];

/**
 * Le catalogue des permissions, et le vocabulaire des actions.
 *
 * Les deux viennent du même appel : la grille a besoin des modules ET du sens
 * de chaque colonne. Elle affichait le code brut — « discountAdmin »,
 * « avoir », « validate » — et personne ne peut décider d'accorder un droit
 * qu'il ne comprend pas.
 */
export function usePermissionCatalog() {
  return useQuery({
    queryKey: ['/admin/permissions'],
    // Le catalogue ne bouge qu'à une livraison : inutile de le redemander.
    staleTime: Infinity,
    queryFn: async () => {
      const { catalog, actions, sections } = await api.get('/admin/permissions');
      return { catalog: catalog ?? [], actions: actions ?? {}, sections: sections ?? [] };
    },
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
