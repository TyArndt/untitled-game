# Untitled Game

Browser tile-based MMO. Design: `docs/GDD.md`.

**Needs only Git and Docker Desktop.** No local Node, pnpm or PostgreSQL.

## Start

```
git clone <repo> && cd untitled-game
docker compose up --build
```

| Service                   | URL                                           |
| ------------------------- | --------------------------------------------- |
| Client (Vite, hot reload) | http://localhost:5173                         |
| Server health             | http://localhost:3000/health                  |
| PostgreSQL                | localhost:5432 (user/password/db from `.env`) |

Optional: copy `.env.example` to `.env` to change ports or passwords. Source is bind-mounted, so edits reload live. The server and Vite poll for changes (`WATCH_POLLING`, `WATCH_INTERVAL_MS`), because Windows bind mounts send no file events; set `WATCH_POLLING=false` on Linux or macOS to save CPU.

Open the client URL to walk around the sample map: WASD or arrow keys, or click a tile. On touch screens use the arrow pad or tap a tile. The server owns your position: the browser sends only what you want (a held key or a clicked tile), and draws where the server says you are. If the connection drops, the page shows _Offline_ and reconnects by itself.

Set `TICK_RATE` (1 to 20, default 5) in `.env` to change the server tick rate. The client follows it. `.env.example` lists the other server settings: allowed origins, message size cap, rate limit and heartbeat.

After pulling changes that add dependencies, run `docker compose down -v` (deletes the database) or remove the `node_modules_*` volumes, then `docker compose up --build`.

## Server and WebSocket

The browser opens `/ws` on the client port. Vite forwards it to the server container (`SERVER_URL`, set in `docker-compose.yml`). The server checks the `Origin` header against `ALLOWED_ORIGINS` (it follows `CLIENT_PORT` by default). For any other host, set `ALLOWED_ORIGINS` in `.env`. Messages are defined with zod in `packages/shared/src/protocol.ts`.

Other players: open the client in two tabs and each sees the other walk. A player sees others in its own chunk and the 8 around it (CHUNK_SIZE, default 16 tiles), and gets only changes each tick. Players can share a tile. Players sign in, and each has one saved character (see docs/ACCOUNTS.md). Load test: `docker compose run --rm server pnpm --filter @game/server bots -- 50 60` (50 bots for 60 s).

Chat: press Enter, type, and press Enter to send. Plain text is local chat (players within `CHAT_LOCAL_RADIUS` tiles), `/z text` is zone chat, and `/w name text` whispers one player. The server cleans and rate limits every message (`CHAT_RATE_PER_SEC`, `CHAT_BURST`). See GDD section 16.

## Shared package

`@game/shared` has a `source` export condition that points at `src/`. Vite and Vitest use it, so the client needs no shared build in dev. `pnpm build` still builds `dist/` (shared is built first). The server will use `dist/` in production and `tsx --conditions=source` in dev.

## Commands (run inside containers)

```
docker compose run --rm server pnpm lint
docker compose run --rm server pnpm test
docker compose run --rm server pnpm build
docker compose run --rm server pnpm format
```

These run across all packages. Use `pnpm --filter @game/client test` for one package.

## Adding a dependency

```
docker compose run --rm server pnpm --filter @game/server add <pkg>
docker compose down -v   # also wipes the database; or remove only the node_modules_* volumes
docker compose up --build
```

Commit the changed `package.json` and `pnpm-lock.yaml`.

## Stop

```
docker compose down      # keeps data
docker compose down -v   # deletes database and node_modules volumes
```

## Production stack

`docker-compose.prod.yml` runs the game the way a server would: Caddy with HTTPS in front, the game server and Postgres on a private network, and a nightly backup. Steps for a real VPS are in [`docs/DEPLOY.md`](docs/DEPLOY.md).

Try it on your PC (local certificate, so the browser warns once). Run these in the folder that holds `docker-compose.prod.yml`, with a `.env` as in DEPLOY.md section 13:

```
docker compose -p mateprod -f docker-compose.prod.yml up -d --build   # then open https://localhost:8443
docker compose -p mateprod -f docker-compose.prod.yml down            # stop it, keeps data
docker compose -p mateprod -f docker-compose.prod.yml down -v         # stop it and delete the test data
```

Use the same `-p mateprod` on every command, and run `down` from the same folder you started it in. This is separate from the dev stack above.

CI runs lint, build and tests on every pull request.
