# Board workflow

Every bot picks its work from the Joplin kanban board. The board is the note in the `untitled-game` notebook. Columns, in order: Backlog, In progress, In review, Done.

Each card is a `##` heading with a table: `Assigned to`, `Story`, `Acceptance criteria`. The card template is `tasks/_CARD_TEMPLATE.md`. The task details are in `tasks/`, one file per task.

## Pick the next story
1. Sync Joplin so the board is current.
2. Read Backlog from the top down. Take the first card whose `Assigned to` is you.
3. Skip a card whose task (see `Depends on` in its `tasks/` file) depends on work not yet in Done. Take the next one.
4. If no card is yours, report that and stop.

## Claim it
5. Move the card to In progress and sync right away, so no other bot takes it.

## Work on it
6. Create a branch from `main`: `feature/task-<n>-<slug>`.
7. Work until every acceptance check on the card is met. Follow `project-context.md` and the GDD.
8. If you have a question, stop. Ask it, and wait for the answer. Leave the card in In progress.

## Hand it in
9. Push the branch and open a pull request. Put the PR link on the card.
10. Move the card to In review and sync.

## After merge
11. When the PR merges, move the card to Done and sync. Update the task's status in `tasks/` to done.
12. Doc updates the docs to match the change.

## Rules
- Work on one card at a time.
- Never take or change a card assigned to another bot.
- Never move a card to Done before its PR is merged.
- Always sync before and after you change the board.
