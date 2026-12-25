# Show and Edit a Room's Own Finish Implementation Plan

**Execution:** role-separated red, green, blue cycles, run with `/test-first`, `/implement`, `/clean-code-review` (with `pnpm green:proof --commit HEAD` beside it), and `/refactor` or an empty marker commit, as `CLAUDE.md` describes. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two rooms of one story show different floor and ceiling finishes in 3D, and different floor finishes in the plan. With a room selected, the inspector finishes that room or every room of the story, and gives a room back to the finish of its story (issue #1561).

**Architecture:** Each room's slab and ceiling carry the reference of that room. The 3D materials, the plan fills, and the inspector find the entry to show through `shownSurfaceKey` or `resolveSurfacePaint`, which exist on this branch. The commands exist too. No command, stored field, or schema revision is added.

**Tech Stack:** TypeScript, Vitest, React, Three.js (engine only), Storybook, Playwright (pictures and a journey, at the end).

**Design:** `docs/knowledge/decisions/ADR-0308-a-selected-room-is-finished-alone-or-with-every-room-of-its-story.md`. Read it first; "decision N" below means its numbered decisions. The stored form is described in `docs/plans/2026-12-05-per-room-floor-and-ceiling-finish.md` (cycles 1 to 6). This plan replaces cycles 7 to 14 of that file.

## Global Constraints

- `core/` imports no React and no Three.js; `engine/` is the only Three.js importer and imports only `core/`; `editor/` does not import `engine/`. Every change to the project is a command passed to `dispatch`.
- No schema revision, no command, no command sample. If a cycle seems to need one, stop and report.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers. A component file exports components only. `editor/plan/room-finish-section.test.tsx` has 300 lines, so new cases go into the new files the cycles name.
- Reuse `SectionLabel`, `Segmented`, `Button`, and the classes of `editor/plan/finish-section.css`. No new style rule. The pattern picker is used as it is, because another branch adds swatches to it: change only its legend table.
- No em-dashes in new text; US spelling; no names of other planner products; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no milestone tags, no trailers. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Lane rules: commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand; never run `git stash`; node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`).
- A `test:` commit changes tests, stories, and test support files; a `feat:` commit changes none of them; a `refactor:` commit never edits a test body. A test fix from review lands as `test:`.
- ADR number: only ADR-0308. If a second record seems needed, stop and report.
- If GREEN breaks a test that the cycle does not name, the implementer stops and reports.
- The proof of a GREEN commit fails on every executable line the commit adds that its RED tests do not run, and only the `test:` commits before the GREEN commit count. So a cycle whose GREEN changes a line of a component or of a hook that composes others (`plan-view.tsx`, `inspector.tsx`) has a RED case that mounts that component. A test written after the GREEN commit cannot prove it.

## Facts this plan rests on (checked on this branch at `b66ed5ce7`, 2026-12-24)

- On the branch, exported from `core/index.ts`: `roomSurfaceRef(kind, room)`, `roomSurfaceKey(kind, recordId)`, `isRoomSurface(ref)`, `storySurfaceOf(ref)`, `shownSurfaceKey(paint, ref)`, `resolveSurfacePaint(project, ref)` (the entry a surface shows), `ownSurfacePaint(project, ref)` (its own entry alone), `type PaintMap`, and `assignSurfaceTreatment`, `assignSurfacePaint`, `clearSurfacePaint`, which take a room reference.
- A room's id is `room:faces:<faces>` without a record and `room:record:<record id>` with one. `SelectionProvider` moves the selection to the new id on a dispatch, an undo, and a redo (`followSelectedRooms`). The active surface does not move by itself.
- A command for a room without a record carries a new record id, and `roomTarget` makes another one on each call. Two commands built from the same reference to such a room are never equal. A test of a dispatched command for such a room checks the parts: `params.room` has the `roomId` of the room and some `recordId`, and `params.key` is `roomSurfaceKey(kind, params.room.recordId)`. It does not compare the params with those of a second command. `core/commands/handlers/room-finish-command-params.test.ts` shows the form.
- `patternFamilyFor` and the legend table of the pattern picker are keyed by surface kind, so a room's floor would lose the picker without a type error.
- `floorImagesOf` in `engine/scene-view/floor-build.ts` keeps only images whose owner is the floor, an element, or a wall of the floor. A room's image would not be drawn. Neither the old sketch nor a type error names the scene keys list in `app/harness-environment.ts`, which a new harness scene also needs.
- `surfaceRefsByRole` has no user in the product since the `surfaceTextures` parameter was removed (`df37d06b8`). Its one user is `app/harness-paint.test.ts`, which compares its keys with the paint store of the harness. The issue asks for one reference for each room there. Decision 7 keeps it as it is, and no cycle touches it.
- Before the edit, the ceiling cap is culled when seen from above (its material draws the front side only), so a harness camera over the walls sees the floors.
- `EntrySection` in `editor/shell/inspector.tsx` gives the inspector of the selected element the React key `elementKey(selected.element)`. A room's first finish or first name changes its id, so React builds the whole inspector again. A probe on this branch showed what that does: the "Search colors" input is a new element with no text, all chips are listed again, and the focus is on the body. A click on a chip right after typing a name stores the name and loses the color, because the blur builds the inspector again before the click lands. The undo of a first finish builds the inspector again too. Cycle 9 corrects this.
- The edits of Cycles 1 and 2 were tried in the working tree and taken back. The tests that failed are the list in Cycle 2.

## Shared test support that exists

- `core/commands/testing/room-finish-fixtures.ts`: `twoRoomProject()` (two loop floors `g` and `u` of 4000 by 3000 mm, the ground one divided at x = 2000 by the wall `PARTITION_WALL_ID`, no records), `LEFT_POINT`, `RIGHT_POINT`, `roomNodeAt(project, point, floorId?)`, `roomSurfaceAt(project, point, kind?)`, `leftRoomSession(project?)`. Both floors stand at elevation 0, so their slabs and ceilings lie in the same planes; a test that draws or picks both stories raises `u` first.
- `core/commands/testing/room-record-fixtures.ts`: `GROUND_FLOOR_ID`, `UPPER_FLOOR_ID`, `dispatcherFor(project)`.
- `sceneOnce(graph, { paint, images })` from `engine/testing` gives `{ root, view }`; `pickScene(raycaster, root)` gives `{ element, surface }`.
- `renderInspectorOn(project)` in `editor/shell/inspector-test-support.tsx`; `createEditorSession(project)` from `session/testing`; `elementRefOf(id)` from `core/elements/element-ref-test-support`.

## Review Focus

1. A room whose image is still loading on a story with a loaded image shows its own tint, not the image of the story (Cycle 1).
2. A room inside a room, and a room that a chimney cuts into pieces: every piece carries the reference of its own room (Cycle 2).
3. The first name or the first color gives the room a new id. The "Applies to" and "Surface" switches must not move (Cycles 5 and 10).
4. Two clicks on color chips in a row on a room without a record: one record, one entry, and the second color shows, also when the chips are filtered by a search (Cycles 9 and 10).
5. The color chips do not move under the pointer when the first color is picked: the line of text under "Applies to" is always there (Cycle 8), and the inspector is not built again, so the text in "Search colors", the filtered chips, and the focus on the clicked chip stay (Cycle 9).
6. A name is typed in a room without a record and a color chip is clicked next, with no Enter between: one click stores the name and the color (Cycle 9).

---

## Part A: the views

### Cycle 1: a 3D material follows the finish a room shows

- **Behavior:** `material(role, ref)` and `placement(role, ref)` of the surface material provider look up and cache by the key of the entry the surface shows (decisions 1 and 2).
- **Kind:** red-green-blue.
- **Test file:** `engine/materials/room-finish-material.test.ts` (new).
- **Public signatures** (all exist):

  ```ts
  new PhysicalMaterialProvider(options: {
    paint?: Record<string, SurfaceTreatment>
    images?: Record<string, SurfaceImage> // { appearance: { texture, tileSize }, rotationDeg }
    floorElevation?: number
  })
  material(role: SurfaceRole, ref?: SurfaceRef): THREE.Material
  placement(role: SurfaceRole, ref?: SurfaceRef): SurfaceImagePlacement | undefined
  ```

  The roles are `top` for a finished floor, `base` for a ceiling, and `slabBase` for the underside of a slab.

- **RED cases**, with story `f1`, room A (record `r1`), and rooms B and C (no record):
  1. Paint `floor:f1` red and `room-floor:r1` blue: the floor material of A is blue, and of B red.
  2. The same with `ceiling:f1`, `room-ceiling:r1`, and the role `base`.
  3. B and C get the same material instance, which is also the instance of the story reference. A gets another. `heldMaterials()` holds two.
  4. A has only a floor finish: its ceiling material equals that of the story.
  5. No paint: a room reference gets the same neutral instance as the story reference. `slabBase` stays neutral for a room with a finish.
  6. A pattern entry under `room-floor:r1`: the material has a map, and `placement` equals that of the same entry under `floor:f1`. B has no placement.
  7. The story has an image: B draws it and has its placement. A, with a solid color of its own, draws the color, has no map, and has no placement.
  8. A has a `tiled-image` entry of its own and its image is in `images`: A draws that image with its own `rotationDeg`. Without it in `images`, while the image of the story is there, A shows its own tint and has no placement.
- **Sweeps and fixtures in the same step:** none. `surface-material-provider.test.ts`, `surface-image-material.test.ts`, `physical-material-provider.test.ts`, `pattern-material.test.ts`, and `slab-base-material.test.ts` stay green without an edit.
- **Implementer may touch:** `engine/materials/surface-material-provider.ts`.
- **GREEN approach:** replace `surfaceKey(ref)` by `shownSurfaceKey(this.paint, ref)` in both methods and correct the class comment ("cached by surface key" becomes the key of the entry shown).
- **Commits:** `test: give each room the 3D material of the finish it shows`, `feat: resolve 3D materials through the finish a surface shows`.
- [ ] RED, GREEN, BLUE

### Cycle 2: each room's slab and ceiling carry the room's own surface

- **Behavior:** the finished floor and the base cap of a room carry `roomSurfaceRef('room-floor', node)`, and its ceiling carries `roomSurfaceRef('room-ceiling', node)`. A pick returns them.
- **Kind:** red-green-blue. Hard (many tests name the old reference).
- **Test files:** `engine/scene/room-surface-refs.test.ts` (new) and `engine/scene-view/room-finish-scene.test.ts` (new).
- **Public signatures** (exist): `buildRoomShell(node: RoomSceneNode, materials: MaterialProvider): THREE.Group`; `pickScene(raycaster: THREE.Raycaster, root: THREE.Object3D): { element: ElementRef | null; surface: SurfaceRef | null }`. A mesh holds its reference in `userData.surface`.
- **RED cases:**
  1. For a node with a `recordId` and for one without: the finished floor and the base cap carry the room's floor reference, and the ceiling carries its ceiling reference. A band mesh carries no floor reference, as today.
  2. Use a copy of `twoRoomProject()` with floor `u` at elevation 3000 here and in case 3 (ceilings are 2438 mm, as in `engine/scene-view/story-joint-ceiling.test.ts`), so that the slab base of `u` lies in the plane of the ceiling of `g`. Do not change the shared fixture. With a floor and a ceiling finish on the left room and others on the story, drawn with `sceneOnce(graph, { paint })`: the `top` and `base` materials of the left room have its colors, and those of the right room and of the upper room (with an entry for floor `g` only) do not.
  3. `pickScene` straight down on the left slab gives the left room and its floor reference. Straight up from inside gives its ceiling reference, with the slab base of `u` in the plane of that ceiling. Assert that the ray also meets a `slabBase` face within 1 mm of that plane, so the case cannot pass without one.
  4. Review focus 2: a loop of walls inside a larger loop gives a room with a hole and a room in the hole, each with its own reference and, with different finishes, its own color. A room that a chimney stack divides has one reference on all its pieces.
- **Sweeps and fixtures in the same step.** These failed in the trial, because they name the story's reference or pick meshes by the kinds `floor` and `ceiling`:
  - helpers: `engine/scene/room-cut-test-support.ts` (`floorMeshesOf`, `ceilingTriangles`), `engine/scene/room-slab-band-test-support.ts` (`floorPickOf`), `engine/scene/room-slab-joint-test-support.ts` (`isFinishedFloor`). Correct these three first; they repair most of the room builder tests;
  - `engine/scene/`: `room-builder.test.ts`, `room-builder-room-cut.test.ts`, `room-builder-slab-band.test.ts`, `room-builder-slab-band-corner.test.ts`, `room-builder-slab-band-outline.test.ts`, `room-builder-slab-base.test.ts`, `room-builder-slab-depth.test.ts`, `room-builder-slab-shared-sides.test.ts`, `room-builder-ceiling-opening.test.ts`, `room-surface-uvs.test.ts`, `pick-scene.test.ts`, `pick-through-faded-parts.test.ts`, `pick-through-faded-wall.test.ts`;
  - `engine/scene-view/`: `scene-view-show-roof.test.ts`, `story-band-pick.test.ts`, `story-joint-ceiling.test.ts`, `chimney-base-face-ceiling-scene.test.ts`;
  - `bridge/react/`: `framed-scene.test.ts` and `framed-scene-reconciler.test.ts` (their `topRoughnessOf` filters by kind), `scene-selection.test.ts`, `scene-selection-paint-target.test.ts`, `use-framed-scene-view.test.tsx`.

  Tests that paint a story key and look at a color (`room-builder.test.ts` has two) stay: they now pin the way back to the story. Then run `engine`, `bridge/react`, and `tests/cross-layer` once to find a test that arrived on this branch later.

- **Implementer may touch:** `engine/scene/room-builder.ts`.
- **GREEN approach:** build both references with `roomSurfaceRef` in `buildSlabMeshes` and `buildCeilingMesh`, and drop the `floorId` parameter, which has no other use there. The edge, side, and band code does not change.
- **Commits:** `test: pick one room's floor or ceiling in the 3D view`, `feat: give each room's slab and ceiling its own surface`.
- [ ] RED, GREEN, BLUE

### Cycle 3: a room draws an image of its own

- **Behavior:** the images of a floor include those of its rooms' own finishes.
- **Kind:** red-green-blue.
- **Test file:** `engine/scene-view/room-finish-images.test.ts` (new).
- **Public signatures** (exist): `sceneOnce` as above; for two updates of one view, `view.update({ graph, paint, images, edgeOverlay, showRoof })` on the view that `sceneOnce` returns, with the group comparison of `bridge/react/framed-scene-reconciler-images.test.ts` as the model; `drawsTexture(root, texture)` in `engine/scene-view/scene-view-test-support.ts`.
- **RED cases**, on `twoRoomProject()` with records made by commands:
  1. The left room has a `tiled-image` floor of its own, and its image is ready: the left room draws the texture and the right room does not. The same for its ceiling.
  2. The record id holds a colon and a bar (`a|b:c`, as records from the version 19 migration do): the texture is drawn.
  3. The image of a room on floor `u` becomes ready: the objects of floor `g` are the same objects as before, and those of floor `u` are not.
  4. An image under the key of a record that belongs to no room is drawn nowhere and does not rebuild a floor.
- **Sweeps and fixtures in the same step:** none.
- **Implementer may touch:** `engine/scene-view/floor-build.ts` (`floorImagesOf` and its comment).
- **GREEN approach:** add the `recordId` of each room node of the floor to `owners`. `surfaceKeyOwnerId` already returns the whole record id. Keep the function under 40 lines by moving the owners into a function of their own.
- **Commits:** `test: draw an image finish in one room alone`, `feat: keep the images of a room's own finish in the build of its floor`.
- [ ] RED, GREEN, BLUE

### Cycle 4: the plan fills each room with the floor finish it shows

- **Behavior:** decision 3.
- **Kind:** red-green-blue.
- **Test files:** `editor/plan/room-fill-colors.test.ts` (new), `editor/plan/use-room-fill-colors.test.tsx` (new), `editor/plan/draw-plan-room-fill-colors.test.ts` (new), `editor/plan/plan-view-room-fill.test.tsx` (new), `tests/cross-layer/room-finish-in-every-view.test.ts` (new).
- **Public signatures:**

  ```ts
  // editor/plan/room-fill-colors.ts (new)
  /** The hex each room is filled with, by room id. A room that shows no floor finish has no entry. */
  export function roomFillColors(
    paint: PaintMap | undefined,
    rooms: readonly RoomSceneNode[],
  ): ReadonlyMap<string, string>
  // editor/plan/use-room-fill-colors.ts (new); the caller gives the rooms of the drawn floor
  export function useRoomFillColors(rooms: readonly RoomSceneNode[]): ReadonlyMap<string, string>
  // editor/plan/draw-plan.ts, DrawPlanOptions: replaces `roomFillColor?: string`
  roomFillColors?: ReadonlyMap<string, string>
  // editor/plan/plan-scene.ts, PlanScene: replaces `roomFillColor: string | undefined`
  roomFillColors: ReadonlyMap<string, string>
  ```

- **RED cases:**
  1. Story floor red, left room's own floor blue: left is blue, right is red. Only the left room's own: the map holds the left room alone. No paint: an empty map. Ceiling finishes add nothing.
  2. A pattern gives its first color, and a tiled image gives its tint.
  3. `drawPlan` with two rooms and a map that holds one of them fills that room with its hex and the other with `palette.roomFill`. A selected room keeps its hex, as the present test for `roomFillColor` says. A room that a chimney cuts is filled with its hex on all its pieces.
  4. The hook gives the new map after a paint dispatch and after its undo, and the same map object across renders while the paint and the rooms array are the same objects.
  5. `usePlanRedraw` draws again when only `roomFillColors` changes (in `plan-scene-wall-graph.test.ts`, whose probe counts draws).
  6. Cross-layer: after commands that finish the left room and the story, the hex that `roomFillColors` gives each room equals the color of its 3D `top` material from `sceneOnce(deriveSceneGraph(project), { paint: project.paint })`.
  7. The mounted plan view (`mountStory`, with `recordingContext` in place of the canvas context) fills the room with the hex of its own floor finish in the drawing after the dispatch, and with no such fill after the undo. No other case runs the two lines of `usePlanController` that give the map to the redraw, so this case is in its own `test:` commit before the GREEN commit.
- **Sweeps and fixtures in the same step:** the old option in `editor/plan/draw-plan.test.ts` (lines 1288 and 1443), `editor/plan/plan-scene-test-support.ts`, `editor/plan/plan-scene-wall-graph.test.ts`, and `tests/performance/reference-plan-scene.ts` (its `floorFillColor` goes away; call `roomFillColors(project.paint, graph.rooms)`).
- **Implementer may touch:** the two new modules, `editor/plan/use-surface-paint-layer.ts` (`useFloorFillColor` is deleted), `editor/plan/draw-plan.ts`, `editor/plan/plan-scene.ts`, `editor/plan/plan-view.tsx`.
- **GREEN approach:** look up `paint[shownSurfaceKey(paint, roomSurfaceRef('room-floor', room))]` and take `surfaceTintHex`. The hook reads `useProjectPaint()` and memoizes on the paint and the rooms. The plan view passes `layers.graph.rooms`. `PlanScene.roomFillColors` goes straight into `buildDrawOptions`, not into `optionalDrawOptions`; correct the comment there.
- **Commits:** `test: fill each room in the plan with the floor finish it shows`, `test: fill a room in the plan view with the floor finish it gets`, `feat: tint the floor of each room in the plan by its own finish`.
- [ ] RED, GREEN, BLUE

## Part B: the controls

### Cycle 5: a selected room is the paint target

- **Behavior:** decisions 4 and 5.
- **Kind:** red-green-blue. Hard.
- **Test files:** `editor/paint/entity-surface-rooms.test.ts` (new), `editor/paint/use-entity-surface-bridge-rooms.test.tsx` (new), `editor/elements/same-element-after-change.test.ts` (new), `editor/paint/paint-panel.test.tsx` (one case).
- **Public signatures** (the last one is new):

  ```ts
  paintTargetForSelection(
    selectedIds: ReadonlySet<string>,
    active: SurfaceRef | null,
    rooms: readonly RoomSceneNode[],
  ): { kind: 'keep' } | { kind: 'select'; surface: SurfaceRef } | { kind: 'clear' }
  isSurfaceOfSelection(
    surface: SurfaceRef,
    selectedIds: ReadonlySet<string>,
    graph: Pick<SceneGraph, 'walls' | 'rooms'>,
  ): boolean
  useEntitySurfaceBridge(): void
  // editor/elements/same-element-after-change.ts (new); Cycle 9 uses it too
  export interface ElementInGraph {
    readonly element: ElementRef
    readonly graph: SceneGraph
  }
  /** Whether both name one element, also when a room got another id between the two graphs. */
  export function isSameElementAfterChange(before: ElementInGraph, after: ElementInGraph): boolean
  ```

- **RED cases for `paintTargetForSelection`**, with rooms A (no record) and B (record `b`) on story `g`, U on story `u`, and B selected:

  | Active surface                                                                       | Result           |
  | ------------------------------------------------------------------------------------ | ---------------- |
  | none; a wall face; the floor of story `g`; A's floor; a floor of a room that is gone | select B floor   |
  | B's floor; B's ceiling                                                               | keep             |
  | the ceiling of story `g`; A's ceiling; a ceiling on `g` whose room id is gone        | select B ceiling |
  | the ceiling of story `u`; U's ceiling                                                | select B floor   |

  Each selected surface equals `roomSurfaceRef(kind, B)`, record id included.

- **RED cases for `isSurfaceOfSelection`**, with B selected: true for B's floor and ceiling and for the floor and ceiling of story `g`; false for A's floor, for U's, and for story `u`.
- **RED cases for the hook**, over a session of `twoRoomProject()` with the session, selection, and surface selection providers:
  1. The left room is selected and its own ceiling is active. `setRoomName(roomTarget(room), 'Parlor')` makes its record: the active surface is its ceiling with the new room id and record id. After `undo()` it is the ceiling with the old id.
  2. The left room is selected and then the ceiling of the story is chosen. The same naming, its undo, and its redo leave the ceiling of the story active.
  3. The floor of the story is chosen, and then the right room is selected: its own floor is active. The same when the upper room is selected.
  4. The floor of the story is chosen with the left room selected, `PARTITION_WALL_ID` is removed, and the merged room is selected: the merged room's own floor is active.
- **RED cases for `isSameElementAfterChange`:** true for a room before and after its first name, and in reverse; true for a room that keeps its record while a new wall gives it other faces; true for one wall in two graphs; false for two rooms, and for a room and a wall.
- **RED case for the paint panel:** with a room's floor active, the editor shows, a color pick dispatches `paint/assign` with `params.room`, and neither the "Floor" nor the "Ceiling" row is pressed. (No source change is expected for it.)
- **Sweeps and fixtures in the same step:** `editor/paint/entity-surface.test.ts` (the two groups of cases that keep or select `floorOfG` and `ceilingOfG` for a selected room) and `editor/paint/use-entity-surface-bridge.test.tsx` (the four cases with a room that expect the story's floor or ceiling). `use-texture-apply.test.tsx` must stay green: it applies to story surfaces with a room selected.
- **Implementer may touch:** `editor/paint/entity-surface.ts`, `editor/paint/use-entity-surface-bridge.ts`, `editor/elements/same-element-after-change.ts` (new).
- **GREEN approach:** one small function gives the kind: `room-ceiling` when the active surface is a `ceiling` or `room-ceiling` with the room's `floorId`, else `room-floor`. `isSurfaceOfRoom` had two callers that now need different answers, so split it: a room's own surface (same `roomId`), and that or a surface of its story. The hook keeps, in a ref, the element of the one room selected at its last run and the scene graph of that run. When that element and the room selected now are the same room, and the active surface is one of its story, it leaves the target alone. The helper `isSameElementAfterChange` makes that comparison. It is true when `sameElement` holds, or when `roomAfterChange(before.graph, after.graph, before.element)` names `after.element`. Both halves are needed: `roomAfterChange` compares wall faces and gives nothing for a room that keeps its record while its faces change.
- **Commits:** `test: make the selected room's own floor or ceiling the paint target`, `feat: target the room's own surface when a room is selected`.
- [ ] RED, GREEN, BLUE

### Cycle 6: a room's floor offers the floor patterns

- **Behavior:** the pattern picker lists the floor patterns for a room's floor and nothing for a room's ceiling.
- **Kind:** red-green-blue.
- **Test files:** `core/registries/surface-patterns.test.ts`, `editor/paint/pattern-picker.test.tsx` (added cases).
- **Public signatures:** `patternFamilyFor(surfaceKind: SurfaceRef['kind']): Registry<SurfacePattern> | undefined`; `<PatternPicker surface patternId dispatch />`.
- **RED cases:**
  1. `patternFamilyFor('room-floor')` is `builtinFloorPatterns`, and `patternFamilyFor('room-ceiling')` is `undefined` (add it to the `otherKinds` list there).
  2. For a room's floor the picker is a group named "Floor pattern" with every floor pattern, and a click dispatches `paint/assign` with the pattern and `params.room`. The room of the fixture has no record, so the test checks the treatment, the `roomId`, and that the key names the record id of `params.room`; it does not compare with a second command (see the facts above). For a room's ceiling it renders nothing.
- **Sweeps and fixtures in the same step:** none.
- **Implementer may touch:** `core/registries/surface-patterns.ts` (`patternFamilyFor` and its comment), `editor/paint/pattern-picker.tsx` (one row of `PATTERN_LEGENDS`).
- **GREEN approach:** two table entries.
- **Commits:** `test: offer the floor patterns for one room's floor`, `feat: list the floor patterns for a room's own floor`.
- [ ] RED, GREEN, BLUE

### Cycle 7: the library marks the image a room shows

- **Behavior:** the texture shelf marks the image that the active surface shows, its own or the story's.
- **Kind:** red-green-blue.
- **Test file:** `editor/library/use-texture-apply-rooms.test.tsx` (new).
- **Public signatures:** `useTextureApply(): { canApply: boolean; activeTexture: AssetReference | null; apply: (item: TextureItem) => void }`.
- **RED cases**, with a selected room and its own floor active:
  1. The story floor has the image GRASS and the room has nothing: `canApply` is true and `activeTexture` is GRASS. `apply(GRASS)` dispatches nothing.
  2. `apply(BRICK)` stores a `tiled-image` under the room's key, leaves the entry of the story alone, and is one undo step.
  3. The room has a solid color on a story with an image: `activeTexture` is `null`, and `apply(GRASS)` stores the image with that color as its tint.
  4. The surface of another room is active: `canApply` is false.
- **Sweeps and fixtures in the same step:** none.
- **Implementer may touch:** `editor/library/use-texture-apply.ts`.
- **GREEN approach:** read `paint[shownSurfaceKey(paint, surface)]` in place of `paint[surfaceKey(surface)]`.
- **Commits:** `test: mark the image a room shows in the texture shelf`, `feat: mark the image that a room takes from its story`.
- [ ] RED, GREEN, BLUE

### Cycle 8: the Finish section edits this room or all rooms

- **Behavior:** decision 6, without the button.
- **Kind:** red-green-blue. Hard.
- **Test files:** `editor/plan/room-finish-section-scope.test.tsx` (new), `editor/plan/room-finish-section.test.tsx` (rewritten where it names the old scope), `editor/plan/room-finish-section.stories.tsx`.
- **Public signatures:**

  ```ts
  interface RoomFinishSectionProps {
    room: Pick<RoomSceneNode, 'id' | 'floorId' | 'recordId'>
    treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined // the finish it shows
    ownTreatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined // its own entry alone
    recent: Color[]
    dispatch: (command: ProjectCommand) => void
  }
  ```

  `floorId` and `roomsOnFloor` are no longer props. On screen, in this order: the label "Finish"; a group "Applies to" with the buttons "This room" and "All rooms on this floor"; one line of text with the class `finish-section__hint`; the group "Surface" with "Floor" and "Ceiling"; the pickers as they are today.

- **RED cases:**
  1. The scope is "All rooms on this floor" when the active surface is the floor or ceiling of this room's story, and "This room" for every other active surface and for none. "Surface" shows "Ceiling" when the active surface is a `ceiling` or `room-ceiling` on this story, else "Floor".
  2. Each switch keeps the choice of the other. The four choices make these the active surface: the room's floor, the room's ceiling, the story's floor, the story's ceiling. A reference to the room holds its record id when it has one.
  3. A color pick in "This room" dispatches one `paint/assign` with a room key and `params.room`. In "All rooms on this floor" the key is `floor:<floorId>` and there is no `room`.
  4. The active surface names this room by an id it no longer has: a color pick still goes to `props.room`.
  5. The line of text:

     | Scope and state                                | Text                                                  |
     | ---------------------------------------------- | ----------------------------------------------------- |
     | This room, no finish of its own on the surface | This room uses the finish of all rooms on this floor. |
     | This room, own finish, floor                   | This room has its own floor finish.                   |
     | This room, own finish, ceiling                 | This room has its own ceiling finish.                 |
     | All rooms on this floor                        | Rooms with their own finish keep it.                  |

  6. A room that follows its story shows the story's color as chosen, and a click on that color dispatches nothing.
  7. "Floor pattern" shows for the floor in both scopes and for the ceiling in neither. The image textures show for all four choices.
  8. "Under this light" shows when the sample names the room's surface that is shown, and not in the scope of all rooms.
  9. On a story with two rooms the inspector shows the controls and no note.

- **Sweeps and fixtures in the same step:** `editor/elements/room/room-inspector.test.tsx` (lines 118 to 123 and 143), `room-inspector.stories.tsx` (line 85), `editor/shell/inspector-sections.test.tsx` (line 76), `editor/shell/inspector-selection.test.tsx` (lines 93 to 118). Delete the tests of `SHARED_HINT` and of the note. The label is now "Finish", which is also the legend of the sheen picker, so query it by role or class where both show.
- **Stories:** `Default` (no finish anywhere), `RoomWithItsOwnFloorFinish`, `RoomThatFollowsTheStory` (the story has a color), `AllRooms`, `CeilingOfTheRoom`. The play function of `Default` clicks through both switches.
- **Implementer may touch:** `editor/plan/room-finish-section.tsx`, `editor/plan/use-room-finish-target.ts` (new, a hook that gives the scope, the kind, the edited reference, and the two setters), `editor/elements/room/room-inspector.tsx` (`roomsSharingFloor` is deleted; pass the node, `resolveSurfacePaint`, and `ownSurfacePaint`).
- **GREEN approach:** scope and kind are read from the active surface at each render, and the edited reference is always built from `props.room`, never taken from the active surface. `Segmented` gets `wrap`, as in the roof section. The two switches are private components of the section file.
- **Commits:** `test: choose between this room and all rooms in the finish section`, `feat: finish one room or every room of its story from the inspector`.
- [ ] RED, GREEN, BLUE

### Cycle 9: the inspector of a room stays mounted when the room's id changes

- **Behavior:** the first name, the first finish, and their undo leave the inspector of the selected room in place, with its search text, its filtered chips, and the focus. Another selected element still gets a fresh inspector.
- **Kind:** red-green-blue. Hard. It comes after Cycle 8 because until then a color pick goes to the story and changes no id.
- **Test file:** `editor/shell/inspector-room-id-change.test.tsx` (new).
- **Public signatures:** `renderInspectorOn(project)` (exists); `isSameElementAfterChange` from Cycle 5; and

  ```ts
  // editor/shell/use-inspector-key.ts (new)
  /** A key that changes when another element is selected, and not when the selected room gets another id. */
  export function useInspectorKey(element: ElementRef | undefined, graph: SceneGraph): number
  ```

- **RED cases**, on `twoRoomProject()` with the left room selected and no record. Pick chips with `userEvent`, which moves the focus and blurs as a browser does:
  1. Type "blue" in "Search colors" and click a chip: the search input is the same element and still holds "blue", the same chips are listed, and the clicked chip has the focus. The paint has one `room-floor:` key.
  2. Type a name, then click a chip without Enter: after that one click the project holds one room record with the name and one `room-floor:` entry with the color.
  3. Type in "Search colors", click a chip, and call `undo()`: the input is the same element with the same text. The same after `redo()`.
  4. After the first color, add a wall with `addWall` that divides the room, so that the record stays with other wall faces: the "Search colors" input is the same element. Assert first that the id of the selected room did not change.
  5. Type in "Search colors" and select the right room: the input is a new element with no text.
  6. Type a name and press Enter, then `undo()`: "Name" shows the name and then nothing.

  Cases 4 to 6 pass before the change. They hold the edges of the rule, so keep them in the same `test:` commit as cases 1 to 3, which fail.

- **Sweeps and fixtures in the same step:** none. In a trial of this change, every other test below `editor/shell`, `editor/elements/room`, and the room files of `editor/plan` stayed green.
- **Implementer may touch:** `editor/shell/inspector.tsx`, `editor/shell/use-inspector-key.ts` (new).
- **GREEN approach:** the hook keeps the last element, the last graph, and a number in state, and compares during the render as `editor/elements/use-following-text.ts` does. When `isSameElementAfterChange` holds, the number stays; else it goes up by one. It takes the new graph at each change, so the next comparison starts from there. Call it in `EntrySection` before the early return. A number cannot give two rooms the same key, which a kept `elementKey` could. The name, ceiling height, and sub-purpose editors have keys of their own that hold the room id, so they still take new values.
- **Commits:** `test: keep the inspector in place when the selected room gets another id`, `feat: keep the inspector of a room mounted through its first name and finish`.
- [ ] RED, GREEN, BLUE

### Cycle 10: a room goes back to the finish of its story and stays selected

- **Behavior:** the button of decision 6, and the section over a live session.
- **Kind:** red-green-blue.
- **Test files:** `editor/plan/room-finish-section-clear.test.tsx` (new), `editor/elements/room/room-inspector-finish.test.tsx` (new), `editor/plan/room-finish-section.stories.tsx`.
- **Public signatures:** as in Cycle 8. The button is named "Same as all rooms" and is the last control of the section.
- **RED cases for the section:**
  1. In "This room", with a finish of its own on the shown surface, a click on the button dispatches one `paint/clear` whose params are `{ key: 'room-floor:<record id>', roomRecordId: '<record id>' }`; for the ceiling, the ceiling key.
  2. The button is absent in "All rooms on this floor", for a room that follows its story, and for the ceiling of a room that has only a floor finish.
- **RED cases over a session** of `twoRoomProject()`, with the inspector, the selection, and a component that calls `useEntitySurfaceBridge()` as the shell does:
  1. The left room (no record) is selected and a color is picked: "This room" is still chosen, the color is shown as chosen, and `roomRecords` has one record. A second pick, on a chip that was on screen at the first one, changes the same entry and adds no record (review focus 4). The right room still shows nothing.
  2. "Ceiling" is chosen first: after the first color "Ceiling" is still chosen, and `paint` has one `room-ceiling:` key.
  3. "All rooms on this floor" is chosen, the room gets its first name, and a color is picked: the entry is `floor:g`, and the room has no finish of its own.
  4. After "Same as all rooms" the section shows the same room and the color of the story, the button is gone, and `roomRecords` holds no record. One `undo()` brings the finish and the button back.
  5. `undo()` after the first color leaves the room selected and "This room" chosen.
- **Sweeps and fixtures in the same step:** `editor/shell/inspector-test-support.tsx` may gain an option that mounts the paint target hook and may return the surface selection store; its present callers do not change.
- **Stories:** `RoomWithItsOwnFloorFinish` clicks the button and expects one dispatch, as the roof story does.
- **Implementer may touch:** `editor/plan/room-finish-section.tsx`, `editor/plan/use-room-finish-target.ts`.
- **GREEN approach:** `<Button onClick={() => dispatch(clearSurfacePaint(ref))}>`, shown when the scope is the room and `ownTreatmentFor(ref)` is defined. The session cases need no code beyond Cycle 5 (the paint target) and Cycle 9 (the inspector stays mounted). If one fails, stop and report.
- **Commits:** `test: return a room to the finish of its story and keep it selected`, `feat: remove a room's own finish from the inspector`.
- [ ] RED, GREEN, BLUE

## Part C: the harness

### Cycle 11: a harness scene with one finished room

- **Behavior:** `?fixture=scene-harness&scene=adjacent-rooms-finishes&paint=room-finishes` draws the two adjacent rooms from above, the left one with a floor of its own.
- **Kind:** red-green-blue.
- **Test files:** `bridge/react/adjacent-rooms-fixture.test.ts` (added cases), `app/harness-room-finishes.test.ts` (new; `app/harness-paint.test.ts` is full).
- **Public signatures:**

  ```ts
  // bridge/react/adjacent-rooms-fixture.ts
  export function buildAdjacentRoomsFinishesFixture(): SceneGraph
  export const ADJACENT_ROOMS_FINISHES_CAMERA_POSE: CameraPose
  // existing
  HARNESS_FIXTURES['adjacent-rooms-finishes']
  resolveHarnessCameraPose(scene: HarnessScene): CameraPose | undefined
  resolveHarnessScene(param: string | undefined): HarnessScene | undefined
  resolveHarnessPaint(param: string | null): Record<string, SurfaceTreatment> | undefined
  ```

- **RED cases:**
  1. The new fixture has two rooms on floor `demo`. The left one has `recordId` `left-room`, and the right one has none. Its walls and openings equal those of `buildAdjacentRoomsFixture()`, whose rooms still have no record.
  2. `resolveHarnessScene('adjacent-rooms-finishes')` gives that name, and the camera pose of the scene is the new constant: over the wall tops, looking down at the shared wall.
  3. `resolveHarnessPaint('room-finishes')` equals two entries: `floor:demo` `#cc6633` and `room-floor:left-room` `#3f6f9f`, both matte. With the graph of the fixture, the left room shows the second and the right room the first (`resolveSurfacePaint`).
- **Sweeps and fixtures in the same step:** none expected. Sweeps over `HARNESS_FIXTURES` (`harness-fixtures.test.ts`, `porch-ghost-harness-fixtures.test.ts`, `tests/cross-layer/same-scene.test.ts`, `tests/cross-layer/porch-in-the-scene.test.ts`) take the new scene by themselves.
- **Implementer may touch:** `bridge/react/adjacent-rooms-fixture.ts`, `bridge/react/harness-fixtures.ts`, `bridge/react/scene-harness-camera-pose.ts`, `app/harness-environment.ts` (`HARNESS_GEOMETRY_SCENE_KEYS` and its comment), `app/harness-paint.ts` (`NAMED_PAINT_STORES` and the comment of `resolveHarnessPaint`).
- **GREEN approach:** the adjacent rooms project plus one room record `{ id: 'left-room', floorId: 'demo', boundary }`, with the walls `south-left`, `shared`, `north-left`, and `west` in the boundary. Pose: position (4000, 9500, 500), target (4000, 0, -1500), near 100, far 40000. It is steep enough that the south wall hides about 0.2 m of the floor.
- **Commits:** `test: describe a harness scene with one finished room`, `feat: add a harness scene with one finished room`.
- [ ] RED, GREEN, BLUE

---

## After the cycles

The coordinator does this part. `test(e2e):` and `docs:` commits are outside the commit-sequence audit.

### Join with the branches beside this one

- [ ] Bring in the rest of `feat/finish-one-room` (the format cycles and ADR-0298) before the pictures.
- [ ] Two other branches change files of this plan. The porch finishes branch edits `patternFamilyFor`, `PATTERN_LEGENDS`, and `paintTargetForSelection`; the pattern swatches branch edits `pattern-picker.tsx`. All of these are separate rows or branches: keep both sides. The swatches then show in the room section with no edit.
- [ ] After each merge, run `engine`, `bridge/react`, and `tests/cross-layer` again: a new test may name a slab or a ceiling by the kinds `floor` and `ceiling` (the wall tops branch adds scene tests).

### Pictures

- [ ] New scene baseline `scene-adjacent-rooms-finishes-webgl` (darwin and linux): one case in `e2e/tests/scene-visual-regression.spec.ts` beside the adjacent rooms case, with `captureShell(page, '&scene=adjacent-rooms-finishes&paint=room-finishes', 'scene-adjacent-rooms-finishes-webgl.png')`. Look at the picture: two floor colors that meet at the shared wall and in the doorway, and no ceiling in the way. If the pose does not show that, correct the pose in a `fix:` cycle, not the ceilings.
- [ ] Expected not to move: every other scene baseline, `scene-adjacent-rooms-webgl` and `scene-shell-painted-webgl` among them, the story joint pictures, the image texture pictures, the finish contrast and color accuracy gates, and the live view pictures. A picture that moves must be explained before it is committed.
- [ ] Story baselines, linux only, from the refresh workflow on the pushed branch. Moved: `editor-roomfinishsection--default`, `editor-elements-roominspector--default`. New: the four other stories of Cycle 8. Look at the line of text in each: at inspector width the longest one may take two lines and the others one. If the chips then move on the first pick, shorten the longest text in a cycle of its own.
- [ ] Commit as `test(e2e): capture two rooms with different floor finishes` and `test(e2e): refresh the story pictures of the room finish section`.

### Journeys

- [ ] New `e2e/tests/journeys/finish-one-room.spec.ts`, "finishes one room and leaves its neighbor alone", with a `required` entry `finish-one-room` in `e2e/journey-coverage.json`:
  1. draw two rooms that share a wall, select the first, and pick a floor color: the plan pixel in the first room (away from its label) changes, and the one in the second does not;
  2. choose "Ceiling" and pick a color; choose "All rooms on this floor" and "Floor" and pick another: only the second room changes in the plan;
  3. draw a wall that ends on an outer wall of the first room from outside: the first room keeps its color;
  4. reload: both colors are there, and the first room selected again shows "This room has its own floor finish.";
  5. "Same as all rooms", then one undo.

  A second test in the same file opens the split view, clicks the slab of the second room, and expects "This room" and "Floor" chosen for that room. It follows the skip rule of the live view specs.

- [ ] Run `image-texture-finish.spec.ts` without an edit: it finishes the floor of the one room of a plan, which now goes to the room and not to the story. The `edit-color` and `perceived-color-readout` journeys paint walls and are not affected.
- [ ] Commit as `test(e2e): finish one room and leave its neighbor alone`. Read the CI log for the word "flaky" before the merge.

### Documents

- [ ] ADR-0056 and ADR-0224 each get a dated note that points to ADR-0308, after the notes that ADR-0298 brings are in, so the two branches do not edit the same lines. Add ADR-0298 to `related` of ADR-0308 then. Run `pnpm knowledge:index`.
- [ ] No user guide describes the section today, so there is none to change.

### The whole check

- [ ] `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build`, `pnpm schema:check` (no change expected), `pnpm rgb:audit --range <base of this branch>..HEAD`, `pnpm integration:audit`, then `scene-webgl`, `chromium`, and the story run, one Playwright run at a time.

## Defaults taken, for review

1. "Ceiling" carries over when the next room of the same story is selected (decision 4). The old sketch went back to the floor there. Today the ceiling carries over, and it helps when all ceilings of a story are done in a row.
2. The scope of all rooms lasts while the same room stays selected, also when its first name gives it a new id (decision 5). The old sketch did not cover this: the next color would have gone to the one room without notice.
3. The line of text is always there, with a third text for a room that has its own finish (decision 6).
4. `surfaceRefsByRole` stays as it is (decision 7), against the wording of the issue.
5. A pick of the finish a room already shows stores nothing. There is no control that fixes a room to the present finish of the story.
6. The inspector stays mounted when the room's id changes (decision 8). The name, ceiling height, and sub-purpose fields keep the room id in their own keys, so they are still built again then. A press of Tab after the first name of a room therefore still loses the focus, and so does a click into "Sub-purpose". That is so today, for a room without a record, and this plan does not change it.
7. The harness scene has a floor finish only, because its camera cannot see a ceiling. The ceilings are covered by the engine tests of Cycle 2.
