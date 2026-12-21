# Porch views: implementation plan

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. One behavior per cycle. The
> test author never reads implementation source and the implementer never reads test source.
> Every cycle ends with a `refactor:` commit, empty when the review finds nothing.

## Owner rulings

The owner ruled on the seven decisions of spec section 12 on 2026-12-11. No cycle waits for a
ruling any more.

| Decision                              | Ruling                                                                               | Cycles     |
| ------------------------------------- | ------------------------------------------------------------------------------------ | ---------- |
| 1. "Show roof" and the porch roof     | the porch roof and ceiling follow the toggle through a shared roof cover tag         | 14         |
| 2. The neutral look before finishes   | a fourth role, `decking`, for deck and steps, picked through one entry for each part | 6, 7, 10   |
| 3. Details of the plan symbol         | a light surface fill on the deck (a new ink), arrow up, 16-sided round column        | 28, 15, 16 |
| 4. The starting porch of each period  | the table of the spec as first guesses                                               | 22, 23     |
| 5. How a drawn porch is resized       | corner and edge handles, as the roof has                                             | 27         |
| 6. How steps are added                | an "Add steps" button in the inspector that arms one click                           | 21, 26     |
| 7. What a move does to the edge marks | a move marks them again, and an edge that holds a flight stays open                  | 18         |

Three things follow from the rulings and are not cycles of this plan:

- **Deck and step materials (#1334, milestone 1.0).** The owner wants wood and masonry decks,
  stoops, and stairs in any combination. Cycle 6 leaves the role of each part in one entry so
  that work changes the entry and no build function.
- **L-shaped and wrap-around porches (spec section 11.1; #1336, public-beta).** With ruling 5 the
  owner said they "are common and need to be definable in the UI". This plan draws and resizes
  one rectangle. Two porches that touch keep columns, a railing, and an eave along the edge
  between them, and no control clears it. No cycle here changes that.
- **Cycle 28 is new.** Ruling 3 took the deck fill now, so a new ink lands in every output
  palette. The cycle runs first in pull request 3. It has the last number so that the other
  cycles keep theirs.

---

**Goal:** a user draws a porch against the house with the Porch tool, sees it in the plan and in
the 3D view, edits it in the inspector, moves it, and removes it with undo. The porch is one
element kind, one registered builder, and one editor entry. Issue #79, which the last pull
request closes.

**Spec:** `docs/specs/2026-12-11-porch-views.md`. It builds on
`docs/specs/2026-12-04-roofs-and-porches.md` (sections 8.1, 9.1, 10, 12, 13, and 14.2) and
`docs/specs/2026-12-07-element-descriptors-and-scene-view.md` (sections 5, 9.3, and 14.3).
Decision records: ADR-0260 (the porch kind and its roof node), ADR-0259 (the porch core),
ADR-0257 (element kinds), ADR-0258 (the scene view), ADR-0245 (one parametric entity), ADR-0115
(keyboard authoring), ADR-0132 (edge overlay), ADR-0226 (release after the frame is drawn).

**Architecture:** `core/scene/porch-*.ts` holds the porch node, its roof node, the kind, and the
fields the later slices add to the kind. `engine/scene/porch-*-builder.ts` holds one pure build
function for each part, `engine/scene/porch-part-roles.ts` holds the role of the deck and of the
steps, and `engine/scene-view/porch-element-builder.ts` holds the registered
builder. `editor/elements/porch/` holds the inspector and the tool. `core/porch/` gains four
pure functions for the tool, and `core/registries/` gains the porch presets. The porch roof is
drawn by the roof build functions of the element plan, from a roof node that rides on the porch
node.

**Tech stack:** TypeScript, the porch derivation in `core/porch/`, the element kinds in
`core/elements/` and `core/scene/`, the scene view and builders in `engine/`, the material
provider in `engine/materials/`, React in `editor/`, and the scene harness, Storybook, and
Playwright for baselines and the journey.

The base is `main`. Pull requests 1 to 4 of the element plan are on `main` (the last, #1343,
merged on 2026-12-12).

## What the user sees when this lands

| What changes on screen                                              | Cycles   |
| ------------------------------------------------------------------- | -------- |
| Nothing: the porch node and two outline functions exist in core     | 1 to 5   |
| A porch in a document shows in the 3D view and in the harness       | 6 to 13  |
| "Show roof" and the one-floor view hide the porch roof and ceiling  | 14       |
| Nothing: every plan palette holds the surface fill ink              | 28       |
| A porch shows in the plan and in the SVG export, with a filled deck | 15, 16   |
| A porch can be selected, deleted, and moved, in the plan and in 3D  | 17, 18   |
| The inspector edits the porch and its steps and shows the notice    | 19 to 21 |
| The Porch tool draws a porch with the starting values of the period | 22 to 25 |
| A click on an open edge adds steps, and handles resize a porch      | 26, 27   |

## Global constraints

- Every change to the document goes through `dispatch(command)`. This plan adds no command, no
  stored field, and no schema revision: the five porch commands and the two shared commands of
  element slice 7 cover every edit. `pnpm schema:check` must report no change.
- `core/` imports nothing outside `core/`. `engine/` is the only importer of the 3D library.
  `editor/` reads the scene through the bridge as it does today.
- The porch has no assembly path of its own. Outside the porch's own files, a pull request
  touches only registration lists: `BUILTIN_ELEMENT_KINDS`, `BUILTIN_ELEMENT_BUILDERS`, the
  editor's entry list, the built-in registries, the harness fixture list, the journey list, and
  the export lines of `core/index.ts` and `engine/index.ts`. Cycles 6, 14, and 28 each make one
  addition that is not a list (the `decking` role, the roof cover tag, the surface fill ink),
  and the owner agreed to each on 2026-12-11. Any other file outside the fence of its lane
  stops the lane.
- The kind joins `BUILTIN_ELEMENT_KINDS` in cycle 13 and not before (ADR-0260). Tests of cycles
  1 to 12 build their own registry with `createElementKindRegistry([porchKind])`.
- A node deriver reads the project and the derivation context only, never another kind's nodes.
  It owns its memoization and returns the same array and the same node objects when its inputs
  did not change.
- `floor/set-porch-parameters` replaces all six parameters: one that is left out is removed
  from the porch. Every sender passes the whole set.
- No roof file changes. If a porch cycle needs an edit to `core/scene/roof-*` or
  `engine/scene/roof-*`, stop and tell the orchestrating session.
- Lint limits: 40 lines for a function, 300 counted lines for a file, 3 parameters, no magic
  number outside tests, stories, and registries. Each part gets its own small file.
- Commit order for `pnpm rgb:audit`: `test:`, then `feat:`, then `refactor:`. Files named
  `*-test-support.ts`, `*-test-fixtures.ts`, or ending in `fixtures.ts`, `*.stories.tsx`,
  `tests/`, and `e2e/` count as test files and go in the `test:` or `test(e2e):` commit. A
  `refactor:` commit never edits a test body. `docs:` commits are exempt.
- No stored field, kind id, or user-facing text names a product. US English. No em-dashes.
- The feature is free and needs no account (ADR-0230).

## Decisions this plan makes

- **The porch node is the geometry plus four things.** `PorchSceneNode` extends
  `Omit<PorchGeometry, 'roof'>` and adds `surfaces`, `axis`, `roof`, and `top`. No part of the
  geometry is copied into another shape.
- **One record of surface references.** Every column takes the `columns` reference, so the node
  holds seven references and the parts hold none.
- **The porch axis.** `axis` is the unit direction of the first attached edge, or of the first
  edge when none is attached. Square columns and piers are turned to it, in 3D and in the plan.
  The tool draws rectangles, so the axis is parallel or square to every edge.
- **The nested roof node keeps the porch's ids.** Its `id` is the porch node id, its `roofId`
  is the porch id, and its `element` is the porch reference.
- **A porch gable end ignores house walls.** The roof node is built with a floor that has no
  walls: thickness 114 mm (`DEFAULT_WALL_THICKNESS_MM`), centered on the edge, no fallback
  reference. The memo then needs no wall in its key.
- **The deck is two meshes.** The top face carries the `floor` reference and the rest carries
  `trim`, so the porch needs no surface table.
- **The deck and the steps read their role from one entry each.** `PORCH_PART_ROLES` has the
  keys `deck` and `steps`, and both hold `'decking'`. No build function names `'decking'`. A
  later material field on a part (#1334) turns the entry into a lookup, wood to `decking` and
  masonry to `masonry`.
- **The deck fill is an ink.** The deck polygon carries the surface fill ink and no color. Each
  output gives the ink a color in its own palette (cycle 28). The treads carry no fill.
- **An apron is an upright sheet that faces out,** as a fascia is. It has no thickness.
- **Steps are solid.** Each tread is a prism from the flight's bottom to the tread's top, so a
  flight has no open riser and needs no tread thickness.
- **One mesh for a railing run and one for a flight.** Their boxes are merged into one geometry.
- **Rail sizes are core constants.** `PORCH_RAIL_DEPTH_MM` (50), `PORCH_RAIL_HEIGHT_MM` (50), and
  `PORCH_BOTTOM_RAIL_CLEARANCE_MM` (75) join `core/porch/porch-dimensions.ts`, the sizes decision
  10 of the porch core plan named.
- **Texture coordinates are world-anchored for now.** Flat faces use `planSurfaceUvs` and
  upright faces use `wallFaceUvs` with the face's outward normal. The frames of the roofs and
  porches spec, section 9.2, replace them with #1272.
- **A pier draws in the plan only when its top is above the deck top.** A pier under the deck is
  hidden by the deck.
- **A tread is a polygon outline in the plan.** Neighboring treads share a line, which gives the
  tread lines of the symbol.
- **No live view baseline for the porch.** After pull request 3 of the element plan the live
  view and the harness build their scene with one scene view, and `live-view-roof-webgpu.png`
  covers that path.
- **`remove` on the kind and the `floor/remove-porch` handler share one pure function,** so the
  rule that clears paint keys has one copy.
- **The tool recomputes attached edges with every outline it sends.** A handle drag that brings
  an edge to a wall face attaches it, and one that takes it away opens it.
- **The tool and the handles work on one rectangle.** The Porch tool draws a rectangle, and the
  handles of cycle 27 resize one. The porch roof has no outline and no handle of its own: its
  plate outline is the porch outline. Only a wall attaches an edge, so an edge on another porch
  stays open. An L-shaped or wrap-around porch is outside this plan (spec section 11.1).

## Dependencies and gates outside this plan

| Gate                                                                   | State                                                                                        | Affects              |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | -------------------- |
| Element plan pull requests 1 and 2 (kinds, the roof node)              | on `main`                                                                                    | cycles 1 to 5        |
| Element plan pull request 3 (the scene view, the builder contract)     | on `main`                                                                                    | cycles 7 to 14       |
| Element plan pull request 4, cycles 21 to 24 (roles, frame UVs, roof)  | on `main` (#1343)                                                                            | cycles 6, 11         |
| Element plan pull request 4, cycles 26 to 28 (lists, top, "Show roof") | on `main` (#1343)                                                                            | cycles 13, 14        |
| Element slice 5 (plan primitives, inks, both drawers, "Roof lines")    | planned in `docs/plans/2026-12-12-element-plan-primitives-and-inks.md`                       | cycles 28, 15, 16    |
| Element slice 6 (hit fields, selection by element reference, proxies)  | planned in `docs/plans/2026-12-13-element-selection-and-hit-test.md`, built                  | cycle 17             |
| Element slice 7 (`elements/remove`, `elements/translate`)              | planned in `docs/plans/2026-12-13-remove-and-move-any-element.md`                            | cycle 18             |
| Element slice 8 (`ElementEditor.Inspector`)                            | planned in `docs/plans/2026-12-14-editor-registry-and-inspector-entries.md`, request 1 built | cycles 19 to 21      |
| Element slice 9 (`ElementEditor.tool`, the Roof tool's corner snap)    | outlined, no plan                                                                            | cycles 24 to 27      |
| The seven decisions of the spec                                        | ruled, 2026-12-11                                                                            | see the first table  |
| Finishes for the porch references (#1272)                              | later                                                                                        | nothing here         |
| Linux scene baselines need a workflow run on GitHub, after hours       | at pull request 2                                                                            | the baseline commits |

**The gate of slice 8 is open (2026-12-15).** Cycle 19 uses `PitchField` (`editor/elements/pitch-field.tsx`) and
the `RuleError` message (cycle 18 of `2026-12-14-editor-registry-and-inspector-entries.md`), which the length and pitch fields show.

**Slice 9 has no plan yet.** Slices 5 to 8 each have one (see the table). Cycles 15 to 21, 24 to 27, and 28 are written against sections
5.3 to 5.7 of the element spec and the outline at the end of the element plan. Each of pull
requests 3 to 5 starts with a check: read the contract that landed, list each difference from
the interface a cycle names, and adjust the cycle before its RED. If a difference changes what
the user sees, stop for a ruling.

**Before cycle 7,** read the signatures of `buildRoofPlanes`, `buildGableWalls`, and
`buildRoofTrim` as they landed. Cycle 11 passes them `node.roof`. If one of them needs a value the
nested node cannot give, stop.

## Baselines

| Baseline                                        | Change          | Refreshed in       |
| ----------------------------------------------- | --------------- | ------------------ |
| Every baseline                                  | must not change | pull request 1     |
| `scene-porch-webgl.png` (macOS and Linux)       | new             | pull request 2     |
| `scene-porch-stoop-webgl.png` (macOS and Linux) | new             | pull request 2     |
| Every other scene and live view baseline        | must not change | pull request 2     |
| The plan symbol story, light and dark theme     | new             | pull request 3     |
| Every plan story and export sample with no deck | must not change | pull request 3     |
| The SVG export sample, if it gains a porch      | changes         | pull request 3     |
| The porch inspector stories                     | new             | pull request 4     |
| The tools panel stories (the Porch tool)        | changes         | pull request 5     |
| `tests/performance/baseline-scene-rebuild.json` | must not change | every pull request |

Refresh the macOS scene baselines with
`pnpm exec playwright test --project=scene-webgl --update-snapshots=all` (sandbox off). Take the
Linux scene baselines from the `scene-baselines` artifact of `refresh-scene-baselines.yml` and the
story baselines from the `story-baselines` artifact of `refresh-story-baselines.yml`. Baseline
commits are `test(e2e):`. Read each diff before committing it.

## Order

| Pull request | Branch                                  | Cycles                 | Starts                                           |
| ------------ | --------------------------------------- | ---------------------- | ------------------------------------------------ |
| 1            | `feat/porch-kind-and-outline-functions` | 1 to 5                 | when element pull requests 1 and 2 are on `main` |
| 2            | `feat/porches-in-3d`                    | 6 to 14, the baselines | after 1 and element pull requests 3 and 4        |
| 3            | `feat/porch-in-the-plan`                | 28, 15, 16, the pins   | after 1 and element slice 5                      |
| 4            | `feat/select-move-and-edit-a-porch`     | 17 to 21               | after 2, 3, and element slices 6, 7, and 8       |
| 5            | `feat/porch-tool`                       | 22 to 27, the journey  | after 4 and element slice 9                      |

Cycle 22 is a registry file that depends on nothing in this plan. The owner has ruled on
decision 4, so it can be built ahead in any lane.

Pull requests 2 and 3 share no file except `core/scene/porch-kind.ts` and can run side by side.
Cycle 15 adds one line to that file, and cycle 13 does not edit it. Cycle 28 is the one cycle of
lane 3 that edits shared files (the ink list and the palettes), and no other lane touches them.

| Lane | May edit                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | `core/scene/porch-*`, `core/porch/porch-attachment*`, `core/porch/porch-steps-fit*` (new files), `core/index.ts` (appends)                                                                                                                                                                                                                                                                                                                                                                                                             |
| 2    | `engine/scene/porch-*` (new files), `engine/scene-view/porch-element-builder*`, `engine/scene-view/builtin-builders*`, `core/elements/builtin-kinds*`, `core/porch/porch-dimensions.ts`, `engine/materials/` (cycle 6), `engine/scene-view/element-builder.ts`, `scene-view.ts`, and `roof-element-builder.ts` (cycle 14), `tests/cross-layer/`, `bridge/react/porch-harness-fixtures.ts`, `bridge/react/harness-fixtures.ts` (one line), `e2e/tests/scene-visual-regression.spec.ts`, `core/index.ts` and `engine/index.ts` (appends) |
| 3    | `core/scene/porch-plan-*` (new), `core/scene/porch-kind.ts` (one line), `tests/cross-layer/`, one story file beside the plan drawer, and for cycle 28 only: the ink list of slice 5 in `core/`, the ink table of each drawer, `editor/plan/plan-palette*`, `editor/design-system/tokens.css` and `tokens-arris.css` (one token in each theme block) with their tests, and the SVG writer's palette in `core/export/svg/`                                                                                                               |
| 4    | `core/scene/porch-hit*`, `core/scene/porch-edits*` (new), `core/scene/porch-kind.ts`, `core/porch/` (the shared removal, `new-porch-steps*`), `core/commands/handlers/porch-command-handlers.ts`, `editor/elements/porch/`, the editor's entry list                                                                                                                                                                                                                                                                                    |
| 5    | `core/porch/` (new files), `core/registries/porch-presets*`, `editor/elements/porch/`, the editor's entry list, `e2e/journey-coverage.json`, `e2e/tests/journeys/`, `core/index.ts` (appends)                                                                                                                                                                                                                                                                                                                                          |

A lane that needs a file outside its fence, or a shared config file (`eslint.config.js`,
`package.json`, a workflow), stops and tells the orchestrating session. No lane uses `git stash`.
Name each worktree without the text `scene-` (the Playwright project pattern matches it), for
example `vernacular.wt/porch-kind`, `porch-in-3d`, `porch-in-the-plan`, `porch-editing`, and
`porch-tool`.

Local gate for every pull request: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`,
`pnpm build`, `pnpm schema:check`, and `pnpm rgb:audit --range origin/main..HEAD`. Pull requests 2
to 5 add `pnpm build` followed by `pnpm exec playwright test --project=scene-webgl` and
`pnpm exec playwright test --project=chromium`. The orchestrating session runs
`pnpm green:proof --commit HEAD` after each GREEN (ADR-0225).

The sample porch below is `samplePorch()` with `SAMPLE_PORCH_CONTEXT` from
`core/porch/porch-samples-test-support.ts`: 6000 by 2400 mm with the house to the north, the deck
top at -450, the deck bottom at -600, the grade at -1200, the plate at 2700, six square columns
of 150 mm, three beams, three aprons, four railing runs, one flight of four risers on the south
edge, and a hip roof of three planes.

---

## Pull request 1: the porch kind and the outline functions

### Cycle 1: the porch node and its parts

**Files:** test `core/scene/porch-scene-node.test.ts` (new); source
`core/scene/porch-scene-node.ts` (new), `core/index.ts`.

**Interfaces produced:**

```ts
export const PORCH_NODE_PREFIX = 'porch:'

export interface PorchSurfaces {
  floor: SurfaceRef
  ceiling: SurfaceRef
  columns: SurfaceRef
  piers: SurfaceRef
  steps: SurfaceRef
  railing: SurfaceRef
  trim: SurfaceRef
}

export interface PorchSceneNode extends ElementSceneNode, Omit<PorchGeometry, 'roof'> {
  id: string // `porch:<porchId>`
  kind: 'porch'
  name?: string
  surfaces: PorchSurfaces
  /** Unit direction that square columns and piers are turned to. */
  axis: Point
  roof?: RoofSceneNode // cycle 2
  /** Highest point above the floor's finished floor, in millimeters. */
  top: number
}

export interface PorchNodeContext {
  floor: Floor
  gradeElevation: number
}

export function porchSceneNode(porch: Porch, context: PorchNodeContext): PorchSceneNode
```

**RED**, with the sample porch and no roof (`samplePorch({ roof: undefined })` and its key
removed) on a floor `floor-1`:

- The node has the id `porch:porch-sample`, the kind `porch`, the element
  `{ kind: 'porch', id: 'porch-sample' }`, and the floor id `floor-1`, and
  `elementKey(node.element)` equals `node.id`.
- `porchId`, `area`, `levels`, `deck`, `aprons`, `columns`, `piers`, `beams`, `railings`, and
  `flights` equal the fields of `derivePorchGeometry(porch, context)`.
- `surfaces` holds `porch-floor`, `porch-ceiling`, and the `porch-part` references for
  `columns`, `piers`, `steps`, `railing`, and `trim`, each with the porch id.
- `axis` is the unit direction of the attached north edge. With no attached edge it is the
  direction of the first edge.
- `name` is copied when the porch has one, and the key is absent when it has none.
- `top` is 2700 (the beam tops). With no supports it is 450 (the railing top). With no supports
  and no railing it is -450 (the deck top).

**Commits:** `test: specify the scene node of a porch`, `feat: derive the scene node of a porch`, `refactor: ...`.

### Cycle 2: the roof of a porch as a roof node

**Files:** test `core/scene/porch-roof-node.test.ts` (new); source
`core/scene/porch-roof-node.ts` (new), `core/scene/porch-scene-node.ts`.

**Interfaces produced:**

```ts
export function porchRoofNode(porch: Porch, floor: Floor): RoofSceneNode | undefined
```

**RED**, with the sample porch, where `plain` is `roofSceneNode(porchRoof(porch), floor)`:

- The roof node has three planes. Each has the surface
  `{ kind: 'porch-roof', porchId, edgeId }` and the fallback `{ kind: 'porch-roof', porchId }`,
  and the same `edgeId`, `frame`, and `pieces` as the plane of `plain`.
- `trimSurface` is `{ kind: 'porch-part', porchId, part: 'trim' }`. `soffits`, `fascias`,
  `lines`, `plateHeight`, and `top` equal those of `plain`.
- With `roofEdge: 'gable'` on the east and west edges there are two gable walls. `outside` and
  `inside` are both the trim reference, and there is no `outsideFallback` key.
- With a wall of the floor under the east edge, the gable wall still has the thickness
  `DEFAULT_WALL_THICKNESS_MM` and the center offset 0.
- The node's `id` is `porch:porch-sample`, its `roofId` is `porch-sample`, its `element` is the
  porch reference, and its `floorId` is the floor's.
- A porch with no roof gives `undefined`.
- `porchSceneNode` carries the roof node as `roof` and has no `roof` key for a porch without
  one. With a roof, `top` is the larger of `roof.top` and the top of the other parts.

**Commits:** `test: specify the roof node of a porch`, `feat: carry the roof of a porch on its scene node`, `refactor: ...`.

### Cycle 3: the porch kind

**Files:** test `core/scene/porch-kind.test.ts` (new); source `core/scene/porch-kind.ts` (new),
`core/index.ts`.

**Interfaces produced:**

```ts
export const PORCH_KIND_ID = 'porch'
export const porchKind: ElementKind<PorchSceneNode>
```

**RED**, deriving with `deriveSceneGraph(project, createElementKindRegistry([porchKind]))`:

- A project with two porches on the lower floor and one on the upper gives three nodes under
  `elements.porch`, in floor order and then in the order of `floor.porches`, and
  `nodesOf(graph, porchKind)` returns them.
- A project with no porch has no `porch` entry in `elements`.
- After a wall edit, an opening edit, and a paint edit, the array and every node are the same
  objects as before.
- After an edit to one of two porches on a floor, the other keeps its node object and the array
  is a new one.
- A changed floor elevation, a changed `defaultCeilingHeight`, and a changed site grade each
  give a new node.
- A porch that `checkedPorch` rejects (planted in the project by the test) gives no node, and
  the other porches of the floor keep theirs.
- `scopeSceneGraph` to one floor keeps that floor's porch nodes only.
- Two derivers made by `createNodeDeriver` share no cache.

**GREEN:** memoize for each porch id on the `Porch` object, the floor's id, elevation, and
`defaultCeilingHeight`, and `resolveGradeElevation(project.site)`. Reuse the array through
`sameItems`, as the roof kind does. Do not add the kind to `BUILTIN_ELEMENT_KINDS`.

**Commits:** `test: specify the porch element kind`, `feat: add the porch element kind`, `refactor: ...`.

### Cycle 4: attached edges of a drawn outline

**Files:** test `core/porch/porch-attachment.test.ts` (new); source
`core/porch/porch-attachment.ts` (new), `core/index.ts`.

**Interfaces produced:**

```ts
export function withAttachedEdges(
  edges: readonly Pick<PorchEdge, 'id' | 'start' | 'roofEdge'>[],
  walls: Floor['walls'],
): PorchEdge[]
```

**RED:**

- A rectangle whose north edge lies on the outer face line of a straight wall 230 mm thick (115
  from its center line) has that edge `attached` and the other three `open`.
- An edge within `JOIN_DISTANCE_MM` of the face line is attached. One 5 mm away is open.
- An edge on the face line that does not overlap the wall along its length is open. One that
  overlaps it for part of its length is attached.
- An edge on the wall's center line is open.
- A rectangle in an inside corner has two attached edges.
- With no wall, every edge is open. (Dropped: the wall model has no curved wall yet, so there is nothing to test.)
- Ids, starts, and `roofEdge` values pass through unchanged.

**Commits:** `test: specify which edges of a porch outline are attached`, `feat: mark the edges of a porch outline that lie on a wall face`, `refactor: ...`.

### Cycle 5: steps fitted to a new outline

**Files:** test `core/porch/porch-steps-fit.test.ts` (new); source
`core/porch/porch-steps-fit.ts` (new), `core/index.ts`.

**Interfaces produced:**

```ts
export function stepsFittedTo(porch: Porch, outline: readonly PorchEdge[]): PorchSteps[]
```

**RED**, with the sample porch:

- With an unchanged outline the function returns `porch.steps` itself.
- With the south edge shortened so the flight would pass its end, the flight moves along the
  edge to stay inside it, and `checkedPorch` accepts the porch with the new outline and steps.
- With the south edge shorter than the flight, the flight is narrowed to fit.
- With the south edge now `attached`, the flight is dropped.
- With an outline that has no edge of the flight's `edgeId`, the flight is dropped.
- A flight that still fits is the same object as before.

**Commits:** `test: specify steps that follow an outline edit`, `feat: fit the steps of a porch to a new outline`, `refactor: ...`.

### One command for the outline and the steps

Done in pull request 1, after cycle 5. `floor/set-porch-outline` takes an optional `steps` list.
The factory `setPorchOutlineAndSteps(floorId, porchId, { outline, steps })` builds it, and the
handler calls `porchWithOutlineAndSteps` in `core/porch/porch-rules.ts`, which winds the outline
and checks the porch once. The list replaces the stored flights and is not wound again. A plain
`setPorchOutline` is unchanged. A plain edit does not merge into an earlier edit that carries
steps. ADR-0260 records the reasons.

---

## Pull request 2: porches in the 3D view

Start with the check named under "Dependencies and gates outside this plan".

### Cycle 6: the decking role and the role of each porch part

The owner ruled for the role on 2026-12-11 (decision 2), on the condition that each part picks
its role through its own entry.

**Files:** test `engine/materials/role-appearance-porch.test.ts`,
`engine/scene/porch-part-roles.test.ts` (both new); source
`engine/materials/material-provider.ts` (`SurfaceRole`), `engine/materials/role-appearance.ts` or
a new `engine/materials/porch-role-appearance.ts` if that file would pass 300 counted lines,
`engine/scene/porch-part-roles.ts` (new).

**Interfaces produced:**

```ts
// engine/scene/porch-part-roles.ts
/** The parts of a porch whose material a later field chooses. */
export type PorchMaterialPart = 'deck' | 'steps'
/** The neutral role each of those parts asks the material provider for. */
export const PORCH_PART_ROLES: Readonly<Record<PorchMaterialPart, SurfaceRole>>
```

**RED:**

- The neutral provider gives a material for `'decking'` with the color `0x9a8f80` and the name
  `decking`.
- It is drawn on the front side, is not transparent, and carries no polygon offset.
- The provider returns the same material object for the same role and reference.
- `PORCH_PART_ROLES` has exactly the keys `deck` and `steps`, and each holds `'decking'`.

**GREEN:** the table is the only place under `engine/scene/porch-*` that names `'decking'`.
Cycles 7 and 10 read their role from it. Do not add a material field, a parameter, or a second
table: the end state (wood and masonry decks, stoops, and stairs in any combination) is #1334,
and it replaces an entry with a lookup from the part's material.

**Commits:** `test: specify the decking role and the role of each porch part`, `feat: add a neutral decking material for the deck and steps of a porch`, `refactor: ...`.

### Cycle 7: the deck and the aprons

**Files:** test `engine/scene/porch-deck-builder.test.ts` (new); source
`engine/scene/porch-deck-builder.ts` (new).

**Interfaces produced:**

```ts
export function buildPorchDeck(node: PorchSceneNode, materials: MaterialProvider): THREE.Group
```

**RED**, with the node of the sample porch:

- The deck is two meshes. The first is the top face: the deck outline at height -450, with
  every triangle normal pointing up. The second holds the sides and the underside of a prism
  between -600 and -450.
- The top face asks `materials.material(PORCH_PART_ROLES.deck, surfaces.floor)` and carries
  `userData.surface` equal to `surfaces.floor`. The second mesh asks
  `materials.material('trim', surfaces.trim)` and carries `surfaces.trim`.
- The `uv` of the top face comes from `planSurfaceUvs` facing up, and the `uv` of the sides from
  `wallFaceUvs` with each side's outward normal, with the placement the provider gives.
- There are three apron meshes, one for each open edge, each an upright sheet from -1200 to
  -600 whose normal points out of the deck outline. Each asks for `'trim'` with `surfaces.trim`.
- A node with no apron (the deck bottom at the grade) builds no apron mesh.
- Vertices are in the floor group's space, found as the wall builder finds them.

**Commits:** `test: specify the deck and aprons of a porch in 3D`, `feat: build the deck and aprons of a porch in 3D`, `refactor: ...`.

### Cycle 8: columns, piers, and beams

**Files:** test `engine/scene/porch-support-builder.test.ts` (new); source
`engine/scene/porch-support-builder.ts` (new).

**Interfaces produced:**

```ts
export function buildPorchSupports(node: PorchSceneNode, materials: MaterialProvider): THREE.Group
```

**RED:**

- The sample node gives six column meshes. Each is a box 150 mm square, centered on its
  `position`, from its `bottom` to its `top`, with two sides parallel to `node.axis`.
- With `shape: 'round'`, each column is a cylinder of radius 75 with 24 sides.
- Each column asks `materials.material('trim', surfaces.columns)` and carries `surfaces.columns`.
- The sample node gives six pier meshes under the deck, each a box 300 mm square from -1200 to
  -600, turned to `node.axis`. With a pier height of 750, each pier rises to 300 (750 above the
  deck top) and the column starts there.
- Each pier asks `materials.material('masonry', surfaces.piers)` and carries `surfaces.piers`.
- There are three beam meshes. Each is a box along its `from` and `to`, `width` wide and
  centered on that line, from its `bottom` to its `top`. Each asks for `'trim'` with
  `surfaces.trim`.
- A column, pier, or beam whose top is not above its bottom builds no mesh.
- A node with no supports builds an empty group.

**Commits:** `test: specify the columns, piers, and beams of a porch in 3D`, `feat: build the columns, piers, and beams of a porch in 3D`, `refactor: ...`.

### Cycle 9: the railing

**Files:** test `engine/scene/porch-railing-builder.test.ts` (new); source
`engine/scene/porch-railing-builder.ts` (new), `core/porch/porch-dimensions.ts`, `core/index.ts`.

**Interfaces produced:**

```ts
// core/porch/porch-dimensions.ts
export const PORCH_RAIL_DEPTH_MM = 50
export const PORCH_RAIL_HEIGHT_MM = 50
export const PORCH_BOTTOM_RAIL_CLEARANCE_MM = 75

// engine/scene/porch-railing-builder.ts
export function buildPorchRailing(node: PorchSceneNode, materials: MaterialProvider): THREE.Group
```

**RED**, with the sample node:

- There are four meshes, one for each railing run.
- A run's mesh holds a top rail (a box along the run whose top is the run's `top`, 50 deep and
  50 wide), a bottom rail (the same section, its underside 75 above `deckTop`), and one box for
  each baluster, `BALUSTER_WIDTH_MM` square, from the top of the bottom rail to the underside of
  the top rail.
- The mesh has 12 triangles for each box: `12 * (2 + balusters.length)`.
- Each mesh asks `materials.material('trim', surfaces.railing)` and carries `surfaces.railing`.
- A run with no baluster still has its two rails.
- A node with no railing builds an empty group.

**Commits:** `test: specify the railing of a porch in 3D`, `feat: build the railing of a porch in 3D`, `refactor: ...`.

### Cycle 10: the steps

**Files:** test `engine/scene/porch-steps-builder.test.ts` (new); source
`engine/scene/porch-steps-builder.ts` (new).

**Interfaces produced:**

```ts
export function buildPorchSteps(node: PorchSceneNode, materials: MaterialProvider): THREE.Group
```

**RED**, with the sample node:

- There is one mesh for the flight. It holds one prism for each of the three treads, on the
  tread's `corners`, from the flight's `bottom` (-1200) to the tread's `top`.
- The highest vertex is at the top of the highest tread, one riser below the deck top.
- The mesh asks `materials.material(PORCH_PART_ROLES.steps, surfaces.steps)` and carries
  `surfaces.steps`.
- The `uv` of the tread tops comes from `planSurfaceUvs` and that of the upright faces from
  `wallFaceUvs`.
- A flight with no tread builds no mesh, and a node with no flight builds an empty group.

**Commits:** `test: specify the steps of a porch in 3D`, `feat: build the steps of a porch in 3D`, `refactor: ...`.

### Cycle 11: the ceiling and the roof

**Files:** test `engine/scene/porch-cover-builder.test.ts` (new); source
`engine/scene/porch-cover-builder.ts` (new).

**Interfaces produced:**

```ts
export function buildPorchCover(
  node: PorchSceneNode,
  materials: MaterialProvider,
  paint: Project['paint'],
): THREE.Group
```

**RED**, with the sample node:

- The ceiling is one flat mesh on `ceiling.outline` at 2700 whose normals point down. It asks
  `materials.material('trim', surfaces.ceiling)` and carries `surfaces.ceiling`.
- The group holds the planes that `buildRoofPlanes(node.roof, materials, paint)` builds: three
  meshes, each with `userData.surface` equal to its `porch-roof` reference with the edge id.
- The roofing material is asked with the plane's own reference when `paint` has no entry, and
  with `porch-roof:<porchId>` when `paint` has an entry under the whole porch roof only.
- The group holds the soffits and fascias of `buildRoofTrim(node.roof, materials)`, each with
  `userData.surface` equal to `surfaces.trim`.
- With gable edges on the east and west, the group holds the gable ends of
  `buildGableWalls(node.roof, materials, paint)`, and a pick on either face of one gives
  `surfaces.trim`.
- A node with no roof builds an empty group.

**Commits:** `test: specify the ceiling and roof of a porch in 3D`, `feat: build the ceiling and roof of a porch in 3D`, `refactor: ...`.

### Cycle 12: the porch element builder

**Files:** test `engine/scene-view/porch-element-builder.test.ts` (new); source
`engine/scene-view/porch-element-builder.ts` (new), `engine/index.ts`.

**Interfaces produced:**

```ts
export const porchBuilder: ElementBuilder<PorchSceneNode> // kind PORCH_KIND_ID
```

**RED:**

- The object built for a node holds five groups in this order: deck, supports, railing, steps,
  cover.
- Its root has `userData.element` equal to `{ kind: 'porch', id }` and `userData.entityId` equal
  to `porch:<id>`.
- The same node object keeps its built object, and a new node object for the same porch
  rebuilds it and retires the old one.
- Two porches on a floor give two children in node order.
- The `top` of the build is the largest `node.top`.

**Commits:** `test: specify the porch element builder`, `feat: add the porch element builder`, `refactor: ...`.

### Cycle 13: the kind and the builder are registered

**Files:** test `tests/cross-layer/porch-in-the-scene.test.ts` (new),
`engine/scene-view/builtin-builders.test.ts`, the test of `core/elements/builtin-kinds.ts`; source
`core/elements/builtin-kinds.ts`, `engine/scene-view/builtin-builders.ts`.
`tests/architecture/element-registrations.test.ts` must pass with no edit.

**RED:**

- `BUILTIN_ELEMENT_KINDS` has the kinds `chimney`, `roof`, `porch`, in that order, and
  `BUILTIN_ELEMENT_BUILDERS` ends with `roof`, `chimney`, `porch`.
- A project with floors at 0 and 3000 and the sample porch on the lower floor: the porch group
  is under the lower floor's group, and the lowest vertex of an apron is at the grade in world
  space.
- The view scoped to the upper floor holds no porch. The view scoped to the lower floor holds
  it.
- Every porch mesh casts and receives shadows.
- A wall edit rebuilds no porch group. A deck drop edit rebuilds that porch and no other
  element. A site grade edit rebuilds the porch.
- A project with a porch only reports geometry (`sceneGraphHasGeometry`).
- With a plate height above the top of the walls, `extent.buildingTopWorld` is the floor's
  elevation plus `node.top`.
- A project with no porch builds the same scene as before this cycle (`expectSameScene`
  against the fixtures of the element plan).
- `resourceCounts()` returns to its first value after adding and removing a porch with
  `frameDrawn` between.

**Commits:** `test: specify porches in the scene view`, `feat: register the porch kind and its builder`, `refactor: ...`.

### Cycle 14: "Show roof" hides every roof cover

The owner ruled for the shared tag on 2026-12-11 (decision 1). If cycle 28 of the element plan
("Show roof") is not built yet, fold the tag into that cycle and keep only the porch bullets
here.

**Files:** test `engine/scene-view/scene-view-roof-cover.test.ts` (new); source
`engine/scene-view/element-builder.ts`, `engine/scene-view/scene-view.ts`,
`engine/scene-view/roof-element-builder.ts`, `engine/scene-view/porch-element-builder.ts`.

**Interfaces produced:**

```ts
/** Set on an object the view detaches while roofs are hidden. */
export const ROOF_COVER = 'roofCover'
```

**RED:**

- With `showRoof` false, no plane, gable end, soffit, fascia, or ceiling of a porch is under
  `view.root`. Its deck, supports, railing, and steps stay.
- The one-floor view needs no bullet of its own: the live view passes `showRoof` as false there
  (element plan, cycle 28), so the cover of a porch hides with the house roofs.
- House roofs hide as before: `engine/scene-view/scene-view-show-roof.test.ts` passes with no
  edit.
- An object tagged `ROOF_COVER` by a builder the view does not know hides as well (a test
  builder).
- A pick straight down through a hidden porch roof hits the deck top and gives the
  `porch-floor` reference.
- Turning `showRoof` back on mounts the same objects under the same parents, and no `build` is
  called.
- `resourceCounts()` is the same with the cover hidden as with it shown, `dispose` frees a
  hidden cover, and `extent.buildingTopWorld` does not change with the toggle in the whole-building view. In the
  one-floor view a hidden cover leaves it out.

**GREEN:** the view detaches each object tagged `ROOF_COVER` from its parent while `showRoof` is
false and attaches it again when it turns true. The roof builder tags the root of each roof, and
the porch builder tags its cover group. The view no longer names `ROOF_KIND_ID`.

**Commits:** `test: specify roof covers that follow the Show roof toggle`, `feat: hide porch roofs and ceilings with the Show roof toggle`, `refactor: ...`.

### The scene baselines (the `test(e2e):` commits)

1. **Harness fixtures.** `bridge/react/porch-harness-fixtures.ts` (new, a test asset by its
   name) adds two entries, spread into `HARNESS_FIXTURES`. Each is the room of the roof
   fixtures (6000 by 4000 mm, walls 2700 high) with a site grade 600 mm below the floor, derived
   with `deriveSceneGraph(project, BUILTIN_ELEMENT_KINDS)`.
   - `porch`: a porch 6000 by 2400 mm on the south wall with round columns of 150 mm on piers
     750 high and 400 wide, a railing 750 high, one flight 1200 wide at the middle of the south
     edge, and a hip roof at pitch 0.25 with an overhang of 300.
   - `porch-stoop`: a deck 1800 by 1200 mm at the middle of the south wall with one flight, no
     supports, no railing, and no roof.
2. **Harness baselines.** Two cases in `e2e/tests/scene-visual-regression.spec.ts` with
   `captureShell(page, '&scene=<name>', 'scene-<name>-webgl.png')`, for macOS and Linux.
3. Look at each new image before committing it: the columns stand on the piers, the railing
   stops at the steps, the steps reach the ground, the roof meets the wall, the gable ends (if
   any) are closed, and no surface flickers between two runs. Then confirm that no other
   baseline changed.

**Commits:** `test(e2e): add porch fixtures to the scene harness`, `test(e2e): pin the porch scenes to baselines`.

---

## Pull request 3: the porch in the plan

Start with the contract check: the landed `PlanPrimitive`, `PlanLayer`, `PlanInk`, the
signature of `planPrimitives`, and where each drawer turns an ink into a color.

### Cycle 28: the surface fill ink in every output palette

This cycle runs first in the pull request. The owner ruled on 2026-12-11 (decision 3) that the
deck takes a light fill now and does not wait for #1272. Slice 5 has a plan, but the file
names below follow the outline: use the files that landed, and list each difference in the
contract check. "Output" means every drawer that resolves a `PlanInk`: the plan canvas and the
SVG writer today. If slice 5 landed a third output, it gets the ink as well.

**Files:** test: the test of the ink list in `core/`, the test of each drawer's ink table,
`editor/plan/plan-palette.test.ts`, a test beside `editor/design-system/dark-canvas.test.ts` for
the token; source: the `PlanInk` list in `core/`, the canvas drawer's ink table,
`editor/plan/plan-palette.ts`, `editor/design-system/tokens.css`,
`editor/design-system/tokens-arris.css`, the SVG writer's palette in `core/export/svg/`.

**Interfaces produced:** one more member of `PlanInk`, the surface fill, named as slice 5 names
its inks (`surfaceFill` below), and `surfaceFill: string` on `PlanPalette`.

**RED:**

- `PlanInk` has the surface fill, and the list has no other new member.
- Every member of `PlanInk` has a color in the ink table of each output. The test walks the
  list, so an ink with no entry in one palette fails it.
- `PlanPalette.surfaceFill` is read from the token `--color-canvas-surface-fill`, and
  `DEFAULT_PLAN_PALETTE.surfaceFill` is `#efe7d6`.
- The token is set in each theme block that sets `--color-canvas-room-fill`: light and dark in
  `tokens.css`, light and dark in `tokens-arris.css`. In each block the resolved color differs
  from the room fill and from the poche, and it lies between the two in lightness.
- The canvas drawer fills a polygon that carries the surface fill with `palette.surfaceFill`,
  and it strokes the same polygon with the outline ink.
- The SVG writer writes a polygon that carries the surface fill with its palette's color for
  that ink, `#e4e8ec`, which differs from its room fill and from its cut fill.
- A drawing with no primitive that carries the surface fill is the same as before, on the
  canvas and in the SVG export.

**GREEN:** first colors, which the owner accepted on 2026-12-11 as first guesses to tune at the baseline review: `#efe7d6` for the
light canvas, `var(--ink-800)` for the dark canvas, `#e4e8ec` for the SVG export, and for the
second design language a color of its own ramp between its room fill and its poche in each
theme. No draw routine holds a color literal for the ink.

**Commits:** `test: specify the surface fill ink of the plan`, `feat: add a surface fill ink to every plan palette`, `refactor: ...`.

### Cycle 15: the deck, the piers, and the columns in the plan

**Files:** test `core/scene/porch-plan-primitives.test.ts` (new); source
`core/scene/porch-plan-primitives.ts` (new), `core/scene/porch-kind.ts` (the `planPrimitives`
field, one line).

**Interfaces produced:**

```ts
export function porchPlanPrimitives(node: PorchSceneNode, context: PlanContext): PlanPrimitive[]
```

`PlanContext` stands for the context type slice 5 gives `planPrimitives`.

**RED**, with the sample node:

- The first primitive is a polygon on the deck outline, in the layer below the walls, with an
  outline stroke and the surface fill ink of cycle 28 (decision 3).
- Each column is a polygon in the layer at the walls with the cut fill and an outline stroke: a
  square of 150 mm turned to `node.axis`, or, for a round column, a regular polygon of 16
  corners on a circle of radius 75.
- The sample's piers end under the deck and give no primitive. With a pier height of 750, each
  pier is a square outline of the pier width in the layer below the walls, listed before the
  columns.
- A node with no supports gives the deck only.
- The primitives carry no color, only inks.
- For a floor other than the porch's host floor the function returns an empty list.

**Commits:** `test: specify the deck, piers, and columns of a porch in the plan`, `feat: describe the deck, piers, and columns of a porch for the plan`, `refactor: ...`.

### Cycle 16: the railing, the steps, and the roof lines in the plan

**Files:** test `core/scene/porch-plan-lines.test.ts` (new); source
`core/scene/porch-plan-lines.ts` (new), `core/scene/porch-plan-primitives.ts`.

**RED**, with the sample node:

- Each railing run is a polyline from its `from` to its `to`, in the layer below the walls,
  with an outline stroke.
- Each tread is a polygon on its `corners` with an outline stroke and no fill.
- Each flight with a tread has one arrow, and it points up to the deck (decision 3): a
  polyline along the middle of the flight from the outer edge of the lowest tread to the deck
  edge, and a polyline for the arrowhead at the deck end. The barbs follow two named fractions
  of the flight's width and length.
- A flight with no tread has no arrow.
- Sample node: one two-point polyline per node.roof.lines entry, in order, eight, aboveWalls, dash
  'hidden', no fill. Three eaves + three abutment pieces stroke hiddenLine; hips (6300,-300)->(3600,2400)
  and (2400,2400)->(-300,-300) stroke lightHiddenLine.
- roofEdge 'gable' on east and west: four polylines (eave, two rakes, abutment), all hiddenLine,
  closing the rectangle (-300,-300) to (6300,2400).
- roofEdge 'gable' on south: ridge (3000,2400)->(3000,-300) lightHiddenLine.
- For each node the roof part equals roofPlanPrimitives(node.roof, context).
- A node with no roof gives no aboveWalls primitive.

**Commits:** `test: specify the railing, steps, and roof lines of a porch in the plan`, `feat: describe the railing, steps, and roof lines of a porch for the plan`, `refactor: ...`.

### The pins of pull request 3 (the `test:` commits)

No production code is expected here, because both drawers are generic. A failure is a defect in
slice 5 or in cycles 15 and 16.

1. `tests/cross-layer/porch-in-the-plan.test.ts`: the canvas drawer draws every primitive of a
   porch on its host floor and fills the deck with `palette.surfaceFill`; the treads are not
   filled; with "Roof lines" off the roof lines are not drawn and the rest is; the SVG export holds
   the deck with the surface fill color of its palette, the columns, and the dashed roof lines.
2. A story of the plan symbol beside the plan drawer's stories, with the sample porch, a round
   column on piers, and a stoop, in the light and the dark theme. Its baselines come from
   `refresh-story-baselines.yml`. Look at the deck fill in each: it reads apart from a room and
   from the ground, and it is not taken for a cut element.

**Commits:** `test: pin the porch in the plan drawing and the SVG export`, `test: add a story of the porch plan symbol`, `test(e2e): pin the porch plan symbol story to a baseline`.

---

## Pull request 4: select, move, and edit a porch

Start with the contract check: the hit fields of slice 6, the two functions of slice 7, and
`ElementInspectorProps` of slice 8. Cycle 18 uses `withAttachedEdges` of cycle 4.

### Cycle 17: bounds, hit test, priority, and label

The hit fields of slice 6 were built in `docs/plans/2026-12-13-element-selection-and-hit-test.md`.

**Files:** test `core/scene/porch-hit.test.ts` (new); source `core/scene/porch-hit.ts` (new),
`core/scene/porch-kind.ts`.

**RED**, with the sample node:

- `bounds` is the box around the deck outline, the treads, and the roof lines (300 mm beyond
  the deck on the three open sides).
- `hitTest` accepts a point inside the deck, a point on a tread, and a point outside the deck
  edge within the tolerance. It rejects a point under the roof beyond the tolerance and a point
  inside the house.
- `hitPriority` is above the room's and below the furniture's and the opening's (the test reads
  the priorities of those kinds, or their constants if they have no descriptor yet).
- `label` is the porch's `name` when it has one, and "Porch 1" and "Porch 2" by index when it
  has none.
- A 3D pick on a porch mesh gives the porch element; this is already built and tested in
  `tests/cross-layer/porch-in-the-scene.test.ts`, so it needs no RED here.

**Commits:** `test: specify how a porch is hit and labeled`, `feat: let a porch be hit and labeled`, `refactor: ...`.

### Cycle 18: remove and translate

**Files:** test `core/scene/porch-edits.test.ts` (new),
`tests/cross-layer/porch-shared-commands.test.ts` (new); source `core/scene/porch-edits.ts` (new),
`core/scene/porch-kind.ts`, `core/porch/` (the shared removal),
`core/commands/handlers/porch-command-handlers.ts`.

**RED:**

- `remove(project, ['porch-sample'])` gives a project without the porch and without every paint
  entry that `isPorchPaintKey` names for it. Other porches and other paint entries stay.
- Removing the last porch of a floor removes the floor's `porches` key.
- `translate(project, ['porch-sample'], { x: 500, y: 0 })` moves the `start` of every outline
  edge by the delta. The steps, the parameters, and the paint entries are the same values.
- After a move the edge kinds are those of `withAttachedEdges` with the floor's walls, except
  that an edge that holds a flight stays `open` (decision 7, ruled on 2026-12-11). A porch
  moved along its wall keeps its kinds, one moved away from every wall has four open edges, and
  one moved so that another edge lies on a wall face has that edge attached.
- A porch moved so that the edge with its flight lies on a wall face keeps that edge `open` and
  keeps the flight, and `checkedPorch` accepts the result.
- A porch moved against another porch keeps the edge between them `open`: only a wall attaches
  an edge (spec section 11.1).
- An id that names no porch leaves the project object as it is, for both functions.
- `elements/remove` with a porch and a wall is one undo step, and the undo restores the porch
  and its paint entries.
- `elements/translate` with a porch coalesces during a drag into one undo step.
- `floor/remove-porch` behaves as before: its existing tests pass with no edit.

**Commits:** `test: specify removing and moving a porch through the shared commands`, `feat: remove and move a porch through the shared commands`, `refactor: ...`.

### Cycle 19: the inspector fields

**Files:** test `editor/elements/porch/porch-inspector.test.tsx`,
`editor/elements/porch/porch-inspector.stories.tsx` (both new); source
`editor/elements/porch/porch-inspector.tsx`, `editor/elements/porch/porch-editor.ts` (both new),
the editor's entry list.

**RED:**

- A selected porch shows labeled fields for the deck drop, the plate height, the wall tie, the
  supports (on or off, shape, column width, largest spacing, pier height, pier width), the
  railing (on or off, height), and the roof (on or off, pitch, overhang).
- An edit of the deck drop dispatches one `setPorchParameters` whose parameters hold the edited
  deck drop and every other parameter the porch has. The same holds for each other field.
- Turning the supports off dispatches the parameters with no `supports` key, and the support
  fields are hidden. Turning them on gives the supports of the floor's period preset, or of the
  Unknown preset when the period's preset has none (the presets arrive in cycle 22; until then
  the test passes the values in through the entry's props).
- The control "Use wall height" dispatches the parameters with no `plateHeight` key, and the
  field then shows the floor's wall height as a placeholder.
- A value the rules refuse leaves the document unchanged and shows the rule's message at the
  field.
- The area shows `porchArea` in the project's area unit and is not editable.
- The pitch field shows the pitch as the roof inspector's does.
- Scrubbing a field coalesces into one undo step.

**Commits:** `test: specify the porch inspector fields`, `feat: edit a porch in the inspector`, `refactor: ...`.

### Cycle 20: the steps list and the notice

**Files:** test `editor/elements/porch/porch-steps-list.test.tsx` (new), the stories of cycle 19;
source `editor/elements/porch/porch-steps-list.tsx` (new),
`editor/elements/porch/porch-inspector.tsx`.

**RED:**

- The inspector lists each flight with labeled fields for its position along its edge, its
  width, and its tread depth, and names the edge it is on by its side of the porch.
- An edit of a field dispatches `setPorchSteps` with the whole list and the one change.
- "Remove" on a flight dispatches the list without it, and one undo restores it.
- With a flight that has no riser, the inspector shows the notice "The deck is at or below the
  ground, so these steps have no risers". With every flight at one riser or more, it shows none.
- A porch with no flight shows an empty list and no notice.

**Commits:** `test: specify the steps list and the notice of the porch inspector`, `feat: list and edit the steps of a porch in the inspector`, `refactor: ...`.

### Cycle 21: "Add steps"

The owner ruled for the button on 2026-12-11 (decision 6).

**Files:** test `core/porch/new-porch-steps.test.ts`,
`editor/elements/porch/porch-add-steps.test.tsx` (both new); source
`core/porch/new-porch-steps.ts` (new), `editor/elements/porch/porch-steps-list.tsx`,
`core/index.ts`.

**Interfaces produced:**

```ts
export interface NewPorchStepsAt {
  edgeId: string
  position: number
}
/** The steps list with one more flight, or undefined when no open edge has room for one. */
export function withNewPorchSteps(porch: Porch, at?: NewPorchStepsAt): PorchSteps[] | undefined
```

**RED:**

- With no `at`, the new flight is at the middle of the longest open edge that has no flight,
  1200 wide with treads 280 deep, and the porch with the new list passes `checkedPorch`.
- With `at`, the flight is centered on the position and moved along the edge until it fits.
- On an edge shorter than 1200 the flight is as wide as the edge allows.
- The new flight's id is unique in the porch and holds no colon.
- With every open edge taken and no `at`, the function gives `undefined`, and the button is
  unavailable with the reason "Every open side has steps". (Since ADR-0287 the reason reads "No
  open side has room for steps", because an open edge can hold more than one flight.)
- Activating "Add steps" with the keyboard dispatches `setPorchSteps` with the list of
  `withNewPorchSteps(porch)`.

**Commits:** `test: specify adding steps to a porch`, `feat: add steps to a porch from the inspector`, `refactor: ...`.

---

## Pull request 5: the Porch tool

Cycles 22 and 23 are core only. Start cycles 24 to 27 with
the contract check: `ElementToolEntry` of slice 9 and the corner snap of the Roof tool.

### Cycle 22: the porch presets

The owner took the table of decision 4 as first guesses on 2026-12-11. The values sit in this
one registry file, so a correction from the period sources is one edit.

**Files:** test `core/registries/porch-presets.test.ts` (new); source
`core/registries/porch-presets.ts` (new), `core/index.ts`.

**Interfaces produced:**

```ts
export interface PorchPreset extends RegistryEntry {
  deckDrop: number
  supports?: PorchSupports
  railing?: PorchRailing
  roof?: { form: RoofForm; pitch: number; overhang: number }
  steps?: { width: number; treadDepth: number }
}
export const builtinPorchPresets: Registry<PorchPreset>
export function porchPresetFor(period: PeriodId): PorchPreset
```

**RED:**

- Every id of `builtinPeriods` has a preset, and an id that is not registered takes the
  `unknown` entry.
- The values are those of the table in decision 4 of the spec: for `victorian`, round columns
  of 150 at 2400, piers 750 high and 400 wide, a railing 750 high, and a hip roof at 0.25 with
  an overhang of 300; for `postwar`, no supports, no railing, and no roof; `colonial` and
  `early-republic` equal `unknown` in every value.
- Every preset has a deck drop of 50 and steps 1200 wide with treads 280 deep.
- In every preset with supports, the largest spacing is above the column width and the pier
  width.

**Commits:** `test: specify the porch presets of each period`, `feat: add porch presets for each period`, `refactor: ...`.

### Cycle 23: the starting porch

**Files:** test `core/porch/starting-porch.test.ts` (new); source `core/porch/starting-porch.ts`
(new), `core/index.ts`.

**Interfaces produced:**

```ts
export interface StartingPorchOptions {
  id: string
  corners: readonly [Point, Point, Point, Point]
  walls: Floor['walls']
  period: PeriodId
}
export function startingPorch(options: StartingPorchOptions): Porch
```

**RED**, with a rectangle 6000 by 2400 mm whose north edge lies on a wall face:

- For `victorian`, the porch has the attached north edge, the preset's supports, railing, deck
  drop, and roof values, and no `roofEdge` key on any edge. `roofFormOf` of its roof outline is
  `hip`, and `checkedPorch` accepts it.
- For `contemporary`, `roofFormOf` of its roof outline is `shed`, and the eave is the south
  edge.
- For `postwar`, the porch has no `supports`, `railing`, or `roof` key.
- Every preset with steps gives one flight at the middle of the longest open edge, as
  `withNewPorchSteps` places it.
- Corners given clockwise give the same porch as the same corners counterclockwise.
- A rectangle away from every wall has four open edges, and `checkedPorch` accepts it.
- Edge ids and the flight id are unique and hold no colon.
- A rectangle with no area throws the rule's message.

**Commits:** `test: specify the starting porch of a drawn rectangle`, `feat: build the starting porch of a drawn rectangle`, `refactor: ...`.

### Cycle 24: the Porch tool, with the pointer

**Files:** test `editor/elements/porch/porch-tool.test.ts`, a story of the tools panel (both
new); source `editor/elements/porch/porch-tool.ts` (new), `editor/elements/porch/porch-editor.ts`.

**RED:**

- The tools panel lists a tool labeled "Porch", and the status bar shows that label while it is
  active.
- The first click sets a corner, snapped to the outer face of a wall as the Roof tool snaps.
  Moving the pointer shows the rectangle and marks the edges that would be attached.
- The second click dispatches one `addPorch(floorId, porch)` where `porch` is
  `startingPorch` of the two corners, the active floor's walls, and
  `resolvePeriod(project, floorId)`.
- The new porch is selected by its element reference.
- One undo removes the porch.
- The cancel key drops a half-drawn rectangle and adds nothing.
- A second click on the first corner adds nothing.
- A porch the rules refuse adds nothing and shows the rule's message as a notice.

**Commits:** `test: specify the Porch tool`, `feat: draw a porch with the Porch tool`, `refactor: ...`.

### Cycle 25: the Porch tool, from the keyboard

**Files:** test `editor/elements/porch/porch-tool-keyboard.test.tsx` (new); source
`editor/elements/porch/porch-tool.ts`, a new file beside it if it would pass the line limit.

**RED:**

- With the tool active and the plan focused, the arrow keys move the corner candidate by the
  step the wall tool uses, and the activation keys set a corner (ADR-0115).
- Two corners set with the keyboard dispatch the same command as two clicks at those points.
- The cancel key drops the first corner.
- The candidate and each set corner are announced as the wall tool announces its points.
- The new porch has a proxy in the accessible overlay with the label of cycle 17, and activating
  the proxy selects the porch.

**Commits:** `test: specify the Porch tool from the keyboard`, `feat: draw a porch from the keyboard`, `refactor: ...`.

### Cycle 26: steps by a click on an open edge

**Files:** test `editor/elements/porch/porch-steps-placement.test.ts` (new); source
`editor/elements/porch/porch-steps-placement.ts` (new),
`editor/elements/porch/porch-steps-list.tsx`.

**RED:**

- Pressing "Add steps" with the pointer arms one placement, and the plan shows which edges are
  open. It arms one click: after a flight is added, the next click places nothing.
- A click within the hit tolerance of an open edge of the selected porch dispatches
  `setPorchSteps` with the list of `withNewPorchSteps(porch, { edgeId, position })`, where the
  position is the foot of the click on the edge. The placement then ends.
- A click on an attached edge, or away from the porch, adds nothing and keeps the placement
  armed.
- The cancel key ends the placement and adds nothing.
- One undo removes the new flight.

**Commits:** `test: specify placing porch steps with a click`, `feat: place porch steps by clicking an open edge`, `refactor: ...`.

### Cycle 27: handles on a selected porch

The owner ruled for the handles on 2026-12-11 (decision 5). Before RED, read the Roof tool's
handle code. If it cannot serve a second kind without an edit to roof files, stop and tell the
orchestrating session. The orchestrating session asks the owner before it moves the handles to
an issue of their own, because the ruling asks for them.

The handles resize one rectangle. With the ruling the owner said that L-shaped and wrap-around
porches "are common and need to be definable in the UI". This cycle does not give that: see
spec section 11.1. Do not add a handle that makes an outline that is not convex, and do not
attach an edge to another porch.

**Files:** test `editor/elements/porch/porch-handles.test.ts` (new); source
`editor/elements/porch/porch-handles.ts` (new), `editor/elements/porch/porch-editor.ts`.

**RED:**

- A selected porch shows a handle at each corner and at the middle of each edge.
- Dragging an edge handle moves that edge along its normal and keeps the outline a rectangle.
  Dragging a corner handle moves the two edges that meet there.
- Each step of a drag dispatches one `setPorchOutlineAndSteps` with the outline passed through
  `withAttachedEdges` and `stepsFittedTo(porchAtDragStart, outline)`, where `porchAtDragStart`
  is the porch as it was when the drag began.
- A whole drag is one undo step, and the undo restores the outline and the steps.
- An edge dragged onto a wall face becomes attached, and its flight is dropped.
- The porch roof has no handle of its own. After a drag, the roof lines of the node follow the
  new outline at the overhang.
- For an outline that is not a rectangle (a document written outside the editor), the handles
  do what the roof's handles do for such an outline. Read that in the contract check.
- A drag the rules refuse (an outline with no area) leaves the porch at its last accepted shape.
- The handles work from the keyboard as the roof's do.

**Commits:** `test: specify the handles of a selected porch`, `feat: resize a porch with corner and edge handles`, `refactor: ...`.

### The journey (the `test(e2e):` commits)

1. `e2e/journey-coverage.json` gains
   `{ "id": "draw-porch", "title": "draws a porch against a wall and edits it", "status": "required" }`.
2. `e2e/tests/journeys/draw-porch.spec.ts`: draw a room, pick the Porch tool, draw a rectangle on
   the outside of the south wall, see the porch in the plan and its proxy in the overlay, change
   the pier height in the inspector, undo twice, and see the porch gone.
3. The pull request body says "Closes #79" and lists every file the five pull requests touched
   outside the porch's own files, with the list each one is (spec section 10).

**Commits:** `test(e2e): add the journey of drawing a porch`.

---

## Review focus

- **No second assembly path.** No file under `bridge/` or `app/` names the porch, except the
  harness fixture.
- **Registration timing.** Nothing before cycle 13 adds `porch` to a built-in list.
- **Memo keys.** The porch node rebuilds on the porch, the floor's id, elevation, and wall
  height, and the grade, and on nothing else. A wall edit must not rebuild it.
- **Surface references.** Every mesh that takes a finish carries one, and the roof planes carry
  `porch-roof` references, never `roof-plane`.
- **Whole parameter sets.** Every `setPorchParameters` the inspector sends has all the
  parameters the porch has.
- **Draw calls.** One mesh for each railing run and each flight.
- **The numbers of decision 4.** They are first guesses and sit in one registry file.
- **The role entries.** No porch build function names `'decking'`. The deck and the steps read
  `PORCH_PART_ROLES` (#1334 replaces the entries).
- **The surface fill.** Every output palette has it, in every theme, and no draw routine holds
  a color for it.
- **One rectangle.** Nothing in the tool or the handles makes an outline that is not convex or
  attaches an edge to another porch (spec section 11.1).

## Risks

- **A slice contract differs from the outline.** The contract check at the start of pull
  requests 3 to 5 is the guard. The cycles name behaviors, so most differences change a
  signature and not a RED bullet.
- **The roof build functions do not fit the nested node.** Checked before cycle 7.
- **A gable end draws in the wall color.** `buildGableWalls` asks for the wall roles. Look at it
  in the baseline review; if it reads badly, the fix is a role argument on that function, which
  is a roof file and needs the orchestrating session.
- **A flight lost in the middle of a drag** (cycle 27). Resolved. Each drag step fits the steps
  from the porch as it was when the drag began, and sends them with the outline in one
  `setPorchOutlineAndSteps`, so an edge that snaps to a wall face on its way no longer drops
  its flight for good.
- **Two commands in one drag** (cycle 27). Resolved. The outline and the steps go in one
  command, which coalesces with its own type, so a drag is one undo step.
- **The rule on the largest spacing (#1330).** The owner asked the porch rules to refuse a
  spacing below the column or pier width (ADR-0259, rulings of 2026-12-11). It is not in this
  plan. Cycle 22 keeps the presets clear of it, and the inspector shows the rule's message when
  it lands.
- **The palettes of slice 5 differ from the outline** (cycle 28). The contract check lists the
  outputs and where each keeps its colors. If an output has no palette to add to, stop for a
  ruling.
- **The roof's handle code does not serve a second kind** (cycle 27). The cycle stops, and the
  owner decides whether the handles get their own issue.
- **Wrap-around porches.** The owner called them common. A user who draws two rectangles gets a
  railing, columns, and an eave between them (spec section 11.1). If a review asks for a fix
  inside this plan, stop: the answer needs the issue's design.
- **Negative heights.** The aprons, piers, and steps reach below the floor's finished floor.
  The ground plane sits at the grade, so they end on it. The baselines show a gap or a buried
  part.
- **Overlapping roofs.** A porch roof passes through a house roof or the wall above it until
  the pass of roofs slice 3. The `porch` fixture keeps the porch roof below the house eave.

## Not in this plan

- Finishes, the finish section of the inspector, plan tints, and the texture frames (#1272).
- The pass that hides overlapping roof parts.
- Wood and masonry decks, stoops, and stairs in any combination (#1334).
- Placing piers, columns, and flank stations by hand (#1331).
- The rule on the largest spacing (#1330).
- Copy, paste, mirror, and rotation (element slice 13).
- L-shaped and wrap-around porches: an outline that is not a rectangle in the tool or the
  handles, an edge joined to another porch, and roof form controls in the porch inspector
  (spec section 11.1; #1336, public-beta).
- Period detail and handrails on the steps.
- The roof of a lower porch in the plan of the floor above.
- Stage two of the scene view.
