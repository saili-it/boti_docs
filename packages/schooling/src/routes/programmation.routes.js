import { activeSchoolId } from '@boti/core';
import {
  programmationQuery,
  attachUniteSchema,
  saveUniteSchema,
  saveMatiereSchema,
  reorderMatieresSchema,
  copyPeriodSchema,
} from '../schemas/programmation.schema.js';
import { programmationService } from '../services/programmation.service.js';

/**
 * La programmation pédagogique — monté sous /api/programmation.
 *
 * Gardé par `teaching:read` / `teaching:write` : c'est le prolongement du
 * référentiel — quelles unités, quelles matières, avec quels coefficients — et
 * ce sont les mêmes personnes qui le règlent. Inventer une permission
 * « programmation » aurait ajouté une case que personne n'accorderait
 * séparément de `teaching`.
 */
export default async function programmationRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('teaching:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('teaching:write')] };
  const scope = (r) => activeSchoolId(r);

  /** Tout l'écran en un appel : périodes, types du niveau, unités, disponibles. */
  fastify.get('/', canRead, async (r) =>
    programmationService.get(scope(r), programmationQuery.parse(r.query)));

  fastify.post('/unites', canWrite, async (r, reply) => {
    const unite = await programmationService.attach(scope(r), attachUniteSchema.parse(r.body));
    return reply.code(201).send({ unite });
  });

  fastify.put('/unites/:id', canWrite, async (r) => ({
    unite: await programmationService.saveUnite(scope(r), r.params.id, saveUniteSchema.parse(r.body)),
  }));

  fastify.delete('/unites/:id', canWrite, async (r, reply) => {
    await programmationService.detach(scope(r), r.params.id);
    return reply.code(204).send();
  });

  /**
   * Déclaré AVANT `/matieres/:id` — sinon Fastify prendrait « reorder » pour
   * l'identifiant d'une matière. Le piège classique des routes statiques
   * placées après les dynamiques.
   */
  fastify.put('/unites/:id/matieres/reorder', canWrite, async (r) => {
    const { ids } = reorderMatieresSchema.parse(r.body);
    return { unite: await programmationService.reorderMatieres(scope(r), r.params.id, ids) };
  });

  fastify.put('/matieres/:id', canWrite, async (r) => ({
    matiere: await programmationService.saveMatiere(
      scope(r),
      r.params.id,
      saveMatiereSchema.parse(r.body)
    ),
  }));

  /** Recopier une période sur une autre — le 2ᵉ semestre reprend le 1ᵉʳ. */
  fastify.post('/copier', canWrite, async (r) =>
    programmationService.copyPeriod(scope(r), copyPeriodSchema.parse(r.body)));
}
