import {
  DEFAULT_CHUNK_SIZE,
  DEFAULT_HOLD_DELAY_MS,
  DEFAULT_TICK_RATE,
  MAX_VISIBLE_PLAYERS,
} from '@game/shared';
import { z } from 'zod';
import type { ChatOptions } from './chat.js';

const list = z.string().transform((s) =>
  s
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
);

const schema = z.object({
  PORT: z.coerce.number().int().min(0).max(65535).default(3000),
  /** Ticks per second (GDD 13: about 4 to 5). */
  TICK_RATE: z.coerce.number().min(1).max(20).default(DEFAULT_TICK_RATE),
  /** Browser origins allowed to open a WebSocket. Requests without an Origin are refused. */
  ALLOWED_ORIGINS: list.default(['http://localhost:5173', 'http://127.0.0.1:5173']),
  /** Largest accepted WebSocket message. A bigger one closes the connection. */
  MAX_MESSAGE_BYTES: z.coerce.number().int().min(16).max(65536).default(1024),
  /** Intents per second each connection may send, with a burst allowance. */
  RATE_LIMIT_PER_SEC: z.coerce.number().min(1).max(1000).default(20),
  RATE_LIMIT_BURST: z.coerce.number().min(1).max(1000).default(40),
  /** Ping interval. A connection that sends nothing, not even a pong, for this long is closed. */
  HEARTBEAT_MS: z.coerce.number().int().min(50).default(15000),
  /** Slow clients: close a connection that has more than this many bytes waiting to be sent. */
  MAX_BUFFERED_BYTES: z.coerce.number().int().min(1024).default(65536),
  /** A key held this long counts as a hold, not a tap. Sent to clients. Keep it above one tick. */
  HOLD_DELAY_MS: z.coerce.number().int().min(0).max(5000).default(DEFAULT_HOLD_DELAY_MS),
  /** Tiles per chunk side for interest management (GDD 13: about 16). */
  CHUNK_SIZE: z.coerce.number().int().min(4).max(64).default(DEFAULT_CHUNK_SIZE),
  /** Most other players one client is told about. The nearest win. */
  MAX_VISIBLE_PLAYERS: z.coerce.number().int().min(1).max(MAX_VISIBLE_PLAYERS).default(100),
  /** Local chat reaches players within this many tiles. */
  CHAT_LOCAL_RADIUS: z.coerce.number().int().min(1).max(256).default(12),
  /** Chat messages per second each player may send, with a burst allowance. */
  CHAT_RATE_PER_SEC: z.coerce.number().min(0.1).max(20).default(1),
  CHAT_BURST: z.coerce.number().int().min(1).max(50).default(5),
  /** Tiled map to load. Defaults to the sample map in assets/. */
  MAP_PATH: z.string().optional(),
});

export interface ServerConfig {
  port: number;
  tickRate: number;
  allowedOrigins: string[];
  maxMessageBytes: number;
  rateLimitPerSec: number;
  rateLimitBurst: number;
  heartbeatMs: number;
  maxBufferedBytes: number;
  holdDelayMs: number;
  chunkSize: number;
  maxVisiblePlayers: number;
  chat: ChatOptions;
  mapPath: string | undefined;
}

/** Read and validate settings from environment variables. Throws a readable error when invalid. */
export function loadConfig(env: Record<string, string | undefined> = process.env): ServerConfig {
  const r = schema.safeParse(env);
  if (!r.success) {
    const issues = r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid server configuration: ${issues}`);
  }
  const c = r.data;
  return {
    port: c.PORT,
    tickRate: c.TICK_RATE,
    allowedOrigins: c.ALLOWED_ORIGINS,
    maxMessageBytes: c.MAX_MESSAGE_BYTES,
    rateLimitPerSec: c.RATE_LIMIT_PER_SEC,
    rateLimitBurst: c.RATE_LIMIT_BURST,
    heartbeatMs: c.HEARTBEAT_MS,
    maxBufferedBytes: c.MAX_BUFFERED_BYTES,
    holdDelayMs: c.HOLD_DELAY_MS,
    chunkSize: c.CHUNK_SIZE,
    maxVisiblePlayers: c.MAX_VISIBLE_PLAYERS,
    chat: {
      localRadius: c.CHAT_LOCAL_RADIUS,
      ratePerSec: c.CHAT_RATE_PER_SEC,
      burst: c.CHAT_BURST,
    },
    mapPath: c.MAP_PATH,
  };
}
