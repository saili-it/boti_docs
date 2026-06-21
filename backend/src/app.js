import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { ZodError } from 'zod';
import { config, authPlugin, AppError } from '@boti/core';
import { authRoutes } from '@boti/auth';

/**
 * Build and wire the Fastify app WITHOUT starting it.
 * Kept separate from index.js so it can be imported in tests (app.inject).
 */
export async function buildApp(opts = {}) {
  const app = Fastify({
    logger: { level: config.LOG_LEVEL },
    ...opts,
  });

  // Security & infra plugins
  await app.register(helmet);
  await app.register(cors, {
    origin: config.CORS_ORIGIN,
    credentials: true,
  });
  await app.register(rateLimit, { max: 100, timeWindow: '1 minute' });

  // Core auth (JWT + authenticate/authorize decorators), available app-wide
  await app.register(authPlugin);

  // Centralised error handling: turn typed/validation errors into clean JSON
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ZodError) {
      return reply.code(400).send({
        error: 'BAD_REQUEST',
        message: 'Validation failed',
        details: error.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
      });
    }
    if (error instanceof AppError) {
      return reply.code(error.statusCode).send({
        error: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      });
    }
    // Fastify's own validation / rate-limit errors carry a statusCode
    if (error.statusCode && error.statusCode < 500) {
      return reply.code(error.statusCode).send({
        error: error.code ?? 'ERROR',
        message: error.message,
      });
    }
    request.log.error(error);
    return reply.code(500).send({
      error: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
    });
  });

  // Health & version
  app.get('/health', async () => ({
    status: 'ok',
    timestamp: new Date().toISOString(),
  }));
  app.get('/api/v1', async () => ({
    version: '1.0.0',
    name: 'Boti School Management API',
  }));

  // Metier modules
  await app.register(authRoutes, { prefix: '/api/auth' });

  return app;
}
