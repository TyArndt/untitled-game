import type { Direction } from '@game/shared';
import type { Store } from './store.js';
import type { Profile } from './world.js';

export interface Identity {
  /** The character id. Stable across connections. Never shown to other players. */
  playerId: string;
  /** How others see this player. */
  profile: Profile;
  /** Where the character was last saved. The world checks it is still a walkable tile. */
  start?: { x: number; y: number; facing: Direction };
}

/**
 * Turns the token from the first WebSocket message into an identity, or null to refuse.
 * There are no guests: no valid token, no player.
 */
export type Authenticate = (token: string) => Promise<Identity | null>;

export const storeAuth =
  (store: Store): Authenticate =>
  async (token) => {
    const accountId = await store.accountForToken(token);
    if (!accountId) return null;
    const c = await store.characterOf(accountId);
    if (!c) return null; // must make a character first (POST /api/character)
    return {
      playerId: c.id,
      profile: { name: c.name, hair: c.hair, clothing: c.clothing },
      start: { x: c.x, y: c.y, facing: c.facing },
    };
  };
