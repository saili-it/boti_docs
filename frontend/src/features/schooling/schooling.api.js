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

/**
 * Validate an inscription → generates the Facture (services + scolarité).
 * Accepts { id, tuitionMonths } — tuitionMonths 2 (1er + dernier mois) by
 * default, or 1 (1er mois only, "facilité"). A bare id is still supported.
 */
export function useValidateInscription() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (arg) => {
      const { id, tuitionMonths } = typeof arg === 'string' ? { id: arg } : arg;
      return api.put(`/inscriptions/${id}/validate`, tuitionMonths ? { tuitionMonths } : {});
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: inscriptionsResource.queryKey });
      qc.invalidateQueries({ queryKey: ['/billing'] });
    },
  });
}

/**
 * Services available for a niveau, from the grille (price + obligatoire). Used by
 * the inscription form to pre-select obligatoires and offer optionnels.
 */
export function useGrilleServices(levelId) {
  return useQuery({
    queryKey: ['/finance/grille', levelId ?? 'none'],
    enabled: Boolean(levelId),
    queryFn: async () => {
      const res = await api.get(`/finance/grille?levelId=${encodeURIComponent(levelId)}`);
      // grid.rows[0].lines = one entry per service for the niveau.
      const row = res.rows?.[0];
      return (row?.lines ?? []).map((l) => ({
        serviceId: l.serviceId,
        name: l.serviceName,
        price: l.price,
        obligatoire: l.obligatoire,
        // Which remise may reduce this service (drives the dossier's estimate).
        discountPolicy: l.discountPolicy ?? 'standard',
      }));
    },
  });
}

/** The facture (dossier) for an inscription. */
export function useFacture(inscriptionId) {
  return useQuery({
    queryKey: ['/billing', 'inscription', inscriptionId],
    enabled: Boolean(inscriptionId),
    queryFn: async () =>
      (await api.get(`/billing/inscription/${inscriptionId}/facture`)).facture,
    retry: false, // 404 before validation is expected
  });
}

/** Payments journal — all payments across the école, filterable by date/method/search. */
export function usePaymentsJournal({ from, to, method, q } = {}) {
  const qs = new URLSearchParams(
    Object.entries({ from, to, method, q }).filter(([, v]) => v)
  ).toString();
  return useQuery({
    queryKey: ['/billing/payments', { from, to, method, q }],
    queryFn: () => api.get(`/billing/payments${qs ? `?${qs}` : ''}`),
  });
}

/** Record a payment installment against a facture. */
export function useAddPayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ factureId, ...body }) => api.post(`/billing/factures/${factureId}/payments`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/billing'] });
      qc.invalidateQueries({ queryKey: inscriptionsResource.queryKey });
    },
  });
}

/** Remove a payment (correction). */
export function useRemovePayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (paymentId) => api.del(`/billing/payments/${paymentId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['/billing'] }),
  });
}

/** Sign a fully-paid facture → issues the Reçu and creates the élève. */
export function useSignFacture() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (factureId) => api.put(`/billing/factures/${factureId}/sign`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/billing'] });
      qc.invalidateQueries({ queryKey: inscriptionsResource.queryKey });
      qc.invalidateQueries({ queryKey: studentsResource.queryKey });
      qc.invalidateQueries({ queryKey: enrollmentsResource.queryKey });
    },
  });
}

/**
 * Capacity status for a (niveau, année) vs the planification target. Drives the
 * "X places restantes / complet — liste d'attente" warning on the inscription
 * form. Soft — never blocks creation.
 */
export function useNiveauCapacity(levelId, academicYearId) {
  return useQuery({
    queryKey: ['/planification/capacity', levelId, academicYearId],
    enabled: Boolean(levelId && academicYearId),
    queryFn: () =>
      api.get(`/planification/capacity?levelId=${encodeURIComponent(levelId)}&academicYearId=${encodeURIComponent(academicYearId)}`),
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

/** Set the admission result (admis | non_admis) after the test score is shown. */
export function useSetAdmission() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, admissionResult }) =>
      api.put(`/inscriptions/${id}/admission`, { admissionResult }),
    onSuccess: (_d, { id }) => {
      qc.invalidateQueries({ queryKey: inscriptionsResource.queryKey });
      qc.invalidateQueries({ queryKey: ['/inscriptions', id] });
    },
  });
}

/** Direction decision on a non-admis dossier: accepted | rejected(+motif) | retest. */
export function useDirectionDecision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, decision, rejectionReason }) =>
      api.put(`/inscriptions/${id}/direction-decision`, { decision, rejectionReason }),
    onSuccess: (_d, { id }) => {
      qc.invalidateQueries({ queryKey: inscriptionsResource.queryKey });
      qc.invalidateQueries({ queryKey: ['/inscriptions', id] });
    },
  });
}

/** Permanently delete an inscription dossier (with a motif for the audit log). */
export function useDeleteInscription() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }) => api.del(`/inscriptions/${id}`, { body: { reason: reason || null } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: inscriptionsResource.queryKey });
      qc.invalidateQueries({ queryKey: ['/billing'] });
    },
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

/** Commercial follow-up on a préinscription lead (schedule RDV / recontact / lost). */
export function usePreinscriptionFollowup() {
  const qc = useQueryClient();
  const invalidate = (_d, { id }) => {
    qc.invalidateQueries({ queryKey: preinscriptionsResource.queryKey });
    qc.invalidateQueries({ queryKey: ['/preinscriptions', id] });
  };
  return {
    schedule: useMutation({
      mutationFn: ({ id, appointmentAt, followupNote }) =>
        api.put(`/preinscriptions/${id}/schedule`, { appointmentAt, followupNote }),
      onSuccess: invalidate,
    }),
    recontact: useMutation({
      mutationFn: ({ id, followupNote }) =>
        api.put(`/preinscriptions/${id}/recontact`, { followupNote }),
      onSuccess: invalidate,
    }),
    lost: useMutation({
      mutationFn: ({ id, lostReason }) => api.put(`/preinscriptions/${id}/lost`, { lostReason }),
      onSuccess: invalidate,
    }),
  };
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
