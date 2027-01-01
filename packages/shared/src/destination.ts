import type { Point } from './tile.js';

/** Destination of a click-to-move, or null when none is active. The server tracks it and reports it to the client. */
export function nextDestination(
  dest: Point | null,
  tick: { held: boolean; newPath: Point[] | null; pathLeft: number; moved: boolean },
): Point | null {
  if (tick.held) return null; // a movement key or the arrow pad cancels the click path
  if (tick.newPath) return tick.newPath.at(-1) ?? null; // new click replaces it; empty path clears
  if (tick.pathLeft === 0 && !tick.moved) return null; // arrived, or the path was dropped
  return dest;
}
