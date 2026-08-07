import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

/**
 * Matières et service des enseignants.
 *
 * Deux ressources qui bougent ensemble : supprimer une matière change la liste
 * des affectations, et créer une affectation change le service de l'enseignant.
 * D'où un seul `invalidate` plutôt qu'une invalidation par mutation — c'est
 * celle qu'on oublie qui laisse un écran mentir.
 */

const qs = (params) => {
  const s = new URLSearchParams(
    Object.entries(params || {}).filter(([, v]) => v != null && v !== '')
  ).toString();
  return s ? `?${s}` : '';
};

const invalidateTeaching = (qc) => {
  for (const key of ['/teaching/subjects', '/teaching/assignments', '/teaching/mes-classes']) {
    qc.invalidateQueries({ queryKey: [key] });
  }
};

export function useSubjects(params) {
  return useQuery({
    queryKey: ['/teaching/subjects', params || {}],
    queryFn: () => api.get(`/teaching/subjects${qs(params)}`),
  });
}

export function useCreateSubject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post('/teaching/subjects', body),
    onSuccess: () => invalidateTeaching(qc),
  });
}

export function useUpdateSubject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }) => api.put(`/teaching/subjects/${id}`, patch),
    onSuccess: () => invalidateTeaching(qc),
  });
}

export function useRemoveSubject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.del(`/teaching/subjects/${id}`),
    onSuccess: () => invalidateTeaching(qc),
  });
}

export function useAssignments(params) {
  return useQuery({
    queryKey: ['/teaching/assignments', params || {}],
    queryFn: () => api.get(`/teaching/assignments${qs(params)}`),
  });
}

export function useCreateAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post('/teaching/assignments', body),
    onSuccess: () => invalidateTeaching(qc),
  });
}

export function useRemoveAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.del(`/teaching/assignments/${id}`),
    onSuccess: () => invalidateTeaching(qc),
  });
}
