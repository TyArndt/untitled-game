import type { Direction } from '@game/shared';

/**
 * Turns "this direction is held" into hold messages. A press is sent as a `step` elsewhere.
 * A hold is reported only once the same direction has stayed down for `delayMs`, so a tap
 * never becomes a hold, whatever the network does to the release.
 */
export class HoldIntent {
  private dir: Direction | null = null;
  private since = 0;
  private sent = false;

  constructor(private delayMs: number) {}

  /** A new connection knows nothing about the old hold. */
  reset(delayMs: number): void {
    this.delayMs = delayMs;
    this.dir = null;
    this.sent = false;
  }

  /** Call every frame with the held direction. Returns a `hold` to send, or undefined. */
  update(held: Direction | null, now: number): { dir: Direction | null } | undefined {
    if (held === null) {
      const wasSent = this.sent;
      this.dir = null;
      this.sent = false;
      return wasSent ? { dir: null } : undefined;
    }
    if (held !== this.dir) {
      this.dir = held;
      this.since = now;
      return this.sent ? { dir: held } : undefined; // changed direction while already walking
    }
    if (!this.sent && now - this.since >= this.delayMs) {
      this.sent = true;
      return { dir: held };
    }
    return undefined;
  }
}
