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

Optional: copy `.env.example` to `.env` to change ports or passwords. Source is bind-mounted, so edits reload live.

Open the client URL to walk around the sample map: WASD or arrow keys, or click a tile. On touch screens use the arrow pad or tap a tile. Set `VITE_TICK_RATE` (1 to 20, default 5) in `.env` to change the tick rate.

After pulling changes that add dependencies, run `docker compose down -v` (deletes the database) or remove the `node_modules_*` volumes, then `docker compose up --build`.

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
