import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

/**
 * L'affectation des professeurs aux classes.
 *
 * Une seule clé invalidée par toute écriture : affecter un professeur change
 * la ligne de la classe, la charge du professeur, ET le taux de couverture de
 * l'aperçu. Des clés séparées auraient laissé l'un des trois afficher l'état
 * d'avant.
 */

const KEY = '/affectation-prof';

const qs = (params) => {
  const s = new URLSearchParams(
    Object.entries(params || {}).filter(([, v]) => v != null && v !== '')
  ).toString();
  return s ? `?${s}` : '';
};

const invalidate = (qc) => qc.invalidateQueries({ queryKey: [KEY] });

/** Une classe : ce que sa maquette exige, et qui l'assure. */
export function useAffectationClasse(params) {
  return useQuery({
    queryKey: [KEY, 'classe', params || {}],
    enabled: !!params?.classId && !!params?.academicYearId,
    queryFn: () => api.get(`${KEY}/classe${qs(params)}`),
  });
}

/** Toutes les classes et leur taux de couverture. */
export function useAffectationApercu(params) {
  return useQuery({
    queryKey: [KEY, 'apercu', params || {}],
    enabled: !!params?.academicYearId,
    queryFn: () => api.get(`${KEY}/apercu${qs(params)}`),
  });
}

/** Les professeurs affectables, avec leur charge actuelle. */
export function useCandidats(params) {
  return useQuery({
    queryKey: [KEY, 'candidats', params || {}],
    enabled: !!params?.academicYearId,
    queryFn: () => api.get(`${KEY}/candidats${qs(params)}`),
  });
}

/** Le service d'un professeur — lu aussi par sa fiche. */
export function useServiceEnseignant(params) {
  return useQuery({
    queryKey: [KEY, 'enseignant', params || {}],
    enabled: !!params?.employeeId && !!params?.academicYearId,
    queryFn: () => api.get(`${KEY}/enseignant${qs(params)}`),
  });
}

export function useAssign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post(KEY, body),
    onSuccess: () => invalidate(qc),
  });
}

export function useUnassign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.del(`${KEY}/${id}`),
    onSuccess: () => invalidate(qc),
  });
}

export function useSetTitulaire() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.put(`${KEY}/titulaire`, body),
    onSuccess: () => invalidate(qc),
  });
}

/** La règle de l'école : combien de classes au plus par professeur. */
export function useRegleAffectation() {
  return useQuery({
    queryKey: [KEY, 'regle'],
    queryFn: () => api.get(`${KEY}/regle`),
  });
}

export function useSetRegleAffectation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.put(`${KEY}/regle`, body),
    // Changer le plafond change TOUS les avertissements de l'écran, pas
    // seulement la ligne réglée.
    onSuccess: () => invalidate(qc),
  });
}
