import { TILE_SIZE, type Point } from './tile.js';

/** Blocked-tile grid. Anything outside the map counts as blocked. */
export class CollisionGrid {
  private readonly blocked: Uint8Array;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.blocked = new Uint8Array(width * height);
  }

  inBounds(x: number, y: number): boolean {
    return (
      Number.isInteger(x) &&
      Number.isInteger(y) &&
      x >= 0 &&
      y >= 0 &&
      x < this.width &&
      y < this.height
    );
  }

  isBlocked(x: number, y: number): boolean {
    return !this.inBounds(x, y) || this.blocked[y * this.width + x] === 1;
  }

  setBlocked(x: number, y: number, value = true): void {
    if (this.inBounds(x, y)) this.blocked[y * this.width + x] = value ? 1 : 0;
  }
}

/** A collision rectangle in pixels, as stored in a Tiled object layer. */
export interface PixelRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Mark every tile a pixel rectangle touches as blocked (partial overlap blocks). */
export function blockRect(grid: CollisionGrid, rect: PixelRect, tileSize = TILE_SIZE): void {
  const x0 = Math.floor(rect.x / tileSize);
  const y0 = Math.floor(rect.y / tileSize);
  const x1 = Math.ceil((rect.x + rect.width) / tileSize) - 1;
  const y1 = Math.ceil((rect.y + rect.height) / tileSize) - 1;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) grid.setBlocked(x, y);
}

export function buildCollisionGrid(
  width: number,
  height: number,
  rects: readonly PixelRect[],
  tileSize = TILE_SIZE,
): CollisionGrid {
  const grid = new CollisionGrid(width, height);
  for (const rect of rects) blockRect(grid, rect, tileSize);
  return grid;
}

export function isWalkable(grid: CollisionGrid, tile: Point): boolean {
  return !grid.isBlocked(tile.x, tile.y);
}
