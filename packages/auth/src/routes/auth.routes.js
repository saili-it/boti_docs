import { ROLES } from '@boti/core';
import { registerSchema, loginSchema, selectSchoolSchema } from '../schemas/auth.schema.js';
import { authService } from '../services/auth.service.js';

/**
 * Auth routes. Two-step login for multi-établissement access:
 *
 *   POST /login         -> { token (identity only, no école), user, memberships }
 *   POST /select-school -> { token (now carries schoolId + role for that école) }
 *   GET  /me            -> { user, activeSchoolId, role, permissions, memberships }
 *
 * The "identity" token authenticates but grants no école permissions until a
 * school is selected. Switching écoles = calling /select-school again.
 */
export default async function authRoutes(fastify) {
  // POST /register — create a user account (+ home-école membership).
  fastify.post('/register', async (request, reply) => {
    const body = registerSchema.parse(request.body);
    const user = await authService.register(body);
    return reply.code(201).send({ user });
  });

  // POST /login — verify credentials; returns an identity token + the écoles
  // the user can enter. No école is active yet.
  fastify.post('/login', async (request, reply) => {
    const { email, password } = loginSchema.parse(request.body);
    const user = await authService.validateCredentials(email, password);
    const memberships = await authService.listMemberships(user.id);

    // An ADMIN (User.role 'admin') manages the whole group (all établissements)
    // and can act even with no école selected (e.g. create the first one). Carry
    // isAdmin in the token so authorization can honour it école-independently.
    const isAdmin = user.role === ROLES.ADMIN;
    const base = { sub: user.id, ...(isAdmin ? { isAdmin: true } : {}) };
    const token = fastify.signToken(base);

    // Convenience: if the user can only enter one école, pre-select it so the
    // client can skip the picker.
    let activeToken = null;
    if (memberships.length === 1) {
      const m = memberships[0];
      activeToken = fastify.signToken({ ...base, schoolId: m.schoolId, role: m.role });
    }

    return reply.send({ token, activeToken, user, memberships });
  });

  // POST /select-school — choose the active établissement. Requires a valid
  // identity token; returns a new token scoped to that école + role.
  fastify.post(
    '/select-school',
    { preHandler: [fastify.authenticate] },
    async (request, reply) => {
      const { schoolId } = selectSchoolSchema.parse(request.body);
      const m = await authService.resolveMembership(request.user.sub, schoolId);

      const token = fastify.signToken({
        sub: request.user.sub,
        ...(request.user.isAdmin ? { isAdmin: true } : {}),
        schoolId: m.schoolId,
        role: m.role,
      });
      return reply.send({ token, membership: m });
    }
  );

  // GET /me — profile + active école context (if any) + permissions.
  fastify.get('/me', { preHandler: [fastify.authenticate] }, async (request) => {
    const user = await authService.getById(request.user.sub);
    const memberships = await authService.listMemberships(user.id);
    return {
      user,
      memberships,
      activeSchoolId: request.user.schoolId ?? null,
      role: request.user.role ?? null,
      permissions: request.permissions,
    };
  });
}
