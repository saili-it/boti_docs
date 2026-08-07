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

export const assignmentsQuery = z.object({
  academicYearId: z.string().min(1).optional(),
  classId: z.string().min(1).optional(),
  employeeId: z.string().min(1).optional(),
  subjectId: z.string().min(1).optional(),
  q: z.string().max(120).optional(),
  take: z.coerce.number().int().min(1).max(500).optional(),
  skip: z.coerce.number().int().min(0).optional(),
});

/**
 * Une affectation d'enseignement.
 *
 * `subjectId` est facultatif, et c'est tout l'intérêt : en primaire un titulaire
 * enseigne tout. L'exiger obligerait à inventer une matière « Toutes ».
 *
 * `academicYearId` est ABSENT : il se déduit de la classe côté serveur. Le
 * laisser au client permettrait d'affecter à une classe d'une année et de
 * l'enregistrer sur une autre.
 */
export const createAssignmentSchema = z.object({
  employeeId: z.string().min(1),
  classId: z.string().min(1),
  subjectId: z.string().min(1).optional().nullable(),
  isTitulaire: z.boolean().optional(),
  weeklyHours: z.coerce.number().min(0).max(60).optional().nullable(),
});

export const updateAssignmentSchema = createAssignmentSchema
  .partial()
  // Ni la classe ni l'enseignant : changer l'un des deux, c'est une autre
  // affectation. On supprime et on recrée, ce qui garde la contrainte
  // d'unicité lisible.
  .omit({ employeeId: true, classId: true })
  .strict();
