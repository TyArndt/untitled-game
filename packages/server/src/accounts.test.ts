import {
  CLOTHING_PALETTE,
  HAIR_PALETTE,
  parseServerMessage,
  type ServerMessage,
  type SessionResponse,
} from '@game/shared';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createApi } from './api.js';
import { createApp, CLOSE_REPLACED, CLOSE_UNAUTHORIZED, type App } from './app.js';
import { storeAuth } from './auth.js';
import { runOnce, withTransaction, type Db } from './db.js';
import { loadConfig } from './config.js';
import { loadCollisionGrid } from './map.js';
import { hashPassword, verifyPassword } from './password.js';
import { KeyedLimiter } from './rate-limit.js';
import { Store } from './store.js';
import { freshTestDb } from './test-db.js';
import { World } from './world.js';

const ORIGIN = 'http://localhost:5173';
let db: Db;
let app: App;
let port: number;

beforeAll(async () => {
  db = await freshTestDb();
});
afterAll(() => db.end());

beforeEach(async () => {
  await db.query('TRUNCATE accounts CASCADE');
  const config = loadConfig({
    PORT: '0',
    TICK_RATE: '20',
    ALLOWED_ORIGINS: ORIGIN,
    SAVE_INTERVAL_MS: '100000', // saves in these tests happen on disconnect and shutdown
    AUTH_TIMEOUT_MS: '300',
    AUTH_IP_PER_MIN: '1000',
    AUTH_USER_PER_MIN: '1000',
  });
  const grid = await loadCollisionGrid();
  const store = new Store(db, config.sessionTtlMs);
  app = createApp(config, new World(grid, config.tickRate, config.holdDelayMs), {
    authenticate: storeAuth(store),
    api: createApi(config, store, grid),
    save: (rows) => store.savePositions(rows),
  });
  port = await app.start();
});
afterEach(() => app.stop());

const PASSWORD = 'correct horse battery';
const look = { name: 'Alice', hair: HAIR_PALETTE[1], clothing: CLOTHING_PALETTE[2] };

async function call(
  method: string,
  path: string,
  body?: unknown,
  token?: string,
  origin: string | null = ORIGIN,
): Promise<{ status: number; json: Record<string, unknown> | undefined }> {
  const res = await fetch(`http://127.0.0.1:${port}${path}`, {
    method,
    headers: {
      ...(origin ? { origin } : {}),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return {
    status: res.status,
    json: text ? (JSON.parse(text) as Record<string, unknown>) : undefined,
  };
}

const signUp = (username = 'alice', extra: Record<string, unknown> = {}) =>
  call('POST', '/api/register', {
    username,
    password: PASSWORD,
    email: `${username}@example.com`,
    ageConfirmed: true,
    ...extra,
  });

/** Register, then make the character. Returns the login token. */
async function newPlayer(username = 'alice', name = 'Alice'): Promise<string> {
  const { json } = await signUp(username);
  const token = (json as unknown as SessionResponse).token;
  const made = await call('POST', '/api/character', { ...look, name }, token);
  expect(made.status).toBe(201);
  return token;
}

function connect(token: string | null) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { origin: ORIGIN });
  const messages: ServerMessage[] = [];
  ws.on('open', () => token && ws.send(JSON.stringify({ type: 'auth', token })));
  ws.on('message', (d) => {
    const m = parseServerMessage(d.toString());
    if (m) messages.push(m);
  });
  const closed = new Promise<number>((r) => ws.on('close', (code) => r(code)));
  async function until(test: (m: ServerMessage) => boolean, ms = 3000): Promise<ServerMessage> {
    for (const end = Date.now() + ms; Date.now() < end;) {
      const hit = messages.find(test);
      if (hit) return hit;
      await new Promise((r) => setTimeout(r, 20));
    }
    throw new Error('timed out waiting for a message');
  }
  return { ws, messages, closed, until, send: (m: unknown) => ws.send(JSON.stringify(m)) };
}

type Welcome = Extract<ServerMessage, { type: 'welcome' }>;
const welcomeOf = async (c: ReturnType<typeof connect>): Promise<Welcome> =>
  (await c.until((m) => m.type === 'welcome')) as Welcome;

describe('account flow', () => {
  it('registers, logs in, creates a character, moves, disconnects, reconnects and resumes', async () => {
    const reg = await signUp();
    expect(reg.status).toBe(201);
    expect((reg.json as unknown as SessionResponse).character).toBeNull();

    const login = await call('POST', '/api/login', { username: 'ALICE', password: PASSWORD });
    expect(login.status).toBe(200);
    const token = (login.json as unknown as SessionResponse).token;
    expect(token).toMatch(/^[0-9a-f]{64}$/);

    const made = await call('POST', '/api/character', look, token);
    expect(made.status).toBe(201);
    expect(made.json).toEqual({ character: look });

    const first = connect(token);
    const w1 = await welcomeOf(first);
    expect(w1).toMatchObject({ name: 'Alice', hair: look.hair, clothing: look.clothing });
    first.send({ type: 'step', dir: 'down' });
    const moved = (await first.until((m) => m.type === 'state' && m.moved)) as Extract<
      ServerMessage,
      { type: 'state' }
    >;
    expect(moved).toMatchObject({ x: w1.x, y: w1.y + 1, facing: 'down' });
    first.ws.close();
    await first.closed;

    // The new session starts where the last one ended, not at the spawn tile.
    const second = connect(token);
    const w2 = await welcomeOf(second);
    expect(w2).toMatchObject({ x: moved.x, y: moved.y, facing: 'down' });
    second.ws.close();
  });

  it('saves positions when the server shuts down', async () => {
    const token = await newPlayer();
    const c = connect(token);
    const w = await welcomeOf(c);
    c.send({ type: 'step', dir: 'down' });
    await c.until((m) => m.type === 'state' && m.moved);
    await app.stop(); // flushes everyone first
    const row = await db.query<{ x: number; y: number }>('SELECT x, y FROM characters');
    expect(row.rows[0]).toEqual({ x: w.x, y: w.y + 1 });
  });

  it('lets a second login replace the first on the same character', async () => {
    const token = await newPlayer();
    const a = connect(token);
    await welcomeOf(a);
    const b = connect(token);
    await welcomeOf(b);
    expect(await a.closed).toBe(CLOSE_REPLACED);
    expect(app.world.size).toBe(1);
    b.ws.close();
  });

  it('refuses a bad token, no token, and a token after logout', async () => {
    const bad = connect('f'.repeat(64));
    expect(await bad.closed).toBe(CLOSE_UNAUTHORIZED);
    const none = connect(null); // never sends auth: closed when the timer runs out
    expect(await none.closed).toBe(CLOSE_UNAUTHORIZED);

    const token = await newPlayer();
    expect((await call('POST', '/api/logout', undefined, token)).status).toBe(204);
    expect(await connect(token).closed).toBe(CLOSE_UNAUTHORIZED);
    expect((await call('GET', '/api/me', undefined, token)).status).toBe(401);
    expect(app.world.size).toBe(0);
  });

  it('refuses a token for an account with no character yet', async () => {
    const { json } = await signUp();
    expect(await connect((json as unknown as SessionResponse).token).closed).toBe(
      CLOSE_UNAUTHORIZED,
    );
  });

  it('refuses a second character for the same account', async () => {
    const token = await newPlayer();
    const again = await call('POST', '/api/character', { ...look, name: 'Second' }, token);
    expect(again).toMatchObject({ status: 409, json: { error: 'has_character' } });
    expect((await db.query('SELECT 1 FROM characters')).rowCount).toBe(1);
  });

  it('refuses a duplicate character name, ignoring case', async () => {
    await newPlayer('alice', 'Alice');
    const { json } = await signUp('bob');
    const r = await call(
      'POST',
      '/api/character',
      { ...look, name: 'ALICE' },
      (json as unknown as SessionResponse).token,
    );
    expect(r).toMatchObject({ status: 409, json: { error: 'name_taken' } });
  });

  it('refuses a duplicate username, ignoring case', async () => {
    await signUp('alice');
    expect(await signUp('Alice')).toMatchObject({ status: 409, json: { error: 'username_taken' } });
  });

  it.each([
    ['age gate not ticked', { ageConfirmed: false }],
    ['age gate missing', { ageConfirmed: undefined }],
    ['short password', { password: 'short' }],
    ['bad email', { email: 'not-an-email' }],
    ['bad username', { username: 'no spaces allowed' }],
    ['extra field', { isAdmin: true }],
  ])('refuses sign-up with %s', async (_n, patch) => {
    const r = await signUp('carol', patch);
    expect(r).toMatchObject({ status: 400, json: { error: 'invalid_request' } });
    expect((await db.query('SELECT 1 FROM accounts')).rowCount).toBe(0);
  });

  it('gives the same answer for a wrong password and an unknown user', async () => {
    await signUp();
    const wrong = await call('POST', '/api/login', {
      username: 'alice',
      password: 'wrong password!',
    });
    const unknown = await call('POST', '/api/login', { username: 'nobody', password: PASSWORD });
    expect(wrong).toMatchObject({ status: 401, json: { error: 'bad_login' } });
    expect(unknown).toEqual(wrong);
  });

  it.each([
    ['unknown hair colour', { hair: 0x123456 }],
    ['unknown clothing colour', { clothing: 0x123456 }],
    ['name with markup', { name: '<b>x</b>' }],
    ['short name', { name: 'Al' }],
  ])('refuses a character with %s', async (_n, patch) => {
    const { json } = await signUp();
    const r = await call(
      'POST',
      '/api/character',
      { ...look, ...patch },
      (json as unknown as SessionResponse).token,
    );
    expect(r.status).toBe(400);
  });

  it('refuses a POST from another origin, and one without an origin', async () => {
    expect((await call('POST', '/api/login', {}, undefined, 'http://evil.example')).status).toBe(
      403,
    );
    expect((await call('POST', '/api/login', {}, undefined, null)).status).toBe(403);
  });

  it('never stores the token or the password in the clear', async () => {
    const token = await newPlayer();
    const s = await db.query<{ token_hash: Buffer }>('SELECT token_hash FROM sessions');
    expect(s.rows[0]?.token_hash.toString('hex')).not.toBe(token);
    const a = await db.query<{ password_hash: string }>('SELECT password_hash FROM accounts');
    expect(a.rows[0]?.password_hash).toMatch(/^\$argon2id\$/);
    expect(a.rows[0]?.password_hash).not.toContain(PASSWORD);
  });

  it('rate limits register and login per IP and per username', async () => {
    const perUser = new KeyedLimiter(0, 3);
    expect([1, 2, 3, 4].map(() => perUser.take('alice'))).toEqual([true, true, true, false]);
    expect(perUser.take('bob')).toBe(true);

    await app.stop();
    const config = loadConfig({
      PORT: '0',
      ALLOWED_ORIGINS: ORIGIN,
      AUTH_IP_PER_MIN: '4',
      AUTH_USER_PER_MIN: '2',
    });
    const grid = await loadCollisionGrid();
    const store = new Store(db, config.sessionTtlMs);
    app = createApp(config, new World(grid, config.tickRate, config.holdDelayMs), {
      authenticate: storeAuth(store),
      api: createApi(config, store, grid),
    });
    port = await app.start();
    const login = (u: string) => call('POST', '/api/login', { username: u, password: PASSWORD });
    expect((await login('alice')).status).toBe(401);
    expect((await login('alice')).status).toBe(401);
    expect((await login('alice')).status).toBe(429); // per username: 2 a minute
    expect((await login('bob')).status).toBe(401); // 4th from this IP
    expect((await login('carol')).status).toBe(429); // per IP: 4 a minute
  });
});

describe('password hashing', () => {
  it('verifies the right password only, with a fresh salt each time', async () => {
    const p = { memory: 1024, passes: 1 };
    const a = await hashPassword('secret-one', p);
    const b = await hashPassword('secret-one', p);
    expect(a).not.toBe(b);
    expect(await verifyPassword('secret-one', a)).toBe(true);
    expect(await verifyPassword('secret-two', a)).toBe(false);
    expect(await verifyPassword('secret-one', 'garbage')).toBe(false);
  });
});

describe('transactions and idempotency keys', () => {
  it('rolls back everything when the callback throws', async () => {
    await expect(
      withTransaction(db, async (c) => {
        await c.query(
          "INSERT INTO accounts (username, email, password_hash, age_confirmed) VALUES ('txuser', 'a@b.c', 'x', true)",
        );
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect((await db.query('SELECT 1 FROM accounts')).rowCount).toBe(0);
  });

  it('runs an action once per key and replays the stored result', async () => {
    const id = (
      await db.query<{ id: string }>(
        "INSERT INTO accounts (username, email, password_hash, age_confirmed) VALUES ('idem', 'a@b.c', 'x', true) RETURNING id",
      )
    ).rows[0]?.id as string;
    let runs = 0;
    const act = () => runOnce(db, id, 'k1', async () => ({ n: ++runs }));
    expect(await act()).toEqual({ result: { n: 1 }, replayed: false });
    expect(await act()).toEqual({ result: { n: 1 }, replayed: true });
    expect(runs).toBe(1);
    // A failed run leaves no key, so it can be retried.
    await expect(
      runOnce(db, id, 'k2', async () => {
        throw new Error('no');
      }),
    ).rejects.toThrow('no');
    expect(await runOnce(db, id, 'k2', async () => 'ok')).toEqual({
      result: 'ok',
      replayed: false,
    });
  });
});
