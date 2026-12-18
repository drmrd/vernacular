# Chimney stacks that span floors: implementation plan

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads
> implementation source and the implementer never reads test source. Every cycle ends with a
> `refactor:` commit, empty when the review finds nothing.

## Decisions the owner has made

The owner ruled on all six of these before pull request 1 was dispatched. The plan below is written
for these rulings. Where a recommendation was changed, the ruling says so.

1. **Does the plan view, tool, and 3D wiring wait for the element kind descriptors (#688) and the
   scene view object (#689)?** Yes. ADR-0246 stands. Pull request 1 (the model, the commands, and
   the derivation in `core/`) starts now. Pull requests 2 and 3 start when #688 and #689 have
   landed, and their cycles then register the chimney through the descriptor instead of the files
   named below. Because they wait, ADR-0254 does not amend ADR-0246.
2. **What happens to a stack when its base floor is removed?** The removal is refused while a
   stack is based on that floor. The command fails with "Cannot remove this floor: a chimney stack
   stands on it. Move the stack to another floor or remove the stack first." This replaces the
   recommendation, which moved the stack to the nearest floor. That version was built and then
   dropped, because a silent move changes the bottom of the stack without the user noticing. A
   user can still replace parts of a floor, but cannot delete one under a stack. Removing the
   stack with its floor was also set aside.
3. **Where is the bottom of a stack that starts in a basement?** The bottom is the base floor's
   elevation. When the base floor is the lowest floor, the bottom is the lower of that floor's
   elevation and grade. A stack on a raised first floor still reaches the ground, and a basement
   stack starts at the basement floor. This amends section 8.2 of the design, which read "starts at
   grade", and ADR-0254 records the change.
4. **Which schema revision does `Project.chimneys` take?** Revision 4 of version 18. Revision 3 is
   the roofs field, already on `main`.
5. **Do stacks take area from rooms?** Not for now. The stack is drawn over the rooms, takes no
   area, and cuts no room. A chimney breast that cuts the room is tracked as public-beta issue
   #1311.

   Amended on 2026-12-18: a stack now cuts its footprint out of the rooms it overlaps on each floor
   it crosses (#1562, #1563). See `docs/specs/2026-12-18-cut-chimney-breast-from-room.md` and
   ADR-0285.

6. **Default size of a new stack.** 610 mm wide, 610 mm deep, and 914 mm above the roof (2 ft, 2
   ft, and 3 ft), the same for every period until the period presets are checked against sources
   (design section 17.2).

---

**Goal:** A user places a chimney stack on a floor. It rises through every floor above, ends at a
set height above the roof over it, shows in the plan of each floor it crosses and in 3D, takes its
own finish, and is saved in the document. Issue #1275.

**Spec:** `docs/specs/2026-12-04-roofs-and-porches.md`, sections 4.3, 4.4, 5, 6.5, 6.6, 8.2, 9, 10,
11, 12, and 14.3. Decision records: ADR-0245 (the model), ADR-0246 (the beta scope and the wiring
gate), ADR-0178 (schema revisions), ADR-0179 (rules live in handlers), ADR-0115 (keyboard
authoring), ADR-0222 (stairs and the level cut). This plan reserves ADR-0254.

**Architecture:** `Project.chimneys` holds stacks beside `stairs`. A pure derivation in
`core/chimney/` turns one stack into a world extent (bottom and top) and then into one segment for
each floor it crosses. Each segment is a scene node with a `floorId` and heights relative to that
floor, so the existing per-floor filters, the plan pass, the floor groups of the 3D view, and the
level cut all handle a stack with no special case. The roof height reaches the derivation as an
injected query, so only the last pull request reads the roofs core.

**Tech stack:** TypeScript, the command dispatcher of `core/commands/`, the generated JSON schema
and validators, the canvas plan renderer in `editor/plan/`, and the scene builders in `engine/scene/`.

Line numbers below are as of `main` at `171e23c73`.

## What the user sees when this lands

| Acceptance line of #1275                                                             | Cycles                    |
| ------------------------------------------------------------------------------------ | ------------------------- |
| 1. The stack rises through the floors and ends at its set height above the roof      | 6, 7, 16, 17, 18, then 21 |
| 1. It follows the roof when the pitch changes                                        | 21                        |
| 2. The plan shows the stack on every floor it crosses                                | 7, 8, 9                   |
| 3. The stack takes its own finish, and the finish survives a save and reload         | 2, 3, 19, 20              |
| 4. Place, move, and remove are each one undo step; undo of a removal restores finish | 3, 4, 11, 13, 15          |
| 5. An older document opens unchanged and `pnpm schema:check` passes                  | 1                         |
| 6. The tool works from the keyboard, and a journey covers it                         | 12, 13, the journey       |

## Global constraints

- Every change to the document goes through `dispatch(command)`. Handlers reassign `state.chimneys`,
  `state.paint`, and `state.floors` whole, because the inverse capture records only the top-level
  keys of the root (design section 12.3).
- `core/` imports nothing outside `core/`. `engine/` is the only importer of the 3D library. The
  layer table in `ARCHITECTURE.md` holds.
- The schema change is additive: `schemaVersion` stays at 18 and `schemaRevision` rises to 4. There
  is no migration step and no version fixture (ADR-0178). The format change is the revision, the
  published schema, and ADR-0254.
- Lint limits: 40 lines for a function, 300 counted lines for a file, 3 parameters, no magic number
  outside tests, stories, and registries. New code goes into new small files, not into
  `editor/plan/draw-plan.ts`, `editor/shell/inspector.tsx`, or `editor/plan/use-plan-authoring.ts`
  (296 lines today).
- Commit order for `pnpm rgb:audit`: `test:`, then `feat:`, then `refactor:`. Files under a
  `testing/` or `fixtures/` folder, `*.stories.tsx`, and `e2e/` count as test files and go in the
  `test:` or `test(e2e):` commit. `docs:` commits are exempt.
- No stored field, command name, or user-facing text names a product. US English. No em-dashes.
- The feature is free and needs no account (ADR-0230).

## Decisions this plan makes

- **One scene node for each floor a stack crosses.** A node carries `chimneyId`, `floorId`, the four
  plan corners, and `bottom` and `top` in millimeters relative to that floor's finished floor.
  Design section 6.6 says node heights are relative to the host floor. A stack has several host
  floors, so it has several nodes.
- **Bottom rule.** The bottom is the base floor's elevation. When the base floor is the lowest
  floor, it is the lower of that floor's elevation and grade (decision 3).
- **Crossing rule.** A stack always crosses its base floor. It also crosses every floor whose
  elevation is above the base floor's elevation and below the stack's top. The segments follow
  floor elevation order, not list order. Of the floors above the base that share one elevation,
  only the first in the project's floor list gets a segment. A segment ends at the elevation of
  the next crossed floor, and the last segment ends at the stack's top.
- **The measured height runs to the top of the cap.** `heightAboveRoof` is the distance from the
  roof to the highest point of the stack. The cap is the top of the last segment, `min(75 mm,
segment height)` high, and overhangs the shaft by 40 mm on each side. A last segment shorter
  than 75 mm is all cap, and a segment of zero height has no cap.
- **No roof over the stack.** The top is `heightAboveRoof` above the highest wall top in the
  building: the largest `elevation + defaultCeilingHeight` over all floors.
- **Part of the stack under a roof.** The query is sampled at the four corners and the center. The
  top uses the highest sample that returns a height. Only a stack with no sample over a roof counts
  as having no roof.
- **A stack never disappears.** When the top would fall at or below the bottom, the top equals the
  bottom. The base floor still has a node, the plan still draws it, and the 3D view builds no mesh.
- **A floor under a stack cannot be removed.** `project/remove-floor` fails while any stack is
  based on the floor, with "Cannot remove this floor: a chimney stack stands on it. Move the stack
  to another floor or remove the stack first." The refusal changes nothing, so there is nothing to
  undo (decision 2).
- **A stack with no base floor does not break the scene.** A document can arrive with a stack whose
  base floor is missing. The scene derivation skips that stack and derives everything else.
- **The roof height is injected.** The derivation takes `RoofHeightQuery = (point: Point) => number | undefined`,
  in world millimeters. Until cycle 21, the scene assembly passes a query that returns nothing.
  Cycle 21 swaps in `roofSurfaceHeightAt` from `core/roof/`, which has landed.
- **`SceneGraph.chimneys` is optional**, like `gradeElevation`. A project with no stack gives a
  graph with no `chimneys` key, so no hand-built graph and no existing expectation changes. If the
  roofs core makes `roofs` a required field, cycle 7 follows it and retrofits the fixtures.
- **Empty lists are absent.** Removing the last stack removes the `chimneys` key, as the paint
  map does, so add followed by remove leaves the document as it was.
- **Selection is by stack, not by segment.** The selection id is `chimney:<chimneyId>`. A stack
  selected on one floor stays selected on the next, and a pick on any segment in 3D selects the
  stack.
- **A new stack's base floor is the active floor.**
- **The plan export shows the stack too** (cycle 8), because the exported plan of a floor should
  match its canvas. Each stack is drawn with the plan's wall poche fill and wall-ink outline, in its
  own layer, and its corners count toward the drawing bounds. The PNG and PDF exports draw from the
  same SVG.

## Dependencies and gates outside this plan

| Dependency                                         | What waits for it                                                |
| -------------------------------------------------- | ---------------------------------------------------------------- |
| None                                               | Pull request 1: cycles 1 to 8 and the records                    |
| #688 and #689 (decision 1)                         | Pull requests 2 and 3: cycles 9 to 18, the journey, the baseline |
| #1272, image textures (ADR-0246)                   | Pull request 4: cycles 19 and 20                                 |
| The roofs core of #1034 (`roofSurfaceHeightAt`)    | Landed. Pull request 5 (cycles 21 and 22) no longer waits for it |
| The roof builder in the 3D view (#1034, view work) | The scene baseline of a stack through a roof                     |

**Cycles that read the roofs core:** 21 (the real height query, the top that follows a pitch
change, and the roof inputs in the memo key) and 22 (the notice "A chimney with no roof over it").
Before then every stack takes the no-roof rule, so a notice would show on every stack. Cycles 1 to
20 do not read the roof.

The roofs core is planned in `docs/plans/2026-12-05-derived-roofs-core.md` and is on `main`.
`roofSurfaceHeightAt(project, point)` is in `core/roof/roof-surface-height.ts` and takes the
project as well as the point. The adapter in cycle 21 binds the project and is the only code that
depends on it.

Both plans raise `CURRENT_SCHEMA_REVISION`, and both edit the reminder case in
`tests/format/schema-drift.test.ts:58-63`. The roofs field landed first and took revision 3, so
this plan takes revision 4. A branch cut before that landing renumbers when it rebases.

## Baselines

| Baseline                                          | Change          | Refreshed in                          |
| ------------------------------------------------- | --------------- | ------------------------------------- |
| `scene-chimney-webgl.png` (macOS and Linux)       | new             | pull request 3                        |
| `scene-chimney-roof-webgl.png` (macOS and Linux)  | new             | after the roof builder, with cycle 21 |
| Tools panel story (the Chimney chip is available) | changes         | pull request 2                        |
| Chimney inspector stories                         | new             | pull requests 2 and 4                 |
| Every other scene, plan, and story baseline       | must not change |                                       |

Refresh the macOS scene baselines with `pnpm exec playwright test --project=scene-webgl --update-snapshots=all`
(sandbox off). Take the Linux scene baselines from the `scene-baselines` artifact of the
`refresh-scene-baselines.yml` workflow and the story baselines from the `story-baselines` artifact
of `refresh-story-baselines.yml`. Baseline commits are `test(e2e):`. Read each diff before
committing it.

## Order

| Pull request | Branch                                    | Cycles                 | Starts                    |
| ------------ | ----------------------------------------- | ---------------------- | ------------------------- |
| 1            | `feat/chimney-stack-model-and-derivation` | 1 to 8, the records    | now                       |
| 2            | `feat/chimney-stack-plan-tool`            | 9 to 15, the journey   | after #688 and #689       |
| 3            | `feat/chimney-stack-in-3d`                | 16 to 18, the baseline | after #688 and #689       |
| 4            | `feat/chimney-stack-finish`               | 19, 20                 | after #1272 and request 3 |
| 5            | `feat/chimney-stack-follows-roof`         | 21, 22                 | after requests 1 and 2    |

Pull requests 2 and 3 touch disjoint files and can run as parallel lanes. Pull request 5 needs only
pull request 1 for cycle 21 and pull request 2 for cycle 22.

Local gate for every pull request: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`,
`pnpm build`, `pnpm schema:check`, and `pnpm rgb:audit --range origin/main..HEAD`. Pull request 2
adds `pnpm exec playwright test --project=chromium`. Pull requests 3 to 5 add
`pnpm exec playwright test --project=scene-webgl`.

---

## Pull request 1: the model, the commands, and the derivation

### Cycle 1: the stored field and its schema revision

**Behavior:** a project can hold chimney stacks, a document written by this build names revision 4,
and a document without stacks reads and writes as before.

**Files:**

- Test: `tests/format/chimney-stacks-field.test.ts` (new, after `tests/format/opening-light-schema.test.ts`),
  the reminder case in `tests/format/schema-drift.test.ts:58-63`, and
  `core/commands/testing/extensions-fixture.ts` (two probed stacks, ids `chimney-main` and
  `chimney-spare`, because the check that every type with `extensions` is in the fixture fails once
  the schema knows `Chimney`).
- Source: `core/model/types.ts`, `core/model/factories.ts`, `core/index.ts`,
  `scripts/schema/build-schema.mjs` (the revision it publishes), and the generated files
  `schema/18/revision-4/vernacular.schema.json`, `core/model/known-keys.json`, `core/format/generated/*`.

**Interfaces produced:**

```ts
export interface Chimney {
  id: string
  position: Point // plan center, mm
  width: number // mm, along the local x axis
  depth: number // mm, along the local y axis
  rotation: number // radians about position
  baseFloorId: string
  heightAboveRoof: number // mm, to the top of the cap
  extensions?: Extensions
}
// Project gains: chimneys?: Chimney[]

export const DEFAULT_CHIMNEY_WIDTH_MM = 610
export const DEFAULT_CHIMNEY_DEPTH_MM = 610
export const DEFAULT_CHIMNEY_HEIGHT_ABOVE_ROOF_MM = 914
export function createChimney(options: {
  position: Point
  baseFloorId: string
  id?: string
  width?: number
  depth?: number
  rotation?: number
  heightAboveRoof?: number
}): Chimney
```

**RED:**

- A project with one stack survives `encodeDocument` then `decodeDocument`, and the written bytes
  name revision 4.
- A document with no `chimneys` key decodes to a project with no `chimneys` key and encodes again
  with none.
- The published schema of revision 4, with `properties.chimneys` and `definitions.Chimney` removed
  and `$id` ignored, equals the schema of the revision before it.
- A document of revision 4 that holds a stack is read by the validators of the revision before it
  in tolerant mode, with the stack kept.
- `extensions` on a stack and an unknown key on a stack survive the round trip.
- The strict check names a stack that lacks `baseFloorId`.
- `createChimney({ position, baseFloorId })` gives 610, 610, rotation 0, 914, and a new id.
- The reminder case expects revision 4 while the version is 18.

**GREEN:** add the type, the field, and the factory; raise `CURRENT_SCHEMA_REVISION`
(`core/model/factories.ts:52`) and the revision in `scripts/schema/build-schema.mjs` to 4, and add
the field to the comment above the constant; run `pnpm schema:generate` and commit its output.

**Gate:** `pnpm schema:check` passes. No file under `schema/18/` other than the new revision
folder changes.

**Commits:** `test: specify the stored chimney stack field and its schema revision`,
`feat: store chimney stacks on the project`, `refactor: ...`.

### Cycle 2: the paint key of a stack

**Behavior:** a stack is a paintable surface with a stable key.

**Files:** test `core/model/paint.test.ts`; source `core/model/paint.ts`.

**RED:** `surfaceKey({ kind: 'chimney', chimneyId: 'c1' })` is `'chimney:c1'`. The key of a stack
never equals the key of a wall face, floor, or ceiling with the same id.

**GREEN:** add `{ kind: 'chimney'; chimneyId: string }` to `SurfaceRef` and its case to
`surfaceKey`.

**Gate:** `pnpm typecheck` across all layers (the editor narrows `SurfaceRef` by `kind` in
`editor/paint/entity-surface.ts` and the two finish sections; none is an exhaustive switch today).
`pnpm schema:check` stays clean, because a surface reference is not stored.

**Commits:** `test: specify the paint key of a chimney stack`, `feat: address a chimney stack as a paintable surface`, `refactor: ...`.

### Cycle 3: add and remove a stack

**Behavior:** `project/add-chimney` and `project/remove-chimney` change the list, hold the rules of
design section 4.4, and removal clears the stack's finish.

**Files:**

- Test: `core/commands/handlers/chimney-commands.test.ts` (new),
  `core/commands/handlers/register-all-project-commands.test.ts` (a `['chimney-commands', ADD_CHIMNEY]`
  row), `core/commands/testing/project-command-samples.ts` (samples for the new types),
  `core/commands/testing/command-removals.ts` (`[REMOVE_CHIMNEY]: ['Chimney#chimney-spare']`).
- Source: `core/commands/handlers/chimney-commands.ts` (new),
  `core/commands/handlers/register-all-project-commands.ts`, `core/index.ts`.

**Interfaces produced:**

```ts
export const ADD_CHIMNEY = 'project/add-chimney'
export const REMOVE_CHIMNEY = 'project/remove-chimney'
export function addChimney(chimney: Chimney): Command<{ chimney: Chimney }> // 'Add chimney'
export function removeChimney(chimneyId: string): Command<{ chimneyId: string }> // 'Remove chimney'
export function registerChimneyCommands(
  registry: CommandRegistry<Project>,
): CommandRegistry<Project>
```

**RED:**

- Add appends the stack. The first add creates the list. Undo of the first add leaves a project
  with no `chimneys` key, deep-equal to the project before.
- Add throws for a base floor that is not in the project, a width or depth at or below 0, a
  negative `heightAboveRoof`, a number that is not finite, and an id already in the list.
- Remove drops the stack and the paint entry under `chimney:<id>`, and keeps every other paint
  entry. Removing the last painted surface leaves `paint` undefined. Removing the last stack
  removes the `chimneys` key.
- One undo after a removal restores the stack and its paint entry. Redo removes both again.
- Removing an id that is not in the list changes nothing, as `project/remove-stair` does.
- A paint entry assigned to the stack with `paint/assign` survives an encode and a decode.

**GREEN:** handlers reassign `state.chimneys` and `state.paint` whole. Keep the rule checks in one
function, `assertValidChimney(chimney, floors)`, which cycle 4 reuses.

**Commits:** `test: specify adding and removing a chimney stack`, `feat: add and remove chimney stacks through commands`, `refactor: ...`.

### Cycle 4: change a stack, with a drag as one undo step

**Behavior:** `project/set-chimney` changes position, size, rotation, base floor, or height, and a
run of the same kind of change on one stack is one undo step.

**Files:** test `core/commands/handlers/chimney-set-command.test.ts` (new) and the sample in
`core/commands/testing/project-command-samples.ts`; source `core/commands/handlers/chimney-commands.ts`,
`core/index.ts`.

**Interfaces produced:**

```ts
export const SET_CHIMNEY = 'project/set-chimney'
export type ChimneyChanges = Partial<
  Pick<Chimney, 'position' | 'width' | 'depth' | 'rotation' | 'baseFloorId' | 'heightAboveRoof'>
>
export function setChimney(
  chimneyId: string,
  changes: ChimneyChanges,
): Command<{ chimneyId: string; changes: ChimneyChanges }> // 'Change chimney'
```

**RED:**

- Each of the six fields changes alone, and every other stack stays reference-equal.
- The command throws for an unknown stack id, and when the changed stack breaks a rule of cycle 3.
- `coalesceWith` merges with an immediately preceding `project/set-chimney` on the same stack that
  changes the same set of fields, and the merged command holds the later values. It returns `null`
  for another stack, another set of fields, or another command type.
- Three position changes dispatched in a row undo in one step to the first position.
- A width change after a move is a second undo step.

**Commits:** `test: specify changing a chimney stack and coalescing a drag`, `feat: change a chimney stack through one command`, `refactor: ...`.

### Cycle 5: a floor under a stack cannot be removed

**Behavior (decision 2):** `project/remove-floor` is refused while any stack is based on the floor.
The command fails with "Cannot remove this floor: a chimney stack stands on it. Move the stack to
another floor or remove the stack first." The project is left as it was. A floor that no stack
stands on is removed as before.

**Files:** test `core/commands/handlers/remove-floor-with-chimneys.test.ts` (new); source
`core/commands/handlers/project-commands.ts` (`removeFloorHandler`).

**RED:**

- With a stack based on the floor at 0, removing that floor throws the message above, and the
  project is unchanged.
- A stack based on the top floor refuses the removal of the top floor in the same way.
- Removing a floor that is no stack's base succeeds, and `project.chimneys` stays reference-equal.
- A stack on the floor at 3000 does not stop the removal of the floor at 0 or 6000.
- After the user moves the stack to another floor with `project/set-chimney`, the first floor can
  be removed, and one undo restores it.
- Removing the stack first, with `project/remove-chimney`, also allows the floor removal.

**Commits:** `test: specify refusing a floor removal while a chimney stack stands on it`, `feat: refuse a floor removal while a chimney stack stands on it`, `refactor: ...`.

### Cycle 6: the extent of a stack

**Behavior:** a stack has a bottom and a top in world millimeters, from the floors, grade, and the
roof height over it. The bottom is the base floor's elevation, or the lower of that floor and grade
when the base floor is the lowest floor (decision 3).

**Files:** test `core/chimney/chimney-extent.test.ts` (new); source
`core/chimney/chimney-footprint.ts`, `core/chimney/chimney-extent.ts` (both new), `core/index.ts`.

**Interfaces produced:**

```ts
export type RoofHeightQuery = (point: Point) => number | undefined // world mm
export const NO_ROOF_OVER: RoofHeightQuery // always returns undefined
export function chimneyFootprintCorners(chimney: Chimney): [Point, Point, Point, Point]
// counterclockwise, starting at local (-width / 2, -depth / 2), rotated about position
export interface ChimneyExtentContext {
  floors: readonly Floor[]
  gradeElevation: number
  roofHeightAt: RoofHeightQuery
}
export interface ChimneyExtent {
  bottomWorld: number
  topWorld: number
  roofOver: boolean
}
export function chimneyExtent(chimney: Chimney, context: ChimneyExtentContext): ChimneyExtent
```

**RED** (floors at elevation 0 and 3000, each with a 2700 ceiling; `heightAboveRoof` 914):

- A 600 by 400 stack at (1000, 1000) turned a quarter turn has corners (1200, 700), (1200, 1300),
  (800, 1300), (800, 700).
- No roof: the top is 3000 + 2700 + 914 = 6614 and `roofOver` is false.
- A roof at 6200 over the center and 6000 and 5800 over the corners: the top is 7114 and `roofOver`
  is true.
- A roof over two corners only (5900 and 6100): the top is 7014 and `roofOver` is true.
- The query is called with exactly the four corners and the center.
- Base on the lowest floor with grade at -450: the bottom is -450.
- Base on a basement floor at -2600 with grade at 0: the bottom is -2600.
- Base on the floor at 3000: the bottom is 3000.
- A roof at 100 over a stack based on the floor at 3000 with `heightAboveRoof` 0: the top equals
  the bottom, 3000.

**GREEN:** reuse `rotatePoint` (the stair well uses it) for the corners.

**Commits:** `test: specify the bottom and top of a chimney stack`, `feat: derive the extent of a chimney stack`, `refactor: ...`.

### Cycle 7: one scene node for each floor a stack crosses

**Behavior:** the scene graph holds one chimney node for each floor a stack crosses, and the
single-floor view of the graph holds that floor's nodes.

**Files:**

- Test: `core/scene/chimney-scene-nodes.test.ts` (new).
- Source: `core/chimney/chimney-segments.ts`, `core/scene/chimney-scene-node.ts` (both new),
  `core/scene/scene-graph.ts` (the `chimneys?` field and the pure derivation entry),
  `core/scene/scene-graph-assembly.ts`, `core/scene/scene-graph-deriver.ts`,
  `core/scene/scene-graph-for-floor.ts`, `core/scene/scene-graph-empty.ts`, `core/index.ts`.

**Interfaces produced:**

```ts
export const CHIMNEY_NODE_PREFIX = 'chimney:'
export const CHIMNEY_CAP_HEIGHT_MM = 75
export const CHIMNEY_CAP_OVERHANG_MM = 40
export interface ChimneyCap {
  height: number
  overhang: number
}
export interface ChimneySceneNode {
  id: string // `chimney:<chimneyId>:<floorId>`, one for each segment
  kind: 'chimney'
  chimneyId: string
  floorId: string
  corners: [Point, Point, Point, Point] // plan mm
  bottom: number // mm from this floor's finished floor; negative below it
  top: number
  cap?: ChimneyCap // on the last segment only
  surface: SurfaceRef // { kind: 'chimney', chimneyId }
  roofOver: boolean
}
export function chimneySelectionId(chimneyId: string): string // `chimney:<chimneyId>`
export function deriveChimneyNodes(
  project: Project,
  roofHeightAt: RoofHeightQuery,
): ChimneySceneNode[]
// SceneNodeDerivations gains: chimneyNodes: (project: Project) => ChimneySceneNode[]
// SceneGraph gains: chimneys?: ChimneySceneNode[]
```

**RED** (floors at 0, 3000, and 6000 with 2700 ceilings, grade at -450, `heightAboveRoof` 914):

- A stack based on the first floor with no roof has three nodes: first floor -450 to 3000, second
  floor 0 to 3000, third floor 0 to 3614. Only the third has a cap, 75 high with a 40 overhang.
- With a roof at 4200 over it, the top is 5114 and the stack has two nodes. The third floor has
  none.
- A stack based on the second floor has no node on the first.
- Two floors at the same elevation as the base floor: only the base floor has a node.
- Floors listed out of elevation order (6000, 0, 3000): the segments still run 0, 3000, 6000.
- Two floors above the base that share one elevation: only the first in the project's floor list
  has a node.
- A last segment 60 high has a 60 cap, and a last segment of zero height has no cap.
- A stack whose base floor is not in the project gives no nodes, and the other stacks and the rest
  of the scene derive as usual.
- A stack whose top equals its bottom has one node on its base floor with `top` equal to `bottom`.
- `sceneGraphForFloor(graph, secondFloorId).chimneys` holds only the second floor's node.
- A project with no stack gives a graph with no `chimneys` key, from the pure projection and from
  the memoized deriver.
- The memoized deriver returns the same `chimneys` array after a wall is added, and a new one after
  a floor elevation, a ceiling height, grade, or a stack changes.
- A graph that holds only a chimney node counts as having geometry.

**GREEN:** `PURE_NODE_DERIVATIONS.chimneyNodes` calls `deriveChimneyNodes(project, NO_ROOF_OVER)`.
The deriver memoizes on the identity of `project.chimneys` and on the values of each floor's id,
elevation, and `defaultCeilingHeight`, and of grade. The assembly writes `chimneys` only when the
list is not empty. Coordinates snap to `DERIVED_COORDINATE_GRID_MM`.

**Commits:** `test: specify the chimney nodes of each floor a stack crosses`, `feat: derive a chimney node for each floor a stack crosses`, `refactor: ...`.

### Cycle 8: the exported plan shows the stack

**Behavior:** the SVG plan of a floor draws each stack that crosses the floor as a filled closed
shape over the walls, with the plan's wall poche fill and wall-ink outline, in its own layer. The
stack's corners count toward the drawing bounds.

**Files:** test `core/export/svg/svg-plan-exporter-chimneys.test.ts` (new); source
`core/export/svg/svg-plan-exporter.ts`, and `core/export/svg/svg-document.ts` if it needs a new
element helper.

**RED:** a floor with one chimney node exports one closed filled shape with the node's four
corners, after the wall shapes in document order, filled with the wall poche color and outlined in
the wall ink. A floor the stack does not cross exports none. A stack outside the walls widens the
drawing bounds to hold its corners. A project with no stack, or with an empty chimneys layer,
exports the same text as before.

**Gate:** `e2e/tests/export-plan-svg.spec.ts`, `export-plan-png.spec.ts`, and
`export-plan-pdf.spec.ts` stay green. The PNG and PDF exports draw from the same SVG, so they show
the stack with no change of their own.

**Commits:** `test: specify chimney stacks in the exported plan`, `feat: draw chimney stacks in the exported plan`, `refactor: ...`.

### Records for pull request 1 (the `docs:` commits)

- `docs/knowledge/decisions/ADR-0254-a-chimney-stack-is-derived-as-one-segment-for-each-floor-it-crosses.md`
  holds the decisions of this plan (the front matter follows ADR-0245).
- `docs/specs/2026-12-04-roofs-and-porches.md`: section 8.2 takes the bottom rule of decision 3, the
  cap and height rule, the no-roof rule in numbers, and the default size; section 6.6 says a stack
  has one node for each floor it crosses and states the ordering rules; section 5 names revision 4;
  section 4.4 holds the floor removal rule. Each changed line cites ADR-0254.
- `docs/specs/2026-06-10-vernacular-floor-plan-format.md`: defines the optional top-level
  `chimneys` array as a CORE field of version 18, revision 4, with the meaning of each member of
  `Chimney`, and cites ADR-0245 and ADR-0254.
- The ADR and the changed spec prose pass through the humanizer step (`.claude/rules.md`, rule 17).
- `pnpm knowledge:index` reports no front matter error.

---

## Pull request 2: the plan view and the tool

Note: cycles 9 to 22 are planned again in `docs/plans/2026-12-07-element-descriptors-and-scene-view.md` and in the plans of slices 5 to 9. Read those plans first; where they differ from the cycles below, they win.

These cycles name today's files. If #688 has landed, each registration below (tool id, label,
hit test, inspector, overlay proxy) goes through the element kind descriptor, and the test files
stay as named.

### Cycle 9: the plan draws the stack on every floor it crosses

> Replaced: the plan draws the stack through `planPrimitives` on the chimney kind, as slice 5 of
> `docs/plans/2026-12-12-element-plan-primitives-and-inks.md` describes. The files below are not
> built.

**Files:** test `editor/plan/draw-chimney.test.ts` (new); source `editor/plan/draw-chimney.ts`
(new), `editor/plan/draw-plan.ts` (`DrawPlanOptions.chimneys?: readonly ChimneySceneNode[]` and one
call), `editor/plan/plan-scene.ts`.

**RED:**

- Each node of the active floor is one filled closed path through its four corners in view
  coordinates, with an outline at `PLAN_INK_WIDTH.cut`.
- The fill is the wall poche color of the palette, or `surfaceTintHex` of the stack's treatment
  when it has one.
- The stack is drawn after the openings and before the furniture, so it sits over the rooms and
  the walls.
- With the first floor active, a stack based on the second floor draws nothing.
- A selected or hovered stack gets the emphasis outline the fixtures use.
- No `chimneys` option: the recorded calls equal those of today.

**Commits:** `test: specify the chimney stack in the plan`, `feat: draw chimney stacks in the plan of each floor they cross`, `refactor: ...`.

### Cycle 10: pick and select a stack in the plan

**Files:** test `editor/plan/hit-test-chimney.test.ts` (new); source `editor/plan/hit-test-chimney.ts`,
`editor/plan/selected-chimney.ts` (both new), `editor/plan/hit-test.ts`,
`editor/plan/select-placed-entity.ts`.

**RED:**

- A point inside a rotated, non-square stack hits it, and a point inside its bounding box but
  outside the rectangle does not.
- The hit returns `chimneySelectionId(chimneyId)`, the same id on every floor the stack crosses.
- A stack is hit before the wall and the room under it, and after furniture standing on it.
- `selectedChimney(project, selectedIds)` returns the stack only when it is the single selection.

**Commits:** `test: specify picking a chimney stack in the plan`, `feat: select a chimney stack in the plan`, `refactor: ...`.

### Cycle 11: the Chimney tool places a stack with a click

**Files:** test `editor/plan/place-chimney.test.ts` (new) and the chip expectation in
`editor/tools/tools-panel.test.tsx:121`; source `editor/plan/place-chimney.ts`,
`editor/plan/use-chimney-placement.ts` (both new), `editor/tools/tool-types.ts` (`'place-chimney'`),
`editor/tools/tool-label.ts`, `editor/tools/tools-panel.tsx:179`, `editor/plan/plan-view.tsx`,
`editor/plan/plan-cursor.ts`, `editor/plan/use-escape-to-select.ts`.

**RED:**

- `chimneyPlacementCommand(activeFloorId, point)` is an `addChimney` command whose stack is centered
  on the point, based on the active floor, with the default size and height.
- A click with the tool active dispatches exactly one command, selects the new stack, and announces
  "Chimney placed".
- The candidate snaps as the stair candidate does.
- The Chimney chip is available and activates `'place-chimney'`. The fireplace and label chips stay
  unavailable.
- Escape leaves the tool. With no active floor the click does nothing.

**Commits:** `test: specify placing a chimney stack with a click`, `feat: place a chimney stack with the Chimney tool`, `refactor: ...`.

### Cycle 12: the tool works from the keyboard, and each stack has an overlay proxy

**Files:** test `editor/plan/chimney-keyboard.test.tsx` (new); source
`editor/plan/chimney-tool-handlers.ts` (new), `editor/plan/use-plan-authoring.ts` (one routing
line; move the placement key routing to `editor/plan/placement-key-routing.ts` if the file would
pass 300 lines), `editor/plan/plan-overlay.tsx`, `editor/plan/overlay-announce.ts`,
`bridge/react/entity-labels.ts` (`chimneyLabels`).

**RED:**

- With the tool active, the arrow keys move the candidate, Enter places the stack there, the stack
  is selected, and the live region says "Chimney placed" (ADR-0115).
- The overlay has one proxy for each stack that crosses the active floor, labeled "Chimney 1",
  "Chimney 2" by order in the project. A stack keeps its label on every floor.
- A proxy takes focus with Tab, and Enter or Space on it selects the stack.

**Commits:** `test: specify keyboard placement and the overlay proxy of a chimney stack`, `feat: place and select chimney stacks from the keyboard`, `refactor: ...`.

### Cycle 13: move a stack

**Files:** test `editor/plan/move-chimney.test.ts` (new); source `editor/plan/move-chimney.ts`,
`editor/plan/use-chimney-editing.ts` (both new), `editor/plan/compose-pointer-handlers.ts`,
`editor/plan/plan-view.tsx`.

**RED:**

- A drag of a selected stack dispatches `setChimney(id, { position })` for each move, and one undo
  returns the stack to where the drag began.
- An arrow key on a selected stack moves it one nudge step, as a selected stair moves, and a run of
  nudges is one undo step.
- A drag on the second floor moves the stack on every floor.
- A drag that does not pass the drag threshold dispatches nothing.

**Commits:** `test: specify moving a chimney stack`, `feat: move a chimney stack by drag and by arrow keys`, `refactor: ...`.

### Cycle 14: the inspector

Built in pull request #1596.

**Files:** test `editor/plan/chimney-inspector.test.tsx` and `editor/plan/chimney-inspector.stories.tsx`
(both new); source `editor/plan/chimney-inspector.tsx` (new), `editor/shell/chimney-inspector-section.tsx`
(new, so `editor/shell/inspector.tsx` gains only the call; its limit is 403 counted lines,
`eslint.config.js:333`), `editor/shell/inspector.tsx`.

**RED:**

- A single selected stack shows the fields "Width", "Depth", "Angle (deg)", "Base floor", and
  "Height above roof", each with a label, in the project's units.
- Committing a field dispatches one `setChimney` with that field only.
- "Base floor" lists the floors by name, and choosing one changes `baseFloorId`.
- A width of 0 is refused in the field with its message, and nothing is dispatched.
- The inspector title is the stack's label from `chimneyLabels`.
- Stories: the default stack, a rotated stack, and a stack based on an upper floor.

**Commits:** `test: specify the chimney stack inspector`, `feat: edit a chimney stack in the inspector`, `refactor: ...`.

### Cycle 15: delete a stack

**Files:** test `editor/commands/delete-chimney.test.ts` (new); source
`editor/commands/editor-commands.ts`, `editor/plan/selection-entities.ts`.

**RED:**

- Delete with a stack selected dispatches `removeChimney` once and clears the selection. It works
  on any floor the stack crosses.
- One undo restores the stack and a finish it had.
- A selection of a wall and a stack removes both, and the walls still go through `deleteEntities`.

**Commits:** `test: specify deleting a chimney stack`, `feat: delete the selected chimney stack`, `refactor: ...`.

### The journey (one `test(e2e):` commit)

`e2e/tests/journeys/chimney-stack-across-floors.spec.ts`, with a new entry in
`e2e/journey-coverage.json`: id `place-chimney-stack`, title "places a chimney stack from the
keyboard and sees it on each floor it crosses", status `required`. The journey adds a second floor,
arms the Chimney tool on the first floor, places a stack with the arrow keys and Enter, checks the
proxy "Chimney 1" on both floors, moves it with an arrow key, undoes the move and then the
placement, and checks that the proxy is gone from both floors. It waits on conditions, never on
time.

Then refresh the story baselines (the tools panel and the new inspector stories).

---

## Pull request 3: the 3D view

Note: cycles 9 to 22 are planned again in `docs/plans/2026-12-07-element-descriptors-and-scene-view.md` and in the plans of slices 5 to 9. Read those plans first; where they differ from the cycles below, they win.

### Cycle 16: the mesh of one segment

**Files:** test `engine/scene/chimney-builder.test.ts` (new); source `engine/scene/chimney-builder.ts`
(new), `engine/scene/floor-subgroups.ts` (`buildChimneySubgroup(node, materials)`),
`engine/materials/material-provider.ts` (`'masonry'` in `SurfaceRole`),
`engine/materials/role-appearance.ts`, `engine/index.ts`.

**RED:**

- A segment builds a prism whose bounding box matches the corners and runs from `bottom` to `top`
  in the group's local height, through the plan-to-world mapping.
- A segment with a cap builds the shaft to `top - cap.height` and a cap above it that is wider by
  the overhang on each side.
- A segment with `top` equal to `bottom` builds no mesh.
- Each mesh carries `userData.entityId` equal to `chimneySelectionId(chimneyId)` and the node's
  `SurfaceRef`, so `pickScene` returns the stack and its surface.
- The material is requested as `materials.material('masonry', node.surface)`, and the neutral
  masonry role has a default appearance.
- Each mesh casts and receives shadows (`markShadowCasters`).

**Commits:** `test: specify the mesh of a chimney stack segment`, `feat: build a chimney stack segment in 3D`, `refactor: ...`.

### Cycle 17: each segment stands in its floor's group

**Files:** test `engine/scene/build-scene-chimneys.test.ts` and
`bridge/react/floor-build-chimneys.test.ts` (both new); source `engine/scene/build-scene.ts`,
`bridge/react/floor-build.ts`, `bridge/react/view-scene-graph.ts`.

**RED:**

- With floors at 0 and 3000, the stack's two segments sit in the two floor groups, and in world
  space the top of the lower mesh equals the bottom of the upper mesh.
- The view of one floor holds only that floor's segment. A floor hidden by the level cut or by the
  underground toggle hides its segment.
- A change to a wall rebuilds no chimney sub-group. A change to the stack rebuilds only its
  sub-groups.
- A graph with no `chimneys` key builds the same scene as today.

**Commits:** `test: specify chimney segments in the floor groups`, `feat: show chimney stacks in the 3D view of each floor`, `refactor: ...`.

### Cycle 18: the building top includes the stack

**Files:** test `bridge/react/framed-scene-chimney-top.test.ts` (new); source
`bridge/react/framed-scene.ts` (`floorTopWorld` at line 64 and its two callers).

**RED:** with a stack that ends 914 above the top wall, `buildingTopWorld` is the stack's top, the
framed bounds contain the cap, and a camera above the walls but below the stack's top is still
judged against the higher value.

**Commits:** `test: specify the building top with a chimney stack`, `feat: count chimney stacks in the building top`, `refactor: ...`.

### The scene baseline (one `test(e2e):` commit)

Add the harness fixture `chimney` to `HARNESS_FIXTURES` in `bridge/react/harness-fixtures.ts`: the
wall shell plus one chimney node with a cap, under no roof. Add the case
"renders a chimney stack beside the wall shell to a stable canvas" to
`e2e/tests/scene-visual-regression.spec.ts` with `&scene=chimney` and `scene-chimney-webgl.png`.
Commit the macOS and Linux baselines. No other scene baseline may change.

---

## Pull request 4: the finish (after #1272)

Note: cycles 9 to 22 are planned again in `docs/plans/2026-12-07-element-descriptors-and-scene-view.md` and in the plans of slices 5 to 9. Read those plans first; where they differ from the cycles below, they win.

### Cycle 19: the stack shows its finish in 3D

**Files:** test `engine/scene/chimney-builder-finish.test.ts` (new); source
`engine/scene/chimney-builder.ts`, and the material provider only if it does not resolve a
`chimney` reference through `surfaceKey` already.

**RED:**

- A stack with a solid or pattern treatment under `chimney:<id>` gets that material on the shaft
  and the cap of every segment, and a stack with none gets the neutral masonry material.
- The UV attribute follows the frame of design section 9.2: `u` is the distance around the stack
  from the first corner, and `v` is world height, both in millimeters and divided by the tile size
  as #1272 defines. A texel keeps its size across the joint between two segments.

**Commits:** `test: specify the finish of a chimney stack in 3D`, `feat: show the finish of a chimney stack in 3D`, `refactor: ...`.

### Cycle 20: choose the finish in the inspector

**Files:** test `editor/plan/chimney-finish-section.test.tsx` and a story in
`editor/plan/chimney-inspector.stories.tsx`; source `editor/plan/chimney-finish-section.tsx` (new,
after `editor/plan/wall-finish-section.tsx`), `editor/plan/chimney-inspector.tsx`,
`editor/paint/entity-surface.ts`.

**RED:**

- The inspector of a stack has a "Finish" section that assigns and clears a treatment on
  `{ kind: 'chimney', chimneyId }` through `paint/assign` and `paint/clear`.
- A selected stack makes its surface the active surface of the paint panel.
- After a save and a reload through the document codec the stack still has its finish.

Extend the journey with one step: give the stack a finish, reload, and check the finish in the
inspector. Refresh the story baseline of the new story.

**Commits:** `test: specify choosing the finish of a chimney stack`, `feat: choose the finish of a chimney stack in the inspector`, `refactor: ...`.

---

## Pull request 5: the stack follows the roof

Note: cycles 9 to 22 are planned again in `docs/plans/2026-12-07-element-descriptors-and-scene-view.md` and in the plans of slices 5 to 9. Read those plans first; where they differ from the cycles below, they win.

### Cycle 21: the top reads the real roof height

**Files:** test `core/scene/chimney-follows-roof.test.ts` (new); source
`core/scene/scene-graph.ts` (the pure derivation entry), `core/scene/scene-graph-deriver.ts`, and a
small adapter `core/chimney/roof-height-query.ts` (new) that turns `roofSurfaceHeightAt` into a
`RoofHeightQuery` for one project.

**RED** (the roof fixtures come from the roofs core's test support):

- Under a hip roof with a known ridge height, a stack at the ridge ends `heightAboveRoof` above the
  ridge, and a stack near the eave ends that far above the highest of its five samples.
- Raising the pitch through the roof command raises the top by the worked difference, with no
  command on the stack.
- A stack half outside the roof outline uses the samples that are over the roof.
- A stack over a lower wing roof does not cross the upper floors beside it.
- The memoized deriver returns a new `chimneys` array when a roof changes and the same array when a
  wall changes.
- A project with no roof gives the same nodes as before this cycle.

**Commits:** `test: specify the chimney top over a derived roof`, `feat: end a chimney stack at its height above the roof over it`, `refactor: ...`.

Then one `test(e2e):` commit, once the 3D view builds roofs: the harness fixture `chimney-roof` (a
hip roof with a stack through one plane) and its baseline `scene-chimney-roof-webgl.png`. The
target-house fixture of design section 14.3, acceptance 6, belongs to the roofs work and includes
the stacks through this builder.

### Cycle 22: the notice for a stack with no roof over it

Built in pull request #1596.

**Files:** test `editor/plan/chimney-notice.test.tsx` and a story in
`editor/plan/chimney-inspector.stories.tsx`; source `editor/plan/chimney-inspector.tsx`.

**RED:** the inspector of a stack whose nodes have `roofOver` false shows the notice "A chimney
with no roof over it" (design section 12.4). A stack under a roof shows none. The notice is text
in the inspector with a status role, and it blocks no edit.

**Commits:** `test: specify the notice for a chimney with no roof over it`, `feat: note a chimney stack with no roof over it`, `refactor: ...`.

---

## Review focus

Inputs the design does not spell out, each with the cycle whose tests pin it:

1. A roof lower than the stack's base, or a height of 0: the stack stays in the plan and can be
   selected (cycles 6, 7, 16).
2. A stack partly outside the roof outline: the covered samples decide the top (cycles 6, 21).
3. Floors that share an elevation, or an elevation edit that reorders floors: the crossing rule
   reads elevations, not list order, and the first floor of a shared elevation in the list gets
   the segment (cycle 7).
4. A floor removal while a stack stands on it: the command is refused (cycle 5).
5. A document from a newer build with an unknown key on a stack: the key survives a read and a
   write (cycle 1).
6. A long, thin, rotated stack: the hit test uses the rectangle, not its bounding box (cycle 10).
7. Undo of a removal after the finish was changed: the stack and the current finish both return
   (cycles 3, 15).

## Risks

- **The wiring gate.** Pull requests 2 and 3 wait for #688 and #689. If those slip, the beta shows
  no chimney even though the core is done. The owner chose to wait (decision 1).
- **File size limits.** `editor/plan/use-plan-authoring.ts`, `editor/plan/authoring-tool-handlers.ts`,
  `editor/plan/plan-overlay.tsx`, and `editor/shell/inspector.tsx` are at or near their limits.
  Each cycle above puts new code in a new file. A cycle that still pushes one over stops and
  reports; it does not raise an exception limit.
- **The segment joint in 3D.** Two segments meet in a floor plane with coincident edges, so the
  edge overlay may draw a line around the stack at each floor. No scene baseline shows a two-floor
  stack, and cycle 17 asserts positions only. Look at a two-floor project in the whole-building
  view before pull request 3 merges. If the line reads as a defect, add a cycle in which an inner
  joint gets no horizontal edge line.
- **The near-wall fade.** Stacks are not enrolled in the near-wall transparency. A camera inside a
  stack sees its inside faces. Left as is for the beta.
- **Two plans raise the revision.** See "Dependencies and gates outside this plan".
- **The roof query signature is not final.** Only the adapter of cycle 21 depends on it.
- **Finish before #1272.** Between pull requests 3 and 4 a stack renders in the neutral masonry
  material even if a paint entry exists under its key. No user path can create that entry until
  cycle 20.

## Not in this plan

Fireplaces and a flue that names a stack, a chimney breast that cuts a room, pots and corbelled
tops, flashing where the stack meets the roof, a stack that leans or steps, and stacks in the
daylight field. Each stays with the design's section 16 or a later issue.
