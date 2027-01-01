import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Read @game/shared from src/ so tests need no shared build. See shared's package.json "exports".
  resolve: { conditions: ['source'] },
});
