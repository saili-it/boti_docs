import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { prospectsResource } from '@/lib/resources';

/** The full family fiche (parent + students + tests + note). */
export function useProspect(id) {
  return useQuery({
    queryKey: ['/prospects', id],
    queryFn: async () => (await api.get(`/prospects/${id}`)).prospect,
    enabled: Boolean(id),
  });
}

const invalidate = (qc, id) => {
  qc.invalidateQueries({ queryKey: prospectsResource.queryKey });
  if (id) qc.invalidateQueries({ queryKey: ['/prospects', id] });
};

/** Set the finance-visible secretary note. */
export function useSetProspectNote(id) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (note) => api.put(`/prospects/${id}/note`, { note }),
    onSuccess: () => invalidate(qc, id),
  });
}

/** Admission decision on one student's test. */
export function useSetAdmission(id) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ prospectStudentId, admissionResult }) =>
      api.put(`/prospects/${id}/admission`, { prospectStudentId, admissionResult }),
    onSuccess: () => invalidate(qc, id),
  });
}

/**
 * Attach the niveau's admission test to a student that has none. Needed when the
 * test template was created after the prospect — the auto-attach at creation
 * found no template, and nothing revisits the student on its own.
 */
export function useAssignProspectTest(id) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (prospectStudentId) =>
      api.post(`/prospects/${id}/students/${prospectStudentId}/test`),
    onSuccess: () => invalidate(qc, id),
  });
}

/** "Valider tous" — convert the family file to finance. */
export function useValidateProspect(id) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.put(`/prospects/${id}/validate`),
    onSuccess: () => {
      invalidate(qc, id);
      qc.invalidateQueries({ queryKey: ['/inscriptions'] });
    },
  });
}
