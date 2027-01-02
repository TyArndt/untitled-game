# @game/client

The browser game, built with PixiJS 8 and Vite. It draws what the server says, including the other players near you, and sends only intents (`step`, `hold`, `moveTo`). It never sends a position. Messages are described in [`docs/PROTOCOL.md`](../../docs/PROTOCOL.md).

Dependencies: `@game/shared`, `pixi.js`. Dev dependency: `vite`.

## Run

| Script                             | What it does                                                 |
| ---------------------------------- | ------------------------------------------------------------ |
| `pnpm --filter @game/client dev`   | `vite --host 0.0.0.0 --port 5173`. Docker Compose runs this. |
| `pnpm --filter @game/client build` | `tsc && vite build`.                                         |
| `pnpm --filter @game/client test`  | `vitest run`.                                                |

`vite.config.ts`:

- `publicDir` is the repo's `assets/` folder, so `assets/placeholder/x.png` is served at `/placeholder/x.png`.
- The `source` condition makes Vite read `@game/shared` from `src/`.
- `/ws` is proxied (with WebSocket support) to `SERVER_URL` (default `http://server:3000`). The browser only talks to the client port.
- `WATCH_POLLING` (anything but `false` turns polling on) and `WATCH_INTERVAL_MS` (default 300) control file watching. See [`docs/CONFIG.md`](../../docs/CONFIG.md).

`index.html` holds the page shell: the `#app` canvas host, the `#status` banner and the `#pad` arrow pad. The pad shows on touch screens and windows 700 px wide or narrower.

## Frame flow

1. `main.ts` starts `startGame` in `game.ts`. A start error is printed in the page.
2. `game.ts` loads the map and art, builds the tilemap, opens a `Connection` and runs the frame loop.
3. Each frame it sends intents, slides every character (you and the others) from its previous tile to the confirmed tile over one tick, updates the path overlay and sets the camera. Characters are drawn in one layer sorted by their y, so the one standing lower is in front.
4. `welcome` sets the tick rate, the hold delay, the start tile, your name and your hair color. `state` sets your position, facing, path and destination. `delta` adds, moves and removes the other players.
5. While offline the page shows _Offline. Reconnecting..._, stops the walk, clears the route line and removes all other players. The server sends the near ones again after the reconnect.

## Modules

| Module                   | Job                                                                                                                                                                                                            | Exports                                                                                       |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `src/main.ts`            | Entry point. Finds `#app` and `#pad` and starts the game.                                                                                                                                                      | none                                                                                          |
| `src/game.ts`            | Game loop: input to intents, server state to drawing, status banner, camera.                                                                                                                                   | `startGame`                                                                                   |
| `src/config.ts`          | Client constants: `/ws` URL from the page location (`ws:` or `wss:`), asset base `/placeholder/`, map file, overhead layer name, default hair color.                                                           | `FALLBACK_TICK_MS`, `wsUrl`, `ASSET_BASE`, `MAP_FILE`, `OVERHEAD_LAYER`, `DEFAULT_HAIR_COLOR` |
| `src/net.ts`             | One WebSocket that reconnects by itself. Reconnect delay doubles from 500 ms to 10 s, with jitter. Status is `online` after `welcome`. Invalid server messages are dropped. `send` returns false when offline. | `Connection`, `backoffMs`, types `Status`, `NetHandlers`                                      |
| `src/input.ts`           | Keyboard (WASD, arrows), arrow pad and pointer. Gives held direction, presses and the last click since the last call.                                                                                          | `Input`                                                                                       |
| `src/direction-stack.ts` | Held directions. The newest press wins, so keys and pad can mix.                                                                                                                                               | `DirectionStack`                                                                              |
| `src/hold-intent.ts`     | Turns a held direction into `hold` messages, only after the hold delay. Sends `hold` with `dir: null` on release.                                                                                              | `HoldIntent`                                                                                  |
| `src/assets.ts`          | Loads the map, tileset, player sheets and `weapons_layout.json`. Cuts textures. Nearest-neighbor scaling.                                                                                                      | `loadWorld`, `tileAt`, type `World`                                                           |
| `src/tilemap.ts`         | Builds two containers from the tile layers: below the player, and the `overhead` layer above it.                                                                                                               | `buildTilemap`                                                                                |
| `src/slide.ts`           | How one character is drawn between server updates: slides from the previous tile to the new one over one tick. 1.5 ticks of silence count as stopped. Used for you and for every other player.                 | `Slide` (`reset`, `apply`, `stop`, `advance`)                                                 |
| `src/remotes.ts`         | The other players the server told us about, by id. Spawns, moves and removes their sprites, and updates them each frame. A move for an unknown id is ignored.                                                  | `Remotes` (`spawn`, `move`, `despawn`, `clear`, `update`, `size`)                             |
| `src/player.ts`          | Player sprite: body and hair layers, a name above the head, walk cycle, idle pose. The weapon layer is skipped (not equipped).                                                                                 | `PlayerSprite` (`setHair`, `setName`, `setPose`, `walk`, `idle`)                              |
| `src/hair.ts`            | Tint that shows a chosen color on the grey hair art.                                                                                                                                                           | `hairTint`                                                                                    |
| `src/camera.ts`          | Whole-number zoom (1 to 4) and the camera offset that follows the player and stays inside the map.                                                                                                             | `chooseZoom`, `cameraOffset`, type `Size`                                                     |
| `src/path-overlay.ts`    | Draws the route line and the destination marker.                                                                                                                                                               | `PathOverlay`                                                                                 |
| `src/path-points.ts`     | Pixel points of the route line: drawn position, the tile it slides to, then the path.                                                                                                                          | `overlayPoints`                                                                               |

Art and map formats: [`docs/ART_PIPELINE.md`](../../docs/ART_PIPELINE.md).

## Test

Tests sit next to the code as `src/*.test.ts` (Vitest): `camera`, `direction-stack`, `hair`, `hold-intent`, `net`, `path-points` and `slide`. The modules that need a browser or PixiJS (`game`, `input`, `assets`, `tilemap`, `player`, `remotes`, `path-overlay`, `main`, `config`) have no tests.

```
docker compose run --rm server pnpm --filter @game/client test
```
