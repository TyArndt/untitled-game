# Configuration

All settings are environment variables. Copy `.env.example` to `.env` (git-ignored) to change them. `docker-compose.yml` reads `.env` for substitution, and passes it to every service as `env_file`. Without `.env`, the defaults below apply.

Sources: `.env.example`, `docker-compose.yml`, `packages/server/src/config.ts`, `packages/client/vite.config.ts`.

## Game server

Read by `loadConfig()` in `packages/server/src/config.ts`. A value out of range stops the server at start with `Invalid server configuration: <name>: <reason>`. Numbers are read from text, so `"20"` works.

| Variable              | Default                                             | Range                | Meaning                                                                                                                           |
| --------------------- | --------------------------------------------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `PORT`                | 3000                                                | integer 0 to 65535   | Port the server listens on, inside its container. Compose sets it to 3000. To change the port on your machine, use `SERVER_PORT`. |
| `TICK_RATE`           | 5                                                   | number 1 to 20       | Server ticks per second. Sent to clients in `welcome`.                                                                            |
| `ALLOWED_ORIGINS`     | `http://localhost:5173,http://127.0.0.1:5173`       | comma-separated list | Browser origins that may open the WebSocket. In Compose it follows `CLIENT_PORT`. Set it for any other host.                      |
| `HOLD_DELAY_MS`       | 250                                                 | integer 0 to 5000    | A key down longer than this is a hold, not a tap. Sent in `welcome`. Keep it above one tick.                                      |
| `MAX_MESSAGE_BYTES`   | 1024                                                | integer 16 to 65536  | Largest WebSocket message. A bigger one closes the connection.                                                                    |
| `RATE_LIMIT_PER_SEC`  | 20                                                  | number 1 to 1000     | Messages each connection may send per second.                                                                                     |
| `RATE_LIMIT_BURST`    | 40                                                  | number 1 to 1000     | Bucket size for short bursts.                                                                                                     |
| `HEARTBEAT_MS`        | 15000                                               | integer 50 or more   | Ping interval. A connection silent since the last ping is closed.                                                                 |
| `CHUNK_SIZE`          | 16                                                  | integer 4 to 64      | Tiles per chunk side. A player sees others in its own chunk and the 8 around it.                                                  |
| `MAX_VISIBLE_PLAYERS` | 100                                                 | integer 1 to 256     | Most other players one client is told about. The nearest win. 256 is the protocol cap.                                            |
| `CHAT_LOCAL_RADIUS` | 12 | integer 1 to 256 | Local chat reaches players within this many tiles (square distance). |
| `CHAT_RATE_PER_SEC` | 1 | number 0.1 to 20 | Chat and whisper messages each player may send per second. |
| `CHAT_BURST` | 5 | integer 1 to 50 | Chat bucket size for short bursts. |
| `MAX_BUFFERED_BYTES`  | 65536                                               | integer 1024 or more | A connection with more bytes than this waiting to send is closed. Not in `.env.example`.                                          |
| `DATABASE_URL`      | (none) | PostgreSQL URL | Required. The server applies pending migrations at start, then connects. Compose builds it from `POSTGRES_*`. |
| `SESSION_TTL_DAYS`  | 7 | number 0.01 to 365 | How long a login token lasts. Not in `.env.example`. |
| `SAVE_INTERVAL_MS`  | 15000 | integer 50 or more | Positions that changed are saved in one batch this often. They are also saved on disconnect and shutdown. |
| `AUTH_TIMEOUT_MS`   | 5000 | integer 50 to 60000 | A connection that sends no valid `auth` in this time is closed. |
| `AUTH_IP_PER_MIN`   | 10 | number 1 to 10000 | Register and login attempts per minute for one IP. |
| `AUTH_USER_PER_MIN` | 5 | number 1 to 10000 | Register and login attempts per minute for one username. |
| `TRUST_PROXY`       | false | true or false | Read the client IP from the last `X-Forwarded-For` entry. Only behind our own reverse proxy. |
| `TEST_DATABASE_URL` | `DATABASE_URL` with database `game_test` | PostgreSQL URL | Tests only. The database name must contain `test`. It is dropped and rebuilt on every test run. |
| `MAP_PATH`            | the sample map, `assets/placeholder/sample_map.tmj` | file path            | Tiled map (`.tmj`) the server loads for collision. Not in `.env.example`. The client always loads the sample map.                 |

In `.env.example` the game server lines after `TICK_RATE` are commented out. They show the defaults.

## Ports and database (Compose)

| Variable            | Default              | Meaning                                                                |
| ------------------- | -------------------- | ---------------------------------------------------------------------- |
| `SERVER_PORT`       | 3000                 | Host port for the server (`/health`).                                  |
| `CLIENT_PORT`       | 5173                 | Host port for the client. Also used for the default `ALLOWED_ORIGINS`. |
| `POSTGRES_PORT`     | 5432                 | Host port for PostgreSQL.                                              |
| `POSTGRES_USER`     | `game`               | Database user.                                                         |
| `POSTGRES_PASSWORD` | `change-me-dev-only` | Database password. Dev only. Change it before any shared use.          |
| `POSTGRES_DB`       | `game`               | Database name.                                                         |

The server does not use the database yet.

## Production (`docker-compose.prod.yml`)

Read from `.env` (copy `.env.prod.example`). Steps: [`DEPLOY.md`](DEPLOY.md). Compose stops with a message when a required value is missing.

| Variable            | Default       | Meaning                                                                                              |
| ------------------- | ------------- | ---------------------------------------------------------------------------------------------------- |
| `DOMAIN`            | (required)    | Public name. Caddy gets the HTTPS certificate for it. `localhost` gives a local test certificate.     |
| `PUBLIC_ORIGIN`     | (required)    | `https://` plus the name, no slash. Becomes the server's `ALLOWED_ORIGINS`.                          |
| `HTTP_PORT`         | 80            | Host port for HTTP (redirects to HTTPS). Keep 80 on a real server.                                    |
| `HTTPS_PORT`        | 443           | Host port for HTTPS. Keep 443 on a real server.                                                       |
| `POSTGRES_USER`     | `game`        | Database user.                                                                                        |
| `POSTGRES_PASSWORD` | (required)    | Database password. Letters and digits only (it goes into a URL). `openssl rand -hex 24`.              |
| `POSTGRES_DB`       | `game`        | Database name.                                                                                        |
| `TICK_RATE`, `SESSION_TTL_DAYS`, `SAVE_INTERVAL_MS` | see above | Passed to the server. |
| `BACKUP_KEEP_DAYS`  | 14            | Days of nightly dumps kept.                                                                           |
| `BACKUP_HOUR_UTC`   | 03            | Hour (UTC) of the nightly dump.                                                                       |

The compose file also sets `PORT=3000`, `TRUST_PROXY=true` (Caddy sets `X-Forwarded-For`) and `MAP_PATH` for the server. No port of the server or the database is published.

## File watching

| Variable            | Default | Meaning                                                                                                                                                                                         |
| ------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `WATCH_POLLING`     | `true`  | Poll for file changes. Needed on Windows bind mounts. Use `false` on Linux or macOS to save CPU. Server: becomes `CHOKIDAR_USEPOLLING`. Client: Vite polls unless the value is exactly `false`. |
| `WATCH_INTERVAL_MS` | 300     | Poll interval. Server: becomes `CHOKIDAR_INTERVAL`. Client: Vite `interval` (300 if not a number).                                                                                              |

## Set by `docker-compose.yml` (not in `.env.example`)

| Variable              | Value                                             | Meaning                                                                                               |
| --------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `SERVER_URL`          | `http://server:3000`                              | Client only. Where Vite forwards `/ws`. Outside Compose, the default in `vite.config.ts` is the same. |
| `DATABASE_URL`        | `postgres://<user>:<password>@postgres:5432/<db>` | Server. Built from the `POSTGRES_*` values. Read by the server.                                 |
| `CHOKIDAR_USEPOLLING` | from `WATCH_POLLING`                              | Server. Used by `tsx watch`.                                                                          |
| `CHOKIDAR_INTERVAL`   | from `WATCH_INTERVAL_MS`                          | Server. Used by `tsx watch`.                                                                          |

## Defaults in code

`DEFAULT_TICK_RATE` (5) and `DEFAULT_HOLD_DELAY_MS` (250) live in `packages/shared/src/tile.ts`. The server uses them as defaults. The client uses them until `welcome` arrives.

`DEFAULT_CHUNK_SIZE` (16) lives in `packages/shared/src/interest.ts`. `MAX_VISIBLE_PLAYERS` (256), `MAX_NAME_LENGTH` (24), `MAX_CHAT_LENGTH` (200) and `HAIR_PALETTE` live in `packages/shared/src/appearance.ts`. These are not env variables.

The chat defaults (radius 12, 1 per second, burst 5) are also `DEFAULT_CHAT` in `packages/server/src/chat.ts`, used when no options are given (tests).
