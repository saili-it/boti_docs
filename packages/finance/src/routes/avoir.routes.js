import { activeSchoolId, userContext } from '@boti/core';
import { z } from 'zod';
import { avoirService, AVOIR_MOTIFS, AVOIR_MOTIF_CODES } from '../services/avoir.service.js';

const listQuery = z.object({
  q: z.string().max(120).optional(),
  inscriptionId: z.string().min(1).optional(),
  status: z.enum(['issued', 'partial', 'consumed', 'cancelled']).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

const createSchema = z.object({
  inscriptionId: z.string().min(1),
  amount: z.number().positive().max(10000000),
  motif: z.enum(AVOIR_MOTIF_CODES).optional(),
  note: z.string().max(500).optional().nullable(),
  issuedAt: z.coerce.date().optional(),
  // Les documents à créditer. Omis, le crédit remplit du plus ancien au plus
  // récent — « exonérer mars » se dit en n'envoyant que mars.
  targetIds: z.array(z.string().min(1)).max(60).optional(),
});

/**
 * Avoirs — notes de crédit.
 *
 * Lire relève de finance:read, mais ÉMETTRE exige `finance:avoir`, distincte de
 * finance:write : un avoir efface une créance sans qu'un dirham entre. C'est le
 * geste le plus lourd du module, et un comptable qui encaisse n'a pas
 * nécessairement le droit d'effacer.
 */
export default async function avoirRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('finance:read')] };
  const canAvoir = { preHandler: [fastify.authenticate, fastify.authorize('finance:avoir')] };
  const scope = (r) => activeSchoolId(r);

  fastify.get('/avoirs/motifs', canRead, async () => ({ motifs: AVOIR_MOTIFS }));

  fastify.get('/avoirs', canRead, async (r) =>
    avoirService.list(scope(r), listQuery.parse(r.query)));

  fastify.get('/avoirs/:id', canRead, async (r) => ({
    avoir: await avoirService.getById(scope(r), r.params.id),
  }));

  // Ce qu'un avoir pourrait effacer sur ce dossier — l'écran s'en sert pour
  // proposer les mois plutôt que de demander un montant dans le vide.
  fastify.get('/inscription/:inscriptionId/avoir-cibles', canRead, async (r) => ({
    targets: await avoirService.targets(scope(r), r.params.inscriptionId),
  }));

  fastify.post('/avoirs', canAvoir, async (r, reply) => {
    const { inscriptionId, ...body } = createSchema.parse(r.body);
    const { userId } = userContext(r);
    const avoir = await avoirService.create(scope(r), inscriptionId, body, {
      userId,
      label: r.user?.email ?? null,
    });
    return reply.code(201).send({ avoir });
  });

  // Annuler : le crédit est repris, l'avoir reste marqué `cancelled`. Une
  // créance effacée puis rétablie est une trace qu'on ne supprime pas.
  fastify.delete('/avoirs/:id', canAvoir, async (r) => ({
    avoir: await avoirService.cancel(scope(r), r.params.id),
  }));
}
