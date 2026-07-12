import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

// Tuteurs (guardians) of a student. Up to 2, each with a type + isPrimary flag.
const key = (studentId) => ['/students', studentId, 'guardians'];

export function useGuardians(studentId) {
  return useQuery({
    queryKey: key(studentId),
    enabled: Boolean(studentId),
    queryFn: async () => (await api.get(`/students/${studentId}/guardians`)).guardians,
  });
}

/** Existing guardians (Parents) matching a search — for the "tuteur existant" picker. */
export function useGuardianCandidates(studentId, q) {
  return useQuery({
    queryKey: ['/students', studentId, 'guardian-candidates', q],
    enabled: Boolean(studentId) && Boolean(q && q.trim().length >= 2),
    queryFn: async () =>
      (await api.get(`/students/${studentId}/guardian-candidates?q=${encodeURIComponent(q.trim())}`)).candidates,
  });
}

/** The student's fratrie (siblings sharing a guardian). */
export function useSiblings(studentId) {
  return useQuery({
    queryKey: ['/students', studentId, 'siblings'],
    enabled: Boolean(studentId),
    queryFn: async () => (await api.get(`/students/${studentId}/siblings`)).siblings,
  });
}

/** Invalidate the student's guardians + siblings + the students list. */
function useGuardianInvalidation(studentId) {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: key(studentId) });
    qc.invalidateQueries({ queryKey: ['/students', studentId, 'siblings'] });
    qc.invalidateQueries({ queryKey: ['/students'] });
  };
}

export function useAddGuardian(studentId) {
  const invalidate = useGuardianInvalidation(studentId);
  return useMutation({
    mutationFn: (body) => api.post(`/students/${studentId}/guardians`, body),
    onSuccess: invalidate,
  });
}

export function useUpdateGuardian(studentId) {
  const invalidate = useGuardianInvalidation(studentId);
  return useMutation({
    mutationFn: ({ linkId, ...body }) => api.put(`/students/${studentId}/guardians/${linkId}`, body),
    onSuccess: invalidate,
  });
}

export function useRemoveGuardian(studentId) {
  const invalidate = useGuardianInvalidation(studentId);
  return useMutation({
    mutationFn: (linkId) => api.del(`/students/${studentId}/guardians/${linkId}`),
    onSuccess: invalidate,
  });
}
