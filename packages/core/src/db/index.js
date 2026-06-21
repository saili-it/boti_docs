import { PrismaClient } from '@prisma/client';

/**
 * Single shared PrismaClient for the whole platform.
 * In dev, reuse the instance across hot-reloads to avoid exhausting connections.
 */
const globalForPrisma = globalThis;

export const prisma =
  globalForPrisma.__botiPrisma ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === 'development'
        ? ['warn', 'error']
        : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__botiPrisma = prisma;
}

export { PrismaClient };
