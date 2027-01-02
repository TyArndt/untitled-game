import type { PixelRect } from './collision.js';

/** Tiled keeps flip flags in the top 3 bits of a GID. */
export const GID_MASK = 0x1fffffff;

/** Tile id for a GID (`gid - firstgid`), or -1 for an empty cell. Flip flags are ignored. */
export function gidToTileId(gid: number, firstGid = 1): number {
  const masked = gid & GID_MASK;
  return masked === 0 ? -1 : masked - firstGid;
}

export interface Tileset {
  image: string;
  tileWidth: number;
  tileHeight: number;
  margin: number;
  spacing: number;
  columns: number;
  tileCount: number;
}

export interface TileLayer {
  name: string;
  /** Row-major GIDs, `index = y * width + x`. */
  data: number[];
}

/** An NPC placed on an object layer (object `type` or `class` `npc`). */
export interface NpcPlacement {
  /** Object name. */
  name: string;
  /** Sprite id from the object's `sprite` property. The sheet is `npc_<sprite>.png`. */
  sprite: string;
  /** Tile position. */
  x: number;
  y: number;
}

/** Sprite ids become file names, so keep them to lowercase letters, digits and underscores. */
const SPRITE_ID = /^[a-z0-9_]+$/;

export interface GameMap {
  width: number;
  height: number;
  tileWidth: number;
  tileHeight: number;
  /** Tileset file, relative to the map file. */
  tilesetSource: string;
  firstGid: number;
  /** Tile layers in file order, bottom to top. */
  tileLayers: TileLayer[];
  /** Collision rectangles in pixels, from object layers. */
  collision: PixelRect[];
  /** NPC placements from object layers. */
  npcs: NpcPlacement[];
}

type Obj = Record<string, unknown>;

function obj(v: unknown, what: string): Obj {
  if (typeof v !== 'object' || v === null || Array.isArray(v))
    throw new Error(`${what}: expected an object`);
  return v as Obj;
}

function num(o: Obj, key: string, what: string, min = 0): number {
  const v = o[key];
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min) {
    throw new Error(`${what}: "${key}" must be a number >= ${min}`);
  }
  return v;
}

function str(o: Obj, key: string, what: string): string {
  const v = o[key];
  if (typeof v !== 'string' || v === '') throw new Error(`${what}: "${key}" must be a string`);
  return v;
}

/** Validate and read a Tiled tileset (.tsj). */
export function parseTileset(json: unknown): Tileset {
  const o = obj(json, 'tileset');
  return {
    image: str(o, 'image', 'tileset'),
    tileWidth: num(o, 'tilewidth', 'tileset', 1),
    tileHeight: num(o, 'tileheight', 'tileset', 1),
    margin: num(o, 'margin', 'tileset'),
    spacing: num(o, 'spacing', 'tileset'),
    columns: num(o, 'columns', 'tileset', 1),
    tileCount: num(o, 'tilecount', 'tileset', 1),
  };
}

/** Pixel rectangle of tile `id` inside the tileset image (the inner tile, not the extruded cell). */
export function tileSourceRect(ts: Tileset, id: number): PixelRect {
  if (!Number.isInteger(id) || id < 0 || id >= ts.tileCount)
    throw new Error(`tile id ${id} is out of range`);
  return {
    x: ts.margin + (id % ts.columns) * (ts.tileWidth + ts.spacing),
    y: ts.margin + Math.floor(id / ts.columns) * (ts.tileHeight + ts.spacing),
    width: ts.tileWidth,
    height: ts.tileHeight,
  };
}

/** Validate and read a Tiled map (.tmj). Only orthogonal, finite maps with one tileset. */
export function parseTiledMap(json: unknown): GameMap {
  const o = obj(json, 'map');
  if (o.orientation !== 'orthogonal') throw new Error('map: only orthogonal maps are supported');
  if (o.infinite === true) throw new Error('map: infinite maps are not supported');
  const width = num(o, 'width', 'map', 1);
  const height = num(o, 'height', 'map', 1);
  const tileWidth = num(o, 'tilewidth', 'map', 1);
  const tileHeight = num(o, 'tileheight', 'map', 1);

  if (!Array.isArray(o.tilesets) || o.tilesets.length !== 1) {
    throw new Error('map: exactly one tileset is supported');
  }
  const ts = obj(o.tilesets[0], 'map tileset');
  if (!Array.isArray(o.layers)) throw new Error('map: "layers" must be an array');

  const tileLayers: TileLayer[] = [];
  const collision: PixelRect[] = [];
  const npcs: NpcPlacement[] = [];
  for (const raw of o.layers) {
    const layer = obj(raw, 'map layer');
    const name = str(layer, 'name', 'map layer');
    if (layer.type === 'tilelayer') {
      const data = layer.data;
      if (
        !Array.isArray(data) ||
        data.length !== width * height ||
        !data.every((g) => typeof g === 'number' && Number.isInteger(g) && g >= 0)
      ) {
        throw new Error(`layer "${name}": "data" must hold ${width * height} GIDs`);
      }
      tileLayers.push({ name, data: data as number[] });
    } else if (layer.type === 'objectgroup' && Array.isArray(layer.objects)) {
      for (const rawObj of layer.objects) {
        const ob = obj(rawObj, `layer "${name}" object`);
        if (ob.type === 'npc' || ob.class === 'npc') {
          const what = `layer "${name}" npc`;
          const props = Array.isArray(ob.properties) ? ob.properties : [];
          const sprite = props
            .map((p) => obj(p, `${what} property`))
            .find((p) => p.name === 'sprite')?.value;
          if (typeof sprite !== 'string' || !SPRITE_ID.test(sprite)) {
            throw new Error(`${what}: "sprite" property must match ${SPRITE_ID}`);
          }
          const x = Math.floor(num(ob, 'x', what) / tileWidth);
          const y = Math.floor(num(ob, 'y', what) / tileHeight);
          if (x >= width || y >= height) throw new Error(`${what}: outside the map`);
          npcs.push({ name: str(ob, 'name', what), sprite, x, y });
          continue;
        }
        if (ob.type !== 'collision' && ob.class !== 'collision') continue;
        collision.push({
          x: num(ob, 'x', 'collision object', -Infinity),
          y: num(ob, 'y', 'collision object', -Infinity),
          width: num(ob, 'width', 'collision object'),
          height: num(ob, 'height', 'collision object'),
        });
      }
    }
  }

  return {
    width,
    height,
    tileWidth,
    tileHeight,
    tilesetSource: str(ts, 'source', 'map tileset'),
    firstGid: num(ts, 'firstgid', 'map tileset', 1),
    tileLayers,
    collision,
    npcs,
  };
}
