import { DEFAULT_HOLD_DELAY_MS, type Direction, type Point, tileToPixel } from '@game/shared';
import { Application, Container } from 'pixi.js';
import { loadWorld } from './assets.js';
import { cameraOffset, chooseZoom } from './camera.js';
import { DEFAULT_HAIR_COLOR, FALLBACK_TICK_MS, wsUrl } from './config.js';
import { HoldIntent } from './hold-intent.js';
import { Input } from './input.js';
import { Connection, type Status } from './net.js';
import { PathOverlay } from './path-overlay.js';
import { overlayPoints } from './path-points.js';
import { PlayerSprite } from './player.js';
import { buildTilemap } from './tilemap.js';

const STATUS_TEXT: Record<Status, string | null> = {
  connecting: 'Connecting...',
  online: null,
  offline: 'Offline. Reconnecting...',
};

export async function startGame(host: HTMLElement, pad: HTMLElement | null): Promise<void> {
  const app = new Application();
  await app.init({
    resizeTo: host,
    background: 0x101418,
    antialias: false,
    roundPixels: true,
    autoDensity: true,
    resolution: window.devicePixelRatio || 1,
  });
  host.appendChild(app.canvas);

  const world = await loadWorld();
  const { map } = world;
  const mapPixels = { width: map.width * map.tileWidth, height: map.height * map.tileHeight };

  const { below, above } = buildTilemap(world);
  const player = new PlayerSprite(world, DEFAULT_HAIR_COLOR);
  const view = new Container({ label: 'world' });
  // Draw stack, bottom to top: ground, decoration, characters, overhead.
  const overlay = new PathOverlay(); // click-to-move line and marker: above ground, below player
  view.addChild(below, overlay, player, above);
  app.stage.addChild(view);

  const input = new Input(app.canvas, pad);
  const statusEl = document.getElementById('status');

  // Everything below is what the server last told us. The client sends intents only.
  let pos: Point = { x: 0, y: 0 };
  let facing: Direction = 'down';
  let path: Point[] = [];
  let destination: Point | null = null;
  let prev: Point = pos;
  let moving = false;
  let steps = 0;
  let sinceUpdate = 0; // ms since the last state message
  let tickMs = FALLBACK_TICK_MS;
  const holdIntent = new HoldIntent(DEFAULT_HOLD_DELAY_MS); // the server's value arrives in welcome
  player.visible = false; // shown once the server has said where the player is

  const net = new Connection(wsUrl(), {
    onStatus(status) {
      const text = STATUS_TEXT[status];
      if (statusEl) {
        statusEl.hidden = text === null;
        statusEl.textContent = text ?? '';
      }
      if (status === 'offline') {
        // Nothing is confirmed any more. Stop walking and drop the route line.
        moving = false;
        path = [];
        destination = null;
      }
    },
    onMessage(msg) {
      if (msg.type === 'welcome') {
        tickMs = 1000 / msg.tickRate;
        pos = prev = { x: msg.x, y: msg.y };
        facing = msg.facing;
        path = [];
        destination = null;
        moving = false;
        holdIntent.reset(msg.holdDelayMs); // a new server-side player holds nothing yet
        player.visible = true;
      } else {
        prev = pos;
        pos = { x: msg.x, y: msg.y };
        facing = msg.facing;
        path = msg.path;
        destination = msg.dest;
        moving = msg.moved;
        if (moving) steps++;
        sinceUpdate = 0;
      }
    },
  });

  function screenToTile(clientX: number, clientY: number): Point {
    const rect = app.canvas.getBoundingClientRect();
    return {
      x: Math.floor((clientX - rect.left - view.x) / view.scale.x / map.tileWidth),
      y: Math.floor((clientY - rect.top - view.y) / view.scale.y / map.tileHeight),
    };
  }

  /** Send what the player wants: presses, holds past the delay, clicks. Never a position. */
  function sendIntents(): void {
    for (const dir of input.takePresses()) net.send({ type: 'step', dir }); // a tap is one step
    const hold = holdIntent.update(input.held(), performance.now());
    if (hold) net.send({ type: 'hold', dir: hold.dir });
    const click = input.takeClick();
    if (click) {
      const t = screenToTile(click.clientX, click.clientY);
      if (t.x >= 0 && t.y >= 0 && t.x < map.width && t.y < map.height) {
        net.send({ type: 'moveTo', x: t.x, y: t.y });
      }
    }
  }

  app.ticker.add((ticker) => {
    sendIntents();
    sinceUpdate += ticker.deltaMS;
    // No update for a while means the player stopped (the server sends nothing while idle).
    if (moving && sinceUpdate > tickMs * 1.5) moving = false;

    // Slide from the previous tile to the confirmed one over one tick. Only drawing is smoothed.
    const progress = moving ? Math.min(1, sinceUpdate / tickMs) : 1;
    const from = tileToPixel(prev, map.tileWidth);
    const to = tileToPixel(pos, map.tileWidth);
    const px = Math.round(from.x + (to.x - from.x) * progress);
    const py = Math.round(from.y + (to.y - from.y) * progress);
    player.position.set(px, py);
    if (moving) player.walk(facing, steps, progress);
    else player.idle(facing);

    overlay.update(
      overlayPoints({ x: px, y: py }, pos, path, map.tileWidth),
      destination,
      map.tileWidth,
    );

    const screen = { width: app.screen.width, height: app.screen.height };
    const zoom = chooseZoom(screen, map.tileWidth);
    const cam = cameraOffset(
      screen,
      mapPixels,
      { x: px + map.tileWidth / 2, y: py + map.tileHeight / 2 },
      zoom,
    );
    view.scale.set(zoom);
    view.position.set(cam.x, cam.y);
  });
}
