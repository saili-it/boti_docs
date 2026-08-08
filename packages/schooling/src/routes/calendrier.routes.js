import { activeSchoolId } from '@boti/core';
import { z } from 'zod';
import {
  holidaysQuery,
  createHolidaySchema,
  updateHolidaySchema,
  saveGridSchema,
  dayQuery,
  monthQuery,
  HOLIDAY_KINDS,
  CYCLES,
} from '../schemas/calendrier.schema.js';
import { calendrierService } from '../services/calendrier.service.js';

const daysQuery = dayQuery
  .omit({ date: true })
  .extend({
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  });

/**
 * Le calendrier scolaire — fermetures, rythme hebdomadaire, séances.
 *
 * Gardé par `academicYear:read` / `academicYear:write` : c'est le calendrier de
 * l'année, il se règle avec les années scolaires et les périodes, par les mêmes
 * personnes. Inventer une permission « calendrier » aurait ajouté une case de
 * plus que personne n'accorderait séparément.
 *
 * Monté sous /api/calendrier.
 */
export default async function calendrierRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('academicYear:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('academicYear:write')] };
  const scope = (r) => activeSchoolId(r);

  /** Les vocabulaires, pour que l'écran ne les code pas en dur. */
  fastify.get('/vocabulaires', canRead, async () => ({ kinds: HOLIDAY_KINDS, cycles: CYCLES }));

  /* ----------------------------------------------------------- fermetures */

  fastify.get('/fermetures', canRead, async (r) =>
    calendrierService.listHolidays(scope(r), holidaysQuery.parse(r.query)));

  fastify.post('/fermetures', canWrite, async (r, reply) => {
    const holiday = await calendrierService.createHoliday(
      scope(r),
      createHolidaySchema.parse(r.body)
    );
    return reply.code(201).send({ holiday });
  });

  fastify.put('/fermetures/:id', canWrite, async (r) => ({
    holiday: await calendrierService.updateHoliday(
      scope(r),
      r.params.id,
      updateHolidaySchema.parse(r.body)
    ),
  }));

  fastify.delete('/fermetures/:id', canWrite, async (r, reply) => {
    await calendrierService.removeHoliday(scope(r), r.params.id);
    return reply.code(204).send();
  });

  /* ------------------------------------------------------ rythme / séances */

  fastify.get('/grilles', canRead, async (r) => calendrierService.listGrids(scope(r)));

  fastify.put('/grilles', canWrite, async (r) => ({
    grid: await calendrierService.saveGrid(scope(r), saveGridSchema.parse(r.body)),
  }));

  fastify.delete('/grilles/:cycle', canWrite, async (r, reply) => {
    await calendrierService.removeGrid(scope(r), r.params.cycle);
    return reply.code(204).send();
  });

  /* ----------------------------------------------------------- la question */

  /** « L'école est-elle ouverte le 12 janvier ? » — et sinon, pourquoi. */
  fastify.get('/jour', canRead, async (r) =>
    calendrierService.dayStatus(scope(r), dayQuery.parse(r.query)));

  /** Un mois entier, jour par jour — la grille du calendrier, en un appel. */
  fastify.get('/mois', canRead, async (r) =>
    calendrierService.month(scope(r), monthQuery.parse(r.query)));

  /** Les jours d'école d'une plage — le dénominateur de tout taux d'assiduité. */
  fastify.get('/jours', canRead, async (r) =>
    calendrierService.schoolDays(scope(r), daysQuery.parse(r.query)));
}
