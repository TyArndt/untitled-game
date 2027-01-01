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
