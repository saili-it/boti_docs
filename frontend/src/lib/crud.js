/**
 * Factory for a resource's react-query hooks. Given a base path and the key in
 * the API response (e.g. 'groups'/'group'), returns list/create/update/delete
 * hooks that keep the cache in sync.
 *
 *   const groups = createResource({ path: '/groups', listKey: 'groups', itemKey: 'group' });
 *   const { data } = groups.useList();
 *   const create = groups.useCreate();
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export function createResource({ path, listKey, itemKey }) {
  const queryKey = [path];

  function buildQuery(params) {
    if (!params) return path;
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v != null && v !== '')
    ).toString();
    return qs ? `${path}?${qs}` : path;
  }

  return {
    queryKey,

    /** GET list, optionally with filter params. */
    useList(params) {
      return useQuery({
        queryKey: [...queryKey, params || {}],
        queryFn: async () => {
          const res = await api.get(buildQuery(params));
          return res[listKey];
        },
      });
    },

    useCreate() {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: async (body) => {
          const res = await api.post(path, body);
          return res[itemKey];
        },
        onSuccess: () => qc.invalidateQueries({ queryKey }),
      });
    },

    useUpdate() {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: async ({ id, ...body }) => {
          const res = await api.put(`${path}/${id}`, body);
          return res[itemKey];
        },
        onSuccess: () => qc.invalidateQueries({ queryKey }),
      });
    },

    useRemove() {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (id) => api.del(`${path}/${id}`),
        onSuccess: () => qc.invalidateQueries({ queryKey }),
      });
    },
  };
}
