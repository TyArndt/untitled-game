import { MAX_CHAT_LENGTH } from '@game/shared';

export interface ChatOptions {
  /** Local chat reaches players within this many tiles (Chebyshev distance). */
  localRadius: number;
  /** Chat and whisper messages per second each player may send, with a burst allowance. */
  ratePerSec: number;
  burst: number;
}

export const DEFAULT_CHAT: ChatOptions = { localRadius: 12, ratePerSec: 1, burst: 5 };

// Control characters, and the bidi and zero-width marks used to spoof or hide text.
const INVISIBLE = /[\p{Cc}\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/gu;

/**
 * Clean one chat message before anyone sees it: drop control and invisible characters, fold
 * runs of whitespace into one space, trim. Returns null when nothing readable is left.
 * The client never renders chat as HTML, so no escaping here.
 */
export function cleanChatText(raw: string): string | null {
  const text = raw.replace(INVISIBLE, '').replace(/\s+/gu, ' ').trim().slice(0, MAX_CHAT_LENGTH);
  return text.length > 0 ? text : null;
}
