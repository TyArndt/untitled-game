# @game/server

Node WebSocket game server. It owns the truth: clients send intents, the server moves players on a fixed tick and sends back the result. Settings come from environment variables: see [`docs/CONFIG.md`](../../docs/CONFIG.md). Messages are described in [`docs/PROTOCOL.md`](../../docs/PROTOCOL.md).

Dependencies: `@game/shared`, `ws`, `zod`. Dev dependency: `tsx`.

## Run

| Script                             | What it does                                                            |
| ---------------------------------- | ----------------------------------------------------------------------- |
| `pnpm --filter @game/server dev`   | `tsx watch --conditions=source src/index.ts`. Docker Compose runs this. |
| `pnpm --filter @game/server build` | `tsc` into `dist/`.                                                     |
| `pnpm --filter @game/server start` | `node dist/index.js`.                                                   |
| `pnpm --filter @game/server test`  | `vitest run`.                                                           |

## What runs

1. `index.ts` loads the config, loads the map, creates the `World` and the app, and starts listening. `SIGINT` and `SIGTERM` stop it.
2. `GET /health` answers `{"status":"ok"}`. Any other HTTP path answers 404.
3. A WebSocket upgrade on `/ws` must pass, in order: path is `/ws` (else 404), `Origin` header is in `ALLOWED_ORIGINS` (else 403; no `Origin` is refused), `authenticate` accepts (else 401; an error gives 500).
4. Each message must be text, pass the rate limit, and pass `parseClientMessage`. Anything else is dropped. After 200 dropped messages on one connection it closes with code 1008.
5. A connection is closed with code 1013 when more than `MAX_BUFFERED_BYTES` wait to be sent. A payload over `MAX_MESSAGE_BYTES` closes it (the `ws` limit).
6. The heartbeat pings every `HEARTBEAT_MS`. A connection that sent nothing since the last ping is terminated.
7. The tick runs `world.tick()` at `TICK_RATE` per second. Each tick is timed from the start time, so slow ticks do not add drift. An error in a tick is logged and the next tick still runs.

## Modules

| Module              | Job                                                                                                                                                                                                                                                                                                                                                                                                               | Exports                                                                    |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `src/index.ts`      | Entry point. Wires config, map, world and app.                                                                                                                                                                                                                                                                                                                                                                    | none                                                                       |
| `src/config.ts`     | Reads and validates environment variables with zod. Throws `Invalid server configuration: ...` on a bad value.                                                                                                                                                                                                                                                                                                    | `loadConfig`, `ServerConfig`                                               |
| `src/app.ts`        | HTTP server, WebSocket upgrade checks, per-connection limits, heartbeat and the tick loop.                                                                                                                                                                                                                                                                                                                        | `createApp`, `App` (`server`, `world`, `start`, `stop`), `WS_PATH` (`/ws`) |
| `src/world.ts`      | All players of one zone. Knows nothing about sockets: a connection hands in a `send` function. Handles intents and runs `tick()`. One move per tick: a queued `step` first, then the held `hold`, and either beats a `moveTo`. At most `MAX_QUEUED_STEPS` (3) steps wait for a tick. The server plans `moveTo` routes with `findPath`. It sends a `state` only when something changed or the player just stopped. | `World`, `Player`, `MAX_QUEUED_STEPS`                                      |
| `src/auth.ts`       | Auth hook for each upgrade. Today every connection is an anonymous guest (`guest-<uuid>`). Task 6 replaces it.                                                                                                                                                                                                                                                                                                    | `guestAuth`, `Authenticate`, `Identity`                                    |
| `src/map.ts`        | Loads a Tiled map and builds the collision grid. Default: `assets/placeholder/sample_map.tmj`.                                                                                                                                                                                                                                                                                                                    | `loadCollisionGrid`                                                        |
| `src/rate-limit.ts` | Token bucket, one per connection.                                                                                                                                                                                                                                                                                                                                                                                 | `RateLimiter` (`take()`)                                                   |
| `src/health.ts`     | Body of `/health`.                                                                                                                                                                                                                                                                                                                                                                                                | `handleHealth`, `HealthResponse`                                           |

There is no database code yet. Compose starts PostgreSQL and passes `DATABASE_URL`, but the server does not read it.

## Test

Tests sit next to the code as `src/*.test.ts` (Vitest): `app`, `config`, `health`, `rate-limit` and `world`. `vitest.config.ts` sets the `source` condition so tests read `@game/shared` from `src/` and need no shared build.

```
docker compose run --rm server pnpm --filter @game/server test
```
