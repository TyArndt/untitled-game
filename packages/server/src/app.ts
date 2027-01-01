import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { parseClientMessage } from '@game/shared';
import { WebSocketServer, type RawData, type WebSocket } from 'ws';
import { guestAuth, type Authenticate, type Identity } from './auth.js';
import type { ServerConfig } from './config.js';
import { handleHealth } from './health.js';
import { RateLimiter } from './rate-limit.js';
import { World } from './world.js';

export const WS_PATH = '/ws';
/** Dropped messages in a row-ish before the connection is closed as abusive. */
const MAX_STRIKES = 200;

export interface TickStats {
  ticks: number;
  avgMs: number;
  maxMs: number;
}

export interface App {
  server: Server;
  world: World;
  /** Time world.tick() took since the last call, then starts counting again. */
  takeTickStats(): TickStats;
  /** Listen and start the tick. Resolves with the bound port. */
  start(): Promise<number>;
  stop(): Promise<void>;
}

export function createApp(
  config: ServerConfig,
  world: World,
  authenticate: Authenticate = guestAuth,
): App {
  const server = createServer((req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(handleHealth()));
      return;
    }
    res.writeHead(404).end();
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: config.maxMessageBytes });
  const alive = new WeakMap<WebSocket, boolean>();

  function refuse(socket: Duplex, status: string): void {
    socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
  }

  server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    socket.on('error', () => socket.destroy());
    if (new URL(req.url ?? '/', 'http://localhost').pathname !== WS_PATH) {
      refuse(socket, '404 Not Found');
      return;
    }
    // Browsers always send Origin. A missing or unlisted one is refused (no curl-style clients).
    const origin = req.headers.origin;
    if (!origin || !config.allowedOrigins.includes(origin)) {
      refuse(socket, '403 Forbidden');
      return;
    }
    Promise.resolve(authenticate(req)).then(
      (identity) => {
        if (!identity) return refuse(socket, '401 Unauthorized');
        wss.handleUpgrade(req, socket, head, (ws) => onConnection(ws, identity));
      },
      () => refuse(socket, '500 Internal Server Error'),
    );
  });

  function onConnection(ws: WebSocket, { playerId: id, profile }: Identity): void {
    alive.set(ws, true);
    const limiter = new RateLimiter(config.rateLimitPerSec, config.rateLimitBurst);
    let strikes = 0;
    const drop = (): void => {
      if (++strikes >= MAX_STRIKES) ws.close(1008, 'too many bad or excess messages');
    };

    const player = world.add(id, profile, (msg) => {
      if (ws.readyState !== ws.OPEN) return;
      if (ws.bufferedAmount > config.maxBufferedBytes) {
        ws.close(1013, 'too slow'); // do not queue for a client that cannot keep up
        return;
      }
      ws.send(JSON.stringify(msg));
    });

    ws.on('pong', () => alive.set(ws, true));
    ws.on('message', (data: RawData, isBinary: boolean) => {
      alive.set(ws, true);
      if (isBinary || !limiter.take()) return drop();
      const msg = parseClientMessage(data.toString());
      if (!msg) return drop();
      world.handle(player, msg);
    });
    ws.on('close', () => world.remove(id));
    ws.on('error', () => ws.terminate());
  }

  // Heartbeat: ping everyone each interval, and close whoever sent nothing since the last one.
  let heartbeat: NodeJS.Timeout | undefined;
  function beat(): void {
    for (const ws of wss.clients) {
      if (!alive.get(ws)) {
        ws.terminate();
        continue;
      }
      alive.set(ws, false);
      ws.ping();
    }
  }

  // Fixed tick: each one is scheduled from the start time, so slow ticks do not add up as drift.
  let ticking = false;
  let stats = { ticks: 0, totalMs: 0, maxMs: 0 };
  function runTicks(): void {
    const ms = 1000 / config.tickRate;
    const begin = performance.now();
    let n = 0;
    const next = (): void => {
      if (!ticking) return;
      n++;
      setTimeout(
        () => {
          if (!ticking) return;
          const t0 = performance.now();
          try {
            world.tick();
          } catch (err) {
            console.error('tick failed', err);
          }
          const took = performance.now() - t0;
          stats.ticks++;
          stats.totalMs += took;
          stats.maxMs = Math.max(stats.maxMs, took);
          next();
        },
        Math.max(0, begin + n * ms - performance.now()),
      );
    };
    next();
  }

  return {
    server,
    world,
    takeTickStats() {
      const { ticks, totalMs, maxMs } = stats;
      stats = { ticks: 0, totalMs: 0, maxMs: 0 };
      return { ticks, avgMs: ticks ? totalMs / ticks : 0, maxMs };
    },
    start() {
      return new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(config.port, '0.0.0.0', () => {
          ticking = true;
          runTicks();
          heartbeat = setInterval(beat, config.heartbeatMs);
          const addr = server.address();
          resolve(typeof addr === 'object' && addr ? addr.port : config.port);
        });
      });
    },
    stop() {
      ticking = false;
      clearInterval(heartbeat);
      for (const ws of wss.clients) ws.terminate();
      return new Promise((resolve) => server.close(() => resolve()));
    },
  };
}
