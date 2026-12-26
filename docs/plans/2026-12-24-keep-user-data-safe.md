# Keep User Data Safe Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review`, then `/refactor` or an empty marker commit. The test author reads the "Behavior", "Public signatures" and "RED cases" of a cycle and no implementation source.

**Goal:** Nine confirmed defects that lose or hide the user's work are gone: an interrupted asset copy, a start on another browser store, a closed IndexedDB connection, an image that was not stored, a sub-purpose that was not stored, a folded porch bay that deletes steps, a write that stores an open drag, an empty plan file after an interrupted first save, and a delete that a full storage refuses.

**Architecture:** The file port learns the size of a file, so an empty asset counts as absent. A port that spans two stores shows the projects of both browser stores. The workspace says when projects may be missing, and the session layer then forgets nothing. A browser whose file system never opens is told apart from one whose file system failed once, and works on IndexedDB as before. The IndexedDB port opens again after a lost connection. The other corrections stay inside one flow or one editor each.

**Tech Stack:** TypeScript, Vitest (unit project; `storage-browser` project for real browser storage), React (one card line, one field), Playwright and Storybook only in the last section.

**Design:** `docs/knowledge/decisions/ADR-0318-stored-projects-stay-reachable-when-a-store-or-a-write-fails.md`. Read it first; "decision N" below means its numbered decisions. The edited sections 5.6, 5.8, 5.9 and 5.10 of `docs/specs/2026-11-15-session-layer-and-document-identity.md` agree with it.

## Global Constraints

- No schema change. No cycle raises `schemaVersion` or `schemaRevision` or touches a published schema folder.
- `core/` imports no React and no Three.js. `session/` imports no React and uses no DOM global. Browser storage APIs (`indexedDB`, `navigator.storage`) appear only in `storage/`; `tests/architecture/storage-globals.test.ts` checks it, and `indexedDB.databases()` counts.
- All mutations go through `dispatch(command)`.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers, no boolean flag parameters (use an options object). `storage/documents/document-store.ts` is near its limit, so new logic goes into the module beside it.
- US spelling, no em-dashes, no names of other planner products, invented test buildings only.
- Conventional Commits, subject at most 100 characters, no milestone tags, no trailers. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Lane rules: commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand; never run `git stash`; node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`); heavy commands through `heavy.sh`.
- `refactor:` commits never edit test bodies. A test fix from review lands as `test:`.
- A `*.browser.test.ts` file runs only with `pnpm test:storage-browser` (sandbox off; remove `__screenshots__` leftovers). The proof of a green commit skips a cycle that has only such tests, so each cycle has a unit test file, also cycle 5.
- ADR number: only ADR-0318. If a second record seems needed, stop and report.

## Corrections to the defect drafts

No draft is left out. Three are wrong in a detail, and the plan differs from them on purpose:

1. `save-stores-open-drag.md` puts the defect at `Dispatcher.committed()`, which gives the live object while no transaction is open. That identity is a contract: `dispatcher-committed-document.test.ts`, `editor-session-committed.test.ts` and `document-handle-close-transaction.test.ts` pin it, and `app/use-before-unload-guard.ts` compares the two references to find an open transaction. The fault is in the two callers that keep the object across an `await`. Cycle 9 changes those.
2. `delete-with-full-storage.md` cites point 6 of section 5.8. The sentence is point 6 of section 5.9. Point 7 of section 5.6 says the opposite, so the specification disagreed with itself; ADR-0318 settles it.
3. `storage-backend-switch.md` asks that a project "opens at a later start, whichever backend that start picks". No code can open a project while the store that holds it gives no answer. The project stays listed, says why it does not open, and opens at the next start on which its store answers.

## Facts this plan relies on (checked on the branch, 2026-12-24)

- `createWritable()` writes to a copy and commits at `close()`. A new file therefore exists with 0 bytes from `getFileHandle(name, { create: true })` until `close()`, and an existing file keeps its old bytes. A file is whole or, when new, empty.
- `IndexedDbProjectIndex`, `DirectoryHandleStore` and `IndexedDbUserLibraryIndex` open a connection for each operation. Only `IndexedDbDirectory` keeps one.
- The command handlers replace top-level slices of the project, so a shallow copy keeps the document as it was.
- Older builds stored a project under the id `current` in IndexedDB, and later ones stored `current` in the origin private file system. One id can be in both stores.
- Probe of the folded bay (throwaway test, not committed). Porch 10000 x 2400, bay from x = 3000 to 6000, 2000 deep, flights 1200 wide on `west-front` (1500), `bay-front` (1500), `east-front` (2000) and on the bay side `bay-west` (1000). Moving `bay-front` flat gives one front edge `west-front`, 10000 long. Today only the `west-front` flight stays. Fitted to the moved outline before the fold, the first three stay and only the `bay-west` flight goes, because its edge has no length.
- Second probe of the same porch (2026-12-25). A drag of `bay-west` onto `bay-east` is no fold. `porchResized` gives nothing from x = 5500 on, and `porchResizeRefusal` says "The column line must keep every porch edge at least one pier width long", then "Every porch edge must be at least 1 mm long" at x = 6000. A drag of `east-front` level with `bay-front` (y = -4400) is a fold through a side: `bay-east` has no length left, and `bay-front` and `east-front` become one edge with the id `bay-front`. Today the `east-front` flight goes with its id.
- Some hosts have `getDirectory` and reject it at every start (the comment in `storage/opfs/opfs-probe.ts`; ADR-0003 accepts IndexedDB for them). A rule for "one bad start" must not hold on them for good.
- A project id has letters, digits and hyphens only, and at most 64 characters (`storage/active-project/project-id.ts`). `app/address.ts` reads any other id as the start.
- `ProjectSnapshots.isRecoverable()` looks at the names of rolling snapshots and does not decode them. `SnapshotStore.hasRestorableCopy()` decodes.
- The browser tests of CI run in Chromium only.
- Blur-commit survey: Room name, furniture name, angle and pitch fields store on blur. Sub-purpose stores on Enter only.

## Review Focus

1. Cycle 2: no read, write, list or removal may reach the wrong store, and no asset may be removed that a project of the other store uses.
2. Cycles 3 and 4: while projects may be missing, nothing is forgotten and no asset is removed. When every store answered, and on a host whose file system never opened, the index drops gone records, a delete frees assets, and an unknown address is not found, exactly as today.
3. Cycle 11: no write of the open project starts or finishes after its lock went to the delete. Otherwise the deleted project comes back.
4. Cycle 5: an operation runs again only when its transaction never started. A failed write (full storage) is not repeated.
5. Cycle 10: an empty plan file with no copy that decodes still shows the failed-open dialog. Nothing silently starts an empty project over it, and nothing removes it.

---

### Cycle 1: An asset that an interrupted copy left empty is written again

- **Behavior:** a failed write of a new file leaves no empty file behind. An asset file with 0 bytes counts as absent everywhere: a save to a folder copies it again, an import writes it again, a read of a folder project falls back to the shared pool, and an export names it as missing (decision 1).
- **Public signatures:**

  ```ts
  // storage/fs/directory-port.ts, new member of DirectoryPort
  /** The number of bytes of the file at `path`, or undefined when no file is there. */
  byteLengthOf(path: string): Promise<number | undefined>

  // unchanged signatures, changed meaning for an empty file
  class DirectoryAssetCache { has(contentHash): Promise<boolean>; get(contentHash): Promise<Uint8Array | undefined> }
  class FileSystemDirectory { constructor(root: FileSystemDirectoryHandle); writeFile(path, bytes): Promise<void> }
  ```

- **Test files:** `storage/fs/file-system-directory-failed-write.test.ts` (new), `storage/directory-asset-cache.test.ts`, `storage/project-files/copy-missing-assets.test.ts`, `storage/project-files/folder-files.test.ts`, `storage/import/copy-imported-assets.test.ts`, `storage/zip/export-project-bundle-missing-assets.test.ts`, `storage/fs/directory-contract.ts` (contract cases).
- **RED cases:**
  1. A folder project refers to an asset of the shared pool. The first save fails while the asset is written (`close()` rejects with `QuotaExceededError`). The second save works, and the folder then holds the full bytes.
  2. A failed write of a new file rejects with the original error and leaves no entry. A failure of `createWritable`, of `write` and of `close` each count. When the removal fails too, the original error is still the one that comes out.
  3. A failed write over an existing file keeps its old bytes.
  4. An empty asset file (the tab ended during the write): `has` is false and `get` is undefined; `copyMissingAssets` writes it; `copyImportedAssets` writes it; the asset cache of a folder project gives the bytes of the shared pool; the export lists the hash in `missingAssets`.
  5. Contract, for each port: `byteLengthOf` gives the size, 0 for an empty file, and undefined for an absent path and for a directory.
- **Same RED step:** new `storage/fs/fake-file-system-root-test-support.ts` (a fake `FileSystemDirectoryHandle` tree in memory that commits at `close()`, throws `DOMException` `NotFoundError` and `TypeMismatchError`, and can fail the next `createWritable`, `write` or `close`; cycle 2 uses it too). Add the method to every fake port: `PassThroughDirectory` (`storage/documents/document-store-test-kit.ts`), `CallRecordingDirectory` and the literal port in `storage/project-files/workspace-files.test.ts`, and the literal ports in `storage/snapshots/snapshot-store-recovered-restore.test.ts`, `storage/project-files/workspace-files-lookup-warning.test.ts`, `storage/project-files/workspace-files-restorable-copy.test.ts`. Grep `removeTree` in all test files first; `src/` and `e2e/` count.
- **Implementer may touch:** `storage/fs/directory-port.ts`, `storage/fs/file-system-directory.ts`, `storage/fs/in-memory-directory.ts`, `storage/fs/subdirectory-port.ts`, `storage/indexeddb/indexeddb-directory.ts`, `storage/indexeddb/legacy-records.ts`, `storage/directory-asset-cache.ts`; a new helper module beside `file-system-directory.ts` if the class passes its limit.
- **GREEN approach:** wrap create, write and close; on a failure abort the writable (ignore its error), look at the size, remove the entry only when it is 0, rethrow. `has` asks `byteLengthOf` and compares with 0. `get` gives undefined for no bytes. For a legacy IndexedDB record the size is that of the bytes the read gives.
- **Commits:** `test: expect an asset that an interrupted copy left empty to be written again` / `fix: write an asset again when an interrupted copy left it empty`
- [ ] RED, GREEN, BLUE

### Cycle 2: The projects of both browser stores are listed and open

- **Behavior:** the application tries the origin private file system up to three times before it gives up. While it works there, the projects that an earlier start stored in IndexedDB are listed, open, save and delete like the others, each in the store that holds it (decisions 2 and 3).
- **Public signatures:**

  ```ts
  // storage/fs/spanning-directory.ts (new)
  export const OTHER_STORE_SUFFIX = '-other-store'
  /** One root over two. Rejects when `other` cannot be listed now. */
  export function spanDirectories(primary: DirectoryPort, other: DirectoryPort): Promise<DirectoryPort>

  // storage/opfs/opfs-probe.ts, replaces opfsUsable
  export interface RootProbeOptions { readonly attempts?: number; readonly waitMilliseconds?: number } // 3 and 100
  /** The root, or undefined when each attempt failed. */
  export function findOriginPrivateRoot(options?: RootProbeOptions): Promise<FileSystemDirectoryHandle | undefined>

  // storage/project-storage.ts
  export function createOpfsProjectStorage(root: FileSystemDirectoryHandle): Promise<ProjectStorage>

  // WorkspaceFiles options, ProjectFiles, DocumentStore
  /** A store of this browser did not answer at the start, so projects can exist that this one does not list. */
  readonly mayMissProjects: boolean

  // app/resolve-project-store.ts, unchanged in this cycle
  export function resolveProjectStorage(): Promise<ProjectStorage>
  ```

- **Rules of the spanning port:**
  1. A first path segment is a route. A name that only the other store holds goes there, for reads, writes, size, time, `list` and removals. Every other name goes to the primary.
  2. A name that both stores hold means the primary. The project of the other store is listed under a second name, and paths under the second name go to `<id>` in the other store. The second name is `<id>-other-store`, with the end of `<id>` cut off where the whole would be longer than 64 characters, so it passes `isValidProjectId` and has an address. When either store holds that name already, or another id took it, `-2`, `-3` and so on follow the suffix. The ids are taken in code unit order, so the same contents of the two stores give the same names at each start. The name `assets` never gets a second name.
  3. `list('')` reads both stores, gives each name once, and adds routes for names that are new in the other store. A route never changes while the page lives. It rejects when either store rejects, so no project looks gone.
  4. `assets/<hash>`: a read, a size and a time come from the primary, and from the other store when the primary has no file or an empty one. A write goes to the primary. A removal goes to both. `list('assets')` gives the union.
- **Test files:** `storage/fs/spanning-directory.test.ts` (new; also runs `assertDirectoryPortContract` over two `InMemoryDirectory`), `storage/project-storage.test.ts` (new, unit, over the fake root of cycle 1), `storage/opfs/opfs-probe.test.ts` (the `opfsUsable` cases become `findOriginPrivateRoot` cases), `storage/opfs/opfs-probe.browser.test.ts`, `app/resolve-project-store.test.ts`, `app/resolve-project-store.browser.test.ts` (new; delete the `vernacular` database and the test's files of the origin private file system before and after each case; the lint rule keeps browser storage APIs out of `app/`, so those clean-up helpers go into a `storage/*-test-support.ts` file).
- **RED cases:**
  1. Each rule above, with a `WorkspaceDocumentStore` over the spanned root where that says it better: two projects, one per store, are listed; each opens; a save of the second leaves its bytes in the other store and none in the primary; a delete removes it from the other store only.
  2. Id `current` in both stores: two entries, two different documents, and a save of one leaves the other byte-identical. `isValidProjectId` accepts each listed id. The same with an id of 64 characters. When a third project is stored as `current-other-store`, in either store, all three are listed and open. A second span over the same contents gives the same names. In `app/resolve-project-store.browser.test.ts`: `parseAddress(addressFor({ kind: 'project', id }))` gives each listed id back.
  3. An asset that only the other store holds is read; an empty asset in the primary does not hide the full one; a removal takes both copies.
  4. The probe: `getDirectory` rejects twice and then answers gives the root; it rejects three times gives undefined after two waits (fake timers); a host without `navigator.storage` gives undefined.
  5. `resolveProjectStorage`, unit, stubbed globals: the root of the successful attempt is used and `getDirectory` is not asked again; a browser that has no `getDirectory` at all gives the IndexedDB store with `mayMissProjects` false. (What the fallback after a failed probe says is cycle 3.)
  6. Browser: start 1 on the file system stores project A; at start 2 `getDirectory` rejects each time, and project B is stored; start 3 works. A and B are listed and open, and an asset stored at start 2 is read.
  7. The database `vernacular` does not exist: the start creates none, and `mayMissProjects` is false. The other store exists but cannot be listed: the primary works alone and `mayMissProjects` is true.
  8. Unit, `createOpfsProjectStorage` over the fake root: with `indexedDB` undefined (as in jsdom) the primary works alone, `mayMissProjects` is false, and nothing throws. With a stubbed `indexedDB` whose `databases()` rejects, or never settles (fake timers), the database counts as present: the start tries to open it, and when that fails too the primary works alone with `mayMissProjects` true. The promise settles in each case, so the start cannot hang.
- **Same RED step:** in `storage/fs/directory-contract.ts`, `makeEmpty` becomes `() => DirectoryPort | Promise<DirectoryPort>`, and each case awaits it, also in the three `describeRemoving...` helpers, because `spanDirectories` gives a promise; the present callers stay as they are. Construction sites of `WorkspaceFiles` and literal `ProjectFiles` objects in tests (`mayMissProjects` is optional in the constructor options and defaults to false; the member of the store is required, so grep `durable:` in literal fakes of `ProjectFiles` and `DocumentStore`). `app/create-session-ports.test.ts` mocks `resolveProjectStorage`.
- **Implementer may touch:** new `storage/fs/spanning-directory.ts`; `storage/opfs/opfs-probe.ts`, `storage/opfs/opfs-project-store.ts`, `storage/indexeddb/indexeddb-project-store.ts`, `storage/indexeddb/indexeddb-directory.ts` (the export of the open wait only), `storage/project-storage.ts`, `storage/project-files/project-files.ts`, `storage/project-files/workspace-files.ts`, `storage/project-files/folder-files.ts`, `storage/documents/document-store.ts` (the member only), `storage/index.ts`, `app/resolve-project-store.ts`.
- **GREEN approach:** pure routing in `spanning-directory.ts`, no IndexedDB in it. Where `indexedDB` is undefined, there is no other store: no span, and `mayMissProjects` false. Else `createOpfsProjectStorage` asks `indexedDB.databases()` for `DEFAULT_PROJECT_DATABASE_NAME`. A browser without that call, a call that rejects, and a call that gives no answer within the open wait of `IndexedDbDirectory` (3 seconds; export the constant) count as present. It then tries `spanDirectories` and falls back to the primary alone with the flag set.
- **Commits:** `test: expect the projects of both browser stores to be listed and to open` / `fix: list and open the projects that a start on the other browser store left there`
- [ ] RED, GREEN, BLUE

### Cycle 3: A start on IndexedDB knows whether the file system may hold projects

- **Behavior:** after a failed probe, the workspace says that projects may be missing only when there is a sign that the file system holds some: this browser has used it before, or the project index names a project that IndexedDB does not list. A browser whose file system never opens has `mayMissProjects` false and works as today (decision 4).
- **Public signatures:**

  ```ts
  // storage/opfs/file-system-use.ts (new)
  export type FileSystemUse = 'used' | 'never-used'
  /** The mark of this browser (localStorage key `vernacular.fileSystemUse`). Never throws. */
  export function readFileSystemUse(): FileSystemUse | undefined
  export function noteFileSystemUse(use: FileSystemUse): void
  /** Asked after a failed probe. `stored` is what IndexedDB holds. Never rejects. */
  export function fileSystemMayHoldProjects(
    stored: Pick<ProjectFiles, 'ids'>,
    index: ProjectIndex,
  ): Promise<boolean>

  // storage/project-storage.ts
  /** The IndexedDB pair of a start whose probe of the file system failed. */
  export function createFallbackProjectStorage(index: ProjectIndex): Promise<ProjectStorage>

  // app/resolve-project-store.ts, new parameter
  export function resolveProjectStorage(index: ProjectIndex): Promise<ProjectStorage>
  ```

- **Rules:**
  1. A start on the file system writes `used`, over any earlier mark. When that write is refused, it removes the key, so that no old `never-used` stays.
  2. After a failed probe, `used` gives true and `never-used` gives false. Neither asks the index or the store.
  3. After a failed probe with no mark (a new browser, or one from before the mark): when the index holds a workspace record whose id `stored.ids()` lacks, the answer is true and no mark is written. When the index names no such project, the answer is false and `never-used` is written. When the index or the ids cannot be read, or the index switched to memory (`hasSwitchedToMemory`), nothing is known: true, and no mark.
- **Why there is a mark for "never used":** on a host that always rejects, a delete that failed halfway leaves a record that IndexedDB does not list. With no mark that record looks like a project of the file system, and it would keep the answer true for good.
- **Test files:** `storage/opfs/file-system-use.test.ts` (new), `storage/project-storage.test.ts`, `app/resolve-project-store.test.ts`, `app/create-session-ports.test.ts`, `tests/architecture/app-reaches-stores-through-flows.test.ts`.
- **Architecture rule (ADR-0212):** the scan of `app/` lets `app/resolve-project-store.ts` name the type `ProjectIndex`, since `resolveProjectStorage` takes the index from the ports builder and hands it to `createFallbackProjectStorage`. It imports the name as a type, calls nothing on the index, and names no store and no index class; the scan still reports those there. The index stays the one object that the ports hold, so `hasSwitchedToMemory` is asked of the right index. Do not hide the type behind `Parameters<...>`, `SessionPorts['index']` or an alias.
- **RED cases:**
  1. Each branch of the three rules, over a `WorkspaceFiles` on an `InMemoryDirectory` and an `InMemoryProjectIndex`. A folder record is no sign of the file system.
  2. A host that always rejects, over two starts: at the first the index holds only listed projects, or none, and the answer is false; at the second the index also holds the record of a project that is gone, and the answer is still false.
  3. A browser from before the mark: the index holds a record that IndexedDB does not list, and the answer is true at this start and at the next failed one.
  4. A good start after `never-used`, then a failed start: true.
  5. localStorage refuses reads, writes or both: no throw, and rule 3 decides. A refused write of `used` over `never-used` leaves no mark.
  6. `createOpfsProjectStorage` over the fake root writes `used`, also when the other store cannot be listed. `resolveProjectStorage` with a `getDirectory` that always rejects and the mark `used` gives a store with `mayMissProjects` true; with `never-used`, false. A browser that has no `getDirectory` at all gives false and writes no mark.
  7. `createSessionPorts` hands the lookup the same index that its ports hold.
  8. Architecture test, planted files: the type `ProjectIndex` is left out in `app/resolve-project-store.ts` and reported in any other file of `app/`; a store, an index class, and the `workspace` and `index` members of the ports are still reported in `app/resolve-project-store.ts`.
- **Same RED step:** new `storage/opfs/file-system-use-test-support.ts` (plant, read and clear the mark), since the lint rule keeps localStorage out of tests in `app/` and `session/`. Clear the mark before and after each case. The present calls of `resolveProjectStorage()` get an `InMemoryProjectIndex`.
- **Implementer may touch:** new `storage/opfs/file-system-use.ts`; `storage/project-storage.ts`, `storage/indexeddb/indexeddb-project-store.ts` (it hands the flag to its `WorkspaceFiles`), `storage/index.ts`, `app/resolve-project-store.ts`, `app/create-session-ports.ts`.
- **GREEN approach:** `createSessionPorts` builds its index first and passes it on. `createFallbackProjectStorage` builds one `IndexedDbDirectory`, asks over it, and gives the store the answer; `createDefaultProjectStorage` stays for a browser that has no `getDirectory`. See `storage/active-project/legacy-active-project-id.ts` for the guarded use of localStorage.
- **Commits:** `test: expect a start on IndexedDB to know whether the file system may hold projects` / `fix: tell a file system that failed once from one that never opens`
- [ ] RED, GREEN, BLUE

### Cycle 4: A start that cannot reach a store keeps its projects listed and says why

- **Behavior:** while `workspace.mayMissProjects` is true, no record of an unlisted workspace project is removed, its card says that its storage did not answer, opening it says the same in the failed-open dialog, and no delete removes an asset. An id that has no record is still not found. The next start on which every store answers shows and opens the projects as before (decision 4).
- **Public signatures:**

  ```ts
  // session/projects/project-cards.ts
  export type ProjectCardStateLine = 'open-here' | 'open-elsewhere' | 'needs-permission' | 'second-file' | 'unreachable'
  // editor/projects/card-text.ts
  stateLineText('unreachable') // 'The storage of this project did not answer. Reload the page to try again.'
  // session/handle/handle-test-kit.ts, TestPortsOptions
  readonly mayMissProjects?: boolean // default false
  // unchanged: listProjectCards(ports, openId?), reconcileIndex(ports), startProject(ports, create),
  // openDocumentHandle(ports, request), deleteProject(ports, current, request)
  ```

  Message of the refused open and of the refused delete: `The storage that holds this project did not answer. Reload the page to try again.` in a failure of kind `storage-unavailable`.

- **Test files:** `session/projects/reconcile-index-unreachable-store.test.ts` (new), `session/projects/project-cards-unreachable.test.ts` (new), `session/flows/start-unreachable-store.test.ts` (new), `session/handle/open-document-handle-unreachable-store.test.ts` (new), `session/flows/delete-project-unreachable-store.test.ts` (new), `editor/projects/card-text.test.ts`, `app/host-without-file-system.browser.test.ts` (new, for case 8; clean-up through the helpers of cycles 2 and 3).
- **RED cases** (project A in one root with its record, then ports over an empty root with the same index and `mayMissProjects: true`, then ports over the first root with `mayMissProjects: false`):
  1. The record of A survives the middle start with its name, floor count, preview and time of last use, and A opens at the third start.
  2. The card of A has the line `unreachable` and no actions. A folder project, a listed project and the open project have no such line.
  3. `startProject` with A as the latest record gives a request without `create`. Opening it gives `storage-unavailable` with the message, and nothing is stored under the id.
  4. An open by address (a request without `create`) of an unlisted id that has a workspace record gives the same failure. An unlisted id with no record gives `not-found`, also while `mayMissProjects` is true. With `mayMissProjects: false` both give `not-found`. When the read of the index rejects, the open gives `storage-unavailable`.
  5. The id that an older build remembered in `localStorage` as its open project stays remembered.
  6. A delete of a listed project B removes its document and record and gives `removedAssets: []`. A delete of A (it has a record, is not listed and is not the open project) is refused with `storage-unavailable`, and its record stays.
  7. With `mayMissProjects: false`, the record of a gone project is still removed, and a delete removes the assets that only that project used.
  8. Browser, a host whose `getDirectory` rejects at every start, through `createSessionPorts`: an unknown id gives `not-found`; a delete removes the assets that only that project used; a record planted for a project that is gone is dropped at the next start and has no card. This case and case 7 are guards: they pass before the implementation and must still pass after it.
- **Same RED step:** `mayMissProjects` in `createTestPorts`; exhaustive sweeps over state lines in `editor/projects/card-text.test.ts`, `editor/projects/projects-page.test.tsx` and `editor/projects/project-card.stories.tsx` (grep `second-file`).
- **Implementer may touch:** `session/projects/reconcile-index.ts`, `session/projects/upgrade.ts`, `session/projects/project-cards.ts`, `session/flows/start.ts`, `session/handle/open-document-handle.ts`, `session/handle/thrown-failures.ts`, `session/flows/asset-users.ts`, `session/flows/delete-project.ts`, `editor/projects/card-text.ts`.
- **GREEN approach:** ask `workspace.mayMissProjects` once in each place. `readForOpen` has no index, so `openDocumentHandle` turns its `not-found` into `storage-unavailable`: for a workspace request, while the flag is set, when `ports.index` holds a workspace record of the id. A card asks `workspace.holdsProject(id)` only while the flag is set and the project is not the open one. `project-cards.ts` already passes facts into `linesOf` as an object; add `unreachable` there. The line uses the text style of the existing lines; a card with no actions already renders no menu.
- **Commits:** `test: expect a project whose storage did not answer to stay listed and to say why` / `fix: keep the projects of a storage that did not answer in the list and say why they do not open`
- [ ] RED, GREEN, BLUE

### Cycle 5: The IndexedDB store opens again after the browser closes its connection

- **Behavior:** when the browser ends the connection, the next read, write, list or removal opens a new one and succeeds, with no reload (decision 5).
- **Public signatures:** `new IndexedDbDirectory(databaseName, options?)` and the `DirectoryPort` methods, all unchanged.
- **Test files:** `storage/indexeddb/indexeddb-directory-lost-connection.test.ts` (new, unit, stubbed `indexedDB`), `storage/indexeddb/indexeddb-directory.browser.test.ts` (real browser).
- **RED cases:**
  1. Unit and browser: write a file, close the connection and fire its `close` event, then write again. The write resolves and the file reads back.
  2. The same with no event: `transaction()` throws `InvalidStateError`. Write, read, list, `modifiedAt`, `byteLengthOf`, `removeFile` and `removeTree` each succeed.
  3. Ten calls that meet the dead connection at once open one new connection.
  4. Unit: when the new connection fails too, the call rejects with that error after one more attempt, and a later call tries again.
  5. Unit: a write whose transaction aborts with `QuotaExceededError` rejects with it and is not repeated.
  6. A late `close` event of an old connection does not drop the new one.
- **Same RED step:** new `storage/indexeddb/fake-database-test-support.ts`: an `indexedDB` stub with one `files` store (`put`, `get`, `getAllKeys`, `delete`), a switch that makes the live connection dead, and a count of opens. See the fakes in `storage/indexeddb/open-attempt.test.ts`. The browser test gets the connection from a spy on `indexedDB.open`.
- **Implementer may touch:** `storage/indexeddb/indexeddb-directory.ts`, a new `storage/indexeddb/kept-connection.ts` for the connection state (the directory is 237 lines and grows in cycle 1).
- **GREEN approach:** `onclose` and `onversionchange` clear the kept connection only when it is still theirs. One private method runs an operation on the open database; when that throws `InvalidStateError` before a transaction exists, it drops the connection and runs the operation once more.
- **Commits:** `test: expect the IndexedDB store to open again after the browser closes its connection` / `fix: open the IndexedDB store again after the browser closes its connection`
- [ ] RED, GREEN, BLUE

### Cycle 6: A tracing image that could not be stored is reported at once

- **Behavior:** the image is placed and the user can trace on it, and one notice says that it is not stored (decision 6). Loading the same image again stores its bytes and places no second copy. A second copy is still placed when the image is already stored, when the target floor has none, when no decoded bitmap is left from an earlier load, or when the store cannot say whether it holds the bytes and the new write works.
- **Public signatures:** `loadImageFile(file: File, deps: { session, cache, assets, activeFloorId, notify }): Promise<void>`, unchanged. Notice: `This image could not be stored, so it will be missing after a reload. Free some storage space, then load the image again.`
- **Test file:** `editor/plan/use-load-underlay-image.test.ts` (helper `loadPickedImage`).
- **RED cases:** `assets.put` rejects: the underlay is on the floor and `notify` was called once with the sentence. The same image is loaded again with a `put` that works: the bytes are stored and there is no notice. `put` rejects and the placement is refused: only the refusal shows. `put` works: no notice.
- **Same RED step:** none; check that no existing test asserts silence for a failed `put`, and change it if one does.
- **Implementer may touch:** `editor/plan/use-load-underlay-image.ts`.
- **GREEN approach:** `persistUnderlayBytes` keeps its `console.error` and gives whether the bytes are stored. The notice follows a placement that was not refused. Sibling check: the furniture import shows its own error and needs no change.
- **Commits:** `test: expect a notice when a tracing image could not be stored` / `fix: tell the user at once when a tracing image could not be stored`
- [ ] RED, GREEN, BLUE

Follow-up, 2026-12-26: the decoded images are kept by session, so an image that could not be stored survives a visit to the Projects page (decision 6). The notice now names both ways to lose it: `This image could not be stored, so it will be lost when you reload the page or open another project. Free some storage space, then load the image again.` Test file: `app/app-tracing-image-kept.test.tsx`.

### Cycle 7: Leaving the Sub-purpose field stores it

- **Behavior:** the field stores its text when the focus leaves it, as the Name field above it does (decision 7).
- **Public signatures:** `RoomSubPurposeEditor({ target, subPurpose, dispatch })`, unchanged; command `setRoomSubPurpose(target, text | undefined)`.
- **Test files:** `editor/plan/room-sub-purpose-editor.test.tsx`, `editor/shell/inspector-room-selection.test.tsx`.
- **RED cases:** type and press Tab: one command with the text. Type, press Enter, then leave: one command in all. Focus and leave without a change: no command. Clear the field and leave: `undefined`. Through the inspector, which these tests render without a plan: select a room through the selection store, type a sub-purpose, press outside the field with the pointer (`user.click(document.body)`, which takes the focus away), select another room through the store, then the first again: the text is there, and one undo takes it back. The project needs two rooms on the active floor.
- **Same RED step:** none.
- **Implementer may touch:** `editor/plan/room-sub-purpose-editor.tsx`.
- **GREEN approach:** `onBlur` commits when the text differs from the last sent value. Keep the last sent value, because the prop may not have changed yet when the blur follows Enter. The field looks the same.
- **Commits:** `test: expect the Sub-purpose field to store its text when the focus leaves it` / `fix: store the sub-purpose of a room when the focus leaves the field`
- [ ] RED, GREEN, BLUE

### Cycle 8: Flights stay when an entry bay is folded flat

- **Behavior:** when a drag folds an arm of a porch away, each flight on an edge that still has length keeps its place in plan and goes to the merged edge that runs there. Only a flight on a side with no length left goes (decision 8).
- **Public signatures:**

  ```ts
  // core/porch/porch-resized-steps.ts (new), exported from core/index.ts
  export interface PorchResize {
    readonly handle: Pick<PorchHandle, 'kind' | 'edgeId'>
    readonly point: Point
    /** The outline that the resize gives, with folded arms taken out. */
    readonly outline: readonly PorchEdge[]
  }
  /** The flights of `porch` on the resized outline. Gives the stored array when no flight changes. */
  export function stepsAfterResize(porch: Porch, resize: PorchResize): PorchSteps[]

  // editor/elements/porch/porch-handles.ts, unchanged: the path a user's drag takes
  porchHandleEditing.moveHandle(
    { project, ref: { kind: PORCH_KIND_ID, id }, handleId: 'edge:<id>' },
    point,
  )
  ```

- **Test files:** `core/porch/porch-resized-steps.test.ts` (new), `editor/elements/porch/porch-handles-flights.test.tsx`. The porch of the probe is `foldedBayPorch()` in `core/porch/porch-folded-bay-test-support.ts` (new).
- **RED cases** (the porch of the probe above):
  1. Editor: drag `bay-front` flat, apply the command. The stored porch has one front edge and flights centered at x = 1500, 4500 and 8000; the flight on `bay-west` is gone. Undo brings back the bay and four flights.
  2. The same through a side, with a fifth flight on `bay-east`: drag `east-front` level with `bay-front`. `bay-east` has no length left, and `bay-front` and `east-front` become one edge. The flights on `west-front`, `bay-west`, `bay-front` and `east-front` keep their places in plan; only the flight on `bay-east` goes. A drag of `bay-west` onto `bay-east` is not a case: the porch rules refuse a bay that narrow and say why, and this cycle leaves that refusal as it is.
  3. Two flights that meet at the old corner of the bay (`west-front` at 2400, `bay-front` at 600) stay where they are on the merged edge. The one fit on the merged edge must leave flights that touch alone, as the rules of today do.
  4. A mirrored bay on another side of the porch, a porch stored clockwise, and a slanted (rotated by 30 degrees) porch give the same places.
  5. A drag of the corner at the start of `bay-front` to (5000, -2400) or (5900, -2400) folds the bay and keeps the flights at x = 1500, 4500 and 8000, all 1200 wide. Two flights on `bay-front` both stay.
  6. No fold: the same result as `stepsFittedTo`, and the stored array itself when nothing changes.
- **Same RED step:** none. `stepsFittedTo` and its tests stay.
- **Implementer may touch:** new `core/porch/porch-resized-steps.ts`; `core/porch/porch-handles.ts` (export `movedOutline`); `core/porch/porch-steps-fit.ts` (share helpers); `core/index.ts`; `editor/elements/porch/porch-handles.ts` (`porchAfter` needs the handle and the point in `HandleChange`).
- **GREEN approach:** when the outline has as many edges as the stored one, `stepsFittedTo`. Else drop each flight whose edge is 1 mm long or less in the moved outline before the fold, and give each other flight the edge of the final outline nearest the middle of its moved edge (`distanceToSegment`), if that edge is open and within `JOIN_DISTANCE_MM`. The middle can lie a little more than `LENGTH_TOLERANCE_MM` off the merged edge, because the fold takes corners out one at a time. Its position is its stored center projected on that edge. Then fit once, on the final outline. Do not fit to the moved outline: a corner drag also shortens the front of the bay, and that fit would narrow, move or drop flights that the merged edge has room for. `flightsLeftBy` covers the removal of an arm by command and is right today.
- **Commits:** `test: expect flights to stay in place when a porch bay is folded flat` / `fix: keep the flights of a porch when a drag folds a bay flat`
- [ ] RED, GREEN, BLUE

### Cycle 9: A write stores the project as it was when the write started

- **Behavior:** a transaction that starts while a save, a recovery snapshot or an archive export runs does not reach that write (decision 9).
- **Public signatures:** `createAutosave(config)`, `exportArchive(handle, options?)`, `session.beginTransaction(label)` with `dispatch` and `discard`, `session.getCommittedProject()`; all unchanged.
- **Test files:** `session/autosave/create-autosave-transaction.test.ts` (kit `session/autosave/save-gate-test-kit.ts`: `gateSaves`, `settle`), `session/flows/export-archive-transaction.test.ts`.
- **RED cases:**
  1. Change the project and hold the snapshot write. Begin a transaction, dispatch a wall, release. The stored document has no wall while the live project shows it. After a discard, the stored document equals the live project, with no further write.
  2. Hold the read of the old file inside a real `WorkspaceDocumentStore` save instead of the snapshot: the same.
  3. A committed transaction reaches the store with the next write.
  4. `exportArchive` waits for its first asset (gated `get`); a transaction starts and steps; the archive holds the project from before.
- **Same RED step:** `create-autosave-callbacks.test.ts` spies on `getCommittedProject`; keep one call for each write. A test that asserts with `toBe` that the store got the session's object changes to `toEqual`; grep `getCommittedProject` in `session/`.
- **Implementer may touch:** new `session/editor-session/committed-snapshot.ts` (`committedSnapshot(session): Project`), `session/autosave/autosave-write.ts`, `session/flows/export-archive.ts`. Not `core/commands/dispatcher.ts`.
- **GREEN approach:** a shallow copy, taken when the write starts. The other readers of the committed project (record writer, drawing exports) use it before they yield; check `session/handle/handle-record.ts` and `app/use-export-actions.ts` again and leave them.
- **Commits:** `test: expect a write to store the project as it was when the write started` / `fix: keep a drag that starts during a save out of the stored file`
- [ ] RED, GREEN, BLUE

### Cycle 10: A project whose first save was interrupted is offered for recovery

- **Behavior:** a workspace project whose `vernacular.json` is empty and that holds a copy that restores is treated as never saved: the start weighs it, and the start opens it with the recovery prompt (decision 10). That open removes the empty plan file, so from then on the project is an ordinary never-saved one (ADR-0240), also when the user discards the recovery. A click on its card keeps today's failed-open dialog, which lists the snapshot under "Recovery copies". So does a project with an empty plan file and no such copy, without the list.
- **Public signatures:**

  ```ts
  // storage/documents/document-store.ts
  type StoreReadFailure =
    | { readonly kind: 'not-found' }
    | {
        readonly kind: 'decode'
        readonly decode: DecodeFailure
        /** The plan file has no bytes. */ readonly emptyFile?: true
      }
  // DocumentStore, new
  /** Removes the plan file when it has no bytes. Does nothing for any other file or none. */
  removeEmptyPlanFile(id: string): Promise<void>
  // storage/documents/project-snapshots.ts, new member of ProjectSnapshots
  /** Whether a recovered copy or a rolling snapshot decodes. Rejects when a read rejects. */
  hasRestorableCopy(): Promise<boolean>
  // unchanged: DocumentStore.recoverableProjects(), startProject(ports, create),
  // openDocumentHandle(ports, { id, location, create? }), listProjectCards(ports)
  ```

- **Test files:** `storage/project-files/workspace-files.test.ts`, `storage/project-files/workspace-files-lookup-warning.test.ts`, `storage/documents/document-store-empty-plan-file.test.ts` (new), `session/flows/start-interrupted-first-save.test.ts` (new), `session/handle/open-document-handle-interrupted-first-save.test.ts` (new).
- **RED cases** (snapshot written, then an empty `<id>/vernacular.json` with a later time, a record that a rebuild made):
  1. `recoverableProjects()` names the project with its newest snapshot time. It leaves out one whose snapshot is empty or does not decode, and one with a plan file that has bytes.
  2. `startProject` gives a request for the project with `create`, both when it is the only project and when an older saved project exists. A saved project that was used after the snapshot still wins.
  3. The open succeeds, the recovery prompt has something to offer, and Restore gives the snapshot's floors.
  4. A click on its card (a request without `create`) gives `did-not-open` as today, and `listRecoveryCopies` (`session/flows/recovery-copies.ts`; see its test kit) still lists the snapshot, so the dialog offers it as a new project.
  5. The first save after that writes the plan file, keeps no backup of the empty file, and raises no "unreadable file replaced" notice. The card then shows the project as opened. The stored project carries `CURRENT_SCHEMA_REVISION` in `meta.schemaRevision`, as after every save.
  6. No snapshot, only an empty snapshot, or only one that does not decode: the open fails with `did-not-open` as today, with and without `create`. Nothing is written or removed, and the empty plan file is still there.
  7. A plan file with bytes that are not JSON: unchanged in every respect.
  8. Start, Discard, end the tab without an edit, start again: a new project under a new id opens, no failed-open dialog shows, and the list has no card of the old one. With an older saved project, that one opens. The same end of the tab without an answer to the prompt: the second start offers the recovery again.
  9. The open with `create` removes the empty plan file while it holds the project's lock. A click on the card (no `create`) removes nothing. When the removal rejects, the open still succeeds with its recovery, and case 5 still holds.
  10. In `workspace-files-lookup-warning.test.ts`: the size of one plan file cannot be read. That project is left out with one warning that names it, and the others are still listed.
- **Same RED step:** tests that compare the whole `failure` of a read of an empty file (grep `new Uint8Array()` and `kind: 'decode'` in `storage/` and `session/`). Literal `ProjectSnapshots` objects in tests get `hasRestorableCopy` (grep `setAsideRefused` and `isRecoverable`, also in `app/`).
- **Implementer may touch:** `storage/project-files/workspace-files.ts`, `storage/documents/document-store.ts`, `storage/documents/save-target.ts`, `storage/documents/project-snapshots.ts`, `session/flows/start.ts`, `session/handle/read-for-open.ts`, and a new `storage/documents/store-read.ts` for the read outcome types (`StoreRead`, `StoreReadFailure`) and `toStoreRead`, which keeps `document-store.ts` within the file length rule. `document-store.ts` still exports both types.
- **GREEN approach:** `recoverableProjects()` takes a candidate with no document file or with `byteLengthOf` 0. That call is guarded for each project like the listing and the time are: a failure warns and leaves out that project only, since `newestNeverSavedProject` drops the whole list when the call rejects. The start leaves the ids of recoverable projects out of the records from which it takes the latest. `readForOpen` treats an empty file as a project that is not stored yet when the request has `create` and `store.snapshots(id).hasRestorableCopy()` is true, so the present recovery prompt runs. `isRecoverable()` is not enough: it accepts a snapshot by its name. `readForOpen` runs under the lock; it then calls `removeEmptyPlanFile`, which checks the size again, and a removal that fails is logged and does not stop the open. For that case `encodeForSave` gives no previous bytes for an empty file. Folder projects stay as they are.
- **Commits:** `test: expect a project whose first save was interrupted to be offered for recovery` / `fix: offer recovery for a project whose first save was interrupted`
- [ ] RED, GREEN, BLUE

### Cycle 11: A project can be deleted when the open project cannot be saved

- **Behavior:** a full storage does not refuse a delete. Another project is deleted while the open one stays open with its unsaved changes, and the save is then tried again. The open project itself can be deleted too; its unsaved changes go with it (decision 11).
- **Public signatures:** `deleteProject(ports, current, { id, libraryHashes }): Promise<DeleteResult>`, unchanged. `flush-failed` stays in `DeleteFailure` for a delete that overlaps a close of the same project. `removeFolderFromList` is unchanged: it frees no space, so it still refuses.
- **Test files:** `session/flows/delete-project-failures.test.ts`, `session/flows/delete-project-unsaved-assets.test.ts` (new), `app/projects-screen-delete.test.tsx`.
- **RED cases:**
  1. Saves fail, a save is pending in the open project B, and A is deleted: `ok`, A and its record are gone, B is open, holds its lock and its change. When the storage works again after the removal, B is stored with no further user action, and its save status says saved.
  2. The assets while B cannot be saved: an asset that B's stored file names and its live document no longer names stays; one that the live document names and the stored file does not stays; an asset that only A used goes; when B's record does not match its stored file, no asset goes.
     B is new and its first save failed, so the workspace does not list it: an asset that only A used goes, and one that B's live document names stays. B is a folder project whose save fails: the same.
  3. Saves fail and the open project itself is deleted: `ok`, `currentClosed: true`, no file, snapshot or record of it is left, its lock is free, and no write comes back when the timers run and a held save is released.
  4. A save of the open project runs (gated) when the delete of that project starts: the delete waits for its end. Nothing appears under the id afterward.
  5. The removal itself fails after case 3 ended the project: `storage-unavailable`, `currentClosed: true`, and the stored files that are left are not changed.
  6. Page: with failing saves the user deletes the open project, and the card goes and no alert shows. Remove from list with failing saves still shows its sentence.
- **Same RED step:** the two tests of "a delete when the open project cannot be saved" in `delete-project-failures.test.ts` and the test around line 203 of `app/projects-screen-delete.test.tsx` pin the old behavior; rewrite them. `NOT_SAVED_SENTENCE` goes if no test needs it. Literal `HandleInternals` objects in tests, if any (grep `handOver:`).
- **Implementer may touch:** `session/flows/project-lock-for.ts`, `session/flows/delete-project.ts`, `session/flows/asset-users.ts`, `session/handle/handle-save-path.ts`, `session/handle/handle-internals.ts`, `session/handle/document-handle.ts`, `app/card-action-text.ts`.
- **GREEN approach:** `HandleInternals` gets `endWithoutSaving(): Promise<HandOver>`: it stops autosave at once, waits for a running write and ignores its outcome, waits for the record writes, and gives the lock. Take the lock for a delete in its own function: for the open project first `handOver()`, then `endWithoutSaving()` when that fails; for another project go on when the flush fails and note `currentSaved: false`. `usersOf` then counts an open project that was not saved and that `workspace.list()` lists by the union of its live list and its record's list, unknown when the record's list is. An open project that is not listed (never stored, or in a folder) counts by its live document alone, as today, and so does one whose flush worked. After the removal, `current.flush()` runs again for a project that was not saved, guarded, and its outcome changes nothing in the result.
- **Commits:** `test: expect a project to be deleted when the open project cannot be saved` / `fix: delete a project to free space when the open project cannot be saved`
- [ ] RED, GREEN, BLUE

---

## After the cycles (coordinator)

Note of 2026-12-25: one cycle was added after this plan was written. The first save into the browser store asks the browser once to keep the storage (`storage/lasting-storage.ts`, `session/handle/handle-record.ts`), as section 5.8 of the design specification asks. A second one followed: when the storage did not answer, the failed-open dialog says "Reload the page to try again." and offers "Close" and "Reload page", with no "Try again" and no "Export" (`editor/projects/failed-open-dialog.tsx`).

- **Story and baselines:** a story for the card with the line "The storage of this project did not answer. Reload the page to try again." in `editor/projects/project-card.stories.tsx`, and that card in the full list of `editor/projects/projects-page.stories.tsx` if the list shows every line. Story baselines on CI. No other picture changes.
- **New browser journeys:**
  1. `getDirectory` fails for one start between two good ones: the card stays in the middle start and says why; both projects open at the third.
  2. Saves fail while the storage is full (a stubbed `createWritable`): delete another project from the Projects page, and the save status of the open project recovers.
  3. An empty `vernacular.json` beside a snapshot, planted through `src/e2e-storage-hook.ts`: the start offers the recovery.
- **Run again:** the e2e files `project-address-safety`, `durable-storage`, `crash-recovery`, `storage-capabilities`, and `journeys/temporary-storage`, `journeys/upgrade-keeps-todays-project`, `journeys/new-project-after-failed-load`, `journeys/failed-open-repair`, `journeys/open-recovery-copy`; `pnpm test:storage-browser`; then the whole check chain. Run `project-address-safety` with `--project=webkit` as well as Chromium: its test of an unknown address has no WebKit skip, some WebKit builds reject `getDirectory`, and CI would not show a failure there.
- **Record:** set the status line of ADR-0318 to the landing, and list the final file names in its `sourceFiles`.

## Work left out

- Moving the projects of IndexedDB into the origin private file system. Reading both needs no spare space and cannot fail halfway.
- An asset that only undo steps or recovery copies of other projects name can still go with a delete (issue #1045).
- An empty plan file in a picked folder. The folder is the user's; the failed-open dialog and its recovery copies stay the way in.
- One lock for the two names of a project whose id both stores hold, when a tab started on IndexedDB alone without a note of the second name (ADR-0318, Consequences). That tab opens it as `<id>` and a tab that started on the file system opens it as `<id>-other-store`, so both can have it open at once. This needs a double id, two tabs with different starts, and no noted name.
- A banner for a store that did not answer. The card line and the dialog say it where the user looks for the project.

## Open questions and their defaults

| Question                                                             | Default taken                                                                                          |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Move projects between the browser stores, or read both?              | Read both. Each project stays where it is.                                                             |
| How is a project shown whose id both stores hold?                    | Two cards. The one of the other store has the address `<id>-other-store`.                              |
| When does a start on IndexedDB say that projects may be missing?     | When this browser has used the file system before, or the index names a project that IndexedDB lacks.  |
| What does an address with no record say while a store is silent?     | "This project is not stored in this browser."                                                          |
| What does the start do when the latest project cannot be reached?    | It shows the failed-open dialog with "Reload page" and never starts an empty project under that id.    |
| May the user delete the open project when its changes are not saved? | Yes. The dialog already says that the delete cannot be undone, and the changes belong to that project. |
| May a full storage refuse "Remove from list" for a folder project?   | Yes, as today. It frees no space, and the folder would miss the changes.                               |
| Place a tracing image that could not be stored?                      | Yes, with a notice, so the tracing can go on.                                                          |
| Where does a flight on the front of a folded bay go?                 | To the merged edge, at the same place along the front.                                                 |
| What happens to an empty plan file once its recovery opens?          | It is removed, so a discard leaves nothing behind.                                                     |
| Does an empty plan file with no copy become a new project?           | No. The dialog says that the project did not open, so the user knows that something was there.         |
