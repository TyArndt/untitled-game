import { chunkKey, chunkOf, interestChunks, type Point } from '@game/shared';

/**
 * Buckets things by chunk, so "who is near me" looks at 9 buckets and not at every player.
 * Knows nothing about players or sockets: an item only needs a tile position.
 */
export class InterestGrid<T extends Point> {
  private readonly buckets = new Map<number, Set<T>>();
  private readonly keyOf = new Map<T, number>();

  constructor(readonly chunkSize: number) {}

  add(item: T): void {
    const key = chunkKey(chunkOf(item, this.chunkSize));
    this.keyOf.set(item, key);
    this.bucket(key).add(item);
  }

  remove(item: T): void {
    const key = this.keyOf.get(item);
    if (key === undefined) return;
    this.keyOf.delete(item);
    this.buckets.get(key)?.delete(item);
    if (this.buckets.get(key)?.size === 0) this.buckets.delete(key);
  }

  /** Call after the item's tile changed. Cheap when it stayed in the same chunk. */
  update(item: T): void {
    const key = chunkKey(chunkOf(item, this.chunkSize));
    if (this.keyOf.get(item) === key) return;
    this.remove(item);
    this.add(item);
  }

  /** Everything in the chunk of `at` and the 8 around it, including the item at `at` itself. */
  near(at: Point): T[] {
    const out: T[] = [];
    for (const chunk of interestChunks(chunkOf(at, this.chunkSize))) {
      const bucket = this.buckets.get(chunkKey(chunk));
      if (bucket) out.push(...bucket);
    }
    return out;
  }

  private bucket(key: number): Set<T> {
    let b = this.buckets.get(key);
    if (!b) this.buckets.set(key, (b = new Set()));
    return b;
  }
}
