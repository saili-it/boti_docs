import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

/**
 * Le planning des évaluations.
 *
 * UNE SEULE CLÉ invalidée par toute écriture. Poser une épreuve change quatre
 * choses à la fois : le calendrier de la classe, la file du valideur, le rang
 * des autres épreuves de la même série, et les signaux de celles qui l'entourent
 * — une deuxième épreuve le même jour rend la première conflictuelle aussi.
 * Des clés séparées auraient laissé l'un des quatre afficher l'état d'avant.
 */

const KEY = '/evaluations';

const qs = (params) => {
  const s = new URLSearchParams(
    Object.entries(params || {}).filter(([, v]) => v != null && v !== '')
  ).toString();
  return s ? `?${s}` : '';
};

const invalidate = (qc) => qc.invalidateQueries({ queryKey: [KEY] });

export function useEvaluationVocabulaires() {
  return useQuery({
    queryKey: [KEY, 'vocabulaires'],
    queryFn: () => api.get(`${KEY}/vocabulaires`),
    staleTime: 60 * 60 * 1000, // figé par le ministère : il ne bouge pas
  });
}

/** Le calendrier d'une classe, ou la liste d'un enseignant. */
export function useEvaluations(params) {
  return useQuery({
    queryKey: [KEY, 'liste', params || {}],
    enabled: params !== undefined,
    queryFn: () => api.get(`${KEY}${qs(params)}`),
  });
}

/**
 * La grille d'une classe : une ligne par matière, une colonne par créneau que
 * la programmation prévoit.
 */
export function useGrilleEvaluations(params) {
  return useQuery({
    queryKey: [KEY, 'grille', params || {}],
    enabled: !!params?.classId && !!params?.academicYearId,
    queryFn: () => api.get(`${KEY}/grille${qs(params)}`),
  });
}

/** La file du valideur. */
export function useEvaluationsEnAttente(params) {
  return useQuery({
    queryKey: [KEY, 'en-attente', params || {}],
    queryFn: () => api.get(`${KEY}/en-attente${qs(params)}`),
  });
}

export function useRegleEvaluations() {
  return useQuery({ queryKey: [KEY, 'regle'], queryFn: () => api.get(`${KEY}/regle`) });
}

export function useSetRegleEvaluations() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.put(`${KEY}/regle`, body),
    onSuccess: () => invalidate(qc),
  });
}

/**
 * Éprouver une date SANS l'enregistrer.
 *
 * Une mutation et non une requête : c'est un POST, et surtout on ne veut pas
 * qu'un cache réponde pour une date qu'on vient de changer.
 */
export function useVerifierEvaluation() {
  return useMutation({ mutationFn: (body) => api.post(`${KEY}/verifier`, body) });
}

export function useCreerEvaluation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post(KEY, body),
    onSuccess: () => invalidate(qc),
  });
}

export function useMajEvaluation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) => api.put(`${KEY}/${id}`, body),
    onSuccess: () => invalidate(qc),
  });
}

export function useDeciderEvaluation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) => api.put(`${KEY}/${id}/decision`, body),
    onSuccess: () => invalidate(qc),
  });
}

/**
 * Trancher plusieurs d'un coup.
 *
 * UN appel, pas une boucle : vingt requêtes séparées peuvent en échouer trois,
 * et l'écran se retrouve avec un état qu'il ne sait pas décrire. Le serveur
 * rend ce qui est passé et ce qui a échoué, ligne par ligne.
 */
export function useDeciderPlusieurs() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.put(`${KEY}/decisions`, body),
    onSuccess: () => invalidate(qc),
  });
}

/** La feuille de notes d'une épreuve : la classe, et ce qui est déjà saisi. */
export function useFeuilleNotes(id) {
  return useQuery({
    queryKey: [KEY, 'notes', id],
    enabled: !!id,
    queryFn: () => api.get(`${KEY}/${id}/notes`),
  });
}

/**
 * Enregistrer le lot entier.
 *
 * Invalide toute la clé : les notes changent la moyenne de l'épreuve, et
 * bientôt celle de la période — une clé étroite laisserait la grille afficher
 * l'état d'avant.
 */
export function useEnregistrerNotes() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) => api.put(`${KEY}/${id}/notes`, body),
    onSuccess: () => invalidate(qc),
  });
}

export function useSupprimerEvaluation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.del(`${KEY}/${id}`),
    onSuccess: () => invalidate(qc),
  });
}
