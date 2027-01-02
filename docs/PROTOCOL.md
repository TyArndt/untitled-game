# WebSocket protocol

Source of truth: `packages/shared/src/protocol.ts` (zod schemas). Both the server and the client parse with these schemas, so a message that does not match is dropped.

The client sends **intents** (what the player wants). It never sends a position. The server decides, moves the player on its tick and sends the result.

## Connection

| Item         | Value                                                                                                                                                         |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| URL          | `/ws` on the client port. Vite proxies it to the server (`SERVER_URL`).                                                                                       |
| Format       | One JSON object per text frame. Binary frames are dropped.                                                                                                    |
| `Origin`     | Required, and must be listed in `ALLOWED_ORIGINS`. Otherwise HTTP 403.                                                                                        |
| Wrong path   | HTTP 404.                                                                                                                                                     |
| Auth         | The first message must be `auth` with the login token (never in the URL). No guests. A bad or missing token closes the connection with code 4401.              |
| Size cap     | `MAX_MESSAGE_BYTES` (default 1024). A bigger message closes the connection.                                                                                   |
| Rate limit   | `RATE_LIMIT_PER_SEC` (20) per second, burst `RATE_LIMIT_BURST` (40), for each connection. Extra messages are dropped.                                         |
| Bad messages | Dropped. After 200 dropped messages (invalid, binary or over the rate limit) the server closes with code 1008.                                                |
| Slow client  | More than `MAX_BUFFERED_BYTES` (65536) waiting to send: the server closes with code 1013.                                                                     |
| Heartbeat    | The server sends a WebSocket ping every `HEARTBEAT_MS` (15000). A connection silent since the last ping is closed. Browsers answer with a pong by themselves. |

Order: after the upgrade the client sends `auth` within `AUTH_TIMEOUT_MS` (5000), or the server closes with 4401. Anything else as the first message also closes with 4401. A second login on the same character closes the first connection with code 4409. After a good `auth` the server sends `welcome` first. Then it sends `state` messages about you and `delta` messages about the other players. The client shows _online_ after `welcome`. On a lost connection the client reconnects (500 ms doubling to 10 s, with jitter) and gets a new `welcome`. The character resumes at its last saved tile.

Every message is a strict object: an unknown field makes the message invalid. Limits, used below:

- `tile`: integer from 0 to 4095 (`MAX_TILE_COORD`). The server also checks the real map size.
- `dir`: one of `down`, `left`, `right`, `up`.
- `name`: string of 1 to 24 characters (`MAX_NAME_LENGTH`).
- `hair`, `clothing`: integer from 0 to 16777215 (0xffffff), an RGB color. A new character may only use the colours in `HAIR_PALETTE` and `CLOTHING_PALETTE`.
- `eid`: integer from 0 up. A short id the server gives a player for one connection. Never reused while the server runs, and not the account id.

## Client to server

First message on every connection: `auth` with `token` (64 lowercase hex characters, from `POST /api/login` or `/api/register`). Accounts and the HTTP endpoints are in [`docs/ACCOUNTS.md`](ACCOUNTS.md).

| `type`   | Fields                      | Meaning                                                                                                                                                                       |
| -------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `step`   | `dir`                       | One key or pad press. Always exactly one step, however long the press. The server queues at most 3 per tick (`MAX_QUEUED_STEPS`); more are dropped.                           |
| `hold`   | `dir` (direction or `null`) | The key is still down after `holdDelayMs`. The player walks one tile per tick until the next `hold`. `null` stops. The client sends it again when the held direction changes. |
| `moveTo` | `x`, `y` (tile)             | Click or tap a tile. The server plans the route (A\*). An unreachable, blocked or out-of-map tile gives no path and the player keeps what it was doing.                       |
| `chat`    | `channel` (`local` or `zone`), `text` | Say something. `local` reaches players within `CHAT_LOCAL_RADIUS` tiles. `zone` reaches everyone in the zone. The server sends the line back to you too. |
| `whisper` | `to` (display name), `text`             | Private message to one player. `to` is 1 to 24 characters, matched without regard to case. |

Order on each tick: one queued `step` first, else the held direction, else the `moveTo` route. A step or hold cancels the current route.

## Server to client

### `welcome`

Sent once, right after the connection opens.

| Field         | Type    | Limit                                                            |
| ------------- | ------- | ---------------------------------------------------------------- |
| `playerId`    | string  | 1 to 64 characters                                               |
| `tickRate`    | number  | 1 to 20. Ticks per second.                                       |
| `holdDelayMs` | integer | 0 to 5000. How long a key must stay down to count as a hold.     |
| `name`        | string  | Your character name (unique). |
| `hair`        | integer | Your hair color.                                                 |
| `clothing`    | integer | Your clothing color.                                             |
| `x`, `y`      | tile    | Last saved tile (the spawn tile if that is now blocked).                                                      |
| `facing`      | `dir`   | `down` at the start.                                             |

### `state`

Sent to that player only, after a tick when it moved, just stopped, turned, still has a route, or the destination changed. An idle player gets nothing.

| Field    | Type               | Limit                                                                        |
| -------- | ------------------ | ---------------------------------------------------------------------------- |
| `tick`   | integer            | 0 or more. Server tick count.                                                |
| `x`, `y` | tile               | Confirmed position.                                                          |
| `facing` | `dir`              |                                                                              |
| `moved`  | boolean            | True when the player changed tile this tick.                                 |
| `path`   | array of `{x, y}`  | At most 256 (`MAX_PATH_LENGTH`). Remaining confirmed route, next step first. |
| `dest`   | `{x, y}` or `null` | Last tile of the confirmed route.                                            |

### `delta`

What changed among the **other** players this client can see, for one tick. Sent after the tick, and only when something changed. It is never a full snapshot, and never about yourself. "Can see" means same chunk or one of the 8 around it (`CHUNK_SIZE` tiles per side, default 16). If more than `MAX_VISIBLE_PLAYERS` (default 100) are near, the nearest are kept.

| Field     | Type            | Limit                                                                                                                                  |
| --------- | --------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `tick`    | integer         | 0 or more. Server tick count.                                                                                                          |
| `spawn`   | array of player | At most 256 (`MAX_VISIBLE_PLAYERS` in shared). Players that came into view. Each has `id` (`eid`), `name`, `hair`, `clothing`, `x`, `y`, `facing`. |
| `move`    | array of move   | At most 256. Visible players that changed tile or facing. Each has `id`, `x`, `y`, `facing`.                                           |
| `despawn` | array of `eid`  | At most 256. Players that left view, or left the game.                                                                                 |

The client handles `despawn`, then `spawn`, then `move`. A `move` for an unknown `id` is ignored. After a reconnect the client forgets all others and the server tells it again (a new `welcome`, then `spawn`s). Players can share a tile.
### `chat`

A chat line. Sent to every player who hears it, and always back to the sender, so the client shows only what the server accepted.

| Field     | Type                        | Limit                                                                  |
| --------- | --------------------------- | ---------------------------------------------------------------------- |
| `channel` | `local`, `zone` or `whisper` | How it was sent.                                                       |
| `from`    | string                      | Sender display name, 1 to 24 characters.                               |
| `to`      | string, optional            | Whispers only: the receiver's display name. Absent on `local` and `zone`. |
| `text`    | string                      | 1 to 200 characters, already cleaned.                                  |

### `chatError`

Sent to the sender only, when the server refused its last `chat` or `whisper`. Nothing was delivered.

| Field    | Type   | Limit                                                                                                                                  |
| -------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `reason` | string | `rate_limited` (over `CHAT_RATE_PER_SEC` with `CHAT_BURST`), `empty` (nothing left after cleaning), `no_such_player` (no one online has that name), `ambiguous_name` (two or more do). |

### Chat rules

- Each player has its own chat limit, apart from the connection limit: `CHAT_RATE_PER_SEC` (default 1) with a burst of `CHAT_BURST` (5). It counts `chat` and `whisper` together, and it is checked before anything else.
- Cleaning: control characters and the invisible or direction-changing marks (zero-width, bidi) are removed, runs of white space become one space, the ends are trimmed. No text left gives `empty`.
- Local range is the larger of the x and y tile distance (square, not round), at most `CHAT_LOCAL_RADIUS` (default 12). It is not limited to chunks.
- A whisper to yourself is delivered once. Names are not unique, so a whisper to a name two players share gives `ambiguous_name`.
- The client shows chat as text, never as HTML. Its input: plain text is local, `/z text` is zone, `/w name text` is a whisper. A name with a space cannot be whispered, because the name ends at the first space.
- There is no mute, block or friends list yet (planned with Task 12).

## Parse helpers

`parseClientMessage(raw)` and `parseServerMessage(raw)` take a raw payload. They return the message, or `null` when it is not a string, not JSON, or does not match the schema.

## Change rule

When you add or change a message, edit `protocol.ts`, its test `protocol.test.ts` and this file in the same change.
