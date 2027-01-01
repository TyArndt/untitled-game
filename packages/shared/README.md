# @game/shared

Code used by both the server and the client: tile maths, collision, movement, pathfinding, the Tiled map reader and the WebSocket message schemas. It has no I/O and no game state, so the server and the client run the same rules.

Only dependency: `zod`. Everything is exported from `src/index.ts` (`import { ... } from '@game/shared'`).

## Use from source

`package.json` has an `exports` entry with a `source` condition that points at `src/index.ts`. Vite (client) and Vitest and `tsx --conditions=source` (server) read the source, so no build is needed in dev. `pnpm build` runs `tsc` and writes `dist/`, which is the default export.

## Modules

| Module               | Job                                                                                                                                                                                                                           | Exports                                                                                                                                                                                                                                                   |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/index.ts`       | Re-exports every module below.                                                                                                                                                                                                | `export *` from all modules                                                                                                                                                                                                                               |
| `src/tile.ts`        | Tile size, directions, one-tile maths.                                                                                                                                                                                        | `TILE_SIZE` (32), `DEFAULT_TICK_RATE` (5), `DEFAULT_HOLD_DELAY_MS` (250), `DIRECTIONS` (`down`, `left`, `right`, `up`), `Direction`, `Point`, `directionDelta`, `tileToPixel`, `pixelToTile`, `directionBetween` (null when the tiles are not 4-adjacent) |
| `src/collision.ts`   | Blocked-tile grid. Anything outside the map is blocked.                                                                                                                                                                       | `CollisionGrid` (`inBounds`, `isBlocked`, `setBlocked`), `PixelRect`, `blockRect` (partly covered tiles block), `buildCollisionGrid`, `isWalkable`                                                                                                        |
| `src/movement.ts`    | One movement tick. A pure function. A held direction beats a path and cancels it. A blocked step turns the player and drops the path.                                                                                         | `tickMovement`, `MovementState`, `MoveInput`, `TickResult`                                                                                                                                                                                                |
| `src/pathfinding.ts` | A\* on a 4-connected grid. Same result on every run. Returns the steps without the start tile, `[]` when start equals goal, `null` when there is no path, the goal is blocked or the search passes `maxNodes` (default 4096). | `findPath`, `PathOptions`                                                                                                                                                                                                                                 |
| `src/destination.ts` | Tracks the click-to-move destination that the server reports.                                                                                                                                                                 | `nextDestination`                                                                                                                                                                                                                                         |
| `src/spawn.ts`       | Picks the walkable tile nearest the map center. Temporary until zone safe points (Task 8).                                                                                                                                    | `findSpawn`                                                                                                                                                                                                                                               |
| `src/tiled.ts`       | Validates and reads Tiled files. Only orthogonal, finite maps with exactly one tileset. Objects with `type` or `class` `collision` become collision rectangles. Throws a readable `Error` on bad input.                       | `GID_MASK`, `gidToTileId`, `parseTileset`, `tileSourceRect`, `parseTiledMap`, types `Tileset`, `TileLayer`, `GameMap`                                                                                                                                     |
| `src/protocol.ts`    | zod schemas and parsers for all WebSocket messages. See [`docs/PROTOCOL.md`](../../docs/PROTOCOL.md).                                                                                                                         | `MAX_TILE_COORD` (4095), `MAX_PATH_LENGTH` (256), `clientMessageSchema`, `serverMessageSchema`, `parseClientMessage`, `parseServerMessage`, types `ClientMessage`, `ServerMessage`                                                                        |

## Test

Tests sit next to the code as `src/*.test.ts` (Vitest): `collision`, `destination`, `movement`, `pathfinding`, `protocol`, `spawn`, `tile` and `tiled`. Run them inside the container, from the repo root:

```
docker compose run --rm server pnpm --filter @game/shared test
```

`pnpm test` at the root runs all packages. See [`docs/README.md`](../../docs/README.md) for the testing notes.
