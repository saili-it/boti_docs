import { registerSchema, loginSchema } from './auth.schema.js';
import { authService } from './auth.service.js';

/**
 * Auth routes plugin. Mounts under whatever prefix the app gives it
 * (e.g. app.register(authRoutes, { prefix: '/api/auth' })).
 *
 * Plain (encapsulated) plugin so the registration prefix applies. Depends on
 * the core auth plugin being registered first (app-wide via fastify-plugin),
 * for fastify.signToken / fastify.authenticate.
 */
export default async function authRoutes(fastify) {
  // POST /register — create a user account.
  fastify.post('/register', async (request, reply) => {
    const body = registerSchema.parse(request.body);
    const user = await authService.register(body);
    return reply.code(201).send({ user });
  });

  // POST /login — exchange credentials for a JWT.
  fastify.post('/login', async (request, reply) => {
    const { email, password } = loginSchema.parse(request.body);
    const user = await authService.validateCredentials(email, password);

    const token = fastify.signToken({
      sub: user.id,
      schoolId: user.schoolId,
      role: user.role,
    });

    return reply.send({ token, user });
  });

  // GET /me — return the authenticated user's profile.
  fastify.get(
    '/me',
    { preHandler: [fastify.authenticate] },
    async (request) => {
      const user = await authService.getById(request.user.sub);
      return { user, permissions: request.permissions };
    }
  );
}
