import { z } from 'zod';

/**
 * Le référentiel pédagogique, à trois niveaux :
 * Discipline (la famille) → Unité (ce que colore l'emploi du temps) →
 * Matière (ce qui reçoit une note).
 */

/** Une couleur hexadécimale, telle que la donne un sélecteur de couleur. */
const hexColor = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Une couleur s\'écrit #rrggbb')
  .optional()
  .nullable();

/* ---------------------------------------------------------- disciplines -- */

export const createDisciplineSchema = z.object({
  label: z.string().trim().min(2).max(120),
  order: z.coerce.number().int().min(0).max(999).optional(),
  isActive: z.boolean().optional(),
});

export const updateDisciplineSchema = createDisciplineSchema.partial().strict();

/* --------------------------------------------------------------- unités -- */

export const unitesQuery = z.object({
  disciplineId: z.string().min(1).optional(),
  q: z.string().max(120).optional(),
  isActive: z.coerce.boolean().optional(),
});

export const createUniteSchema = z.object({
  labelFr: z.string().trim().min(1).max(120),
  labelAr: z.string().trim().max(120).optional().nullable(),
  // Le titre Massar est nécessaire à l'export des notes. On le laisse vide tant
  // que l'école ne l'a pas renseigné — l'écran le signale plutôt que de bloquer.
  labelMassar: z.string().trim().max(120).optional().nullable(),
  disciplineId: z.string().min(1).optional().nullable(),
  isRtl: z.boolean().optional(),
  colorBg: hexColor,
  colorText: hexColor,
  logo: z.string().trim().max(500).optional().nullable(),
  order: z.coerce.number().int().min(0).max(999).optional(),
  isActive: z.boolean().optional(),
});

export const updateUniteSchema = createUniteSchema.partial().strict();

/* ------------------------------------------------------------- matières -- */

export const subjectsQuery = z.object({
  uniteId: z.string().min(1).optional(),
  disciplineId: z.string().min(1).optional(),
  q: z.string().max(120).optional(),
  isActive: z.coerce.boolean().optional(),
});

/**
 * `ref` est ABSENT à la création : le serveur l'attribue, séquentiellement par
 * établissement. Le laisser au client, c'est accepter deux matières portant le
 * même numéro dès que deux personnes en créent une en même temps.
 */
export const createSubjectSchema = z.object({
  uniteId: z.string().min(1),
  labelFr: z.string().trim().min(1).max(120),
  labelAr: z.string().trim().max(120).optional().nullable(),
  labelMassar: z.string().trim().max(120).optional().nullable(),
  isPrincipale: z.boolean().optional(),
  order: z.coerce.number().int().min(0).max(999).optional(),
  isActive: z.boolean().optional(),
});

export const updateSubjectSchema = createSubjectSchema
  .partial()
  // Déplacer une matière d'une unité à l'autre est possible, mais pas son
  // numéro : il est écrit sur des documents papier.
  .strict();

/* --------------------------------------------------------- affectations -- */

// Les schémas d'affectation vivent désormais dans `affectation-prof.schema.js`.
// Ils portaient un `subjectId` facultatif — le titulaire « qui enseigne tout »
// — et un `weeklyHours` saisi à la main. Les deux ont disparu : l'affectation
// porte l'UNITÉ comme tout le reste, et le volume vient de la maquette.
