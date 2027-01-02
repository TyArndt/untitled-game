import { loadConfig } from './config.js';
import { createApp } from './app.js';
import { loadCollisionGrid } from './map.js';
import { World } from './world.js';

const config = loadConfig();
const world = new World(
  await loadCollisionGrid(config.mapPath),
  config.tickRate,
  config.holdDelayMs,
  { chunkSize: config.chunkSize, maxVisible: config.maxVisiblePlayers },
  config.chat,
);
const app = createApp(config, world);
const port = await app.start();
console.log(
  `server listening on ${port}, tick ${config.tickRate}/s, origins ${config.allowedOrigins.join(', ')}`,
);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void app.stop().then(() => process.exit(0)));
}
