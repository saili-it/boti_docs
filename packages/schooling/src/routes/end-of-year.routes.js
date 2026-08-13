import { activeSchoolId } from '@boti/core';
import {
  boardQuery,
  decideSchema,
  departSchema,
  setExitDocSchema,
  confirmDepartSchema,
} from '../schemas/end-of-year.schema.js';
import { endOfYearService } from '../services/end-of-year.service.js';

/**
 * Gestion de fin d'année — the decision board (passe/redouble/départ) + the
 * départ workflow (exit docs → archive). Mounted under /api/end-of-year.
 * Guarded by `enrollment` perms.
 */
export default async function endOfYearRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('enrollment:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('enrollment:write')] };

  /**
   * Le droit de laisser partir un élève NON SOLDÉ.
   *
   * Ce n'est pas un droit de scolarité mais un geste comptable : la créance est
   * abandonnée. On réutilise donc `finance:avoir`, dont le catalogue dit déjà
   * qu'il couvre « effacer une créance sans qu'un dirham entre » — même geste,
   * même gravité, mêmes détenteurs (direction, chef de la finance ; PAS le
   * comptable ordinaire, ni le secrétariat qui remplit cet écran).
   *
   * Inventer un `enrollment:departImpaye` aurait produit une permission que
   * personne n'accorderait différemment de celle-ci — et le dépôt a déjà
   * supprimé `report:read` pour cette raison exacte.
   *
   * Il ne peut pas vivre dans un `preHandler` : il ne conditionne pas l'accès à
   * la route, seulement le droit de passer outre un refus. « * » est le
   * joker administrateur.
   */
  const canDeroger = (r) =>
    (r.permissions || []).some((p) => p === '*' || p === 'finance:avoir');

  // The board for a (fromYear, toYear).
  fastify.get('/board', canRead, async (r) =>
    endOfYearService.board(activeSchoolId(r), boardQuery.parse(r.query)));

  // Passe / Redouble → records decision + creates réinscription.
  fastify.post('/decide', canWrite, async (r) => ({
    decision: await endOfYearService.decide(activeSchoolId(r), decideSchema.parse(r.body), r.user?.sub),
  }));

  // Start a départ (marks departed + seeds exit-docs checklist).
  fastify.post('/depart', canWrite, async (r) => ({
    decision: await endOfYearService.startDepart(activeSchoolId(r), departSchema.parse(r.body)),
  }));

  // Exit-docs checklist for a départ decision.
  fastify.get('/decisions/:id/exit-documents', canRead, async (r) => ({
    checklist: await endOfYearService.departChecklist(activeSchoolId(r), r.params.id),
  }));

  // Toggle one exit document as handed-over.
  fastify.put('/decisions/:id/exit-documents', canWrite, async (r) => {
    const { documentTypeId, handedOver } = setExitDocSchema.parse(r.body);
    return { document: await endOfYearService.setExitDoc(activeSchoolId(r), r.params.id, documentTypeId, handedOver) };
  });

  // Ce qui retient encore ce départ — documents manquants, solde impayé — et si
  // l'auteur peut passer outre. L'écran s'en sert pour dire POURQUOI le bouton
  // est gris, au lieu de le laisser deviner.
  fastify.get('/decisions/:id/etat-depart', canRead, async (r) =>
    endOfYearService.etatDepart(activeSchoolId(r), r.params.id, { canDeroger: canDeroger(r) }));

  // Confirm départ → archive the student. Refuse tant que l'année n'est pas
  // soldée, sauf dérogation motivée par un détenteur de `finance:avoir`.
  fastify.put('/decisions/:id/confirm-depart', canWrite, async (r) =>
    endOfYearService.confirmDepart(
      activeSchoolId(r),
      r.params.id,
      confirmDepartSchema.parse(r.body ?? {}),
      { canDeroger: canDeroger(r), userId: r.user?.sub, userLabel: r.userLabel }
    ));

  // Reset a decision back to pending.
  fastify.put('/decisions/:id/reset', canWrite, async (r) => ({
    decision: await endOfYearService.reset(activeSchoolId(r), r.params.id),
  }));
}
