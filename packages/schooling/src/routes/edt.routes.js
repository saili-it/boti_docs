import { activeSchoolId } from '@boti/core';
import {
  classQuery,
  teacherQuery,
  roomQuery,
  createCoursSchema,
  updateCoursSchema,
  verifierSchema,
  canevasSchema,
} from '../schemas/edt.schema.js';
import { edtService } from '../services/edt.service.js';
import { perimetreDeLaRequete } from '../services/perimetre.service.js';

/**
 * L'emploi du temps — monté sous /api/edt.
 *
 * Gardé par `teaching:read` / `teaching:write`, avec le référentiel, la
 * maquette, la programmation et l'affectation : c'est le même responsable
 * pédagogique qui règle les cinq, et une permission de plus n'aurait été
 * accordée à personne d'autre.
 */
export default async function edtRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('teaching:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('teaching:write')] };
  const scope = (r) => activeSchoolId(r);

  /* --------------------------------------------------------- le canevas -- */

  fastify.get('/canevas', canRead, async (r) => edtService.getCanevas(scope(r)));

  fastify.put('/canevas', canWrite, async (r) =>
    edtService.setCanevas(scope(r), canevasSchema.parse(r.body)));

  /* ---------------------------------------------------------- les vues -- */

  /**
   * La grille d'une classe, avec ce qu'il reste à poser.
   *
   * Sous périmètre : `teaching:read` dit qu'on peut lire un emploi du temps,
   * pas celui de quelle classe. Sans cette ligne, l'écran des classes serait
   * filtré et celui-ci resterait la porte ouverte à côté.
   */
  fastify.get('/classe', canRead, async (r) => {
    const s = scope(r);
    return edtService.getClass(s, classQuery.parse(r.query), await perimetreDeLaRequete(r, s));
  });

  /** Celle d'un enseignant : toutes ses classes, plus ses disponibilités. */
  fastify.get('/enseignant', canRead, async (r) =>
    edtService.getTeacher(scope(r), teacherQuery.parse(r.query)));

  /** Celle d'une salle : qui l'occupe, et quand elle est libre. */
  fastify.get('/salle', canRead, async (r) =>
    edtService.getRoom(scope(r), roomQuery.parse(r.query)));

  fastify.get('/salles', canRead, async (r) => edtService.rooms(scope(r)));

  /* --------------------------------------------------------- les cours -- */

  /**
   * Éprouver un placement SANS l'enregistrer — ce que l'écran fait pendant
   * qu'on déplace un bloc. Déclarée avant `/:id` pour que Fastify n'y voie pas
   * un cours nommé « verifier ».
   */
  fastify.post('/verifier', canRead, async (r) =>
    edtService.verifier(scope(r), verifierSchema.parse(r.body)));

  fastify.post('/', canWrite, async (r, reply) => {
    const res = await edtService.create(scope(r), createCoursSchema.parse(r.body));
    return reply.code(201).send(res);
  });

  fastify.put('/:id', canWrite, async (r) =>
    edtService.update(scope(r), r.params.id, updateCoursSchema.parse(r.body)));

  fastify.delete('/:id', canWrite, async (r, reply) => {
    await edtService.remove(scope(r), r.params.id);
    return reply.code(204).send();
  });
}
