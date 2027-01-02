import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { parseClientMessage } from '@game/shared';
import { WebSocketServer, type RawData, type WebSocket } from 'ws';
import type { ApiHandler } from './api.js';
import type { Authenticate, Identity } from './auth.js';
import type { ServerConfig } from './config.js';
import { handleHealth } from './health.js';
import { RateLimiter } from './rate-limit.js';
import type { SavedPosition } from './store.js';
import { World, type Player } from './world.js';

export const WS_PATH = '/ws';
/** WebSocket close codes for auth failures. 4xxx is free for applications. */
export const CLOSE_UNAUTHORIZED = 4401;
export const CLOSE_REPLACED = 4409;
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

export interface AppDeps {
  /** Checks the token in the first WebSocket message. */
  authenticate: Authenticate;
  /** Serves /api/*. Left out by tests that only need the socket. */
  api?: ApiHandler;
  /** Writes positions to the database. Left out when nothing should be saved. */
  save?: (rows: SavedPosition[]) => Promise<void>;
}

export function createApp(config: ServerConfig, world: World, deps: AppDeps): App {
  const { authenticate, api, save } = deps;
  const server = createServer((req, res) => {
    if (api) {
      // handleApi answers every /api/ request and never throws.
      void api(req, res).then((handled) => {
        if (!handled) plain(req, res);
      });
      return;
    }
    plain(req, res);
  });

  function plain(req: IncomingMessage, res: import('node:http').ServerResponse): void {
    if (req.url === '/health') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(handleHealth()));
      return;
    }
    res.writeHead(404).end();
  }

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
    // Nobody is a player yet: the token comes in the first message (see onConnection).
    wss.handleUpgrade(req, socket, head, (ws) => onConnection(ws));
  });

  /** Connection of each player in the world, so a second login can replace the first. */
  const sockets = new Map<string, WebSocket>();
  let shuttingDown = false;
  /** Saves started when a player left, so stop() can wait for them. */
  const pending = new Set<Promise<void>>();
  /** What was last written for each player, so an idle player costs no write. */
  const saved = new Map<string, string>();
  const posKey = (r: SavedPosition): string => `${r.x},${r.y},${r.facing}`;

  /** Write the positions that changed since the last save. A failure is retried next time. */
  async function flush(only?: string): Promise<void> {
    if (!save) return;
    const rows = world
      .positions()
      .filter((r) => (only === undefined || r.id === only) && saved.get(r.id) !== posKey(r));
    if (rows.length === 0) return;
    try {
      await save(rows);
      for (const r of rows) saved.set(r.id, posKey(r));
    } catch (err) {
      console.error('saving positions failed', err);
    }
  }

  function onConnection(ws: WebSocket): void {
    alive.set(ws, true);
    const limiter = new RateLimiter(config.rateLimitPerSec, config.rateLimitBurst);
    let strikes = 0;
    const drop = (): void => {
      if (++strikes >= MAX_STRIKES) ws.close(1008, 'too many bad or excess messages');
    };

    let player = null as Player | null;
    let authing = false;
    // A connection that never sends a valid token does not get to sit here.
    const authTimer = setTimeout(() => {
      if (!player) ws.close(CLOSE_UNAUTHORIZED, 'auth timeout');
    }, config.authTimeoutMs);

    async function login(token: string): Promise<void> {
      let identity: Identity | null = null;
      // A save from this character's last disconnect must land before its position is read.
      await Promise.allSettled([...pending]);
      try {
        identity = await authenticate(token);
      } catch (err) {
        console.error('authenticate failed', err);
      }
      if (!identity) return void ws.close(CLOSE_UNAUTHORIZED, 'unauthorized');
      if (ws.readyState !== ws.OPEN) return;
      const { playerId: id, profile, start } = identity;
      const old = sockets.get(id);
      if (old) {
        // One connection per character: the newest wins. Save first, then free the slot.
        await flush(id);
        sockets.delete(id);
        world.remove(id);
        old.close(CLOSE_REPLACED, 'logged in elsewhere');
      }
      if (ws.readyState !== ws.OPEN) return;
      sockets.set(id, ws);
      player = world.add(
        id,
        profile,
        (msg) => {
          if (ws.readyState !== ws.OPEN) return;
          if (ws.bufferedAmount > config.maxBufferedBytes) {
            ws.close(1013, 'too slow'); // do not queue for a client that cannot keep up
            return;
          }
          ws.send(JSON.stringify(msg));
        },
        start,
      );
      clearTimeout(authTimer);
    }

    ws.on('pong', () => alive.set(ws, true));
    ws.on('message', (data: RawData, isBinary: boolean) => {
      alive.set(ws, true);
      if (isBinary || !limiter.take()) return drop();
      const msg = parseClientMessage(data.toString());
      if (!msg) return drop();
      if (!player) {
        // Before login only `auth` is accepted, once. Messages sent while it is checked are dropped.
        if (authing) return drop();
        if (msg.type !== 'auth') return void ws.close(CLOSE_UNAUTHORIZED, 'auth first');
        authing = true;
        void login(msg.token);
        return;
      }
      if (msg.type === 'auth') return drop();
      world.handle(player, msg);
    });
    ws.on('close', () => {
      clearTimeout(authTimer);
      if (!player) return;
      const id = player.id;
      if (sockets.get(id) !== ws) return; // replaced by a newer login: it owns the player now
      // Save the last position before the player leaves the world.
      const last = world.positions().find((r) => r.id === id);
      sockets.delete(id);
      world.remove(id);
      saved.delete(id);
      if (last && save && !shuttingDown) {
        const p: Promise<void> = save([last])
          .catch((err: unknown) => console.error('save on leave failed', err))
          .finally(() => pending.delete(p));
        pending.add(p);
      }
    });
    ws.on('error', () => ws.terminate());
  }

  // Batch save of changed positions (GDD 13).
  let saver: NodeJS.Timeout | undefined;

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
          if (save) saver = setInterval(() => void flush(), config.saveIntervalMs);
          const addr = server.address();
          resolve(typeof addr === 'object' && addr ? addr.port : config.port);
        });
      });
    },
    async stop() {
      ticking = false;
      clearInterval(heartbeat);
      clearInterval(saver);
      // Save everyone once, then close. Connections closing after this need no save of their own.
      await flush();
      shuttingDown = true;
      await Promise.allSettled([...pending]);
      for (const ws of wss.clients) ws.terminate();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}
