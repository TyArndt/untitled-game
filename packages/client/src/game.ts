import { DEFAULT_HOLD_DELAY_MS, type Point } from '@game/shared';
import { Application, Container } from 'pixi.js';
import { loadWorld } from './assets.js';
import { cameraOffset, chooseZoom } from './camera.js';
import { ChatBox } from './chat.js';
import { DEFAULT_HAIR_COLOR, FALLBACK_TICK_MS, wsUrl } from './config.js';
import { HoldIntent } from './hold-intent.js';
import { Input } from './input.js';
import { Connection, type Status } from './net.js';
import { addNpcs } from './npcs.js';
import { PathOverlay } from './path-overlay.js';
import { overlayPoints } from './path-points.js';
import { PlayerSprite } from './player.js';
import { Remotes } from './remotes.js';
import { Slide } from './slide.js';
import { buildTilemap } from './tilemap.js';

const STATUS_TEXT: Record<Status, string | null> = {
  connecting: 'Connecting...',
  online: null,
  offline: 'Offline. Reconnecting...',
};

export async function startGame(
  host: HTMLElement,
  pad: HTMLElement | null,
  token: string,
  onRejected: (reason: 'unauthorized' | 'replaced') => void,
): Promise<void> {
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
  // Characters sort by their y, so one standing lower is drawn in front.
  const characters = new Container({ label: 'characters', sortableChildren: true });
  const remotes = new Remotes(world, characters);
  addNpcs(world, characters);
  characters.addChild(player);
  view.addChild(below, overlay, characters, above);
  app.stage.addChild(view);

  const input = new Input(app.canvas, pad);
  const statusEl = document.getElementById('status');

  // Everything below is what the server last told us. The client sends intents only.
  const me = new Slide({ x: 0, y: 0 });
  let path: Point[] = [];
  let destination: Point | null = null;
  let tickMs = FALLBACK_TICK_MS;
  const holdIntent = new HoldIntent(DEFAULT_HOLD_DELAY_MS); // the server's value arrives in welcome
  player.visible = false; // shown once the server has said where the player is

  let chat: ChatBox | null = null; // set up below, once `net` exists to send with
  const net = new Connection(wsUrl(), token, {
    onRejected,
    onStatus(status) {
      const text = STATUS_TEXT[status];
      if (statusEl) {
        statusEl.hidden = text === null;
        statusEl.textContent = text ?? '';
      }
      if (status === 'offline') {
        // Nothing is confirmed any more. Stop walking and drop the route line.
        me.stop();
        path = [];
        destination = null;
        remotes.clear(); // the server tells us again who is near once we are back
      }
    },
    onMessage(msg) {
      if (msg.type === 'welcome') {
        tickMs = 1000 / msg.tickRate;
        me.reset({ x: msg.x, y: msg.y }, msg.facing);
        player.setHair(msg.hair);
        player.setClothing(msg.clothing);
        player.setName(msg.name);
        remotes.clear();
        path = [];
        destination = null;
        holdIntent.reset(msg.holdDelayMs); // a new server-side player holds nothing yet
        player.visible = true;
      } else if (msg.type === 'state') {
        me.apply({ x: msg.x, y: msg.y }, msg.facing, msg.moved);
        path = msg.path;
        destination = msg.dest;
      } else if (msg.type === 'chat' || msg.type === 'chatError') {
        chat?.show(msg);
      } else {
        for (const id of msg.despawn) remotes.despawn(id);
        for (const s of msg.spawn) remotes.spawn(s);
        for (const m of msg.move) remotes.move(m);
      }
    },
  });

  const chatLog = document.getElementById('chat-log');
  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-input');
  chat =
    chatLog && chatForm instanceof HTMLFormElement && chatInput instanceof HTMLInputElement
      ? new ChatBox(chatLog, chatForm, chatInput, (m) => net.send(m))
      : null;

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
    // Slide from the previous tile to the confirmed one over one tick. Only drawing is smoothed.
    // No update for 1.5 ticks means stopped (the server sends nothing while idle).
    const { x: px, y: py, progress } = me.advance(ticker.deltaMS, tickMs, map.tileWidth);
    player.position.set(px, py);
    player.zIndex = py;
    if (me.moving) player.walk(me.facing, me.steps, progress);
    else player.idle(me.facing);
    remotes.update(ticker.deltaMS, tickMs, map.tileWidth);

    overlay.update(
      overlayPoints({ x: px, y: py }, me.pos, path, map.tileWidth),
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
