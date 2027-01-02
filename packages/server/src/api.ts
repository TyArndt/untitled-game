import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  createCharacterSchema,
  findSpawn,
  loginSchema,
  registerSchema,
  type CollisionGrid,
  type RegisterRequest,
  type SessionResponse,
} from '@game/shared';
import type { ServerConfig } from './config.js';
import { KeyedLimiter } from './rate-limit.js';
import { Store, StoreRefusal, type StoredCharacter } from './store.js';

/** Largest request body. Every body here is a few hundred bytes. */
const MAX_BODY_BYTES = 4096;

const STATUS: Record<string, number> = {
  username_taken: 409,
  name_taken: 409,
  has_character: 409,
  bad_login: 401,
};

export function clientIp(req: IncomingMessage, trustProxy: boolean): string {
  if (trustProxy) {
    // Only behind our own proxy (Caddy): it sets this header, so the last entry is the client.
    const fwd = req.headers['x-forwarded-for'];
    const last = (Array.isArray(fwd) ? fwd.join(',') : (fwd ?? '')).split(',').pop()?.trim();
    if (last) return last;
  }
  return req.socket.remoteAddress ?? 'unknown';
}

const publicCharacter = (c: StoredCharacter | null): SessionResponse['character'] =>
  c && { name: c.name, hair: c.hair, clothing: c.clothing };

/** Read a small JSON body. Resolves to `undefined` when it is too big or not JSON. */
function readJson(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY_BYTES) {
        resolve(undefined);
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        resolve(undefined);
      }
    });
    req.on('error', () => resolve(undefined));
  });
}

function send(res: ServerResponse, status: number, body?: unknown): void {
  res.writeHead(status, {
    'content-type': 'application/json',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  res.end(body === undefined ? undefined : JSON.stringify(body));
}

/**
 * The account endpoints. Tokens travel in `Authorization: Bearer`, never in cookies, so a page on
 * another site cannot ride on a logged-in browser. The Origin check is a second guard.
 *   POST /api/register  POST /api/login  POST /api/logout  GET /api/me  POST /api/character
 */
export function createApi(config: ServerConfig, store: Store, grid: CollisionGrid) {
  const perMin = (n: number): number => n / 60;
  const byIp = new KeyedLimiter(perMin(config.authIpPerMin), config.authIpPerMin);
  const byUser = new KeyedLimiter(perMin(config.authUserPerMin), config.authUserPerMin);

  /** Returns true when the request was for /api and has been answered. */
  return async function handleApi(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    const path = new URL(req.url ?? '/', 'http://localhost').pathname;
    if (!path.startsWith('/api/')) return false;
    try {
      const origin = req.headers.origin;
      if (req.method === 'POST' && (!origin || !config.allowedOrigins.includes(origin))) {
        send(res, 403, { error: 'forbidden_origin' });
        return true;
      }
      const token = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.authorization ?? '')?.[1];

      if (req.method === 'POST' && (path === '/api/register' || path === '/api/login')) {
        if (!byIp.take(clientIp(req, config.trustProxy))) {
          send(res, 429, { error: 'rate_limited' });
          return true;
        }
        const body = await readJson(req);
        const registering = path === '/api/register';
        const parsed = registering ? registerSchema.safeParse(body) : loginSchema.safeParse(body);
        if (!parsed.success) {
          send(res, 400, { error: 'invalid_request' });
          return true;
        }
        const data = parsed.data;
        if (!byUser.take(data.username.toLowerCase())) {
          send(res, 429, { error: 'rate_limited' });
          return true;
        }
        const accountId =
          'email' in data
            ? await store.register(data.username, (data as RegisterRequest).email, data.password)
            : await store.checkLogin(data.username, data.password);
        const out: SessionResponse = {
          token: await store.createSession(accountId),
          character: publicCharacter(await store.characterOf(accountId)),
        };
        send(res, path === '/api/register' ? 201 : 200, out);
        return true;
      }

      if (!token) {
        send(res, 401, { error: 'unauthorized' });
        return true;
      }
      if (req.method === 'POST' && path === '/api/logout') {
        await store.revoke(token);
        send(res, 204);
        return true;
      }
      const accountId = await store.accountForToken(token);
      if (!accountId) {
        send(res, 401, { error: 'unauthorized' });
        return true;
      }
      if (req.method === 'GET' && path === '/api/me') {
        send(res, 200, { character: publicCharacter(await store.characterOf(accountId)) });
        return true;
      }
      if (req.method === 'POST' && path === '/api/character') {
        const parsed = createCharacterSchema.safeParse(await readJson(req));
        if (!parsed.success) {
          send(res, 400, { error: 'invalid_request' });
          return true;
        }
        const c = await store.createCharacter(accountId, parsed.data, findSpawn(grid));
        send(res, 201, { character: publicCharacter(c) });
        return true;
      }
      send(res, 404, { error: 'not_found' });
    } catch (err) {
      if (err instanceof StoreRefusal) send(res, STATUS[err.code] ?? 400, { error: err.code });
      else {
        console.error('api error', err); // never sent to the client: it may hold internals
        send(res, 500, { error: 'server_error' });
      }
    }
    return true;
  };
}

export type ApiHandler = ReturnType<typeof createApi>;
