# Documentation index

Start with the root [`README.md`](../README.md): how to start, stop and test the game with Docker.

## Docs

| Doc                                                                            | What it covers                                                                            |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| [`../README.md`](../README.md)                                                 | Start, URLs, controls, commands, adding a dependency, stop.                               |
| [`GDD.md`](GDD.md)                                                             | Game design, tech design, decision log (section 16) and the 23-task roadmap (section 17). |
| [`ACCOUNTS.md`](ACCOUNTS.md)                                                   | Accounts, login, characters, saving, migrations.                                          |
| [`DEPLOY.md`](DEPLOY.md)                                                       | One-VPS deployment, update, rollback, backup and restore, local production test.          |
| [`PROTOCOL.md`](PROTOCOL.md)                                                   | WebSocket messages (movement and chat): direction, fields, limits, connection rules.                          |
| [`CONFIG.md`](CONFIG.md)                                                       | Every environment variable: default, range, meaning.                                      |
| [`ARCHITECTURE_REVIEW.md`](ARCHITECTURE_REVIEW.md)                             | Review of architecture, security and hosting cost, written when only Task 1 was built.    |
| [`ART_PIPELINE.md`](ART_PIPELINE.md)                                           | How the client loads and draws the placeholder art (tiles, player sheets, hair and clothing tint, NPC sheets).          |
| [`../packages/shared/README.md`](../packages/shared/README.md)                 | `@game/shared`: modules and exports used by server and client.                            |
| [`../packages/server/README.md`](../packages/server/README.md)                 | `@game/server`: modules, connection rules, tick, interest management, chat, load test.          |
| [`../packages/client/README.md`](../packages/client/README.md)                 | `@game/client`: modules, frame flow, chat box, NPCs, Vite setup.                                          |
| [`../assets/README.md`](../assets/README.md)                                   | Where art and audio go. Tiles are 32x32.                                                  |
| [`../assets/placeholder/README.md`](../assets/placeholder/README.md)           | Placeholder tiles, map, sprites, spells and weapons, and how to rebuild them.             |
| [`../.kiro/steering/project-context.md`](../.kiro/steering/project-context.md) | Project status and key decisions for the coding agents.                                   |

## Testing

- Tests are Vitest files next to the code (`src/*.test.ts`): 9 in `shared`, 7 in `server`, 8 in `client`.
- Run everything in the container: `docker compose run --rm server pnpm test`. One package: `docker compose run --rm server pnpm --filter @game/shared test`.
- Also: `pnpm lint` (eslint), `pnpm format:check` and `pnpm format` (prettier), `pnpm build` (shared first). Run them the same way.
- Load test for interest management: `docker compose run --rm server pnpm --filter @game/server bots -- 50 60`. See the server README.
- Server and client tests read `@game/shared` from `src/`, so no build is needed first.

## CI

One workflow, `.github/workflows/security.yml`, on pull requests, pushes to `main` and every Monday at 07:23 UTC.

| Job    | Check                                            |
| ------ | ------------------------------------------------ |
| `sast` | Semgrep with `p/default`. Fails on any finding.  |
| `sca`  | OSV-Scanner over the repo. Fails on any finding. |

CI does not run tests, lint or build. Run them locally before you open a pull request. `main` is protected: work on a feature branch and merge only after `sast` and `sca` pass.

## Known gaps

- The root README says `git clone <repo>`. That is a placeholder, not a real URL.
- Nothing has run a clean `docker compose up --build` to check the README steps since these docs were written.
