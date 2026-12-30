# Save Without a Recovery Copy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review`, then `/refactor` or an empty marker commit. The test author reads the "Behavior", "Public signatures" and "RED cases" of a cycle and no implementation source.

**Goal:** A recovery snapshot that cannot be written no longer stops the save of the project (issue #895). The project is stored and counts as saved, and a banner says that the recovery copy is missing until a later snapshot works.

**Architecture:** The one write function of autosave catches a failed snapshot, saves, and leaves out the removal of old snapshots. The snapshot store takes back the file that a failed write had just made, so that it does not hold the room the save needs. Autosave reports whether the recovery copy is there, the document handle keeps that as a flag, and a hook above the editor shows the flag as a banner.

**Tech Stack:** TypeScript, Vitest, React Testing Library (one hook), Playwright only in the last section.

**Design:** `docs/knowledge/decisions/ADR-0332-a-recovery-copy-that-cannot-be-written-does-not-stop-a-save.md`. Read it first; "decision N" below means its numbered decisions. Points 8 and 10 of section 5.4 in `docs/specs/2026-11-15-session-layer-and-document-identity.md` agree with it.

## Global Constraints

- No schema change. No cycle raises `schemaVersion` or `schemaRevision` or touches a published schema folder.
- `session/` imports no React and uses no DOM global. `app/` names no store.
- ESLint limits: 40-line functions, 300-line files (120 and 300 in tests), 3 parameters, no magic numbers, no boolean flag parameters.
- Do not edit `session/flows/*`, `session/handle/read-for-open.ts` or `storage/filesystem/folder-access*.ts`: other branches change them. There is one exception, in cycle 2: one call and the doc comment of `restoreSnapshot` in `session/flows/restore-snapshot.ts`, with its test `session/flows/restore-snapshot-recovered-copy.test.ts`. The branch `fix/correct-camera-walking-and-files` changes only `decideDocument` in that file and not the test, so the edits do not overlap. A test may import a flow.
- The order snapshot, save, report, removal stays for a write in which nothing fails. These tests hold it and must not change: `session/autosave/create-autosave-write.test.ts`, `session/autosave/create-autosave-report.test.ts`, "a write goes snapshot, save, report, prune" in `session/handle/handle-snapshots.test.ts`, `app/app-project-menu.test.tsx`.
- US spelling, no em-dashes, no names of other planner products, invented test buildings only.
- Conventional Commits, subject at most 100 characters, no milestone tags, no trailers. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Lane rules: commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand; never run `git stash`; node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`); heavy commands through `heavy.sh`.
- `refactor:` commits never edit test bodies. A test fix from review lands as `test:`.
- ADR number: only ADR-0332. If a second record seems needed, stop and report.

## The issue checked against the code (2026-12-28)

- True: `storeProject` in `session/autosave/autosave-write.ts` awaits `writeSnapshot` before `saveAndReport`, with no catch. Save, the timer, `flush()` (the hidden page), `close()` and `switchProject` (a flush and a close) all reach it through the queue of `createAutosave`. There is no second path, so one change covers all five.
- True: `session-start.json` stays after a failed write. `SnapshotStore.writeSnapshot` writes it first and the rolling snapshot second, and does not take it back.
- True, with a limit: "that file alone would fit". It fits only if the session-start file of the failed snapshot goes first, so cycle 2 alone does not repair nearly full storage. Cycle 3 does.
- True: edits after the first failure cannot be recovered. The rolling snapshot of the next write fails too.
- Correction: the issue calls the fault hard to reach by hand. Nearly full storage reaches it.

## Facts this plan relies on (checked on the branch, 2026-12-28)

- `FileSystemDirectory` (origin private file system and picked folders) writes through `createWritable()` and `close()`. An existing file keeps its bytes until `close()`. A failed write removes the empty file it made. `storage/fs/file-system-directory-failed-write.test.ts` holds this over a fake tree.
- `IndexedDbDirectory.writeFile` is one `put` in one transaction.
- `ZipBundleProjectStore` works on an in-memory copy; an export builds new bytes. Nothing writes to the user's archive.
- `DocumentStore.save` makes its own copies in `.house-backups/` before it replaces bytes it cannot read, or sound bytes with faulty ones. A failure there rejects the save. That stays (decision 6).
- `DocumentStore.save` does not list the autosave directory. The listing after its write (`changedAt`) catches its own errors.
- The project record, with the preview for the card, is written after the save. A failure there is a console warning (`session/handle/handle-record.ts`).
- `setAsideRecoveredCopy` copies `snapshot-<time>.json` to `recovered-<time>.json`. The original and `session-start.json` stay until a prune. `removeRecoveredCopy` removes only the recovered copy. `discardRecoveredCopy` also removes `session-start.json` and the rolling snapshots that are not newer than it; on a handle that leaves its snapshots it does what `removeRecoveredCopy` does (`snapshotsOfHandle` in `session/handle/document-handle.ts`).
- `handle.flush()` writes only when a change is unsaved or the last write failed. `handle.save()` always writes.
- `HandleNotice` values are delivered once for each handle and cannot be taken back, so the missing recovery copy is not one of them.
- A warning toast fades after 4 seconds, and at most 3 toasts show. A banner stays until it is dismissed, and `BannerRegion` is on the editor and on the Projects page.
- `useHandleNotices` lives in the editor, which unmounts while the Projects page shows. `useStaleSaveNotice` in `AppWorkspace` does not.
- `handle.subscribe` has three production listeners: `useSaveStatus`, `useStaleSaveNotice` and `useStoredSignal`. Each reads its own value again on a call, so an extra call is harmless.
- `createTestPorts()` is not durable by default, and its saves then read as `tab-only`. Use `createTestPorts({ durable: true })` where a case expects `saved`.

## Review Focus

1. Cycle 2: the save error wins when both fail. The outcome of `save()` has the message of the store and never that of the snapshot.
2. Cycle 2: the write itself removes nothing from `.house-autosave/` when its snapshot failed, whatever the save did. Only a Restore whose save worked removes the copy that it answered, and a snapshot newer than that copy stays.
3. Cycle 3: only a `session-start.json` that this same call wrote is removed. One from an earlier write stays, byte for byte.
4. Cycle 4: the flag is never set by a write whose save failed.
5. Cycle 5: the banner is not raised again at each autosave after the user dismissed it.

---

### Cycle 1: Pin what a save without a recovery copy relies on

This is one `test:` commit that passes at once, before any product code. It checks the premise of the whole design. If a case fails, stop and report: a store that loses the old file changes the design, and cycle 2 must not start.

- **Behavior:** a save that fails halfway leaves the last stored project readable in every store, with no snapshot to fall back on.
- **Test files:** `storage/documents/document-store-failed-save.test.ts` (new). It uses only `DocumentStore.save` and `DocumentStore.read`.
- **Cases:** save a first project, make the write of the second fail, expect the save to reject, and read the first project back through a new store over the same bytes.
  1. `new OpfsProjectStore(new FileSystemDirectory(fakeFileSystemRoot().handle))`, failing at `createWritable`, `write` and `close`.
  2. `new FileSystemFolderProjectStore(id, new FileSystemDirectory(...))`, the same three steps.
  3. `new WorkspaceDocumentStore(new WorkspaceFiles(new IndexedDbDirectory(name), { durable: true }))` over `stubIndexedDb()` with `writeFailure` set to a `QuotaExceededError`.
- **Commit:** `test: hold the stored project whole when a save fails halfway`
- [ ] Test commit

### Cycle 2: A save runs when its recovery snapshot cannot be written

- **Behavior:** a snapshot write that rejects does not end the write. The project is saved, the report and the status follow as after any save, and that write removes no snapshot. A Restore whose save worked removes the copy that it answered and the snapshots that are not newer than it, also when no snapshot could be written. The error of the snapshot goes to `console.error` once. When the save fails too, the outcome and the status are those of the failed save (decisions 1, 2, 5).
- **Public signatures (unchanged):**

  ```ts
  // session/autosave/create-autosave.ts
  export function createAutosave(config: AutosaveConfig): Autosave // save(), flush(), dispose()
  // AutosaveConfig: { session, store, projectId, delayMs?, onStatusChange?, onReport?, snapshots?: { writeSnapshot(project): Promise<void>; prune(): Promise<void> } }

  // session/handle/handle-types.ts, DocumentHandle
  save(): Promise<SaveOutcome>
  flush(): Promise<SaveOutcome>
  close(): Promise<SaveOutcome>
  saveStatus(): SaveStatus

  // session/flows
  switchProject(ports, current, target: OpenRequest): Promise<SwitchResult>
  restoreSnapshot(current: DocumentHandle): Promise<RestoreResult>
  ```

- **Test files:** `session/handle/save-without-recovery-copy.test.ts` (new), `session/autosave/create-autosave-failed-snapshot.test.ts` (new), `session/handle/handle-snapshots.test.ts` (one case), `session/flows/restore-snapshot-recovered-copy.test.ts` (one helper).
- **RED cases, handle (durable ports, a stored project, snapshot writes fail through the directory):**
  1. The defect with the steps of a user: rename the project and choose Save (`handle.save()`). The outcome is `{ ok: true }`, the status is `saved`, and the store holds the new name.
  2. The same edit is stored by the timer (`DEFAULT_AUTOSAVE_DELAY_MS`), by `flush()`, by `close()`, and by `switchProject` to a second stored project, which then opens. One `it.each`.
  3. Both writes fail (`failSaves`): `save()` gives `{ ok: false, message: 'disk full' }`, the status is `error`, and `close()` leaves the handle open.
  4. An old snapshot stays: a first save fails after its snapshot was written; then snapshot writes fail and saves work. After the second save, `.house-autosave/` holds the same files with the same bytes as before it. After a third write in which everything works, `isRecoverable()` is false.
  5. A restore while snapshots cannot be written. A crash left a rolling snapshot, the open sets it aside, and only then do snapshot writes start to fail. `restoreSnapshot` succeeds, the store holds the recovered project, and afterwards neither the recovered copy nor the rolling snapshot it was copied from is there: `isRecoverable()` is false, and a reload offers nothing. With failing saves both stay.
  6. The snapshot error reaches `console.error` once for each write.
  7. The autosave directory cannot be listed from some moment after the open: the snapshot fails on it, and the save works and is stored.
  8. Snapshots cannot be written and the index rejects its `put`: the save works, and a close frees the lock.
- **RED cases, autosave (doubles):** the call order is `writeSnapshot`, `save`, with no `prune`; the statuses are `pending`, `saved`; `onReport` gets the report once; a `writeSnapshot` that throws before it returns a promise gives the same result.
- **Same RED step:**
  - `session/handle/handle-snapshots.test.ts`: "a snapshot write that fails stops the write before the store save" becomes "a snapshot write that fails stops neither the store save nor the saved status, and prunes nothing". It opens with `{ durable: true }` and expects the log `writeSnapshot:a`, `save:a` and the status `saved`. The body of the commit says why: ADR-0332 replaces the old rule. New cases go into the new file.
  - New test support `session/handle/failed-snapshot-test-kit.ts` with `failSnapshotWrites(ports: TestPorts): { readonly error: Error; stop(): void }`. From the call until `stop()`, each write to a path under `.house-autosave/` in `ports.root` rejects with `error`; every other write works. Cycles 4 and 5 use it too.
  - `rejectRecoveredCopyRemoval` in `session/flows/restore-snapshot-recovered-copy.test.ts` replaces only `removeRecoveredCopy`, so its case "a restore whose removal rejects still gives the restored handle and logs one error" would break once the restore calls the other method. Make `discardRecoveredCopy` reject there too. The case passes before and after the change.
  - Sweep already done: `git grep "step: 'writeSnapshot'"` names only `handle-snapshots.test.ts`.
- **Already held, do not repeat:** a failed prune and a failed removal of an old snapshot (`session/handle/handle-snapshots.test.ts`), the cap of the rolling snapshots (`storage/snapshots/snapshot-store.test.ts`), a failed record write (`session/handle/handle-record-save-edges.test.ts`), a restore and a discard on a handle that leaves its snapshots (`session/handle/handle-recovered-copy-failures.test.ts`).
- **Implementer may touch:** `session/autosave/autosave-write.ts`; the doc comments of `SnapshotWriter` and `Autosave` in `session/autosave/create-autosave.ts`; `session/flows/restore-snapshot.ts` (one call: after a save that worked, `discardRecoveredCopy()` in place of `removeRecoveredCopy()`, and its doc comment). The new call removes the answered copy and the snapshots that are not newer than it. A handle that leaves its snapshots still removes only the recovered copy.
- **GREEN approach:** a small `writeAhead(snapshots, project): Promise<boolean>` that awaits the snapshot, logs a failure, and says whether it was written. `storeProject` saves in either case and returns before the prune when it was not written or when the handle left its snapshots. Rewrite the comment of `storeProject`.
- **Commits:** `test: expect a save to run when its recovery snapshot cannot be written` / `fix: save the project when its recovery snapshot cannot be written`
- [ ] RED, GREEN, BLUE

### Cycle 3: A failed snapshot does not take the room that the save needs

- **Behavior:** a snapshot write that fails leaves the autosave directory as it found it. A project whose plan file alone fits is then saved (decision 3).
- **Public signatures (unchanged):**

  ```ts
  // storage/snapshots/snapshot-store.ts
  export class SnapshotStore {
    constructor(directory: DirectoryPort, options?: { maxSnapshots?: number; now?: () => number })
    writeSnapshot(project: Project): Promise<void>
  }
  export const AUTOSAVE_DIRECTORY = '.house-autosave'
  export const SESSION_START_FILE = 'session-start.json'
  ```

- **Test files:** `storage/snapshots/snapshot-store-failed-write.test.ts` (new), `session/handle/save-with-little-room.test.ts` (new).
- **RED cases, store:**
  1. The directory is empty and the write of `snapshot-<time>.json` rejects: `writeSnapshot` rejects with that error and the directory lists nothing.
  2. `session-start.json` and an older rolling snapshot are there, and the new rolling write rejects: both files stay byte for byte, and the call rejects with the error of the write.
  3. The write of `session-start.json` itself rejects: the call rejects with that error and no rolling snapshot is tried.
  4. The removal of the new `session-start.json` rejects too: the caller still gets the error of the write.
  5. A foreign file in the directory (`notes.txt`) stays in case 1.
- **RED cases, handle:** durable ports with one stored project and a store with a limit. A write needs free room for all its new bytes while the old file is still there.
  1. Room for one and a half plan files: an edit and a Save give `{ ok: true }` and `saved`, the store holds the edit, and `.house-autosave/` is empty. A second edit and Save work the same way.
  2. Room for half a plan file: the save fails with the error of the store, the stored project is the old one, and `.house-autosave/` is empty.
  3. Room for three and a half: the snapshot and the save both work, and nothing is left to recover.
- **Same RED step:** new test support `session/handle/limited-room-test-kit.ts` with `limitRoom(ports: TestPorts, freeBytes: number): void`. It wraps `ports.root.writeFile` and `removeFile`, counts the bytes gained and freed since the call, and rejects a write that needs more than is free with `new DOMException('the storage is full', 'QuotaExceededError')`.
- **Implementer may touch:** `storage/snapshots/snapshot-store.ts`.
- **GREEN approach:** `ensureSessionStart` says whether it wrote the file. When the rolling write rejects and it did, remove `session-start.json`, drop an error of that removal, and rethrow the first error. `writeRecoveredCopy` in `storage/snapshots/recovered-copy.ts` has the same pattern (`writeOrRemove`). Do not remove a rolling snapshot or run the cap in that branch.
- **Commits:** `test: expect a failed snapshot to leave its room to the save` / `fix: take back the files of a recovery snapshot that cannot be written`
- [ ] RED, GREEN, BLUE

### Cycle 4: An open project knows that its recovery copy is missing

- **Behavior:** `recoveryCopyMissing()` is true from the moment a save succeeded whose snapshot failed until a snapshot is written. Listeners of the handle hear of each change of the answer and of nothing else new (decision 4).
- **Public signatures:**

  ```ts
  // session/autosave/create-autosave.ts, new member of AutosaveConfig
  /** What became of the recovery copy of a write. */
  export type RecoveryCopyOutcome = 'written' | 'missing'
  /**
   * Called with 'written' as soon as a snapshot is written, and with 'missing' when a store save
   * resolves whose snapshot could not be written. Not called when both fail, and never by an
   * autosave without snapshots or one that leaves them.
   */
  onRecoveryCopy?: (outcome: RecoveryCopyOutcome) => void

  // session/handle/handle-types.ts, new member of DocumentHandle
  /** True while the last save that worked has no recovery copy behind it: its snapshot could not be
   *  written, and no snapshot has been written since. */
  recoveryCopyMissing(): boolean
  /** Calls the listener each time the save status or `recoveryCopyMissing()` changes. */
  subscribe(listener: () => void): () => void
  ```

- **Test files:** `session/handle/recovery-copy-missing.test.ts` (new), `session/autosave/create-autosave-failed-snapshot.test.ts` (more cases).
- **RED cases, handle:**
  1. False after an open and after a save in which everything worked.
  2. True by the time `save()` resolves when the snapshot failed and the save worked. Also after a timer write, and also when an edit arrived during the write, so that the status is still `pending`.
  3. A listener is called once for the change to true, and not again for it when the next write has the same outcome. (The status changes too; count the calls at which `recoveryCopyMissing()` differs from the call before.)
  4. False again as soon as a later snapshot is written, also while that save still runs (`gateSaves`) and when it then fails.
  5. Snapshot and save both fail: it stays false when it was false, and true when it was true.
  6. A handle opened with `{ leaveSnapshots: true }` never gives true.
  7. The handle of a restore starts at false and follows its own writes.
  8. A listener that throws goes to `console.error`, and the write still counts as saved.
  9. The member works when taken off the handle.
- **RED cases, autosave:** the order of the calls is `writeSnapshot`, `written`, `save`, `prune` when all works, and `writeSnapshot`, `save`, `missing` when the snapshot fails. An `onRecoveryCopy` that throws changes no outcome.
- **Same RED step:** `HANDLE_MEMBERS` in `session/handle/open-document-handle.test.ts` gains `'recoveryCopyMissing'` (alphabetical order). No test or story builds a `DocumentHandle` literal; run `git grep "saveStatus:"` again before the step.
- **Implementer may touch:** `session/autosave/create-autosave.ts`, `session/autosave/autosave-write.ts`, `session/handle/document-handle.ts`, `session/handle/handle-types.ts`, `session/index.ts` (only if a type has to be exported); a new module beside `document-handle.ts` for the listeners if the file gets too long.
- **GREEN approach:** the autosave write calls the callback through `callGuarded`: `written` after the snapshot, `missing` after `saveAndReport`. The status cell of the handle keeps the flag next to the status and shares its listener set. Setting the value it has already tells no one.
- **Commits:** `test: expect an open project to know that its recovery copy is missing` / `fix: let an open project say that its recovery copy could not be written`
- [ ] RED, GREEN, BLUE

### Cycle 5: The app says once that the recovery copy could not be written

- **Behavior:** a warning banner shows while the open project has no recovery copy, and goes when a later snapshot works or the project closes. A dismissal holds for that run of failures (decision 4).
- **Public signatures:**

  ```ts
  // app/use-recovery-copy-notice.ts (new)
  export const RECOVERY_COPY_NOT_WRITTEN: string
  /** Shows a banner while the last save of the open project has no recovery copy behind it. */
  export function useRecoveryCopyNotice(handle: DocumentHandle | null): void
  ```

  The sentence: "The open project was saved, but its recovery copy could not be written. If the browser closes during a save or after a failed one, the changes in that save are lost. The storage may be full. Export the project to keep a copy elsewhere."

- **Test files:** `app/use-recovery-copy-notice.test.tsx` (new), `app/app-recovery-copy-notice.test.tsx` (new).
- **RED cases, hook (in `NotificationProvider` with `BannerRegion`, also under `StrictMode`):**
  1. The banner has the sentence written out, `role="alert"`, and a dismiss control. One banner shows after three saves without a recovery copy.
  2. Dismissed, it does not return at the next save without a recovery copy. It returns when a snapshot has worked and a later one fails.
  3. It goes when a later snapshot is written, when the handle is replaced by one that has its recovery copy, and when the handle becomes null.
  4. A handle that is missing its copy already when the hook mounts gives the banner.
  5. No banner when both writes fail.
- **RED cases, application (`openFirstProject`, `addAFloor`, `chooseFromTheProjectMenu`, `failSnapshotWrites`):**
  1. The steps of a user: snapshots cannot be written, add a floor, choose Save. The banner shows, "All changes saved" shows, "Save failed" does not, and the store holds the floor.
  2. The banner stays while the Projects page shows. Then, back in the editor (`backToTheProject`), let snapshots work again, make one more edit (`expectTheEditAndUndoIt` undoes the added floor), show the Projects page at once, and hide the page (`changeVisibilityTo('hidden')`). The write of that edit, by the flush or by the timer if it comes first, writes a snapshot, and the banner goes. Hiding the page with nothing unsaved writes nothing, so the edit is needed. (In `app/app-save-failure-notice.test.tsx` no edit is needed, because there the last save failed.)
  3. With failing saves as well, only the notice of the failed save shows.
- **Implementer may touch:** new `app/use-recovery-copy-notice.ts`; `app/app.tsx` (one call in `AppWorkspace`, next to `useStaleSaveNotice`).
- **GREEN approach:** an effect on `[handle, banner, dismiss]` with a local `shown`. A function compares `handle.recoveryCopyMissing()` with `shown` and raises or dismisses the banner only when they differ; run it once and on each call of `handle.subscribe`. The cleanup unsubscribes and dismisses. Fixed id `recovery-copy-missing`, severity `warning`, `dismissible: true`, as in `use-degraded-storage-banner.ts`.
- **Commits:** `test: expect a banner while the recovery copy of the open project is missing` / `fix: say when the recovery copy of a project could not be written`
- [ ] RED, GREEN, BLUE

---

## After the cycles (coordinator)

- [ ] One `docs:` commit: a sentence on `useRecoveryCopyNotice` in `app/README.md`, beside the paragraph on `use-degraded-storage-banner.ts`. Take "the code follows in the cycles of that plan" out of the status of ADR-0332, change "By the amended rule" in the note of ADR-0119 to the present state, and add the new modules to the `sourceFiles` of ADR-0332.
- [ ] One browser journey in `e2e/tests/journeys/storage-that-fails-for-a-while.spec.ts`, skipped on WebKit like its neighbors: `createWritable` rejects with `QuotaExceededError` for `session-start.json` and `snapshot-*.json` only (`this.name`). Draw a wall, see "All changes saved" and the banner, reload, and find the wall. Commit as `test(e2e):`.
- [ ] No screenshot baseline moves: the banner shows only after a failed write, and no story or scene has one.
- [ ] The journey "saves the open project once a delete of another project frees a full storage" refuses every write and must pass unchanged.

## Defaults taken

1. The save goes on for every write, not only for an explicit Save.
2. The message is a banner and not a toast, and it is raised once for each run of failures.
3. The banner has no button. Export is in the project menu and on the project card.
4. A write whose snapshot failed removes no old snapshot, also when its save worked. The cost is in the consequences of ADR-0332: the next start can offer a copy that is older than the stored project. A Restore whose save worked does remove the copy that it answered.
5. The safety copies that `DocumentStore.save` makes before it replaces unreadable or sound bytes still stop the save.

## Left out

- A snapshot that fits can take the room of the save. The save then fails, and later ones fail until storage is freed. Making room safely needs a rule for giving up a snapshot, which is a separate decision. Worth an issue.
- The start does not compare the time of a snapshot with that of the stored plan file. That would remove the cost of default 4, but a clock or a synced folder can make a real crash copy look old, so it needs its own design. Worth an issue.
