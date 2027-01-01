import { defineConfig } from 'vite';

export default defineConfig({
  // Polling is needed for file watching on bind mounts from Windows.
  server: { watch: { usePolling: true } },
});
