import { timingSafeEqual } from 'node:crypto';
import { ROLES, config, UnauthorizedError } from '@boti/core';
import {
  registerSchema,
  loginSchema,
  selectSchoolSchema,
  changePasswordSchema,
} from '../schemas/auth.schema.js';
import { authService } from '../services/auth.service.js';

/**
 * Guard for internal provisioning endpoints: constant-time comparison of the
 * `x-internal-token` header against INTERNAL_API_TOKEN. Disabled (always 401)
 * when the env var is not configured.
 */
function requireInternalToken(request) {
  const expected = config.INTERNAL_API_TOKEN;
  const provided = request.headers['x-internal-token'];
  if (!expected || typeof provided !== 'string') {
    throw new UnauthorizedError('Jeton interne requis');
  }
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new UnauthorizedError('Jeton interne invalide');
  }
}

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
  // POST /register — INTERNAL PROVISIONING ONLY (e.g. create an admin account
  // from a deployment script). Guarded by INTERNAL_API_TOKEN passed as the
  // `x-internal-token` header; the endpoint is disabled when the env var is
  // unset. Regular account creation goes through POST /api/users (RBAC).
  fastify.post('/register', async (request, reply) => {
    requireInternalToken(request);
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
      return reply.send({
        token,
        membership: { ...m, roleLabel: await authService.roleLabel(m.role) },
      });
    }
  );

  // POST /change-password — self-service: prove the current password, set a
  // new one. Works with the identity token (no école selection needed).
  fastify.post(
    '/change-password',
    { preHandler: [fastify.authenticate] },
    async (request, reply) => {
      const body = changePasswordSchema.parse(request.body);
      await authService.changePassword(
        request.user.sub,
        body.currentPassword,
        body.newPassword
      );
      return reply.code(204).send();
    }
  );

  // GET /me — profile + active école context (if any) + permissions.
  fastify.get('/me', { preHandler: [fastify.authenticate] }, async (request) => {
    const user = await authService.getById(request.user.sub);
    const memberships = await authService.listMemberships(user.id);
    // `role` est celui de l'ÉCOLE ACTIVE — c'est lui qui décide des droits.
    // `user.role` est le rôle d'origine du compte, à peu près toujours
    // « parent » par défaut, et n'a d'effet que pour l'admin. Les confondre à
    // l'écran affiche « Parent » sous le nom d'un professeur.
    const role = request.user.role ?? null;
    return {
      user,
      memberships,
      activeSchoolId: request.user.schoolId ?? null,
      role,
      roleLabel: await authService.roleLabel(role),
      permissions: request.permissions,
    };
  });
}
