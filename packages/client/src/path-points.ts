import type { Point } from '@game/shared';

/** Destination of a click-to-move, or null when none is active. Client-only drawing state. */
export function nextDestination(
  dest: Point | null,
  tick: { held: boolean; newPath: Point[] | null; pathLeft: number; moved: boolean },
): Point | null {
  if (tick.held) return null; // a movement key or the arrow pad cancels the click path
  if (tick.newPath) return tick.newPath.at(-1) ?? null; // new click replaces it; empty path clears
  if (tick.pathLeft === 0 && !tick.moved) return null; // arrived, or the path was dropped
  return dest;
}

/**
 * Line points in pixels, through tile centres: the player's drawn position, the tile it is
 * sliding to, then the remaining path. Steps already walked are not in the list.
 */
export function overlayPoints(
  drawn: Point,
  state: Point,
  path: readonly Point[],
  tileSize: number,
): Point[] {
  const half = tileSize / 2;
  const centre = (t: Point): Point => ({ x: t.x * tileSize + half, y: t.y * tileSize + half });
  return [{ x: drawn.x + half, y: drawn.y + half }, centre(state), ...path.map(centre)];
}
