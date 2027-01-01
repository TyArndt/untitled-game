import { describe, expect, it } from 'vitest';
import { CollisionGrid } from './collision.js';
import { findPath } from './pathfinding.js';

function gridFrom(rows: string[]): CollisionGrid {
  const grid = new CollisionGrid(rows[0]!.length, rows.length);
  rows.forEach((row, y) => [...row].forEach((c, x) => c === '#' && grid.setBlocked(x, y)));
  return grid;
}

describe('findPath', () => {
  it('returns a straight path', () => {
    const grid = gridFrom(['.....']);
    expect(findPath(grid, { x: 0, y: 0 }, { x: 3, y: 0 })).toEqual([
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 3, y: 0 },
    ]);
  });

  it('goes around walls with the shortest route', () => {
    const grid = gridFrom(['.#...', '.#.#.', '...#.']);
    const path = findPath(grid, { x: 0, y: 0 }, { x: 4, y: 0 });
    expect(path).not.toBeNull();
    for (const p of path!) expect(grid.isBlocked(p.x, p.y)).toBe(false);
    expect(path).toHaveLength(8);
  });

  it('is deterministic', () => {
    const grid = gridFrom(['....', '....', '....']);
    const a = findPath(grid, { x: 0, y: 0 }, { x: 3, y: 2 });
    const b = findPath(grid, { x: 0, y: 0 }, { x: 3, y: 2 });
    expect(a).toEqual(b);
    expect(a).toHaveLength(5);
  });

  it('returns an empty path when already there', () => {
    expect(findPath(gridFrom(['..']), { x: 1, y: 0 }, { x: 1, y: 0 })).toEqual([]);
  });

  it('returns null for a blocked goal, a walled-in goal and an outside goal', () => {
    const grid = gridFrom(['.#.', '.#.', '.#.']);
    expect(findPath(grid, { x: 0, y: 0 }, { x: 1, y: 0 })).toBeNull();
    expect(findPath(grid, { x: 0, y: 0 }, { x: 2, y: 0 })).toBeNull();
    expect(findPath(grid, { x: 0, y: 0 }, { x: 9, y: 9 })).toBeNull();
  });

  it('gives up after maxNodes', () => {
    const grid = gridFrom(['..........']);
    expect(findPath(grid, { x: 0, y: 0 }, { x: 9, y: 0 }, { maxNodes: 3 })).toBeNull();
  });
});
