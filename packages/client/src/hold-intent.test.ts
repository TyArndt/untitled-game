import { describe, expect, it } from 'vitest';
import { HoldIntent } from './hold-intent.js';

describe('HoldIntent', () => {
  it('sends nothing for a tap shorter than the delay', () => {
    const h = new HoldIntent(250);
    expect(h.update('up', 0)).toBeUndefined();
    expect(h.update('up', 190)).toBeUndefined();
    expect(h.update(null, 200)).toBeUndefined(); // release: nothing to cancel
  });

  it('sends one hold after the delay, then a release', () => {
    const h = new HoldIntent(250);
    h.update('up', 0);
    expect(h.update('up', 249)).toBeUndefined();
    expect(h.update('up', 250)).toEqual({ dir: 'up' });
    expect(h.update('up', 400)).toBeUndefined(); // not repeated
    expect(h.update(null, 500)).toEqual({ dir: null });
    expect(h.update(null, 516)).toBeUndefined();
  });

  it('follows a direction change while walking, and restarts the wait when not', () => {
    const h = new HoldIntent(250);
    h.update('up', 0);
    h.update('up', 250);
    expect(h.update('left', 300)).toEqual({ dir: 'left' });
    const t = new HoldIntent(250);
    t.update('up', 0);
    expect(t.update('left', 100)).toBeUndefined();
    expect(t.update('left', 340)).toBeUndefined(); // 240 ms since the change
    expect(t.update('left', 350)).toEqual({ dir: 'left' });
  });

  it('forgets a hold on reset', () => {
    const h = new HoldIntent(250);
    h.update('up', 0);
    h.update('up', 250);
    h.reset(250);
    expect(h.update(null, 300)).toBeUndefined();
  });
});
