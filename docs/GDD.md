# Game Design Document

**Working title:** A tile-based MMO in the style of Nowhere Else and Beyond
**Phase:** Alpha
**Status:** Draft, approved as the initial setup. Update the decision log (section 16) as choices change.

## 1. Vision and pillars
- **Pitch:** A cozy, whimsical fantasy tile-based MMO. Crafting, exploration, and player housing are the identity. Light combat and bosses give gathering a purpose.
- **Pillars:** A balanced mix of social play, crafting, and housing, with light combat. The mood is bright and relaxed.
- **Audience:** Players who like classic MMOs such as Ultima Online, playing in a browser.
- **Alpha success criteria:**
  - The server stays stable with 50 to 100 bots and a few dozen real testers.
  - Nothing duplicates or is lost (items or currency).
  - Testers complete the full loop (gather, craft, build a house, decorate) and want to keep playing.

## 2. World
- **Alpha zones:** Three zones: the starter city, a low-danger wilderness, and a housing zone.
- **Zone size:** Zones are large. Size is a tunable value, set by play-testing.
- **Safe points:** Each zone has a safe point where defeated characters respawn.
- **Transitions:** Walking onto an edge tile moves the player to the next zone.
- **Instances:** House interiors are instances. They load on demand and unload when empty.

## 3. Core loop
Gather and fight for materials, craft items, and use them to build and decorate a house. Visit friends' homes and neighborhoods. Spend currency on housing services, and trade through the consignment shop.

### 3.1 NPCs, dialogue, and quests
- **NPCs:** placed on a Tiled object layer (see section 13, Content pipeline). Each NPC has an id, a sprite, a position or patrol path, and optional roles: shopkeeper, quest giver, trainer, or flavor.
- **Dialogue:** a tree of nodes. Each node has text and a list of replies. A reply can have conditions (it shows only when they are true) and actions (they run when it is picked).
- **Quests:** a list of steps. Each step has a goal (for example gather 5 wolf pelts, talk to an NPC, reach a tile, defeat a monster) and rewards on completion (items, currency, skill experience).
- **Conditions and actions** come from one fixed list defined in code, for example `hasItem`, `skillAtLeast`, `questStep`, `giveItem`, `takeItem`, `giveCurrency`, `startQuest`, `teleport`. A new kind is added to the list in code, with tests. There is no free-form scripting.
- **Server-authoritative:** the server checks every condition and runs every action. Item and currency rewards follow the persistence rules in section 13.
- **Alpha content:** a few starter-city quests that teach the loop (gather, craft, buy a plot, place furniture), plus a few wilderness quests tied to monsters and bosses.

## 4. Characters
- One character per account. A character occupies one tile.
- Fixed base body. Players choose hair and clothing colors.
- The sprite pipeline must allow equipment layers to be added later.
- Sprites are 32x32, with 4 directions and 3 walk frames per direction.

## 5. Progression
- **Skill-based, with no character levels.** Skills improve with use.
- **Gathering and crafting skills:** mining, woodcutting, foraging, smithing, carpentry, cooking.
- **Combat skills:** melee, ranged, healing.
- **Gating:** Access to areas depends on danger and gear, not level.

## 6. Combat
- **Turn-based on the server tick.** Each tick a player chooses to move, attack, or use an item.
- **Defeat:** The character respawns at the zone's safe point. There is no other penalty.
- **Alpha content:** A few wilderness monsters (slimes, wolves, boars) with drops used in crafting. A couple of bosses in the areas, and some events.
- **To do:** Invent more monsters, bosses, events, and items (see section 16).

## 7. Gathering and crafting
- Resource nodes deplete and respawn.
- Recipes are data-driven. They require materials, a skill level, and sometimes a nearby station (anvil/forge, oven).
- Materials and recipes include housing items such as walls, floors, and furniture.

## 8. Economy
- **Currency:** In-game only. The business model is undecided, so no real-money features are designed.
- **NPC shops:** Buy items at a fixed low price and sell basic goods.
- **Consignment shop:**
  - Each player can have up to 5 listings (a config value that can be raised later).
  - The seller sets the price.
  - A 5% fee is taken on sale only. Returned items incur no fee.
  - A listing lasts 90 days and is then returned to the owner.
  - Assumed to be one global shop (open item).
- **Plots:** Fixed prices. There is no recurring upkeep.
- **Money sinks:** Listing fees, the housekeeper, and insurance.

## 9. Housing
- **Plots:** 8x8, 12x12, or 20x20, bought with currency.
- **Editor:** A tileset-based editor with wall styles, paint, floors, furniture, and crafting stations (anvil/forge, oven). The server validates placement. The owner can lock the layout.
- **Sign:** Sets access to public, private, or private with an allow list. It also shows the house's condition.
- **Chests:**
  - 1 chest for 8x8 and 12x12 houses, and 3 for 20x20 (to be confirmed).
  - The owner sets per-person access: none (cannot open), read-only, or give/take.
- **Neighborhoods:**
  - Each character has a neighborhood in the housing zone.
  - Houses appear as miniature 4x4 icons that players click to enter if permitted.
  - Styles include town house and cul-de-sac. Layouts are data-driven.
  - Friends' houses appear in your neighborhood, and friends can be allowed to customize nearby houses.
- **Login choice:** At login, the player picks whether to appear at home or where they last logged out.

### 9.1 Decay
- Only the owner entering their own house counts as access. Logging in does not.
- The sign shows the condition:

| Days since last access | Sign text |
|---|---|
| 0 to 3 | Looks New |
| 3 to 6 | Slightly Worn |
| 6 to 10 | Needs a House Keeper |
| 11 to 14 | Ready to Fall Apart |

- After 14 days the house is removed.

### 9.2 Housekeeper
- Bought from the housing menu.
- The owner picks a monthly date: the 1st, the Nth weekday (for example 2nd Tuesday), or the last day of the month.
- It is opt-in and recurring. Payment is withdrawn automatically if the owner has enough currency. If not, no refresh happens.
- It can come at most once per calendar month. There is no limit on consecutive months.

### 9.3 Insurance
- Paid from the housing menu. Coverage lasts 90 days.
- Recurring renewal is opt-in, and happens only if the owner has currency.
- If an insured house falls, its manifest is recoverable for 90 days.

### 9.4 Auction (Storage Wars)
- An uninsured house that falls becomes one lot in the next weekly auction. Lots are sold whole.
- The lot list posts on Sunday morning. It shows house size and item count only, not contents or value.
- Bidding closes Saturday at about 2:00 PM server time. The server time zone is shown in the UI.
- Bids are escrowed. A player who is outbid is refunded.
- A bid in the last 5 minutes extends the end by 5 minutes.
- The winner gets only the items, with a manifest. They can sell to a vendor, discard, or send items to consignment.
- Lots with no bids are deleted.
- The opening bid is an open item (suggested: a small fixed amount per item).
- The consignment infrastructure may be reused, with a dedicated menu.

## 10. Social and moderation
- **Chat:** local (radius), zone, whisper, and friends.
- **Tools:** mute, block, report. Admin tools for kick and ban.
- **Later:** parties and guilds.

## 11. UI and controls
- **Desktop:** WASD or arrow keys, or click a tile. The character follows the path one step per tick.
- **Mobile (playable in alpha):** on-screen arrow pad, tap-to-move, and separate mobile interfaces with collapsible panels so the screen is not crowded.
- **Layout:** responsive. Desktop is the primary target.

## 12. Art and audio
- 32x32 tiles, supplied by the project owner.
- Tileset atlas PNGs with 1px extruded padding around each tile.
- Tiled JSON maps with layers: ground, decoration, objects/collision, and overhead.
- Tilesets are loaded as data, so new tiles need no code changes.
- Colored placeholder tiles are used until art arrives. The first milestones need about 100 to 150 tiles.
- Audio is undecided and out of scope for alpha.

## 13. Technical design
- **Stack:** TypeScript monorepo (pnpm workspaces): `packages/shared`, `packages/server`, `packages/client`, and `assets/`. PixiJS client, Node server with WebSockets, PostgreSQL.
- **Tooling:** Node 26, pnpm 10, TypeScript (strict), ESLint, Prettier, Vitest, Vite (client). All run in Docker containers (`docker compose up`); see `README.md`.
- **Server:** fixed tick (about 4 to 5 per second, configurable). Server-authoritative. Chunk-based interest management (for example 16x16 tiles).
- **Shared package:** tile math, collision, A* pathfinding, protocol types, and item and tile definitions.
- **Protocol:** schema-validated messages (for example zod).
- **Security:** argon2 password hashing, rate limits, server-side validation and permission checks for every action, audit logs for item moves, and database transactions for anything that moves items or currency.
- **Persistence:**
  - Anything that moves items or currency commits in one database transaction before the server tells the client it succeeded.
  - Each such action carries an idempotency key, so a retry after a crash cannot apply twice.
  - Transient state (position, in-fight health) stays in memory and is saved in batches (for example every 10 to 30 seconds).
- **Scheduled work:** house decay, housekeeper, insurance expiry, listing expiry and the auction close use one durable scheduler.
  - Every due time is stored in the database in UTC. Server time is shown in the UI only for display.
  - One loop selects overdue rows and locks each row (`FOR UPDATE SKIP LOCKED` or an advisory lock), so two processes never run the same job.
  - Jobs are catch-up safe: after downtime the loop processes everything overdue.
  - Each job does its work and marks itself done in the same transaction.
  - An auction bid takes the auction row lock. It extends the close time and refunds the outbid player in the same transaction.
- **Content pipeline:** content is data in git, not code and not an in-game editor.
  - **Maps:** authored in Tiled. Object layers place NPCs, monster spawns, resource nodes, zone edges, safe points, and event areas, using custom properties for ids and settings.
  - **Data files:** items, recipes, monsters, NPCs, dialogue, quests, shops, and events are JSON or YAML files under `content/`, one file per thing or per small group.
  - **Validation:** every file is checked against a zod schema in `packages/shared`. Cross-references (an item id in a recipe, an NPC id in a quest) are checked too. A bad file fails the build and the PR.
  - **Loading:** the server loads and validates all content at start. In development it reloads on file change.
  - **Review:** content changes go through feature branches and PRs like code, so the security scans and tests run on them.
  - **Live tools:** game-master commands (spawn, teleport, start or stop an event, kick, ban) are admin-only, logged, and checked on the server. They change the live world, not the content files.
  - **Later, not alpha:** an in-game world editor that reuses the house editor, and a sandboxed script engine only if the fixed condition and action list proves too limited.

```mermaid
flowchart LR
  C[PixiJS Client] <-- WebSocket --> G[Node Game Server]
  G --> Z[Zone / Instance Manager]
  Z --> I[Interest Management by chunk]
  G --> DB[(PostgreSQL)]
  G --> A[Auth / Accounts]
  S[Static host / CDN] --> C
  subgraph shared
    T[Tile math, collision, A*, protocol types]
  end
  C --- T
  G --- T
```

## 14. Operations and costs
- **Hosting:** one VPS (for example 2 vCPU / 4 GB) running Node, Postgres, and Caddy. Cloudflare provides DNS and static file serving.
- **Estimated cost:** about $10 to $30 per month lean, and $50 to $70 with a staging server and managed Postgres. These are estimates, not quotes.
- **Backups:** nightly Postgres backups.
- **Testing:** load tests with 100 bots.

## 15. Legal and moderation
- Open alpha with minimal data: username, password hash, and an email for password reset.
- Terms and privacy pages, and a 13+ age gate.
- Moderation and reporting tools must exist before the alpha opens.

## 16. Open items and decision log
**Open items**
- Auction opening bid.
- Consignment: one global shop or one per town.
- Chest counts (1, 1, 3).
- More monsters, bosses, events, and items.
- Audio.

**Decisions**
- TypeScript for client and server. PixiJS for rendering. PostgreSQL for persistence.
- Tile size 32x32. One tile per character.
- Skill-based progression with no levels.
- Turn-based combat on the server tick.
- One character per account.
- In-game currency only. Business model undecided.
- Housekeeper is limited to once per calendar month, with no consecutive-month limit.
- Consignment fee (5%) is taken on sale only.
- Development runs in Docker containers (Node 26, server, client, PostgreSQL) started with `docker compose up`. Source is bind-mounted for live reload. Local Node is only for the editor. Production also uses containers.
- Persistence and scheduled-work rules added to section 13 (2027-01-01): transactional item and currency moves with idempotency keys, and one durable UTC scheduler with row locks and catch-up. See `docs/ARCHITECTURE_REVIEW.md`.
- Content is data in git (2027-01-01): Tiled object layers for placement, schema-validated JSON or YAML for items, NPCs, dialogue, quests, and events, reviewed by PR. Quests and dialogue use a fixed list of conditions and actions, with no script engine. No in-game world editor for alpha. Roadmap gains Task 9 (content pipeline) and Task 15 (quests), for 23 tasks.
- Shared package is consumed from source (2027-01-01): `@game/shared` exports a `source` condition that points at `src/`. Vite, Vitest and the client type check use it, so dev needs no shared build. Production builds and the server use `dist/`. Movement is one pure `tickMovement` function in shared, so the client and the server run the same rules. The client slides the sprite between tiles for smoothness. (The client tick rate setting `VITE_TICK_RATE` was removed in Task 3: the server tick rate is the only one.)

- Server-authoritative movement (2027-01-01, Task 3):
  - **Protocol:** zod schemas in `packages/shared/src/protocol.ts`, JSON text messages, strict objects. Client to server: `hold` (direction or null, stays in force until the next `hold`) and `moveTo` (tile). Server to client: `welcome` (player id, tick rate, spawn) and `state` (tile, facing, moved, confirmed path, destination). The client never sends a position. Invalid messages are dropped.
  - **Tick and bandwidth:** the server ticks at `TICK_RATE` (default 5) from a drift-corrected schedule. It sends a `state` only when something changed, or one last time when a player stops. The client slides between tiles over one tick and treats 1.5 ticks of silence as stopped.
  - **No client prediction:** the client draws the server's state, so a key press shows after one round trip plus up to one tick. Accepted for alpha at 5 ticks per second. Revisit if it feels bad over real networks.
  - **Taps and holds (2027-01-01, bug fix):** a key or pad press is a step intent that always gives exactly one step, so a tap moves one tile whatever the tap length or network delay. The client sends hold only after the key stays down for HOLD_DELAY_MS (default 250, above one tick; sent to the client in welcome), and the server then walks one tile per tick until hold null. A press and a hold in the same tick still give one move. The server keeps at most 3 presses waiting. The first version sent hold on every press, so a release that arrived after the next tick boundary gave a second tile.
  - **Path planning:** the server runs A* for a click. A click on a blocked, out-of-range or unreachable tile is ignored and the player keeps what it was doing. A held key wins over a click.
  - **Hardening:** `/ws` only, exact match on `Origin` against `ALLOWED_ORIGINS` (a missing Origin is refused), message cap 1024 bytes (an oversized message makes `ws` close the connection with code 1009), token bucket per connection (20 per second, burst 40, excess dropped, connection closed after 200 drops), ping every 15 s and close when nothing (not even a pong) arrived since the last ping, close when more than 64 KB waits to be sent. All configurable through environment variables.
  - **Auth hook:** `packages/server/src/auth.ts` `Authenticate` runs after the Origin check and returns a player id. Today every connection is an anonymous guest with a random id. Task 6 replaces it, with the token in the first message and never in the URL.
  - **Connection is the player (alpha):** a dropped socket removes the player, and a reconnect starts at the spawn. Position persistence comes with Task 6.
  - **Browser to server:** the client connects to `/ws` on its own origin, and Vite proxies it to the `server` container. The browser needs no server port or CORS setup.
- See other players (2027-01-01, Task 4):
  - **Players may share a tile.** There is no player-versus-player collision. It is the simplest rule that fits "a character occupies one tile" (section 4): a character is on exactly one tile, but a tile can hold several. It avoids blocked doorways, griefing, and two joiners fighting over the spawn. Revisit for combat (Task 13) if positioning needs to matter.
  - **Interest management:** the server keeps a grid of chunks (CHUNK_SIZE, default 16 tiles, 4 to 64). A player hears about other players in its own chunk and the 8 neighbouring chunks, and nobody else. Walking into that area spawns a player on the client, and walking out despawns it. The same rule applies to both sides, so if A sees B then B sees A. One client is told about at most MAX_VISIBLE_PLAYERS others (default 100, hard cap 256); the nearest win.
  - **Protocol:** new server message delta, sent once per tick per client and only when something changed: spawn (id, name, hair, tile, facing), move (id, tile, facing) and despawn (ids). Each list holds at most 256 entries. It never carries a full snapshot. The client's own news stays in state. welcome gains 
ame and hair. Other players are known by a short per-connection number (id), never by the account or guest id. No new client messages.
  - **Drawing:** other players use the same sliding, 1.5-tick stop rule and walk cycle as the local player (Slide in the client). They are sorted by y, so the one lower on screen is in front.
  - **Guest look:** a guest gets Guest-NNNN (random, not unique) and a random hair colour from HAIR_PALETTE in packages/shared/src/appearance.ts (ten colours taken from the placeholder art palette). The name is drawn above the sprite. Task 6 replaces both with the account's choices.
  - **Load test:** pnpm --filter @game/server bots -- 50 60 starts a server and N wandering WebSocket bots in one process and prints tick time and bytes per client per second.
- Chat (2027-01-01, Task 5):
  - **Channels in alpha:** local (players within CHAT_LOCAL_RADIUS tiles, Chebyshev distance, default 12), zone (everyone in the zone; one zone until Task 8) and whisper (one player by display name, case-insensitive). The friends channel and mute and block arrive with Task 12, because they need accounts and a friends list.
  - **Protocol:** client to server `chat` (channel local or zone, text) and `whisper` (to, text). Server to client `chat` (channel, from, to on whispers only, text) and `chatError` (rate_limited, empty, no_such_player, ambiguous_name). The client never sends a sender name: the server fills `from` with the player's own name, and a message with extra fields is dropped. Text is 1 to 200 characters (MAX_CHAT_LENGTH).
  - **Server checks:** the server removes control, bidi-override and zero-width characters, folds whitespace and trims. A message with nothing readable left is refused with `empty`. Each player has a chat token bucket (CHAT_RATE_PER_SEC default 1, CHAT_BURST default 5) on top of the connection limit. An over-limit message is refused with `rate_limited` and not delivered. Guest names are not unique, so a whisper to a name two players share is refused with `ambiguous_name`. The sender gets its own line back, so the client shows only what the server accepted.
  - **Delivery:** chat is delivered when it arrives, not on the tick. Nothing is stored: there is no history for players who join later.
  - **Client:** a chat log and input box (bottom right on desktop, top on touch screens so it clears the arrow pad). Enter opens the box and sends, Escape closes it, and movement keys are ignored while typing. `/z text` is zone chat, `/w name text` is a whisper, and anything else is local. Lines are added as text, never as HTML.

- Accounts, characters and persistence (2027-01-01, Task 6). Details in `docs/ACCOUNTS.md`.
  - **Accounts:** username, password (argon2id) and email (kept for a later reset; no email is sent yet). A 13+ checkbox at sign-up. No real names. No guests any more.
  - **Auth:** `POST /api/register` and `POST /api/login` on the game server return an opaque token (32 random bytes, stored as a SHA-256, 7 days by default). The client sends it in the first WebSocket message, never in the URL. Logout deletes it. Register and login are rate limited per IP and per username. A second login on the same character closes the first connection.
  - **Character:** one per account, made at the first login: unique name (ignoring case), hair colour and clothing colour from fixed palettes, then position, facing and zone id (one zone, `start`, until Task 8). The character name replaces `Guest-NNNN`.
  - **Persistence:** position and facing are saved in one batch every 15 s (`SAVE_INTERVAL_MS`, only for players that changed), on disconnect and on shutdown. A reconnect resumes at the saved tile. If the saved tile is now blocked, the player starts at the spawn tile.
  - **For Task 10:** `withTransaction` and `runOnce` (an idempotency-key table) exist in `packages/server/src/db.ts`. Nothing uses them yet.
  - **Database:** `pg` with plain SQL migrations in `packages/server/migrations`, applied at server start and by `pnpm migrate`. Tests use a separate `game_test` database in the same Postgres.
  - **Login at home or at the last location (section 9)** waits for housing (Task 17). Until then a player always logs in where they logged out.
  - **Clothing colour** is part of the look (welcome and delta spawn carry it), drawn with the tint layer from the art task.

- Deployment preparation (2027-01-01, Task 7, host not chosen yet). Steps in `docs/DEPLOY.md`.
  - **Stack:** `docker-compose.prod.yml` with four containers: Caddy, the game server, Postgres and a backup job. Caddy is the only public entry (ports 80 and 443) and handles HTTPS by itself for the domain in `.env`. `/ws` (served as wss) and `/api` go through Caddy to the server. The server and Postgres sit on a private Docker network with no internet route and no published port.
  - **Images:** one multi-stage `Dockerfile.prod`. The client is built to static files and served by Caddy. The server image holds only production dependencies and the built code. Server, Caddy and backup run as non-root users. Every container has a read-only file system, drops all Linux capabilities (adding back only what it needs), and uses `no-new-privileges`. No bind mounts. Base images are pinned by digest.
  - **Secrets:** only in `.env` on the server (mode 600, not in git). `.env.prod.example` has placeholders. `PUBLIC_ORIGIN` is the only origin allowed to open the socket. `TRUST_PROXY=true` so rate limits see the real client IP.
  - **Backups:** `pg_dump` (custom format) at start and nightly at 03:00 UTC, kept 14 days in a Docker volume, with a health check on the newest file. `restore-test.sh` restores the newest dump into a scratch database and checks it. Copying backups off the server is still open.
  - **Host:** not chosen. The docs name no provider. Hosting stays at the GDD 14 plan: one VPS, about 2 vCPU and 4 GB.
  - **Left for the real server:** DNS and the real certificate, the firewall, off-server backups, monitoring, a content security policy, a limited database user for the game, a container image scan in CI, and a load test on the real machine.

## 17. Roadmap
Tasks are implemented in this order.

1. Monorepo scaffold and tooling
2. Rendering, offline movement, and input (desktop and mobile)
3. Server-authoritative movement
4. See other players
5. Chat
6. Accounts, characters, and persistence
7. Deployment and first playtest
8. Zones, transitions, and safe points
9. Content pipeline: data schemas and loader, Tiled object layers, NPCs and dialogue
10. Items, inventory, gathering, and skills
11. Crafting and stations
12. Friends, moderation, and game-master tools
13. Turn-based combat and monsters
14. Bosses and events
15. Quests
16. Currency, NPC shops, and consignment
17. Housing foundation
18. House editor and furniture
19. Permissioned storage
20. House decay, housekeeper, and insurance
21. Auction house
22. Neighborhoods
23. Alpha hardening

**Out of scope for alpha:** parties and guilds, equipment sprite layers, audio, real-money features, multiple characters per account, an in-game world editor, and a script engine.
