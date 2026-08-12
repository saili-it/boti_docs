import { activeSchoolId } from '@boti/core';
import {
  classQuery,
  candidatesQuery,
  teacherQuery,
  overviewQuery,
  assignSchema,
  titulaireSchema,
  regleSchema,
} from '../schemas/affectation-prof.schema.js';
import { affectationProfService } from '../services/affectation-prof.service.js';
import { perimetreDeLaRequete } from '../services/perimetre.service.js';

/**
 * L'affectation des professeurs — montée sous /api/affectation-prof.
 *
 * Gardée par `teaching:read` / `teaching:write`, avec le référentiel, la
 * maquette et la programmation : c'est le même responsable pédagogique qui
 * règle les quatre.
 */
export default async function affectationProfRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('teaching:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('teaching:write')] };
  const scope = (r) => activeSchoolId(r);

  /** Toutes les classes et leur taux de couverture. */
  fastify.get('/apercu', canRead, async (r) => {
    const s = scope(r);
    return affectationProfService.overview(
      s, overviewQuery.parse(r.query), await perimetreDeLaRequete(r, s)
    );
  });

  /** Une classe : ce que sa maquette exige, et qui l'assure. */
  fastify.get('/classe', canRead, async (r) => {
    const s = scope(r);
    return affectationProfService.getClass(
      s, classQuery.parse(r.query), await perimetreDeLaRequete(r, s)
    );
  });

  /** Les professeurs affectables, avec leur charge actuelle. */
  fastify.get('/candidats', canRead, async (r) =>
    affectationProfService.candidates(scope(r), candidatesQuery.parse(r.query)));

  /** La base d'enseignants : qui enseigne, à quelles classes, quelles matières. */
  fastify.get('/enseignants', canRead, async (r) =>
    affectationProfService.listTeachers(scope(r), overviewQuery.partial().parse(r.query)));

  /** Le service d'un professeur : ses classes, ses unités, son total. */
  fastify.get('/enseignant', canRead, async (r) =>
    affectationProfService.getTeacher(scope(r), teacherQuery.parse(r.query)));

  fastify.post('/', canWrite, async (r, reply) => {
    const assignment = await affectationProfService.assign(scope(r), assignSchema.parse(r.body));
    return reply.code(201).send({ assignment });
  });

  fastify.delete('/:id', canWrite, async (r, reply) => {
    await affectationProfService.unassign(scope(r), r.params.id);
    return reply.code(204).send();
  });

  /** La règle de l'école : combien de classes au plus par professeur. */
  fastify.get('/regle', canRead, async (r) => affectationProfService.getRegle(scope(r)));

  fastify.put('/regle', canWrite, async (r) =>
    affectationProfService.setRegle(scope(r), regleSchema.parse(r.body)));

  fastify.put('/titulaire', canWrite, async (r) => ({
    class: await affectationProfService.setTitulaire(scope(r), titulaireSchema.parse(r.body)),
  }));
}
