import { describe, expect, it } from 'vitest';
import { chunkKey, chunkOf, inInterest, interestChunks } from './interest.js';

describe('chunks', () => {
  it('maps tiles to chunks, with the edge tile in the next chunk', () => {
    expect(chunkOf({ x: 0, y: 0 }, 16)).toEqual({ x: 0, y: 0 });
    expect(chunkOf({ x: 15, y: 15 }, 16)).toEqual({ x: 0, y: 0 });
    expect(chunkOf({ x: 16, y: 31 }, 16)).toEqual({ x: 1, y: 1 });
    expect(chunkOf({ x: 9, y: 9 }, 4)).toEqual({ x: 2, y: 2 });
  });

  it('gives each chunk its own key', () => {
    const keys = new Set<number>();
    for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) keys.add(chunkKey({ x, y }));
    expect(keys.size).toBe(400);
  });

  it('lists 9 chunks in the middle and 4 in the corner of the map', () => {
    expect(interestChunks({ x: 3, y: 3 })).toHaveLength(9);
    expect(interestChunks({ x: 0, y: 0 })).toHaveLength(4);
  });

  it('sees neighbours (corners too) but not two chunks away', () => {
    const me = { x: 20, y: 20 }; // chunk (1,1)
    expect(inInterest(me, { x: 0, y: 0 }, 16)).toBe(true); // chunk (0,0), corner
    expect(inInterest(me, { x: 47, y: 47 }, 16)).toBe(true); // chunk (2,2), corner
    expect(inInterest(me, { x: 48, y: 20 }, 16)).toBe(false); // chunk (3,1)
    expect(inInterest(me, { x: 20, y: 48 }, 16)).toBe(false);
  });

  it('is not about distance: two tiles apart across a border are neighbours, 15 apart are too', () => {
    expect(inInterest({ x: 15, y: 0 }, { x: 16, y: 0 }, 16)).toBe(true);
    expect(inInterest({ x: 0, y: 0 }, { x: 31, y: 0 }, 16)).toBe(true);
    expect(inInterest({ x: 0, y: 0 }, { x: 32, y: 0 }, 16)).toBe(false);
  });
});
