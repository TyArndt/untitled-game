import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildCollisionGrid } from './collision.js';
import { findPath } from './pathfinding.js';
import { gidToTileId, parseTiledMap, parseTileset, tileSourceRect } from './tiled.js';

const dir = new URL('../../../assets/placeholder/', import.meta.url);
const read = (f: string): unknown => JSON.parse(readFileSync(new URL(f, dir), 'utf8'));

describe('tileset', () => {
  // The art grows over time, so the tile count comes from the file itself, not a fixed number.
  const raw = read('tileset.tsj') as { tilecount: number; columns: number };
  const ts = parseTileset(raw);
  const last = raw.tilecount - 1;
  const step = 32 + 2; // tile size plus spacing

  it('reads the placeholder tileset', () => {
    expect(ts).toMatchObject({
      tileWidth: 32,
      margin: 1,
      spacing: 2,
      columns: raw.columns,
      tileCount: raw.tilecount,
    });
    expect(ts.tileCount).toBeGreaterThanOrEqual(32);
  });

  it('cuts the inner tile rectangle', () => {
    expect(tileSourceRect(ts, 0)).toEqual({ x: 1, y: 1, width: 32, height: 32 });
    expect(tileSourceRect(ts, 9)).toEqual({ x: 35, y: 35, width: 32, height: 32 });
    expect(tileSourceRect(ts, last)).toEqual({
      x: 1 + (last % raw.columns) * step,
      y: 1 + Math.floor(last / raw.columns) * step,
      width: 32,
      height: 32,
    });
    expect(() => tileSourceRect(ts, raw.tilecount)).toThrow();
  });

  it('rejects bad input', () => {
    expect(() => parseTileset({})).toThrow(/image/);
    expect(() => parseTileset(null)).toThrow();
  });
});

describe('sample map', () => {
  const map = parseTiledMap(read('sample_map.tmj'));

  it('has the four layers in order, collision as rectangles', () => {
    expect(map).toMatchObject({ width: 20, height: 15, tileWidth: 32, firstGid: 1 });
    expect(map.tileLayers.map((l) => l.name)).toEqual(['ground', 'decoration', 'overhead']);
    expect(map.collision).toHaveLength(18);
  });

  it('blocks the documented rectangle and leaves open ground', () => {
    const grid = buildCollisionGrid(map.width, map.height, map.collision);
    for (let x = 13; x <= 17; x++)
      for (let y = 3; y <= 6; y++) expect(grid.isBlocked(x, y)).toBe(true);
    const open = findPath(grid, { x: 0, y: 0 }, { x: 10, y: 10 });
    expect(open).not.toBeNull();
  });

  it('reads NPC placements from the npcs layer', () => {
    expect(map.npcs.map((n) => n.sprite)).toEqual([
      'shopkeeper',
      'quest_giver',
      'trainer',
      'villager',
    ]);
    expect(map.npcs[0]).toEqual({ name: 'shopkeeper', sprite: 'shopkeeper', x: 8, y: 8 });
    expect(map.collision).toHaveLength(18); // NPC objects are not collision
  });

  it('rejects an NPC with a bad sprite id', () => {
    const bad = JSON.parse(JSON.stringify(read('sample_map.tmj'))) as {
      layers: { objects?: { type: string; properties?: { value: string }[] }[] }[];
    };
    bad.layers[4]!.objects![0]!.properties![0]!.value = '../x';
    expect(() => parseTiledMap(bad)).toThrow(/sprite/);
  });

  it('maps GIDs to tile ids and ignores flip flags', () => {
    expect(gidToTileId(0)).toBe(-1);
    expect(gidToTileId(1)).toBe(0);
    expect(gidToTileId(18)).toBe(17);
    expect(gidToTileId(0x80000000 + 18)).toBe(17);
  });

  it('rejects malformed maps', () => {
    expect(() => parseTiledMap({ orientation: 'isometric' })).toThrow(/orthogonal/);
    const bad = JSON.parse(JSON.stringify(read('sample_map.tmj'))) as {
      layers: { data?: number[] }[];
    };
    bad.layers[0]!.data = [1, 2, 3];
    expect(() => parseTiledMap(bad)).toThrow(/ground/);
  });
});
