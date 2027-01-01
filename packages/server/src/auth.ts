import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';

export interface Identity {
  playerId: string;
}

/**
 * Auth hook. Called once for each WebSocket upgrade that passed the Origin check.
 * Return an identity to accept, or null to refuse the connection.
 * shortcut: every connection is an anonymous guest. Task 6 replaces this with account login
 * (token in the first message, never in the URL) and a stable character id.
 */
export type Authenticate = (req: IncomingMessage) => Promise<Identity | null> | Identity | null;

export const guestAuth: Authenticate = () => ({ playerId: `guest-${randomUUID()}` });
