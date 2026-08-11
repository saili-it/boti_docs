import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

/**
 * L'appel.
 *
 * UNE SEULE CLÉ invalidée par toute écriture. Enregistrer une feuille change
 * quatre choses à la fois : la feuille elle-même, l'état de la séance dans la
 * liste du jour, ce qui manque, et le relevé de chaque élève signalé. Des clés
 * séparées auraient laissé l'un des quatre afficher l'état d'avant — et le
 * tableau des oublis est justement celui qu'on regarde après avoir saisi.
 */

const KEY = '/appel';

const qs = (params) => {
  const s = new URLSearchParams(
    Object.entries(params || {}).filter(([, v]) => v != null && v !== '')
  ).toString();
  return s ? `?${s}` : '';
};

const invalidate = (qc) => qc.invalidateQueries({ queryKey: [KEY] });

/** Les séances d'un jour, avec l'état de leur appel. */
export function useSeancesDuJour(params) {
  return useQuery({
    queryKey: [KEY, 'seances', params || {}],
    enabled: !!params?.date && !!params?.academicYearId,
    queryFn: () => api.get(`${KEY}/seances${qs(params)}`),
  });
}

/** La feuille d'une séance — la liste à cocher, faite ou non. */
export function useFeuille(params) {
  return useQuery({
    queryKey: [KEY, 'feuille', params || {}],
    enabled: !!params?.coursId && !!params?.date,
    queryFn: () => api.get(`${KEY}/feuille${qs(params)}`),
  });
}

export function useEnregistrerAppel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.put(`${KEY}/feuille`, body),
    onSuccess: () => invalidate(qc),
  });
}

export function useSupprimerFeuille() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.delete(`${KEY}/feuille/${id}`),
    onSuccess: () => invalidate(qc),
  });
}

/** Ce qui manque — le tableau qui installe l'habitude. */
export function useManquantes(params) {
  return useQuery({
    queryKey: [KEY, 'manquantes', params || {}],
    enabled: !!params?.from && !!params?.to && !!params?.academicYearId,
    queryFn: () => api.get(`${KEY}/manquantes${qs(params)}`),
  });
}

/** Les absences d'une plage, pour le suivi. */
export function useLignes(params) {
  return useQuery({
    queryKey: [KEY, 'lignes', params || {}],
    queryFn: () => api.get(`${KEY}/lignes${qs(params)}`),
  });
}

/** Le relevé d'un élève. */
export function useSuiviEleve(params) {
  return useQuery({
    queryKey: [KEY, 'eleve', params || {}],
    enabled: !!params?.studentId,
    queryFn: () => api.get(`${KEY}/eleve${qs(params)}`),
  });
}

export function useJustifier() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) => api.put(`${KEY}/lignes/${id}/justifier`, body),
    onSuccess: () => invalidate(qc),
  });
}

export function useDemanderJustification() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) => api.post(`${KEY}/lignes/${id}/demande`, body),
    onSuccess: () => invalidate(qc),
  });
}

/** La file du responsable pédagogique. */
export function useDemandes(params) {
  return useQuery({
    queryKey: [KEY, 'demandes', params || {}],
    queryFn: () => api.get(`${KEY}/demandes${qs(params)}`),
  });
}

export function useDecider() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) => api.put(`${KEY}/demandes/${id}`, body),
    onSuccess: () => invalidate(qc),
  });
}
