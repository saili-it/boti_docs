import { createEmployeeSchema, updateEmployeeSchema } from '../schemas/employee.schema.js';
import { employeeService } from '../services/employee.service.js';
import { activeSchoolId } from '../lib/scope.js';

/** CRUD for Employees — scoped to the active établissement. */
export default async function employeeRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('employee:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('employee:write')] };

  // Normalize empty-string email to null before persisting.
  const clean = (body) => ({ ...body, email: body.email || null });

  fastify.get('/', canRead, async (request) => ({
    employees: await employeeService.list(activeSchoolId(request)),
  }));

  fastify.get('/:id', canRead, async (request) => ({
    employee: await employeeService.getById(activeSchoolId(request), request.params.id),
  }));

  fastify.post('/', canWrite, async (request, reply) => {
    const scope = activeSchoolId(request);
    const body = createEmployeeSchema.parse(request.body);
    const employee = await employeeService.create(scope, clean(body));
    return reply.code(201).send({ employee });
  });

  fastify.put('/:id', canWrite, async (request) => {
    const scope = activeSchoolId(request);
    const body = updateEmployeeSchema.parse(request.body);
    return { employee: await employeeService.update(scope, request.params.id, clean(body)) };
  });

  fastify.delete('/:id', canWrite, async (request, reply) => {
    await employeeService.remove(activeSchoolId(request), request.params.id);
    return reply.code(204).send();
  });
}
