import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { employeesResource } from '@/lib/resources';

/**
 * Postes, contrats et disponibilités.
 *
 * Toute écriture invalide AUSSI la liste des employés : changer un poste
 * change le libellé recopié sur les fiches, ouvrir un contrat change le badge
 * du contrat courant. C'est la clé qu'on oublie qui laisse un écran afficher
 * « vacataire » après qu'on l'ait passé en CDI.
 */

const qs = (params) => {
  const s = new URLSearchParams(
    Object.entries(params || {}).filter(([, v]) => v != null && v !== '')
  ).toString();
  return s ? `?${s}` : '';
};

const invalidateRh = (qc) => {
  qc.invalidateQueries({ queryKey: employeesResource.queryKey });
  for (const k of ['/postes', '/contrats', '/disponibilites']) {
    qc.invalidateQueries({ queryKey: [k] });
  }
};

/* -------------------------------------------------------------- employé -- */

/** Une fiche seule — `createResource` n'expose que la liste. */
export function useEmployee(id) {
  return useQuery({
    queryKey: [...employeesResource.queryKey, id],
    enabled: !!id,
    queryFn: () => api.get(`/employees/${id}`).then((r) => r.employee),
  });
}

/* --------------------------------------------------------------- postes -- */

export function usePostes(params) {
  return useQuery({
    queryKey: ['/postes', params || {}],
    queryFn: () => api.get(`/postes${qs(params)}`),
  });
}

export function usePosteFamilies() {
  return useQuery({
    queryKey: ['/postes', 'vocabulaires'],
    queryFn: () => api.get('/postes/vocabulaires'),
    staleTime: Infinity, // un vocabulaire de code ne change pas en cours de session
  });
}

export function useCreatePoste() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post('/postes', body),
    onSuccess: () => invalidateRh(qc),
  });
}

export function useUpdatePoste() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }) => api.put(`/postes/${id}`, patch),
    onSuccess: () => invalidateRh(qc),
  });
}

export function useRemovePoste() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.del(`/postes/${id}`),
    onSuccess: () => invalidateRh(qc),
  });
}

/* ------------------------------------------------------------- contrats -- */

export function useContracts(employeeId) {
  return useQuery({
    queryKey: ['/contrats', employeeId],
    enabled: !!employeeId,
    queryFn: () => api.get(`/employees/${employeeId}/contrats`),
  });
}

export function useContractKinds() {
  return useQuery({
    queryKey: ['/contrats', 'vocabulaires'],
    queryFn: () => api.get('/employees/contrats/vocabulaires'),
    staleTime: Infinity,
  });
}

export function useCreateContract() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ employeeId, ...body }) => api.post(`/employees/${employeeId}/contrats`, body),
    onSuccess: () => invalidateRh(qc),
  });
}

export function useUpdateContract() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }) => api.put(`/employees/contrats/${id}`, patch),
    onSuccess: () => invalidateRh(qc),
  });
}

export function useRemoveContract() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.del(`/employees/contrats/${id}`),
    onSuccess: () => invalidateRh(qc),
  });
}

/* -------------------------------------------------------- disponibilités -- */

export function useAvailability(employeeId, params) {
  return useQuery({
    queryKey: ['/disponibilites', employeeId, params || {}],
    enabled: !!employeeId,
    queryFn: () => api.get(`/employees/${employeeId}/disponibilites${qs(params)}`),
  });
}

/** La semaine entière, d'un seul geste — jamais plage par plage. */
export function useSaveAvailability() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ employeeId, ...body }) => api.put(`/employees/${employeeId}/disponibilites`, body),
    onSuccess: () => invalidateRh(qc),
  });
}

/**
 * Les matières qu'un employé enseigne, remplacées en bloc.
 *
 * Elles décident de ce que l'écran d'affectation lui propose : une liste vide
 * le rend proposable partout, une liste remplie le réserve à ses matières.
 */
export function useSetMatieres() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ employeeId, uniteIds }) => api.put(`/employees/${employeeId}/matieres`, { uniteIds }),
    onSuccess: (_d, v) => {
      invalidateRh(qc);
      qc.invalidateQueries({ queryKey: [...employeesResource.queryKey, v.employeeId] });
      // L'écran d'affectation filtre là-dessus : sans cette invalidation, il
      // continuerait de masquer un professeur qu'on vient de déclarer.
      qc.invalidateQueries({ queryKey: ['/affectation-prof'] });
    },
  });
}

/**
 * La base d'enseignants : qui enseigne, à quelles classes, quelles matières.
 *
 * Servie par le module d'affectation, qui seul sait croiser classes, unités et
 * maquette. La clé est celle de l'affectation : poser un professeur sur une
 * classe change cette liste, et une clé à part l'aurait laissée périmée.
 */
export function useEnseignants(params) {
  return useQuery({
    queryKey: ['/affectation-prof', 'enseignants', params || {}],
    enabled: !!params?.academicYearId,
    queryFn: () => api.get(`/affectation-prof/enseignants${qs(params)}`),
  });
}
