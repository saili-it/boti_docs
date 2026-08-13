import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const BOARD_KEY = '/end-of-year/board';

/** The decision board for (fromYear, toYear). */
export function useEoyBoard({ fromYearId, toYearId, fromLevelId }, enabled) {
  const qs = new URLSearchParams(
    Object.entries({ fromYearId, toYearId, fromLevelId }).filter(([, v]) => v)
  ).toString();
  return useQuery({
    queryKey: [BOARD_KEY, { fromYearId, toYearId, fromLevelId }],
    enabled: Boolean(enabled && fromYearId),
    queryFn: () => api.get(`${BOARD_KEY}?${qs}`),
  });
}

const invalidateBoard = (qc) => qc.invalidateQueries({ queryKey: [BOARD_KEY] });

/** Passe / Redouble → records decision + creates réinscription. */
export function useEoyDecide() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post('/end-of-year/decide', body),
    onSuccess: () => { invalidateBoard(qc); qc.invalidateQueries({ queryKey: ['/inscriptions'] }); },
  });
}

/** Start a départ (mark departed + seed exit-docs checklist). */
export function useEoyStartDepart() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post('/end-of-year/depart', body),
    onSuccess: () => invalidateBoard(qc),
  });
}

/** Reset a decision back to pending. */
export function useEoyReset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (decisionId) => api.put(`/end-of-year/decisions/${decisionId}/reset`),
    onSuccess: () => { invalidateBoard(qc); qc.invalidateQueries({ queryKey: ['/inscriptions'] }); },
  });
}

/** Exit-docs checklist for a départ decision. */
export function useExitChecklist(decisionId) {
  return useQuery({
    queryKey: ['/end-of-year/exit', decisionId],
    enabled: Boolean(decisionId),
    queryFn: async () => (await api.get(`/end-of-year/decisions/${decisionId}/exit-documents`)).checklist,
  });
}

/** Toggle one exit document handed-over. */
export function useSetExitDoc(decisionId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ documentTypeId, handedOver }) =>
      api.put(`/end-of-year/decisions/${decisionId}/exit-documents`, { documentTypeId, handedOver }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['/end-of-year/exit', decisionId] }),
  });
}

/**
 * Ce qui retient encore ce départ : documents non remis, solde impayé — et si
 * le compte peut passer outre.
 *
 * Le serveur répond avec la MÊME fonction pure que celle qui refusera
 * (`@boti/core/depart`). L'écran n'a donc pas à deviner la règle : il affiche
 * le refus qu'on lui rend.
 */
export function useEtatDepart(decisionId) {
  return useQuery({
    queryKey: ['/end-of-year/etat-depart', decisionId],
    enabled: Boolean(decisionId),
    queryFn: () => api.get(`/end-of-year/decisions/${decisionId}/etat-depart`),
  });
}

/** Confirm départ → archive the student. `derogation` uniquement si non soldé. */
export function useConfirmDepart() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ decisionId, derogation = null }) =>
      api.put(
        `/end-of-year/decisions/${decisionId}/confirm-depart`,
        derogation ? { derogation } : undefined
      ),
    onSuccess: (_r, v) => {
      invalidateBoard(qc);
      qc.invalidateQueries({ queryKey: ['/students'] });
      qc.invalidateQueries({ queryKey: ['/end-of-year/etat-depart', v?.decisionId] });
    },
  });
}
