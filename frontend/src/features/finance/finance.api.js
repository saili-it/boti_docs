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

/**
 * The full price matrix (service × niveau): every level with one line per
 * service (price + obligatoire + whether it's actually set). Optionally scoped
 * to a single niveau. Used by the Services tab's detailed/filterable view.
 */
export function useGrille(levelId) {
  const qs = levelId ? `?levelId=${encodeURIComponent(levelId)}` : '';
  return useQuery({
    queryKey: ['/finance/grille', levelId ?? 'all'],
    queryFn: () => api.get(`/finance/grille${qs}`),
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

/** Available services for a niveau (grille) — the finance service picker. */
export function useGrilleServices(levelId) {
  return useQuery({
    queryKey: ['/billing/grille-services', levelId ?? 'none'],
    enabled: Boolean(levelId),
    queryFn: async () =>
      (await api.get(`/billing/grille-services?levelId=${encodeURIComponent(levelId)}`)).services,
  });
}

/** Generate the facture for a pending inscription (services + remise chosen here). */
export function useGenerateFacture() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ inscriptionId, ...body }) =>
      api.post(`/billing/inscription/${inscriptionId}/facture`, body),
    onSuccess: (_d, { inscriptionId }) => {
      qc.invalidateQueries({ queryKey: ['/billing', 'inscription', inscriptionId] });
      qc.invalidateQueries({ queryKey: ['/inscriptions'] });
    },
  });
}
