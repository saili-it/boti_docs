import {
  createSchoolSchema,
  updateSchoolSchema,
  listSchoolQuery,
} from '../schemas/school.schema.js';
import { schoolService } from '../services/school.service.js';
import { userContext } from '../lib/scope.js';

/**
 * CRUD for Schools (établissements). Access is membership-based: admins see all,
 * others see only schools they belong to. Mount under /api/schools.
 */
export default async function schoolRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('school:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('school:write')] };

  fastify.get('/', canRead, async (request) => {
    const query = listSchoolQuery.parse(request.query);
    return { schools: await schoolService.list(userContext(request), query) };
  });

  fastify.get('/:id', canRead, async (request) => ({
    school: await schoolService.getById(userContext(request), request.params.id),
  }));

  fastify.post('/', canWrite, async (request, reply) => {
    const body = createSchoolSchema.parse(request.body);
    const school = await schoolService.create(userContext(request), body);
    return reply.code(201).send({ school });
  });

  fastify.put('/:id', canWrite, async (request) => {
    const body = updateSchoolSchema.parse(request.body);
    return { school: await schoolService.update(userContext(request), request.params.id, body) };
  });

  fastify.delete('/:id', canWrite, async (request, reply) => {
    await schoolService.remove(userContext(request), request.params.id);
    return reply.code(204).send();
  });
}
