import { activeSchoolId } from '@boti/core';
import {
  maquetteQuery,
  overviewQuery,
  saveMaquetteSchema,
  copyLevelSchema,
} from '../schemas/maquette.schema.js';
import { maquetteService } from '../services/maquette.service.js';

/**
 * La maquette horaire — montée sous /api/maquette.
 *
 * Gardée par `teaching:read` / `teaching:write`, comme le référentiel et la
 * programmation : c'est le responsable pédagogique qui règle les trois, et une
 * permission de plus n'aurait été accordée à personne d'autre.
 */
export default async function maquetteRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('teaching:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('teaching:write')] };
  const scope = (r) => activeSchoolId(r);

  /**
   * Déclarée AVANT `/` avec son propre chemin : c'est le tableau de l'école
   * entière, pas la grille d'un niveau.
   */
  fastify.get('/apercu', canRead, async (r) =>
    maquetteService.overview(scope(r), overviewQuery.parse(r.query)));

  fastify.get('/', canRead, async (r) =>
    maquetteService.get(scope(r), maquetteQuery.parse(r.query)));

  fastify.put('/', canWrite, async (r) =>
    maquetteService.save(scope(r), saveMaquetteSchema.parse(r.body)));

  /** Recopier un niveau sur un autre — le CE2 reprend presque toujours le CE1. */
  fastify.post('/copier', canWrite, async (r) =>
    maquetteService.copyLevel(scope(r), copyLevelSchema.parse(r.body)));
}
