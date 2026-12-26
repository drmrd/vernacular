# Correct Files, Copies, and Walking Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review`, then `/refactor` or an empty marker commit. The coordinator runs `green:proof`; no other role does.

**Goal:** Correct eleven defects in how the editor keeps files, takes copies, follows the active floor, and walks in the 3D view. Two of them can lose user data and come first.

**Architecture:** No schema change and no new command. A delete asks more sources before it removes an asset from the shared pool. A paste goes through one pure core function that makes the copy fit the project. The codec stamps the build. The rest are local corrections in the asset registry, the shell, the rescue copy, the walk collision, and one slider.

**Tech Stack:** TypeScript, React, Vitest, Testing Library.

**Design:** `docs/knowledge/decisions/ADR-0325-what-a-delete-keeps-what-a-paste-takes-over-and-what-a-save-stamps.md` for Tasks 1, 2, 3, and 7. "Decision N" below means its numbered decisions. The amended rules are in `docs/specs/2026-11-15-session-layer-and-document-identity.md` section 5.6 point 7 and `docs/specs/2026-06-10-vernacular-floor-plan-format.md` section 7. These documents are committed already.

## Global Constraints

- `core/` imports no React and no Three.js. `session/` imports no React and no Three.js and uses no DOM global. All mutations go through `dispatch(command)` or a transaction.
- `app/` reaches a store only through session flows (`tests/architecture/app-reaches-stores-through-flows.test.ts`).
- ESLint limits: 40-line functions, 300-line files (blank lines and comments do not count), 3 parameters, complexity 10, no magic numbers. `storage/documents/document-store.ts` is at 300 counted lines, so Task 1 frees lines there before it adds a method. `session/handle/handle-test-kit.ts` is at 299 and may not grow.
- No schema revision and no change to a published schema folder.
- No em-dashes in new text; US spelling; no names of other planner products; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no trailer of any kind. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand; never run `git stash`; node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`).
- `refactor:` commits never edit test bodies. Only decision record number 0325 belongs to this work.
- The lists of fixtures come from the probe below for Tasks 3, 7, and 8, and from a search of the code for the others. Where a test outside the list fails for the reason that the task states, update it in the RED step and name it in the report. Where it fails for another reason, stop.

## Probe results this plan relies on (2026-12-25)

A throwaway change (not committed, and removed) put `source` on each copy, stamped the build in the in-memory workspace and in folder saves, and made `storedFiles` skip everything but the project's own files. The tests of `session`, `app`, `storage`, `tests`, `core/format`, `core/clipboard`, and the selection keys ran against it: 6275 passed and 18 failed.

- **`source` on a copy:** only the exact comparisons that Task 3 lists fail. One more, in `tests/cross-layer/bay-in-the-plan-and-the-scene.test.ts`, failed because the probe set the field inside `buildClipboardSnapshot`. Task 3 sets it in the editor, so that test stays green.
- **The build in a folder save:** no session or app test fails.
- **The build in every in-memory store:** two cases of `tests/storage/conformance/stores.test.ts` compare bytes with an encode that has no option. A store therefore stamps only when it is given the option.
- **`storedFiles` without `assets/`:** nine export tests fail, all through `ZipBundleProjectStore.exportBundle`, which reads the assets with it. Task 8 gives that export its own read. No other caller needs the rest.

## Review Focus

1. Every path that is unsure keeps the asset: a rejected read or listing, a copy that is not JSON, a never-saved project that this build cannot restore, a held lock (Tasks 1 and 2).
2. A copy at an older schema version still names its images (Task 1).
3. A paste inside one project of a newer revision still keeps its unknown fields. A project at this build's own revision never takes one, whatever the source says, and a copy that names this build's revision or a lower one never gives one (Task 3).
4. The registry that `AssetProviders` gives keeps its identity across renders, or every model loads again (Task 4).
5. An undo that does not touch the active floor leaves it active, and gives no message (Task 6).
6. No write path is left that does not stamp the build, the handle that a restore gives included (Task 7).
7. The zip export still carries its assets after the rescue copy stops reading them (Task 8).

---

## Part A: what can lose data

### Task 1: A delete keeps the assets that the copies of another project name

- **Defect:** issue #1045. `session/flows/asset-users.ts` reads the index record only, and a record lists the assets of the saved document. Sibling fault with the same cause: `workspace.list()` leaves out a never-saved project, so its images are not protected at all. `workspace.recoverableProjects()` is no answer to that: it leaves out a project whose time lookup fails and one whose copies do not decode here, such as snapshots at a newer schema version that the newer build can still restore.
- **Behavior:** decisions 1 to 5. An asset stays in the pool while a file in `.house-autosave` or `.house-backups` of another workspace project holds its hash, and also while any stored file of a project directory without a document file does.
- **Public signatures:**
  - `deleteProject(ports, current, { id, libraryHashes })` is unchanged; the tests drive this.
  - New on `RemovableProjectFiles`, `WorkspaceFiles`, and `WorkspaceDocumentStore`: `idsWithoutDocument(): Promise<string[]>`, every project directory that lists no `vernacular.json`, sorted. It decodes nothing, catches no error, and leaves out `assets`. `recoverableProjects` stays as it is for the start.
  - New in `core`: `contentHashesIn(value: unknown): ReadonlySet<string>` gives every text value under a key `contentHash` at any depth, and visits a shared or cyclic object once.
  - New in `core`: `storedContentHashes(bytes: Uint8Array): ReadonlySet<string> | undefined` gives the same for stored bytes, and `undefined` when they are not a JSON object.
- **Test files:** `session/flows/delete-project-copies.test.ts`, `core/assets/content-hashes-in.test.ts`, `storage/project-files/workspace-files-without-document.test.ts`.
- **RED cases** (use `putInPool`, `storeUsing`, `poolHashes` of `delete-project-test-kit.ts`):
  1. The second project used an image, a snapshot was written, then the image was removed and the project saved. Deleting the first project keeps the image. Read the snapshot afterwards and find the bytes of the image it names in the pool.
  2. The same with the image named only by a backup.
  3. The same with a never-saved project that has only a snapshot.
  4. A backup at an older schema version, with the image directly on the underlay (the shape before `core/migrations/schema/add-underlay-kind.ts`).
  5. A copy that is not JSON removes nothing. An empty file does not count as a copy.
  6. A copy whose read rejects, and a rejected `idsWithoutDocument()`, remove no asset, and the delete still succeeds.
  7. Only the deleted project's own copies name the image: other assets of it are removed as today.
  8. With no candidate for removal, no copy is read (spy on `storedFiles`).
  9. A never-saved project whose only snapshot is at a newer schema version keeps its image.
  10. A never-saved project whose `.house-autosave` folder rejects its listing: no asset is removed, and the delete still succeeds. When the listing of the project folder itself rejects each time, `workspace.list()` rejects first, so the delete fails before it removes anything, as today; pin that too.
  11. A directory with a second document file and no main one keeps the image that this file names.
  12. `idsWithoutDocument()` gives a directory with a snapshot that does not decode, leaves out `assets` and a project with a document, and rejects when one listing rejects.
- **Fixtures to update:** none expected.
- **Implementer may touch:** new `core/assets/content-hashes-in.ts`, `core/format/best-effort-read.ts`, `core/index.ts`; new `session/flows/copied-assets.ts`; `session/flows/asset-users.ts`, `session/flows/delete-project.ts`; `storage/project-files/project-files.ts`, `storage/project-files/workspace-files.ts`, `storage/documents/document-store.ts` (the pass-through on `WorkspaceDocumentStore` and the import statements); `storage/index.ts` (export `isSidecarPath`).
- **GREEN approach:** keep `removableAssets` as the first filter. If it leaves candidates, read `ports.workspace.storedFiles(otherId)` for each other project of the users and for each id of `idsWithoutDocument()` except the one being deleted. Of a project with a document, only the paths for which `isSidecarPath` is true count; of an id without one, every file counts. Drop each named hash from the candidates. `undefined` from any file that is not empty, or a rejection, leaves no candidates. Read all copies before the first removal. The base class `DocumentStore` gets no method. To make room for the one on `WorkspaceDocumentStore`, merge the paired value and type imports of `./project-snapshots`, `./save-target`, and `./second-file` in `document-store.ts`: with that and the new method the file counts 299 lines (checked with eslint and prettier). The class stays in the file, so no test changes an import.
- **Commits:** `test: keep the assets that recovery copies and backups of another project name` / `fix: keep the assets that recovery copies and backups of another project name`
- [ ] RED, GREEN, BLUE

### Task 2: A delete keeps the assets that undo and redo can bring back

- **Defect:** issue #1045, second part. `liveHashesOf` reads `session.getProject()`, and not the steps of the history.
- **Behavior:** decisions 1 and 4. The assets of the open project include those in its undo and redo steps. While another project is open in another tab, a delete removes no asset.
- **Public signatures:**
  - New on `EditorSession`: `heldAssetHashes(): ReadonlySet<string>`, the hashes in the project as it stands, in the project without the open transaction, and in every step that can be undone or redone.
  - New on `Dispatcher`: `recordedValues(): readonly unknown[]`, the slice values before and after each done and undone step.
  - `ports.locks.heldIds(): Promise<ReadonlySet<string>>` exists.
- **Test files:** `session/flows/delete-project-history.test.ts`, `session/editor-session/editor-session-held-assets.test.ts`.
- **RED cases:**
  1. Open the second project, remove its piece of furniture that uses the shared model, save, delete the first project, undo. The pool holds the bytes of the model.
  2. Place a piece, undo, delete the first project, redo. The bytes are there.
  3. A step that `forgetUndone` or the history limit dropped no longer keeps the asset.
  4. A third project is open in a second tab (`tryAcquire` on ports that share the lock registry): nothing is removed.
  5. The locks of the deleted project and of the open project alone do not stop the removal.
  6. A rejected `heldIds()` removes nothing, and the delete succeeds.
- **Fixtures to update:** none expected. The one fake `EditorSession` spreads a real one (`bridge/selection/room-selection-follower-test-support.ts`). A delete test that holds a third lock and expects a removal would need a change; none was found.
- **Implementer may touch:** `core/commands/history.ts`, `core/commands/dispatcher.ts`, `session/editor-session/editor-session.ts`, `session/flows/asset-users.ts`, `session/flows/delete-project.ts`.
- **GREEN approach:** give `contentHashesIn` one array of all values, so that slices shared between steps are visited once. `history()` keeps its meaning (done steps only).
- **Commits:** `test: keep the assets that undo and redo can bring back when another project is deleted` / `fix: keep the assets that undo and redo can bring back when another project is deleted`
- [ ] RED, GREEN, BLUE

### Task 3: A paste never makes a project that this build refuses to open

- **Defect:** the copies keep every field, and the clipboard does not say where they come from.
- **Behavior:** decisions 6 to 9.
- **Public signatures (core):**

  ```ts
  export interface ClipboardSource {
    readonly schemaVersion: number
    readonly schemaRevision: number
  }
  // ClipboardSnapshot gains: source?: ClipboardSource
  // schemaRevision: max(readRevision(project), CURRENT_SCHEMA_REVISION), the revision a save would write
  export function clipboardSourceOf(project: Project): ClipboardSource
  export type PreparedPaste =
    | { readonly ok: true; readonly snapshot: ClipboardSnapshot; readonly droppedFields: number }
    | { readonly ok: false; readonly reason: 'other-version' | 'not-valid' }
  export function preparePaste(snapshot: ClipboardSnapshot, target: Project): PreparedPaste
  ```

  `project.meta.schemaRevision` is not the revision that a save writes: `createEmptyProject` sets none, and `encodeDocument` stamps a copy, so the open project never gets it. `preparePaste` therefore takes the same maximum for the target. Unknown fields stay only when all three hold: the source is known, the source's value is above `CURRENT_SCHEMA_REVISION`, and the target's value is at least the source's. The target is then above `CURRENT_SCHEMA_REVISION` as well, so the rule does not test that separately. A source at or below `CURRENT_SCHEMA_REVISION` cannot hold a field of the format that this build does not know, so such a field is left out of a newer target too: the build at the target's revision would refuse it. In every other case than the one that keeps them, the fields are left out and the check is strict, so the pasted entities hold only what this build knows.

  The sentences, shown through `showRefusal` of the key context:
  - fields left out: "Some details of the copied elements come from a newer version of Vernacular and were left out."
  - `other-version`: "These elements come from a version of Vernacular that uses another file format, so nothing was pasted."
  - `not-valid`: "The copied elements do not fit the file format, so nothing was pasted."

- **Test files:** `core/clipboard/prepare-paste.test.ts`, `editor/plan/selection-key-actions-paste-newer.test.ts`.
- **RED cases:**
  1. Decode a project at `CURRENT_SCHEMA_REVISION + 1` whose wall has an unknown field. Copy the wall, paste it into an ordinary project, `encodeDocument`, `decodeDocument`: it opens, it has the wall, and the sentence is shown.
  2. The same for an opening, a dimension, and a bay, and for an unknown field inside a nested object.
  3. Copy and paste inside the newer project keeps the field and shows no sentence.
  4. A snapshot without `source` pasted into the newer project loses its unknown field.
  5. Data under `extensions` stays in each case.
  6. A source at another schema version, and a wall without `end`, are refused. The project has no new step and the selection is as it was.
  7. A `source` that is not two integers counts as absent.
  8. A copy from a project with no `schemaRevision`, or with a lower one, names `CURRENT_SCHEMA_REVISION`.
  9. A snapshot whose source is at or below this build's revision but holds an unknown field, pasted into an ordinary project (once without a stored revision, once at this build's): the field is left out, the sentence is shown, and the saved project opens.
  10. A source at a higher revision than the newer target loses its unknown field.
  11. A snapshot whose source is at this build's revision, or one below it, but holds an unknown field, pasted into a newer project: the field is left out (`prepare-paste.test.ts` only).
- **Fixtures to update in the RED step:** the copy now carries `source`, so these exact comparisons expect it: `editor/plan/selection-key-actions-clipboard.test.ts:47`, `editor/plan/selection-key-actions-cut.test.ts:56`, `editor/plan/use-selection-keyboard-clipboard.test.ts:44` (three key cases) and `:87` (the cut). `buildClipboardSnapshot` itself stays as it is, so the tests in `core/clipboard/` do not change.
- **Implementer may touch:** `core/clipboard/clipboard.ts` (the type and the read of `source`), new `core/clipboard/prepare-paste.ts`, `core/repairs/undefined-fields.ts` (export the key rule), `core/format/codec/revision.ts` and `core/format/codec/encode-document.ts` (one shared function for the maximum), `core/index.ts`, `editor/plan/selection-key-actions.ts`.
- **GREEN approach:** put the entities on the one floor of an otherwise empty project, run `removeFromKnownObjects` with the rule of the `undefined-fields` repair, and check the result with `checkCurrentSchema`. The check is tolerant when the rule above keeps unknown fields, and strict otherwise. The probe project holds nothing of the target, so a fault of the target does not refuse a paste.
- **Commits:** `test: leave out the fields of a newer build when pasting into an ordinary project` / `fix: leave out the fields of a newer build when pasting into an ordinary project`
- [ ] RED, GREEN, BLUE

## Part B: wrong results

### Task 4: The models of the open folder and the textures of the packs are found

- **Defect:** two faults of one class. The registry has no source for the open project, so a model that only the folder holds shows as a box. `packSuppliesFrom` reads `catalog()`, which lists models only, so export and import report the grass texture of the installed starter pack as missing (issue #1310). This task meets the first two acceptance criteria of #1310, and the first half of the third: the bytes of a bundled texture reach the pool. It does not make such a texture draw when its pack is not installed (see "Left out").
- **Public signatures:**
  - `AssetRegistry.withSource(scoped: ScopedAssetSource): AssetRegistry` gives a registry with one more source and the same options.
  - `AssetRegistry.catalogTextures(): Promise<TextureItem[]>` lists the textures of every source, unlisted ones included, and rejects when a source fails, as `catalog` does.
  - `PackCatalog` gains `catalogTextures(): Promise<readonly TextureItem[]>`.
  - `packSuppliesFrom(items: readonly { readonly reference: AssetReference }[]): PackSupplies`.
- **Test files:** `app/asset-providers.test.tsx`, `storage/assets/asset-registry-catalog.test.ts`, `app/pack-supplies.test.ts`, `app/use-open-file-action-asset-report.test.ts`, `app/use-export-actions.test.tsx`, `session/flows/import-file-assets.test.ts`.
- **RED cases** (6 and 7 are expected to pass already; no import test names a texture today, so they go into the same `test:` commit as pins):
  1. Open a folder project whose folder pool holds a model, with an empty user library. The registry from `useAssetRegistry()` resolves a reference with the scope `user` and that hash.
  2. A second render with the same handle and library gives the same registry object. Another handle gives another one.
  3. An import and an export of a project with a finish from an installed pack report nothing. The same with the pack unlisted.
  4. A finish that no pack has is still reported.
  5. A failing texture listing accepts every reference, as a failing catalog does.
  6. An import of a file that bundles the bytes of a texture no installed pack has puts the bytes into the pool and reports nothing.
  7. An import of a file whose texture is neither bundled nor installed names it in the report, and the surface draws the tint. The import test reads the report and finds the finish with its tint and its texture reference in the opened project. That such a finish draws its tint is pinned by "a texture that no source holds leaves the tint" in `bridge/react/use-framed-scene-tiled-image.test.tsx`.
- **Fixtures to update in the RED step:** the fakes with only `catalog`: `app/action-test-support.tsx:221`, `app/pack-supplies.test.ts:46` and `:56`, `app/use-export-actions.test.tsx:200`, `app/use-open-file-action-asset-report.test.ts:60`. The type in `app/use-card-actions.ts:25` is the library of the cards; a card export loads pack supplies too, so it takes the new member, with the fakes of its tests. `AssetService` in `session/assets/asset-service.ts` does not change.
- **Implementer may touch:** `storage/assets/asset-registry.ts`, `storage/zip/needed-assets.ts`, `app/pack-supplies.ts`, `app/asset-providers.tsx`, `app/use-card-actions.ts`.
- **GREEN approach:** `library.registry.withSource({ kind: 'project', source: new CacheAssetSource('project', assetsOf(handle)) })` in a `useMemo` on the handle and the library. The delete flow goes on reading `library.registry` without the project source.
- **Commits:** `test: find the models of the open folder and the textures of the installed packs` / `fix: find the models of the open folder and the textures of the installed packs`
- [ ] RED, GREEN, BLUE

### Task 5: A repeated paste lands beside the last copy

- **Defect:** the row of issue #1195 about a repeated paste. The offset is always 300 mm in each direction, so the second copy lies exactly on the first.
- **Behavior:** the copy goes to the first multiple of the step (300, 300) where no pasted wall or dimension has the same two ends, in either order, as one on the target floor.
- **Public signature:** new in `core`: `freePasteOffset(snapshot: ClipboardSnapshot, floor: Floor, step: Point): Point`.
- **Test files:** `core/clipboard/paste-offset.test.ts`, `editor/plan/selection-key-actions-repeated-paste.test.ts`.
- **RED cases:**
  1. Copy a wall and paste three times: the copies are at 300, 600, and 900.
  2. Undo the second paste and paste again: 600.
  3. Paste onto an empty floor: 300, as today.
  4. A wall drawn from the other end at the place of the copy counts as taken. Compare within `LENGTH_TOLERANCE_MM`.
  5. A dimension alone, pasted twice.
  6. A wall that only crosses the place, or shares one end, does not count.
- **Fixtures to update:** none expected. `use-selection-keyboard-clipboard.test.ts:120` and `:203` paste once.
- **Implementer may touch:** new `core/clipboard/paste-offset.ts`, `core/index.ts`, `editor/plan/selection-key-actions.ts`.
- **GREEN approach:** count up from 1. The search ends, because each stored element blocks at most one multiple for each pasted one. It keeps no state, so undo needs no care.
- **Commits:** `test: put a repeated paste beside the last copy` / `fix: put a repeated paste beside the last copy`
- [ ] RED, GREEN, BLUE

### Task 6: The editor moves to a floor that exists when the active floor goes away

- **Defect:** issue #1711. The active floor id is set once and never checked. After an undo removes that floor, the plan is empty, and the readers that fall back to `floors[0]` edit the ground floor out of sight.
- **Behavior:** after any change that removes the active floor, the active floor is the one with the highest elevation at or below the removed one, else the lowest above it, else none. On a tie, the first in the list. A message says "The floor you were on was removed. Now showing <name>." When a project without floors gets one, that floor becomes active, without a message.
- **Public signature (bridge):** `followActiveFloor(session: EditorSession, store: ActiveFloorStore, onMoved?: (floor: Floor) => void): () => void`, which returns the unsubscribe function.
- **Test files:** `bridge/active-floor/active-floor-follower.test.ts`, `editor/shell/editor-shell-active-floor-removed.test.tsx`.
- **RED cases:**
  1. In the shell: add a floor, select its tab, and undo. Check before the undo that the new tab is marked: "Add floor" alone leaves the ground floor active, and then every assertion but the message passes without the fix. The ground floor is active, its tab is marked, and the message shows. The floor heights in the inspector and a paste act on the floor that is shown.
  2. Undo the adding of a wall on the upper floor: the upper floor stays active, and no message shows.
  3. Three floors, with the middle one removed by `removeFloor`: the lower one is active.
  4. The lowest floor removed: the one above it is active.
  5. Redo of an add keeps the floor that is shown.
  6. A wall run that is open on the removed floor ends, and the next click draws on the shown floor.
  7. After the unsubscribe, no change follows.
- **Fixtures to update:** none expected.
- **Implementer may touch:** new `bridge/active-floor/active-floor-follower.ts`, `bridge/index.ts`, `editor/shell/shell-providers.tsx` (one render-nothing layer beside `FloorSwitchSelectionClearer`).
- **GREEN approach:** copy the form of `bridge/selection/room-selection-follower.ts`: remember the floors before the change, because the removed floor's elevation is needed. The existing effect in `editor/plan/use-wall-run.ts` ends a run on a floor change, and the existing layer clears the selection. Leave the `floors[0]` fallbacks: with a valid id they do not act.
- **Commits:** `test: move to a floor that exists when the active floor is removed` / `fix: move to a floor that exists when the active floor is removed`
- [ ] RED, GREEN, BLUE

### Task 7: Every save and export names the build that wrote the file

- **Defect:** `stampedForWrite` sets the schema revision only. `migrate.ts` skips a registry that the file does not name.
- **Behavior:** decisions 10 to 12.
- **Public signatures:**
  - `CodecOptions` gains `readonly appVersion?: string`. Without it, `encodeDocument` writes `meta.appVersion` as it is in the project.
  - A last optional `options?: CodecOptions` on `OpfsProjectStore(root, options?)`, `createOpfsProjectStore(options?)`, `IndexedDbProjectStore(database?, options?)`, `InMemoryProjectStore(root?, options?)`, `ZipBundleProjectStore(id, directory?, options?)`, `createOpfsProjectStorage(options?)`, `createDefaultProjectStorage(options?)`, `resolveProjectStorage(options?)`.
  - `ExportProjectBundleOptions` gains `codec?: CodecOptions`.
  - `isMigrationPending` and `migrateProject` keep their signatures.
- **Test files:** `core/format/codec/encode-document-stamps.test.ts`, `core/migrations/migrate.test.ts`, `session/flows/saved-file-names-the-build.test.ts`, `app/create-session-ports.test.ts`.
- **RED cases:**
  1. Encode a project of an older build with `appVersion`: the bytes name the new one. The project object does not change.
  2. With registry steps `finishes` 0 and 1 in the options, the bytes hold `finishes: 2`. A stored 5 stays 5. A registry without steps is not added. With the default steps, the map is written as it was.
  3. A file that names no registry, and one without `registryVersions`, run the step from 0. `isMigrationPending` is true for both.
  4. Open and save a stored project through a handle: in the workspace, in a folder, in a recovery copy, and in both exports (the open project, and a closed one from its card), `meta.appVersion` is the build of the ports. The same for the handle that a restore of a snapshot gives, its export included.
  5. The workspaces of `createSessionPorts` and of `createTemporarySessionPorts` stamp the version of `package.json`.
- **Fixtures to update in the RED step:** `core/migrations/migrate.test.ts:351` pins the opposite of decision 12 ("is false at the target version when the document records no version for the registry") and becomes true. The comment over `isMigrationPending` states the old rule. The mock in `app/create-session-ports.test.ts:11` passes its options to the store. The probe found no session test that breaks when `findDocumentStore` passes `ports.build`. The probe did not stamp an export, so it missed one: `tests/storage/archive-round-trip.test.ts` compares the project and the bytes of a workspace with those of an import of its export. A round trip gives the same bytes only when the save and the export name the same build, so both workspaces of that test are given the build of their ports, as `createSessionPorts` gives it (a `test:` commit before GREEN).
- **Implementer may touch:** `core/format/codec/codec-types.ts`, `core/format/codec/encode-document.ts`, `core/migrations/migrate.ts`, the store and storage modules named above, `storage/zip/export-project-bundle.ts`, `session/handle/find-document-store.ts`, `session/handle/handle-internals.ts` (a `build` member, so that `exportArchive` needs no new argument), `session/handle/document-handle.ts` (`DocumentHandleParts` gains a required `build`), `session/handle/open-document-handle.ts` (from `ports.build`), `session/flows/restore-snapshot.ts` (from the internals of the handle before it), `session/flows/export-archive.ts`, `session/flows/export-project.ts`, `app/resolve-project-store.ts`, `app/create-session-ports.ts`.
- **GREEN approach:** `createDocumentHandle` gets no ports, so the build comes in through its parts from both callers. The function has 39 lines of a limit of 40: only one line fits, the member in the `registerHandle` call. Stamp after the graft has its input and before the check, so that the fresh value wins over the previous file. The current version of a registry is its highest `from` plus 1. `DocumentStore` and its snapshots already pass their options to the codec, so `document-store.ts` does not change. After the change, search for `new .*Store(` and `encodeDocument(` outside tests and confirm that each write in the app has the option.
- **Commits:** `test: name the running build and its registry versions in every written file` / `fix: name the running build and its registry versions in every written file`
- [ ] RED, GREEN, BLUE

### Task 8: A rescue copy reads only the project's own files

- **Defect:** `listStoredFiles` reads every file at every depth, and for a folder project that is the folder that the user chose.
- **Behavior:** `DocumentStore.storedFiles(id)` gives the main document, each second document file, and the files under `.house-autosave` and `.house-backups`. It opens no other file and lists no other folder.
- **Public signatures:** `storedFiles(id): Promise<ReadonlyMap<string, Uint8Array>>` is unchanged. `exportProject(ports, current, { id })` drives the test.
- **Test files:** `storage/documents/stored-files.test.ts`, `session/flows/export-project-folder-files.test.ts`.
- **RED cases:**
  1. A folder with a document that does not open, a backup, a snapshot, `photos/a.jpg`, and `scan.pdf`. The rescue copy has the first three, and a spy on the directory shows no read of the other two and no listing of `photos`.
  2. A read of `scan.pdf` that rejects does not stop the copy.
  3. A second document file is in the copy.
  4. The assets that the document names are still in the copy, from the folder pool.
  5. `ZipBundleProjectStore.exportBundle()` still carries `assets/`.
- **Fixtures to update:** none expected. `storage/documents/document-store.test.ts:210` already states this rule for a workspace.
- **Implementer may touch:** `storage/documents/stored-files.ts`, `storage/documents/document-store.ts` (one name and the comment, no growth), `storage/zip/zip-bundle-project-store.ts`, `storage/zip/sidecar-paths.ts`, `storage/zip/unchecked-copy.ts` (use the same test of a document path).
- **GREEN approach:** list the root, pick the document names and the two folders, and read those. The bundle export reads its own in-memory directory with the walk over everything that exists today.
- **Commits:** `test: read only the files of the project for a rescue copy` / `fix: read only the files of the project for a rescue copy`
- [ ] RED, GREEN, BLUE

### Task 9: The walker steps over a flat piece and stops at a chimney stack

- **Defect:** `furnitureSegmentsForWalk` never reads the height of a piece, so a rug stops the walker. The collision inputs have no chimneys, so the walker goes through a stack.
- **Behavior:** one rule for both. A body blocks the walker when its top is more than 200 mm above the floor and its underside is below the headroom of 2000 mm. The eye height does not rise on a flat piece.
- **Public signatures (core):**
  - `WALK_STEP_HEIGHT_MM = 200`.
  - `furnitureSegmentsForWalk(furniture)` is unchanged in form.
  - New: `chimneySegmentsForWalk(chimneys: readonly ChimneySceneNode[]): WallSegment[]`.
  - In `bridge/react/walk-session.ts`, `WalkCollisionInputs.furnitureSegments` becomes `solidSegments`.
- **Test files:** `core/scene/walk-collision-solids.test.ts`, `bridge/react/walk-chimney-collision.test.tsx`.
- **RED cases:**
  1. A piece of 3000 x 2000 mm: 10 mm and 200 mm high pass, 201 mm blocks.
  2. A shelf 20 mm thick at 500 mm still blocks. A piece with its underside at 2000 mm still passes.
  3. A stack of 610 x 610 mm in the middle of a room stops the walker on each story that it crosses, from each side. Use the harness of `bridge/react/walk-frame-step.test.tsx`.
  4. With another floor active, only the segment of that floor counts.
  5. A stack flush with a wall: walk into the inner corner for 120 frames. The walker stays clear of both faces and can walk away.
  6. A stack 300 mm from a wall: the walker never ends on the far side of the wall.
- **Fixtures to update in the RED step:** `bridge/react/walk-session.test.ts:150` (the renamed field). The furniture in the existing collision tests is 750 mm and 300 mm high and still blocks.
- **Implementer may touch:** `core/scene/walk-collision.ts`, `core/index.ts`, `bridge/react/walk-session.ts`, `bridge/react/walk-camera-controls.tsx`.
- **GREEN approach:** one private test of bottom and top, and the existing `footprintSegments` for both kinds. Read the stacks with `nodesOf` from the graph that `sceneGraphForFloor` narrowed. If case 6 fails, put the solids before the walls in `frameCollisionWorld`, so that a wall corrects last.
- **Commits:** `test: step over a flat piece and stop at a chimney stack while walking` / `fix: step over a flat piece and stop at a chimney stack while walking`
- [ ] RED, GREEN, BLUE

### Task 10: One drag of the underlay opacity slider is one undo step

- **Defect:** the row of issue #1761 about this slider. Each value of a drag is a command of its own.
- **Behavior:** the plan follows the slider while it moves, and one undo gives back the opacity from before the drag. Each key press is a step of its own.
- **Public signatures:** `UnderlayRow` keeps its props. It now needs an `EditorSessionProvider` above it, and the opacity no longer goes through the `dispatch` prop. `useLiveEdit()` of `editor/plan/use-live-edit.ts` exists.
- **Test files:** `editor/plan/underlay-opacity-undo.test.tsx`, `editor/plan/underlay-panel.test.tsx`.
- **RED cases** (a drag is several `fireEvent.input` calls and then one native `change` event):
  1. A drag over five values shows each one in the project, and one undo gives back the first.
  2. Two drags are two steps.
  3. A drag that ends where it began records no step.
  4. The row unmounts during a drag: the value is kept as one step.
  5. A blur without a `change` event commits.
- **Fixtures to update in the RED step:** a session provider in `editor/plan/underlay-panel.test.tsx` (its opacity case then reads the project and not the `dispatch` spy), `underlay-opacity-slider-range.test.tsx`, `underlay-menu.test.tsx`, `underlay-menu-composing.test.tsx`, and `underlay-panel.stories.tsx`. The menu panel story and test have one.
- **Implementer may touch:** `editor/plan/underlay-panel.tsx` (the slider may become a component of its own in the file).
- **GREEN approach:** `apply(setUnderlayOpacity(...))` in `onChange`. Commit on the native `change` event through a ref, and on blur. A browser fires that event once, when a drag ends or a key changes the value; the React `onChange` listens to `input` and cannot tell the two apart. The hook commits on unmount.
- **Commits:** `test: record one drag of the underlay opacity slider as one undo step` / `fix: record one drag of the underlay opacity slider as one undo step`
- [ ] RED, GREEN, BLUE

---

## After the cycles (coordinator)

- [ ] Scene baselines: none should move. No task changes what is drawn.
- [ ] Story baselines: `editor-underlayrow--*` should not move, since only its provider changes. Explain any move before it is committed.
- [ ] Browser journeys, as `test(e2e):` commits, each with a fresh build and its own port:
  1. Open a folder project with an imported model in a browser profile with empty storage, and see the model and not a box.
  2. Copy a wall, add a floor, select it, undo, and paste: the wall lands on the floor that is shown.
  3. Drag the opacity slider with the mouse and undo once. The native `change` event is the part that a unit test can only imitate.
  4. Walk over a flat piece and against a stack.
- [ ] Export with the starter pack and a grass finish on the site: no missing asset is reported.
- [ ] Issues after the merge: #1045 and #1711 are done. #1310 stays open for drawing a bundled texture whose pack is not installed, or that part gets an issue of its own first. #1195 and #1761 stay open with what is left below.

## Open questions and their defaults

1. Unknown fields in a paste. Default: leave them out with a sentence, and refuse only what would not open.
2. A project open in another tab stops the removal of assets, not the delete. Default: accept the files that stay until the sweep (#716).
3. One damaged copy has the same effect. Default: accept.
4. The step height. Default: 200 mm, about one stair riser. The view does not rise on a piece that low.
5. The floor to show after the active one is removed. Default: the next one down, with a message.
6. A repeated paste goes diagonally in steps of 300 mm. Default: keep the existing offset as the step.
7. An unreadable backup or snapshot of the project itself still stops the rescue copy, with its message, as today. Default: keep it, because a copy that leaves a file out without saying so is worse.
8. Escape during a drag of the slider does nothing. Default: leave it, as for other sliders.

## Left out, with the reason

- **#1195, the rest:** overlap that comes from a move, an endpoint drag, or a paste that covers only part of a wall. It needs a rule for what an overlap is and what the editor offers.
- **#1761, the rest:** live values in the other inspector fields (bays, stairs, openings, walls, rooms, furniture, site). It is a larger piece for each inspector.
- **A pack texture whose pack is not installed (second half of the third criterion of #1310):** its bytes may be in the file, but only a pack says how large a tile is and in which color space, so the surface draws its tint. That needs stored texture facts. The report is raised only when the bytes are missing, so a bundled texture shows its tint without a message.
- **A model that failed to load is never tried again:** other work covers it.
- **A walker who starts inside a stack or a piece, and collision with stairs and porch posts:** each needs its own rule.
- **Assets that only the deleted project's own copies named:** the sweep of #716.
