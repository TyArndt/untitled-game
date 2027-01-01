import type { CollisionGrid } from './collision.js';
import type { Point } from './tile.js';

/** Closest walkable tile to the map center. shortcut: replaced by zone safe points in Task 8. */
export function findSpawn(grid: CollisionGrid): Point {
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
