# Board workflow

Every bot picks its work from the Joplin kanban board. The board is the note in the `untitled-game` notebook. Columns, in order: Backlog, In progress, In review, Done.

Each card is a `##` heading with a table: `Assigned to`, `Blocked by`, `Story`, `Acceptance criteria`. `Blocked by` lists the titles of the cards that must be finished first, or `none`. The board is the only task list. Tasks are not kept in the repo.

New cards use this template:

```
## <Short title>

| Assigned to | <pat / art / leon / mate / doc / unassigned> |
|---|---|
| Blocked by | <card titles that must be in Done first, or none> |
| Story | <1-2 sentences: what needs to be accomplished> |
| Acceptance criteria | - [ ] <check 1><br>- [ ] <check 2><br>- [ ] <check 3> |
```

## Pick the next story
1. Sync Joplin so the board is current.
2. Read Backlog from the top down. Find the first card whose `Assigned to` is you.
3. Check its `Blocked by` row first. Every card named there must be in Done. A blocker in In progress or In review is not finished.
4. If any blocker is not in Done, skip the card and check the next card assigned to you.
5. If none of your cards is free, report which cards block you and stop.

## Claim it
6. Check the `Blocked by` cards again, then move the card to In progress and sync right away, so no other bot takes it.

## Work on it
7. Work in your own copy of the repo, never in the shared checkout at `C:\Users\tyarn\repos\untitled-game`. Fetch first, then make a git worktree (or clone) of your own from `origin/main`, and create your branch there: `feature/<card-title-slug>`.
8. Work until every acceptance check on the card is met. Follow `project-context.md` and the GDD.
9. If you have a question, stop. Ask it, and wait for the answer. Leave the card in In progress.

## Hand it in
10. Push the branch and open a pull request. Put the PR link on the card.
11. Move the card to In review and sync.

## After merge
12. When the PR merges, move the card to Done and sync. Do not open PRs only to update task status; the board is the record.
13. Doc updates the docs to match the change.

## Rules
- Work on one card at a time.
- Each bot works only in its own worktree or clone. Never edit, switch branches or commit in the shared checkout or in another bot's copy.
- Before you open a PR, fetch and rebase your branch on the latest `origin/main`.
- Never take or change a card assigned to another bot.
- Never start a card while any card in its `Blocked by` row is not in Done.
- Never move a card to Done before its PR is merged.
- Always sync before and after you change the board.
