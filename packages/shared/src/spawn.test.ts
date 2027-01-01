import { describe, expect, it } from 'vitest';
import { CollisionGrid } from './collision.js';
import { findSpawn } from './spawn.js';

describe('findSpawn', () => {
  it('picks the map center when it is free', () => {
    expect(findSpawn(new CollisionGrid(5, 5))).toEqual({ x: 2, y: 2 });
  });

  it('picks the closest free tile when the center is blocked', () => {
    const grid = new CollisionGrid(5, 5);
    grid.setBlocked(2, 2);
    const p = findSpawn(grid);
    expect(Math.abs(p.x - 2) + Math.abs(p.y - 2)).toBe(1);
  });
});
