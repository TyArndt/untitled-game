import { describe, expect, it } from 'vitest';
import { overlayPoints } from './path-points.js';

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
