import { activeSchoolId, userContext } from '@boti/core';
import {
  arrearsQuery,
  actionsQuery,
  agendaQuery,
  createActionSchema,
  updateActionSchema,
  recouvrementSettingsSchema,
} from '../schemas/recouvrement.schema.js';
import { recouvrementService } from '../services/recouvrement.service.js';
import {
  RECOUVREMENT_ACTIONS,
  RECOUVREMENT_RESULTS,
  RECOUVREMENT_STATES,
} from '../constants/recouvrement.js';

/**
 * Recouvrement — la liste des impayés et le journal des relances.
 *
 * Guarded by finance:read to look and finance:write to log. No dedicated
 * permission: chasing a debt is finance work, and a third action to provision
 * on every existing installation buys nothing that these two do not already
 * express.
 */
export default async function recouvrementRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('finance:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('finance:write')] };
  const scope = (r) => activeSchoolId(r);

  // The vocabularies, so the frontend never hard-codes them.
  fastify.get('/recouvrement/vocabulaires', canRead, async () => ({
    actions: RECOUVREMENT_ACTIONS,
    results: RECOUVREMENT_RESULTS,
    states: RECOUVREMENT_STATES,
  }));

  // La politique de relance de l'établissement — la tolérance de paiement.
  fastify.get('/recouvrement/parametres', canRead, async (r) =>
    recouvrementService.getSettings(scope(r)));

  fastify.put('/recouvrement/parametres', canWrite, async (r) =>
    recouvrementService.updateSettings(scope(r), recouvrementSettingsSchema.parse(r.body)));

  // L'agenda du jour : rappels arrivés et promesses dépassées.
  fastify.get('/recouvrement/agenda', canRead, async (r) =>
    recouvrementService.agenda(scope(r), agendaQuery.parse(r.query)));

  // Qui doit encore — computed, oldest debt first, paginated.
  fastify.get('/recouvrement/impayes', canRead, async (r) =>
    recouvrementService.arrears(scope(r), arrearsQuery.parse(r.query)));

  fastify.get('/recouvrement/summary', canRead, async (r) =>
    recouvrementService.summary(scope(r), arrearsQuery.parse(r.query)));

  // Le journal.
  fastify.get('/recouvrement/actions', canRead, async (r) =>
    recouvrementService.listActions(scope(r), actionsQuery.parse(r.query)));

  fastify.post('/recouvrement/actions', canWrite, async (r, reply) => {
    const { inscriptionId, ...body } = createActionSchema.parse(r.body);
    const { userId } = userContext(r);
    const action = await recouvrementService.logAction(scope(r), inscriptionId, body, {
      userId,
      // The person's display name is not on the token; the client may send the
      // collaborator it selected, otherwise the row keeps only the user id.
      label: body.collaboratorLabel ?? null,
    });
    return reply.code(201).send({ action });
  });

  fastify.put('/recouvrement/actions/:id', canWrite, async (r) => ({
    action: await recouvrementService.updateAction(
      scope(r),
      r.params.id,
      updateActionSchema.parse(r.body)
    ),
  }));

  fastify.delete('/recouvrement/actions/:id', canWrite, async (r, reply) => {
    await recouvrementService.removeAction(scope(r), r.params.id);
    return reply.code(204).send();
  });

  // L'historique d'un dossier, pour sa fiche.
  fastify.get('/inscription/:inscriptionId/recouvrement', canRead, async (r) =>
    recouvrementService.listActions(scope(r), { inscriptionId: r.params.inscriptionId }));
}
