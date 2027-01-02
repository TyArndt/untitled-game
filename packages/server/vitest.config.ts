import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Read @game/shared from src/ so tests need no shared build. See shared's package.json "exports".
  // Node tests resolve through Vite's SSR settings, so the condition is needed there too.
  resolve: { conditions: ['source'] },
  ssr: { resolve: { conditions: ['source'], externalConditions: ['source'] } },
});
