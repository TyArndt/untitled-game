import { tileToPixel, type Direction, type Point } from '@game/shared';

/**
 * How one character is drawn between server updates. The server only says where a character is
 * now. The client slides from the previous tile to the new one over one tick, and treats 1.5
 * ticks of silence as "stopped" (an idle character costs no messages). The local player and
 * every other player use this, so they move the same way.
 */
export class Slide {
  prev: Point;
  pos: Point;
  facing: Direction;
  moving = false;
  /** Tiles walked since the last reset. Drives the walk cycle. */
  steps = 0;
  private sinceUpdate = 0;

  constructor(pos: Point, facing: Direction = 'down') {
    this.prev = this.pos = pos;
    this.facing = facing;
  }

  /** Jump to a tile with no sliding, for a first sighting. */
  reset(pos: Point, facing: Direction): void {
    this.prev = this.pos = pos;
    this.facing = facing;
    this.moving = false;
    this.sinceUpdate = 0;
  }

  /** The server confirmed a new tile and facing. `moved` says the tile changed this tick. */
  apply(pos: Point, facing: Direction, moved: boolean): void {
    this.prev = this.pos;
    this.pos = pos;
    this.facing = facing;
    this.moving = moved;
    if (moved) this.steps++;
    this.sinceUpdate = 0;
  }

  stop(): void {
    this.moving = false;
  }

  /** Move time forward. Returns where to draw (pixels) and how far through the tick we are. */
  advance(
    dtMs: number,
    tickMs: number,
    tileSize: number,
  ): { x: number; y: number; progress: number } {
    this.sinceUpdate += dtMs;
    if (this.moving && this.sinceUpdate > tickMs * 1.5) this.moving = false;
    const progress = this.moving ? Math.min(1, this.sinceUpdate / tickMs) : 1;
    const from = tileToPixel(this.prev, tileSize);
    const to = tileToPixel(this.pos, tileSize);
    return {
      x: Math.round(from.x + (to.x - from.x) * progress),
      y: Math.round(from.y + (to.y - from.y) * progress),
      progress,
    };
  }
}
