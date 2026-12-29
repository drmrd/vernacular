# Save When Storage Is Nearly Full Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review`, then `/refactor` or an empty marker commit. The test author reads the "Behavior", "Public signatures" and "RED cases" of a cycle and no implementation source.

**Goal:** Finish issue #895. The app saves the project also when the storage is nearly full: a save that lacks room takes it from recovery files that protect nothing newer and runs once more, a project that version 0.5.1 left stuck saves again by itself, and an older recovery copy can no longer replace a newer saved project without a copy of that project.

**Architecture:** Three small changes on the one write path and one on the Restore path. (1) The snapshot store learns to remove its spare files, and the write function of autosave calls that when the save rejects with the name `QuotaExceededError`, then saves a second time. (2) A save that worked removes the snapshots also when it wrote none itself, so no older snapshot is left to be offered. (3) The document store learns to copy the plan file that a save is about to replace into the project's backups. (4) The handle runs that copy as the last step before it ends for a Restore, behind a reserve of room for the save that follows, and a Restore that lacks room for the copy or for that save replaces nothing.

**Tech Stack:** TypeScript, Vitest. Playwright only in the last section.

**Design:** `docs/knowledge/decisions/ADR-0332-a-recovery-copy-that-cannot-be-written-does-not-stop-a-save.md`. Read it first; "decision N" below means its numbered decisions. Decision 2 changed, and decisions 7 and 8 are new, with a table that says store by store why the order is safe. ADR-0119, ADR-0182, ADR-0240 and ADR-0318 carry a note each, and point 8 of section 5.4 in `docs/specs/2026-11-15-session-layer-and-document-identity.md` agrees.

## Global Constraints

- No schema change. No cycle raises `schemaVersion` or `schemaRevision` or touches a published schema folder.
- Safety rule of every cycle: no copy of a project is removed before the new plan file is stored whole, except the spare files that decision 7 names, and those only after the store itself said that it lacks room (an error whose `name` is `QuotaExceededError`). A failure of any other kind removes nothing. A recovered copy and a backup are never removed to make room. The newest rolling snapshot is removed for room only when a recovered copy with the same time holds the same bytes. The one backup that the app removes is a `replaced-by-restore` copy that a Restore wrote itself, when that Restore does not go through.
- `session/` imports no React and uses no DOM global. Lack of room is known by `error.name === 'QuotaExceededError'`, never by `instanceof DOMException`. `app/` names no store.
- ESLint limits: 40-line functions, 300-line files (120 and 300 in tests), 3 parameters, no magic numbers, no boolean flag parameters. `storage/snapshots/snapshot-store.ts` and `storage/documents/document-store.ts` are near or over the file limit, so new logic goes into new files and the classes get thin methods. `createSavePath` in `session/handle/handle-save-path.ts` has 39 counted lines and `createDocumentHandle` in `session/handle/document-handle.ts` has 40, so neither takes a new line.
- Other branches change `session/flows/*`, `session/handle/read-for-open.ts` and `storage/filesystem/folder-access*.ts`. Do not touch the last two. In `session/flows/` only cycle 4 changes an existing file: one call and the doc comment of `restoreSnapshot` in `session/flows/restore-snapshot.ts`. New files in that folder are free.
- The green proof fails on added lines that the RED tests do not run. A `fix:` commit adds only lines that the RED tests of its cycle run. Moving lines to stay under a limit, or any other tidying, goes into the `refactor:` commit. The one exception is named in cycle 4: its `fix:` commit does not pass ESLint without the move, and its RED cases run every moved line.
- The order snapshot, save, report, removal stays for a write in which nothing fails. `session/autosave/create-autosave-write.test.ts`, `session/autosave/create-autosave-report.test.ts` and `app/app-project-menu.test.tsx` keep their expectations. Their hand-built doubles gain two members in cycle 1 and nothing else.
- The banner sentence of the missing recovery copy and the text of the recovery prompt do not change. No cycle adds a control.
- US spelling, no em-dashes, no names of other planner products, invented test buildings only.
- Conventional Commits, subject at most 100 characters, no milestone tags, no trailers. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Lane rules: commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand; never run `git stash`; node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`); heavy commands through `heavy.sh`.
- `refactor:` commits never edit test bodies. A test fix from review lands as `test:`.
- ADR number: only ADR-0332. If a second record seems needed, stop and report.

## The review checked against the code (2026-12-29)

Each case was run on the branch at `97de312e2` with a throwaway test over `limitRoom` (not committed). All three are true.

- Case 1, true. With room for two and a half plan files, `SnapshotStore.writeSnapshot` writes `session-start.json` and the rolling snapshot, the save rejects with "the storage is full", the status is `error`, and both files stay. The next save finds the same room and fails in the same way, and so does every save after it. The stored project stays at the state before the limit.
- Case 2, true. With a `session-start.json` already in `.house-autosave/` and room for half a plan file, the rolling snapshot fails, `ensureSessionStart` writes nothing because the file is there, so nothing is taken back, and the save fails. Nothing in the app removes that file while saves fail, so the project stays stuck after the upgrade. A project of this kind can also open as a handle that leaves its snapshots (the crash copy could not be set aside for lack of room); that handle neither writes nor removes a snapshot, and its save fails too.
- Case 3, true. A save that failed after its snapshot was written leaves `session-start.json` and one rolling snapshot ("state at five"). The next save works while snapshot writes fail ("state at ten" is stored) and removes nothing, because `storeProject` returns before `prune` when no snapshot was written. After a close and a new start the handle offers the snapshot, `restoreSnapshot` stores "state at five", and `.house-backups/` is empty: "state at ten" is gone.
- Case 3 with a foreign writer, true. A plan file that another program wrote after the snapshot is replaced by a Restore in the same way, with no backup. No comparison of times can prevent this: the name of a snapshot carries the clock of this computer, and the plan file carries no trusted time. So the plan closes case 3 twice: no older snapshot is left after a save that worked (cycle 2), and every Restore keeps the stored plan file first (cycles 3 and 4).

## The review of this plan checked against the code (2026-12-29)

Four findings on the first form of this plan. Each was checked by reading the code and counting room as `limitRoom` does (a write needs free room for all its bytes while the old file is there). No test was run for them. All four are true, and the cycles below hold the corrections.

- Finding 1, true. A project that cycle 1 freed was stuck again after its next start. After case 14 of cycle 1 the folder holds the plan file and the rolling snapshot, with room for one and a half plan files. The next open sets the snapshot aside as a recovered copy with the same time and the same bytes, which leaves room for half a plan file, and the handle manages its snapshots. The next save lacks room, there is no `session-start.json`, and the first rule kept the snapshot because it has the highest time. So every save failed, and the only way out was "Delete recovered copy". The snapshot protects nothing there: the recovered copy holds the same bytes, a start and a Restore read the recovered copy first, and a save that works removes the snapshot in any case. Cycle 1 now counts such a snapshot as spare. Case 16 of cycle 1 was named a guard, but it fails today as case 13 does; it is corrected.
- Finding 2, true. The copy of cycle 4 could take the room that the save of the restored document needs. With only the plan file and a recovered copy, and room for one to two plan files, the copy fits, the save after it does not, nothing is spare, and every later save fails. The Restore reported success. On the branch today that Restore works, because it needs room for one plan file. Cycle 4 now holds the room of the save before it writes the copy.
- Finding 3, true. `hasWorkLeft()` is `needsWrite(progress) || queue.latest() !== undefined`. Both are false again once a write has ended. An edit that is made and stored while the copy is written (the timer, Save, the write on a hidden page) leaves no work, so the handle ended with a copy of the older bytes, and the Restore replaced the newer plan file with no copy. Cycle 4 now also runs the step again when a committed change arrived while it ran.
- Finding 4, true. `createSavePath` has 39 counted lines of the 40 allowed, `endOnce` is inside it, and `createDocumentHandle` has 40. `document-handle.ts` passes `savePath.handOver` by reference, so it needs no change. Cycle 4 now puts the loop and the step into a function at module level.

## Facts this plan relies on (checked on the branch, 2026-12-29)

- `storeProject(config, progress, project)` in `session/autosave/autosave-write.ts` is the one write function. Save, the timer, `flush()`, `close()` and the hand-over reach it through the queue of `createAutosave`. The caller sets the status from whether `storeProject` resolved or rejected, so a second save inside it is not seen as an error.
- `DocumentStore.save` rejects with the very error of the directory write. No production code names `QuotaExceededError` today.
- `createHandleAutosave` in `session/handle/document-handle.ts` passes the `ProjectSnapshots` of the handle to `createAutosave` as `snapshots`. A handle keeps one `ProjectSnapshots` object for its life, and a Restore gives the same object to the handle it creates. `createProjectSnapshots(directory, options?)` in `storage/documents/project-snapshots.ts` builds one `SnapshotStore` and an object literal that names each member, so a new member is wired there.
- `.house-autosave/` holds `session-start.json`, rolling `snapshot-<ms>.json` (the name comes from the `now` option of the store) and `recovered-<ms>.json`. `prune()` removes `session-start.json` and every file of the shape `snapshot-<anything>.json`. No code reads `session-start.json` for a restore; it is only written, listed and removed. `hasRestorableCopy` and `restore` take the rolling snapshot with the highest time in its name that decodes, but a recovered copy that is not empty comes before every rolling snapshot.
- `setAsideRecoveredCopy()` copies the rolling snapshot with the highest time, byte for byte, to `recovered-<the same ms>.json` and leaves the snapshot where it is. An open calls it; when it fails, the handle leaves its snapshots. `prune()` after a save that worked removes the snapshot and keeps the recovered copy.
- A handle leaves its snapshots (writes and removes none) when a refused copy could not be moved to the backups, when the crash copy could not be set aside as the recovered copy, and during a rename of a closed project. `progress.leavesSnapshots` says so inside `storeProject`; `config.snapshots` is still set then.
- `handle.snapshots` is the object of `snapshotsOfHandle` in `session/handle/document-handle.ts`, which spreads every member of the `ProjectSnapshots` it got, so a new member reaches a flow without a change there. `internals.stored()` is false for a project that the store does not hold yet, which includes a project whose first save was interrupted (its empty plan file is removed at the open).
- `encodeForSave` in `storage/documents/save-target.ts` decides the file a save writes: `vernacular.json`, or this build's own second plan file when `vernacular.json` was written by a newer build. An empty plan file counts as none.
- `writeBackup(directory, kind, { version, bytes })` in `storage/documents/document-backups.ts` writes `<kind>-v<version>-<digest>.json` under `.house-backups/` and writes nothing when a file of that name with bytes is there. `storedVersionOf(decoded)` gives 0 for bytes that do not decode. Backups are never removed (ADR-0182); cycle 4 makes the one exception. `const LABELS: Record<RecoveryCopyKind, string>` in `editor/projects/recovery-copy-text.ts` needs a label for each kind.
- `restoreSnapshot(current)` in `session/flows/restore-snapshot.ts` reads and judges the copy first (`prepareRestore`), then calls `internals.handOver()`, then creates the new handle and saves. A copy that is refused ends the flow before the hand-over.
- `endOnce` in `session/handle/handle-save-path.ts` commits the change in progress, flushes while work is left, and only then sets `closed`. A flush that fails returns before that, so the handle stays open with its lock. The last check of `hasWorkLeftOnceCommitted(parts)` and `state.closed = true` run in one turn, with no `await` between them. `autosave.hasWorkLeft()` is `needsWrite(progress) || queue.latest() !== undefined`, and both are false once a write has ended. `document-handle.ts` passes `savePath.handOver` by reference into the internals.
- The app keeps the open project when a flow fails while a handle is installed (`settleFlow` in `app/use-open-project.ts`). `onRestore` in `app/use-workspace-state.ts` shows a failure through `notify(result, { action: 'Restore' })`, and `openFailureReason` gives `failure.message` for the kind `storage-unavailable`. So a fixed sentence as that message reads "Restore failed: <sentence>" with no change in `app/`. The prompt stays unless the kind is `did-not-restore`.
- Test support that exists: `limitRoom(ports, freeBytes)` in `session/handle/limited-room-test-kit.ts` (a write rejects with `new DOMException('the storage is full', 'QuotaExceededError')` when its bytes exceed the free room, a write that works takes the bytes the file gains, a removal frees the bytes of the file); `failSnapshotWrites(ports)` in `session/handle/failed-snapshot-test-kit.ts`; `failSaves`, `createTestPorts`, `placeDocument`, `openOrThrow`, `rename`, `storedName`, `wrapSnapshots`, `recordSnapshots` in `session/handle/handle-test-kit.ts`; `writeReadableCopy`, `openProject`, `namesIn`, `autosaveNames`, `AUTOSAVE_PATH`, `backupFolderOf`, `ROLLING_PREFIX`, `RECOVERED_PREFIX` in `session/handle/handle-refused-snapshots-test-kit.ts`; `openStored`, `snapshotRecovered`, `RECOVERED_NAME` in `session/flows/restore-snapshot-test-kit.ts`; `storeOver`, `rootHolding`, `rootHoldingFiles`, `newerVersionBytes`, `backupsOf`, `backupNameOf`, `BackupRefusingDirectory`, `DISK_FULL_MESSAGE`, `rejectionOf` in `storage/documents/document-store-test-kit.ts`; `holding` in `storage/snapshots/snapshot-set-aside-test-kit.ts`.

## Review Focus

- Order of removal and write in cycle 1: a removal happens only after a save rejected with the name `QuotaExceededError`, and never touches the last snapshot this open project wrote, a recovered copy or a backup. The newest rolling snapshot goes only when a recovered copy with the same time holds the same bytes; bytes are compared, not names alone.
- One retry only. A third save, or a retry after another kind of error, is a defect.
- Cycle 2 removes snapshots only after the save resolved, and never from a handle that leaves its snapshots.
- Cycle 4: the copy is made after the last flush and before `closed` is set. The new function must not open a wait between the last check and `closed`: an edit that arrives in such a wait is accepted and never written. The step runs again after a committed change that arrived while it ran, also when that change is stored already. A step that fails leaves the handle open, the lock held, the stored project and the recovered copy as they were, and no `session-start.json` that this Restore wrote.
- Cycle 4: the reserve is written before the copy, never after it, and only for a project that the store holds.
- No `refactor:` hunk hides in a `fix:` commit.

---

### Cycle 1: A save that lacks room frees the spare recovery files and runs once more

- **Behavior:** When the save of the plan file rejects with an error whose `name` is `QuotaExceededError`, the write removes the spare recovery files of the project and saves a second time. A handle that manages its snapshots removes `session-start.json` and every rolling snapshot except two: the one with the highest time in its name (the one the next start offers) and the last one that this open project wrote. A rolling snapshot is also spare, even when it has the highest time in its name, when a recovered copy with the same time and the same bytes is there. The recovered copy stays, and it is the one that a start offers and a Restore reads. The last snapshot that this store object wrote is still kept. A handle that leaves its snapshots removes only `session-start.json`. When the second save works, the write goes on as after any save that worked, the status is `saved`, and the first failure is neither shown nor logged. When the second save fails too, the status is `error` with the message of the second failure, and there is no third save. A failure with another name removes nothing and is not retried. A removal that fails goes to `console.error` and the second save still runs. Recovered copies, backups and files of other names are never removed. (Decision 7.)
- **Public signatures:**

  ```ts
  // storage/snapshots/snapshot-store.ts
  class SnapshotStore {
    /**
     * Removes `session-start.json` and every file that `prune()` removes, except the rolling
     * snapshot with the highest time in its name and the last rolling snapshot that this
     * store object wrote. The snapshot with the highest time goes too when `recovered-<the
     * same time>.json` holds the same bytes and is not empty, unless this store object wrote
     * it last. Keeps `recovered-*.json` and every file that `prune()` keeps. Reads no clock.
     * Tries every removal; rejects with the first error after the rest were tried. A read
     * for the comparison that rejects keeps the snapshot and counts as such an error.
     */
    releaseSpareCopies(): Promise<void>
    /** Removes `session-start.json` and nothing else. Resolves when the file is absent. */
    releaseSessionStart(): Promise<void>
  }

  // storage/documents/project-snapshots.ts: the same two members on `ProjectSnapshots`.

  // session/autosave/create-autosave.ts
  export interface SnapshotRoom {
    releaseSpareCopies(): Promise<void>
    releaseSessionStart(): Promise<void>
  }
  // AutosaveConfig.snapshots?: SnapshotWriter & SnapshotPruner & SnapshotRoom
  ```

  No other signature changes. `DocumentHandle`, `SaveOutcome` and the save status keep their shape.

- **Test files:** new `storage/snapshots/snapshot-store-spare-copies.test.ts`; new `session/autosave/create-autosave-short-of-room.test.ts`; new `session/handle/save-takes-room-from-spare-copies.test.ts`.
- **RED cases:**
  1. Store, `releaseSpareCopies`: a folder with `session-start.json`, three rolling snapshots, one `recovered-<ms>.json` whose time no rolling snapshot has, and a file of another name. After the call the highest rolling snapshot, the recovered copy and the other file are left. The backups folder and the plan file are untouched.
  2. Store, clock set back: an earlier store wrote `snapshot-2000.json`; a store with `now: () => 1000` writes its snapshot and a `snapshot-1500.json` is planted. After `releaseSpareCopies` on the second store, `snapshot-2000.json` and `snapshot-1000.json` are left and `snapshot-1500.json` is gone.
  3. Store: a store that wrote nothing keeps only the highest rolling snapshot. A `snapshot-abc.json` goes, as with `prune()`. An empty or absent folder resolves.
  4. Store, `releaseSessionStart`: removes `session-start.json` and leaves every rolling snapshot and recovered copy; resolves when the file is absent.
  5. Store: a removal that rejects does not stop the other removals, and the call rejects with that error.
  6. Autosave, doubles that log their calls: the snapshot is written, the first save rejects with an error named `QuotaExceededError` (once as a `DOMException`, once as a plain `Error` whose `name` was set), the second resolves. The log is `writeSnapshot, save, releaseSpareCopies, save, prune`; the status listener hears `pending` then `saved` and never `error`; `onReport` is called once; `console.error` is not called.
  7. Autosave: the first save rejects with `new Error('disk full')`. One save, no release, status `error`.
  8. Autosave: both saves reject for lack of room. Two saves and no third, one release, no `onReport`, no `prune`, status `error` once, and `save()` rejects with the second error.
  9. Autosave: `releaseSpareCopies` rejects. The second save still runs and `console.error` is called once.
  10. Autosave that leaves its snapshots (`leaveSnapshots()` called): the save rejects for lack of room, then resolves. The log holds `releaseSessionStart` and neither `releaseSpareCopies`, `writeSnapshot` nor `prune`.
  11. Autosave without `snapshots` in its config: a save that rejects for lack of room runs once.
  12. Handle, room for two and a half plan files (the steps of `openWithRoomFor` in `session/handle/save-with-little-room.test.ts`: open, save once, then `limitRoom`): two edits saved one after the other both give `{ ok: true }`, status `saved`, the stored name of the edit, an empty `.house-autosave/`, `recoveryCopyMissing()` false, and `console.error` not called. Today both fail with "the storage is full" and the stored name stays.
  13. Handle, a leftover of 0.5.1: after the opening save, write `session-start.json` with the bytes of a plan file into `.house-autosave/`, then limit the room to half a plan file. Two edits saved one after the other are both stored with status `saved`, `.house-autosave/` is empty after each, and `recoveryCopyMissing()` is true. Today both fail and the file stays.
  14. Handle that leaves its snapshots: durable ports with a stored project and `writeReadableCopy(ports)` (which leaves `session-start.json` and one rolling snapshot), then `limitRoom` at half a plan file, then `openProject(ports)`; the handle leaves its snapshots because the copy cannot be set aside. An edit is saved and stored, `session-start.json` is gone, the rolling snapshot is still there, and `ports.workspace.snapshots(PROJECT_ID).isRecoverable()` is true. Today the save fails.
  15. Handle, guard that passes today: with `failSaves(ports.workspace, log)` an edit is not saved, the log holds one save, and `session-start.json` and the snapshot of this write are both in `.house-autosave/`.
  16. Handle: a project opened after a crash (its recovered copy is set aside), then room limited to half a plan file. The edit is saved and stored, the `recovered-*.json` file is still there with its bytes, and `.house-autosave/` holds no other file. Today the save fails, as in case 13.
  17. Store, a snapshot that the recovered copy repeats: `snapshot-<T>.json` and `recovered-<T>.json` with equal bytes, and an older rolling snapshot. After `releaseSpareCopies` on a store that wrote nothing, only the recovered copy is left, with its bytes. With different bytes in the two files, and with an empty `recovered-<T>.json`, `snapshot-<T>.json` stays. With equal bytes and `recovered-<U>.json` of another time, it stays. When this store object wrote `snapshot-<T>.json` itself (`now: () => T`, then a planted `recovered-<T>.json` with the same bytes), it stays.
  18. Store: the read of `recovered-<T>.json` rejects. `snapshot-<T>.json` stays, `session-start.json` still goes, and the call rejects with that error.
  19. Handle, the next start after case 14: go on from the end of case 14, close the handle, open again with `openProject(ports)` on the same limited directory (the open now sets the crash copy aside, so this handle manages its snapshots), then save two edits one after the other. Both are stored with status `saved`, and the one `recovered-*.json` is still there with the bytes of the crash copy. Without the rule of case 17 both saves fail: the snapshot has the highest time and nothing else is spare.
- **Same RED step:** the hand-built snapshot doubles of autosave gain `releaseSpareCopies` and `releaseSessionStart` (both resolve, and log their name where the double logs): `session/autosave/create-autosave-transaction.test.ts`, `session/autosave/create-autosave-report.test.ts`, `session/autosave/create-autosave-write.test.ts`, `session/autosave/create-autosave-failed-snapshot.test.ts`. No expectation in these files changes. Doubles built with `wrapSnapshots` or `Object.assign` over real snapshots need nothing. The three cases of `session/handle/save-with-little-room.test.ts` stay as they are and stay true.
- **Implementer may touch:** `storage/snapshots/snapshot-store.ts`, a new `storage/snapshots/spare-copies.ts`, `storage/documents/project-snapshots.ts`, `session/autosave/autosave-write.ts`, `session/autosave/create-autosave.ts`.
- **GREEN approach:** The store remembers the name of its last rolling write in a field. The choice of what goes is a pure function in `spare-copies.ts` over the listed names, that name, and the names of the rolling snapshots that a recovered copy repeats; the two methods of the class list, choose and remove. Finding the repeated ones is a second function in `spare-copies.ts`: for each rolling snapshot whose time a `recovered-<ms>.json` shares, it reads both files and compares their bytes; no other file is read. In `storeProject`, wrap the save: on a rejection named `QuotaExceededError` with `config.snapshots` set, call the release through `callGuardedAsync` (`releaseSessionStart` when `progress.leavesSnapshots`, else `releaseSpareCopies`), then call `saveAndReport` once more and let its rejection pass. Read the name through a small guard such as `isLackOfRoom(error: unknown): boolean` in `autosave-write.ts`. Do not move the existing lines of `storeProject`.
- **Commits:** `test: expect a save that lacks room to take it from spare recovery files` / `fix: free spare recovery files and save once more when a save lacks room`
- [ ] RED, GREEN, BLUE

### Cycle 2: A save that worked removes the older snapshots also without one of its own

- **Behavior:** After the plan file is stored, the write removes the snapshots of the project whether or not it wrote one itself. A save that worked without a snapshot still reports the recovery copy as missing, and then removes. So a snapshot that is older than the stored project is not left behind, and the next start offers nothing. A handle that leaves its snapshots removes none, as before. A save that failed removes none, as before. (Decision 2.)
- **Public signatures:** none change.
- **Test files:** new `session/handle/older-recovery-copy.test.ts`; changed `session/handle/save-without-recovery-copy.test.ts`, `session/handle/restore-without-recovery-copy.test.ts`, `session/handle/handle-snapshots.test.ts`, `session/autosave/create-autosave-failed-snapshot.test.ts`.
- **RED cases:**
  1. The steps of the review, on durable ports: open; `failSaves` so that the save of the edit "State at five" fails after its snapshot was written; put the real save back; `failSnapshotWrites`; the edit "State at ten" is saved; close. `.house-autosave/` holds no rolling snapshot and no `session-start.json`. A handle opened on `createTestPorts({ root: ports.root, durable: true })` answers `hasRestorableCopy()` false, and the stored name is "State at ten". Today the snapshot of "State at five" is offered.
  2. The same steps with a clock that was set back between the two saves (fake timers and `vi.setSystemTime` to an earlier time): the same result.
  3. Autosave order: the snapshot write rejects and the save resolves. The log is `writeSnapshot, save, prune`, and with the recovery-copy listener `writeSnapshot, save, missing, prune`.
  4. Guard that passes today: an autosave that leaves its snapshots never calls `prune`.
- **Same RED step (tests that hold the old rule):**
  - `session/handle/save-without-recovery-copy.test.ts`, "the old snapshots of a write whose snapshot failed": the files are gone after the save that worked without a snapshot (`after` is empty), and the title says so.
  - `session/handle/restore-without-recovery-copy.test.ts`, "keeps a snapshot that is newer than the copy it answered": the rolling snapshots are `[]` after the Restore, as they are when snapshot writes work, and the title says so. Its two neighbors stay.
  - `session/handle/handle-snapshots.test.ts`, "a snapshot write that fails stops neither the store save nor the saved status, and prunes nothing": the log ends with `prune:<id>`, and the title says so.
  - `session/autosave/create-autosave-failed-snapshot.test.ts`: "saves, reports once, and prunes nothing when the snapshot write %s" and the row of `TOLD` that ends in `missing` gain `prune` (case 3).
  - `session/autosave/create-autosave-write.test.ts` "keeps the snapshot without pruning and reports error when the canonical save fails" stays as it is.
- **Implementer may touch:** `session/autosave/autosave-write.ts`.
- **GREEN approach:** In `storeProject`, after the save and the check of `progress.leavesSnapshots`: report `'missing'` when no snapshot was written, then call the guarded `prune()` in both cases. Correct the doc comment of the function.
- **Commits:** `test: expect no older copy to be offered after a save without a snapshot` / `fix: remove the older snapshots after a save that worked without one`
- [ ] RED, GREEN, BLUE

### Cycle 3: The document store keeps the plan file that a restore is about to replace

- **Behavior:** On request, the document store copies the stored plan file of a project into its backups, byte for byte, under the new kind `replaced-by-restore`. The file copied is the one that `save` would write to: `vernacular.json`, or, when `vernacular.json` was written by a newer build, this build's own second plan file. The call resolves without a write when there is no such file, when it is empty, or when the same bytes are kept already. It rejects with the error of the directory when the copy cannot be written. It removes and replaces nothing. The failed-open dialog lists the copy as "The project that a restored copy replaced". (Decision 8, storage half.)
- **Public signatures:**

  ```ts
  // storage/documents/document-backups.ts
  // BACKUP_KINDS gains 'replaced-by-restore' as its last entry.

  // storage/documents/document-store.ts
  class DocumentStore {
    /**
     * Copies the file that `save(id, ...)` writes to into `<id>/.house-backups/` as
     * `replaced-by-restore-v<version>-<digest>.json`. `version` is the schema version of the
     * stored bytes, 0 when they do not decode.
     */
    keepBeforeRestore(id: string): Promise<WrittenCopy | undefined>
  }

  // editor/projects/recovery-copy-text.ts
  // LABELS['replaced-by-restore'] = 'The project that a restored copy replaced'
  ```

- **Test files:** new `storage/documents/document-store-keep-before-restore.test.ts`; changed `storage/documents/document-store-recovery-copies.test.ts`, `editor/projects/recovery-copy-text.test.ts`.
- **RED cases:**
  1. A stored plan file: after the call the backups hold one file, named `backupNameOf('replaced-by-restore', CURRENT_SCHEMA_VERSION, bytes)`, with the same bytes. The plan file is unchanged.
  2. Called twice: one file. Called again after a save that changed the project: two files.
  3. No plan file, and an empty plan file: no backup, and the call resolves.
  4. `vernacular.json` from a newer build (`newerVersionBytes()`) beside this build's second file: the bytes of the second file are kept and those of `vernacular.json` are not.
  5. `vernacular.json` from a newer build and no second file: no backup.
  6. Bytes that do not decode (not JSON): kept under `v0`.
  7. `BackupRefusingDirectory`: the call rejects with `DISK_FULL_MESSAGE`, and the tree of the project is as before.
  8. `recoveryCopies(id)` lists the copy with the kind `replaced-by-restore`, and `recoveryCopyLabel` gives "The project that a restored copy replaced".
- **Same RED step:** `'replaced-by-restore'` joins `EVERY_BACKUP_KIND` in `storage/documents/document-store-recovery-copies.test.ts` (the case that writes one backup of each kind then covers it), and its label joins `EXPECTED_LABELS` in `editor/projects/recovery-copy-text.test.ts`. No story and no other test names the kinds.
- **Implementer may touch:** `storage/documents/document-backups.ts`, `storage/documents/document-store.ts`, a new `storage/documents/keep-before-restore.ts`, `storage/documents/save-target.ts` (only to export the choice of the file a save writes, if it is not exported), `storage/documents/recovery-copies.ts` (only if a kind must be named there), `editor/projects/recovery-copy-text.ts`.
- **GREEN approach:** `keep-before-restore.ts` reads `vernacular.json`, decodes it with the options of the store, takes the second file when the failure is `newer-version` (the same rule as `encodeForSave`; share the helper, do not copy it), and calls `writeBackup` with `storedVersionOf`. The method on the class is one call. `document-store.ts` is long already; add the method and its comment and nothing else.
- **Commits:** `test: expect the store to keep the plan file that a restore replaces` / `fix: keep the stored plan file in the backups on request before a restore`
- [ ] RED, GREEN, BLUE

### Cycle 4: A restore keeps the stored project in the backups first

- **Behavior:** A Restore copies the stored plan file to the project's backups before it replaces it. The copy is the last step of the open project before it ends: the handle writes what is unsaved, runs the step, and ends with no wait in between. The step runs again when a committed change arrived while it ran, whether or not that change is stored by then, or when work is left; the handle writes what is unsaved before each run.

  The Restore goes on only when both the copy and the save after it have room. When either lacks room, it is refused with the same sentence. A backup or helper file that this try made does not stay, and the open project can still save. The room of the save is held by `session-start.json`: for a project that the store holds, the step first writes the restored document under that name when no such file with bytes is there, then writes the copy, and after the copy makes sure of the file again in the same way. A save with no edit during the copy can release or prune the file and leaves no work, so the step would not run again. When the copy fails, the step removes the `session-start.json` that this Restore wrote; one that was there before stays. When the copy works, the save of the restored document finds its room there, because cycle 1 releases that file when the save lacks room. A project that the store does not hold gets no reserve, since no copy takes room from its save.

  A Restore that is refused gives a failure of the kind `storage-unavailable` whose message is the fixed sentence below. The open project stays open with its lock and saves as before, the stored project and the recovered copy are as they were, and the error of the store goes to `console.error`. The user reads "Restore failed: The saved project could not be copied to its backups first, so nothing was replaced. The storage may be full." and the prompt stays. A project with no plan file, or an empty one, has nothing to keep, and its Restore runs. No times are compared, so the rule holds with a clock that was set back and with a plan file that another program wrote. A copy that is refused (`did-not-restore`) or absent (`nothing-to-restore`) writes no backup of this kind and no reserve, as today. (Decision 8, session half.)

- **Public signatures:**

  ```ts
  // session/handle/handle-internals.ts (and SavePath.handOver in handle-save-path.ts)
  interface HandleInternals {
    /**
     * Ends the handle and gives its lock over. `beforeEnd`, when given, runs after the last
     * write and before the handle ends. It runs again, after a write of what is unsaved, when
     * a committed change arrived while it ran or when work is left. A step that rejects gives
     * `{ ok: false, message }` and leaves the handle open, as a write that failed does.
     */
    handOver(beforeEnd?: () => Promise<void>): Promise<HandOver>
  }

  // storage/snapshots/snapshot-store.ts
  class SnapshotStore {
    /**
     * Writes `session-start.json` with the encoded project when no such file with bytes is
     * there, and resolves with whether this call wrote it. Rejects with the error of the
     * directory. Touches no other file.
     */
    reserveSessionStart(project: Project): Promise<boolean>
  }

  // storage/documents/project-snapshots.ts: the same member on `ProjectSnapshots`.

  // session/flows/restore-snapshot.ts: restoreSnapshot(current) keeps its signature.
  // The failure of a Restore that lacks room for the copy or for the save after it:
  //   { ok: false, failure: { kind: 'storage-unavailable', message: STORED_PROJECT_NOT_KEPT } }

  // session/flows/keep-stored-before-restore.ts (new)
  export const STORED_PROJECT_NOT_KEPT =
    'The saved project could not be copied to its backups first, so nothing was replaced. The storage may be full.'
  ```

  The tests write the sentence out; they do not import the constant. `internalsOf(handle)` from `session/handle/handle-internals.ts` reaches `handOver`. `releaseSessionStart()` is the member of cycle 1.

- **Test files:** new `session/flows/restore-snapshot-keeps-stored.test.ts`; new `session/flows/restore-snapshot-room.test.ts`; new `session/handle/hand-over-last-step.test.ts`; new `storage/snapshots/snapshot-store-reserve.test.ts`.
- **RED cases:**
  1. Flow: a project stored as "State at ten" with a readable snapshot of an older state. After `restoreSnapshot`, the backups folder holds one `replaced-by-restore-v<n>-<digest>.json` whose bytes are the plan file as it was stored before, and the stored project is the restored one.
  2. Flow: an edit that was not saved when Restore ran is in the kept copy (the copy holds the name of that edit).
  3. Flow: the plan file was written by another program after the open (`ports.root.writeFile` on the plan path with other valid bytes, no edit in the handle). The kept copy holds those bytes.
  4. Flow: a clock that was set back (fake timers and `vi.setSystemTime`), so that the snapshot carries a later time than the save. The copy is kept all the same.
  5. Flow: writes to `.house-backups/replaced-by-restore` reject. The result is `{ ok: false, failure: { kind: 'storage-unavailable', message: <the sentence> } }`; `console.error` got the error of the store; the handle is not closed and a later `save()` gives `{ ok: true }`; the stored bytes are as before; the names under `.house-autosave/` are as before; `isRecoverable()` is still true; `ports.locks.heldIds()` still holds the project.
  6. Flow: a project that was never stored and one whose plan file is empty: no backup, and the Restore gives the restored document.
  7. Flow: an edit dispatched while the first copy is written (the write of the copy renames the project once, then passes through) ends in two kept copies, and the second holds the edit.
  8. Flow, guard that passes today: a save of the open project that fails still gives `flush-failed`, and no backup is written.
  9. Handle: `handOver(step)` on a handle with an unsaved edit calls the step once, after the edit is stored (the step reads the stored name).
  10. Handle: a step that rejects gives `{ ok: false, message }` with the message of the error; `isClosed()` is false, the lock is held, the save status is unchanged, and a later `save()` and `close()` work.
  11. Handle: a step that edits the project on its first call is called twice, and the edit is stored before the second call.
  12. Handle, guard that passes today: `handOver()` with no step ends the handle as before.
  13. Handle, an edit that is stored during the step: a step that edits the project and awaits `handle.save()` on its first call is called twice. After that save no work is left, so only the change that arrived tells the handle to run the step again.
  14. Flow, the same through the copy: the first write of the copy renames the project and awaits `handle.save()`, then passes through. Two copies are kept, and the last one holds that name, which is the plan file that the Restore replaced.
  15. Flow, room for the copy and not for the save (durable ports; `writeReadableCopy`, open, one edit saved so that only the plan file and the recovered copy are left, then `limitRoom` at one and a half plan files): the Restore gives `storage-unavailable` with the sentence. No `replaced-by-restore` file and no `session-start.json` stay, the recovered copy stays with its bytes, the handle is open, and a later edit is saved and stored. Without the reserve the Restore reports success and no later save works.
  16. Flow, room for both: the same setup with `limitRoom` at two and a half plan files. The result is `{ ok: true }`, the restored document is stored, the status of the new handle is `saved`, one `replaced-by-restore` copy holds the plan file as it was, and a further edit on the new handle is saved and stored.
  17. Flow, a failed copy after a reserve that an earlier run made: the first write of the copy renames the project and passes through, and the second write of the copy rejects, on a handle opened with `openLeavingSnapshots` and no `session-start.json` at the start. The Restore gives the sentence and no `session-start.json` is left.
  18. Flow, guard that passes today: a project that was never stored (opened with `create`, no plan file) with one planted `recovered-<ms>.json` that decodes, and `limitRoom` at half of that file. The Restore gives `{ ok: true }` and the session of the new handle holds the recovered name; nothing is written under `.house-backups/` and no `session-start.json` is left. Its save fails for lack of room, as today. The result is not the sentence.
  19. Store, `reserveSessionStart`: with no `session-start.json` the call writes the encoded project under that name and resolves `true`; `releaseSessionStart()` then removes it. With an empty `session-start.json` it does the same.
  20. Store: with a `session-start.json` that has bytes, the call resolves `false` and the bytes are as before. No rolling snapshot, recovered copy or other file is written or removed in cases 19 and 20.
  21. Store: the write rejects. The call rejects with that error.
- **Same RED step:** none of the restore tests that exist counts every backup after a Restore that worked (`session/flows/restore-snapshot-edges.test.ts` and `-refused` count backups only after a refused copy, which ends before the hand-over; `session/handle/handle-refused-snapshots.test.ts` filters on the refused kind; the Restore in `session/handle/open-document-handle-interrupted-first-save.test.ts` has an empty plan file). If a test of `session/`, `app/` or `editor/` fails in GREEN because it lists the whole backups folder after a Restore, or because a Restore from a handle that leaves its snapshots now leaves a `session-start.json`, it changes in a `test:` commit before the `fix:` commit, not in the `fix:` commit. Doubles built with `wrapSnapshots` or `Object.assign` over real snapshots get the new member by themselves.
- **Tests that changed before the `fix:` commit (found in GREEN, 2026-12-29):** nine tests that exist failed with the code of this cycle for two reasons that the line above did not foresee: six in the first run of GREEN, and three more, which fail only in some runs, in the second. They change in two `test:` commits before the `fix:` commit, and they pass with and without the code of this cycle.
  - The copy waits for the digest in its file name, which takes more than turns of the microtask queue. So the save of the restored document starts later than `settle()` waits. Five tests hold the saves with `gateSaves` and ended that save after a fixed number of turns: two in `session/flows/restore-snapshot.test.ts` ("a save that runs in the old handle ends before the new handle writes", "the saves of a restore during a running save are stored in order, the restored document last"), the two of "a close of the old handle during a running restore" in `session/flows/restore-snapshot-hand-over.test.ts`, and "a restore while a save runs still restores the crash copy" in `session/handle/handle-recovered-copy.test.ts`. They now wait for that save with `untilSaveHeld()`, a new member of the gate in `session/autosave/save-gate-test-kit.ts`. What they expect is unchanged.
  - For the same reason the old handle ends later, and its wait for the record writes (`RECORD_WAIT_MS`) starts only after the copy. Three tests hold the record writes with `gatePuts` and moved the fake clock past that limit after a fixed number of turns, so in some runs the clock moved before the timer of the wait was set, and the Restore never ended: "a restore that cannot build its handle stops the records when it frees the lock" and "a restored handle's close stops the records of the keeper that it shares" in `session/handle/handle-record-released.test.ts`, and "a restore goes on when a record write of the old handle does not end in time" in `session/handle/handle-record-wait.test.ts`. They now wait with `untilRecordWaitStarts(handle)` from the new `session/handle/record-wait-test-kit.ts`, which resolves when the handle asks its record keeper to wait, in the turn in which the timer is set. They ask for it before the Restore starts and wait for it before they move the clock. "a restore stays pending while a record write of the old handle is held, before the time limit" in `session/handle/handle-record-late-write.test.ts` did not fail, but it could pass because the copy was still being written and not because the record write was held, so it waits in the same way. What the four tests expect is unchanged. A test that moves a fake clock around a Restore and fails in GREEN for this reason gets the same wait, in a `test:` commit before the `fix:` commit.
  - `session/handle/recovery-copy-missing.test.ts`, "is not missing before a save of its own worked, whatever the old handle had", restored while every write under `.house-autosave/` failed. Decision 8 stops such a Restore: the reserve cannot be written. The test now puts a `session-start.json` with bytes there before the Restore, so the reserve writes nothing, the Restore runs, and the new handle still writes no snapshot of its own. With snapshot writes that work, the first snapshot of the new handle would clear the answer, and the test would no longer tell a handle that took the answer over from one that did not.
- **Implementer may touch:** `session/handle/handle-save-path.ts`, `session/handle/handle-internals.ts`, `storage/snapshots/snapshot-store.ts`, `storage/documents/project-snapshots.ts`, a new `session/flows/keep-stored-before-restore.ts`, and in `session/flows/restore-snapshot.ts` the one call of `handOver` and the doc comment. `session/handle/document-handle.ts` does not change: it passes `savePath.handOver` by reference, and `createDocumentHandle` is at the function limit. `session/flows/project-lock-for.ts` calls `handOver()` without a step and does not change.
- **GREEN approach:**
  - Put the flush loop and the step into one new function at module level, for example `writeThenRunLastStep(parts, flush, beforeEnd)`, and let `endOnce` call it. This is part of the `fix:` commit because every line of it runs in the RED cases: 8 (failed flush), 9, 10, 11, 12 and 13. `createSavePath` has one line to spare, so `endOnce` must get shorter by what the step adds.
  - Keep the last check and `state.closed = true` in one turn. An `await` of the new function in `endOnce` puts a turn between them, in which an edit is accepted and then never written. Either the new function gets the closing as a callback (it sets `state.closed` and disposes autosave) and calls it right after its last check, or `endOnce` checks `hasWorkLeftOnceCommitted(parts)` once more after the `await` and goes round again.
  - The step runs again when a committed change arrived while it ran: the function subscribes to `parts.session` for the time of the step and of the commit of the change in progress after it, notes a change whose `committed` is not null, and unsubscribes. It goes round (flush, then the step) while such a change was seen or `hasWorkLeftOnceCommitted(parts)` is true. A rejection of the step returns `failedWith(error)` before `state.closed` is set. `close()` passes no step.
  - `reserveSessionStart` on the class is thin: encode as `writeSnapshot` does, look at `byteLengthOf` of the path, write. `snapshot-store.ts` is over the file limit already; add the method and its comment and nothing else.
  - The new flow file holds the sentence and one function that calls `internals.handOver` with the step. The step, at each run: when `internals.stored()` is true, call `reserveSessionStart` of `current.snapshots` with the restored project and note in a variable of the function whether any run wrote the file; then call `internals.store.keepBeforeRestore(internals.request.id)`, then, on the same condition, call `reserveSessionStart` again, because a save with no edit during the copy can remove the file. When any call rejects, the step remembers and logs the rejection, and rejects. When the hand-over fails, because of the step or because the last write of the open project failed, the function removes, each through a guarded call, the reserve if a run of this Restore wrote it and every copy that `keepBeforeRestore` reported as written by this Restore. A copy with the same bytes from before is not reported, so it stays. `internals.stored()` is read inside the step, after the last write, because that write can be the first save of the project. The function gives back either the hand-over or the fixed failure; a failed flush still becomes `flushFailed()` in `restoreSnapshot`. Nothing else in `restoreSnapshot` moves.
- **Commits:** `test: expect a restore to keep the stored project in the backups first` / `fix: keep the stored project in the backups before a restore replaces it`
- [ ] RED, GREEN, BLUE

---

## After the cycles (coordinator)

- [ ] Browser journeys in `e2e/tests/journeys/storage-that-fails-for-a-while.spec.ts`, skipped on WebKit like their neighbors (no main-thread `createWritable` there): (a) a storage double that counts its room, with room for two and a half plan files: two edits are both saved and the status says so; (b) a `session-start.json` planted in the autosave folder of a project and room for half a plan file: the next edit is saved after a reload, with no step by the user; (c) a Restore of a recovered copy leaves a `replaced-by-restore-` file in the backups folder of the project and the next edit of the restored project is saved, and with writes to that file refused the toast reads "Restore failed: The saved project could not be copied to its backups first, so nothing was replaced. The storage may be full." and the project stays open. Build first (`pnpm build`), own port.
- [ ] No screenshot baseline is expected to change: no cycle adds or changes a control or a sentence on screen except the toast of a refused Restore. If the story visuals differ, find out why before a refresh.
- [ ] Journey-coverage gate and the whole check chain: `pnpm typecheck && pnpm lint && pnpm format:check`, the full Vitest run through `heavy.sh`, `pnpm build`, the e2e tree.
- [ ] `docs:` commit: in ADR-0332 take "The code follows in the cycles of that plan." out of the status and add the new modules to `sourceFiles` (`storage/snapshots/spare-copies.ts`, `storage/documents/keep-before-restore.ts`, `session/flows/keep-stored-before-restore.ts`). Run `pnpm knowledge:index`.
- [ ] The wording points of the review are done in `842b76fb5` (point 8 of the spec, the tense in ADR-0318). The banner sentence is unchanged.
- [ ] Green proofs per cycle from the main thread, then `/review` on the branch, then the landing steps of the lane brief. Issue #895 closes with the merge.

## Defaults taken

- Lack of room is known by the error name `QuotaExceededError`. A store that reports a full disk under another name gets no retry; nothing is removed for it either.
- One retry. The first failure is quiet when the second save works: no status `error`, no console line.
- Two rolling snapshots are kept when room is freed: the one with the highest time in its name and the last one this open project wrote. With a clock that ran forward they are the same file.
- The snapshot with the highest time is not kept when a recovered copy with the same time holds the same bytes and this open project did not write it. Both the time and the bytes must agree, and the recovered copy must not be empty. Nothing is lost: the recovered copy is what a start offers and a Restore reads, and a save that works removes that snapshot anyway. A comparison that cannot read a file keeps the snapshot.
- A handle that leaves its snapshots frees only `session-start.json`. Its rolling snapshots are a copy the user has not answered.
- The save wins over older recovery files: `session-start.json` and older rolling snapshots are removed when a save lacks room. A `session-start.json` that 0.5.1 left can hold edits that never reached the plan file; it is removed all the same, because the project cannot save while it holds the room and the app never offered that file for a project that opens.
- A save that worked always removes the snapshots, also when it wrote none.
- Every Restore keeps the stored plan file as `replaced-by-restore`, with no comparison of times. A Restore that cannot keep it does nothing and says so with a fixed sentence under the existing kind `storage-unavailable`. The copy does not free spare files by itself.
- A Restore needs room for the copy and for the save after it, about two plan files. With less it is refused with the same sentence, where the branch today restores with room for one. The room of the save is held as `session-start.json` with the bytes of the restored document, written before the copy; a `session-start.json` that is there already serves as it is, whatever its size. A project that the store does not hold gets no reserve and no copy.
- A reserve that cannot be written stops the Restore whatever the error says, not only for lack of room. A store can report a full disk under another name, and a Restore that went on without the reserve could end as a restored project that cannot save. So while every write under `.house-autosave/` fails and no `session-start.json` with bytes is there, a Restore is refused with the sentence, where the branch before this cycle restored. The open project goes on saving, and the recovered copy stays for a later try.
- The step runs again after a committed change that arrived while it ran, also when that change is stored by then. Each further run costs one more kept copy when the bytes differ.
- What a refused Restore can leave: at most an empty file from a stopped write of the copy, which the store does not count as a backup and which the next copy with those bytes replaces, or a copy whose removal failed.
- After a Restore from a handle that leaves its snapshots, the reserve can stay as `session-start.json` when the save of the restored document had room without it. It goes with the next save that lacks room, or with the next save that works in a later session.
- Backups are never removed, except the copies of a Restore that does not go through, so each Restore of a changed project that goes through adds one file of the size of the plan file.
- The text of the recovery prompt and the banner sentence stay. No new control.
- No schema revision is raised.

## Left out

- Giving up the snapshot of the same write for room, or the newest rolling snapshot when no recovered copy repeats it byte for byte. It can be the only stored copy of the newest work if the second save fails too, so it stays, and a project whose plan file does not fit beside the kept snapshots still fails with "the storage is full" until the user frees room. After cycle 1 this needs a handle that leaves its snapshots (the copy could not be set aside) with no `session-start.json` to give up, or a recovered copy and a plan file that leave less room than one plan file; the second ends with "Delete recovered copy" or a Restore. This is the part of case 1 that the plan does not close.
- Freeing spare files when the snapshot, and not the save, lacks room. The save still works then and the banner says that the recovery copy is missing.
- A control that opens the backups of a project that opens. The `replaced-by-restore` copy is reachable in a folder on disk under `.house-backups/` and through the failed-open dialog; the control is issue #1186.
- Offering a lone `session-start.json` as a recovery copy at the start.
- The choice of the snapshot that a start offers under a clock that was set back (the highest name wins today).
- A program that writes the plan file between the copy and the save of the restored document. The time between them is one hand-over.
- A reserve for a project that the store does not hold but whose plan file another program wrote after the open. Its copy is kept, and its save can then lack room.
- Room for what the save of the restored document writes beyond the reserve (read from the code, not run). The reserve is encoded without the previous file, so it has none of the unknown data that `DocumentStore.save` carries over from the plan file, and it can be smaller than the save it stands for. For a plan file that cannot be read, that save also writes an `unreadable-previous` backup of the bytes that the Restore has just kept. In these cases "about two plan files" is too low, and the restored project can lack room.
