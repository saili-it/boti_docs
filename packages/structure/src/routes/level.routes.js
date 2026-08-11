import {
  createLevelSchema, updateLevelSchema, reorderLevelsSchema, EVALUATION_KINDS,
} from '../schemas/level.schema.js';
import { levelService } from '../services/level.service.js';

/** CRUD for Levels (grades/cycles). Mount under e.g. /api/levels. */
export default async function levelRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('level:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('level:write')] };

  /** Le vocabulaire des types d'évaluation, pour que l'écran ne le code pas en dur. */
  fastify.get('/vocabulaires', canRead, async () => ({ evaluationKinds: EVALUATION_KINDS }));

  fastify.get('/', canRead, async () => ({ levels: await levelService.list() }));

  /**
   * Réordonner : la liste COMPLÈTE, dans le nouvel ordre.
   *
   * Déclaré AVANT `/:id` — sinon Fastify le prendrait pour un niveau nommé
   * « reorder ». Le piège classique des routes statiques après les dynamiques.
   */
  fastify.put('/reorder', canWrite, async (request) => {
    const { ids } = reorderLevelsSchema.parse(request.body);
    return { levels: await levelService.reorder(ids) };
  });

  fastify.get('/:id', canRead, async (request) => ({
    level: await levelService.getById(request.params.id),
  }));

  fastify.post('/', canWrite, async (request, reply) => {
    const body = createLevelSchema.parse(request.body);
    const level = await levelService.create(body);
    return reply.code(201).send({ level });
  });

  fastify.put('/:id', canWrite, async (request) => {
    const body = updateLevelSchema.parse(request.body);
    return { level: await levelService.update(request.params.id, body) };
  });

  fastify.delete('/:id', canWrite, async (request, reply) => {
    await levelService.remove(request.params.id);
    return reply.code(204).send();
  });
}
