import type { Point } from '@game/shared';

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
