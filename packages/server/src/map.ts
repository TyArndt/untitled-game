import { readFile } from 'node:fs/promises';
import { buildCollisionGrid, parseTiledMap, type CollisionGrid } from '@game/shared';

/** The sample map in assets/. Same file the client loads. Works from src/ and dist/. */
const DEFAULT_MAP = new URL('../../../assets/placeholder/sample_map.tmj', import.meta.url);

export async function loadCollisionGrid(path?: string): Promise<CollisionGrid> {
  const map = parseTiledMap(JSON.parse(await readFile(path ?? DEFAULT_MAP, 'utf8')));
  return buildCollisionGrid(map.width, map.height, map.collision, map.tileWidth);
}
