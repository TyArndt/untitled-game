import type { Point } from './tile.js';

/** Tiles per chunk side (GDD 13: about 16). The server setting `CHUNK_SIZE` can change it. */
export const DEFAULT_CHUNK_SIZE = 16;

/** Chunk that holds a tile. */
export function chunkOf(tile: Point, chunkSize: number): Point {
  return { x: Math.floor(tile.x / chunkSize), y: Math.floor(tile.y / chunkSize) };
}

/**
 * One number for a chunk, for use as a Map key. Chunk coordinates stay below 1024, because tile
 * coordinates are capped at 4095 and a chunk is at least 4 tiles wide.
 */
export function chunkKey(chunk: Point): number {
  return chunk.y * 1024 + chunk.x;
}

/** The chunk and its 8 neighbours that exist (no negative coordinates). */
export function interestChunks(chunk: Point): Point[] {
  const out: Point[] = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const x = chunk.x + dx;
      const y = chunk.y + dy;
      if (x >= 0 && y >= 0) out.push({ x, y });
    }
  }
  return out;
}

/** True when two tiles are in the same chunk or in chunks next to each other (corners count). */
export function inInterest(a: Point, b: Point, chunkSize: number): boolean {
  const ca = chunkOf(a, chunkSize);
  const cb = chunkOf(b, chunkSize);
  return Math.abs(ca.x - cb.x) <= 1 && Math.abs(ca.y - cb.y) <= 1;
}
