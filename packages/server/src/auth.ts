import { randomInt, randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { HAIR_PALETTE } from '@game/shared';
import type { Profile } from './world.js';

export interface Identity {
  playerId: string;
  /** How others see this player. */
  profile: Profile;
}

/**
 * Auth hook. Called once for each WebSocket upgrade that passed the Origin check.
 * Return an identity to accept, or null to refuse the connection.
 * shortcut: every connection is an anonymous guest with a temporary name and hair colour.
 * Names are not unique (4 digits). Task 6 replaces this with account login (token in the first
 * message, never in the URL), a stable character id, and the name and hair the player chose.
 */
export type Authenticate = (req: IncomingMessage) => Promise<Identity | null> | Identity | null;

export const guestAuth: Authenticate = () => ({
  playerId: `guest-${randomUUID()}`,
  profile: {
    name: `Guest-${String(randomInt(10000)).padStart(4, '0')}`,
    hair: HAIR_PALETTE[randomInt(HAIR_PALETTE.length)] ?? HAIR_PALETTE[0],
  },
});
