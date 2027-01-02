import { z } from 'zod';
import { CLOTHING_PALETTE, HAIR_PALETTE } from './appearance.js';

/**
 * Account and character rules shared by the server (which enforces them) and the client
 * (which only uses them to give quick feedback). GDD 4, 15. Minimal data: no real names.
 */

export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;
export const MIN_PASSWORD_LENGTH = 10;
/** Longest password accepted. Bounds the work argon2id does for one request. */
export const MAX_PASSWORD_LENGTH = 128;
/** Character names: a letter first, then letters, digits, spaces, `_` or `-`. Shown to others. */
export const CHARACTER_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9_ -]{2,15}$/;

const username = z.string().regex(USERNAME_PATTERN, 'Use 3 to 20 letters, digits or _');
const password = z.string().min(MIN_PASSWORD_LENGTH).max(MAX_PASSWORD_LENGTH);

export const registerSchema = z.strictObject({
  username,
  password,
  /** Kept for a later password reset. Nothing is sent to it yet. */
  email: z.email().max(254),
  /** The 13+ age gate checkbox. Must be exactly true. */
  ageConfirmed: z.literal(true),
});
export type RegisterRequest = z.infer<typeof registerSchema>;

export const loginSchema = z.strictObject({ username, password });
export type LoginRequest = z.infer<typeof loginSchema>;

export const createCharacterSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .regex(
      CHARACTER_NAME_PATTERN,
      'Use 3 to 16 letters, digits, spaces, _ or -, starting with a letter',
    ),
  hair: z
    .number()
    .int()
    .refine((c) => (HAIR_PALETTE as readonly number[]).includes(c), 'unknown hair colour'),
  clothing: z
    .number()
    .int()
    .refine((c) => (CLOTHING_PALETTE as readonly number[]).includes(c), 'unknown clothing colour'),
});
export type CreateCharacterRequest = z.infer<typeof createCharacterSchema>;

/** What the account endpoints answer. The token is opaque: send it in the first WebSocket message. */
export interface SessionResponse {
  token: string;
  /** The character this account owns, or null before the first one is made. */
  character: { name: string; hair: number; clothing: number } | null;
}
