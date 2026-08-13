import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { createResource } from '@/lib/crud';

// The 4 fixed grandes catégories. Client-side mirror of the server's single
// source of truth at packages/finance/src/constants/expense-categories.js — the
// frontend can't import @boti/finance (a server package that pulls in Prisma),
// so the codes are duplicated here on purpose. If you add/rename a code there,
// update it here too; the backend Zod enum will otherwise reject it (400).
// This is the ONLY place the codes live on the frontend — import from here.
export const EXPENSE_CATEGORIES = [
  { code: 'PERSONNEL', label: 'Personnel' },
  { code: 'FONCTIONNEMENT', label: 'Fonctionnement' },
  { code: 'INVESTISSEMENT', label: 'Investissement' },
  { code: 'DIVERS', label: 'Divers' },
];
export const CATEGORY_LABEL = Object.fromEntries(EXPENSE_CATEGORIES.map((c) => [c.code, c.label]));

export const EXPENSE_METHOD_LABEL = { cash: 'Espèces', cheque: 'Chèque', virement: 'Virement', carte: 'Carte' };
export const EXPENSE_METHODS = Object.keys(EXPENSE_METHOD_LABEL);

// Rubriques (labels) — plain CRUD resource. Optional ?category filter via listParams.
export const rubriquesResource = createResource({
  path: '/finance/expense-rubriques',
  listKey: 'rubriques',
  itemKey: 'rubrique',
});

// Expenses (transactions) — CRUD resource. Filters via listParams (category, rubriqueId, from, to).
export const expensesResource = createResource({
  path: '/finance/expenses',
  listKey: 'expenses',
  itemKey: 'expense',
});

/**
 * Le récapitulatif — MÊMES FILTRES QUE LA LISTE.
 *
 * Il n'en transmettait que trois. Depuis que l'écran filtre aussi par rubrique,
 * année, mode, facture et texte, un total figé au-dessus d'une liste rétrécie
 * annonçait un montant que personne ne pouvait retrouver en additionnant les
 * lignes. Le serveur savait déjà les accepter ; c'est ici que le lien manquait.
 */
export function useExpenseSummary(params = {}) {
  return useQuery({
    queryKey: ['/finance/expenses/summary', params],
    queryFn: () => {
      const qs = new URLSearchParams(
        Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== null)
      ).toString();
      return api.get(`/finance/expenses/summary${qs ? `?${qs}` : ''}`);
    },
  });
}

/* ------------------------------------------------- rubriques : l'arbre ---- */

/**
 * Les rubriques en ARBRE — les regroupements, chacun avec ses sous-rubriques.
 *
 * L'arbre est bâti PAR LE SERVEUR. La profondeur (deux niveaux) est une règle
 * du produit ; la laisser déduire par l'écran, c'est accepter qu'un second
 * écran la déduise autrement.
 */
export function useRubriquesArbre(params) {
  const qs = new URLSearchParams(
    Object.entries(params ?? {}).filter(([, v]) => v !== undefined && v !== '')
  ).toString();
  return useQuery({
    queryKey: ['/finance/expense-rubriques', 'arbre', params ?? {}],
    queryFn: async () =>
      (await api.get(`/finance/expense-rubriques/arbre${qs ? `?${qs}` : ''}`)).rubriques,
  });
}

/** Déposer (ou remplacer) l'icône d'une rubrique. */
export function useUploadRubriqueIcone() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, file }) => api.upload(`/finance/expense-rubriques/${id}/icone`, file),
    onSuccess: (_r, v) => {
      qc.invalidateQueries({ queryKey: ['/finance/expense-rubriques'] });
      // La vignette est mise en cache par son chemin : sans cette invalidation,
      // remplacer l'icône laisserait l'ancienne à l'écran et on croirait le
      // dépôt raté.
      qc.invalidateQueries({ queryKey: ['file-blob', `/files/rubrique/${v.id}/icone`] });
    },
  });
}
