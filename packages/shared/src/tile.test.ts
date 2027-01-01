import { describe, expect, it } from 'vitest';
import { TILE_SIZE, directionBetween, directionDelta, pixelToTile, tileToPixel } from './tile.js';

describe('tile math', () => {
  it('uses 32px tiles', () => {
    expect(TILE_SIZE).toBe(32);
  });

  it('converts tiles to pixels and back', () => {
    expect(tileToPixel({ x: 3, y: 2 })).toEqual({ x: 96, y: 64 });
    expect(pixelToTile({ x: 96, y: 64 })).toEqual({ x: 3, y: 2 });
    expect(pixelToTile({ x: 127, y: 95 })).toEqual({ x: 3, y: 2 });
    expect(pixelToTile({ x: -1, y: -32 })).toEqual({ x: -1, y: -1 });
  });

  it('finds the direction between adjacent tiles only', () => {
    expect(directionBetween({ x: 1, y: 1 }, { x: 2, y: 1 })).toBe('right');
    expect(directionBetween({ x: 1, y: 1 }, { x: 1, y: 0 })).toBe('up');
    expect(directionBetween({ x: 1, y: 1 }, { x: 2, y: 2 })).toBeNull();
    expect(directionBetween({ x: 1, y: 1 }, { x: 1, y: 1 })).toBeNull();
    expect(directionDelta('left')).toEqual({ x: -1, y: 0 });
  });
});
