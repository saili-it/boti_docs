import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import jwt from '@fastify/jwt';
import { config } from 'dotenv';

config();

const fastify = Fastify({
  logger: process.env.LOG_LEVEL || 'info',
});

// Register plugins
fastify.register(helmet);
fastify.register(cors, {
  origin: process.env.CORS_ORIGIN || 'http://localhost:3001',
  credentials: true,
});

fastify.register(jwt, {
  secret: process.env.JWT_SECRET || 'your_super_secret_jwt_key_change_in_production',
  sign: {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
});

// Health check route
fastify.get('/health', async (request, reply) => {
  return { status: 'ok', timestamp: new Date().toISOString() };
});

// API version route
fastify.get('/api/v1', async (request, reply) => {
  return { version: '1.0.0', name: 'Boti School Management API' };
});

// Start server
const start = async () => {
  try {
    const port = parseInt(process.env.PORT || '3000', 10);
    const host = process.env.HOST || '0.0.0.0';
    
    await fastify.listen({ port, host });
    console.log(`Server running at http://${host}:${port}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
