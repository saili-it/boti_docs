import { activeSchoolId, userContext } from '@boti/core';
import { z } from 'zod';
import { reglementService } from '../services/reglement.service.js';
import { REGLEMENT_STATUSES } from '../constants/reglement.js';

// 'famille' agit sur tous les encaissements d'un même familyRef — un chèque
// tendu pour trois enfants se valide et s'annule d'un seul geste.
const kindParam = z.enum(['facture', 'scolarite', 'famille']);

const pendingQuery = z.object({
  q: z.string().max(120).optional(),
  method: z.string().max(20).optional(),
  take: z.coerce.number().int().min(1).max(500).optional(),
  skip: z.coerce.number().int().min(0).optional(),
});

const cancelSchema = z.object({
  // Obligatoire, et pas seulement « recommandé » : un journal d'annulations
  // sans motifs ne répond à aucune des questions pour lesquelles on le consulte.
  reason: z.string().trim().min(3).max(300),
});

/**
 * Validation et annulation des règlements.
 *
 * Un chèque ou un virement est ENREGISTRÉ au comptoir puis VALIDÉ quand
 * l'administration le constate en banque. Lire relève de finance:read ; valider
 * et annuler exigent `finance:validate`, distincte de finance:write, parce que
 * celui qui reçoit le chèque ne doit pas être celui qui déclare qu'il est passé.
 */
export default async function reglementRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('finance:read')] };
  const canValidate = { preHandler: [fastify.authenticate, fastify.authorize('finance:validate')] };
  const scope = (r) => activeSchoolId(r);
  // Le libellé de l'auteur n'est pas sur le jeton ; le client envoie celui
  // qu'il affiche, sinon la ligne ne garde que l'identifiant.
  const actor = (r) => ({ userId: userContext(r).userId, label: r.body?.actorLabel ?? null });

  fastify.get('/reglements/statuts', canRead, async () => ({ statuses: REGLEMENT_STATUSES }));

  // Ce qui attend d'être constaté en banque, le plus ancien d'abord.
  fastify.get('/reglements/en-attente', canRead, async (r) =>
    reglementService.listPending(scope(r), pendingQuery.parse(r.query)));

  // Pour la pastille du menu — appelée souvent, volontairement minuscule.
  fastify.get('/reglements/en-attente/nombre', canRead, async (r) =>
    reglementService.pendingCount(scope(r)));

  fastify.put('/reglements/:kind/:id/valider', canValidate, async (r) => ({
    reglement: await reglementService.validate(
      scope(r),
      kindParam.parse(r.params.kind),
      r.params.id,
      actor(r)
    ),
  }));

  fastify.put('/reglements/:kind/:id/annuler', canValidate, async (r) => ({
    reglement: await reglementService.cancel(
      scope(r),
      kindParam.parse(r.params.kind),
      r.params.id,
      cancelSchema.parse(r.body),
      actor(r)
    ),
  }));
}
