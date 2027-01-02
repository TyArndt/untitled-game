import { DEFAULT_TICK_RATE } from '@game/shared';

/** Shown until the server's welcome message gives the real rate. */
export const FALLBACK_TICK_MS = 1000 / DEFAULT_TICK_RATE;

/** The game server's WebSocket. Vite proxies /ws to the server (see vite.config.ts). */
export function wsUrl(loc: Location = location): string {
  return `${loc.protocol === 'https:' ? 'wss:' : 'ws:'}//${loc.host}/ws`;
}

/** Where the client finds the art and the map. Served from the repo's assets/ folder. */
export const ASSET_BASE = '/placeholder/';
export const MAP_FILE = 'sample_map.tmj';

/** Layers drawn above characters. Every other tile layer is drawn below them. */
export const OVERHEAD_LAYER = 'overhead';

/** Player hair colour (exact main colour, see docs/ART_PIPELINE.md 3.4). */
export const DEFAULT_HAIR_COLOR = 0xd9a441;

/** Player clothing colour, same tint rule as hair. The default matches the old blue tunic. */
export const DEFAULT_CLOTHING_COLOR = 0x4f9fe8;
