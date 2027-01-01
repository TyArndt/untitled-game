import { describe, expect, it } from 'vitest';
import { TILE_SIZE } from './index.js';

describe('shared', () => {
  it('uses 32px tiles', () => {
    expect(TILE_SIZE).toBe(32);
  });
});
