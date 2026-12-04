# IndexedDB upgrade warning: say what is at risk in the other tab

> **For agentic workers:** run the cycle from the main thread with the role-separated agents:
> `/test-first`, `/implement`, `/clean-code-review`, `/refactor`. The test-author never reads
> implementation files and the implementer never reads test files, so the Interfaces block is the
> only contract between them. Pass it to both word for word.

**Goal:** issue #848. When a tab of an older build holds the IndexedDB database `vernacular` at
version 1, a tab of this build cannot upgrade it. From the moment the newer tab asks for the
upgrade, the older tab cannot save. The newer tab's message today only asks the user to close the
other tab. Owner decision of 29 November 2026 (issue comment): the message also says that edits
made in the other tab from now on are not saved, so copy or export them first. No check before the
upgrade request.

**ADR:** none needed. ADR-0211 already records the consequence. One optional dated note line in its
Consequences section may name the new wording (a `docs:` commit after the cycle).

## Global constraints

- Work only in `/Users/dan/workspace/vernacular.wt/indexeddb-upgrade-warning`. Never use
  `git stash`, never use `--no-verify`.
- Conventional Commits, subjects at most 100 characters, no trailers, US English, no em-dash
  characters.
- Lint limits: a function at most 40 lines, a file at most 300, at most 3 parameters, no magic
  numbers.

## File fence

- Product: `storage/indexeddb/open-attempt.ts` (the `OPEN_HELD_UP_MESSAGE` constant only).
- Test: new `storage/indexeddb/open-attempt.test.ts` (jsdom unit project, fake timers, a fake
  `OpenAttempt` whose promises never settle). No browser test is needed: the existing browser tests
  in `indexeddb-directory.browser.test.ts` match `/another tab/i`, which the new text keeps.
- Optional docs: `docs/knowledge/decisions/ADR-0211-stored-indexeddb-records-become-files.md`.
- Nothing else. No UI file changes: the message reaches the page through the existing failure
  path unchanged.

## Interfaces

```ts
// storage/indexeddb/open-attempt.ts (unchanged signatures)
export const OPEN_HELD_UP_MESSAGE: string
export interface OpenAttempt {
  result: Promise<IDBDatabase>
  blocked: Promise<void>
}
export interface OpenWaits {
  totalMilliseconds: number
  afterBlockMilliseconds: number
}
export function waitForOpen(attempt: OpenAttempt, waits: OpenWaits): Promise<IDBDatabase>
```

Wanted message (exact):

> The storage did not open. Another tab of the app may hold it open with an older version. Edits
> made in that tab from now on are not saved, so copy or export them first. Then close that tab and
> try again.

## Cycle 1: the held-up open names what is at risk in the other tab

Behavior: `waitForOpen` on an attempt that never finishes rejects, once `totalMilliseconds` pass,
with an error whose message says that edits made in that other tab from now on are not saved, tells
the user to copy or export them first, and still asks them to close that tab and try again.

- [ ] RED: `test:` new `storage/indexeddb/open-attempt.test.ts`. One test: a fake attempt with
      never-settling `result` and `blocked`, `vi.useFakeTimers()`, advance past
      `totalMilliseconds`, expect the rejection to match `/edits made in that tab from now on are
    not saved/i`, `/copy or export them first/i`, and `/close that tab and try again/i`. Assert
      the text literally; do not import the constant.
- [ ] GREEN: `fix:` change `OPEN_HELD_UP_MESSAGE` to the wanted message.
- [ ] BLUE: `/clean-code-review` (Sonnet, a one-line constant change), then `/refactor` or an
      empty `refactor:` marker commit.
- [ ] Optional `docs:` note in ADR-0211 Consequences: "2026-12-04: the message also says that
      edits made in the older tab from now on are not saved, so copy or export them first (#848)."

## Verify

- `pnpm vitest run storage/indexeddb/open-attempt.test.ts` passes.
- `pnpm vitest run --project storage-browser storage/indexeddb/` (sandbox off) still passes; the
  `/another tab/i` assertions hold.
- `pnpm typecheck && pnpm lint && pnpm format:check`.
- `pnpm rgb:audit` shows test, fix, refactor in order.
