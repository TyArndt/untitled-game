import { describe, expect, it } from 'vitest';
import { nextDestination, overlayPoints } from './path-points.js';

const a = { x: 3, y: 2 };
const b = { x: 5, y: 2 };
const idle = { held: false, newPath: null, pathLeft: 0, moved: false };

describe('nextDestination', () => {
  it('sets the destination from a new path and replaces the old one', () => {
    expect(nextDestination(null, { ...idle, newPath: [{ x: 4, y: 2 }, b], pathLeft: 2 })).toEqual(
      b,
    );
    expect(nextDestination(a, { ...idle, newPath: [{ x: 1, y: 1 }], pathLeft: 1 })).toEqual({
      x: 1,
      y: 1,
    });
  });

  it('keeps it while walking and through the last step', () => {
    expect(nextDestination(b, { ...idle, pathLeft: 2, moved: true })).toEqual(b);
    expect(nextDestination(b, { ...idle, pathLeft: 0, moved: true })).toEqual(b);
  });

  it('clears on arrival, a dropped path, an empty new path, or a held key', () => {
    expect(nextDestination(b, idle)).toBeNull();
    expect(nextDestination(b, { ...idle, newPath: [] })).toBeNull();
    expect(nextDestination(b, { ...idle, held: true, pathLeft: 0, moved: true })).toBeNull();
  });
});

describe('overlayPoints', () => {
  it('goes from the drawn player through tile centres', () => {
    const pts = overlayPoints({ x: 64, y: 32 }, { x: 3, y: 1 }, [{ x: 4, y: 1 }], 32);
    expect(pts).toEqual([
      { x: 80, y: 48 },
      { x: 112, y: 48 },
      { x: 144, y: 48 },
    ]);
  });
});
