import { z } from 'zod';
import { MAX_CHAT_LENGTH, MAX_NAME_LENGTH, MAX_VISIBLE_PLAYERS } from './appearance.js';
import { DIRECTIONS } from './tile.js';

/** Largest tile coordinate the protocol accepts. The server still checks the real map bounds. */
export const MAX_TILE_COORD = 4095;
/** Longest path the server sends. Longer paths are cut off by the pathfinder's node budget first. */
export const MAX_PATH_LENGTH = 256;

const direction = z.enum(DIRECTIONS);
const tileCoord = z.number().int().min(0).max(MAX_TILE_COORD);
const point = z.strictObject({ x: tileCoord, y: tileCoord });
const displayName = z.string().min(1).max(MAX_NAME_LENGTH);
const hairColor = z.number().int().min(0).max(0xffffff);
const clothingColor = hairColor;
/** Opaque session token from /api/login or /api/register (32 random bytes, hex). */
export const sessionToken = z.string().regex(/^[0-9a-f]{64}$/);
/** Short id the server gives a player for one connection. Never reused, and not the account id. */
const entityId = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);

const chatText = z.string().min(1).max(MAX_CHAT_LENGTH);
/** `local`: players within the chat radius. `zone`: everyone in the zone. `whisper`: one player. */
export const CHAT_CHANNELS = ['local', 'zone', 'whisper'] as const;
export type ChatChannel = (typeof CHAT_CHANNELS)[number];
/** Why the server refused a chat message. Nothing was delivered. */
export const CHAT_ERRORS = ['rate_limited', 'empty', 'no_such_player', 'ambiguous_name'] as const;
export type ChatError = (typeof CHAT_ERRORS)[number];

/** A player another client has just come into view of: everything needed to draw it. */
export const playerSpawnSchema = z.strictObject({
  id: entityId,
  name: displayName,
  hair: hairColor,
  clothing: clothingColor,
  x: tileCoord,
  y: tileCoord,
  facing: direction,
});
export type PlayerSpawn = z.infer<typeof playerSpawnSchema>;

/** A visible player changed tile or facing. */
export const playerMoveSchema = z.strictObject({
  id: entityId,
  x: tileCoord,
  y: tileCoord,
  facing: direction,
});
export type PlayerMove = z.infer<typeof playerMoveSchema>;

/**
 * Client to server. Intents only: the client never sends a position.
 * `step`: a key or pad press. Always gives exactly one step, however short or long the press.
 * `hold`: the key is still down after the hold delay. Walks one tile per tick until the next
 * `hold`. The client sends it only after `holdDelayMs` (see `welcome`), so a tap never holds.
 */
export const clientMessageSchema = z.discriminatedUnion('type', [
  /** Must be the first message on a connection. The token never goes in the URL. */
  z.strictObject({ type: z.literal('auth'), token: sessionToken }),
  z.strictObject({ type: z.literal('step'), dir: direction }),
  z.strictObject({ type: z.literal('hold'), dir: direction.nullable() }),
  z.strictObject({ type: z.literal('moveTo'), x: tileCoord, y: tileCoord }),
  /** Say something. The server trims it, checks it and decides who hears it. */
  z.strictObject({ type: z.literal('chat'), channel: z.enum(['local', 'zone']), text: chatText }),
  /** Whisper one player, by display name. */
  z.strictObject({ type: z.literal('whisper'), to: displayName, text: chatText }),
]);
export type ClientMessage = z.infer<typeof clientMessageSchema>;

/** Server to client. */
export const serverMessageSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('welcome'),
    playerId: z.string().min(1).max(64),
    tickRate: z.number().min(1).max(20),
    /** How long a key must stay down before the client reports a hold. */
    holdDelayMs: z.number().int().min(0).max(5000),
    name: displayName,
    hair: hairColor,
    clothing: clothingColor,
    x: tileCoord,
    y: tileCoord,
    facing: direction,
  }),
  z.strictObject({
    type: z.literal('state'),
    tick: z.number().int().min(0),
    x: tileCoord,
    y: tileCoord,
    facing: direction,
    /** True when the player changed tile this tick. */
    moved: z.boolean(),
    /** Remaining click-to-move steps the server confirmed, next step first. */
    path: z.array(point).max(MAX_PATH_LENGTH),
    /** Final tile of the confirmed click-to-move path, or null. */
    dest: point.nullable(),
  }),
  /**
   * What changed among the other players this client can see, for one tick. Sent only when
   * something changed. spawn: came into view (own and neighbouring chunks). move: a visible
   * player changed tile or facing. despawn: left view or the game. Never a full snapshot.
   */
  z.strictObject({
    type: z.literal('delta'),
    tick: z.number().int().min(0),
    spawn: z.array(playerSpawnSchema).max(MAX_VISIBLE_PLAYERS),
    move: z.array(playerMoveSchema).max(MAX_VISIBLE_PLAYERS),
    despawn: z.array(entityId).max(MAX_VISIBLE_PLAYERS),
  }),
  /** A chat line. The sender gets its own line back. `to` is set on whispers only. */
  z.strictObject({
    type: z.literal('chat'),
    channel: z.enum(CHAT_CHANNELS),
    from: displayName,
    to: displayName.optional(),
    text: chatText,
  }),
  /** The server refused the sender's last chat or whisper. */
  z.strictObject({ type: z.literal('chatError'), reason: z.enum(CHAT_ERRORS) }),
]);
export type ServerMessage = z.infer<typeof serverMessageSchema>;

/** Parse one raw WebSocket payload. Returns null for anything invalid: callers drop it. */
function parseWith<T>(schema: z.ZodType<T>, raw: unknown): T | null {
  if (typeof raw !== 'string') return null;
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }
  const result = schema.safeParse(json);
  return result.success ? result.data : null;
}

export const parseClientMessage = (raw: unknown): ClientMessage | null =>
  parseWith(clientMessageSchema, raw);
export const parseServerMessage = (raw: unknown): ServerMessage | null =>
  parseWith(serverMessageSchema, raw);
