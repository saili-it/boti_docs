import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

/**
 * Le calendrier scolaire : fermetures, rythme hebdomadaire, séances.
 *
 * Un seul `invalidate` : poser un jour férié change ce que « ce jour est-il
 * ouvert ? » répond, et retirer le samedi des jours travaillés change toute la
 * plage. C'est la clé qu'on oublie qui laisse un calendrier afficher un jour
 * ouvert que le serveur refusera.
 */

const qs = (params) => {
  const s = new URLSearchParams(
    Object.entries(params || {}).filter(([, v]) => v != null && v !== '')
  ).toString();
  return s ? `?${s}` : '';
};

const KEYS = [
  '/calendrier/fermetures',
  '/calendrier/grilles',
  '/calendrier/jour',
  '/calendrier/jours',
  '/calendrier/mois',
];
const invalidateCalendrier = (qc) => {
  for (const k of KEYS) qc.invalidateQueries({ queryKey: [k] });
};

export function useHolidays(params) {
  return useQuery({
    queryKey: ['/calendrier/fermetures', params || {}],
    queryFn: () => api.get(`/calendrier/fermetures${qs(params)}`),
  });
}

export function useCreateHoliday() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post('/calendrier/fermetures', body),
    onSuccess: () => invalidateCalendrier(qc),
  });
}

export function useUpdateHoliday() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }) => api.put(`/calendrier/fermetures/${id}`, patch),
    onSuccess: () => invalidateCalendrier(qc),
  });
}

export function useRemoveHoliday() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.del(`/calendrier/fermetures/${id}`),
    onSuccess: () => invalidateCalendrier(qc),
  });
}

export function useGrids() {
  return useQuery({
    queryKey: ['/calendrier/grilles'],
    queryFn: () => api.get('/calendrier/grilles'),
  });
}

export function useSaveGrid() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.put('/calendrier/grilles', body),
    onSuccess: () => invalidateCalendrier(qc),
  });
}

/** « L'école est-elle ouverte ce jour-là ? » — pour l'aperçu de l'écran. */
export function useDayStatus(params) {
  return useQuery({
    queryKey: ['/calendrier/jour', params || {}],
    enabled: !!params?.date,
    queryFn: () => api.get(`/calendrier/jour${qs(params)}`),
  });
}

/** Un mois entier, jour par jour — la grille du calendrier, en un appel. */
export function useMonth(params) {
  return useQuery({
    queryKey: ['/calendrier/mois', params || {}],
    enabled: !!params?.year && !!params?.month,
    queryFn: () => api.get(`/calendrier/mois${qs(params)}`),
  });
}
