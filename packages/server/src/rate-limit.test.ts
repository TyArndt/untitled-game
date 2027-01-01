import { describe, expect, it } from 'vitest';
import { RateLimiter } from './rate-limit.js';

describe('RateLimiter', () => {
  it('allows a burst, then refills over time', () => {
    let now = 0;
    const limiter = new RateLimiter(10, 3, () => now);
    expect([limiter.take(), limiter.take(), limiter.take(), limiter.take()]).toEqual([
      true,
      true,
      true,
      false,
    ]);
    now = 100; // 10 per second: one token back after 100 ms
    expect(limiter.take()).toBe(true);
    expect(limiter.take()).toBe(false);
  });

  it('never stores more than the burst', () => {
    let now = 0;
    const limiter = new RateLimiter(10, 2, () => now);
    now = 60_000;
    expect([limiter.take(), limiter.take(), limiter.take()]).toEqual([true, true, false]);
  });
});
