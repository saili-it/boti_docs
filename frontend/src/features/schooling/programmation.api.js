import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

/**
 * La programmation pédagogique.
 *
 * UNE seule clé de cache, invalidée par toute écriture : l'écran est un tout —
 * changer un coefficient d'unité, activer une matière, retirer une unité
 * modifient la même vue. Des clés séparées auraient laissé un morceau d'écran
 * afficher l'état d'avant.
 */

const KEY = '/programmation';

const qs = (params) => {
  const s = new URLSearchParams(
    Object.entries(params || {}).filter(([, v]) => v != null && v !== '')
  ).toString();
  return s ? `?${s}` : '';
};

const invalidate = (qc) => qc.invalidateQueries({ queryKey: [KEY] });

/** Tout l'écran en un appel : périodes, types du niveau, unités, disponibles. */
export function useProgrammation(params) {
  return useQuery({
    queryKey: [KEY, params || {}],
    enabled: !!params?.levelId && !!params?.academicYearId,
    queryFn: () => api.get(`${KEY}${qs(params)}`),
  });
}

export function useAttachUnite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post(`${KEY}/unites`, body),
    onSuccess: () => invalidate(qc),
  });
}

export function useSaveUnite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) => api.put(`${KEY}/unites/${id}`, body),
    onSuccess: () => invalidate(qc),
  });
}

export function useDetachUnite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.del(`${KEY}/unites/${id}`),
    onSuccess: () => invalidate(qc),
  });
}

export function useSaveMatiere() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) => api.put(`${KEY}/matieres/${id}`, body),
    onSuccess: () => invalidate(qc),
  });
}

export function useReorderMatieres() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ uniteId, ids }) => api.put(`${KEY}/unites/${uniteId}/matieres/reorder`, { ids }),
    onSuccess: () => invalidate(qc),
  });
}

export function useCopyPeriod() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post(`${KEY}/copier`, body),
    onSuccess: () => invalidate(qc),
  });
}
