import { z } from 'zod';

/**
 * Le référentiel des postes.
 *
 * Le poste dit la FONCTION — professeur, responsable pédagogique, agent de
 * sortie — et RIEN DE PLUS. Il a porté une matière le temps d'une journée ;
 * elle vit désormais sur la personne, où elle peut être multiple.
 *
 * `family` est la NATURE du poste, et c'est elle qui alimente `Employee.type`.
 * Le vocabulaire vit ici, en code : une école qui invente une famille ne doit
 * pas attendre une migration — même raisonnement que pour les types de
 * fermeture ou les états de recouvrement.
 */

export const POSTE_FAMILIES = ['teacher', 'admin', 'support', 'staff'];

export const FAMILY_LABELS = {
  teacher: 'Enseignant',
  admin: 'Administratif',
  support: 'Personnel de service',
  staff: 'Autre',
};

export const createPosteSchema = z
  .object({
    label: z.string().trim().min(2, 'Le libellé fait au moins 2 caractères').max(120),
    family: z.enum(POSTE_FAMILIES).default('staff'),
    order: z.coerce.number().int().min(0).max(9999).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

// `.strict()` : sans lui, Zod retire silencieusement les clés inconnues et une
// faute de frappe dans un champ passerait pour un enregistrement réussi. C'est
// exactement le défaut qui rendait inatteignable un garde-fou du recouvrement.
export const updatePosteSchema = createPosteSchema.partial().strict().refine(
  (d) => Object.keys(d).length > 0,
  { message: 'Aucun champ à modifier' }
);

export const listPosteQuery = z
  .object({
    family: z.enum(POSTE_FAMILIES).optional(),
    includeInactive: z.coerce.boolean().optional(),
  })
  .strict();
