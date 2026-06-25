import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { createResource } from '@/lib/crud';

// Simple CRUD resources (Services, Motifs, Remises).
export const servicesResource = createResource({ path: '/finance/services', listKey: 'services', itemKey: 'service' });

/** One service with its per-niveau tarif lines (for the combined editor). */
export function useServiceDetail(id) {
  return useQuery({
    queryKey: ['/finance/services', id],
    enabled: Boolean(id),
    queryFn: async () => (await api.get(`/finance/services/${id}`)).service,
  });
}
export const reasonsResource = createResource({ path: '/finance/discount-reasons', listKey: 'reasons', itemKey: 'reason' });
export const discountsResource = createResource({ path: '/finance/discounts', listKey: 'discounts', itemKey: 'discount' });

const TUITION_KEY = ['/finance/tuition'];

/** Grille tarifaire = frais mensuel d'étude per niveau. */
export function useTuition() {
  return useQuery({ queryKey: TUITION_KEY, queryFn: async () => (await api.get('/finance/tuition')).tuition });
}

/** Save one niveau's monthly tuition. */
export function useSaveTuition() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ levelId, monthlyTuition }) => api.put('/finance/tuition', { levelId, monthlyTuition }),
    onSuccess: () => qc.invalidateQueries({ queryKey: TUITION_KEY }),
  });
}
