import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

/**
 * La maquette horaire.
 *
 * Une seule clé invalidée par toute écriture : enregistrer la grille d'un
 * niveau change son total ET la ligne de l'aperçu qui le résume. Deux clés
 * séparées auraient laissé l'aperçu afficher « vide » pour un niveau qu'on
 * vient de remplir.
 */

const KEY = '/maquette';

const qs = (params) => {
  const s = new URLSearchParams(
    Object.entries(params || {}).filter(([, v]) => v != null && v !== '')
  ).toString();
  return s ? `?${s}` : '';
};

const invalidate = (qc) => qc.invalidateQueries({ queryKey: [KEY] });

export function useMaquette(params) {
  return useQuery({
    queryKey: [KEY, 'niveau', params || {}],
    enabled: !!params?.levelId && !!params?.academicYearId,
    queryFn: () => api.get(`${KEY}${qs(params)}`),
  });
}

/** Toute l'école d'un coup d'œil — celui qui montre la grille oubliée. */
export function useMaquetteApercu(params) {
  return useQuery({
    queryKey: [KEY, 'apercu', params || {}],
    enabled: !!params?.academicYearId,
    queryFn: () => api.get(`${KEY}/apercu${qs(params)}`),
  });
}

export function useSaveMaquette() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.put(KEY, body),
    onSuccess: () => invalidate(qc),
  });
}

export function useCopyMaquette() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post(`${KEY}/copier`, body),
    onSuccess: () => invalidate(qc),
  });
}
