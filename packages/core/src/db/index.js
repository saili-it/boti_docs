import { PrismaClient, Prisma } from '@prisma/client';

/**
 * Money columns are DECIMAL(10,2) in Postgres (exact storage/aggregation), but
 * the whole codebase works with plain JS numbers. This deep-converts every
 * Prisma.Decimal in query results back to a number, so services and API
 * responses keep their historical shape (numbers, not strings).
 */
function decimalsToNumbers(value) {
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Prisma.Decimal) return value.toNumber();
  if (value instanceof Date) return value;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) value[i] = decimalsToNumbers(value[i]);
    return value;
  }
  for (const k of Object.keys(value)) value[k] = decimalsToNumbers(value[k]);
  return value;
}

function buildClient() {
  const base = new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });
  return base.$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          return decimalsToNumbers(await query(args));
        },
      },
    },
  });
}

/**
 * Single shared PrismaClient for the whole platform.
 * In dev, reuse the instance across hot-reloads to avoid exhausting connections.
 */
const globalForPrisma = globalThis;

export const prisma = globalForPrisma.__botiPrisma ?? buildClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__botiPrisma = prisma;
}

export { PrismaClient };
