import { describe, expect, it } from 'vitest';
import { buildCollisionGrid } from './collision.js';

describe('collision grid', () => {
  it('blocks the tiles a rectangle covers', () => {
    const grid = buildCollisionGrid(10, 10, [{ x: 64, y: 32, width: 64, height: 32 }]);
    expect(grid.isBlocked(2, 1)).toBe(true);
    expect(grid.isBlocked(3, 1)).toBe(true);
    expect(grid.isBlocked(4, 1)).toBe(false);
    expect(grid.isBlocked(2, 2)).toBe(false);
  });

  it('blocks partly covered tiles', () => {
    const grid = buildCollisionGrid(4, 4, [{ x: 16, y: 16, width: 32, height: 32 }]);
    expect(grid.isBlocked(0, 0)).toBe(true);
    expect(grid.isBlocked(1, 1)).toBe(true);
    expect(grid.isBlocked(2, 2)).toBe(false);
  });

  it('treats outside the map as blocked', () => {
    const grid = buildCollisionGrid(3, 3, []);
    expect(grid.isBlocked(-1, 0)).toBe(true);
    expect(grid.isBlocked(3, 0)).toBe(true);
    expect(grid.isBlocked(0, 3)).toBe(true);
    expect(grid.isBlocked(0.5, 0)).toBe(true);
    expect(grid.isBlocked(1, 1)).toBe(false);
  });
});
