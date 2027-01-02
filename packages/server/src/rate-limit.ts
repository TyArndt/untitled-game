/** Token bucket: `perSec` tokens refill each second, up to `burst`. One per connection. */
export class RateLimiter {
  private tokens: number;
  private last: number;

  constructor(
    private readonly perSec: number,
    private readonly burst: number,
    private readonly now: () => number = Date.now,
  ) {
    this.tokens = burst;
    this.last = now();
  }

  /** True when the message may pass. */
  take(): boolean {
    const t = this.now();
    this.tokens = Math.min(this.burst, this.tokens + ((t - this.last) / 1000) * this.perSec);
    this.last = t;
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
}

/**
 * One token bucket per key (an IP or a username), for the login and register endpoints.
 * shortcut: in memory, so limits reset on restart and are per server process. Use the database
 * or a shared store if the game ever runs more than one server process.
 */
export class KeyedLimiter {
  private readonly buckets = new Map<string, { limiter: RateLimiter; last: number }>();

  constructor(
    private readonly perSec: number,
    private readonly burst: number,
    private readonly now: () => number = Date.now,
    /** Idle buckets older than this are dropped, so the map cannot grow without bound. */
    private readonly idleMs = 10 * 60_000,
    private readonly maxKeys = 10_000,
  ) {}

  take(key: string): boolean {
    const t = this.now();
    if (this.buckets.size >= this.maxKeys) {
      for (const [k, b] of this.buckets) if (t - b.last > this.idleMs) this.buckets.delete(k);
      // Still full of recent keys: refuse new ones rather than grow. Known keys keep working.
      if (this.buckets.size >= this.maxKeys && !this.buckets.has(key)) return false;
    }
    let b = this.buckets.get(key);
    if (!b)
      this.buckets.set(
        key,
        (b = { limiter: new RateLimiter(this.perSec, this.burst, this.now), last: t }),
      );
    b.last = t;
    return b.limiter.take();
  }
}
