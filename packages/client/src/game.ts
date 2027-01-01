import {
  buildCollisionGrid,
  findPath,
  tickMovement,
  tileToPixel,
  type CollisionGrid,
  type MovementState,
  type Point,
} from '@game/shared';
import { Application, Container } from 'pixi.js';
import { loadWorld } from './assets.js';
import { cameraOffset, chooseZoom } from './camera.js';
import { DEFAULT_HAIR_COLOR, TICK_MS } from './config.js';
import { Input } from './input.js';
import { PathOverlay } from './path-overlay.js';
import { nextDestination, overlayPoints } from './path-points.js';
import { PlayerSprite } from './player.js';
import { buildTilemap } from './tilemap.js';

/** Closest walkable tile to the map center. shortcut: replaced by zone safe points in Task 8. */
function findSpawn(grid: CollisionGrid): Point {
  const cx = Math.floor(grid.width / 2);
  const cy = Math.floor(grid.height / 2);
  let best: Point = { x: cx, y: cy };
  let bestDist = Infinity;
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      const dist = Math.abs(x - cx) + Math.abs(y - cy);
      if (!grid.isBlocked(x, y) && dist < bestDist) {
        best = { x, y };
        bestDist = dist;
      }
    }
  }
  return best;
}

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
  const grid = buildCollisionGrid(map.width, map.height, map.collision, map.tileWidth);
  const mapPixels = { width: map.width * map.tileWidth, height: map.height * map.tileHeight };

  const { below, above } = buildTilemap(world);
  const player = new PlayerSprite(world, DEFAULT_HAIR_COLOR);
  const view = new Container({ label: 'world' });
  // Draw stack, bottom to top: ground, decoration, characters, overhead.
  const overlay = new PathOverlay(); // click-to-move line and marker: above ground, below player
  view.addChild(below, overlay, player, above);
  app.stage.addChild(view);

  const input = new Input(app.canvas, pad);

  let state: MovementState = { ...findSpawn(grid), facing: 'down', path: [] };
  let prev: Point = { x: state.x, y: state.y };
  let moving = false;
  let steps = 0;
  let sinceTick = 0;
  let pendingTarget: Point | null = null;
  let destination: Point | null = null;

  function screenToTile(clientX: number, clientY: number): Point {
    const rect = app.canvas.getBoundingClientRect();
    return {
      x: Math.floor((clientX - rect.left - view.x) / view.scale.x / map.tileWidth),
      y: Math.floor((clientY - rect.top - view.y) / view.scale.y / map.tileHeight),
    };
  }

  function tick(): void {
    const click = input.takeClick();
    if (click) pendingTarget = screenToTile(click.clientX, click.clientY);
    const held = input.held();
    const newPath = pendingTarget && !held ? findPath(grid, state, pendingTarget) : null;
    pendingTarget = null;

    prev = { x: state.x, y: state.y };
    const result = tickMovement(state, { held, newPath }, grid);
    state = result.state;
    moving = result.moved;
    if (moving) steps++;
    destination = nextDestination(destination, {
      held: held !== null,
      newPath,
      pathLeft: state.path.length,
      moved: moving,
    });
  }

  app.ticker.add((ticker) => {
    sinceTick += ticker.deltaMS;
    if (sinceTick > TICK_MS * 4) sinceTick = TICK_MS; // tab was hidden: do not replay old ticks
    while (sinceTick >= TICK_MS) {
      sinceTick -= TICK_MS;
      tick();
    }

    // Slide between tiles over one tick. Logic stays on tiles; only drawing is smoothed.
    const progress = moving ? sinceTick / TICK_MS : 1;
    const from = tileToPixel(prev, map.tileWidth);
    const to = tileToPixel(state, map.tileWidth);
    const px = Math.round(from.x + (to.x - from.x) * progress);
    const py = Math.round(from.y + (to.y - from.y) * progress);
    player.position.set(px, py);
    if (moving) player.walk(state.facing, steps, progress);
    else player.idle(state.facing);

    overlay.update(
      overlayPoints({ x: px, y: py }, state, state.path, map.tileWidth),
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
