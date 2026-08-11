import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

/**
 * L'emploi du temps.
 *
 * Une seule clé invalidée par toute écriture : poser un cours change la grille
 * de la classe, celle de son professeur, celle de la salle, ET ce qu'il reste à
 * poser. Des clés séparées auraient laissé l'un des quatre afficher l'état
 * d'avant.
 */

const KEY = '/edt';

const qs = (params) => {
  const s = new URLSearchParams(
    Object.entries(params || {}).filter(([, v]) => v != null && v !== '')
  ).toString();
  return s ? `?${s}` : '';
};

const invalidate = (qc) => qc.invalidateQueries({ queryKey: [KEY] });

export function useCanevas() {
  return useQuery({ queryKey: [KEY, 'canevas'], queryFn: () => api.get(`${KEY}/canevas`) });
}

export function useSetCanevas() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.put(`${KEY}/canevas`, body),
    onSuccess: () => invalidate(qc),
  });
}

/** La grille d'une classe, avec ce qu'il reste à poser. */
export function useEdtClasse(params) {
  return useQuery({
    queryKey: [KEY, 'classe', params || {}],
    enabled: !!params?.classId && !!params?.academicYearId,
    queryFn: () => api.get(`${KEY}/classe${qs(params)}`),
  });
}

export function useEdtEnseignant(params) {
  return useQuery({
    queryKey: [KEY, 'enseignant', params || {}],
    enabled: !!params?.employeeId && !!params?.academicYearId,
    queryFn: () => api.get(`${KEY}/enseignant${qs(params)}`),
  });
}

export function useSalles() {
  return useQuery({
    queryKey: [KEY, 'salles'],
    queryFn: () => api.get(`${KEY}/salles`),
    staleTime: 5 * 60 * 1000,
  });
}

export function useCreerCours() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post(KEY, body),
    onSuccess: () => invalidate(qc),
  });
}

export function useMajCours() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) => api.put(`${KEY}/${id}`, body),
    onSuccess: () => invalidate(qc),
  });
}

export function useRetirerCours() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.del(`${KEY}/${id}`),
    onSuccess: () => invalidate(qc),
  });
}
