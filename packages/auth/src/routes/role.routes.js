import { ForbiddenError } from '@boti/core';
import { createRoleSchema, setPermissionsSchema } from '../schemas/role.schema.js';
import { roleService } from '../services/role.service.js';

/** The active établissement from the token (école must be selected). */
function activeSchoolId(request) {
  const schoolId = request.user?.schoolId;
  if (!schoolId) throw new ForbiddenError('No établissement selected. Select one first.');
  return schoolId;
}

/**
 * Admin role-management routes. Permissions are edited PER ÉTABLISSEMENT — all
 * reads/writes apply to the active école. Mount under /api/admin.
 *   - reads  -> 'role:read'
 *   - writes -> 'role:write'
 */
export default async function roleRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('role:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('role:write')] };

  // The permission catalog — used by the UI to build the grid.
  fastify.get('/permissions', canRead, async () => ({
    catalog: roleService.catalog(),
  }));

  // List roles with their permissions in the active école.
  fastify.get('/roles', canRead, async (request) => ({
    roles: await roleService.list(activeSchoolId(request)),
  }));

  fastify.get('/roles/:id', canRead, async (request) => ({
    role: await roleService.getById(activeSchoolId(request), request.params.id),
  }));

  // Create a custom role (seeds its permissions for the active école).
  fastify.post('/roles', canWrite, async (request, reply) => {
    const scope = activeSchoolId(request);
    const body = createRoleSchema.parse(request.body);
    const role = await roleService.create(scope, body);
    return reply.code(201).send({ role });
  });

  // Replace a role's permission set for the active école.
  fastify.put('/roles/:id/permissions', canWrite, async (request) => {
    const scope = activeSchoolId(request);
    const { permissions } = setPermissionsSchema.parse(request.body);
    const role = await roleService.setPermissions(scope, request.params.id, permissions);
    return { role };
  });

  // Delete a custom role (global).
  fastify.delete('/roles/:id', canWrite, async (request, reply) => {
    await roleService.remove(request.params.id);
    return reply.code(204).send();
  });
}
