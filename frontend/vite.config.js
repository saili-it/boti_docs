import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // The remise/money rules, imported straight from the backend package
      // instead of being re-implemented here. That module is pure (no imports,
      // no Prisma), so it is safe to ship to the browser — and it removes the
      // hand-kept mirror that could silently drift from what the server bills.
      '@money': fileURLToPath(
        new URL('../packages/core/src/money/index.js', import.meta.url)
      ),
    },
  },
  server: {
    port: 3001,
    open: true,
    proxy: {
      '/api': {
        target: 'http://localhost:3003',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        /**
         * Split app code from dependencies — and nothing finer.
         *
         * Naming individual vendors (react / recharts / react-query in their own
         * chunks) looks tidier but breaks at runtime: recharts reaches into
         * react-dom's internals, and once the two live in separate chunks the
         * evaluation order is no longer guaranteed, so recharts ran against an
         * undefined React and the whole page died with
         * "__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED".
         *
         * Keeping every node_modules import in ONE chunk removes that class of
         * bug entirely — there are no cross-chunk vendor dependencies left to
         * order — while still giving the caching win, since vendor code changes
         * only when dependencies do.
         */
        manualChunks(id) {
          if (id.includes('node_modules')) return 'vendor';
        },
      },
    },
  },
});
