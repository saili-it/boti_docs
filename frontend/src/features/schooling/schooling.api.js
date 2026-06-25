import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import {
  enrollmentsResource,
  inscriptionsResource,
  preinscriptionsResource,
  studentsResource,
} from '@/lib/resources';

/**
 * Custom schooling hooks beyond plain CRUD:
 *  - affect: set/clear the class of one enrollment (single affectation)
 *  - generation preview + run (bulk affectation)
 * Plain list/create/delete for enrollments come from enrollmentsResource.
 */

/** Affectation: set (classId) or clear (null) the section of an enrollment. */
export function useAffectEnrollment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, classId }) =>
      api.put(`/enrollments/${id}/affect`, { classId: classId || null }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: enrollmentsResource.queryKey });
      qc.invalidateQueries({ queryKey: ['/classes'] });
    },
  });
}

/** Batch affectation: assign (or clear) one class for many enrollments at once. */
export function useAffectMany() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ enrollmentIds, classId }) =>
      api.put('/enrollments/affect-batch', { enrollmentIds, classId: classId || null }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: enrollmentsResource.queryKey });
      qc.invalidateQueries({ queryKey: ['/classes'] });
    },
  });
}

/** Preview a class generation: counts of unassigned/assigned + existing sections. */
export function useGenerationPreview() {
  return useMutation({
    mutationFn: ({ levelId, academicYearId }) =>
      api.post('/class-generation/preview', { levelId, academicYearId }),
  });
}

/** Run a class generation (bulk affectation). */
export function useGenerateClasses() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post('/class-generation', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: enrollmentsResource.queryKey });
      qc.invalidateQueries({ queryKey: ['/classes'] });
    },
  });
}

/** Validate an inscription → creates the Student + Enrollment. */
export function useValidateInscription() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.put(`/inscriptions/${id}/validate`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: inscriptionsResource.queryKey });
      qc.invalidateQueries({ queryKey: studentsResource.queryKey });
      qc.invalidateQueries({ queryKey: enrollmentsResource.queryKey });
    },
  });
}

/** Reject a pending inscription. */
export function useRejectInscription() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.put(`/inscriptions/${id}/reject`),
    onSuccess: () => qc.invalidateQueries({ queryKey: inscriptionsResource.queryKey }),
  });
}

/** Accept a préinscription (with target niveau) → spawns an inscription. */
export function useAcceptPreinscription() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, levelId }) => api.put(`/preinscriptions/${id}/accept`, { levelId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: preinscriptionsResource.queryKey });
      qc.invalidateQueries({ queryKey: inscriptionsResource.queryKey });
    },
  });
}

/** Reject a pending préinscription. */
export function useRejectPreinscription() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.put(`/preinscriptions/${id}/reject`),
    onSuccess: () => qc.invalidateQueries({ queryKey: preinscriptionsResource.queryKey }),
  });
}

/** Réinscription cohort: students eligible to re-enroll from one année to the next. */
export function useReinscriptionCohort({ fromYearId, toYearId, fromLevelId }, enabled) {
  const qs = new URLSearchParams(
    Object.entries({ fromYearId, toYearId, fromLevelId }).filter(([, v]) => v)
  ).toString();
  return useQuery({
    queryKey: ['/reinscriptions/cohort', { fromYearId, toYearId, fromLevelId }],
    queryFn: async () => (await api.get(`/reinscriptions/cohort?${qs}`)).cohort,
    enabled: Boolean(enabled && fromYearId && toYearId),
  });
}

/** Create réinscriptions (pending_validation) for selected students. */
export function useCreateReinscriptions() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ toYearId, items }) => api.post('/reinscriptions', { toYearId, items }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: inscriptionsResource.queryKey });
      qc.invalidateQueries({ queryKey: ['/reinscriptions/cohort'] });
    },
  });
}
