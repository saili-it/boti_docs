import fp from 'fastify-plugin';
import fastifyJwt from '@fastify/jwt';
import { config } from '../config/index.js';
import {
  roleHasPermission,
  permissionsForRole,
  loadPermissions,
} from '../services/rbac.service.js';
import { UnauthorizedError, ForbiddenError } from '../errors/index.js';
import { getUserState } from '../auth/user-state.js';

/**
 * Core auth plugin. Registers JWT support and decorates the instance with:
 *
 *   fastify.authenticate              -> preHandler: verifies token, sets request.user
 *   fastify.authorize(...permissions) -> preHandler factory: requires ALL given permissions
 *   fastify.signToken(payload)        -> helper to issue a token
 *
 * Registered via fastify-plugin so decorators are available app-wide (not encapsulated).
 */
async function authPlugin(fastify, opts) {
  fastify.register(fastifyJwt, {
    secret: opts.secret ?? config.JWT_SECRET,
    sign: { expiresIn: opts.expiresIn ?? config.JWT_EXPIRES_IN },
  });

  // Warm the role->permission cache from the database before serving requests.
  fastify.addHook('onReady', async () => {
    await loadPermissions();
  });

  // Issue a signed JWT. Keep the payload small: identity + role only.
  fastify.decorate('signToken', function signToken(payload) {
    return this.jwt.sign(payload);
  });

  // Verify the bearer token and attach the decoded identity to request.user.
  // Then re-validate the claims against current DB state (cached ~1 min): a
  // deactivated/deleted user, a demoted admin or a revoked membership must not
  // keep access for the remaining lifetime of a stateless JWT.
  fastify.decorate('authenticate', async function authenticate(request) {
    try {
      await request.jwtVerify();
    } catch {
      throw new UnauthorizedError('Jeton d’authentification invalide ou manquant');
    }

    const state = await getUserState(request.user.sub);
    if (!state || !state.isActive) {
      throw new UnauthorizedError('Compte désactivé');
    }
    // L'employé derrière ce compte, s'il y en a un. Il vient de l'état vérifié
    // et non du jeton : rattacher un compte à un employé doit prendre effet
    // sans reconnexion, et surtout le DÉTACHER doit refermer le périmètre tout
    // de suite plutôt qu'au bout de la durée de vie du jeton.
    request.employeeId = state.employeeId ?? null;
    // Le nom qui signera ce que cette requête écrit.
    request.userLabel = state.label ?? null;
    if (request.user.isAdmin && !state.isAdmin) {
      throw new UnauthorizedError('Privilèges administrateur révoqués');
    }
    const { schoolId, role, isAdmin } = request.user;
    if (schoolId && role && !isAdmin) {
      const stillMember = state.memberships.some(
        (m) => m.schoolId === schoolId && m.role === role
      );
      if (!stillMember) {
        throw new UnauthorizedError(
          'Accès à cet établissement révoqué. Reconnectez-vous.'
        );
      }
    }
  });

  // Guard factory: ensures the caller holds EVERY required permission.
  // Usage: { preHandler: [fastify.authenticate, fastify.authorize('student:read')] }
  fastify.decorate('authorize', function authorize(...required) {
    return async function authorizeHandler(request) {
      // No identity at all -> not authenticated.
      if (!request.user?.sub) throw new UnauthorizedError('Non authentifié');

      // ADMIN: manages the whole group (all établissements). Can act even with no
      // école selected (e.g. to create the first établissement). Carried in the
      // token as `isAdmin` (User.role === 'admin').
      if (request.user?.isAdmin) return;

      // Authenticated but no active école selected -> forbidden (pick one first),
      // NOT 401, so the client doesn't mistake it for an expired token.
      const role = request.user?.role;
      const schoolId = request.user?.schoolId;
      if (!role || !schoolId) {
        throw new ForbiddenError('Aucun établissement sélectionné. Sélectionnez-en un d’abord.');
      }

      // Permissions are resolved for the role WITHIN the active école.
      const missing = required.filter((p) => !roleHasPermission(schoolId, role, p));
      if (missing.length > 0) {
        throw new ForbiddenError(
          `Permission(s) requise(s) manquante(s) : ${missing.join(', ')}`
        );
      }
    };
  });

  // Convenience: expose the resolved permissions of the current user.
  fastify.decorateRequest('employeeId', null);
  fastify.decorateRequest('userLabel', null);
  fastify.decorateRequest('permissions', null);
  fastify.addHook('onRequest', async (request) => {
    Object.defineProperty(request, 'permissions', {
      get() {
        const { schoolId, role, isAdmin } = request.user || {};
        // Admin holds the wildcard regardless of selected école.
        if (isAdmin) return ['*'];
        return schoolId && role ? permissionsForRole(schoolId, role) : [];
      },
      configurable: true,
    });
  });
}

export default fp(authPlugin, {
  name: '@boti/core-auth',
  fastify: '4.x',
});
