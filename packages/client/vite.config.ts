import { defaultClientConditions, defineConfig } from 'vite';

export default defineConfig({
  // Serve the repo's assets/ folder at the site root (/placeholder/tileset.png, ...).
  publicDir: '../../assets',
  resolve: {
    // Read @game/shared from src/ so dev and tests need no shared build step.
    // The "source" condition is set in shared's package.json "exports".
    conditions: ['source', ...defaultClientConditions],
  },
  // Vitest runs client tests in Node through Vite's SSR settings, so they need the condition too.
  ssr: { resolve: { conditions: ['source'], externalConditions: ['source'] } },
  // Polling is needed for file watching on bind mounts from Windows. WATCH_POLLING in .env.
  server: {
    watch: {
      usePolling: process.env.WATCH_POLLING !== 'false',
      interval: Number(process.env.WATCH_INTERVAL_MS) || 300,
    },
    // The browser talks to one origin. /ws and /api go to the game server (the server service in Docker).
    proxy: {
      '/ws': { target: process.env.SERVER_URL ?? 'http://server:3000', ws: true },
      '/api': { target: process.env.SERVER_URL ?? 'http://server:3000' },
    },
  },
});
