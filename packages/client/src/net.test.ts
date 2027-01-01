import { describe, expect, it } from 'vitest';
import { backoffMs } from './net.js';

describe('backoffMs', () => {
  it('doubles up to the cap', () => {
    const full = () => 1; // no jitter reduction
    expect([0, 1, 2, 3, 4, 5, 6, 9].map((n) => backoffMs(n, full))).toEqual([
      500, 1000, 2000, 4000, 8000, 10000, 10000, 10000,
    ]);
  });

  it('jitters between half and all of the delay', () => {
    expect(backoffMs(2, () => 0)).toBe(1000);
    expect(backoffMs(2, () => 0.5)).toBe(1500);
  });
});
