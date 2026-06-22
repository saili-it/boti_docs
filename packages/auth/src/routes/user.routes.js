import { ForbiddenError } from '@boti/core';
import { createUserSchema, updateUserSchema } from '../schemas/user.schema.js';
import { userService } from '../services/user.service.js';
import { membershipService, adminContext } from '../services/membership.service.js';
import { addMembershipSchema, updateMembershipSchema } from '../schemas/membership.schema.js';

/** The active établissement from the token (école must be selected). */
function activeSchoolId(request) {
  const schoolId = request.user?.schoolId;
  if (!schoolId) {
    throw new ForbiddenError('No établissement selected. Select one first.');
  }
  return schoolId;
}

/** CRUD for utilisateurs (login accounts), scoped to the active établissement. */
export default async function userRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('user:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('user:write')] };

  fastify.get('/', canRead, async (request) => ({
    users: await userService.list(activeSchoolId(request)),
  }));

  fastify.get('/:id', canRead, async (request) => ({
    user: await userService.getById(activeSchoolId(request), request.params.id),
  }));

  fastify.post('/', canWrite, async (request, reply) => {
    const scope = activeSchoolId(request);
    const body = createUserSchema.parse(request.body);
    const user = await userService.create(scope, body);
    return reply.code(201).send({ user });
  });

  fastify.put('/:id', canWrite, async (request) => {
    const scope = activeSchoolId(request);
    const body = updateUserSchema.parse(request.body);
    return { user: await userService.update(scope, request.params.id, body) };
  });

  fastify.delete('/:id', canWrite, async (request, reply) => {
    await userService.remove(activeSchoolId(request), request.params.id);
    return reply.code(204).send();
  });

  // --- Per-établissement memberships (access) ---------------------------------

  // Écoles the acting admin can grant (for the picker).
  fastify.get('/grantable-schools', canRead, async (request) => ({
    schools: await membershipService.reachable(adminContext(request)),
  }));

  // A user's memberships (écoles + role each).
  fastify.get('/:id/memberships', canRead, async (request) => ({
    memberships: await membershipService.listForUser(request.params.id),
  }));

  // Grant access to an école with a role.
  fastify.post('/:id/memberships', canWrite, async (request, reply) => {
    const body = addMembershipSchema.parse(request.body);
    const memberships = await membershipService.add(adminContext(request), request.params.id, body);
    return reply.code(201).send({ memberships });
  });

  // Change the role in a école.
  fastify.put('/:id/memberships/:schoolId', canWrite, async (request) => {
    const { role } = updateMembershipSchema.parse(request.body);
    const memberships = await membershipService.updateRole(
      adminContext(request),
      request.params.id,
      request.params.schoolId,
      role
    );
    return { memberships };
  });

  // Revoke access to a école.
  fastify.delete('/:id/memberships/:schoolId', canWrite, async (request) => {
    const memberships = await membershipService.remove(
      adminContext(request),
      request.params.id,
      request.params.schoolId
    );
    return { memberships };
  });
}
