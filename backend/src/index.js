import { config as loadEnv } from 'dotenv';

// Load .env BEFORE anything reads process.env (core config validates on access).
loadEnv();

const start = async () => {
  // Import after dotenv so config/Prisma see the loaded env.
  const { buildApp } = await import('./app.js');
  const { config } = await import('@boti/core');

  let app;
  try {
    app = await buildApp();
    await app.listen({ port: config.PORT, host: config.HOST });
  } catch (err) {
    if (app) app.log.error(err);
    else console.error('Failed to start:', err.message);
    process.exit(1);
  }
};

start();
