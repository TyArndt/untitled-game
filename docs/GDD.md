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
- **Tooling:** Node 26, pnpm 9, TypeScript (strict), ESLint, Prettier, Vitest, Vite (client). All run in Docker containers (`docker compose up`); see `README.md`.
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
9. Items, inventory, gathering, and skills
10. Crafting and stations
11. Friends and moderation tools
12. Turn-based combat and monsters
13. Bosses and events
14. Currency, NPC shops, and consignment
15. Housing foundation
16. House editor and furniture
17. Permissioned storage
18. House decay, housekeeper, and insurance
19. Auction house
20. Neighborhoods
21. Alpha hardening

**Out of scope for alpha:** parties and guilds, equipment sprite layers, audio, real-money features, and multiple characters per account.
