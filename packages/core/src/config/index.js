import { z } from 'zod';

/**
 * Centralised, validated configuration.
 * Reads from process.env (the app is responsible for loading dotenv before importing this).
 */
const schema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3003),
  HOST: z.string().default('0.0.0.0'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(1, 'JWT_SECRET is required'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  // Secret for internal provisioning endpoints (POST /auth/register). When
  // unset, those endpoints are disabled entirely.
  INTERNAL_API_TOKEN: z.string().min(16).optional(),
  CORS_ORIGIN: z.string().default('http://localhost:3001'),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  // Password hashing cost factor (tunable per environment).
  BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(31).default(10),
  // Rate limiting (per IP).
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
  RATE_LIMIT_WINDOW: z.string().default('1 minute'),
  // MinIO / S3-compatible object storage (student photos, inscription documents).
  MINIO_ENDPOINT: z.string().default('localhost'),
  MINIO_PORT: z.coerce.number().int().positive().default(9000),
  MINIO_USE_SSL: z
    .union([z.boolean(), z.string()])
    .transform((v) => v === true || v === 'true')
    .default(false),
  MINIO_ACCESS_KEY: z.string().default('minioadmin'),
  MINIO_SECRET_KEY: z.string().default('minioadmin'),
  MINIO_BUCKET: z.string().default('boti'),
});

let cached = null;

/** Parse and cache config. Throws a readable error if required env vars are missing. */
export function loadConfig(env = process.env) {
  if (cached) return cached;
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  cached = parsed.data;
  return cached;
}

export const config = new Proxy(
  {},
  {
    get(_t, prop) {
      return loadConfig()[prop];
    },
  }
);
