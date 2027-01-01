import type { CollisionGrid } from './collision.js';
import { directionBetween, directionDelta, type Direction, type Point } from './tile.js';

export interface MovementState {
  x: number;
  y: number;
  facing: Direction;
  /** Remaining click-to-move steps, next step first. */
  path: Point[];
}

export interface MoveInput {
  /** Direction held on the keyboard or arrow pad this tick, if any. */
  held: Direction | null;
  /** A new click-to-move path. Replaces the current one. */
  newPath?: Point[] | null;
}

export interface TickResult {
  state: MovementState;
  /** True when the player changed tile this tick. */
  moved: boolean;
}

/**
 * One movement tick. Pure: the server will run the same function later.
 * A held direction wins over a path and cancels it. A blocked step turns the player to face
 * it without moving and drops the path. A path step that is not next to the player is invalid
 * and also drops the path.
 */
export function tickMovement(
  state: MovementState,
  input: MoveInput,
  grid: CollisionGrid,
): TickResult {
  const path = input.held ? [] : (input.newPath ?? state.path);
  const next = path[0];
  const dir = input.held ?? (next ? directionBetween(state, next) : null);

  if (!dir) return { state: { ...state, path: [] }, moved: false };

  const d = directionDelta(dir);
  const x = state.x + d.x;
  const y = state.y + d.y;
  if (grid.isBlocked(x, y)) return { state: { ...state, facing: dir, path: [] }, moved: false };
  return { state: { x, y, facing: dir, path: path.slice(1) }, moved: true };
}
