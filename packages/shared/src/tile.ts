export const TILE_SIZE = 32;

/** Default server and client tick rate, in ticks per second (GDD 13: about 4 to 5). */
export const DEFAULT_TICK_RATE = 5;

/** A key down longer than this is a hold, not a tap. Above one tick at the default rate. */
export const DEFAULT_HOLD_DELAY_MS = 250;

export const DIRECTIONS = ['down', 'left', 'right', 'up'] as const;
export type Direction = (typeof DIRECTIONS)[number];

export interface Point {
  x: number;
  y: number;
}

const DELTAS: Record<Direction, Point> = {
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
};

export function directionDelta(dir: Direction): Point {
  return DELTAS[dir];
}

/** Top-left pixel of a tile. */
export function tileToPixel(tile: Point, tileSize = TILE_SIZE): Point {
  return { x: tile.x * tileSize, y: tile.y * tileSize };
}

/** The tile that contains a pixel position. */
export function pixelToTile(pixel: Point, tileSize = TILE_SIZE): Point {
  return { x: Math.floor(pixel.x / tileSize), y: Math.floor(pixel.y / tileSize) };
}

/** Direction of a one-tile step, or null when `to` is not 4-adjacent to `from`. */
export function directionBetween(from: Point, to: Point): Direction | null {
  for (const dir of DIRECTIONS) {
    const d = DELTAS[dir];
    if (from.x + d.x === to.x && from.y + d.y === to.y) return dir;
  }
  return null;
}
