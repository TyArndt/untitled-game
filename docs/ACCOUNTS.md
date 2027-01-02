# Accounts, characters and persistence

Task 6. Design rules are in GDD sections 4, 13 and 15, and the decision log (section 16). Code: `packages/server/src/{api,auth,store,db,password}.ts`, `packages/server/migrations/`, `packages/shared/src/accounts.ts`, `packages/client/src/{api,screens}.ts`.

## Flow

1. The player signs up (`POST /api/register`) or signs in (`POST /api/login`). The answer has a session `token` and the character, or `null`.
2. With no character, the player picks name, hair and clothing (`POST /api/character`). One per account.
3. The client opens `/ws` and sends `{ "type": "auth", "token": "..." }` as its first message. The server answers with `welcome` at the saved tile.
4. Position and facing are saved every `SAVE_INTERVAL_MS` (15 s, only when changed), when the player disconnects, and when the server stops. A reconnect resumes there.
5. `POST /api/logout` deletes the token.

There are no guests.

## HTTP endpoints

All bodies are JSON. Every `POST` needs an `Origin` listed in `ALLOWED_ORIGINS` (else 403). Tokens go in `Authorization: Bearer <token>`, never in a cookie or URL. Errors look like `{ "error": "<code>" }`.

| Endpoint                | Body                                                   | Answer                                                                                              |
| ----------------------- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| `POST /api/register`    | `username`, `password`, `email`, `ageConfirmed: true`  | 201 `{ token, character: null }`. 409 `username_taken`.                                             |
| `POST /api/login`       | `username`, `password`                                 | 200 `{ token, character }`. 401 `bad_login` (same for a wrong password and an unknown user).        |
| `POST /api/logout`      | none, with token                                       | 204. The token stops working.                                                                       |
| `GET /api/me`           | none, with token                                       | 200 `{ character }`. 401 when the token is unknown or expired.                                      |
| `POST /api/character`   | `name`, `hair`, `clothing`, with token                 | 201 `{ character }`. 409 `has_character` or `name_taken` (ignoring case). 400 `invalid_request`.    |

Other codes: 400 `invalid_request` (failed validation, unknown field), 429 `rate_limited`, 401 `unauthorized`, 500 `server_error` (no details are sent).

Rules (`packages/shared/src/accounts.ts`): username 3 to 20 of `A-Za-z0-9_`; password 10 to 128 characters; email valid, up to 254, kept for a later password reset (nothing is sent to it yet); age gate `ageConfirmed` must be `true` (13 or older); character name 3 to 16, starts with a letter, then letters, digits, space, `_` or `-`; hair from `HAIR_PALETTE`; clothing from `CLOTHING_PALETTE`. Usernames and character names are unique ignoring case.

## Security

- Passwords: argon2id (`node:crypto`, 19 MiB, 2 passes), random salt per password. A login for an unknown name does the same work, so timing does not show which names exist.
- Tokens: 32 random bytes, hex. Only the SHA-256 is stored. Expire after `SESSION_TTL_DAYS`. A login on the same character closes the older connection (code 4409).
- Rate limits on register and login: `AUTH_IP_PER_MIN` per IP and `AUTH_USER_PER_MIN` per username (in memory, per server process). Request bodies are capped at 4 KB.
- SQL is always parameterised. The client shows server text only with `textContent`.
- The client keeps the token in `localStorage` so a reload stays signed in. See the shortcut note in `packages/client/src/api.ts`.

## Database

PostgreSQL with `pg` and plain SQL files in `packages/server/migrations/` (`NNN_name.sql`, run in order, each in a transaction, recorded in `schema_migrations`, guarded by an advisory lock). The server applies pending ones at start. To run them by hand: `pnpm migrate` (needs `DATABASE_URL`).

Tables (`001_accounts.sql`): `accounts`, `sessions`, `characters` (one per account; `zone_id`, `x`, `y`, `facing`), `idempotency_keys`.

For Task 10 and later, `packages/server/src/db.ts` has `withTransaction(db, fn)` and `runOnce(db, accountId, key, fn)`. `runOnce` runs an item or currency action once per key, in the same transaction as the key, and returns the stored result on a repeat.

## Tests

`pnpm --filter @game/server test`. `accounts.test.ts` runs against a separate database (`game_test`, see `TEST_DATABASE_URL` in `docs/CONFIG.md`), so PostgreSQL must be running (`docker compose up -d postgres`).
