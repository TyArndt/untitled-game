import { DIRECTIONS } from '@game/shared';
import { Container, Sprite } from 'pixi.js';
import type { World } from './assets.js';

/** Idle pose: facing down, middle walk column (same as PlayerSprite's idle). */
const IDLE_ROW = DIRECTIONS.indexOf('down');
const IDLE_COL = 1;

/** Draw every NPC the map places. They stand still and sort by y with the players. */
export function addNpcs(world: World, characters: Container): void {
  const { map, npcSheets } = world;
  for (const npc of map.npcs) {
    const texture = npcSheets.get(npc.sprite)?.[IDLE_ROW]?.[IDLE_COL];
    if (!texture) continue;
    const sprite = new Sprite(texture);
    sprite.label = `npc:${npc.name}`;
    sprite.position.set(npc.x * map.tileWidth, npc.y * map.tileHeight);
    sprite.zIndex = sprite.y;
    characters.addChild(sprite);
  }
}
