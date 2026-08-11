import { activeSchoolId } from '@boti/core';
import {
  createPosteSchema,
  updatePosteSchema,
  listPosteQuery,
  POSTE_FAMILIES,
  FAMILY_LABELS,
} from '../schemas/poste.schema.js';
import { posteService } from '../services/poste.service.js';

/**
 * Le référentiel des postes — monté sous /api/postes.
 *
 * Gardé par `employee:read` / `employee:write` : c'est le vocabulaire des
 * fiches employés, réglé par les mêmes personnes. Inventer une permission
 * « poste » aurait ajouté une case de plus que personne n'accorderait
 * séparément — et le dépôt a déjà retiré une permission au motif qu'une
 * permission qui ne contrôle rien est pire qu'absente.
 */
export default async function posteRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('employee:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('employee:write')] };
  const scope = (r) => activeSchoolId(r);

  /** Les familles, pour que l'écran ne les code pas en dur. */
  fastify.get('/vocabulaires', canRead, async () => ({
    families: POSTE_FAMILIES.map((code) => ({ code, label: FAMILY_LABELS[code] })),
  }));

  fastify.get('/', canRead, async (r) => posteService.list(scope(r), listPosteQuery.parse(r.query)));

  fastify.post('/', canWrite, async (r, reply) => {
    const poste = await posteService.create(scope(r), createPosteSchema.parse(r.body));
    return reply.code(201).send({ poste });
  });

  fastify.put('/:id', canWrite, async (r) => ({
    poste: await posteService.update(scope(r), r.params.id, updatePosteSchema.parse(r.body)),
  }));

  fastify.delete('/:id', canWrite, async (r, reply) => {
    await posteService.remove(scope(r), r.params.id);
    return reply.code(204).send();
  });
}
