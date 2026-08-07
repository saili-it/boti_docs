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

/**
 * Available services for a niveau (grille) — the finance service picker.
 * Returns `{ services, monthlyTuition }`: the scolarité is added server-side but
 * a remise applies to it too, so the screen needs it to preview the real total.
 */
export function useGrilleServices(levelId, academicYearId) {
  return useQuery({
    queryKey: ['/billing/grille-services', levelId ?? 'none', academicYearId ?? 'none'],
    enabled: Boolean(levelId),
    queryFn: () =>
      api.get(
        `/billing/grille-services?levelId=${encodeURIComponent(levelId)}` +
          // Carries back the teaching calendar (périodes) for this cycle, which
          // is what the scolarité months are offered from.
          (academicYearId ? `&academicYearId=${encodeURIComponent(academicYearId)}` : '')
      ),
  });
}

/* ------------------------------- Échéancier & encaissements (scolarité) --- */

const ECHEANCIER_KEY = (id) => ['/billing/echeancier', id];
const ENCAISSEMENTS_KEY = ['/billing/encaissements'];

/**
 * The dossier's monthly scolarité plan. The server generates it on first read,
 * so a dossier that predates the échéancier gets one just by being opened.
 */
export function useEcheancier(inscriptionId) {
  return useQuery({
    queryKey: ECHEANCIER_KEY(inscriptionId),
    enabled: Boolean(inscriptionId),
    queryFn: () => api.get(`/billing/inscription/${inscriptionId}/echeancier`),
  });
}

/** The encaissements journal (all dossiers), optionally filtered. */
export function useEncaissements(params) {
  const qs = new URLSearchParams(
    Object.entries(params || {}).filter(([, v]) => v != null && v !== '')
  ).toString();
  return useQuery({
    queryKey: [...ENCAISSEMENTS_KEY, params || {}],
    queryFn: () => api.get(`/billing/encaissements${qs ? `?${qs}` : ''}`),
  });
}

/*
 * useCreateEncaissement / useCreateFamilyEncaissement lived here. Both were
 * superseded by useCollect, which settles the facture AND the months in one
 * transaction — no screen had called either since. Their endpoints
 * (POST /billing/encaissements[/famille]) are still served.
 */

/**
 * One collection covering the facture d'inscription (services) AND the months,
 * for one élève or a whole family. The server allocates the amount and writes a
 * Payment per facture + an Encaissement per child in a single transaction.
 */
export function useCollect() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post('/billing/collect', body),
    onSuccess: (_d, { inscriptionIds }) => {
      for (const id of inscriptionIds || []) {
        qc.invalidateQueries({ queryKey: ECHEANCIER_KEY(id) });
        // The facture lives on the dossier and on the élève fiche.
        qc.invalidateQueries({ queryKey: ['/billing', 'inscription', id] });
      }
      qc.invalidateQueries({ queryKey: ENCAISSEMENTS_KEY });
      qc.invalidateQueries({ queryKey: ['/inscriptions'] });
      qc.invalidateQueries({ queryKey: ['/students'] });
    },
  });
}

/** Delete an encaissement (correction) — its months go back to due. */
export function useRemoveEncaissement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.del(`/billing/encaissements/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/billing/echeancier'] });
      qc.invalidateQueries({ queryKey: ENCAISSEMENTS_KEY });
    },
  });
}

/* ------------------------------------------------------------- Reçus ----- */

/**
 * The école's reçus, both streams merged: REC- (facture d'inscription) and
 * ENC-/FAM- (scolarité). `q` matches the number as well as the names — a clerk
 * holding a paper reçu has the number and nothing else.
 */
export function useReceipts(params) {
  const qs = new URLSearchParams(
    Object.entries(params || {}).filter(([, v]) => v != null && v !== '')
  ).toString();
  return useQuery({
    queryKey: ['/billing/receipts', params || {}],
    queryFn: () => api.get(`/billing/receipts${qs ? `?${qs}` : ''}`),
  });
}

/** One reçu, with everything needed to print it. */
export function useReceipt(kind, id) {
  return useQuery({
    queryKey: ['/billing/receipts', kind, id],
    enabled: Boolean(kind && id),
    queryFn: async () => (await api.get(`/billing/receipts/${kind}/${id}`)).receipt,
  });
}

/* ------------------------------------------------------ Recouvrement ----- */

const qs = (params) => {
  const s = new URLSearchParams(
    Object.entries(params || {}).filter(([, v]) => v != null && v !== '')
  ).toString();
  return s ? `?${s}` : '';
};

/**
 * Tout ce qu'une relance déplace : le journal, la liste des impayés, les
 * totaux et l'agenda. Quatre clés qu'on oubliait une par une.
 */
const invalidateRecouvrement = (qc) => {
  for (const key of ['actions', 'impayes', 'summary', 'agenda']) {
    qc.invalidateQueries({ queryKey: [`/finance/recouvrement/${key}`] });
  }
};

/** Qui doit encore — calculé à chaque appel, jamais stocké. */
export function useArrears(params) {
  return useQuery({
    queryKey: ['/finance/recouvrement/impayes', params || {}],
    queryFn: () => api.get(`/finance/recouvrement/impayes${qs(params)}`),
  });
}

export function useArrearsSummary(params) {
  return useQuery({
    queryKey: ['/finance/recouvrement/summary', params || {}],
    queryFn: () => api.get(`/finance/recouvrement/summary${qs(params)}`),
  });
}

/** Le journal des relances. */
export function useRecouvrementActions(params) {
  return useQuery({
    queryKey: ['/finance/recouvrement/actions', params || {}],
    queryFn: () => api.get(`/finance/recouvrement/actions${qs(params)}`),
  });
}

/** Les vocabulaires (action / résultat / état), pour ne pas les coder en dur. */
export function useRecouvrementVocab() {
  return useQuery({
    queryKey: ['/finance/recouvrement/vocabulaires'],
    staleTime: Infinity, // a fixed business vocabulary, not data
    queryFn: () => api.get('/finance/recouvrement/vocabulaires'),
  });
}

/** Journaliser une relance. Le montant dû est calculé côté serveur. */
export function useLogRecouvrement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post('/finance/recouvrement/actions', body),
    onSuccess: () => invalidateRecouvrement(qc),
  });
}

export function useRemoveRecouvrement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.del(`/finance/recouvrement/actions/${id}`),
    onSuccess: () => invalidateRecouvrement(qc),
  });
}

/**
 * Corriger une relance — l'issue, la remarque, sa clôture.
 *
 * C'est ce qui fait de l'agenda autre chose qu'une liste : une ligne réglée se
 * clôture depuis l'écran où on la lit, sinon elle y reste jusqu'à ce que
 * quelqu'un aille la chercher dans le journal.
 */
export function useUpdateRecouvrement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }) => api.put(`/finance/recouvrement/actions/${id}`, patch),
    onSuccess: () => invalidateRecouvrement(qc),
  });
}

/**
 * L'agenda du jour : les rappels arrivés à échéance et les promesses dépassées.
 *
 * `nextActionAt` et `promisedAt` étaient enregistrés à chaque appel et relus par
 * personne. Rafraîchi à l'ouverture de l'onglet, parce qu'il change quand
 * quelqu'un d'autre encaisse.
 */
export function useRecouvrementAgenda(params) {
  return useQuery({
    queryKey: ['/finance/recouvrement/agenda', params || {}],
    queryFn: () => api.get(`/finance/recouvrement/agenda${qs(params)}`),
  });
}

/** La tolérance de paiement de l'établissement. */
export function useRecouvrementSettings() {
  return useQuery({
    queryKey: ['/finance/recouvrement/parametres'],
    queryFn: () => api.get('/finance/recouvrement/parametres'),
  });
}

export function useUpdateRecouvrementSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.put('/finance/recouvrement/parametres', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/finance/recouvrement/parametres'] });
      // La tolérance décide qui est en retard : toute la liste change, et
      // l'échéancier affiche la date limite qui en découle.
      invalidateRecouvrement(qc);
      qc.invalidateQueries({ queryKey: ['/billing/echeancier'] });
    },
  });
}

/* -------------------------------------------------------- Règlements ----- */

/**
 * Le journal des paiements.
 *
 * Vit ici plutôt que dans schooling.api : c'est un écran finance, et il a
 * maintenant besoin des filtres et des totaux ventilés par état que
 * `schooling.api.usePaymentsJournal` n'exposait pas.
 */
export function usePaymentsJournal(params) {
  return useQuery({
    queryKey: ['/billing/payments', params || {}],
    queryFn: () => api.get(`/billing/payments${qs(params)}`),
  });
}

/** Les chèques et virements qui attendent d'être constatés en banque. */
export function usePendingReglements(params) {
  return useQuery({
    queryKey: ['/finance/reglements/en-attente', params || {}],
    queryFn: () => api.get(`/finance/reglements/en-attente${qs(params)}`),
  });
}

/** Combien en attente — pour la pastille du menu. */
export function usePendingReglementsCount() {
  return useQuery({
    queryKey: ['/finance/reglements/en-attente/nombre'],
    queryFn: () => api.get('/finance/reglements/en-attente/nombre'),
  });
}

/**
 * Tout ce qu'un changement d'état de règlement déplace.
 *
 * Valider un chèque change un solde : l'échéancier du dossier, la liste des
 * impayés, les reçus et le journal disent tous quelque chose de faux tant
 * qu'ils n'ont pas été rechargés.
 */
const invalidateReglements = (qc) => {
  for (const key of [
    '/finance/reglements/en-attente',
    '/finance/reglements/en-attente/nombre',
    '/billing/payments',
    '/billing/echeancier',
    '/billing/encaissements',
    '/billing/receipts',
    '/finance/recouvrement/impayes',
    '/finance/recouvrement/summary',
    '/inscriptions',
  ]) {
    qc.invalidateQueries({ queryKey: [key] });
  }
};

/** Constater l'encaissement : le chèque est passé, l'argent est à l'école. */
export function useValidateReglement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, id, actorLabel }) =>
      api.put(`/finance/reglements/${kind}/${id}/valider`, { actorLabel }),
    onSuccess: () => invalidateReglements(qc),
  });
}

/** Annuler un règlement. Le motif est obligatoire côté serveur. */
export function useCancelReglement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, id, reason, actorLabel }) =>
      api.put(`/finance/reglements/${kind}/${id}/annuler`, { reason, actorLabel }),
    onSuccess: () => invalidateReglements(qc),
  });
}

/* ------------------------------------------------------------- Avoirs ---- */

/** Les notes de crédit émises. */
export function useAvoirs(params) {
  return useQuery({
    queryKey: ['/finance/avoirs', params || {}],
    queryFn: () => api.get(`/finance/avoirs${qs(params)}`),
  });
}

export function useAvoirMotifs() {
  return useQuery({
    queryKey: ['/finance/avoirs/motifs'],
    staleTime: Infinity, // vocabulaire métier fixe
    queryFn: () => api.get('/finance/avoirs/motifs'),
  });
}

/** Ce qu'un avoir pourrait effacer sur un dossier — pour proposer les mois. */
export function useAvoirTargets(inscriptionId) {
  return useQuery({
    queryKey: ['/finance/avoir-cibles', inscriptionId],
    enabled: Boolean(inscriptionId),
    queryFn: async () =>
      (await api.get(`/finance/inscription/${inscriptionId}/avoir-cibles`)).targets,
  });
}

/** Émettre. Le crédit est imputé dans la foulée sur les cibles choisies. */
export function useCreateAvoir() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post('/finance/avoirs', body),
    onSuccess: (_d, { inscriptionId }) => {
      qc.invalidateQueries({ queryKey: ['/finance/avoirs'] });
      qc.invalidateQueries({ queryKey: ['/finance/avoir-cibles', inscriptionId] });
      qc.invalidateQueries({ queryKey: ECHEANCIER_KEY(inscriptionId) });
      qc.invalidateQueries({ queryKey: ['/billing', 'inscription', inscriptionId] });
      qc.invalidateQueries({ queryKey: ['/finance/recouvrement/impayes'] });
    },
  });
}

/** Annuler : le crédit est repris, l'avoir reste tracé. */
export function useCancelAvoir() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.del(`/finance/avoirs/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/finance/avoirs'] });
      qc.invalidateQueries({ queryKey: ['/billing/echeancier'] });
      qc.invalidateQueries({ queryKey: ['/finance/recouvrement/impayes'] });
    },
  });
}

/* ------------------------------------------------ Rapports financiers ---- */

/** Ce qui est entré (base caisse), groupé par mois / service / niveau. */
export function useRevenue(params) {
  return useQuery({
    queryKey: ['/finance/reports/revenue', params || {}],
    queryFn: () => api.get(`/finance/reports/revenue${qs(params)}`),
  });
}

/** Droits constatés — ce qui a été facturé, par document. */
export function useFacturation(params) {
  return useQuery({
    queryKey: ['/finance/reports/facturation', params || {}],
    queryFn: () => api.get(`/finance/reports/facturation${qs(params)}`),
  });
}

/** Recettes contre dépenses. */
export function useResultat(params) {
  return useQuery({
    queryKey: ['/finance/reports/resultat', params || {}],
    queryFn: () => api.get(`/finance/reports/resultat${qs(params)}`),
  });
}

/* ----------------------------------------- Remises granted to a dossier --- */

const REMISES_KEY = (id) => ['/billing/remises', id];

/**
 * The remises a dossier carries, as granted (not the catalogue).
 *
 * Separate from the facture: FactureBuilder only exists until the facture is
 * raised, and a remise stays editable after that — its scope decides what the
 * ÉCHÉANCIER charges for the rest of the année.
 */
export function useRemises(inscriptionId) {
  return useQuery({
    queryKey: REMISES_KEY(inscriptionId),
    enabled: Boolean(inscriptionId),
    queryFn: async () => (await api.get(`/billing/inscription/${inscriptionId}/remises`)).remises,
  });
}

/**
 * Replace the dossier's remises. The server re-prices the échéancier afterwards
 * — only the months carrying no money, so nothing already collected moves. The
 * facture d'inscription is NOT rewritten: it has been issued.
 */
export function useSetRemises() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ inscriptionId, discounts }) =>
      api.put(`/billing/inscription/${inscriptionId}/remises`, { discounts }),
    onSuccess: (_d, { inscriptionId }) => {
      qc.invalidateQueries({ queryKey: REMISES_KEY(inscriptionId) });
      qc.invalidateQueries({ queryKey: ECHEANCIER_KEY(inscriptionId) });
      // The facture is re-priced too when it is still untouched, so the screen
      // showing it has to refetch — otherwise the header keeps the old total
      // while the toast says it changed.
      qc.invalidateQueries({ queryKey: ['/billing', 'inscription', inscriptionId] });
    },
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
