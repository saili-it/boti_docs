import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { employeesResource } from '@/lib/resources';

const invalidate = (qc) => qc.invalidateQueries({ queryKey: employeesResource.queryKey });

export function useArchiveEmployee() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }) => api.put(`/employees/${id}/archive`, { reason }),
    onSuccess: () => invalidate(qc),
  });
}

export function useRestoreEmployee() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.put(`/employees/${id}/restore`),
    onSuccess: () => invalidate(qc),
  });
}

export function useDeleteEmployee() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }) => api.del(`/employees/${id}`, { body: { reason: reason || null } }),
    onSuccess: () => invalidate(qc),
  });
}
