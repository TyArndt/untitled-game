import type { Direction } from '@game/shared';

/** Held-direction tracker. The most recently pressed direction wins, so keys and pad can mix. */
export class DirectionStack {
  private held: Array<{ id: string; dir: Direction }> = [];

  press(id: string, dir: Direction): void {
    this.release(id);
    this.held.push({ id, dir });
  }

  release(id: string): void {
    this.held = this.held.filter((h) => h.id !== id);
  }

  clear(): void {
    this.held = [];
  }

  current(): Direction | null {
    return this.held.at(-1)?.dir ?? null;
  }
}
