import { parseServerMessage, type ClientMessage, type ServerMessage } from '@game/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createApp, type App } from './app.js';
import { loadConfig } from './config.js';
import { loadCollisionGrid } from './map.js';
import { World } from './world.js';

const ORIGIN = 'http://localhost:5173';
let app: App;
let port: number;

beforeEach(async () => {
  const config = loadConfig({
    PORT: '0',
    TICK_RATE: '20',
    ALLOWED_ORIGINS: ORIGIN,
    MAX_MESSAGE_BYTES: '256',
    HEARTBEAT_MS: '100',
    HOLD_DELAY_MS: '250',
  });
  app = createApp(
    config,
    new World(await loadCollisionGrid(), config.tickRate, config.holdDelayMs),
  );
  port = await app.start();
});

afterEach(() => app.stop());

/** A real WebSocket client that keeps every valid server message it receives. */
function connect(origin: string | undefined = ORIGIN, autoPong = true) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { origin, autoPong });
  const messages: ServerMessage[] = [];
  const waiters: Array<() => void> = [];
  ws.on('message', (data) => {
    const m = parseServerMessage(data.toString());
    if (m) messages.push(m);
    waiters.splice(0).forEach((w) => w());
  });
  return {
    ws,
    messages,
    send: (m: ClientMessage | string) => ws.send(typeof m === 'string' ? m : JSON.stringify(m)),
    closed: new Promise<number>((r) => ws.on('close', (code) => r(code))),
    /** Wait until a received message satisfies `test`. */
    async until(test: (m: ServerMessage) => boolean, ms = 3000): Promise<ServerMessage> {
      const deadline = Date.now() + ms;
      for (;;) {
        const hit = messages.find(test);
        if (hit) return hit;
        if (Date.now() > deadline) throw new Error('timed out waiting for a message');
        await new Promise<void>((r) => {
          waiters.push(r);
          setTimeout(r, 50);
        });
      }
    },
  };
}

describe('WebSocket server', () => {
  it('welcomes a client and moves it while a direction is held', async () => {
    const c = connect();
    const welcome = await c.until((m) => m.type === 'welcome');
    if (welcome.type !== 'welcome') throw new Error('unreachable');
    c.send({ type: 'hold', dir: 'down' });
    const moved = await c.until((m) => m.type === 'state' && m.moved && m.y > welcome.y);
    expect(moved).toMatchObject({ x: welcome.x, facing: 'down' });
    c.ws.close();
  });

  it('moves exactly one tile for a tap, even when the release is very late', async () => {
    const c = connect();
    const welcome = await c.until((m) => m.type === 'welcome');
    if (welcome.type !== 'welcome') throw new Error('unreachable');
    expect(welcome.holdDelayMs).toBe(250);
    c.send({ type: 'step', dir: 'down' });
    await new Promise((r) => setTimeout(r, 600)); // about 12 ticks at 20 per second
    c.send({ type: 'hold', dir: null }); // the late release
    await new Promise((r) => setTimeout(r, 300));
    const moves = c.messages.filter((m) => m.type === 'state' && m.moved);
    expect(moves).toHaveLength(1);
    expect(moves[0]).toMatchObject({ x: welcome.x, y: welcome.y + 1 });
    c.ws.close();
  });

  it('plans a click-to-move path on the server and confirms it', async () => {
    const c = connect();
    const welcome = await c.until((m) => m.type === 'welcome');
    if (welcome.type !== 'welcome') throw new Error('unreachable');
    const goal = { x: welcome.x, y: welcome.y + 2 };
    c.send({ type: 'moveTo', ...goal });
    await c.until((m) => m.type === 'state' && m.dest?.x === goal.x && m.dest.y === goal.y);
    const arrived = await c.until((m) => m.type === 'state' && m.x === goal.x && m.y === goal.y);
    expect(arrived).toMatchObject({ type: 'state' });
    c.ws.close();
  });

  it('refuses a click on a blocked tile: the player stays put', async () => {
    const grid = await loadCollisionGrid();
    const c = connect();
    const welcome = await c.until((m) => m.type === 'welcome');
    if (welcome.type !== 'welcome') throw new Error('unreachable');
    let wall = { x: 0, y: 0 };
    for (let y = 0; y < grid.height; y++)
      for (let x = 0; x < grid.width; x++) if (grid.isBlocked(x, y)) wall = { x, y };
    c.send({ type: 'moveTo', ...wall });
    // A valid move afterwards proves the server kept running, and shows where the player is.
    c.send({ type: 'hold', dir: 'down' });
    const next = await c.until((m) => m.type === 'state' && m.moved);
    expect(next).toMatchObject({ x: welcome.x });
    expect(next).not.toMatchObject({ dest: wall });
    c.ws.close();
  });

  it('drops invalid messages and keeps the connection', async () => {
    const c = connect();
    await c.until((m) => m.type === 'welcome');
    c.send('not json');
    c.send({ type: 'teleport', x: 1, y: 1 } as unknown as ClientMessage);
    c.send({ type: 'moveTo', x: 1.5, y: 2 } as unknown as ClientMessage);
    c.send({ type: 'hold', dir: 'up' });
    await c.until((m) => m.type === 'state' && m.moved);
    expect(c.ws.readyState).toBe(WebSocket.OPEN);
    c.ws.close();
  });

  it('closes a connection that sends an oversized message', async () => {
    const c = connect();
    await c.until((m) => m.type === 'welcome');
    c.send('x'.repeat(1000));
    expect(await c.closed).toBe(1009);
  });

  it('refuses a wrong or missing Origin', async () => {
    for (const origin of ['http://evil.example', undefined]) {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, origin ? { origin } : {});
      const status = await new Promise<number>((resolve) => {
        ws.on('unexpected-response', (_req, res) => resolve(res.statusCode ?? 0));
        ws.on('open', () => resolve(101));
        ws.on('error', () => undefined);
      });
      expect(status).toBe(403);
    }
  });

  it('removes the player when the socket closes', async () => {
    const c = connect();
    await c.until((m) => m.type === 'welcome');
    expect(app.world.size).toBe(1);
    c.ws.close();
    await c.closed;
    await new Promise((r) => setTimeout(r, 50));
    expect(app.world.size).toBe(0);
  });

  it('closes a connection that stops answering heartbeats', async () => {
    const c = connect(ORIGIN, false); // a client that never answers pings
    await c.until((m) => m.type === 'welcome');
    expect(await c.closed).toBe(1006);
  });
});
