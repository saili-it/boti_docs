import { activeSchoolId } from '@boti/core';
import {
  createEmployeeSchema,
  updateEmployeeSchema,
  archiveEmployeeSchema,
  deleteEmployeeSchema,
  listEmployeeQuery,
} from '../schemas/employee.schema.js';
import { employeeService } from '../services/employee.service.js';

/** CRUD for Employees — scoped to the active établissement. */
export default async function employeeRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('employee:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('employee:write')] };
  const canDelete = { preHandler: [fastify.authenticate, fastify.authorize('employee:delete')] };

  // Normalize empty-string email to null before persisting.
  const clean = (body) => ({ ...body, email: body.email || null });

  fastify.get('/', canRead, async (request) => {
    const query = listEmployeeQuery.parse(request.query);
    return { employees: await employeeService.list(activeSchoolId(request), query) };
  });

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

  fastify.put('/:id/archive', canWrite, async (request) => {
    const { reason } = archiveEmployeeSchema.parse(request.body);
    return { employee: await employeeService.archive(activeSchoolId(request), request.params.id, reason) };
  });

  fastify.put('/:id/restore', canWrite, async (request) => ({
    employee: await employeeService.restore(activeSchoolId(request), request.params.id),
  }));

  fastify.delete('/:id', canDelete, async (request, reply) => {
    const { reason } = deleteEmployeeSchema.parse(request.body ?? {});
    await employeeService.remove(activeSchoolId(request), request.params.id, reason);
    return reply.code(204).send();
  });
}
