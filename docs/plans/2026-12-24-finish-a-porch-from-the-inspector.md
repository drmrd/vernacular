# Finish a Porch from the Inspector Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review` with `pnpm green:proof --commit HEAD` in the background, then `/refactor` or an empty marker commit.

**Goal:** A selected porch shows a Finish section. It gives the deck, the steps, the columns, the piers, the railing, the trim, the ceiling, the roof, and each roof plane its own finish. The finish draws in the 3D view, tints the deck in the plan, and is there after a save and a reload (issue #1615).

**Architecture:** The five porch surface kinds, their paint keys, the commands, the removal rules, and the 3D materials exist. This work adds the way in: the click rule, the paint target of a selected porch, the pattern families, one core function that lists the surfaces a porch draws, and the section. It also turns the deck pattern square to the house, and gives plan primitives an optional finish that the plan canvas resolves to a tint.

**Tech Stack:** TypeScript, Vitest, React, Three.js (engine only), Playwright, Storybook.

**Design:** `docs/knowledge/decisions/ADR-0301-a-porch-takes-a-finish-for-each-part-and-its-roof-is-one-of-them.md`. "Decision N" below means its numbered decisions.

## Global Constraints

- `core/` imports no React and no Three.js; `engine/` is the only Three.js importer. All changes go through `dispatch(command)`.
- No schema change. `paint` is a map with free keys, and the porch keys are already in use. Do not touch a schema folder or the revision.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers.
- No em-dashes in new text; US spelling; no names of other planner products; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no trailers. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand. Never run `git stash`. Node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`).
- `refactor:` commits never edit test bodies. A test fix from review lands as `test:`.
- Do not touch `editor/plan/plan-scene.ts`, `editor/plan/plan-view.tsx`, or `editor/plan/use-surface-paint-layer.ts`; another branch changes them. Use `PatternPicker` as it is, apart from its legend map; another branch adds swatches to it.
- ADR number: only ADR-0301.

## What was checked against the code (2026-12-24)

A throwaway build of the whole feature (not committed) ran against nine sample porches.

| Claim                                                            | Result                                                                                                                   |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| The 3D view draws a finish on each porch surface                 | True. A paint map with eight colors, saved, loaded, and derived again, put the right color on every surface of the porch |
| A roof plane without its own finish takes the whole porch roof's | True (`surfaceDrawnAs`)                                                                                                  |
| Removing a porch drops its keys, and undo restores them          | True, and already tested (`core/paint/porch-paint-keys.ts`)                                                              |
| A 3D click on a porch gives a paint target                       | It does, and then `paintTargetForSelection` clears it, since a porch falls to `{ kind: 'clear' }`                        |
| The planes of the scene node come in outline order               | False. On a wrap-around porch they come as south, east-end, west, north-end. The list must sort them                     |
| A plan with a porch finish shows it                              | False. Two specs promise a deck tint; it was assigned to #1272, which closed without it                                  |
| The boards of a deck pattern run out from the house              | False. They run along plan x, which is parallel to a front that faces south                                              |

Changing the product code broke only these existing tests, each named in its cycle: the family sweep in `core/registries/surface-patterns.test.ts`, one case of `engine/scene/porch-deck-builder.test.ts`, and one case of `core/scene/porch-plan-primitives.test.ts`. That run was stopped before it finished, and long user-event tests timed out on a loaded machine, so run the scoped tests again in each cycle.

## Places left for parallel work

- **Gutter lining of a porch roof (#1745).** The lining is one more entry at the end of `roofParts` (cycle 4), one more kind in `wholeSurfaceOf` (cycle 1), and one more case in `clearFinishLabel` ("Same as the liner", cycle 6). The lining does not fall back to the roof's finish, so it stays out of the `isPlane` check of cycle 6. Do not add any of them here.
- **Deck, steps, and stoop materials (#1334).** The material choice belongs in the Deck fields and on each flight, above the Finish section, and in `PORCH_PART_ROLES` in the engine. The finish covers whatever material is under it. Do not add a material field here.

## Review Focus

1. The list shows only what the porch draws. A stoop with no roof has no Ceiling and no Roof button, and an active surface the porch no longer draws shows as Deck.
2. The click rule reads the active surface, so a porch that was selected by its deck still gives the whole roof on the first roof click (cycle 1).
3. A porch id that starts with another porch's id never matches (cycle 3).
4. Unpainted porches look the same in both views. No existing scene baseline moves.

---

## Part A: the target

### Cycle 1: The first click on a porch roof targets the whole roof

- **Behavior (decision 1):** `wholeSurfaceOf` maps every plane of a porch roof, and its roof deck, to the whole porch roof. In 3D a click targets the exact surface only when the element is already selected and the active surface is absent or belongs to the same whole as the picked one. In every other case it targets `wholeSurfaceOf(picked)`.
- **Public signatures (exist):**
  - `wholeSurfaceOf(ref: SurfaceRef): SurfaceRef` from `core`.
  - `commitSelectionAt(event: PointerEvent, deps): void` from `bridge/react/scene-selection.tsx`; `deps.surfaceSelection` has `getActiveSurface(): SurfaceRef | null` and `select(ref)`.
  - Refs: `{ kind: 'porch-roof', porchId, edgeId?, tier? }`, `{ kind: 'porch-roof-deck', porchId }`, `{ kind: 'porch-floor' | 'porch-ceiling', porchId }`, `{ kind: 'porch-part', porchId, part }`.
- **Test files:** `core/paint/whole-surface.test.ts` (extend); new `bridge/react/scene-selection-porch.test.ts` (copy the setup of `scene-selection-roof.test.ts`; build the node with `samplePorchNode` from `engine/scene/porch-node-test-support.ts` or `porchSceneNode` from core).
- **RED cases:**
  - core: a lower plane, an upper plane, and the roof deck of porch `p1` give `{ kind: 'porch-roof', porchId: 'p1' }` with no `edgeId` and no `tier`; the floor, the ceiling, and each of the five parts come back unchanged.
  - click: porch not selected, click on the south roof plane, target is the whole roof, and the porch is selected.
  - click: porch selected with its deck active, click on the south roof plane, target is the whole roof.
  - click: porch selected with the whole roof active, click on the south roof plane, target is that plane.
  - click: porch selected with the south plane active, click on the east plane, target is the east plane.
  - click: porch not selected, click on the deck, target is `porch-floor`.
- **Sweeps and fixtures:** none. `scene-selection-roof.test.ts` selects a roof with no active surface and must stay green, which is why an absent active surface keeps today's rule.
- **Implementer may touch:** `core/paint/whole-surface.ts`, `bridge/react/scene-selection.tsx`.
- **GREEN approach:** add the two kinds to `wholeSurfaceOf`. In `paintTargetFor`, compare `surfaceKey(wholeSurfaceOf(active))` with `surfaceKey(wholeSurfaceOf(surface))`. Pass the deps object to stay within three parameters, and update the comment over the function.
- **Commits:** `test: a first click on a porch roof targets the whole roof` / `feat: target the whole porch roof on the first click and one plane on the next`
- [ ] RED, GREEN, BLUE

### Cycle 2: A porch deck takes floor patterns and a porch roof takes roofing

- **Behavior (decision 5):** `patternFamilyFor` gives the floor patterns for `porch-floor` and the roofing patterns for `porch-roof` and `porch-roof-deck`. `PatternPicker` shows them under the legends "Deck pattern" and "Roofing". `porch-ceiling` and `porch-part` have no family, and the picker draws nothing for them.
- **Public signatures (exist):** `patternFamilyFor(surfaceKind: SurfaceRef['kind']): Registry<SurfacePattern> | undefined`; `<PatternPicker surface patternId dispatch />`.
- **Test files:** `core/registries/surface-patterns.test.ts`, `editor/paint/pattern-picker.test.tsx`.
- **RED cases:** the family of each of the three kinds is the same registry as that of `floor` or `roof-plane`; the picker on a porch deck shows the group "Deck pattern" with the floor patterns, and choosing one dispatches `assignSurfaceTreatment` on the `porch-floor` ref; the picker on a porch roof plane and on its roof deck shows the group "Roofing"; the picker on the ceiling and on the columns renders nothing.
- **Sweeps and fixtures (same RED step):** in `surface-patterns.test.ts`, take `porch-floor`, `porch-roof`, and `porch-roof-deck` out of the list of kinds with no family. `porch-ceiling` and `porch-part` stay in it.
- **Implementer may touch:** `core/registries/surface-patterns.ts`, `editor/paint/pattern-picker.tsx` (the legend map only), `editor/paint/pattern-picker.stories.tsx` (one PorchDeck story).
- **GREEN approach:** two conditions and three map entries. If the condition grows past two kinds, use a map from kind to family.
- **Commits:** `test: a porch deck offers floor patterns and a porch roof offers roofing` / `feat: offer floor patterns for a porch deck and roofing for a porch roof`
- [ ] RED, GREEN, BLUE

### Cycle 3: Selecting a porch targets its deck and keeps a part chosen in 3D

- **Behavior (decision 2):** for one selected porch, `paintTargetForSelection` keeps an active surface that belongs to that porch, whatever its kind, and else selects the deck.
- **Public signature (exists):** `paintTargetForSelection(selectedIds: ReadonlySet<string>, active: SurfaceRef | null, rooms: readonly RoomSceneNode[]): PaintTargetChange`, where the change is `{ kind: 'keep' }`, `{ kind: 'clear' }`, or `{ kind: 'select', surface }`. The entity id of a porch is `` `${PORCH_NODE_PREFIX}${porchId}` ``, with the prefix exported from `core`.
- **Test file:** `editor/paint/entity-surface.test.ts` (follow its roof and chimney blocks).
- **RED cases:** no active surface gives `select` with `{ kind: 'porch-floor', porchId }`; each of the five kinds on this porch gives `keep` (whole roof, one plane, an upper plane, roof deck, ceiling, floor, each part); a surface of another porch gives `select`; ids `p1` and `p10` do not match each other; a wall face and a house roof plane give `select`; two selected porches give what two selected roofs give.
- **Sweeps and fixtures:** any case in the same file that uses a porch as its example of an entity with no paint target. Use an underlay there instead.
- **Implementer may touch:** `editor/paint/entity-surface.ts`.
- **GREEN approach:** a `porchPaintTarget` beside `chimneyPaintTarget`, through `keepOwnOrSelect`. All porch refs, and no others, carry `porchId`.
- **Commits:** `test: a selected porch targets its deck and keeps a part chosen in the 3D view` / `feat: give a selected porch a paint target`
- [ ] RED, GREEN, BLUE

## Part B: the section

### Cycle 4: The list of surfaces that a porch draws

- **Behavior (decision 3):** one core function reads a porch and its scene node and lists the surfaces the porch draws now.
- **Public signatures (new, exported from `core`):**

  ```ts
  export interface PorchFinishSurfaces {
    /** Deck, steps, columns, piers, railing, trim, ceiling, whole roof: those that are drawn. */
    parts: readonly PorchSurfaceRef[]
    /** The whole roof, the lower planes in outline order, the upper planes in outline order, the roof deck. Empty with no roof. */
    roofParts: readonly PorchSurfaceRef[]
  }
  export function porchFinishSurfaces(porch: Porch, node: PorchSceneNode): PorchFinishSurfaces
  export function isPorchSceneNode(node: ElementSceneNode): node is PorchSceneNode
  ```

- **Test file:** new `core/scene/porch-finish-surfaces.test.ts`. Build nodes with `porchSceneNode(porch, { floor, gradeElevation })`; samples are in `core/porch/porch-samples-test-support.ts` (`samplePorch`, `clockwiseForm`, `porchWithoutSupports`, `porchWithoutRailing`, `porchWithoutRoof`) and `core/porch/porch-inside-corner-samples-test-support.ts` (`wrapAroundPorch`, `entryBayPorch`).
- **RED cases** (compare lists of `surfaceKey`):
  - `samplePorch()`: parts are floor, steps, columns, piers, railing, trim, ceiling, roof, in that order; roof parts are whole, south, east, west.
  - `clockwiseForm(samplePorch())` gives the same two lists.
  - no supports drops columns and piers; no railing drops railing; no roof drops ceiling and roof, and `roofParts` is empty.
  - no steps drops steps, and so does a flight with no tread (grade at the deck).
  - upper pitch 0.25: whole, south, east, west, then south, east, west with `tier: 1`. Upper pitch 0: whole, the three lower planes, then `porch-roof-deck`.
  - `wrapAroundPorch()`: south, east-end, north-end, west, although the node holds them in another order; a plane drawn in several pieces is listed once.
  - `entryBayPorch()`: front-west, bay-west, bay-front, bay-east, east-end, west-end.
  - `isPorchSceneNode` is true for a porch node and false for a roof node.
- **Sweeps and fixtures:** none.
- **Implementer may touch:** new `core/scene/porch-finish-surfaces.ts`, `core/index.ts`. May read `core/porch/porch-winding.ts` (`woundStoredPorch`).
- **GREEN approach:** one predicate per part on the node (`deck`, `flights.some((flight) => flight.treads.length > 0)`, `columns`, `piers`, `railings`, `deck` for trim, `ceiling`, `roof`). Sort planes by deck last, then tier, then the index of the edge in the wound outline. Use a comparator and not one weighted number.
- **Commits:** `test: a porch lists the surfaces it draws, with its roof planes in outline order` / `feat: list the surfaces of a porch that can take a finish`
- [ ] RED, GREEN, BLUE

### Cycle 5: The Finish section gives each part of a porch its own finish

- **Behavior (decisions 3, 5, 6):** the section shows "Applies to" with one button for each drawn part, and the controls for the chosen part.
- **Public signature (new):**

  ```tsx
  // editor/elements/porch/porch-finish-section.tsx
  interface PorchFinishSectionProps {
    porch: Porch
    node: PorchSceneNode
    /** The north bearing of the site in radians. Used from cycle 6 on. */
    northBearing?: number | undefined
    treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined
    recent: Color[]
    dispatch: (command: ProjectCommand) => void
  }
  export function PorchFinishSection(props: PorchFinishSectionProps): ReactElement | null
  ```

  Labels: Deck, Steps, Columns, Piers, Railing, Trim, Ceiling, Roof.

- **Test file:** new `editor/elements/porch/porch-finish-section.test.tsx` (follow `editor/elements/roof/roof-finish-section.test.tsx`).
- **RED cases:** the section has the label "Finish" and the group "Applies to" with the eight buttons in order for the sample porch; a stoop shows Deck, Steps, Trim; with no active surface, or an active surface of another element, Deck is pressed; an active `porch-part` columns ref presses Columns; an active roof plane presses Roof; pressing Railing makes that ref the active surface and dispatches nothing; a color swatch with Columns chosen dispatches one `assignSurfaceTreatment` on the columns ref; an active part the porch no longer draws shows Deck; the floor pattern group shows for Deck and no pattern group shows for Trim; the sheen group "Finish" shows when the part has a solid color and not when it has a pattern or nothing.
- **Sweeps and fixtures:** new `editor/elements/porch/porch-finish-section.stories.tsx` in the same RED step (the story coverage check asks for one): SamplePorch, Stoop, PaintedColumns.
- **Implementer may touch:** the new component file, `editor/plan/finish-section.css` only if the section cannot use it as it is (it should).
- **GREEN approach:** copy the shape of `RoofFinishSection`: `section.finish-section`, `SectionLabel`, `Segmented label="Applies to" wrap`, `ColorPicker`, then `FinishPicker` for a solid treatment, then `PatternPicker`. The chosen part is the one whose key equals that of `wholeSurfaceOf(active)`, else the first. Return null when `parts` is empty. The group label "Finish" of the sheen picker is the one walls and rooms use.
- **Commits:** `test: the Finish section of a porch gives each part its own finish` / `feat: add the Finish section of a porch`
- [ ] RED, GREEN, BLUE

### Cycle 6: One plane of a porch roof can differ from the roof

- **Behavior (decisions 3, 4):** while Roof is chosen, a second group "Roof plane" lists Whole roof, each plane by compass side, and the roof deck. A plane with no finish of its own shows the roof's. "Same as the roof" clears a plane's own finish.
- **Public signatures (new):**

  ```ts
  // editor/elements/porch/porch-roof-side-names.ts, beside porchRoofSideNames
  /** "South plane", or "South plane 2" where two sides face one way, by the edge id of the plane. */
  export function porchRoofPlaneNames(
    porch: Porch,
    northBearing?: number,
  ): ReadonlyMap<string, string>
  ```

  Labels: "Whole roof"; "South plane" on a plain roof; "South plane (lower)" and "South plane (upper)" on a roof with a profile; "Roof deck".

- **Test files:** new `editor/elements/porch/porch-finish-section-roof.test.tsx`; `editor/elements/porch/porch-roof-side-names.test.ts` (extend or create).
- **RED cases:** no "Roof plane" group while Deck is chosen; Roof chosen shows Whole roof pressed and South plane, East plane, West plane; a north bearing of a quarter turn renames them as it renames the edges; a profile adds the upper planes, and a top pitch of 0 adds Roof deck; two sides that face one way are numbered, and a gable side keeps its number although it has no plane, so plane numbers match edge numbers; pressing East plane sets that ref active, and Roof stays pressed in "Applies to"; a plane with no finish shows the roof's color as pressed and has no "Same as the roof" button; with its own finish the button shows and dispatches `clearSurfacePaint` on that plane; Whole roof never shows the button; an active plane whose side is now a gable shows Whole roof.
- **Sweeps and fixtures:** add the story MansardRoof to the stories file.
- **Implementer may touch:** `porch-finish-section.tsx`, `porch-roof-side-names.ts`, a new `porch-finish-options.ts` for the labels and options if the component file grows.
- **GREEN approach:** options from `roofParts`. Selected option by `surfaceKey(active)`, else the whole roof. The shown treatment is the surface's own. Only a plane or the roof deck falls back to the finish of the whole roof, through an `isPlane` check like the one in `roof-finish-section.tsx`: true for `porch-roof` with an `edgeId` and for `porch-roof-deck`. Do not use `wholeSurfaceOf` for the fallback, because it also covers surfaces that do not take the roof's finish. Keep the clear label in one function, `clearFinishLabel`, so another roof surface can add its own label.
- **Commits:** `test: a plane of a porch roof can take its own finish and go back to the roof` / `feat: give each plane of a porch roof its own finish`
- [ ] RED, GREEN, BLUE

### Cycle 7: The porch inspector ends with the Finish section

- **Behavior (decision 3):** the inspector of a selected porch shows the section last, and a choice in it is one undo step.
- **Public signature (exists):** `<PorchInspector {...ElementInspectorProps} />`; the tests use `renderPorch(porch, options, dispatch)` from `porch-inspector-test-support.tsx`, which returns `{ session }`.
- **Test file:** new `editor/elements/porch/porch-inspector-finish.test.tsx` (follow `editor/elements/chimney/chimney-inspector-finish.test.tsx`).
- **RED cases:** the section stands after the area line; choosing Columns and a color stores a solid treatment under `porch-part:porch-sample:columns` and nothing else; undo removes it and leaves the porch; a plane name follows the site's north bearing; a supports group turned off takes Columns out of the list, and the stored finish stays in the project.
- **Sweeps and fixtures:** run every `editor/elements/porch/*.test.tsx`. Tests that query all buttons or a color by name may now find more than one match; narrow those queries to their group in the RED step.
- **Implementer may touch:** `editor/elements/porch/porch-inspector.tsx`.
- **GREEN approach:** `hostedPorch` also returns the node. Pass the node (behind `isPorchSceneNode`) and the project to the body, and render `PorchFinishSection` after the area with `resolveSurfacePaint(project, ref)` and `recent={[]}`, as the roof inspector does. The file is near its limits, so keep new logic out of it.
- **Commits:** `test: the porch inspector ends with the Finish section` / `feat: finish a porch from its inspector`
- [ ] RED, GREEN, BLUE

## Part C: how a finish draws

### Cycle 8: Deck boards run out from the house

- **Behavior (decision 7):** the pattern of a porch deck is turned so that its first axis, the way the boards run, is square to the first attached edge. One direction covers the whole deck, on a wrap-around porch too. A rotation in the finish adds to it.
- **Public signatures (exist):** `buildPorchDeck(node: PorchSceneNode, materials: MaterialProvider): THREE.Group`; `node.axis` is the unit plan direction of the first attached edge, or of the first edge when none is attached; `planSurfaceUvs(positions, 'up', placement)`, `SurfaceImagePlacement { tileSize, rotationDeg, floorElevation }`.
- **Test file:** `engine/scene/porch-deck-builder.test.ts`.
- **RED cases** (state them as directions, so the sign of the turn is free): for two points of the top face that differ by `d` along the axis, `u` is equal and `v` differs by `d / tileSize.height` in size; for two that differ by `d` square to the axis, `v` is equal and `u` differs by `d / tileSize.width` in size. Run both for the sample porch (house to the north), for a node with the axis `{ x: 0, y: 1 }`, and for one at 30 degrees. With `rotationDeg: 90` in the placement the two directions change places. The sides and aprons keep the coordinates of a wall face.
- **Sweeps and fixtures (same RED step):** replace the case "writes the texture coordinates of the top face as those of a floor facing up", which expects the unturned coordinates.
- **Implementer may touch:** `engine/scene/porch-deck-builder.ts`.
- **GREEN approach:** with rotation `t`, the first axis of `planSurfaceUv` facing up is `(cos t, -sin t)` in the plan. It has to be `(axis.y, -axis.x)`, so `t = atan2(axis.x, axis.y)`. Add it in degrees to `placement.rotationDeg`.
- **Commits:** `test: the boards of a porch deck run out from the house` / `feat: turn the pattern of a porch deck square to the house`
- [ ] RED, GREEN, BLUE

### Cycle 9 (pin): A porch finish is there after a save and a reload

- **Behavior:** the pieces work together. This is one `test:` commit that passes at once, with no product code. If it fails, stop and report the defect.
- **Test file:** new `bridge/react/porch-finish-acceptance.test.ts` (follow `bridge/react/roof-finish-acceptance.test.ts`: `sceneOnce`, `centerClick`, `pickIn`, `stubCanvas`, `encodeDocument`, `decodeDocument`).
- **Cases:** click the roof of an unselected porch and give the target a roofing pattern; click a column and give the target a color; encode, decode, derive, and build again. Every roof plane carries the pattern, the columns carry the color, and the deck has no finish. Then give the south plane its own color: that plane changes, and the others keep the roof's pattern after another round trip.
- **Commit:** `test: a porch finish draws again after a save and a reload`
- [ ] Pin

### Cycle 10: The plan tints a finished deck

- **Behavior (decision 8):** the deck of a porch in the plan is filled with the tint of its finish, and with the surface fill when it has none.
- **Public signatures:**

  ```ts
  // core/elements/plan-primitive.ts: two optional fields on PlanPrimitive
  /** The surface whose finish tints the fill. */
  finish?: SurfaceRef
  /** The color to fill with, in place of the ink, as '#rrggbb'. */
  tint?: string

  // core/elements/finish-tints.ts, exported from core
  /** Gives each primitive whose surface is painted the tint of that finish. Returns `placed` itself when none is. */
  export function withFinishTints(
    placed: readonly PlacedPlanPrimitive[],
    paint: Project['paint'],
  ): readonly PlacedPlanPrimitive[]
  ```

  Existing: `useElementPrimitives(kinds)`, `useProjectPaint()` from bridge, `drawPlanPrimitives` from `editor/plan/draw-plan-primitives.ts`, `surfaceTintHex(treatment)` from core.

- **Test files:** new `core/elements/finish-tints.test.ts`; `core/scene/porch-plan-primitives.test.ts`; `editor/plan/draw-plan-primitives.test.ts`; `editor/plan/use-element-primitives.test.tsx`.
- **RED cases:** a solid finish gives its color, and a pattern gives its base color, as `surfaceTintHex` does; an unpainted surface and a primitive with no `finish` stay the same object; no paint, or paint on other surfaces only, returns the same array; the deck primitive carries `finish: { kind: 'porch-floor', porchId }` and no other porch primitive has one; a polygon with a tint fills with it and keeps its stroke ink; the hook gives a tinted deck after the finish is dispatched and the plain one after undo, and the same array when nothing changes.
- **Sweeps and fixtures (same RED step):** the exact match in `porch-plan-primitives.test.ts`, "draws the deck outline first, below the walls, in the surface fill", gains `finish`. The SVG snapshot and exporter tests stay as they are.
- **Implementer may touch:** `core/elements/plan-primitive.ts`, new `core/elements/finish-tints.ts`, `core/index.ts`, `core/scene/porch-plan-primitives.ts`, `editor/plan/use-element-primitives.ts`, `editor/plan/draw-plan-primitives.ts`.
- **GREEN approach:** look the treatment up as `paint?.[surfaceKey(finish)]`. In the hook, keep the memo of the primitives and add a second one for the tints, so a paint change does not derive the primitives again. The SVG exporter does not call `withFinishTints`, so it ignores the new fields: it leaves room floors untinted as well.
- **Commits:** `test: the plan tints the deck of a porch with its finish` / `feat: tint a finished porch deck in the plan`
- [ ] RED, GREEN, BLUE

---

## After the cycles (coordinator)

1. **Scene baseline.** Add the entry `porch-finishes` to `NAMED_PAINT_STORES` in `app/harness-paint.ts`, with a test in `app/harness-paint.test.ts`. It paints the porch with id `porch`: plank on the deck, standing-seam metal on the roof, wood shingles on the south plane, and solid colors on the columns, the railing, the trim, the ceiling, and the steps. Capture `&scene=porch&paint=porch-finishes` as `scene-porch-finishes-webgl.png` in `e2e/tests/scene-visual-regression.spec.ts`, beside the porch scenes. Check in the picture that the deck boards run out from the house. Both platform families land in one change. No existing scene baseline may move.
2. **Story baselines** (linux only, `e2e/stories/__screenshots__/`). New: the `PorchFinishSection` stories and the `PatternPicker` PorchDeck story. Expected to move: `editor-elements-porchinspector--add-arm-beside-add-steps`, `--no-risers`, `--no-supports`, `--supports-on-piers`. Explain any other file that moves.
3. **Browser journey.** New `e2e/tests/journeys/finish-a-porch.spec.ts`, id `finish-a-porch` in `e2e/journey-coverage.json`, and the same row in `e2e/JOURNEYS.md` (no check compares the two files), title "gives the columns and the roof of a porch their own finishes and keeps them after a reload". Use `put-a-mansard-roof-on-a-porch.spec.ts` to draw the porch and `finish-a-chimney-stack.spec.ts` for the save and the reload (`editAndWaitForTheSave`, `reloadByScript`; skip webkit). Steps: select the porch; choose Columns and a color; choose Roof and a roofing; choose South plane and another roofing; undo and redo the last; reload; select the porch; all three still show; press "Same as the roof".
4. **Checks.** The full chain, then `pnpm green:proof` for the range with `VITEST_MAX_WORKERS` unset.
5. **Merge order.** If the lining of porch gutters (#1745) or the materials (#1334) land first, rebase and keep their parts. If this lands first, each adds its row in the places named above.
6. **Follow-up issues to file.** The SVG export shows no finish on a floor or a deck. A porch has no installed-texture picker. A ceiling board pattern. A per-porch turn of the deck boards.
