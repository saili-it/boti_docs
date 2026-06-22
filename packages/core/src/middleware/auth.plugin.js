import fp from 'fastify-plugin';
import fastifyJwt from '@fastify/jwt';
import { config } from '../config/index.js';
import { roleHasPermission, permissionsForRole } from './rbac.js';
import { UnauthorizedError, ForbiddenError } from '../errors/index.js';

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

  // Issue a signed JWT. Keep the payload small: identity + role only.
  fastify.decorate('signToken', function signToken(payload) {
    return this.jwt.sign(payload);
  });

  // Verify the bearer token and attach the decoded identity to request.user.
  fastify.decorate('authenticate', async function authenticate(request) {
    try {
      await request.jwtVerify();
    } catch {
      throw new UnauthorizedError('Invalid or missing authentication token');
    }
  });

  // Guard factory: ensures the caller holds EVERY required permission.
  // Usage: { preHandler: [fastify.authenticate, fastify.authorize('student:read')] }
  fastify.decorate('authorize', function authorize(...required) {
    return async function authorizeHandler(request) {
      const role = request.user?.role;
      if (!role) throw new UnauthorizedError('Not authenticated');

      const missing = required.filter((p) => !roleHasPermission(role, p));
      if (missing.length > 0) {
        throw new ForbiddenError(
          `Missing required permission(s): ${missing.join(', ')}`
        );
      }
    };
  });

  // Convenience: expose the resolved permissions of the current user.
  fastify.decorateRequest('permissions', null);
  fastify.addHook('onRequest', async (request) => {
    Object.defineProperty(request, 'permissions', {
      get() {
        return request.user ? permissionsForRole(request.user.role) : [];
      },
      configurable: true,
    });
  });
}

export default fp(authPlugin, {
  name: '@boti/core-auth',
  fastify: '4.x',
});
