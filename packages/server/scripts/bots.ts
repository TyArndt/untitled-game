/**
 * Load test: N headless WebSocket clients that wander, against a server started in this process.
 *   pnpm --filter @game/server bots -- [bots=50] [seconds=60]
 * Prints server tick time (time spent in world.tick()) and bytes each bot received per second.
 * shortcut: bots and server share one Node process, so the machine is busier than with a remote
 * load. Tick time is measured around world.tick() only, so bot work does not inflate it.
 */
import { DIRECTIONS, parseServerMessage, type Direction } from '@game/shared';
import { randomUUID } from 'node:crypto';
import WebSocket from 'ws';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { loadCollisionGrid } from '../src/map.js';
import { World } from '../src/world.js';

const botCount = Number(process.argv[2] ?? 50);
const seconds = Number(process.argv[3] ?? 60);
const origin = 'http://localhost:5173';

const config = loadConfig({ PORT: '0', ALLOWED_ORIGINS: origin, RATE_LIMIT_PER_SEC: '100' });
const world = new World(await loadCollisionGrid(), config.tickRate, config.holdDelayMs, {
  chunkSize: config.chunkSize,
  maxVisible: config.maxVisiblePlayers,
});
// No database: every bot token is accepted and becomes a fresh player.
let n = 0;
const app = createApp(config, world, {
  authenticate: async () => ({
    playerId: randomUUID(),
    profile: { name: `Bot-${++n}`, hair: 0xd9a441, clothing: 0x4f9fe8 },
  }),
});
const port = await app.start();

let bytes = 0;
let messages = 0;
let maxSeen = 0;
const timers: NodeJS.Timeout[] = [];
const sockets: WebSocket[] = [];
const pick = (): Direction => DIRECTIONS[Math.floor(Math.random() * DIRECTIONS.length)] ?? 'down';

for (let i = 0; i < botCount; i++) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { origin });
  sockets.push(ws);
  const seen = new Set<number>();
  ws.on('message', (data) => {
    const text = data.toString();
    bytes += Buffer.byteLength(text);
    messages++;
    const msg = parseServerMessage(text);
    if (msg?.type !== 'delta') return;
    msg.spawn.forEach((s) => seen.add(s.id));
    msg.despawn.forEach((id) => seen.delete(id));
    maxSeen = Math.max(maxSeen, seen.size);
  });
  ws.on('open', () => {
    ws.send(JSON.stringify({ type: 'auth', token: '0'.repeat(64) }));
    // Wander: hold a random direction for 1 to 4 seconds, or stand still now and then.
    const wander = (): void => {
      if (ws.readyState !== ws.OPEN) return;
      ws.send(JSON.stringify({ type: 'hold', dir: Math.random() < 0.2 ? null : pick() }));
      timers.push(setTimeout(wander, 1000 + Math.random() * 3000));
    };
    wander();
  });
}

const start = performance.now();
await new Promise((r) => setTimeout(r, seconds * 1000));
const elapsed = (performance.now() - start) / 1000;
const tick = app.takeTickStats();
timers.forEach(clearTimeout);
const connected = sockets.filter((s) => s.readyState === WebSocket.OPEN).length;
sockets.forEach((s) => s.close());
await app.stop();

console.log(
  JSON.stringify(
    {
      bots: botCount,
      connectedAtEnd: connected,
      seconds: Math.round(elapsed),
      tickRate: config.tickRate,
      ticks: tick.ticks,
      tickAvgMs: Number(tick.avgMs.toFixed(3)),
      tickMaxMs: Number(tick.maxMs.toFixed(3)),
      bytesPerClientPerSec: Math.round(bytes / botCount / elapsed),
      messagesPerClientPerSec: Number((messages / botCount / elapsed).toFixed(1)),
      mostPlayersOneBotSaw: maxSeen,
    },
    null,
    2,
  ),
);
process.exit(0);
