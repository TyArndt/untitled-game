import { DEFAULT_TICK_RATE } from '@game/shared';

/** Ticks per second. Override with VITE_TICK_RATE (for example in .env). Same model as the server. */
const fromEnv = Number(import.meta.env.VITE_TICK_RATE);
export const TICK_RATE = fromEnv >= 1 && fromEnv <= 20 ? fromEnv : DEFAULT_TICK_RATE;
export const TICK_MS = 1000 / TICK_RATE;

/** Where the client finds the art and the map. Served from the repo's assets/ folder. */
export const ASSET_BASE = '/placeholder/';
export const MAP_FILE = 'sample_map.tmj';

/** Layers drawn above characters. Every other tile layer is drawn below them. */
export const OVERHEAD_LAYER = 'overhead';

/** Player hair colour (exact main colour, see docs/ART_PIPELINE.md 3.4). */
export const DEFAULT_HAIR_COLOR = 0xd9a441;
