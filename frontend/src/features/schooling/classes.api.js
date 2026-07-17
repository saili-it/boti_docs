import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { classesResource } from '@/lib/resources';

/** A class with its enrolled students + gender stats (for the detail page). */
export function useClassDetail(id) {
  return useQuery({
    queryKey: ['/classes', id, 'students'],
    enabled: Boolean(id),
    queryFn: async () => (await api.get(`/classes/${id}/students`)).class,
  });
}

const invalidate = (qc) => qc.invalidateQueries({ queryKey: classesResource.queryKey });

export function useArchiveClass() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }) => api.put(`/classes/${id}/archive`, { reason }),
    onSuccess: () => invalidate(qc),
  });
}

export function useRestoreClass() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.put(`/classes/${id}/restore`),
    onSuccess: () => invalidate(qc),
  });
}

export function useDeleteClass() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }) => api.del(`/classes/${id}`, { body: { reason: reason || null } }),
    onSuccess: () => invalidate(qc),
  });
}
