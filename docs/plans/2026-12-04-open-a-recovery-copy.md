# Open a Recovery Copy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each task runs as one red-green-blue cycle through the `test-author`, `implementer`, `clean-code-reviewer`, and `refactorer` agents.

**Goal:** The failed-open dialog lists every backup and recovery copy of the project that did not open, newest first with times, and opens a chosen copy that passes the check as a new project (issues #1176 and #714, one build).

**Architecture:** `storage/` lists the files of the two sidecar directories (`.house-backups/`, `.house-autosave/`) of one project with a kind, a time, a digest, and the codec's verdict, and reads one listed copy back as a project. Neither call writes a file. `session/` wraps the two calls in flows that find the project's store as the recent list does; the open reuses `openAsNewProject`. `editor/projects/` draws the list inside `FailedOpenDialog`, and `app/` loads the list when the dialog shows a stored project that did not open and runs the open.

**Tech Stack:** TypeScript, React, Vitest (jsdom and browser mode), Playwright.

**Spec:** `docs/specs/2026-11-15-session-layer-and-document-identity.md`, sections 5.3, 5.4 (point 8), 5.7, 5.8 (Export), 9, and 10. Issues #1176 and #714 with their comments. ADR-0191 and ADR-0240.

**Branch:** `feat/open-a-recovery-copy`, stacked on `fix/start-offers-newest-never-saved-project` (issues #1245 and #994). Rebase on `main` once that branch merges, then run `pnpm green:proof` over the full range.

## Behavior

When a stored project does not open because its document does not decode, the failed-open dialog shows one list of the project's backups and recovery copies. Each entry says what kind of copy it is and when it was kept, and the list is sorted newest first. Every copy is run through the codec when the list is read. A copy that passes has an "Open as a new project" control; a copy that fails says so and has no control. A chosen copy opens as a new project in this browser, under a new id, and no file of the failed project changes: its document, its snapshots, and its backups keep their bytes.

Owner rules, quoted from the issue comments (binding):

- #1176, 29 November 2026: "one list in the failed-open dialog of all backups and recovery copies, newest first with times; only copies that pass a check open, as a new project. One build closes this and #714."
- #714, 29 November 2026: "one list in the failed-open dialog together with #1176 (see the comment there)."
- #714, hand-over from #595: "The list of recovery snapshots with the time of each, under "What to do", needs the same accessor. So does the recovery banner that #595 describes."

Done-when lines of #714 that the cycles pin:

- "A project whose document fails the check and whose latest snapshot passes offers that snapshot, and opening it adds a second project." (Cycle 6, Cycle 11, Cycle 13)
- "The stored bytes of the failed project and of every copy are identical afterward." (Cycle 2, Cycle 6, Cycle 13)
- "A copy that also fails the check is listed as such and cannot be opened." (Cycle 2, Cycle 9, Cycle 13)

Calls this plan makes (not owner decisions; the ADR records them, and the owner can overrule them):

- "The check" is `decodeDocument` with the store's codec options: a copy at an older version that migrates in memory passes. A copy that fails gets no repair offer, because the owner rule says only copies that pass open.
- The list shows only for a stored project whose failure is `did-not-open` (any decode cause, including a newer version). It does not show for a file that did not import, for `storage-unavailable`, or for `folder-unavailable`.
- The open runs at once on the click, with no second dialog, because it removes nothing.
- The listing and the open take no project lock, as the unchecked export and `openRepairedAsNew` take none.
- An empty file (a stopped write, ADR-0240) is not a copy and is not listed.
- The second plan file is not a recovery copy. The two-plan-files dialog covers it.
- A folder project's copy opens as a project in this browser, with the folder's assets copied into the pool, as the repaired copy does.

## Layers and files

| Part                                                       | Layer     | Files                                                                                                                                                                                                            |
| ---------------------------------------------------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| List the copies with kind, time, digest, verdict; read one | `storage` | Create `storage/documents/recovery-copies.ts`. Modify `storage/documents/document-store.ts` (two delegating methods), `storage/index.ts` (exports).                                                              |
| Flows: list, open as new project                           | `session` | Create `session/flows/recovery-copies.ts`. Modify `session/index.ts` (exports).                                                                                                                                  |
| Label and time text; the list inside the dialog            | `editor`  | Create `editor/projects/recovery-copy-text.ts`, `editor/projects/recovery-copy-list.tsx`, `editor/projects/recovery-copy-list.css`. Modify `editor/projects/failed-open-dialog.tsx`, `editor/projects/index.ts`. |
| Load the list, run the open, notices                       | `app`     | Create `app/use-recovery-copies.ts`. Modify `app/use-failed-open-dialog.ts`, `app/page-dialog.tsx`.                                                                                                              |
| End-to-end planting                                        | `src`     | Modify `src/e2e-storage-hook.ts`; create `src/e2e-storage-recovery-copies.ts` if the hook would pass 300 lines (it has 279).                                                                                     |

Import rules (ARCHITECTURE.md): `storage` imports only `core`; `session` imports `core` and `storage`; `editor` imports `core`, `session`, `bridge`; `app` imports every layer. `editor/` reaches storage types only through `session/index.ts`. `core/` needs no change: `decodeDocument` and `DecodeFailure` exist.

## Interfaces (shared by all cycles)

```ts
// storage/documents/recovery-copies.ts
import type { BackupKind } from './document-backups'

export type RecoveryCopyKind =
  | 'rolling-snapshot' // .house-autosave/snapshot-<ms>.json
  | 'session-start' // .house-autosave/session-start.json
  | 'recovered-copy' // .house-autosave/recovered-<ms>.json
  | BackupKind // .house-backups/<kind>-v<version>-<digest>.json, and the legacy .house-autosave/pre-migration-v<N>.json as 'pre-migration'
  | 'other' // any other file in either directory

export type RecoveryCopyVerdict =
  | { readonly opens: true }
  | { readonly opens: false; readonly reason: DecodeFailure['kind'] | 'unreadable' }

export interface RecoveryCopy {
  /** Relative to the project directory, for example `.house-autosave/snapshot-1764000000000.json`. */
  readonly path: string
  readonly kind: RecoveryCopyKind
  /** ISO 8601. The name's timestamp for a rolling snapshot or a recovered copy; else `modifiedAt`. Undefined when unknown. */
  readonly keptAt: string | undefined
  /** SHA-256 hex of the bytes (`sha256Hex`); '' when the read rejected. */
  readonly digest: string
  readonly verdict: RecoveryCopyVerdict
}

export type RecoveryCopyRead =
  | { readonly ok: true; readonly project: Project }
  | { readonly ok: false; readonly reason: 'changed' | 'does-not-open' }

// DocumentStore (storage/documents/document-store.ts), thin delegates:
recoveryCopies(id: string): Promise<RecoveryCopy[]> // newest first; [] for an id the store does not hold
readRecoveryCopy(id: string, chosen: Pick<RecoveryCopy, 'path' | 'digest'>): Promise<RecoveryCopyRead>

// session/flows/recovery-copies.ts
export type RecoveryCopiesResult =
  | { readonly ok: true; readonly copies: readonly RecoveryCopy[] }
  | { readonly ok: false; readonly failure: ReadFailure } // ReadFailure from session/handle/handle-types.ts
export function listRecoveryCopies(ports: SessionPorts, id: string): Promise<RecoveryCopiesResult> // never rejects

export interface RecoveryCopyRequest {
  readonly id: string
  readonly copy: ChosenRecoveryCopy // from storage: the path and digest of a listed copy
  readonly packSupplies?: PackSupplies
}
export type RecoveryCopyRefusal = { readonly kind: 'copy-changed' }
export type RecoveryCopyAsNewResult =
  | NewProjectResult
  | { readonly ok: false; readonly failure: RecoveryCopyRefusal }
export function openRecoveryCopyAsNew(
  ports: SessionPorts,
  current: DocumentHandle | undefined,
  request: RecoveryCopyRequest,
): Promise<RecoveryCopyAsNewResult> // never rejects
export function recoveryCopyName(name: string): string // returns `${name} (recovery copy)`

// editor/projects/recovery-copy-list.tsx
export type RecoveryCopiesView =
  | { readonly state: 'reading' }
  | { readonly state: 'listed'; readonly copies: readonly RecoveryCopy[] }
  | { readonly state: 'failed' }
// FailedOpenDialogProps gains:
readonly recoveryCopies?: RecoveryCopiesView | undefined // absent: no section
readonly onOpenRecoveryCopy?: ((copy: RecoveryCopy) => void) | undefined
readonly recoveryCopyBusy?: boolean | undefined // true: every "Open as a new project" is disabled
```

Sort rule: `keptAt` descending; an unknown `keptAt` after every known one; a tie by `path` ascending.

## Global Constraints

- Layering as in the table above; lint enforces it. `session/` uses no DOM global.
- The listing and the read write no file, not even a `pre-migration` backup for a copy that migrates. Do not reuse `DocumentStore.read` or `finishRead`; call `decodeDocument` directly.
- Every session flow here never rejects; a thrown error becomes `storageUnavailable(error)` (`session/handle/thrown-failures.ts`).
- ESLint: 40-line functions, 300-line files (blank lines and comments not counted), at most 3 parameters, no magic numbers, complexity 10.
- US spelling; no em-dashes; Conventional Commits; no trailers; author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Proposed user text follows spec 5.7 ("Left to the builder: the final wording ... as long as each sentence stays a statement").
- BLUE reviewer model: Opus for Cycles 1 to 7 and 11 to 12 (storage, session, I/O); Sonnet for Cycles 8 to 10 unless the diff passes 25 lines.

## Review Focus

1. A copy at an older schema version that migrates: it opens, and neither the listing nor the open writes a `pre-migration` backup into the failed project's directory. Pinned in Cycle 2 and Cycle 6.
2. One file whose read rejects: the rest of the list still shows, and that entry reads `unreadable` with no control. Pinned in Cycle 2.
3. A chosen path that is not a listed copy (`vernacular.json`, `../b/vernacular.json`, a path with `..`): `readRecoveryCopy` gives `changed` and reads nothing outside the two sidecar directories. Pinned in Cycle 4.
4. A copy that changed or vanished between the list and the click (a rolling snapshot pruned by another tab without the lock API): nothing is written, the current handle stays, and the list is read again. Pinned in Cycle 7 and Cycle 12.
5. A legacy `.house-autosave/pre-migration-v<N>.json` and a foreign file in either directory: listed (as `pre-migration` and `other`), never removed. Pinned in Cycle 1.

---

## Cycles

Each cycle: RED (`/test-first`, `test:` commit), GREEN (`/implement`, `feat:` commit), BLUE (`/clean-code-review`, then `/refactor` or an empty `refactor:` marker). The main thread runs `pnpm green:proof --commit HEAD` in the background during each BLUE review. The test-author reads only public signatures; the implementer reads no test file. A RED brief that changes a public surface also retrofits sibling fixtures (none expected here: every new prop and method is optional or new).

### Cycle 1: The store lists the copies of a project with kind and time, newest first

**Test-author files:** create `storage/documents/document-store-recovery-copies.test.ts`; create `tests/storage/conformance/recovery-copy-cases.ts`; modify `tests/storage/conformance/describe-store-conformance.ts` (register the cases); may modify `storage/documents/document-store-test-kit.ts`.
**Implementer files:** create `storage/documents/recovery-copies.ts`; modify `storage/documents/document-store.ts`, `storage/index.ts`.

- [ ] **RED.** In `document-store-recovery-copies.test.ts`, over an `InMemoryDirectory({ now })` whose clock the test moves, through `DocumentStore.recoveryCopies('a')`:
  - `lists each backup and recovery snapshot of a project newest first with its time`: files `a/vernacular.json` (any bytes), `a/.house-autosave/snapshot-<t3>.json`, `a/.house-autosave/recovered-<t2>.json`, `a/.house-autosave/session-start.json` written at clock time t1, `a/.house-backups/last-valid-v<N>-<digest>.json` written at t4 (t4 > t3 > t2 > t1). Expect `path`, `kind`, `keptAt` in the order t4, t3, t2, t1, with `keptAt` of the snapshot and the recovered copy equal to `new Date(t).toISOString()` of the name's timestamp, and kinds `last-valid`, `rolling-snapshot`, `recovered-copy`, `session-start`.
  - `names the kind of every backup from its file name`: one backup per `BackupKind`; each entry's `kind` equals the prefix.
  - `lists a legacy pre-migration copy in the autosave folder and a foreign file`: `.house-autosave/pre-migration-v9.json` gives `pre-migration`; `.house-backups/notes.json` gives `other`.
  - `leaves out an empty file`: an empty `recovered-<t>.json` is not listed.
  - `puts a copy with no known time last`: a directory double whose `modifiedAt` returns undefined for one backup; that entry is last with `keptAt` undefined.
  - `lists nothing for a project that the store does not hold`: `recoveryCopies('zzz')` gives `[]`.
  - Conformance case `lists the recovery copies of a project newest first` (every store kind, including the IndexedDB browser test): two rolling snapshots with known timestamps and one backup; assert the two snapshot paths are in timestamp order, the backup is present with its kind, and every file under the project is byte-identical after the call (compare with `filesUnder` before and after). Assert no exact backup time, since a zip or folder store may not report one.
- [ ] Run `pnpm vitest run storage/documents/document-store-recovery-copies.test.ts tests/storage/conformance/stores.test.ts`. Expected: FAIL (`recoveryCopies` is not a function).
- [ ] **GREEN.** `listRecoveryCopies(directory: DirectoryPort): Promise<RecoveryCopy[]>` in `recovery-copies.ts`; `DocumentStore.recoveryCopies(id)` returns `[]` when `!files.holds(id)`. Parse backup kinds with the `BackupKind` names in `document-backups.ts` (export a `BACKUP_KINDS` list there if needed; a name matches a kind when it starts with `<kind>-v`). Reuse `recoveredTimestampOf` from `storage/snapshots/recovered-copy.ts`; export a snapshot-name timestamp helper from `snapshot-store.ts` rather than copying the parse. `digest` and `verdict` may be stubbed (`''`, `{ opens: false, reason: 'unreadable' }`) until Cycle 2. Export the types from `storage/index.ts`.
- [ ] Run the same command plus `pnpm test:storage-browser` (sandbox off) and `pnpm typecheck`. Expected: PASS.
- [ ] Commits: `test: list the recovery copies of a project newest first with their times`, `feat: list the recovery copies of a project newest first with their times`, then BLUE.

### Cycle 2: Each listed copy carries the codec's verdict, and the listing writes nothing

**Test-author files:** `storage/documents/document-store-recovery-copies.test.ts`; may modify `storage/documents/document-store-test-kit.ts`.
**Implementer files:** `storage/documents/recovery-copies.ts`.

- [ ] **RED.**
  - `says which copies open and which do not`: a sound snapshot gives `{ opens: true }`; a backup with not-JSON bytes gives `{ opens: false, reason: 'not-json' }`; a snapshot with mixed paint entries (use `withMixedPaintEntries` from `core/repairs/repairs-test-kit`) gives `reason: 'format-rules'`; a document at `CURRENT_SCHEMA_VERSION + 1` gives `reason: 'newer-version'`.
  - `opens a copy at an older version that migrates`: a version-8 fixture (`fixtureDocument(8)` from `tests/fixtures/projects/versions/fixture-documents`) as a `pre-migration` backup gives `{ opens: true }`.
  - `gives the digest of each copy's bytes`: `digest` equals `digestOf(bytes)` from the test kit.
  - `writes no file while it lists`: over `WriteLoggingDirectory` (test kit) with the version-8 copy and a not-JSON copy, the log of writes and removals is empty and `treeOf(root)` is equal before and after.
  - `lists a copy whose read rejects as unreadable and lists the rest`: a directory double whose `readFile` rejects for one path; that entry has `verdict: { opens: false, reason: 'unreadable' }` and `digest: ''`, and the other entries are present.
- [ ] Run `pnpm vitest run storage/documents/document-store-recovery-copies.test.ts`. Expected: FAIL on the verdicts and digests.
- [ ] **GREEN.** For each file: read; on a rejected read, `unreadable`; else `sha256Hex(bytes)` and `decodeDocument(bytes, options)`. `listRecoveryCopies` takes the codec options as a second parameter (`DocumentStore` passes its own). No write, no `writeBackup`.
- [ ] Run the same command and `pnpm typecheck`. Expected: PASS.
- [ ] Commits: `test: say which recovery copies pass the check`, `feat: say which recovery copies pass the check`, then BLUE.

### Cycle 3: Copies with the same bytes show once

**Test-author files:** `storage/documents/document-store-recovery-copies.test.ts`. **Implementer files:** `storage/documents/recovery-copies.ts`.

- [ ] **RED.** `lists one entry for copies with the same bytes`: `recovered-<t>.json` and `snapshot-<t>.json` with equal bytes, and a `last-valid` backup with the same bytes written later. Expect one entry for those bytes, with the newest `keptAt` and, on a tie, the autosave path. A copy with different bytes stays listed.
- [ ] Run as in Cycle 2. Expected: FAIL (three entries).
- [ ] **GREEN.** Group by `digest` after the verdicts; keep the first entry of each group in sort order. An `unreadable` entry (digest `''`) is never grouped.
- [ ] Commits: `test: list copies with the same bytes once`, `feat: list copies with the same bytes once`, then BLUE.

### Cycle 4: The store reads one listed copy back as a project

**Test-author files:** create `storage/documents/document-store-read-recovery-copy.test.ts`. **Implementer files:** `storage/documents/recovery-copies.ts`, `storage/documents/document-store.ts`.

- [ ] **RED.** Through `DocumentStore.readRecoveryCopy('a', { path, digest })`:
  - `gives the project of a copy that opens`: the sound snapshot's entry gives `{ ok: true, project }` with the snapshot's `meta.name`.
  - `gives the migrated project of an older copy and writes nothing`: the version-8 backup gives `ok: true` with `project.meta.schemaVersion === CURRENT_SCHEMA_VERSION`; `treeOf` unchanged.
  - `refuses a copy whose bytes changed since the list`: rewrite the file after listing; `{ ok: false, reason: 'changed' }`.
  - `refuses a copy that is gone`: remove the file; `reason: 'changed'`. An empty file gives the same.
  - `refuses a path that is not a recovery copy`: `vernacular.json`, `../b/vernacular.json`, `.house-backups/../vernacular.json`, each with the digest of the bytes at that place, give `reason: 'changed'`, and a `ReadCountingDirectory` counts no read of those paths.
  - `refuses a copy that does not open`: the not-JSON backup's entry gives `reason: 'does-not-open'`.
- [ ] Run `pnpm vitest run storage/documents/document-store-read-recovery-copy.test.ts`. Expected: FAIL.
- [ ] **GREEN.** `readRecoveryCopy(directory, chosen, options)` in `recovery-copies.ts`: accept only a path whose first segment is `.house-backups` or `.house-autosave` (`isSidecarPath` in `storage/zip/sidecar-paths.ts`) and that has exactly two segments with no `.` or `..` segment; read; compare `sha256Hex`; decode. `DocumentStore.readRecoveryCopy` gives `changed` when `!files.holds(id)`.
- [ ] Run the same command and `pnpm typecheck`. Expected: PASS.
- [ ] Commits: `test: read a listed recovery copy back as a project`, `feat: read a listed recovery copy back as a project`, then BLUE.

### Cycle 5: The session lists the copies of a stored project

**Test-author files:** create `session/flows/recovery-copies.test.ts`; may create `session/flows/recovery-copies-test-kit.ts` (reuse `placeInWorkspace`, `placeInFolder`, `mixedPaintBytes`, `soundBytes` from `open-failed-test-kit.ts`). **Implementer files:** create `session/flows/recovery-copies.ts`; modify `session/index.ts`.

- [ ] **RED.**
  - `lists the copies of a workspace project that did not open`: mixed-paint document plus a sound `snapshot-<t>.json`; `listRecoveryCopies(ports, PROJECT_ID)` gives `ok: true` with one `rolling-snapshot` entry that opens.
  - `lists the copies kept in a folder project`: same files in a remembered folder (`rememberFolder`); the entry is there.
  - `gives not-found for an id that no record or store knows`: `{ ok: false, failure: { kind: 'not-found' } }`.
  - `gives storage-unavailable when the listing rejects`: a root whose `list` rejects; `failure.kind === 'storage-unavailable'`, and the call resolves.
- [ ] Run `pnpm vitest run session/flows/recovery-copies.test.ts`. Expected: FAIL (no export).
- [ ] **GREEN.** `recentTarget(ports, id)`, then `findDocumentStore(ports, target.request)`, then `store.recoveryCopies(id)`; wrap in `try` with `storageUnavailable`. Export the flow and the `RecoveryCopy`, `RecoveryCopyKind`, `RecoveryCopyVerdict` types from `session/index.ts`.
- [ ] Run the same command and `pnpm typecheck`. Expected: PASS.
- [ ] Commits: `test: list the recovery copies of a stored project`, `feat: list the recovery copies of a stored project`, then BLUE.

### Cycle 5a: The store says whether it holds a project, without reading other projects

Added after the cycle 5 review. `listRecoveryCopies` asks `store.list()` whether the store holds the id. That reads every workspace project, so one sibling folder that cannot be listed gives `storage-unavailable` for a project that is fine.

**Test-author files:** create `storage/documents/document-store-holds-project.test.ts`; extend `session/flows/recovery-copies.test.ts`. **Implementer files:** `storage/documents/document-store.ts` (and the `storage/index.ts` export if needed), `session/flows/recovery-copies.ts`.

- [ ] **RED.**
  - Storage, through `DocumentStore.holdsProject(id)`: true for each id that `list()` lists (workspace and folder stores, including a document that does not open); false for an id that `list()` does not list; false for another id asked of a folder store; and it reads nothing outside that project's directory (a sibling workspace folder whose listing rejects does not change the answer, and a counting directory counts no read there).
  - Session: `listRecoveryCopies` still lists the copies of a workspace project when a sibling project folder cannot be listed.
- [ ] Run `pnpm vitest run storage/documents/document-store-holds-project.test.ts session/flows/recovery-copies.test.ts`. Expected: FAIL.
- [ ] **GREEN.** `holdsProject(id)` uses `files.holds(id)` plus the same per-project test that `list()` applies to one directory; the flow calls it in place of `list()`.
- [ ] Commits: `test: ask the store whether it holds one project`, `feat: ask the store whether it holds one project`, then BLUE.

### Cycle 6: A chosen copy opens as a new project and leaves every stored file as it was

**Test-author files:** `session/flows/recovery-copies.test.ts`, `session/flows/recovery-copies-test-kit.ts`. **Implementer files:** `session/flows/recovery-copies.ts`, `session/index.ts`.

- [ ] **RED.**
  - `opens a copy that passes as a new project and adds a second project`: workspace project with mixed paint and a sound snapshot named `Alder Street Cottage`; `openRecoveryCopyAsNew(ports, undefined, { id, copy })` gives `ok: true`, `stored: true`, a handle whose id is not `PROJECT_ID`, and a session document named `Alder Street Cottage (recovery copy)`; the workspace now lists two projects.
  - `leaves the stored bytes of the failed project and of every copy identical`: `treeOf(root, PROJECT_ID)` equal before and after, with a version-8 backup among the copies (no `pre-migration` backup appears).
  - `opens a copy of a folder project in this browser with the folder's assets`: folder project whose copy names an image asset that the folder holds; the new project is in the workspace, `missingAssets` is empty, and the pool holds the asset.
- [ ] Run `pnpm vitest run session/flows/recovery-copies.test.ts`. Expected: FAIL.
- [ ] **GREEN.** Locate as in Cycle 5; `store.readRecoveryCopy(id, copy)`; on `ok`, `openAsNewProject(ports, current, { project: <renamed>, packSupplies, supplied: (needed) => assetsOfFolder(ports, id, needed) })` from `session/flows/new-project-copy.ts`. The name comes from the copy's own `meta.name`. Read the copy before the switch, so a refusal closes nothing.
- [ ] Run the same command and `pnpm typecheck`. Expected: PASS.
- [ ] Commits: `test: open a recovery copy as a new project`, `feat: open a recovery copy as a new project`, then BLUE.

As built, Cycle 6 also holds the three Cycle 7 tests below, because the GREEN for Cycle 6 already
mapped every failed read to `copy-changed`. It also holds two tests that a store failure resolves
with a failure and never rejects: a project the store cannot find gives `folder-unavailable`, and a
read that throws gives `storage-unavailable` and keeps the open project.

### Cycle 7: A copy that changed since the list writes nothing and keeps the open project

Folded into Cycle 6. No separate commits.

**Test-author files:** `session/flows/recovery-copies.test.ts`. **Implementer files:** `session/flows/recovery-copies.ts`.

- [ ] **RED.**
  - `refuses a copy that changed since the list and writes nothing`: list, then rewrite the snapshot; the open gives `{ ok: false, failure: { kind: 'copy-changed' } }`; `treeOf(root)` equal to the tree after the rewrite; the workspace lists one project.
  - `keeps the open project when the copy changed`: open another project first (`openOrThrow`); after the refusal its handle is not closed (an edit through its session is applied).
  - `refuses a copy that does not open`: a not-JSON backup's entry gives `copy-changed` too.
- [ ] Run as before. Expected: FAIL on the kind.
- [ ] **GREEN.** Map `changed` and `does-not-open` to `{ kind: 'copy-changed' }`.
- [ ] Commits: `test: refuse a recovery copy that changed since the list`, `feat: refuse a recovery copy that changed since the list`, then BLUE.

### Cycle 8: Each kind of copy has a label, and each entry a time

**Test-author files:** create `editor/projects/recovery-copy-text.test.ts`. **Implementer files:** create `editor/projects/recovery-copy-text.ts`.

- [ ] **RED.** `recoveryCopyLabel(kind: RecoveryCopyKind): string` gives, for each kind, the proposed text below. `recoveryCopyLine(copy: RecoveryCopy): string` gives `"<label>, from <timeText(keptAt)>"`, and `"<label>, from an unknown time"` when `keptAt` is undefined or does not parse (`timeText` in `editor/projects/card-text.ts`).

  | Kind                      | Label                                          |
  | ------------------------- | ---------------------------------------------- |
  | `rolling-snapshot`        | Unsaved changes                                |
  | `session-start`           | The project when a session started             |
  | `recovered-copy`          | Unsaved changes kept after a crash             |
  | `earlier-recovered-copy`  | Unsaved changes kept after an earlier crash    |
  | `refused-snapshot`        | Unsaved changes that did not open earlier      |
  | `pre-migration`           | The project before a format update             |
  | `last-valid`              | The last version that passed the check         |
  | `pre-repair`              | The project before a repair                    |
  | `unreadable-previous`     | A stored file that could not be read           |
  | `replaced-by-second-file` | The plan file that a second plan file replaced |
  | `set-aside-second-file`   | A second plan file that was set aside          |
  | `other`                   | Another kept file                              |

- [ ] Run `pnpm vitest run editor/projects/recovery-copy-text.test.ts`. Expected: FAIL. **GREEN:** an exhaustive `Record<RecoveryCopyKind, string>` of labels (as built; the lint rules refuse a long `switch`). Run again: PASS.
- [ ] Commits: `test: name each kind of recovery copy and its time`, `feat: name each kind of recovery copy and its time`, then BLUE.

### Cycle 9: The failed-open dialog lists the copies and offers to open the ones that pass

**Test-author files:** create `editor/projects/failed-open-dialog-recovery-copies.test.tsx`; modify `editor/projects/failed-open-dialog.stories.tsx` (story "With recovery copies": one that opens, one that does not). **Implementer files:** create `editor/projects/recovery-copy-list.tsx`, `editor/projects/recovery-copy-list.css`; modify `editor/projects/failed-open-dialog.tsx`, `editor/projects/index.ts`.

- [ ] **RED.** Render `FailedOpenDialog` with `recoveryCopies: { state: 'listed', copies }` (copies given in order):
  - `lists the copies in the order given under a heading`: a heading "Recovery copies", the sentence "Vernacular keeps these copies of the project. A copy that opens becomes a new project, and the stored files stay unchanged.", and one list item per copy whose text starts with `recoveryCopyLine(copy)`, in order.
  - `offers "Open as a new project" only on a copy that opens`: the passing item holds that button and the failing item holds "This copy does not open." and no button. The button's accessible description includes the item's line (`aria-describedby`).
  - `calls onOpenRecoveryCopy with the chosen copy`: click; the callback got that copy.
  - `keeps the focus on Close when the dialog opens`: `document.activeElement` is Close.
  - `shows no section when recoveryCopies is absent or the list is empty`: no "Recovery copies" heading.
- [ ] Run `pnpm vitest run editor/projects/failed-open-dialog-recovery-copies.test.tsx`. Expected: FAIL.
- [ ] **GREEN.** `RecoveryCopyList` component; the dialog renders it after the repair offer and before the technical details. Export `RecoveryCopiesView` from `editor/projects/index.ts`.
- [ ] Run the same command and `pnpm typecheck`. Expected: PASS. The new story's baseline is made on CI (see the `vernacular-validation-and-qa` skill).
- [ ] Commits: `test: list the recovery copies in the failed-open dialog`, `feat: list the recovery copies in the failed-open dialog`, then BLUE.

### Cycle 10: The list shows while it is read, when the read failed, and while an open runs

**Test-author files:** `editor/projects/failed-open-dialog-recovery-copies.test.tsx`. **Implementer files:** `editor/projects/recovery-copy-list.tsx`.

- [ ] **RED.**
  - `says that the copies are being read`: `{ state: 'reading' }` shows "Reading the recovery copies." under the heading.
  - `says that the copies could not be read and keeps the other controls`: `{ state: 'failed' }` shows "The recovery copies could not be read."; Close and Export still work.
  - `disables every open control while an open runs`: `recoveryCopyBusy: true`; each "Open as a new project" is disabled.
- [ ] Run, FAIL; GREEN; run, PASS.
- [ ] Commits: `test: show the reading and failed states of the recovery copies`, `feat: show the reading and failed states of the recovery copies`, then BLUE.

### Cycle 11: The Projects page lists the copies of a project that did not open and opens one

**Test-author files:** create `app/projects-screen-recovery-copies.test.tsx`; modify `app/failed-open-dialog-test-support.tsx` (add `portsWithRecoveryCopies()` and a helper that reads the stored files). **Implementer files:** create `app/use-recovery-copies.ts`; modify `app/use-failed-open-dialog.ts`, `app/page-dialog.tsx`.

- [ ] **RED.** With `setUpProjectsScreenTests()`:
  - `lists the copies of the project at the start and opens one as a new project`: ports with a mixed-paint project, a sound snapshot, and a not-JSON backup. The dialog shows both lines, the snapshot first; a click on its "Open as a new project" opens the editor with the name `<the snapshot's name> (recovery copy)` (`expectOpenProject` from `app/app-test-support.tsx`); the Projects page then shows two cards; the stored files of the failed project are equal to those before.
  - `lists the copies after a click on the card that did not open`: open the dialog from the card (`openTheDialogFromTheCard`); the list shows.
  - `shows no list for a file that did not import`: drop a not-JSON file (`dropOnThePage`); the file dialog has no "Recovery copies" heading.
  - `shows no list when the storage did not answer`: a project whose read rejects; the dialog with "Try again" has no list.
  - `opens once on a double click`: two clicks before the open ends; the workspace gains one project.
- [ ] Run `pnpm vitest run app/projects-screen-recovery-copies.test.tsx`. Expected: FAIL.
- [ ] **GREEN.** `useRecoveryCopies({ ports, shown, runPageFlow, packs, notifications })` in `app/use-recovery-copies.ts`: when `shown?.source === 'stored'` and the shown failure is `did-not-open`, call `listRecoveryCopies(ports, shown.id)` (directly on `ports`, not through `runPageFlow`, since it holds no handle) and keep `reading`, `listed`, or `failed`; ignore a stale result when `shown` changed. `open(copy)` loads pack supplies (`loadPackSupplies`), runs `openRecoveryCopyAsNew` through `runPageFlow`, and holds `busy`. `useFailedOpenDialog` adds the result to `FailedOpenDialogState`; `PageDialog` passes `recoveryCopies`, `onOpenRecoveryCopy`, `recoveryCopyBusy`. A `failure.kind` that is a `SwitchFailure` goes to `onTryFailed(id, failure)`, as `openStoredCopy` does; missing assets give `missingAssetsText`. `use-failed-open-dialog.ts` must stay under 300 counted lines.
- [ ] Run the same command, `pnpm vitest run app/projects-screen-failed-open-dialog.test.tsx app/projects-screen-failed-open-repairs.test.tsx`, and `pnpm typecheck`. Expected: PASS.
- [ ] Commits: `test: open a recovery copy from the failed-open dialog`, `feat: open a recovery copy from the failed-open dialog`, then BLUE.

### Cycle 12: A copy that changed reads the list again and says so

**Test-author files:** `app/projects-screen-recovery-copies.test.tsx`, `app/failed-open-dialog-test-support.tsx`. **Implementer files:** `app/use-recovery-copies.ts`.

- [ ] **RED.**
  - `reads the list again and warns when the copy changed`: after the list shows, the test rewrites the snapshot with not-JSON bytes, then clicks; a warning toast says "The copy changed after the list was read. The list is read again."; the list now shows "This copy does not open." for it; the workspace still has one project.
  - `warns about the assets that the copy lacks`: a copy naming an asset that no pool holds opens and gives the `missingAssetsText(1)` warning.
- [ ] Run, FAIL; GREEN (on `copy-changed`: warning, then list again); run, PASS.
- [ ] Commits: `test: read the recovery copies again when the chosen copy changed`, `feat: read the recovery copies again when the chosen copy changed`, then BLUE.

### Cycle 13: End-to-end journey

Commit type `test(e2e):` (exempt from the RED-GREEN order). No product code.

**Files:** create `e2e/tests/journeys/open-recovery-copy.spec.ts`; modify `src/e2e-storage-hook.ts` (add `plantProjectWithRecoveryCopies(): Promise<string>`; move it to `src/e2e-storage-recovery-copies.ts` if the hook passes 300 lines); modify `e2e/journey-coverage.json` (add `{ "id": "open-recovery-copy", "title": "<the test title>", "status": "required" }`); `e2e/tests/journeys/support.ts` only if a selector is missing.

- [ ] Plant on OPFS under `EARLIER_START_PROJECT_ID`: the mixed-paint document, `.house-autosave/snapshot-<t>.json` holding a sound document named `Recovery Copy House`, and `.house-backups/unreadable-previous-v0-<digest>.json` holding not-JSON bytes. Test `opens a recovery copy of a project that did not open and keeps every stored file unchanged`: at `/` the dialog lists the two copies, the snapshot first; the backup's item says "This copy does not open." with no button; the snapshot's "Open as a new project" opens the editor with `Recovery Copy House (recovery copy)` in the breadcrumb; after a reload the Projects page has 2 cards; `storedFilesOfProject` equals the files before. Skip on WebKit as `failed-open-repair.spec.ts` does.
- [ ] Run `pnpm exec playwright test e2e/tests/journeys/open-recovery-copy.spec.ts --repeat-each=5` and `node scripts/integration-audit/integration-audit.mjs`. Expected: PASS with no flaky retry.
- [ ] Commit `test(e2e): open a recovery copy of a project that did not open`.

### Cycle 14: The recovery prompt says how old its copy is

**Test-author files:** `session/handle/handle-snapshots.test.ts` (or a new `session/handle/handle-recovery-age.test.ts`), `editor/shell/project-controls.test.tsx`. **Implementer files:** `storage/documents/project-snapshots.ts` (add `restorableCopyTime(): Promise<number | undefined>` to `ProjectSnapshots`, delegating to `SnapshotStore.restorableCopyTime`, the time of the copy that Restore brings back), the handle's recovery state in `session/handle/` that the prompt reads, `editor/shell/project-controls.tsx`, and the app wiring that renders `RecoveryPrompt`.

- [ ] RED: an open with a recovered copy at time t exposes t; `RecoveryPrompt` with `recoveredAt` reads "Unsaved changes from <timeText> were recovered. Restore replaces the document you have open." and, with no time, keeps today's sentence. GREEN and BLUE as usual (Opus: session).

### Cycle 15: Documents (no RGB)

- [ ] Knowledge curator writes ADR-0244 (content below), and in the same `docs:` commit: spec section 5.7 gains the list (the dialog bullets) and section 9 marks the #714 row done, with a pointer to ADR-0244; section 10's risk line about the refused copy points to #1270, the `1.0` issue that holds the export of a refused snapshot of a project that opens (owner decision 4 below); ADR-0191 gets a note that the copies it carries now also open from the dialog; ADR-0240's consequence "The backups list needs a label for `earlier-recovered-copy` (#1176)" is marked done; `ARCHITECTURE.md` adds one sentence after the `openRepairedAsNew` sentence naming `listRecoveryCopies` and `openRecoveryCopyAsNew` in `session/flows/recovery-copies.ts`. Run the humanizer pass on the ADR and spec prose.
- [ ] `/review` (pr-reviewer) on the whole branch before landing.

## End-to-end coverage

- Cycle 13 is the journey: it covers OPFS, the start path, the real codec, and the byte-identical check of every stored file. It is a required capability in `e2e/journey-coverage.json`.
- IndexedDB and picked folders get no journey. The conformance case of Cycle 1 runs the listing over every store kind, including the IndexedDB browser-mode test, and checks that the listing changes no byte.
- Cycles 2 to 12 need no e2e beyond Cycle 13; jsdom and in-memory ports cover them.
- The story of Cycle 9 adds a visual baseline, made on CI.

## ADR-0244: what it records (decision content only)

- The failed-open dialog shows one list of every backup (`.house-backups/`) and every recovery copy (`.house-autosave/`: rolling snapshots, the session-start snapshot, recovered copies, and legacy files) of a stored project whose document did not decode. Owner decision of 29 November 2026 on #1176 and #714.
- Order: newest first. The time is the timestamp in the name for a rolling snapshot or a recovered copy, and the file's time of last change for every other file, which for a backup is when it was kept. Snapshots and backups share one list sorted by that one time, and each line reads "<label>, from <time>". An unknown time sorts last and reads "an unknown time".
- The check is the codec's decode with migration, in memory. Only a copy that passes opens; a copy that fails is listed as one that does not open, with no repair offer.
- A chosen copy opens as a new project in this browser under a new id and the name "<name of the copy> (recovery copy)". The listing and the open write no file of the project: no migration backup, no move, no prune. The copies stay after the open.
- The open reads the copy again and compares its digest with the listed one; a change writes nothing, keeps the open project, and reads the list again.
- No lock is taken, as for the unchecked export (ADR-0191) and the repaired copy.
- Copies with the same bytes show once, with the newest time.
- The list does not show for a file that did not import, nor for storage or folder failures.
- The #714 item "export a refused snapshot of a project that opens" is not in this build; it moves to #1270 in the `1.0` milestone, and #714 closes with this build.
- The recovery prompt says how old its copy is ("Unsaved changes from <time> were recovered."), through `restorableCopyTime`, the time of the copy that Restore brings back; built in Cycle 14.
- Amends: ADR-0191 (the copies it carries now open from the dialog), ADR-0240 (the label for `earlier-recovered-copy` exists), spec section 9 (#714 done).

## Risks

- **Data loss through a write in the listing.** `DocumentStore.read` writes a `pre-migration` backup when a decode migrates. Reusing it for a copy would add a file to the failed project and break the "identical" rule. Cycle 2 and Cycle 6 pin that nothing is written; the Global Constraints forbid the reuse.
- **A copy vanishing between list and click.** Without the Web Locks API a second tab can prune rolling snapshots or answer a recovery prompt. The digest check (Cycle 4, Cycle 7) makes the open refuse instead of opening other bytes. A copy that vanishes after the read is harmless, because the new project holds the decoded document in memory.
- **Path safety.** The chosen path comes from the page. `readRecoveryCopy` accepts only a direct child of the two sidecar directories (Cycle 4), so no read leaves them.
- **Cost of the listing.** Each copy is read, hashed, and decoded once. Rolling snapshots are capped at 5 plus the session start, but backups are never pruned (ADR-0182), so an old project can hold many, each up to the 64 MB document limit. The decoded documents are not kept; only verdicts are. If timings show a slow dialog, a later change can decode lazily; the list shows a reading state meanwhile (Cycle 10).
- **IndexedDB and OPFS paths.** Both stores reach the sidecars through `DirectoryPort`; `list` on IndexedDB is a key-range scan and `modifiedAt` comes from the record. The conformance case runs on both. The zip bundle store may report no time; such entries sort last.
- **Picked folders.** A folder copied by the user can have reset file times, so backup times there can mislead. The order of snapshots is unaffected (name timestamps).
- **A full store at the open.** The new project's first save can fail; the result still holds the handle and the save status shows the failure, as for the repaired copy. Nothing of the failed project is touched, so no data is at risk.
- **Hook size.** `src/e2e-storage-hook.ts` is at 279 lines; Cycle 13 may need the new module.

## Owner decisions (2026-12-04)

The owner took the recommended option on each question.

1. **Name of the new project:** "<name of the copy> (recovery copy)", the text `recoveryCopyName` returns (Cycles 6, 11, 13).
2. **Order and time text:** one list, newest first, each row "<label>, from <time>" (Cycles 1, 8).
3. **Copies with the same bytes:** shown once, with the newest time (Cycle 3 is in this build).
4. **Export of a refused snapshot of a project that opens (#714 item):** not in this build; #1270 in the `1.0` milestone holds it, and #714 closes with this build.
5. **Age of the copy in the recovery prompt:** built here (Cycle 14 is in this build).
