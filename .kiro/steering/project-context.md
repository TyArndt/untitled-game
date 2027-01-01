# Project context

This is a browser-based, tile-based MMO in the style of Nowhere Else and Beyond. It is in the alpha planning phase.

The full design is in `docs/GDD.md`. Read it before starting work, and update its decision log (section 16) when choices change. The roadmap in section 17 lists 21 tasks in order.

## Working agreements
- Follow the roadmap order. Do one task at a time, and report after each task.
- Ask before going beyond the current task or changing a decision recorded in the GDD.
- Keep the design data-driven (items, tiles, recipes, layouts) and keep zones and house interiors as instances, so later features fit.
- Server is authoritative. Validate every action on the server, and use database transactions for anything that moves items or currency.

## Key decisions (summary)
- Stack: TypeScript pnpm monorepo with `packages/shared`, `packages/server`, `packages/client`, and `assets/`. PixiJS client, Node WebSocket server, PostgreSQL, and schema-validated messages (for example zod).
- Tiles: 32x32. The user supplies the art. Use colored placeholders until it arrives. Maps are Tiled JSON with layers ground, decoration, objects/collision, overhead.
- Movement: tile by tile, WASD or arrows, or click-to-path (one step per tick). Mobile gets an on-screen arrow pad and tap-to-move. Desktop first, and mobile is playable in alpha.
- Server tick about 4 to 5 per second (configurable), with chunk-based interest management.
- One character per account. Skill-based progression with no levels. Turn-based combat on the tick. Defeat means respawn at the zone safe point with no other penalty.
- In-game currency only. Consignment: 5 listings per player (config), 5% fee on sale only, 90-day listings.
- Housing: plots of 8x8, 12x12, and 20x20. Decay after 14 days without the owner entering the house. Housekeeper (once per calendar month) and insurance (90 days). Uninsured fallen houses go to a weekly auction with Saturday 2:00 PM server-time close and a 5-minute anti-snipe extension.
- Alpha zones: starter city, low-danger wilderness, and housing zone.

## Status
- Done: the GDD (`docs/GDD.md`) and this file.
- Dev environment: Node 26 (LTS, pinned in `.nvmrc`; install with `fnm install 26`), pnpm 9, git. Corepack is not used (it fails on signature keys); install pnpm with `npm install -g pnpm@9`. PostgreSQL is not installed yet (needed by Task 6).
- Everything runs in Docker containers (Node 26, server, client, PostgreSQL) via `docker compose up`. Docker Desktop 29.10.2 and Compose 5.8.1 are installed (WSL2). `docker` is not on PATH in some shells; use `C:\Users\tyarn\AppData\Local\Programs\DockerDesktop\resources\bin\docker.exe`.
- Next: Task 1 (monorepo scaffold and tooling), including Dockerfiles and `docker-compose.yml`.
- Open items: auction opening bid, consignment global versus per town, chest counts, more monsters, bosses, events, items, and audio.

## Hosting notes
One VPS (for example 2 vCPU / 4 GB) running Node, Postgres, and Caddy, with Cloudflare for DNS and static files. Estimated $10 to $30 per month lean. These are estimates, not quotes.
