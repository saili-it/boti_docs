import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

/**
 * Le référentiel pédagogique : disciplines → unités → matières, et le service
 * des enseignants.
 *
 * Un seul `invalidate` pour les quatre : ils bougent ensemble. Supprimer une
 * unité emporte ses matières, créer une affectation change le service de
 * l'enseignant, renommer une famille change l'en-tête des unités. C'est la clé
 * qu'on oublie qui laisse un écran mentir.
 */

const qs = (params) => {
  const s = new URLSearchParams(
    Object.entries(params || {}).filter(([, v]) => v != null && v !== '')
  ).toString();
  return s ? `?${s}` : '';
};

const KEYS = [
  '/teaching/disciplines',
  '/teaching/unites',
  '/teaching/subjects',
  '/teaching/assignments',
  '/teaching/mes-classes',
];

const invalidateTeaching = (qc) => {
  for (const key of KEYS) qc.invalidateQueries({ queryKey: [key] });
};

/** Une ressource du référentiel, avec ses quatre gestes. */
function resource(path) {
  return {
    useList(params) {
      return useQuery({
        queryKey: [path, params || {}],
        queryFn: () => api.get(`${path}${qs(params)}`),
      });
    },
    useCreate() {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (body) => api.post(path, body),
        onSuccess: () => invalidateTeaching(qc),
      });
    },
    useUpdate() {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: ({ id, ...patch }) => api.put(`${path}/${id}`, patch),
        onSuccess: () => invalidateTeaching(qc),
      });
    },
    useRemove() {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (id) => api.del(`${path}/${id}`),
        onSuccess: () => invalidateTeaching(qc),
      });
    },
  };
}

export const disciplines = resource('/teaching/disciplines');
export const unites = resource('/teaching/unites');
export const subjects = resource('/teaching/subjects');
export const assignments = resource('/teaching/assignments');
