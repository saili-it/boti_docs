import { activeSchoolId } from '@boti/core';
import { EVALUATION_KINDS, EVALUATION_STATES } from '@boti/core/evaluation';
import {
  listEvaluationsQuery, createEvaluationSchema, updateEvaluationSchema,
  verifierEvaluationSchema, decisionEvaluationSchema, regleEvaluationSchema,
  decisionsGroupeesSchema, grilleEvaluationsQuery, notesEvaluationSchema,
} from '../schemas/evaluation.schema.js';
import { evaluationService } from '../services/evaluation.service.js';
import { perimetreDeLaRequete } from '../services/perimetre.service.js';

/**
 * Le planning des évaluations.
 *
 * TROIS DROITS, ET LE TROISIÈME EST TOUT L'INTÉRÊT DU MODULE :
 *
 *   `evaluation:read`         consulter le calendrier
 *   `evaluation:write`        déclarer une épreuve pour SES classes
 *   `evaluation:planValidate` approuver, ou refuser
 *
 * Le professeur pose la date de son contrôle ; il ne voit que sa matière, et
 * ne peut donc pas savoir que deux collègues ont posé la leur le même mardi.
 * Fondre `planValidate` dans `write` supprimerait le seul regard capable de le
 * voir — et le circuit que l'école a demandé n'existerait plus que sur le
 * papier.
 *
 * Le périmètre s'applique partout : un enseignant ne déclare que pour les
 * classes qui lui sont affectées, et ne modifie que ses propres déclarations.
 */
export default async function evaluationRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('evaluation:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('evaluation:write')] };
  const canValidate = {
    preHandler: [fastify.authenticate, fastify.authorize('evaluation:planValidate')],
  };

  const scope = (r) => activeSchoolId(r);
  const perim = (r) => perimetreDeLaRequete(r, activeSchoolId(r));
  // Qui agit — recopié dans l'évaluation, parce que le compte peut disparaître
  // et que la responsabilité de l'épreuve, elle, reste.
  const auteur = (r) => ({
    id: r.user?.sub ?? null,
    // Le nom vient de l'ÉTAT vérifié, pas du jeton : celui-ci ne porte que
    // `sub`, `schoolId` et `role`, et le lire y donnait « Inconnu ».
    label: r.userLabel ?? null,
    employeeId: r.employeeId ?? null,
  });

  /** Les vocabulaires, servis plutôt qu'écrits en dur dans l'écran. */
  fastify.get('/vocabulaires', canRead, async () => ({
    kinds: EVALUATION_KINDS,
    states: EVALUATION_STATES,
  }));

  /* --------------------------------------------------------- le calendrier */

  fastify.get('/', canRead, async (r) =>
    evaluationService.list(scope(r), listEvaluationsQuery.parse(r.query), await perim(r)));

  /**
   * La GRILLE d'une classe : une ligne par matière, une colonne par créneau
   * que la programmation prévoit. C'est l'écran depuis lequel on planifie.
   */
  fastify.get('/grille', canRead, async (r) => {
    const s = scope(r);
    return evaluationService.grille(
      s, grilleEvaluationsQuery.parse(r.query), await perimetreDeLaRequete(r, s)
    );
  });

  /** La file du valideur : ce qui attend une décision. */
  fastify.get('/en-attente', canValidate, async (r) =>
    evaluationService.enAttente(scope(r), { academicYearId: r.query?.academicYearId }));

  /* ------------------------------------------------------------ la règle -- */

  fastify.get('/regle', canRead, async (r) => evaluationService.getRegle(scope(r)));

  // Régler la charge d'une classe est une décision d'établissement, pas de
  // matière : elle demande le droit de valider, pas celui de déclarer.
  fastify.put('/regle', canValidate, async (r) =>
    evaluationService.setRegle(scope(r), regleEvaluationSchema.parse(r.body)));

  /* ------------------------------------------------------- les évaluations */

  /**
   * Éprouver une date SANS l'enregistrer — ce que l'écran fait pendant la
   * saisie. Déclarée avant `/:id` pour que Fastify n'y voie pas une évaluation
   * nommée « verifier ».
   */
  fastify.post('/verifier', canRead, async (r) =>
    evaluationService.verifier(scope(r), verifierEvaluationSchema.parse(r.body), await perim(r)));

  fastify.post('/', canWrite, async (r, reply) => {
    const res = await evaluationService.create(
      scope(r), createEvaluationSchema.parse(r.body), await perim(r), auteur(r)
    );
    return reply.code(201).send(res);
  });

  fastify.put('/:id', canWrite, async (r) =>
    evaluationService.update(
      scope(r), r.params.id, updateEvaluationSchema.parse(r.body), await perim(r), auteur(r)
    ));

  /**
   * Trancher PLUSIEURS d'un coup. Déclarée avant `/:id/decision` pour que
   * Fastify n'y voie pas une évaluation nommée « decisions ».
   */
  fastify.put('/decisions', canValidate, async (r) =>
    evaluationService.deciderPlusieurs(
      scope(r), decisionsGroupeesSchema.parse(r.body), auteur(r)
    ));

  /* ------------------------------------------------------------ les notes */

  /** La feuille de notes : la classe, et ce qui est déjà saisi. */
  fastify.get('/:id/notes', canRead, async (r) => {
    const s = scope(r);
    return evaluationService.feuilleNotes(s, r.params.id, await perimetreDeLaRequete(r, s));
  });

  /** Le lot entier, comme la feuille d'appel : on corrige une pile puis on enregistre. */
  fastify.put('/:id/notes', canWrite, async (r) => {
    const s = scope(r);
    return evaluationService.enregistrerNotes(
      s, r.params.id, notesEvaluationSchema.parse(r.body),
      await perimetreDeLaRequete(r, s), auteur(r)
    );
  });

  /** Trancher : annoncer, ou refuser avec son motif. */
  fastify.put('/:id/decision', canValidate, async (r) =>
    evaluationService.decider(
      scope(r), r.params.id, decisionEvaluationSchema.parse(r.body), auteur(r)
    ));

  fastify.delete('/:id', canWrite, async (r, reply) => {
    await evaluationService.remove(scope(r), r.params.id, await perim(r));
    return reply.code(204).send();
  });
}
