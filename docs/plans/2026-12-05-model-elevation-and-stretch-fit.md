# Model Elevation and Stretch Fit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the user place a furniture or fixture model at a height above its floor, and fit a model to its set width, depth, and height on each axis, with both edits stored, undoable, and reachable from the keyboard (issue #1274).

**Architecture:** Two new commands in `core/` (`setFurnitureElevation`, `setFurnitureFit`) edit a `FurnitureInstance`; the fit is a new optional stored field, so the document format takes one additive schema revision and no migration. The derived furniture scene node carries the fit to `engine/`, where the model fit scales each axis for `stretch` and keeps today's uniform scale otherwise. The furniture inspector in `editor/` gains an Elevation length field and a Fit switch that dispatch the two commands.

**Tech Stack:** TypeScript. Three.js in `engine/` only. React in `editor/` only. The repository's unit, component, story, journey, and scene-render test tiers.

**Spec:** Issue #1274 is the requirement text. This plan writes ADR-0251 (Task 1) as the decision record and edits `docs/specs/2026-06-10-vernacular-floor-plan-format.md` under it. Prior decisions to read first: ADR-0092 (furniture instance model; `elevationZ` was stored from the start for this use), ADR-0094 (massing box rises from `elevationZ` to `elevationZ + height`), ADR-0095 (the model is scaled uniformly into its box), ADR-0108 (dimension commands validate in `core/`), ADR-0178 (schema version and revision), ADR-0184 (known keys and cleared optional fields), ADR-0236 (the box fit is the default placement).

## What already works (do not rebuild)

- `FurnitureInstance.elevationZ` is stored (required number, millimeters above the piece's floor), copied to `FurnitureSceneNode.elevationZ`, and honored by both renderers: `engine/scene/furniture-builder.ts:127-128` (box) and `engine/scene/furniture-model.ts:92` (model). Existing engine tests pin a non-zero elevation. Every furniture mesh is a shadow caster (`engine/scene/shadow-casters.ts`), so the shadow follows the mesh. No engine cycle is needed for elevation; a RED test there would pass at once.
- A changed instance gets a new derived node (the deriver memoizes by instance reference), and `bridge/react/floor-build.ts` reuses a built furniture group only while the node reference is unchanged. An elevation or fit edit therefore rebuilds the group with no bridge change.
- `assertNonNegativeLength(valueMm, label)` in `core/units/length-bounds.ts` accepts 0 through 100 000 mm and throws `InvalidLengthError` with the message `` `${label} must be 0 or greater, up to 100 m` ``. `LengthField` shows that message when a dispatch throws.

## Global Constraints

- Layers: `core/` imports no React and no Three.js; `engine/` is the only Three.js importer; `editor/` reaches the model only through `dispatch(command)`. Every mutation is a registered command, and undo comes from the dispatcher's captured inverse (no hand-written inverse).
- The stored change is additive: `schemaVersion` stays 18, `schemaRevision` rises by one, no migration. A document without the new field opens unchanged and renders with the uniform fit.
- A cleared optional field removes its key (ADR-0184). `contain` is stored as an absent `fit` key.
- Red-green-blue per behavior: `test:` (RED, `test-author`), `feat:` (GREEN, `implementer`), `refactor:` (BLUE, `refactorer`, an empty marker when the review has no actionable finding). `docs:` and `test(e2e):` commits sit outside the cycle. A `refactor:` commit never edits a test body. The implementer never touches a test file; the test author never touches implementation source.
- During each BLUE review the main thread runs `pnpm green:proof --commit HEAD` in the background with the sandbox off. The cycle agents never run it.
- Lint limits: functions up to 40 lines, files up to 300 lines, at most 3 parameters, no magic numbers outside tests. `core/commands/handlers/furniture-commands.test.ts` and `editor/shell/inspector.tsx` are on the exception list and must not grow; new tests go in the new files named below.
- Text rules for every commit, file, and the pull request: Conventional Commits, subject at most 100 characters, no milestone tags, no trailers of any kind, no em-dashes, US English (millimeter, meter, story, color), no names of other products or companies, descriptive names in place of internal codes. Describe app behavior and the document and pack formats only.
- ADR-0251 and the format spec edit are read by people: run the `humanizer` skill on them before they land. This plan is agent-facing and is exempt.
- Branch: `feat/model-elevation-and-stretch-fit` from `origin/main`. Pull request body: `Closes #1274` on its own line; after opening, check `closingIssuesReferences` lists exactly #1274.

## Format impact

`vernacular.json` (and so the `.building` archive, whose layout does not change):

- `FurnitureInstance` gains one optional key, `fit`, with the values `"contain"` and `"stretch"`. Absent means `contain`. The app writes the key only for `stretch`; a reader accepts an explicit `"contain"`.
- `elevationZ` keeps its meaning and type. It becomes editable; the command accepts 0 through 100 000 mm.
- `schemaRevision` goes from its current value to the next free one. On `origin/main` at planning time that is 18 revision 0 to 18 revision 1. Another branch may publish revision 1 first, so **read `CURRENT_SCHEMA_REVISION` in `core/model/factories.ts` when Task 3 starts and use that value plus one**. This plan calls the new number N.
- New published file: `schema/18/revision-N/vernacular.schema.json`. Regenerated: `core/format/generated/current-schema-validator.js`, `core/format/generated/tolerant-schema-validator.js`, `core/model/known-keys.json`.

```json
{
  "id": "f1",
  "assetRef": { "scope": "pack", "contentHash": "..." },
  "position": { "x": 2000, "y": 1500 },
  "rotation": 0,
  "elevationZ": 2700,
  "footprint": { "width": 9000, "depth": 7000 },
  "height": 3200,
  "fit": "stretch"
}
```

Pack format: no change. A pack entry's dimensions still seed the footprint and height at placement; a pack entry cannot declare an elevation or a fit (see Open decisions).

## Review Focus

Failure modes the issue text implies but does not spell out, most likely first. Each is pinned by a test in the task named.

1. **Undo leaves stale text.** The inspector's fields seed at mount, and the remount key in `editor/shell/inspector.tsx` omits `height` today and would omit `elevationZ`. After an undo the model drops to the floor but the Elevation field still reads the old value. Pinned in Task 9.
2. **A raised model blocks walk mode.** `furnitureSegmentsForWalk` blocks the walker with every footprint. A model raised above head height (a ceiling light, or a stand-in roof model placed above the walls) would wall off its whole footprint. Pinned in Task 10.
3. **Stretch on a rotated piece.** The per-axis scale must follow the footprint's own width and depth edges, not the world axes. Pinned in Task 6 by comparing against the massing box for a piece turned 30 degrees.
4. **Unexpected stored fit values.** A document may hold an explicit `"contain"`, or a value this build does not know. The reader accepts the first and refuses the second; the engine treats anything other than `stretch` as the uniform fit. Pinned in Tasks 3 and 6.
5. **Zero and out-of-range elevation entries.** Typing `0` must put the model back on the floor (zero is valid here, unlike height), and a negative or absurd value must change nothing and say why. Pinned in Tasks 2 and 7.

---

### Task 1: Decision record and format spec (`docs:`, outside the cycle)

**Files:**

- Create: `docs/knowledge/decisions/ADR-0251-a-placed-model-has-an-editable-elevation-and-a-stored-fit.md`
- Modify: `docs/knowledge/decisions/ADR-0092-*.md`, `ADR-0094-*.md`, `ADR-0095-*.md` (one dated amendment section each)
- Modify: `docs/specs/2026-06-10-vernacular-floor-plan-format.md` (section 4.1 and the section 6 table)

ADR-0251 is pre-assigned to this plan. ADR-0242 to ADR-0248 belong to other branches and ADR-0249 and ADR-0250 are reserved for another one. Before landing, confirm no `ADR-0251-*` file exists on `origin/main` or in a sibling worktree.

- [ ] **Step 1: Write ADR-0251.** Copy the frontmatter shape of `ADR-0236-*.md` (`slug`, `title`, `type: decision`, `tags`, `related`, `sourceFiles`, `status: current`, `updated`). Title: `ADR-0251: A placed model has an editable elevation and a stored fit, contain or stretch`. It records these decisions and nothing about where any model comes from:
  - Elevation is edited through its own command; the rule (0 through 100 000 mm, measured from the piece's own floor, no clamp to the ceiling height) lives in the handler.
  - `fit` is an optional field on `FurnitureInstance`; absent means `contain`; `contain` is never written; the change is an additive revision of schema version 18 with no migration (ADR-0178), and what an older build does with a document of a higher revision (take the wording from ADR-0178 and ADR-0184).
  - `stretch` scales the model's width, height, and depth independently to the footprint width, the height, and the footprint depth, along the footprint's own axes. It changes the model's proportions and shears any part that sits rotated inside the model; that is the stated trade.
  - A model that is flat on one axis still falls back to the box (unchanged from ADR-0095).
  - Walk mode ignores a piece whose base is at or above the headroom (Task 10), with the chosen value.
  - What is deferred: a plan-view mark for raised pieces, pack-declared defaults, other fit modes.
- [ ] **Step 2: Amend the three earlier records.** Append `## Amendment 2026-12-05: <one line>` to ADR-0092 (elevation is now editable; `fit` added), ADR-0094 (no change to the box; pointer to ADR-0251), and ADR-0095 (the uniform fit is the default, no longer the only fit). Each amendment links ADR-0251.
- [ ] **Step 3: Edit the format spec.** In section 4.1 add `furniture[]` to the Floor bullet and add a **FurnitureInstance** bullet: `id`, `assetRef`, `position`, `rotation` (degrees), `elevationZ`, `footprint` (`width`, `depth`), `height`, optional `name`, optional `fit` (`contain` or `stretch`; absent means `contain`; schema version 18, revision N; ADR-0251). In the section 6 table the `floor.furniture` row still says "reserved"; correct it in the same commit, because the new bullet would contradict it.
- [ ] **Step 4: Humanize and check.** Run the `humanizer` skill over the ADR and the edited spec passages. Run `pnpm knowledge:index` (frontmatter check) and `pnpm format:check`.
- [ ] **Step 5: Commit** as `docs: record the editable elevation and the stored fit of a placed model`. N is `CURRENT_SCHEMA_REVISION` plus one at the time of writing. If another branch publishes that revision before this one lands, correct the number in a further `docs:` commit.

### Task 2: Command that sets a piece's elevation

**Files:**

- Create: `core/commands/handlers/furniture-elevation-and-fit-commands.ts`
- Create: `core/commands/handlers/map-target-furniture.ts` (move the private `mapTargetFurniture` out of `furniture-commands.ts:15-26` unchanged and import it in both files; mirrors `map-target-floor.ts`)
- Modify: `core/commands/handlers/furniture-commands.ts`, `core/commands/handlers/register-all-project-commands.ts`, `core/index.ts` (near lines 306-334)
- Test: `core/commands/handlers/furniture-elevation-and-fit-commands.test.ts` (new), `core/commands/handlers/register-all-project-commands.test.ts`, `core/commands/testing/floor-command-samples.ts`

**Interfaces:**

- Consumes: `assertNonNegativeLength` from `core/units/length-bounds.ts`; `mapTargetFloor`.
- Produces:

  ```ts
  export const SET_FURNITURE_ELEVATION = 'floor/set-furniture-elevation'
  export interface SetFurnitureElevationParams {
    floorId: string
    furnitureId: string
    elevationZ: number
  }
  export function setFurnitureElevation(
    floorId: string,
    furnitureId: string,
    elevationZ: number,
  ): Command<SetFurnitureElevationParams> // description: 'Set furniture elevation'
  export function registerFurnitureElevationAndFitCommands(
    registry: CommandRegistry<Project>,
  ): CommandRegistry<Project>
  ```

  All three plus the params type are exported from `core/index.ts`.

- [ ] **Step 1 (RED): Write the failing tests.** In the new test file, `describe('setFurnitureElevation')`, following the height cases in `furniture-commands.test.ts`:
  - `'carries a stable command type'`: `SET_FURNITURE_ELEVATION` is `'floor/set-furniture-elevation'`.
  - `'raises the target instance to the given elevation'`: dispatch `setFurnitureElevation(floorId, id, 2700)`; the instance has `elevationZ === 2700` and every other field is unchanged.
  - `'puts the instance back on the floor at an elevation of 0'`: from 2700, dispatch `0`; `elevationZ === 0`.
  - `'leaves a sibling instance reference-equal'`.
  - `'restores the previous elevation on undo, in one step'`: after one `undo()`, `elevationZ` is back to 0 and the undo stack is empty.
  - `it.each` `'rejects an elevation that is $name'` for `-1`, `Number.NaN`, `Number.POSITIVE_INFINITY`, `100_001`: `toThrow(InvalidLengthError)` and the project is unchanged.

  In `register-all-project-commands.test.ts`: raise `REGISTERED_COMMAND_COUNT` from its current value by 1 and add the row `['furniture-elevation-and-fit-commands', SET_FURNITURE_ELEVATION]`. In `floor-command-samples.ts` add a `FURNITURE_SAMPLES` entry for `SET_FURNITURE_ELEVATION` so the every-command extensions test covers it.

- [ ] **Step 2: Run** `pnpm vitest run core/commands` and confirm the new cases fail because the module does not exist. Commit: `test: expect a command that sets the elevation of a placed piece`.
- [ ] **Step 3 (GREEN): Implement** the handler: `assertNonNegativeLength(params.elevationZ, 'Elevation')`, then `mapTargetFloor` and `mapTargetFurniture` with a spread copy. Register it, export it. Run the same command; all pass. Commit: `feat: set the elevation of a placed piece through its own command`.
- [ ] **Step 4 (BLUE):** `/clean-code-review`, then `/refactor`. Commit `refactor:` (empty marker if nothing is actionable).

### Task 3: The stored `fit` field as the next schema revision

**Files:**

- Modify: `core/model/types.ts:280-294`, `core/model/factories.ts` (`CURRENT_SCHEMA_REVISION`, `NewFurnitureOptions`, `createFurnitureInstance`), `core/index.ts`
- Create (generated by `pnpm schema:generate`): `schema/18/revision-N/vernacular.schema.json`; regenerated validators and `core/model/known-keys.json`
- Test: `tests/format/furniture-fit-field.test.ts` (new), `tests/format/schema-revision-test-support.ts`, `tests/format/schema-drift.test.ts:60`, `tests/format/known-keys.test.ts`, `core/commands/testing/extensions-fixture.ts`

**Interfaces:**

- Produces:
  ```ts
  /** How a loaded model fills its box. Absent on an instance means 'contain'. */
  export type FurnitureFit = 'contain' | 'stretch'
  export function isFurnitureFit(value: unknown): value is FurnitureFit
  // FurnitureInstance gains: fit?: FurnitureFit
  // NewFurnitureOptions gains: fit?: FurnitureFit (the key is absent on the instance when not given)
  ```
  `FurnitureFit` and `isFurnitureFit` are exported from `core/index.ts`. `isFurnitureFit` lives in `core/model/furniture-fit.ts`.

Precedent to follow commit for commit: `a9067255c` (RED) and `ad2b0b546` (GREEN), which added the opening light as a revision, and `tests/format/opening-entrance-field.test.ts`.

- [ ] **Step 1 (RED): Write the failing tests.** `schemaAt(revision)` in the test support is pinned to version 17; add `publishedSchema(version: number, revision: number): Json` beside it (reuse it if another branch already added one). New file `tests/format/furniture-fit-field.test.ts`:
  - `'survives an encode and a decode, and the written bytes name the current revision'`: a project with one piece built with `fit: 'stretch'` decodes with `fit === 'stretch'`, and the written document has `schemaRevision === CURRENT_SCHEMA_REVISION`.
  - `'accepts a stored fit of contain'`: a document whose piece has `"fit": "contain"` decodes.
  - `it.each` `'refuses a fit that is $name'` for `'cover'`, `1`, `null`, `true`: the decode fails.
  - `'writes no fit key for a piece that was never stretched'`: `'fit' in writtenPiece` is false.
  - `'loads a revision N-1 document that has no fit field, with no migration'`: the decoded piece has no `fit` key and the result reports no migration.
  - `'is at or below the revision of this build'`.
  - `'is the only change between the published revision N-1 and revision N of the schema'`: with `withSortedRequired`, the two schemas differ only by `FurnitureFit` and the `fit` property of `FurnitureInstance` (and the `$id`).
  - `'survives a round trip through a .building archive'`.

  Also: retitle the reminder case in `schema-drift.test.ts` to `'is revision N while the version is 18'` and expect N; update the optional-keys expectation in `known-keys.test.ts` if it lists the furniture keys; give the fixture piece in `extensions-fixture.ts` `fit: 'stretch'` so every existing command is checked for keeping it.

- [ ] **Step 2: Run** `pnpm vitest run tests/format core/commands` and confirm the new cases fail. Commit: `test: pin the fit of a placed model as the next schema revision`.
- [ ] **Step 3 (GREEN): Implement.** Add the type, the guard, and the optional field; raise `CURRENT_SCHEMA_REVISION` to N; run `pnpm schema:generate`; confirm `pnpm schema:check` passes and that the diff under `schema/` is one new directory. No migration file. Commit: `feat: store the fit of a placed model as schema revision N` (write the number).
- [ ] **Step 4 (BLUE):** review and `refactor:` as in Task 2. This cycle touches the stored format, so it gets the full-depth BLUE review, not the light one.

### Task 4: Command that sets a piece's fit

**Files:**

- Modify: `core/commands/handlers/furniture-elevation-and-fit-commands.ts`, `core/index.ts`
- Test: `core/commands/handlers/furniture-elevation-and-fit-commands.test.ts`, `core/commands/handlers/register-all-project-commands.test.ts` (count plus 1), `core/commands/testing/floor-command-samples.ts`, `tests/format/cleared-fields.test.ts`

**Interfaces:**

- Consumes: `FurnitureFit`, `isFurnitureFit` (Task 3); `mapTargetFurniture` (Task 2).
- Produces:

  ```ts
  export const SET_FURNITURE_FIT = 'floor/set-furniture-fit'
  export interface SetFurnitureFitParams {
    floorId: string
    furnitureId: string
    fit: FurnitureFit
  }
  export function setFurnitureFit(
    floorId: string,
    furnitureId: string,
    fit: FurnitureFit,
  ): Command<SetFurnitureFitParams> // description: 'Set furniture fit'
  ```

- [ ] **Step 1 (RED): Write the failing tests.** `describe('setFurnitureFit')`:
  - `'carries a stable command type'`.
  - `'stores stretch on the target instance'`: `fit === 'stretch'`.
  - `'removes the fit key when the fit returns to contain'`: after `stretch` then `contain`, `'fit' in instance` is false.
  - `'leaves a sibling instance reference-equal'`.
  - `'restores the previous fit on undo, in one step'`: from no key, `stretch`, `undo()`; the key is absent again.
  - `'rejects a fit the model does not name'`: `setFurnitureFit(floorId, id, 'cover' as never)` throws `/Unknown furniture fit/` and the project is unchanged.

  In `tests/format/cleared-fields.test.ts`: make the every-field-set document hold `fit: 'stretch'` and add `'keeps a furniture fit cleared'` (dispatch `setFurnitureFit(FLOOR_ID, FURNITURE_ID, 'contain')`, save, reload; `'fit' in saved.floors[0]!.furniture[0]!` is false). Add the command sample.

- [ ] **Step 2: Run** `pnpm vitest run core/commands tests/format`; new cases fail. Commit: `test: expect a command that sets the fit of a placed model`.
- [ ] **Step 3 (GREEN): Implement.** The handler throws an `Error` with the message `Unknown furniture fit: ${String(params.fit)}` when `isFurnitureFit` is false; for `stretch` it spreads `fit: 'stretch'`; for `contain` it copies the instance and deletes the key (same shape as `withoutName`). Commit: `feat: set the fit of a placed model through its own command`.
- [ ] **Step 4 (BLUE):** review and `refactor:`.

### Task 5: The furniture scene node carries the fit

**Files:**

- Modify: `core/scene/scene-graph.ts:164-178` and `:304-316`
- Test: `core/scene/scene-graph.test.ts` (beside the case at line 409)

**Interfaces:**

- Produces: `FurnitureSceneNode` gains `fit?: FurnitureFit`, copied by a conditional spread only when the instance has the key (same as `name`). Optional on purpose: many fixtures build node literals, and a required field would break them.

- [ ] **Step 1 (RED):** `'carries the fit of a stretched piece onto its furniture node'` (node `fit === 'stretch'`) and `'leaves the fit key off the node of a piece with no stored fit'` (`'fit' in node` is false). Run `pnpm vitest run core/scene/scene-graph.test.ts`; the first fails. Commit: `test: expect the furniture scene node to carry the fit`.
- [ ] **Step 2 (GREEN):** add the field and the spread. Commit: `feat: carry the fit of a placed model on its scene node`.
- [ ] **Step 3 (BLUE):** review and `refactor:`.

### Task 6: The engine stretches a model on each axis

**Files:**

- Modify: `engine/scene/furniture-model.ts:60-95` (`normalizeModelIntoBox`; lines 74 and 90 hold the uniform scale)
- Test: `engine/scene/furniture-model-stretch.test.ts` (new; the existing test file is near the line limit)

**Interfaces:**

- Consumes: `FurnitureSceneNode.fit` (Task 5).
- Produces: no signature change. `normalizeModelIntoBox(model, node)` scales by `(width / size.x, height / size.y, depth / size.z)` when `node.fit === 'stretch'`, and by the smallest of the three on all axes for any other value or no value. Model X maps to the footprint width edge, Y to height, Z to the footprint depth edge, as today.

- [ ] **Step 1 (RED): Write the failing tests** with a 1000 mm cube mesh and a node builder that takes `fit`:
  - `'stretches a model to the footprint and the height on all three axes'`: node width 2000, depth 500, height 4000, `elevationZ` 2700, `fit: 'stretch'`. The placed world box has size x 2000, z 500, y 4000 (`toBeCloseTo(..., 0)`), `min.y` 2700, and its x and z center on the footprint center.
  - `'lands on the same world bounds as the furniture box for a piece turned 30 degrees'`: same sizes, rotation 30; the world box of the stretched model equals the world box of `buildFurnitureMassing` for the same node, within 1 mm on each bound (the pattern in `furniture-model-placement.test.ts`).
  - `'keeps the uniform fit for a node with no fit'` and `'keeps the uniform fit for a contain node'`: size x 500, y 500, z 500 for the node above (the limiting axis is depth).
  - `'treats an unknown fit value as the uniform fit'`: `fit: 'cover' as never` gives the same result as no fit.
  - `'still returns null for a model that is flat on one axis when the fit is stretch'`.
- [ ] **Step 2: Run** `pnpm vitest run engine/scene/furniture-model-stretch.test.ts`; the two stretch cases fail. Commit: `test: expect a stretched model to fill its box on all three axes`.
- [ ] **Step 3 (GREEN): Implement.** Extract a small pure helper in the same file, `fitScale(size: THREE.Vector3, target: THREE.Vector3, fit: FurnitureFit | undefined): THREE.Vector3`, and apply it with `outer.scale.copy(...)`. The scale stays on the outer group, before the rotation about Y, so it follows the footprint's axes. Update the doc comment of `normalizeModelIntoBox`. Commit: `feat: stretch a placed model to its box on each axis`.
- [ ] **Step 4 (BLUE):** review and `refactor:`.

### Task 7: Elevation field in the furniture inspector

**Files:**

- Modify: `editor/plan/furniture-inspector.tsx:96-120`
- Test: `editor/plan/furniture-inspector-elevation.test.tsx` (new), `editor/shell/inspector-furniture.test.tsx` (new)

**Interfaces:**

- Consumes: `setFurnitureElevation`, `SET_FURNITURE_ELEVATION` (Task 2); `LengthField`.
- Produces: a `LengthField` with `inputId` `` `furniture-elevation-${furniture.id}` ``, label `Elevation`, `valueMm={furniture.elevationZ}`, placed directly after Height.

- [ ] **Step 1 (RED): Write the failing tests.** In `furniture-inspector-elevation.test.tsx` (metric units, mock dispatch, same helpers as `furniture-inspector.test.tsx`; if the helpers are shared, move `buildFurniture`, `renderInspector`, and `commandOfType` into `editor/plan/furniture-inspector-test-support.tsx` in this commit):
  - `'shows the furniture instance elevation in the Elevation field'`: a piece at 2700 shows `'2.7'`.
  - `'dispatches setFurnitureElevation with the parsed elevation when the elevation is committed'`: type `2700 mm`, Enter; params `{ floorId, furnitureId, elevationZ: 2700 }`.
  - `'dispatches setFurnitureElevation with 0 when the elevation is set back to the floor'`: type `0`, Enter; `elevationZ: 0`.
  - `'dispatches setFurnitureElevation when the elevation is committed on blur'`.

  In `editor/shell/inspector-furniture.test.tsx` (real session through `renderInspector` from `inspector-test-support.tsx`; place a piece with `session.dispatch(placeFurniture('g', piece))` and select it):
  - `'keeps the piece on the floor and says why when a negative elevation is typed'`: type `-1`, Enter; the stored `elevationZ` is 0 and `Elevation must be 0 or greater, up to 100 m` is on screen.

- [ ] **Step 2: Run** `pnpm vitest run editor/plan/furniture-inspector-elevation.test.tsx editor/shell/inspector-furniture.test.tsx`; all fail on the missing label. Commit: `test: expect an Elevation field in the furniture inspector`.
- [ ] **Step 3 (GREEN): Implement.** `FurnitureInspector` is at the function line limit: pull Height and Elevation into a `VerticalFields` component shaped like `FootprintFields`. Commit: `feat: edit the elevation of a placed piece in the inspector`.
- [ ] **Step 4 (BLUE):** review and `refactor:`.

### Task 8: Fit switch in the furniture inspector

**Files:**

- Modify: `editor/plan/furniture-inspector.tsx`
- Test: `editor/plan/furniture-inspector-fit.test.tsx` (new), `editor/plan/furniture-inspector.stories.tsx`

**Interfaces:**

- Consumes: `setFurnitureFit`, `SET_FURNITURE_FIT`, `isFurnitureFit` (Tasks 3 and 4); `Segmented` from `editor/design-system`.
- Produces: a `Segmented` with `label="Fit"` and the options `{ value: 'contain', label: 'Keep proportions' }` and `{ value: 'stretch', label: 'Stretch' }`, after the Elevation field. Its value is `furniture.fit ?? 'contain'`. `onSelect` narrows with `isFurnitureFit` and dispatches `setFurnitureFit` (pattern: `WallFaceSwitch` in `editor/plan/wall-finish-section.tsx`). The labels are an open decision; use these until it is ruled.

- [ ] **Step 1 (RED): Write the failing tests:**
  - `'shows Keep proportions pressed for a piece with no stored fit'`: within `getByRole('group', { name: 'Fit' })`, the `Keep proportions` button has `aria-pressed="true"` and `Stretch` has `"false"`.
  - `'shows Stretch pressed for a piece stored with the stretch fit'`.
  - `'dispatches setFurnitureFit with stretch when Stretch is chosen'` and `'dispatches setFurnitureFit with contain when Keep proportions is chosen'`: params `{ floorId, furnitureId, fit }`.
  - `'chooses Stretch from the keyboard'`: `user.tab()` until the `Stretch` button has focus, then `{Enter}`; one `SET_FURNITURE_FIT` command with `fit: 'stretch'`. Repeat with the space key.

  Add the story `RaisedAndStretched` (`elevationZ: 2700`, `fit: 'stretch'`) to the stories file; its play step asserts `Stretch` is pressed.

- [ ] **Step 2: Run** `pnpm vitest run editor/plan/furniture-inspector-fit.test.tsx`; all fail. Commit: `test: expect a Fit switch in the furniture inspector`.
- [ ] **Step 3 (GREEN): Implement** a small `FitSwitch` component in the inspector file. Commit: `feat: choose the fit of a placed model in the inspector`.
- [ ] **Step 4 (BLUE):** review and `refactor:`.

### Task 9: The inspector shows restored values after an undo

**Files:**

- Create: `editor/plan/furniture-inspector-key.ts`
- Modify: `editor/shell/inspector.tsx:386-396` (replace the inline template with the helper; the file must end no longer than it started)
- Test: `editor/plan/furniture-inspector-key.test.ts` (new), `editor/shell/inspector-furniture.test.tsx`

**Interfaces:**

- Produces: `export function furnitureInspectorKey(furniture: FurnitureInstance): string`. It joins `id`, `rotation`, `footprint.width`, `footprint.depth`, `height`, `elevationZ`, and `name ?? ''`. It does **not** include `fit`: the switch reads its value from props, and a remount on a fit change would drop keyboard focus from the option just pressed.

- [ ] **Step 1 (RED): Write the failing tests.** In `inspector-furniture.test.tsx` (the fixture project uses imperial units, so a bare number is feet):
  - `'shows the floor elevation again in the Elevation field after an undo'`: type `9`, Enter; the field reads `'9'`; `act(() => session.undo())`; the field reads `'0'`.
  - `'shows the restored height in the Height field after an undo'` (the same gap exists for Height today).
  - `'keeps focus on the Stretch option after it is chosen from the keyboard'`.

  In `furniture-inspector-key.test.ts`: `'changes when the elevation changes'`, `'changes when the height changes'`, `'stays the same when only the fit changes'`, `'differs between two pieces with equal values'`.

- [ ] **Step 2: Run** `pnpm vitest run editor/plan/furniture-inspector-key.test.ts editor/shell/inspector-furniture.test.tsx`; the undo cases and the key cases fail. Commit: `test: expect the furniture inspector to show restored values after an undo`.
- [ ] **Step 3 (GREEN): Implement** the helper and use it as the `key`. Commit: `fix: show the restored elevation and height in the inspector after an undo`.
- [ ] **Step 4 (BLUE):** review and `refactor:`.

### Task 10: Walk mode passes under a raised piece

Depends on the open decision on walk mode; build it unless the owner rules otherwise.

**Files:**

- Modify: `core/scene/walk-collision.ts:317-319`, `core/scene/walk-camera.ts` (new constant beside `WALK_EYE_HEIGHT_MM`), `core/index.ts`
- Test: `core/scene/walk-collision-raised-furniture.test.ts` (new)

**Interfaces:**

- Produces: `export const WALK_HEADROOM_MM = 2000`. `furnitureSegmentsForWalk(furniture)` keeps its signature and skips every node with `elevationZ >= WALK_HEADROOM_MM`.

- [ ] **Step 1 (RED):** `'lets the walker pass under a piece whose base is at 2700 mm'` (result `[]`); `'still blocks the walker with a piece raised to 900 mm'` (4 segments); `'blocks at one millimeter below the headroom and passes at the headroom'` (1999 gives 4 segments, 2000 gives none); `'keeps the segments of a floor-standing piece beside a raised one'`. Run `pnpm vitest run core/scene/walk-collision-raised-furniture.test.ts`; the pass-under cases fail. Commit: `test: expect walk mode to pass under a piece raised above the headroom`.
- [ ] **Step 2 (GREEN):** filter before the `flatMap`. Commit: `feat: let the walker pass under a piece raised above the headroom`.
- [ ] **Step 3 (BLUE):** review and `refactor:`.

### Task 11: Render harness state with a raised box in sunlight

**Files:**

- Modify: `bridge/react/harness-fixtures.ts` (new fixture key `furniture-raised`), `app/harness-environment.ts` (new state `raised-furniture`)
- Test: `bridge/react/harness-fixtures.test.ts`, `app/harness-environment-raised-furniture.test.ts` (new)

**Interfaces:**

- Produces: `HARNESS_FIXTURES['furniture-raised']`: the shell fixture plus one furniture box (1200 by 600 mm, `height: 300`, `elevationZ: 2700`) centered 4000 mm south of the south wall, over open lawn. At the equinox noon instant the sun stands due south at about 50 degrees, so the walls shade much of the room floor, while the lawn south of the shell is in full sun and the box's shadow lands about 2300 mm north of the box, still on sunlit lawn. `HARNESS_ENVIRONMENT_STATES` entry `'raised-furniture'`: the canonical site, `EQUINOX_NOON_OBSERVATION`, `realistic: true`, `scene: 'furniture-raised'`, and a `cameraPose` that shows the box, its shadow, and the gap between them. The fixture key is not added to `HARNESS_GEOMETRY_SCENE_KEYS`; the state name is the only way to select it.

- [ ] **Step 1 (RED):** in `harness-fixtures.test.ts`, `describe('the fixture with a raised furniture box')`: `'has the walls and rooms of the shell'`, `'holds one furniture box whose base is 2700 mm above the floor'`, `'places the raised box south of the south wall, clear of the room'`. In the new app test: `'resolves raised-furniture to equinox noon at the canonical site with the raised furniture fixture'` and `'resolves the scene parameter raised-furniture to the raised furniture fixture'` (`resolveHarnessScene('raised-furniture') === 'furniture-raised'`). Commit: `test: expect a harness state with a raised furniture box in sunlight`.
- [ ] **Step 2 (GREEN):** add the fixture and the state. Commit: `feat: add the harness state with a raised furniture box in sunlight`.
- [ ] **Step 3 (BLUE):** review and `refactor:`.

### Task 12: Scene baseline for the raised box and its shadow (`test(e2e):`)

**Files:**

- Modify: `e2e/tests/scene-solar.spec.ts`
- Create: `e2e/tests/scene-solar.spec.ts-snapshots/scene-raised-furniture-webgl-scene-webgl-darwin.png` and `...-linux.png`

- [ ] **Step 1:** add `test('renders the raised furniture box and its shadow to its baseline', ...)` with `captureShell(page, { query: '&scene=raised-furniture', snapshot: 'scene-raised-furniture-webgl.png' })`.
- [ ] **Step 2:** capture the local baseline with `pnpm build && pnpm e2e --project=scene-webgl --update-snapshots=all -g "raised furniture"`. Read the image: the box must float above the lawn at about the height of the wall tops, and its shadow must lie on the lawn north of the box with sunlit grass between the two, not at its foot. This image is the evidence for acceptance criterion 1 (the shadow moves with the model). If the shadow is missing, sits under the box, or falls inside the shell's own shadow, stop and fix the fixture or the camera pose in a further cycle before committing any image.
- [ ] **Step 3:** get the `-linux` baseline from the `Refresh scene baselines` workflow on the pushed branch, review its diff the same way, and commit both images with the spec as `test(e2e): capture the raised furniture box and its shadow`.

### Task 13: Journey for elevation, undo, fit, and reload (`test(e2e):`)

**Files:**

- Create: `e2e/tests/journeys/raise-and-stretch-furniture.spec.ts`
- Modify: `e2e/journey-coverage.json`

- [ ] **Step 1:** write `test('raises a placed piece, undoes it, stretches it from the keyboard, and keeps both across a reload', ...)`. Steps, reusing the helpers and the placement sequence of `place-furniture.spec.ts` (the `Example chair`, new projects are imperial so a bare number is feet):
  1. Place and select the chair. Elevation reads `0`; `Keep proportions` is pressed.
  2. Fill Elevation with `9`, press Enter. Elevation reads `9`.
  3. `ControlOrMeta+z`. Elevation reads `0`. `ControlOrMeta+Shift+z`. Elevation reads `9`.
  4. Focus the `Stretch` button and press Enter inside `editAndWaitForTheSave`. `Stretch` has `aria-pressed="true"`.
  5. `page.reload()`, select the piece again. Elevation reads `9` and `Stretch` is pressed.
  6. Run the accessibility audit on the inspector region and expect no violations.
- [ ] **Step 2:** add `{ "id": "raise-and-stretch-furniture", "title": "<the exact test title>", "status": "required" }` to `e2e/journey-coverage.json`; `pnpm integration:audit` must pass (it matches the title string exactly).
- [ ] **Step 3:** run `pnpm e2e e2e/tests/journeys/raise-and-stretch-furniture.spec.ts` three times; all pass with no retry marked flaky. Commit: `test(e2e): raise and stretch a placed piece and keep both across a reload`.

### Task 14: Story baselines (`test(e2e):`)

**Files:**

- Modify: `e2e/stories/__screenshots__/editor-furnitureinspector--default-linux.png`
- Create: `e2e/stories/__screenshots__/editor-furnitureinspector--raised-and-stretched-linux.png`

- [ ] **Step 1:** after the branch is pushed, run the `Refresh story baselines` workflow. Review both images: the default story shows the two new controls below Height; the new story shows `2.7` or its imperial equivalent in Elevation and `Stretch` pressed. No other story baseline may change. Commit: `test(e2e): refresh the furniture inspector story baselines`.

### Before the pull request

- [ ] `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build`, `pnpm schema:check`, `pnpm rgb:audit`, `pnpm integration:audit`.
- [ ] `/clean-code-review` and `/review` on the whole branch.
- [ ] Walk the five acceptance criteria of #1274 against the evidence: criterion 1 by Tasks 2, 7, and 12 plus the existing engine elevation tests; criterion 2 by Tasks 2, 7, 9, and 13; criterion 3 by Task 6; criterion 4 by Tasks 3, 4, and 13; criterion 5 by Tasks 8 and 13.
- [ ] Stretch has no pixel baseline on purpose: the live 3D view needs a loaded model, the render harness draws boxes only, and Task 6 pins the stretched world bounds exactly. Say this in the pull request body.

## Follow-up issues for the main thread to file

- A plan-view mark for a raised piece (open decision 4), milestone `1.0`.
- Pack-declared default elevation or fit (open decision 6), milestone `1.0`.
- Committing a furniture length field with Enter remounts the inspector and may drop keyboard focus from the field (the remount key includes the committed value). Reproduce on `main` with Width before filing.

## Open decisions

None of these blocks the work; each task uses the recommended option until the owner rules.

1. **Name of the stored field.** `fit` or `fitMode`. Recommended: `fit`, with the values `contain` and `stretch` as the issue names them. It is short, reads well in JSON, and leaves room for a later value.
2. **Elevation limits.** (a) 0 through 100 m with no tie to the ceiling, or (b) clamp to the story's ceiling height. Recommended: (a). A model placed above the walls of the top story, such as a stand-in roof, must be allowed, and the shared length guard already gives the range and the message.
3. **Walk mode and raised pieces.** (a) A piece whose base is at or above 2000 mm stops blocking the walker (Task 10), (b) every piece blocks as today, or (c) a different height. Recommended: (a) at 2000 mm, above the 1700 mm eye height with room for the head. Without it a model raised over a room blocks the whole room in walk mode.
4. **Plan-view mark for a raised piece.** Draw a raised piece with a dashed outline in the 2D plan, or leave the plan as it is. Recommended: leave it for now and file the follow-up issue; the footprint is still correct for selection and moving.
5. **Labels of the Fit switch.** `Keep proportions` and `Stretch`, or `Contain` and `Stretch`, under the group name `Fit`. Recommended: `Keep proportions` and `Stretch`; `Contain` is a format word, not a user word.
6. **Pack-declared defaults.** Whether a pack entry may declare a default elevation or fit for its model. Recommended: not in this change. The pack format stays as it is, and the user sets both in the inspector.
7. **Journey gate status.** Whether the new journey is `required` in `e2e/journey-coverage.json`. Recommended: `required`, since the roof and porch stand-in workflow depends on it until those features land.
