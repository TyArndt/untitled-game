import {
  DIRECTIONS,
  gidToTileId,
  parseTiledMap,
  parseTileset,
  tileSourceRect,
  type Direction,
  type GameMap,
} from '@game/shared';
import { Assets, Rectangle, Texture } from 'pixi.js';
import { ASSET_BASE, MAP_FILE } from './config.js';

type Layer = 'body' | 'clothing' | 'hair' | 'weapon';

interface CharacterLayout {
  directions: Record<Direction, { order: Layer[] }>;
}

export interface World {
  map: GameMap;
  /** Tile textures by tile id. GID = id + firstGid. */
  tiles: Texture[];
  /** Player sheets as [row][col] frames, rows in DIRECTIONS order. */
  body: Texture[][];
  /** NPC sheets by sprite id, each as [row][col] frames like `body`. */
  npcSheets: Map<string, Texture[][]>;
  clothing: Texture[][];
  hair: Texture[][];
  layout: CharacterLayout;
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

async function loadTexture(url: string): Promise<Texture> {
  const tex = await Assets.load<Texture>(url);
  tex.source.scaleMode = 'nearest';
  return tex;
}

/** Cut a 3-column walk sheet (rows = DIRECTIONS) into frames. */
function cutSheet(tex: Texture, frame: number): Texture[][] {
  return DIRECTIONS.map((_, row) =>
    [0, 1, 2].map(
      (col) =>
        new Texture({
          source: tex.source,
          frame: new Rectangle(col * frame, row * frame, frame, frame),
        }),
    ),
  );
}

export function tileAt(world: World, gid: number): Texture | null {
  const id = gidToTileId(gid, world.map.firstGid);
  return id < 0 ? null : (world.tiles[id] ?? null);
}

/** Load the map, its tileset and the player art. Everything comes from data files. */
export async function loadWorld(): Promise<World> {
  const mapUrl = new URL(MAP_FILE, new URL(ASSET_BASE, location.href));
  const map = parseTiledMap(await fetchJson(mapUrl.href));
  const tsUrl = new URL(map.tilesetSource, mapUrl);
  const tileset = parseTileset(await fetchJson(tsUrl.href));

  const [sheet, body, clothing, hair, layout] = await Promise.all([
    loadTexture(new URL(tileset.image, tsUrl).href),
    loadTexture(new URL('player_body.png', mapUrl).href),
    loadTexture(new URL('player_clothing.png', mapUrl).href),
    loadTexture(new URL('player_hair.png', mapUrl).href),
    fetchJson(new URL('weapons_layout.json', mapUrl).href) as Promise<CharacterLayout>,
  ]);

  // One sheet per distinct sprite id the map names. The parser limits ids to [a-z0-9_].
  const npcSheets = new Map<string, Texture[][]>();
  await Promise.all(
    [...new Set(map.npcs.map((n) => n.sprite))].map(async (id) => {
      const tex = await loadTexture(new URL(`npc_${id}.png`, mapUrl).href);
      npcSheets.set(id, cutSheet(tex, map.tileWidth));
    }),
  );

  const tiles: Texture[] = [];
  for (let id = 0; id < tileset.tileCount; id++) {
    const r = tileSourceRect(tileset, id);
    tiles.push(
      new Texture({ source: sheet.source, frame: new Rectangle(r.x, r.y, r.width, r.height) }),
    );
  }

  return {
    map,
    tiles,
    body: cutSheet(body, map.tileWidth),
    npcSheets,
    clothing: cutSheet(clothing, map.tileWidth),
    hair: cutSheet(hair, map.tileWidth),
    layout,
  };
}
