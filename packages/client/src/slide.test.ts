import { describe, expect, it } from 'vitest';
import { Slide } from './slide.js';

describe('Slide', () => {
  it('stands still on the first tile', () => {
    const s = new Slide({ x: 2, y: 3 });
    expect(s.advance(16, 200, 32)).toEqual({ x: 64, y: 96, progress: 1 });
  });

  it('slides from the old tile to the new one over one tick', () => {
    const s = new Slide({ x: 2, y: 3 });
    s.apply({ x: 3, y: 3 }, 'right', true);
    expect(s.advance(100, 200, 32)).toMatchObject({ x: 80, y: 96, progress: 0.5 });
    expect(s.advance(100, 200, 32)).toMatchObject({ x: 96, y: 96, progress: 1 });
    expect(s.facing).toBe('right');
  });

  it('counts steps only for tile changes, so a turn in place does not advance the walk cycle', () => {
    const s = new Slide({ x: 0, y: 0 });
    s.apply({ x: 1, y: 0 }, 'right', true);
    s.apply({ x: 1, y: 0 }, 'up', false);
    expect(s.steps).toBe(1);
    expect(s.moving).toBe(false);
  });

  it('treats 1.5 ticks of silence as stopped, on the new tile', () => {
    const s = new Slide({ x: 0, y: 0 });
    s.apply({ x: 1, y: 0 }, 'right', true);
    s.advance(250, 200, 32);
    expect(s.moving).toBe(true);
    const end = s.advance(100, 200, 32); // 350 ms since the update: over 300
    expect(s.moving).toBe(false);
    expect(end).toMatchObject({ x: 32, progress: 1 });
  });

  it('keeps sliding smoothly when updates arrive every tick', () => {
    const s = new Slide({ x: 0, y: 0 });
    for (let i = 1; i <= 3; i++) {
      s.apply({ x: i, y: 0 }, 'right', true);
      expect(s.advance(0, 200, 32).x).toBe((i - 1) * 32);
      expect(s.advance(200, 200, 32).x).toBe(i * 32);
      expect(s.moving).toBe(true);
    }
  });

  it('reset jumps without sliding', () => {
    const s = new Slide({ x: 0, y: 0 });
    s.apply({ x: 1, y: 0 }, 'right', true);
    s.reset({ x: 9, y: 9 }, 'up');
    expect(s.advance(0, 200, 32)).toMatchObject({ x: 288, y: 288 });
    expect(s.moving).toBe(false);
  });
});
