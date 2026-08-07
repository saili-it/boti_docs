import { z } from 'zod';

/**
 * Les matières et le service des enseignants.
 *
 * Une matière est définie PAR NIVEAU : « Éveil scientifique » en primaire et
 * « SVT » au collège ne sont pas la même chose, et Massar les ordonne niveau par
 * niveau. `code` est ce qui les relie d'un niveau à l'autre, pour qu'un rapport
 * d'école regroupe l'arabe du CP et celui du CE1 sur une seule ligne.
 */

/** Un code de matière : minuscules, chiffres et tirets. Pas d'accent. */
const subjectCode = z
  .string()
  .trim()
  .min(2)
  .max(40)
  .regex(
    /^[a-z0-9][a-z0-9-]*$/,
    'Le code ne prend que des minuscules non accentuées, des chiffres et des tirets'
  );

export const subjectsQuery = z.object({
  levelId: z.string().min(1).optional(),
  q: z.string().max(120).optional(),
  // Omis, on renvoie tout : l'écran de paramétrage doit montrer ce qui est
  // désactivé, sinon on ne peut pas le réactiver.
  isActive: z.coerce.boolean().optional(),
});

export const createSubjectSchema = z.object({
  levelId: z.string().min(1),
  code: subjectCode,
  labelFr: z.string().trim().min(1).max(120),
  labelAr: z.string().trim().max(120).optional().nullable(),
  // La colonne Massar sert à l'export des notes. Vide tant que l'école ne l'a
  // pas renseignée — la plateforme de référence affiche d'ailleurs un
  // avertissement pour les matières qui en manquent.
  labelMassar: z.string().trim().max(120).optional().nullable(),
  order: z.coerce.number().int().min(0).max(999).optional(),
  isActive: z.boolean().optional(),
});

export const updateSubjectSchema = createSubjectSchema
  .partial()
  // Le niveau ne se change pas : ce serait déplacer une matière d'un référentiel
  // à l'autre, et les affectations qui la citent suivraient sans le dire.
  .omit({ levelId: true })
  .strict();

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
 * laisser au client permettrait d'affecter un enseignant à une classe d'une
 * année et de l'enregistrer sur une autre.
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
  // affectation. On supprime et on recrée, ce qui garde la contrainte d'unicité
  // lisible.
  .omit({ employeeId: true, classId: true })
  .strict();
