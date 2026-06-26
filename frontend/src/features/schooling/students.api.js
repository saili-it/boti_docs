import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { studentsResource } from '@/lib/resources';

const invalidate = (qc) => qc.invalidateQueries({ queryKey: studentsResource.queryKey });

/** Full student detail (profile + scolarité + dossier link). */
export function useStudentDetail(id) {
  return useQuery({
    queryKey: ['/students', id, 'detail'],
    enabled: Boolean(id),
    queryFn: async () => (await api.get(`/students/${id}/detail`)).student,
  });
}

/** Archive a student (soft, reversible) with a motif. */
export function useArchiveStudent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }) => api.put(`/students/${id}/archive`, { reason }),
    onSuccess: () => invalidate(qc),
  });
}

/** Restore an archived student to active. */
export function useRestoreStudent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.put(`/students/${id}/restore`),
    onSuccess: () => invalidate(qc),
  });
}

/** Permanently delete a student (with an optional motif for the audit log). */
export function useDeleteStudent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }) => api.del(`/students/${id}`, { body: { reason: reason || null } }),
    onSuccess: () => invalidate(qc),
  });
}
