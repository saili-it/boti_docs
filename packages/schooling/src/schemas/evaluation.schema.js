import { z } from 'zod';
import { EVALUATION_KINDS, EVALUATION_KIND_CODES } from '@boti/core/evaluation';

/**
 * Le planning des évaluations — ce que le serveur accepte.
 *
 * LA DATE EST « AAAA-MM-JJ », ET RIEN D'AUTRE. Un `new Date('2026-10-05')`
 * naïf tombe le 4 à 23 h dans la moitié des fuseaux ; l'épreuve serait alors
 * annoncée la veille, et le contrôle du lundi refusé pour cause de dimanche.
 * Le service épingle ensuite à minuit UTC avec le `toDay()` partagé.
 */
const jour = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Une date au format AAAA-MM-JJ est attendue');

const heure = z
  .string()
  .regex(/^\d{2}:\d{2}$/, 'Une heure au format HH:MM est attendue');

const KINDS = EVALUATION_KIND_CODES;

export const listEvaluationsQuery = z.object({
  academicYearId: z.string().min(1).optional(),
  classId: z.string().min(1).optional(),
  // Les filtres de la FILE DE VALIDATION : on y cherche « les maths du
  // collège », pas une classe précise.
  levelId: z.string().min(1).optional(),
  cycle: z.string().min(1).optional(),
  uniteId: z.string().min(1).optional(),
  employeeId: z.string().min(1).optional(),
  state: z.enum(['proposed', 'validated', 'refused']).optional(),
  from: jour.optional(),
  to: jour.optional(),
});

/**
 * Trancher PLUSIEURS évaluations d'un coup.
 *
 * Une route à part, et pas une boucle côté écran : vingt appels séparés
 * peuvent en échouer trois, et l'écran se retrouve avec un état qu'il ne sait
 * pas décrire. Ici on rend ce qui est passé et ce qui a échoué, ligne par
 * ligne.
 */
export const decisionsGroupeesSchema = z
  .object({
    ids: z.array(z.string().min(1)).min(1).max(200),
    state: z.enum(['validated', 'refused']),
    note: z.string().max(1000).optional().nullable(),
  })
  .strict();

export const createEvaluationSchema = z
  .object({
    academicYearId: z.string().min(1),
    classId: z.string().min(1),
    uniteId: z.string().min(1),
    // La matière visée, quand l'épreuve n'en vise qu'une. Absente = l'unité
    // entière, ce qui reste le cas courant.
    subjectId: z.string().min(1).optional().nullable(),
    kind: z.enum(KINDS),
    date: jour,
    // L'heure est FACULTATIVE : beaucoup d'écoles annoncent le jour sans
    // l'heure, et l'exiger ferait inventer une valeur qui passerait ensuite
    // pour une information.
    startTime: heure.optional().nullable(),
    duration: z.coerce.number().int().min(5).max(480).optional().nullable(),
    title: z.string().trim().min(2).max(160),
    description: z.string().max(2000).optional().nullable(),
  })
  .strict();

export const updateEvaluationSchema = z
  .object({
    date: jour,
    startTime: heure.nullable(),
    duration: z.coerce.number().int().min(5).max(480).nullable(),
    title: z.string().trim().min(2).max(160),
    description: z.string().max(2000).nullable(),
  })
  .partial()
  .strict()
  .refine((o) => Object.keys(o).length > 0, { message: 'Rien à modifier' });

/** Éprouver une date sans l'enregistrer — ce que l'écran fait pendant la saisie. */
export const verifierEvaluationSchema = z
  .object({
    academicYearId: z.string().min(1),
    classId: z.string().min(1),
    uniteId: z.string().min(1),
    subjectId: z.string().min(1).optional().nullable(),
    kind: z.enum(KINDS),
    date: jour,
    // Fourni quand on DÉPLACE : sans lui, l'évaluation se compterait
    // elle-même et signalerait un conflit avec sa propre date.
    id: z.string().min(1).optional(),
  })
  .strict();

export const decisionEvaluationSchema = z
  .object({
    state: z.enum(['validated', 'refused']),
    note: z.string().max(1000).optional().nullable(),
  })
  .strict();

/**
 * La règle d'école : combien d'évaluations une classe peut subir.
 *
 * `null` = aucune limite déclarée, et c'est différent de zéro. Zéro
 * interdirait toute évaluation ; `null` dit que l'école n'a pas tranché, et le
 * valideur juge sur pièce.
 */
export const regleEvaluationSchema = z
  .object({
    maxParJour: z.coerce.number().int().min(1).max(10).nullable(),
    maxParSemaine: z.coerce.number().int().min(1).max(40).nullable(),
  })
  .partial()
  .strict();

export { EVALUATION_KINDS };

/** La grille de programmation d'une classe, sur une période. */
export const grilleEvaluationsQuery = z.object({
  classId: z.string().min(1),
  academicYearId: z.string().min(1),
  // Facultative : sans elle, le service ouvre sur la période du jour plutôt que
  // sur celle de septembre.
  periodId: z.string().min(1).optional(),
});

/**
 * Les notes d'une épreuve, par lot.
 *
 * `value` accepte `null` et la chaîne vide : ce sont les deux façons dont un
 * écran dit « pas encore saisie », et les refuser obligerait à inventer un
 * zéro pour effacer une faute de frappe.
 */
export const notesEvaluationSchema = z
  .object({
    notes: z
      .array(
        z
          .object({
            studentId: z.string().min(1),
            // L'ORDRE COMPTE : `z.coerce.number()` transforme `null` en ZÉRO,
            // et une note effacée serait revenue à 0 — précisément l'erreur que
            // ce modèle existe pour empêcher. Les cas « pas saisie » se
            // reconnaissent donc EN PREMIER.
            value: z.union([z.null(), z.literal(''), z.coerce.number().min(0).max(100)]).optional(),
            absent: z.boolean().optional(),
            appreciation: z.string().max(1000).optional().nullable(),
          })
          .strict()
      )
      .max(300),
  })
  .strict();
