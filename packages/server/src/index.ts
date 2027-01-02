import { loadConfig } from './config.js';
import { createApp } from './app.js';
import { createApi } from './api.js';
import { storeAuth } from './auth.js';
import { createPool, migrate } from './db.js';
import { loadCollisionGrid } from './map.js';
import { Store } from './store.js';
import { World } from './world.js';

const config = loadConfig();
if (!config.databaseUrl) throw new Error('DATABASE_URL is not set');
const db = createPool(config.databaseUrl);
const applied = await migrate(db);
if (applied.length) console.log(`migrations applied: ${applied.join(', ')}`);

const grid = await loadCollisionGrid(config.mapPath);
const world = new World(
  grid,
  config.tickRate,
  config.holdDelayMs,
  { chunkSize: config.chunkSize, maxVisible: config.maxVisiblePlayers },
  config.chat,
);
const store = new Store(db, config.sessionTtlMs);
const app = createApp(config, world, {
  authenticate: storeAuth(store),
  api: createApi(config, store, grid),
  save: (rows) => store.savePositions(rows),
});
const port = await app.start();
console.log(
  `server listening on ${port}, tick ${config.tickRate}/s, origins ${config.allowedOrigins.join(', ')}`,
);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(
    signal,
    () =>
      void app
        .stop()
        .then(() => db.end())
        .then(() => process.exit(0)),
  );
}
