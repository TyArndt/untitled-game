/** Hair colours for guests. Picked from the placeholder art palette (`make_placeholder.py`). */
export const HAIR_PALETTE = [
  0x3b2f3f, // ink (near black)
  0x7e542b, // dark wood (brown)
  0xa9743c, // wood (light brown)
  0xd9a441, // gold (the old default)
  0xffe066, // yellow (blond)
  0xe8554e, // red
  0xff8fb8, // pink
  0x5b8fe0, // blue
  0x3fa85a, // green
  0xfffaf0, // white
] as const;

/** Longest display name the protocol accepts. */
export const MAX_NAME_LENGTH = 24;

/** Longest chat message the protocol accepts, in characters (after the server trims it). */
export const MAX_CHAT_LENGTH = 200;

/** The most other players one client can be told about. Also caps every delta list. */
export const MAX_VISIBLE_PLAYERS = 256;
