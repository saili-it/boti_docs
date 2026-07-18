import { z } from 'zod';
import { activeSchoolId } from '@boti/core';
import { academicYearService } from '../services/academic-year.service.js';

const day = z.number().int().min(1).max(31);
const month = z.number().int().min(1).max(12);
const calendarSchema = z.object({
  yearStartDay: day,
  yearStartMonth: month,
  yearEndDay: day,
  yearEndMonth: month,
});

/**
 * Academic years — fully automatic. The admin sets the calendar (start/end
 * day+month) once; years are generated and their lifecycle managed from it.
 * Scoped to the active établissement.
 */
export default async function academicYearRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('academicYear:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('academicYear:write')] };

  fastify.get('/', canRead, async (request) => ({
    academicYears: await academicYearService.list(activeSchoolId(request)),
  }));

  fastify.get('/:id', canRead, async (request) => ({
    academicYear: await academicYearService.getById(activeSchoolId(request), request.params.id),
  }));

  // The academic-year calendar (start/end day+month pattern). One per école.
  fastify.get('/calendar', canRead, async (request) => ({
    calendar: await academicYearService.getCalendar(activeSchoolId(request)),
  }));

  fastify.put('/calendar', canWrite, async (request) => {
    const body = calendarSchema.parse(request.body);
    return { calendar: await academicYearService.updateCalendar(activeSchoolId(request), body) };
  });

  fastify.delete('/:id', canWrite, async (request, reply) => {
    await academicYearService.remove(activeSchoolId(request), request.params.id);
    return reply.code(204).send();
  });

  // Re-open an archived année (temporarily writable) / re-lock it.
  fastify.put('/:id/reopen', canWrite, async (request) => ({
    academicYear: await academicYearService.reopen(activeSchoolId(request), request.params.id),
  }));

  fastify.put('/:id/relock', canWrite, async (request) => ({
    academicYear: await academicYearService.relock(activeSchoolId(request), request.params.id),
  }));
}
