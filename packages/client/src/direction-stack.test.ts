import { describe, expect, it } from 'vitest';
import { DirectionStack } from './direction-stack.js';

describe('DirectionStack', () => {
  it('returns the latest pressed direction and falls back on release', () => {
    const s = new DirectionStack();
    expect(s.current()).toBeNull();
    s.press('KeyW', 'up');
    s.press('KeyD', 'right');
    expect(s.current()).toBe('right');
    s.release('KeyD');
    expect(s.current()).toBe('up');
    s.release('KeyW');
    expect(s.current()).toBeNull();
  });

  it('ignores key repeat and clears', () => {
    const s = new DirectionStack();
    s.press('KeyW', 'up');
    s.press('KeyS', 'down');
    s.press('KeyW', 'up');
    expect(s.current()).toBe('up');
    s.clear();
    expect(s.current()).toBeNull();
  });
});
