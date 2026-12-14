# Element selection, the plan hit test, the marquee, and the 3D pick: implementation plan

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads
> implementation source and the implementer never reads test source. Every cycle ends with a
> `refactor:` commit, empty when the review finds nothing.

## Decisions the owner has made

1. **The house first** (decision 7 of section 15 of the element descriptor spec, 2026-12-07).
   After the roof and the chimney draw in 3D and in the plan, selection comes next (this plan),
   then the shared commands, the inspector, and the tools.
2. **Slices 6, 7, and 8 are built before the porch's fourth pull request** (project decision of
   2026-12-13). The porch kind is already registered on `main`, so this plan gives the porch its
   hit fields and its label. That is cycle 17 of the porch plan, built here.
3. **Plan primitives stay as slice 5 left them** (ADR-0261). This plan adds no layer, no ink,
   and no shape.

ADR-0262 is written with this plan and is **accepted** as a project decision of 2026-12-13. It
records the points where this plan adds to the spec (see "Decisions in this plan"). The four
behavior changes for existing kinds are listed in it for the owner's review. Two conditions
come with it. No release is cut between pull request 3 and slice 7 reaching `main`. Pull
request 4 runs last, never ahead of slices 7 and 8.

---

**Goal:** Every element kind says, through its core descriptor, where it is in the plan, when a
point hits it, when a marquee takes it, and what it is called. One plan hit test, one marquee,
one list of accessible proxies, and one 3D pick read those fields and return element
references. A roof, a chimney stack, and a porch can then be selected in the plan with the
mouse and the keyboard. A furniture piece is named `furniture:<id>` everywhere, which fixes its
label in the 3D view. This is slice 6 of the element descriptor work, epics #688 and #689.

**Spec:** `docs/specs/2026-12-07-element-descriptors-and-scene-view.md`, sections 2.1, 4, 5.4,
8, 11, and the slice table of 14.2. Decision records: ADR-0257 (element kinds and the element
reference), ADR-0224 (one 3D pick gives the selection and the paint target), ADR-0258 (the
scene view), ADR-0260 (the porch kind), ADR-0261 (plan primitives), ADR-0262 (written with this
plan).

**Architecture:** `core/elements/element-hit.ts` and `core/elements/element-label.ts` hold the
vocabulary. Each kind writes its hit fields in a `*-hit.ts` file and its label in a
`*-label.ts` file beside the kind, and its kind file gains two lines. The seven kinds that
existed before the registry (wall, room, opening, dimension, stair, furniture, underlay) get a
kind file here, so the registry holds all ten kinds. One function in `core/scene/` collects the
label of every element. In `editor/plan/`, one hit test, one marquee, and one proxy list walk
the registry and the scene graph. None of them receives a kind by name. The engine's pick
returns `{ element, surface }`. The selection store takes references and keeps keys inside.

**Tech stack:** TypeScript, the scene graph in `core/scene/`, the selection store in
`bridge/selection/`, the plan canvas in `editor/plan/`, the pick and the object tags in
`engine/scene/` and `engine/scene-view/`, and Playwright for one journey and the story
baselines.

Line numbers below are as of `main` at `01f7d51bb`.

## What the user sees when this lands

| What changes on screen                                                                        | Cycles   |
| --------------------------------------------------------------------------------------------- | -------- |
| Nothing, through pull request 1                                                               | 1 to 13  |
| A furniture piece in the 3D view is announced by its name, not by its raw id                  | 15, 17   |
| A stack, a roof, and a porch in the 3D view are announced as "Chimney 1", "Roof 1", "Porch 1" | 17       |
| A named room in the 3D view is announced by its name ("Room Kitchen")                         | 11, 17   |
| A click on a stack, a roof line, or a porch in the plan selects it                            | 18, 19   |
| A selected or hovered stack, roof, or porch is drawn in the selection or hover color          | 22, 23   |
| A marquee takes stacks, roofs, porches, stairs, and furniture                                 | 20       |
| With "Roof lines" off, a roof cannot be clicked or taken by a marquee                         | 21       |
| Every element in the plan has a keyboard proxy; a wall reads "Wall 1, 3000 mm"                | 24       |
| A room inside another room is the one selected by a click inside it                           | 9, 19    |
| Zoom to fit frames the eaves, a porch, and a stack outside the walls                          | 25       |
| Nothing: the selection store and the engine tags change shape only                            | 26 to 30 |

Pull request 1 changes one thing a user could meet: a roof too thin to have a face now gives
no node, so it is no longer in the scene graph (#1352).

Delete, nudge, and drag still act on the kinds they act on today. A selected roof, stack, or
porch cannot be deleted or moved until slice 7.

## Global constraints

- Every change to the document goes through `dispatch(command)`. This plan adds no command, no
  stored field, and no schema revision. `pnpm schema:check` must report no change.
- `core/` imports nothing outside `core/`. `core/elements/` never imports
  `core/scene/scene-graph.ts`, so `tests/architecture/import-cycles.test.ts` stays green. The
  label collector therefore lives in `core/scene/`.
- `session/` gains no DOM global. `engine/` stays the only importer of Three.js. `bridge/`
  reads the engine through `engine/index.ts`.
- A registry is passed as a value. The plan hit test, the marquee, the proxy list, and the
  label collector take the registry as an argument. In the editor, one React context holds the
  registry (cycle 19), and its default is the built-in registry.
- A shared operation names no kind. The files under "No kind in the shared code" in "Review
  focus" must hold no kind id, no node prefix, and no import of a kind file.
- The selection holds element keys. A node id is not a key: a chimney stack has one node for
  each floor (`chimney:<id>:<floorId>`) and one key (`chimney:<id>`). Code that compares a
  selection to a node uses `elementKey(node.element)`.
- Functions stay under 40 lines, files under 300 lines, and parameter lists at 3 or fewer. No
  magic numbers: each priority and each tolerance is a named constant.
- Method syntax for the descriptor fields (`bounds(node: Node): PlanBounds`), as
  `createNodeDeriver` and `planPrimitives` have, so a kind of one node type still fits
  `ElementKind` in the registry.
- No `git stash`. No `--no-verify`. Git writes need the sandbox off.

## Decisions in this plan

Each of these is a point where the spec is silent, where two sources differ, or where the code
on `main` forces a choice. ADR-0262 records the ones that add to a contract.

1. **The seven older kinds get a registered core descriptor now.** The spec gives the four
   fields to "every kind with a node" in slice 6 (section 5.4) and says "the existing kinds
   move a field at a time, in the slice that introduces the field" (section 8). `ElementKind`
   requires `createNodeDeriver` and `planPrimitives`, and the derivation of those kinds does
   not move until slice 10. So each new kind file gives `createNodeDeriver` through one shared
   helper, `derivedByTheSceneGraph`, whose deriver returns one empty array, and gives
   `planPrimitives: () => []` until the plan drawing model (#690). `sceneGraphOf`
   (`core/scene/scene-graph-of.ts:16-30`) already lets the named array win over an `elements`
   entry of the same id, so the graph does not change. Slice 10 deletes the helper. Rejected:
   optional hit fields (the spec's first risk is a descriptor where every field is optional),
   and a second registry for hit fields (two lists of kinds).
2. **Registry order: wall, room, opening, dimension, stair, furniture, underlay, chimney, roof,
   porch.** The last three keep their order, so `elementPlanPrimitives` draws as it does today.
   The first four are in the order the plan overlay lists its proxies today.
3. **`hitTest` returns a distance.** `hitTest(node, point, tolerance): number | null` gives
   the distance from the point to the element in millimeters, 0 inside an area, and `null` for
   a miss. The spec gives the parameters and no return type. A yes or no answer would lose
   "the nearest wall wins" (`editor/plan/hit-test.ts:55-72`).
4. **The hit rule.** Among the nodes that are hit, the highest `hitPriority` wins, then the
   smallest distance, then the later node (registry order, then node order). This keeps "the
   later wall wins at equal distance" and "the later opening wins on overlap".
5. **`hitPriority` is a number, and each kind states its own.** Higher wins. The scale is
   written once as a comment in `core/elements/element-hit.ts`: things standing on the floor
   (1000), things set in or through a wall (900, 800), walls (700), annotations (600), lines
   above the cut (500), built areas (400, 300), rooms (200), the backdrop (100). The values:
   furniture 1000, opening 900, chimney 800, wall 700, dimension 600, roof 500, stair 400,
   porch 300, room 200, underlay 100. This keeps today's order (furniture, opening, wall,
   dimension, stair, room, underlay). The chimney plan asks for a stack "before the wall and
   the room under it, and after furniture standing on it". The porch plan asks for a porch
   above the room and below furniture and openings. A test pins the order and that no two
   built-in kinds share a value.
6. **A fifth field, `crossesRect(node, rect)`.** The crossing marquee is exact today: a
   diagonal wall is taken only when the rectangle touches the wall, not its bounding box
   (`editor/plan/marquee.ts:140-153`). `bounds` alone would take too much. The window marquee
   needs no field: an element is inside when its `bounds` are inside the rectangle, which is
   today's "every vertex inside" rule. All ten kinds use the field, so it meets the rule that
   two kinds must use a field. The spec's table in 5.4 gains the row in pull request 1, with ADR-0262 as the reason.
7. **The four hit fields are one object.** `ElementHitFields<Node>` holds `hitPriority`,
   `bounds`, `hitTest`, and `crossesRect`. Each kind exports one object from its `*-hit.ts`
   file and spreads it in its kind file. A slice then adds one line to a kind file, as the lane
   rule of the element plan asks.
8. **Area kinds are exact, except the porch.** An opening, a furniture piece, a stair, a
   stack, a room, and an underlay are hit only inside their outline, as openings, furniture,
   stairs, and rooms are today. The porch is also hit when a point lies within the tolerance
   outside the edge of the deck or of a tread, because cycle 17 of the porch plan says so.
9. **A roof is hit on its lines.** A roof covers the whole house in the plan. If its area
   were hit, a roof would win over every room under it or never be reachable. So `hitTest`
   gives the distance to the nearest roof line (eave, ridge, hip, valley) within the tolerance,
   and `crossesRect` is true when a line crosses the rectangle. The drawn lines are the roof
   in the plan, so this is "what is drawn is what is hit".
10. **What is not drawn is not hit.** The hit test, the marquee, and the proxy list take a set
    of hidden node ids. It replaces the `dimensionsVisible` option. The plan view fills it in
    one function: every dimension node when dimensions are hidden, and every node whose
    primitives were all removed by a view toggle. A node of a kind with no primitives is never
    hidden by that second rule. An underlay with `visible: false` is a miss in its own
    `hitTest`, as in `hit-test-underlay.ts` today.
11. **A room with a hole misses inside the hole.** Today the first room whose outer polygon
    holds the point wins (`editor/plan/hit-test.ts:122-125`), so a click in a room that sits
    inside another can select the outer one. With the hole respected, only the inner room is
    hit. The tie rule of decision 4 then never has to choose between rooms.
12. **Furniture, stairs, and underlays are hit from their scene nodes.** The furniture node's
    `footprintCorners` come from `furnitureFootprintCorners`
    (`core/model/furniture-footprint.ts:15`), which is the same arithmetic as
    `furnitureSymbol` in the editor. `stairFootprintCorners` and `underlayTracePoints` move to
    `core/scene/` unchanged, and the editor imports them from core.
13. **A marquee takes everything the hit test can hit, except an underlay.** The spec gives
    stairs the marquee. Furniture, stacks, roofs, and porches come with the shared path. An
    underlay is the backdrop: a marquee over a traced plan would always take it. The plan view
    removes underlays from the graph it hands to the marquee and to zoom to fit, in one
    function.
14. **`label(node, index, context)` returns the element's name.** `index` is the position of
    the element among the elements of its kind in graph order, where an element with several
    nodes counts once. `context.siblings` holds one node for each element of the kind in that
    order, and `context.assetNames` holds catalog names by content hash when the caller has
    them. Labels: "Wall 1"; "Room Kitchen" or "Room 2"; "Double Hung Window 1" (numbered within
    the type, as today); "Straight Stair 1" (within the run type, as today); furniture by its
    name, then its catalog name with a number, then "Furniture 3" (as today); "Dimension 1";
    "Underlay 1"; "Roof 1"; "Chimney 1"; the porch's name or "Porch 1". The logic for
    openings, stairs, and furniture moves from `bridge/react/entity-labels.ts`, which is
    deleted.
15. **The plan proxy reads "label, measure".** The plan overlay says "Wall, 3000 mm" and the
    3D view says "Wall 1" today. With one label, the plan proxy reads the label and then the
    measure it reads today: "Wall 1, 3000 mm", "Room Kitchen, 12 m²", "Room 2, 12 m²", "Double
    Hung Window 1, 900 mm wide", "Dimension 1, 3000 mm". Kinds without a measure read the label
    alone. The measure clause and the four hand-written anchors stay in
    `editor/plan/overlay-label.ts` and `overlay-anchor.ts` until the editor registry of slice 8. Every other kind is anchored at the center of its `bounds`. This is the one change of
    wording for existing kinds, and 26 anchored locators in 16 files under `e2e/` change with
    it (cycle 24).
    Done, 2026-12-14: the measure and the anchor are the optional `measure` and `anchor` fields
    of the editor entries of the wall, room, opening, and dimension (ADR-0264).
    `overlay-label.ts` and `overlay-anchor.ts` are deleted, and the center of the bounds is the
    fallback inside `overlay-entities.ts`.
16. **Producers first, the store last.** The key of every kind but furniture equals today's
    selection id, "so the move can be done in steps" (spec, section 4). The hit test, the
    marquee, the proxies, and the pick return references first, and each caller writes
    `elementKey(ref)` into the store. The last cycle of pull request 3 changes the store to
    take references and deletes those calls. `getSelectedIds()` and `useSelectionIds()` keep
    their names and return the key set, which the spec calls the stored form. The store gains
    `getSelectedElements()`.
17. **The furniture key changes in two adjacent cycles.** The plan side first (cycle 14), then
    the engine side (cycle 15). Between them a piece selected in the plan is not outlined in
    3D. Both cycles are in pull request 2, and no unit test spans the two sides.
18. **`ScenePick` becomes `{ element, surface }`.** The pick reads the nearest `userData.element`.
    A room's slab or ceiling gives the room, as today (ADR-0224). The floor level group, the
    ground, and a mesh that belongs to no element give `null`. `furniture-model-signals.tsx` reads
    `userData.element.id`, so the `data-model-loaded-<id>` attribute keeps its text.
19. **`userData.entityId` leaves the engine in a pull request of its own.** The spec says
    "`userData.entityId` goes away" (section 4). The element plan's fence for this slice names
    only the pick and `per-node-builder.ts`, but the outline, the screen positions, and the
    near-wall code read the old tag too. Pull request 4 moves them. Nothing in slices 7 and 8
    or in the porch plan waits for it.
20. **Selection and hover emphasis for kinds drawn by primitives.** The primitives of a
    selected node are stroked again in `palette.selection`, and those of a hovered node in
    `palette.hover`, at the layer's weight plus `PLAN_INK_EMPHASIS`. Furniture, stairs, and
    underlays keep their own selected drawing. A hovered stair draws no ring today, and
    furniture and underlays now behave the same way. Today the room under a piece lights up;
    that stops.
21. **Zoom to fit frames every element on the floor except the backdrop.** It takes the union
    of `bounds` over the nodes of the floor graph without underlays. View toggles do not change
    it, so the frame does not jump when "Roof lines" is switched. The size readout
    (`planExtent`) keeps reading walls and rooms.
22. **Two finders for one kind stay.** `hitTestWalls` (the opening tool finds its host wall,
    `editor/plan/place-opening.ts:27`) and `hitTestUnderlay` (the underlay move,
    `editor/plan/use-underlay-move.ts:59`) belong to one tool each. They are not shared
    operations and stay until the tool entries of slice 9.

## What the porch plan gets from this plan

Cycle 17 of the porch plan (`docs/plans/2026-12-11-porch-views.md`, about line 867) is built
here, because `ElementKind` cannot require the fields while the registered porch kind lacks
them.

| The porch plan expects                                                     | This plan gives                                                                             |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `core/scene/porch-hit.ts` and its test                                     | the same files, in cycle 5                                                                  |
| `bounds` around the deck outline, the treads, and the roof lines           | the same                                                                                    |
| `hitTest` accepts the deck, a tread, and the deck edge within tolerance    | the same; the result is a distance, and `null` is the rejection                             |
| `hitTest` rejects under the roof beyond the tolerance and inside the house | the same                                                                                    |
| `hitPriority` above the room's, below the furniture's and the opening's    | 300, between 200 and 900; pinned for all ten kinds in `core/elements/builtin-kinds.test.ts` |
| `label` is the name, or "Porch 1" and "Porch 2" by index                   | the same, in `core/scene/porch-label.ts` (cycle 10)                                         |
| `ScenePick.element` equals the porch reference on a porch mesh             | cycle 16, with the test in `tests/cross-layer/porch-in-the-scene.test.ts`                   |
| one line in `core/scene/porch-kind.ts`                                     | two lines (`...porchHit`, `label: porchLabel`), in cycle 12                                 |
| nothing about the marquee                                                  | `crossesRect`: the deck or a tread crosses the rectangle; the eave alone does not count     |
| nothing about the proxy                                                    | a porch has a plan proxy and a 3D proxy with its label, with no porch code                  |

The porch lane removes cycle 17 from its fourth pull request when this plan's pull request 2
merges. The record commit of pull request 3 updates the porch plan's gate table.

## Dependencies and gates outside this plan

| Gate                                                                            | State             | Affects                    |
| ------------------------------------------------------------------------------- | ----------------- | -------------------------- |
| Element kinds, `SceneGraph.elements`, `nodesOf`, the element reference          | on `main`         | everything                 |
| Plan primitives and the "Roof lines" control (slice 5, ADR-0261)                | on `main`         | cycles 21 to 23            |
| The porch kind, its node, and its plan symbol (#1350)                           | on `main`         | cycles 5, 10, 12           |
| `plantProjectWithRoofAndChimney` and `e2e/tests/roof-lines-in-the-plan.spec.ts` | on `main`         | the journey of request 3   |
| ADR-0262                                                                        | accepted          | pull request 1 starts      |
| Slice 7 (`elements/remove`, `elements/translate`)                               | built             | reads cycle 26             |
| Slice 8 (the editor registry, ADR-0264)                                         | request 1 built   | takes over cycle 24's rest |
| The porch plan's fourth pull request (cycles 18 to 21)                          | waits for 6, 7, 8 | reads the table above      |
| Linux story baselines need a workflow run on GitHub, after hours                | at pull request 3 | the baseline commits       |

**Fake kinds in tests.** A required field breaks every test that builds an `ElementKind`. List
them with `grep -rln 'createNodeDeriver' --include='*.ts*' core engine bridge editor tests`.
Today they are `core/elements/element-kind.test.ts`, `core/scene/scene-graph-empty.test.ts`,
`core/scene/nodes-of.test.ts`, `core/scene/element-plan-primitives.test.ts`,
`core/export/svg/svg-plan-exporter-elements.test.ts`, `core/scene/chimney-kind.test.ts`, and
`core/scene/porch-kind.test.ts`. The `test:` commit of cycle 12 adds
`core/elements/element-kind-test-support.ts` with `testElementKind(overrides)` and moves each
of them to it, so slice 7 adds its fields in one place.

**Kinds without a 3D builder.** `tests/architecture/element-registrations.test.ts` expects a
builder for every core kind. Dimension, stair, and underlay have none (spec, section 8). The
`test:` commit of cycle 12 empties `BUILT_AHEAD_OF_THEIR_DESCRIPTOR` and adds a list
`DRAWN_IN_THE_PLAN_ONLY = ['dimension', 'stair', 'underlay']` that the first test leaves out.
The stair leaves that list with #169.

**Pull request order.** Request 2 needs request 1. Request 3 needs request 2 (cycle 19 deletes
`hit-test-furniture.ts`, which cycle 14 edits). Request 4 needs request 2 and can run beside
request 3.

## Baselines

| Baseline                                                          | Change          | Refreshed in    |
| ----------------------------------------------------------------- | --------------- | --------------- |
| Every baseline                                                    | must not change | requests 1, 2   |
| Two new stories of `editor/plan/draw-plan-primitives.stories.tsx` | new             | pull request 3  |
| Every other story baseline                                        | must not change | pull request 3  |
| Every scene and live view baseline                                | must not change | requests 1 to 4 |
| `tests/performance/baseline-plan-draw.json`                       | must not change | requests 1 to 4 |
| `home-*.png` of `e2e/tests/visual-regression.spec.ts`             | must not change | requests 1 to 4 |

The story baselines are Linux only and live under `e2e/stories/__screenshots__/`. Take them
from the `story-baselines` artifact of the `refresh-story-baselines.yml` workflow. Baseline
commits are `test(e2e):`. A selected element shows no emphasis in a baseline that exists today,
because no existing story selects a stack, a roof, or a porch.

## Order

| Pull request | Branch                              | Cycles                                  | Starts                                         |
| ------------ | ----------------------------------- | --------------------------------------- | ---------------------------------------------- |
| 1            | `feat/select-any-element`           | 1 to 13, the records of request 1       | ADR-0262 ruled                                 |
| 2            | `feat/furniture-by-its-element-key` | 14 to 17                                | after request 1                                |
| 3            | `feat/select-any-element`           | 18 to 26, the journey, stories, records | after request 2                                |
| 4            | `feat/element-tag-in-the-engine`    | 27 to 30                                | last: after request 3 and after slices 7 and 8 |

This plan and ADR-0262 sit on `feat/select-any-element`. Pull requests 1 and 2 branch from
`origin/main`, and `feat/select-any-element` is rebased onto `main` after each merges.

| Lane                  | May edit                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1, the core lane      | `core/geometry/plan-bounds*`, `core/geometry/plan-hit*`, `core/geometry/segment*`, `core/elements/`, `core/scene/*-hit*`, `core/scene/*-label*`, `core/scene/*-kind*`, `core/scene/stair-footprint*`, `core/scene/underlay-trace-points*`, `core/scene/element-labels*`, `core/index.ts`, `core/export/svg/svg-view.ts`, `core/roof/roof-samples-test-support.ts`, `core/scene/scene-node-test-support.ts`, the `boundsInsidePolygon` export in `core/geometry/plan-hit.ts`, the tests with a fake kind, `tests/architecture/element-registrations.test.ts`, and in `editor/plan/` only `fit.ts`, `hit-test.ts`, `marquee.ts`, `draw-stair.ts`, `draw-underlay.ts`, `hit-test-stair.ts`, `hit-test-underlay.ts`, `plan-view.tsx`, `use-stair-editing.ts`, `underlay-trace-points.ts` (imports) |
| 2, the furniture lane | `editor/plan/hit-test-furniture*`, `selected-furniture*`, `drawable-furniture*`, `use-furniture-layer*`, `editor/shell/inspector*`, `editor/commands/editor-commands*`, `engine/scene/furniture-builder*`, `furniture-model*`, `near-wall-transparency*`, `pick-scene*`, `bridge/react/furniture-model-signals*`, `scene-selection*`, `scene-pick-test-support*`, `use-scene-proxies*`, `entity-labels*`, `tests/cross-layer/`                                                                                                                                                                                                                                                                                                                                                                 |
| 3, the plan lane      | `editor/plan/`, `editor/shell/zoom-control*`, `bridge/selection/`, `bridge/react/selection-context*`, the call sites of the store, `tests/architecture/`, `e2e/`, `docs/`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 4, the engine lane    | `engine/scene/`, `engine/scene-view/`, `engine/testing/`, the engine tests, `bridge/react/` files that read `entityId`, `tests/architecture/`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

A lane that needs a file outside its fence, or a shared config file (`eslint.config.js`,
`package.json`, a workflow), stops and tells the orchestrating session. Name each worktree
without the text `scene-` (the Playwright project pattern matches it).

Local gate for every pull request: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`,
`pnpm test`, `pnpm build`, `pnpm schema:check`, and `pnpm rgb:audit --range origin/main..HEAD`.
Pull requests 2, 3, and 4 add `pnpm build` followed by
`pnpm exec playwright test --project=chromium`.

---

## Pull request 1: the hit fields and the labels in core

Nothing changes on screen. Every existing test in `editor/plan/` stays green without an edit,
apart from the imports named below.

### Cycle 1: plan bounds and the distance to a segment, in core

**Files:**

- Test: `core/geometry/plan-bounds.test.ts` (new), `core/geometry/segment.test.ts` (appends).
- Source: `core/geometry/plan-bounds.ts` (new), `core/geometry/segment.ts`, `core/index.ts`
  (appends), `editor/plan/fit.ts` (lines 5-8 and 72-101), `editor/plan/hit-test.ts` (lines
  41-53).

**Interfaces produced:**

```ts
// core/geometry/plan-bounds.ts
export interface PlanBounds {
  readonly min: Point
  readonly max: Point
}
export function planBoundsOf(points: readonly Point[]): PlanBounds | null
export function requiredPlanBounds(points: readonly Point[]): PlanBounds
export function unionOfPlanBounds(all: readonly PlanBounds[]): PlanBounds | null
export function planBoundsContain(outer: PlanBounds, inner: PlanBounds): boolean

// core/geometry/segment.ts
export function distanceToSegment(point: Point, start: Point, end: Point): number
```

**RED:**

- `planBoundsOf` gives the smallest box around the points, and `null` for no points.
  `requiredPlanBounds` throws for no points.
- `unionOfPlanBounds` gives the box around every box, and `null` for an empty list.
- `planBoundsContain` is true when the inner box lies inside the outer one, edges included, and
  false when one side sticks out.
- `distanceToSegment` gives the distance to the nearest point of the segment: perpendicular in
  the middle, to the end past an end, and to the point for a segment of no length.

**GREEN:** move the bodies of `contentBounds` and `requiredContentBounds` and the local
`distanceToSegment`. `editor/plan/fit.ts` keeps `Bounds` as an alias of `PlanBounds` and its
two functions call the core ones, so no editor caller changes. Cycle 25 removes the `Bounds`,
`contentBounds`, and `requiredContentBounds` wrappers of `fit.ts`.

**Commits:** `test: specify plan bounds and the distance to a segment in core`, `feat: give core the plan bounds and the distance to a segment`, `refactor: ...`.

### Cycle 2: hit distances and rectangle crossing, in core

**Files:**

- Test: `core/geometry/plan-hit.test.ts` (new).
- Source: `core/geometry/plan-hit.ts` (new), `core/index.ts` (appends),
  `editor/plan/marquee.ts` (lines 15-75: the helpers leave; the file imports them).

**Interfaces produced:**

```ts
// core/geometry/plan-hit.ts
/** 0 inside the polygon, otherwise `null`. */
export function hitInsidePolygon(point: Point, polygon: readonly Point[]): number | null
/** 0 inside; the distance to the nearest edge when it is within `tolerance`; otherwise `null`. */
export function hitNearPolygon(
  point: Point,
  polygon: readonly Point[],
  tolerance: number,
): number | null
/** The distance to the nearest segment when it is within `tolerance`; otherwise `null`. */
export function hitNearSegments(
  point: Point,
  segments: readonly (readonly [Point, Point])[],
  tolerance: number,
): number | null
export function segmentCrossesBounds(a: Point, b: Point, rect: PlanBounds): boolean
export function polygonCrossesBounds(polygon: readonly Point[], rect: PlanBounds): boolean
```

**RED:**

- `hitInsidePolygon` gives 0 inside a rotated rectangle and `null` in the corner of its
  bounding box that lies outside it.
- `hitNearPolygon` gives 0 inside, the distance outside an edge within the tolerance, and
  `null` beyond it.
- `hitNearSegments` gives the distance to the nearest of several segments, exactly the
  tolerance at the tolerance, and `null` beyond it or for no segments.
- `segmentCrossesBounds` is true for a segment through the rectangle, one that touches an
  edge, and one inside it; false for a diagonal segment that passes a corner of the rectangle
  while its bounding box overlaps.
- `polygonCrossesBounds` is true when an edge crosses, when the rectangle lies inside the
  polygon, and when the polygon lies inside the rectangle; false when they are apart.

**GREEN:** move `segmentCrossesRect` and `polygonCrossesRect` from `editor/plan/marquee.ts`
unchanged. The existing marquee tests stay green and pin the move.

**Commits:** `test: specify hit distances and rectangle crossing in core`, `feat: give core the hit distances and the rectangle crossing tests`, `refactor: ...`.

### Cycle 3: the hit fields of a chimney stack

**Files:**

- Test: `core/scene/chimney-hit.test.ts` (new).
- Source: `core/elements/element-hit.ts` (new), `core/scene/chimney-hit.ts` (new),
  `core/index.ts` (appends).

**Interfaces produced:**

```ts
// core/elements/element-hit.ts
export interface ElementHitFields<Node extends ElementSceneNode = ElementSceneNode> {
  /** Higher wins. See the scale in this file. */
  readonly hitPriority: number
  bounds(node: Node): PlanBounds
  /** Millimeters from the point to the element, 0 inside an area, `null` for a miss. */
  hitTest(node: Node, point: Point, tolerance: number): number | null
  /** True when the element shares any part with the rectangle. */
  crossesRect(node: Node, rect: PlanBounds): boolean
}

// core/scene/chimney-hit.ts
export const CHIMNEY_HIT_PRIORITY = 800
export const chimneyHit: ElementHitFields<ChimneySceneNode>
```

**RED**, with a stack that is not square and is turned 30 degrees:

- `bounds` is the box around the four `corners`.
- `hitTest` gives 0 inside the stack, `null` in the part of the bounding box outside the
  rectangle, and `null` just outside an edge, within the tolerance.
- The segments of one stack on two floors give the same answers for the same point.
- `crossesRect` is true for a rectangle over one corner of the stack, inside the stack, and
  around the stack; false for a rectangle that overlaps only the bounding box.
- `hitPriority` is `CHIMNEY_HIT_PRIORITY`.

**GREEN:** the comment in `element-hit.ts` holds the scale of decision 5. The kind file is not
edited until cycle 12.

**Commits:** `test: specify where a chimney stack is hit in the plan`, `feat: let a chimney stack answer the plan hit test`, `refactor: ...`.

### Cycle 4: the hit fields of a roof

**Files:** test `core/scene/roof-hit.test.ts` (new); source `core/scene/roof-hit.ts` (new),
`core/index.ts` (appends).

**Interfaces produced:** `ROOF_HIT_PRIORITY = 500`, `roofHit: ElementHitFields<RoofSceneNode>`.

**RED**, with the hip roof node of `core/scene/roof-plan-primitives.test.ts`:

- `bounds` is the box around every end of every line of `node.lines`, which is the eave
  rectangle, outside the walls.
- `hitTest` gives 0 on the eave, the distance beside a hip within the tolerance, and the
  smaller distance where two lines are near.
- `hitTest` gives `null` in the middle of a roof plane beyond the tolerance of every line, and
  `null` outside the eave beyond the tolerance.
- `crossesRect` is true for a rectangle that a ridge or an eave passes through; false for a
  rectangle that lies inside one plane and touches no line.

**GREEN:** `bounds` uses `requiredPlanBounds` over both ends of every line. The second round of
this cycle keeps a roof with no lines out of the graph.

**Commits:** `test: specify where a roof is hit in the plan`, `feat: let a roof answer the plan hit test on its lines`, `refactor: ...`.

**Second round (same pull request, after the BLUE step).** The empty-bounds ruling found that
a roof which passes the roof rules can be too thin for `roofFaces` to give a face, so its node
has no lines and `bounds` has no point. The rule is: a node always has a place in the plan, and
a kind's deriver gives no node for an element with nothing to place. Files:
`core/scene/roof-kind.test.ts`, `core/scene/roof-kind.ts`, and the doc line of `bounds` in
`core/elements/element-hit.ts`.

- RED: "gives no node for a roof that the rules accept but that is too thin to have a face, and
  still derives the others". A thin roof (a triangle `(0,0)` gable, `(1000,0)` eave,
  `(500,0.1)` eave, pitch 0.5, no overhang) beside a good hip roof. The test first asserts that
  `acceptedRoof(thin)` is defined and that `roofSceneNode(thin, floor).lines` is empty, then
  that the graph holds the good roof only.
- GREEN: the roof deriver leaves out a node with no lines and keeps its cache entry, so a thin
  roof is not derived again on every pass.
- Commits: `test: specify that a roof with no lines has no node`,
  `fix: give no node for a roof with no lines`, `refactor: ...`. It is `fix:` because the gable
  wall that stood with no roof over it goes away in 3D.

### Cycle 5: the hit fields of a porch

This is the core part of cycle 17 of the porch plan.

**Files:** test `core/scene/porch-hit.test.ts` (new); source `core/scene/porch-hit.ts` (new),
`core/index.ts` (appends).

**Interfaces produced:** `PORCH_HIT_PRIORITY = 300`,
`porchHit: ElementHitFields<PorchSceneNode>`.

**RED**, with the sample porch node of `core/scene/porch-kind.test.ts` (a deck, one flight, and
a roof 300 mm beyond the deck on the three open sides):

- `bounds` is the box around the deck outline, the treads of every flight, and the roof lines.
- `hitTest` gives 0 inside the deck and 0 on a tread, and the distance outside the deck edge
  within the tolerance.
- `hitTest` gives `null` under the roof beyond the tolerance of the deck and the treads, and
  `null` inside the house.
- A porch with no deck and no flight is never hit.
- `crossesRect` is true when the deck or a tread crosses the rectangle; false for a rectangle
  that lies under the eave only.

**Commits:** `test: specify where a porch is hit in the plan`, `feat: let a porch answer the plan hit test`, `refactor: ...`.

### Cycle 6: the hit fields of a wall and a dimension

**Files:** test `core/scene/wall-hit.test.ts`, `core/scene/dimension-hit.test.ts` (new); source
`core/scene/wall-hit.ts`, `core/scene/dimension-hit.ts` (new), `core/index.ts` (appends).

**Interfaces produced:** `WALL_HIT_PRIORITY = 700`, `wallHit: ElementHitFields<WallSceneNode>`,
`DIMENSION_HIT_PRIORITY = 600`, `dimensionHit: ElementHitFields<DimensionSceneNode>`.

**RED:**

- A wall's `bounds` is the box around the two ends of its path, whichever way it was drawn,
  and a point for a wall of no length (`editor/plan/wall-picking-geometry.test.ts:171`).
- A wall's `hitTest` gives the distance to its centerline between the path ends: 0 on it, the
  tolerance at the tolerance, `null` beyond.
- A dimension's `bounds` and `hitTest` do the same with `start` and `end`.
- `crossesRect` of each is true when the segment passes through or touches the rectangle and
  false for a diagonal whose bounding box alone overlaps.

**GREEN:** the same arithmetic as `wallBounds`, `dimensionBounds`, `hitTestWalls`, and
`hitTestDimensions`, for one node.

**Commits:** `test: specify where a wall and a dimension are hit in the plan`, `feat: let a wall and a dimension answer the plan hit test`, `refactor: ...`.

### Cycle 7: the hit fields of an opening and a furniture piece

**Files:** test `core/scene/opening-hit.test.ts`, `core/scene/furniture-hit.test.ts` (new);
source `core/scene/opening-hit.ts`, `core/scene/furniture-hit.ts` (new), `core/index.ts`
(appends).

**Interfaces produced:** `OPENING_HIT_PRIORITY = 900`,
`openingHit: ElementHitFields<OpeningSceneNode>`, `FURNITURE_HIT_PRIORITY = 1000`,
`furnitureHit: ElementHitFields<FurnitureSceneNode>`.

**RED:**

- An opening's `bounds` is the box around its footprint (`openingFootprint` with the node's
  center, directions, width, and host thickness). `hitTest` gives 0 inside the footprint of an
  opening in a diagonal wall and `null` outside it, however large the tolerance.
- A furniture piece's `bounds` is the box around `footprintCorners`. `hitTest` gives 0 inside
  a turned piece and `null` in the corner of the bounding box outside it.
- `crossesRect` of each follows the footprint, not the bounding box.

**Commits:** `test: specify where an opening and a furniture piece are hit in the plan`, `feat: let an opening and a furniture piece answer the plan hit test`, `refactor: ...`.

### Cycle 8: the hit fields of a stair and an underlay

**Files:**

- Test: `core/scene/stair-hit.test.ts`, `core/scene/underlay-hit.test.ts` (new).
- Source: `core/scene/stair-footprint.ts` (new, from `editor/plan/draw-stair.ts:36-52` with
  its helper, exported as `stairFootprintPoint`), `core/scene/underlay-trace-points.ts` (new,
  the file `editor/plan/underlay-trace-points.ts` moved; its test moved too, and the editor
  copy is deleted, with no re-export left behind), `core/scene/stair-hit.ts`,
  `core/scene/underlay-hit.ts` (new), `core/index.ts` (appends), and the editor files that
  import the two moved functions (list them with
  `grep -rln 'stairFootprintCorners\|underlayTracePoints\|floorUnderlayTracePoints' editor`).

**Interfaces produced:** `STAIR_HIT_PRIORITY = 400`,
`stairHit: ElementHitFields<StairSceneNode>`, `UNDERLAY_HIT_PRIORITY = 100`,
`underlayHit: ElementHitFields<UnderlaySceneNode>`.

**RED:**

- A stair's `bounds` is the box around `stairFootprintCorners`, also for a quarter turn
  (`editor/plan/hit-test-stair.test.ts:61-75` gives the numbers). `hitTest` gives 0 inside the
  footprint and `null` outside.
- An underlay's `bounds` is the box around its trace points. `hitTest` gives 0 inside them and
  `null` outside, and `null` everywhere when `visible` is false.
- `crossesRect` of an underlay that is not visible is false.

**GREEN:** move the two functions without a change to their bodies. The existing tests of
`draw-stair` and `underlay-trace-points` move with them or keep passing through the import.

**Commits:** `test: specify where a stair and an underlay are hit in the plan`, `feat: let a stair and an underlay answer the plan hit test`, `refactor: ...`.

### Cycle 9: the hit fields of a room

**Files:** test `core/scene/room-hit.test.ts` (new); source `core/scene/room-hit.ts` (new),
`core/index.ts` (appends).

**Interfaces produced:** `ROOM_HIT_PRIORITY = 200`, `roomHit: ElementHitFields<RoomSceneNode>`.

**RED:**

- `bounds` is the box around `polygon` (an L-shaped room gives its full box).
- `hitTest` gives 0 inside the polygon and `null` outside, however large the tolerance.
- For a room with a hole, a point in the hole gives `null`, and a point between the hole and
  the outer edge gives 0.
- `crossesRect` is true when the polygon and the rectangle share area, also when the rectangle
  lies inside the room; false when they are apart.
- `crossesRect` is false for a rectangle that lies wholly inside one of the room's holes. ADR-0262
  defines crossing as "shares any part", and the outer ring alone would take the outer room. No
  case of `editor/plan/marquee.test.ts` pins the opposite today (it never reads `holes`), so
  nothing is kept as a known limit. The check is `boundsInsidePolygon(rect, polygon)` in
  `core/geometry/plan-hit.ts`: true when no polygon edge meets the rectangle and one
  rectangle corner is inside. `roomHit.crossesRect` calls it for each hole.

**Commits:** `test: specify where a room is hit in the plan`, `feat: let a room answer the plan hit test`, `refactor: ...`.

### Cycle 10: the label vocabulary, and the labels of a stack, a roof, and a porch

**Files:**

- Test: `core/scene/chimney-label.test.ts`, `core/scene/roof-label.test.ts`,
  `core/scene/porch-label.test.ts` (new).
- Source: `core/elements/element-label.ts` (new), `core/scene/chimney-label.ts`,
  `core/scene/roof-label.ts`, `core/scene/porch-label.ts` (new), `core/index.ts` (appends).

**Interfaces produced:**

```ts
// core/elements/element-label.ts
export interface LabelContext<Node extends ElementSceneNode = ElementSceneNode> {
  /** One node for each element of the kind, in graph order. `siblings[index]` is the labeled one. */
  readonly siblings: readonly Node[]
  /** Catalog names by content hash, when the caller has them. */
  readonly assetNames?: ReadonlyMap<string, string>
}
export type ElementLabel<Node extends ElementSceneNode = ElementSceneNode> = (
  node: Node,
  index: number,
  context: LabelContext<Node>,
) => string
/** "Wall 1" for `('Wall', 0)`. */
export function numberedLabel(noun: string, index: number): string

// core/scene/chimney-label.ts, roof-label.ts, porch-label.ts
export const chimneyLabel: ElementLabel<ChimneySceneNode>
export const roofLabel: ElementLabel<RoofSceneNode>
export const porchLabel: ElementLabel<PorchSceneNode>
```

**RED:**

- `chimneyLabel` gives "Chimney 1" at index 0 and "Chimney 2" at index 1.
- `roofLabel` gives "Roof 1" and "Roof 2".
- `porchLabel` gives the porch's `name` when it has one, at any index, and "Porch 1" and
  "Porch 2" by index when it has none. An empty name counts as no name.

**Commits:** `test: specify the labels of a stack, a roof, and a porch`, `feat: label a stack, a roof, and a porch`, `refactor: ...`.

### Cycle 11: the labels of the seven older kinds

**Files:**

- Test: `core/scene/wall-label.test.ts`, `room-label.test.ts`, `opening-label.test.ts`,
  `dimension-label.test.ts`, `stair-label.test.ts`, `furniture-label.test.ts`,
  `underlay-label.test.ts` (new, all in `core/scene/`).
- Source: the seven `*-label.ts` files beside them (new), `core/elements/element-label.ts`
  (the per-key counter), `core/index.ts` (appends).

**Interfaces produced:** `wallLabel`, `roomLabel`, `openingLabel`, `dimensionLabel`,
`stairLabel`, `furnitureLabel`, `underlayLabel`, each an `ElementLabel` of its node type, and

```ts
// core/elements/element-label.ts
/** How many of `siblings[0..index]` share the key of `siblings[index]`: the number within a type. */
export function ordinalWithinKey<Node>(
  siblings: readonly Node[],
  index: number,
  keyOf: (node: Node) => string | undefined,
): number
```

**RED** (the cases of `bridge/react/entity-labels.test.tsx`, one kind at a time):

- "Wall 1", "Wall 2" by index. "Dimension 1" and "Underlay 1" the same way.
- A room with a name gives "Room Kitchen". A room without one gives "Room 2" at index 1.
- Openings number within their type: two doors and a window in the order door, window, door
  give "Single Swing Door 1", "Double Hung Window 1", "Single Swing Door 2".
- Stairs number within their run type: "Straight Stair 1", "L Turn Stair 1", "Straight Stair 2".
- A furniture piece with a name gives the name and uses no number. Without a name and with a
  catalog name in `assetNames`, it gives "Armchair 1", "Armchair 2" within that name. Without
  either, it gives "Furniture 3" at index 2, whatever its neighbors are called.

**GREEN:** move the logic of `openingLabels`, `stairLabels`, and `furnitureLabels`. The bridge
file is not edited here; cycle 17 deletes it.

**Commits:** `test: specify the labels of walls, rooms, openings, dimensions, stairs, furniture, and underlays`, `feat: label the seven older element kinds in core`, `refactor: ...`.

### Cycle 12: a kind carries its hit fields and its label, and all ten kinds are registered

**Files:**

- Test: `core/elements/builtin-kinds.test.ts`, `core/elements/element-kind.test.ts`,
  `core/elements/element-kind-test-support.ts` (new), every test with a fake kind (see "Fake
  kinds in tests"), `core/scene/chimney-kind.test.ts`, `roof-kind.test.ts`,
  `porch-kind.test.ts`, `core/scene/older-kinds.test.ts` (new),
  `tests/architecture/element-registrations.test.ts`.
- Source: `core/elements/element-kind.ts` (lines 20-24), `core/elements/builtin-kinds.ts`,
  `core/scene/chimney-kind.ts`, `roof-kind.ts`, `porch-kind.ts` (two lines each),
  `core/scene/wall-kind.ts`, `room-kind.ts`, `opening-kind.ts`, `dimension-kind.ts`,
  `stair-kind.ts`, `furniture-kind.ts`, `underlay-kind.ts` (new),
  `core/scene/derived-by-the-scene-graph.ts` (new), `core/index.ts` (appends).

**Interfaces produced:**

```ts
// core/elements/element-kind.ts
export interface ElementKind<
  Node extends ElementSceneNode = ElementSceneNode,
> extends ElementHitFields<Node> {
  readonly id: string
  createNodeDeriver(): NodeDeriver<Node>
  planPrimitives(node: Node, context: PlanContext): readonly PlanPrimitive[]
  label(node: Node, index: number, context: LabelContext<Node>): string
}

// core/scene/derived-by-the-scene-graph.ts
/** For a kind whose nodes the scene graph deriver still makes by hand. Slice 10 deletes it. */
export function derivedByTheSceneGraph<Node extends ElementSceneNode>(): NodeDeriver<Node>

// core/scene/wall-kind.ts (and the six beside it)
export const WALL_KIND_ID = 'wall'
export const wallKind: ElementKind<WallSceneNode>
```

**RED:**

- `BUILTIN_ELEMENT_KINDS.kinds` has the ids wall, room, opening, dimension, stair, furniture,
  underlay, chimney, roof, porch, in that order.
- The priorities of the built-in kinds, from high to low, are furniture, opening, chimney,
  wall, dimension, roof, stair, porch, room, underlay, and no two are equal.
- Each kind's `bounds`, `hitTest`, `crossesRect`, `hitPriority`, and `label` give what its
  `*Hit` object and its `*Label` function give for the same arguments.
- A deriver from `derivedByTheSceneGraph` returns the same empty array on every call.
- `deriveSceneGraph` with the built-in registry gives, for the sample house, the same
  `walls`, `rooms`, `openings`, `dimensions`, `stairs`, `furniture`, and `underlays` as
  before, and `graph.elements.wall` is the same array object as `graph.walls`.
- `elementPlanPrimitives` with the built-in registry gives the same list as before for the
  house with a hip roof and a stack.
- The registration test: every core kind has a builder, apart from `DRAWN_IN_THE_PLAN_ONLY`;
  `BUILT_AHEAD_OF_THEIR_DESCRIPTOR` is empty.
- The registry-wide bounds pin, in `core/scene/older-kinds.test.ts`: for a project that holds
  every built-in kind plus a rejected roof, the thin roof, and a rejected porch,
  `kind.bounds(node)` is finite for every node of every kind in the built-in registry, and
  every kind has at least one node. This is the one test that states the rule across kinds.
  The `NodeDeriver` doc line ("it gives no node for an element with nothing to place in the
  plan, so `bounds` always has a point to read") lands in `core/elements/element-kind.ts` in
  the same cycle.

**GREEN:** each kind file is about ten lines: the id, `createNodeDeriver`, `planPrimitives`,
`...wallHit`, `label: wallLabel`. If `core/registries/opening-kind.ts` makes the name
`openingKind` ambiguous in `core/index.ts`, stop and report before choosing another name.

**Commits:** `test: specify the hit fields and the label of every element kind`, `feat: give every element kind its hit fields and its label`, `refactor: ...`.

### Cycle 13: one function collects the label of every element

**Files:** test `core/scene/element-labels.test.ts` (new); source
`core/scene/element-labels.ts` (new), `core/index.ts` (appends).

**Interfaces produced:**

```ts
// core/scene/element-labels.ts
export interface ElementLabelOptions {
  readonly assetNames?: ReadonlyMap<string, string>
}
/** The label of every element in the graph, by element key. */
export function elementLabels(
  graph: Pick<SceneGraph, 'elements'>,
  kinds: ElementKindRegistry,
  options?: ElementLabelOptions,
): ReadonlyMap<string, string>
```

**RED:**

- With two test kinds and a hand-built graph, the map holds one entry for each element, under
  `elementKey(node.element)`, with what the kind's `label` returned.
- `label` is called with the element's index among the elements of its kind and with
  `siblings` holding one node for each of them.
- A stack with nodes on two floors has one entry, "Chimney 1", and a second stack is
  "Chimney 2" whichever floor is asked first.
- `assetNames` reaches the kind's `label`.
- A kind in the graph that is not in the registry gives no entry and does not throw.
- With the built-in registry and the graph of `bridge/react/entity-labels.test.tsx`, every
  entry of `entityLabels` is in the map with the same text, except a named room.

**Commits:** `test: specify the labels of every element in a scene graph`, `feat: collect the label of every element`, `refactor: ...`.

The polygon and segment hit fields are shared through `polygonHitFields` and
`segmentHitFields` in `core/elements/element-hit.ts`.

### Records for pull request 1 (a `docs:` commit)

- The spec, section 5.4: the `hitTest` row names its result, and a `crossesRect(node, rect)`
  row joins the table (used by the marquee, every kind with a node, slice 6). ADR-0262 is the
  record for the change. Run the `humanizer` skill on the changed lines.

---

## Pull request 2: furniture by its element key, and the 3D pick

### Cycle 14: a furniture piece is selected in the plan under `furniture:<id>`

**Files:**

- Test: `editor/plan/hit-test-furniture.test.ts`, `selected-furniture.test.ts`,
  `drawable-furniture.test.ts`, `plan-click-target.test.ts`, `use-plan-selection.test.ts`,
  `editor/commands/editor-commands.test.ts`, `editor/shell/inspector-furniture.test.tsx`,
  `inspector-selection.test.tsx`, and every editor test that selects a piece by its raw id
  (list them with `grep -rln 'furniture' --include='*.test.ts*' editor app` and read each).
- Source: `editor/plan/hit-test-furniture.ts`, `selected-furniture.ts`,
  `drawable-furniture.ts`, `use-furniture-layer.ts`, `editor/shell/inspector.tsx` (about lines
  142-155 and 448-460), `editor/commands/editor-commands.ts`.

**RED:**

- A click on a piece with id `f1` selects `furniture:f1`.
- With `furniture:f1` selected, `singleSelectedFurniture` gives the piece, the piece is drawn
  selected, and the inspector shows its section and its title.
- With the raw id `f1` in the selection, none of those happens.
- Delete with `furniture:f1` and a wall selected dispatches `removeFurniture` for `f1` and
  `deleteEntities` for the wall, as today.
- Placing a piece leaves it selected under its key, if placing selects it today.

**GREEN:** one function, `furnitureSelectionKey(id)`, built on `elementKey`, in
`editor/plan/selected-furniture.ts`. Every reader compares through it.

**Commits:** `test: specify that a furniture piece is selected by its element key in the plan`, `feat: select a furniture piece by its element key in the plan`, `refactor: ...`.

### Cycle 15: the engine names a furniture object by its element key

**Files:**

- Test: `engine/scene/furniture-builder.test.ts`, `furniture-model.test.ts`,
  `near-wall-transparency-furniture.test.ts`, `bridge/react/use-scene-proxies.test.tsx`,
  `bridge/react/furniture-model-signals.test.tsx` (new; no unit test covers the file today),
  and the engine tests that find a piece by its raw id (list them with
  `grep -rln "entityId" --include='*.test.ts*' engine bridge tests` and read the furniture
  ones).
- Source: `engine/scene/furniture-builder.ts` (line 136), `furniture-model.ts` (line 122),
  `near-wall-transparency.ts` (line 298, `furnitureEntityId`, deleted),
  `bridge/react/furniture-model-signals.tsx`.

**RED:**

- The group of a piece with id `f1`, and the model group swapped in for it, carry
  `userData.entityId === 'furniture:f1'` and `userData.element` equal to the node's element.
- A pick on the piece gives `entityId` `furniture:f1`.
- With `furniture:f1` selected, the outline pass outlines the piece.
- Near-wall transparency treats the piece as it does today.
- The 3D proxy of a piece named "Reading chair" has the label "Reading chair", and a piece with
  no name has "Furniture 1", not its id.
- The model signal attribute is still `data-model-loaded-f1`.
- The cycle also updated the rebuild-count test and the near-wall, paint, and dispose fixtures.

**GREEN:** `furniture-model-signals.tsx` reads `userData.element.id`.

**Commits:** `test: specify that the engine names a furniture piece by its element key`, `fix: label and select a furniture piece in 3D by its element key`, `refactor: ...`.

### Cycle 16: a 3D pick returns the element

**Files:**

- Test: `engine/scene/pick-scene.test.ts`, `bridge/react/scene-selection.test.ts`,
  `scene-selection-component.test.tsx`, `scene-selection-wall.test.ts`,
  `scene-selection-paint-target.test.ts`, `bridge/react/scene-pick-test-support.ts`, `tests/cross-layer/porch-in-the-scene.test.ts`,
  `tests/cross-layer/roof-and-chimney-in-the-scene.test.ts`, and every test that reads
  `entityId` from a pick (list them with `grep -rln "ScenePick\|\.entityId" --include='*.ts*'
engine bridge editor tests`).
- Source: `engine/scene/pick-scene.ts` (lines 11-14 and `entityIdOfHit`),
  `bridge/react/scene-selection.tsx` (line 58), and the other readers of `ScenePick`.

**Interfaces produced:**

```ts
// engine/scene/pick-scene.ts
export interface ScenePick {
  element: ElementRef | null
  surface: SurfaceRef | null
}
```

**RED:**

- A pick on a wall face gives `{ kind: 'wall', id }` and the face's surface.
- A pick on a room's slab or ceiling gives `{ kind: 'room', id }` and the floor or ceiling
  surface. A pick on the ground or on a junction fill gives `element: null`.
- A pick on a piece of furniture gives `{ kind: 'furniture', id: 'f1' }`.
- A pick on a segment of a stack on either floor gives the stack's one reference.
- A pick on a porch mesh gives the porch's reference and the surface of the mesh (the porch
  plan's bullet).
- A click in the 3D view selects `elementKey` of the picked element.
- A click on a room's floor selects `room:<key>`.
- A shift-click toggles the picked element in the selection (added in the cycle).

**GREEN:** read the nearest ancestor's `userData.element`. Every element root has it since
`per-node-builder.ts:46` and `wall-element-builder.ts:35-39`. `scene-selection.tsx` writes
`elementKey(element)` into the store until cycle 26.

**Commits:** `test: specify that a 3D pick returns the element reference`, `feat: return the element reference from a 3D pick`, `refactor: ...`.

### Cycle 17: the 3D proxies read the shared labels

**Files:** test `bridge/react/use-scene-proxies.test.tsx`, `scene-proxy-overlay.test.tsx`,
`bridge/react/entity-labels.test.tsx` (deleted; its cases live in cycles 11 and 13); source
`bridge/react/use-scene-proxies.ts`, `bridge/react/entity-labels.ts` (deleted).

**RED:**

- The proxies of a house with a stack, a roof, and a porch named "Front porch" are labeled
  "Chimney 1", "Roof 1", and "Front porch".
- A room named "Kitchen" is labeled "Room Kitchen". A wall is still "Wall 1".
- A catalog piece with no name is labeled by its catalog name and number.
- A position whose id has no label keeps the id as its label, as today.

Note, 2026-12-13: this changed. From cycle 25 of `2026-12-13-remove-and-move-any-element.md`, a
position with no label gets no proxy.

**GREEN:** `elementLabels(graph, BUILTIN_ELEMENT_KINDS, { assetNames })`, with the registry
taken as an argument of the hook and named once where the hook is mounted.

**Commits:** `test: specify the 3D proxy labels of every element kind`, `feat: label the 3D proxies from the element kinds`, `refactor: ...`.

**After cycle 17:** run `e2e/tests/journeys/perceived-color-readout.spec.ts`,
`wall-fade-by-distance.spec.ts`, `place-furniture.spec.ts`,
`e2e/tests/furniture-inspector-focus.spec.ts`, and `scene-furniture-model-swap.spec.ts`. Fix an
expectation that held a raw furniture id in a `test(e2e):` commit.

---

## Pull request 3: select any element in the plan

### Cycle 18: one plan hit test for every kind

**Files:** test `editor/plan/plan-hit-test.test.ts` (new); source
`editor/plan/plan-hit-test.ts` (new).

**Interfaces produced:**

```ts
// editor/plan/plan-hit-test.ts
export interface PlanSelectables {
  readonly graph: Pick<SceneGraph, 'elements'>
  readonly kinds: ElementKindRegistry
  /** Nodes that are not drawn and so cannot be hit. */
  readonly hiddenNodeIds?: ReadonlySet<string>
}
export function planHitTest(
  selectables: PlanSelectables,
  point: Point,
  tolerance: number,
): ElementRef | null
```

**RED**, with test kinds from `testElementKind` and a hand-built graph:

- The result is the `element` of the node that is hit, and `null` when no node is hit.
- Of two hit nodes of different kinds, the one whose kind has the higher priority wins,
  whatever their distances and their order in the registry.
- Of two hit nodes of one kind, the nearer wins. At equal distance the later node wins.
- `hitTest` is called only for nodes whose `bounds`, grown by the tolerance, hold the point.
- A node in `hiddenNodeIds` is not hit, and the node under it is.
- Two nodes of one element (a stack on two floors in an unscoped graph) give that element once.
- With the built-in registry and the graph of `editor/plan/hit-test.test.ts`: an opening wins
  over its wall, a wall over a dimension, a dimension over a stair, a stair over a room, and a
  furniture piece over all of them.

**GREEN:** the broad phase uses `buildSpatialIndex` of `editor/plan/spatial-index.ts` with each
kind's `bounds`. Split the function to stay under 40 lines.

**Commits:** `test: specify one plan hit test for every element kind`, `feat: hit test the plan through the element kinds`, `refactor: ...`.

### Cycle 19: a click and a hover go through the shared hit test

**Files:**

- Test: `editor/plan/plan-click-target.test.ts`, `hover-target.test.ts`,
  `use-plan-selection.test.ts`, `use-selection-move.test.ts` (new; the hook has no test today),
  `edit-layer-scope.test.ts`, `element-kinds-context.test.tsx` (new), `hit-test.test.ts`,
  `hit-test-furniture.test.ts`, `hit-test-stair.test.ts` (their cases move to
  `plan-hit-test.test.ts` or to the core hit tests, and the files are deleted or shrink).
- Source: `editor/plan/element-kinds-context.ts` (new), `plan-click-target.ts`,
  `hover-target.ts`, `use-plan-selection.ts` (lines 57-69), `use-plan-hover.ts` (line 43),
  `use-selection-move.ts` (line 95), `edit-layer-scope.ts`, `plan-view.tsx` (lines 236-260 and
  347), `hit-test.ts` (shrinks to `DEFAULT_HIT_TOLERANCE_MM` and `hitTestWalls`),
  `hit-test-furniture.ts` and `hit-test-stair.ts` (deleted).

**Interfaces produced:**

```ts
// editor/plan/element-kinds-context.ts
export const ElementKindsProvider: Provider<ElementKindRegistry>
/** The registry of the editor. The built-in registry when no provider is mounted. */
export function useElementKinds(): ElementKindRegistry

// editor/plan/plan-click-target.ts
export function planClickTarget(selectables: PlanSelectables, world: Point): ElementRef | null
// editor/plan/hover-target.ts
export function hoverTarget(
  selectables: PlanSelectables,
  point: Point,
  selectedKeys: ReadonlySet<string>,
): ElementRef | null
```

**RED:**

- A click on a stack in the plan of either floor it crosses selects `chimney:<id>`.
- A click on a roof's eave selects the roof. A click in the middle of a room under the roof
  selects the room.
- A click on a porch deck selects the porch. A click on the house wall beside it selects the
  wall.
- A click on a furniture piece, a stair, and a bare underlay selects each, as today.
- In a room that sits inside another, a click selects the inner room.
- On the "walls" edit layer a furniture piece is not hit, and a stack, a roof, a porch, and a
  stair are.
- A hover over an element that is already selected gives no hover target.
- A press on a selected element starts a move as today (`use-selection-move`).

**GREEN:** `scopeSceneToLayer` already empties the furniture nodes, so `scopeFurnitureToLayer`
goes when its last caller does. `use-plan-selection.ts` writes `elementKey(hit)` into the store
until cycle 26. `plan-view.tsx` reads `useElementKinds()` and no longer names the built-in
registry.

**Commits:** `test: specify that a click and a hover reach every element kind`, `feat: select and hover any element in the plan`, `refactor: ...`.

### Cycle 20: the marquee takes every kind

**Files:** test `editor/plan/marquee.test.ts`, `marquee-selection.test.ts`,
`use-plan-selection.test.ts`, `plan-backdrop.test.ts` (new); source `editor/plan/marquee.ts`,
`marquee-selection.ts`, `plan-backdrop.ts` (new), `use-plan-selection.ts` (lines 79-85).

**Interfaces produced:**

```ts
// editor/plan/marquee.ts
export function elementsInRect(selectables: PlanSelectables, rect: PlanBounds): ElementRef[]
export function elementsCrossingRect(selectables: PlanSelectables, rect: PlanBounds): ElementRef[]
// editor/plan/marquee-selection.ts
export function resolveMarqueeSelection(
  selectables: PlanSelectables,
  current: ReadonlySet<string>,
  marquee: MarqueeResolution,
): ElementRef[]
// editor/plan/plan-backdrop.ts
/** The graph without its underlays: what a marquee can take and what zoom to fit frames. */
export function withoutBackdrop(graph: SceneGraph): SceneGraph
```

**RED:**

- A window marquee takes each element whose `bounds` lie inside the rectangle, and no element
  that sticks out.
- A crossing marquee takes each element whose `crossesRect` is true: a diagonal wall whose
  bounding box alone overlaps is not taken.
- Every case of today's `marquee.test.ts` for walls, rooms, openings, and dimensions gives the
  same elements.
- A marquee takes a stair, a furniture piece, a stack, a porch, and a roof whose lines it
  crosses.
- A marquee around everything does not take the underlay.
- "Add" and "subtract" fold the result into the current selection by key, and a stack is in
  the result once.
- Delete, and a drag, with a selection that holds only kinds that cannot be deleted or moved
  yet (a roof, a stack, a porch, a stair) dispatch no command, so no empty undo step appears.
  The Delete case goes in `editor/commands/editor-commands.test.ts` and the drag case in
  `use-selection-move.test.ts`. Delete returns before any dispatch today, so the pin should
  pass at once. If it does not, stop and tell the orchestrating session.

**GREEN:** `current` stays a set of keys. The result of "add" turns the kept keys into
references with `parseElementKey`.

**Commits:** `test: specify that a marquee takes every element kind`, `feat: take any element with a marquee`, `refactor: ...`.

### Cycle 21: what is not drawn is not hit

**Files:** test `editor/plan/hidden-plan-nodes.test.ts` (new), `plan-scene-roof-lines.test.ts`,
`use-plan-selection.test.ts`; source `editor/plan/hidden-plan-nodes.ts` (new), `plan-scene.ts`
(lines 141-143: the filter becomes a function both callers use), `plan-view.tsx`.

**Interfaces produced:**

```ts
// editor/plan/hidden-plan-nodes.ts
export interface PlanVisibility {
  readonly graph: Pick<SceneGraph, 'dimensions'>
  readonly primitives: readonly PlacedPlanPrimitive[]
  readonly overlay: OverlayVisibility
}
export function shownElementPrimitives(
  primitives: readonly PlacedPlanPrimitive[],
  overlay: OverlayVisibility,
): readonly PlacedPlanPrimitive[]
export function hiddenPlanNodeIds(visibility: PlanVisibility): ReadonlySet<string>
```

**RED:**

- With "Roof lines" off, the roof node is hidden, and a click on its eave selects what is
  under it or nothing. A marquee does not take the roof.
- With "Roof lines" off, a porch is still hit on its deck.
- With dimensions hidden, every dimension node is hidden, as the `dimensionsVisible` option did.
- A node of a kind with no primitives is not hidden.
- With every control on, the set is empty.

**Commits:** `test: specify that an element that is not drawn cannot be hit`, `feat: leave undrawn elements out of the hit test and the marquee`, `refactor: ...`.

### Cycle 22: a selected element drawn by primitives shows the selection color

**Files:**

- Test: `editor/plan/draw-plan-primitive-emphasis.test.ts` (new),
  `draw-plan-element-primitives.test.ts`, `plan-scene.test.ts`,
  `tests/architecture/plan-drawers-know-no-kind.test.ts` (the new drawer joins `DRAWERS`).
- Source: `editor/plan/draw-plan-primitive-emphasis.ts` (new), `draw-plan.ts` (after line
  239), `plan-scene.ts`, `plan-view.tsx`.

**Interfaces produced:**

```ts
// editor/plan/draw-plan-primitive-emphasis.ts
export interface PlanPrimitiveEmphasis {
  readonly primitives: readonly PlacedPlanPrimitive[]
  readonly color: string
  readonly viewport: Viewport
}
export function drawPlanPrimitiveEmphasis(
  ctx: PlanDrawingContext,
  emphasis: PlanPrimitiveEmphasis,
): void

// editor/plan/draw-plan.ts, DrawPlanOptions
selectedNodeIds?: ReadonlySet<string>
```

**RED**, with the recording context:

- With a stack selected, the stack's outline is stroked a second time, after every layer, in
  `palette.selection`, at the layer's weight plus `PLAN_INK_EMPHASIS`.
- A selected roof's lines are stroked in the selection color and keep their dash.
- A fill is not drawn again.
- With nothing selected, the calls equal today's.
- The plan view turns the selected keys into node ids: the node of a selected stack on the
  drawn floor is in `selectedNodeIds`, and a wall's node is too (its id is its key).

**Commits:** `test: specify the selection color of an element drawn by primitives`, `feat: draw a selected roof, stack, or porch in the selection color`, `refactor: ...`.

### Cycle 23: a hovered element drawn by primitives shows the hover color

**Files:** test `editor/plan/draw-plan-element-primitives.test.ts`, `plan-scene.test.ts`,
`hover-target.test.ts`; source `editor/plan/draw-plan.ts` (line 245 on),
`plan-scene.ts`.

**RED:**

- With a stack hovered, its outline is stroked again in `palette.hover`, in the hover pass.
- A hovered wall, opening, dimension, and room draw as today.
- A hovered furniture piece, stair, or underlay draws nothing more, and the room under it is
  not highlighted.
- An element that is selected is not also drawn hovered.

**Commits:** `test: specify the hover color of an element drawn by primitives`, `feat: draw a hovered roof, stack, or porch in the hover color`, `refactor: ...`.

### Cycle 24: every element has a keyboard proxy in the plan

**Files:** test `editor/plan/overlay-entities.test.ts`, `overlay-label.test.ts`,
`overlay-anchor.test.ts`, `plan-overlay.test.tsx`, `overlay-announce.test.ts`,
`entity-proxy.test.tsx`, `wall-drawing-output.test.tsx`,
`use-plan-authoring-handled-keys.test.tsx`, `use-plan-interaction-handled-keys.test.tsx`
(these read the old wording "Wall, 3000 mm"); e2e, the 26 locators listed below; source
`editor/plan/overlay-entities.ts`, `overlay-label.ts`, `overlay-anchor.ts`, `plan-overlay.tsx`
(line 362), `use-overlay-keyboard.ts` (lines 55-57).

**Interfaces produced:**

```ts
// editor/plan/overlay-entities.ts
export interface OverlayEntity {
  element: ElementRef
  /** The element key. */
  id: string
  kind: string
  label: string
  anchor: Point
  selected: boolean
}
export interface OverlaySource extends PlanSelectables {
  readonly labels: ReadonlyMap<string, string>
  readonly selectedKeys: ReadonlySet<string>
  readonly preferences: UnitPreferences
}
export function overlayEntities(source: OverlaySource): OverlayEntity[]
// editor/plan/overlay-label.ts
/** ", 3000 mm" for a wall; `null` for a node with no measure to read. */
export function measureClause(node: ElementSceneNode, preferences: UnitPreferences): string | null
```

**RED:**

- The proxies come in registry order, then node order: walls, rooms, openings, and dimensions
  first, as today.
- A wall reads "Wall 1, 3000 mm". A named room reads "Room Kitchen, 12 m²", with the interior
  void clause as today. An opening reads "Double Hung Window 1, 900 mm wide". A dimension reads
  "Dimension 1, 3000 mm".
- A stack reads "Chimney 1", a roof "Roof 1", a porch its name, a stair "Straight Stair 1", a
  furniture piece its label, and an underlay "Underlay 1".
- A wall, a room, an opening, and a dimension keep their anchors. Every other element is
  anchored at the center of its `bounds`.
- A hidden node has no proxy. A stack has one proxy on each floor's plan, with one label.
- Enter or Space on the roof's proxy selects the roof, and with Shift toggles it.

**GREEN:** `plan-overlay.tsx` calls `elementLabels` with the whole building's graph, so a
number does not change from floor to floor. `use-overlay-keyboard.ts` writes the entity's key
into the store until cycle 26.

**Commits:** `test: specify a plan proxy for every element kind`, `feat: give every element a keyboard proxy in the plan`, `refactor: ...`.

**After cycle 24, a `test(e2e):` commit** changes the anchored locators that read the old
wording. There are 26 of them in 16 files under `e2e/`, found with
`grep -rnE '\^(Wall|Room|Dimension),' e2e` (the older grep with a space after the comma finds
none of them). Most go through four selectors in `e2e/tests/journeys/support.ts:28-31` and two
in `e2e/tests/scene-helpers.ts`; others are in `accessibility.spec.ts`,
`keyboard-authoring.spec.ts`, and `journeys/marquee-multiselect.spec.ts`. Replace them with
`/^Wall \d+,/`, `/^Room \d+,/`, and `/^Dimension \d+,/`. `/^Room \d+,/` matches the same unnamed
rooms that `/^Room,/` does today, and `/ wide$/` for openings still matches. "Wall 1" is now
a prefix of a plan proxy's name too, so a locator for a 3D proxy stays exact or scoped to the
3D region, as `e2e/tests/journeys/close-openings-window.ts:40-41` already is. Then read every
spec that counts `option` roles in the plan, because furniture, stairs, and underlays now
have proxies.

### Cycle 25: zoom to fit frames every element

**Files:** test `editor/plan/fit.test.ts`, `use-viewport-controls.test.ts`,
`viewport-context.test.tsx`, `editor/shell/zoom-control.test.tsx`; source
`editor/plan/fit.ts`, `use-viewport-controls.ts` (line 199), `viewport-context.ts` (lines
73-75), `editor/shell/zoom-control.tsx` (line 41).

**Interfaces produced:**

```ts
// editor/plan/fit.ts
/** The box around every element of the floor, the backdrop left out; `null` for an empty floor. */
export function planFitBounds(
  graph: Pick<SceneGraph, 'elements'>,
  kinds: ElementKindRegistry,
): PlanBounds | null
```

**RED:**

- For a floor with walls and rooms only, the box equals `contentBounds(planContentPoints(...))`.
- A roof's eaves, a porch, and a stack outside the walls widen the box.
- An underlay larger than the plan does not widen it.
- An empty floor gives `null`, and the three callers keep their behavior for it.
- The size readout (`planExtent`) is unchanged for a floor with a roof.

**GREEN:** the three callers pass `withoutBackdrop(graph)` and `useElementKinds()`. The
`Bounds`, `contentBounds`, and `requiredContentBounds` wrappers of `editor/plan/fit.ts` go, and
their callers import `PlanBounds`, `planBoundsOf`, and `requiredPlanBounds` from core.

**Commits:** `test: specify that zoom to fit frames every element`, `feat: frame every element of the floor when zooming to fit`, `refactor: ...`.

### Cycle 26: the selection store takes and returns element references

**Files:**

- Test: `bridge/selection/selection-store.test.ts`,
  `core/elements/element-ref-test-support.ts` (new, `elementRefOf(key)`, which throws for a
  text that is not a key), and every test that calls `select`, `toggle`, `setSelection`, or
  `isSelected` (about 75 calls; list them with
  `grep -rnE "\.(select|toggle|setSelection|isSelected)\(" --include='*.test.ts*' .`).
- Source: `bridge/selection/selection-store.ts`, and the writers:
  `bridge/react/use-scene-proxies.ts` (line 22), `scene-selection.tsx` (lines 72-74),
  `editor/plan/use-overlay-keyboard.ts`, `select-placed-entity.ts` (line 15),
  `use-selection-keyboard.ts` (line 97), `use-plan-selection.ts`.

**Interfaces produced:**

```ts
// bridge/selection/selection-store.ts
export interface SelectionStore {
  /** The element keys. The same set object until the selection changes. */
  getSelectedIds(): ReadonlySet<string>
  /** The references, in the order they were selected. The same array until the selection changes. */
  getSelectedElements(): readonly ElementRef[]
  isSelected(element: ElementRef): boolean
  select(element: ElementRef): void
  toggle(element: ElementRef): void
  setSelection(elements: Iterable<ElementRef>): void
  clear(): void
  subscribe(listener: () => void): () => void
}
```

**RED:**

- `select({ kind: 'wall', id: 'w1' })` gives `getSelectedIds()` equal to the set of `wall:w1`
  and `getSelectedElements()` equal to that one reference.
- `toggle` adds and removes by key: a second reference object with the same kind and id
  removes the first.
- `setSelection` with the same element twice holds it once.
- Both getters return the same object on every call until the selection changes, and
  `clear()` on an empty selection notifies nobody.
- The existing cases hold with references.

**GREEN:** delete each `elementKey(...)` that cycles 16, 19, 20, and 24 wrote at a store call.
After this cycle,
`grep -rnE "\.(select|toggle|setSelection)\(elementKey" editor bridge app` gives nothing.

**Commits:** `test: specify that the selection store takes element references`, `feat: take and return element references in the selection store`, `refactor: ...`.

### The architecture test of pull request 3 (inside cycle 26's `test:` commit)

`tests/architecture/selection-knows-no-kind.test.ts` (new), on the pattern of
`plan-drawers-know-no-kind.test.ts`: the files listed under "No kind in the shared code"
import no kind file and no kind value through `core/index.ts`, and hold none of the texts
`'wall'`, `'room'`, `'opening'`, `'dimension'`, `'stair'`, `'furniture'`, `'underlay'`,
`'chimney'`, `'roof'`, `'porch'`, or a `*_NODE_PREFIX` name. It passes when written, so it
rides in the `test:` commit of cycle 26 beside the failing store tests.

### The story, the journey, and the baselines of pull request 3

- `editor/plan/draw-plan-primitives.stories.tsx` gains two stories: a house with its stack
  selected, and the same house with its roof hovered. Commit: `test(e2e): ...` with the two
  new Linux baselines from the workflow run.
- `e2e/tests/journeys/select-a-roof-and-a-chimney-in-the-plan.spec.ts` (new), on the pattern
  of `e2e/tests/roof-lines-in-the-plan.spec.ts`, with `plantProjectWithRoofAndChimney`: a
  click on the stack in the plan selects the "Chimney 1" proxy; Tab reaches the "Roof 1"
  proxy and Enter selects it; with "Roof lines" off the roof proxy is gone. Add the journey to
  `e2e/journey-coverage.json` if `pnpm integration:audit` asks for it. Commit: `test(e2e): ...`.
- Run `e2e/tests/journeys/donut-room.spec.ts`, `marquee-multiselect.spec.ts`,
  `delete-selection.spec.ts`, `move-selection-on-active-floor.spec.ts`,
  `load-underlay-on-active-floor.spec.ts`, and `move-underlay-live-preview.spec.ts`, and read
  the job log for the word "flaky".

### Records for pull request 3 (the `docs:` commits)

The spec row for `crossesRect` and the `hitTest` result already landed in pull request 1.

- `docs/plans/2026-12-11-porch-views.md`: the gate table row for slice 6, and a note at cycle
  17 that it was built here.
- `docs/plans/2026-12-07-element-descriptors-and-scene-view.md`: the outline row of slice 6
  points to this plan.

### Built notes

- Cycle 22's bullet "a wall's node is too" was built only in part: a selected wall's node is in
  `selectedNodeIds`, but a wall has no plan primitives (`core/scene/wall-kind.ts:16`), so the
  emphasis pass draws nothing for it and the wall outline keeps its own selection pass. A
  lower-floor roof seen from above stays unmarked, as intended.
- An underlay switched off in the underlay panel is a hidden plan node, so it has no plan proxy.
- Names chosen where the plan named none:
  - `hiddenNodeIds` is a dependency of `usePlanSelection`, `usePlanHover`, and `useSelectionMove`.
  - `selectedNodeIds` and `hoveredNodeIds` are options on `DrawPlanOptions` and `PlanScene`.
  - `PlanOverlay` takes `buildingGraph` and `hiddenNodeIds` from plan-view.
  - There is one keyboard proxy per element key.
  - `drawnNodes` is shared in `plan-hit-test.ts`.
  - `FitTarget` is `{ graph, kinds, size }` and `ViewportInitialContent` is `{ bounds, size }`.
  - The selection helper is `pickByKey`, in `bridge/selection`.
- The cycle 25 commit subject reads "zoom to fit frames every element on the floor".
- Zoom to fit frames hidden layers while selection skips them. This is tracked in #1357.

---

## Pull request 4: the engine names an object by its element only

Nothing changes on screen. Each cycle moves one group of readers from `userData.entityId` to
`userData.element`. One helper, `elementKeyOf(object)`, in `engine/scene/element-of.ts`, gives
the key of the nearest ancestor's element, or `null`.

### Cycle 27: the outline and the screen positions read the element

**Files:** test `engine/scene/element-of.test.ts` (new), `selection-outline.test.ts`,
`entity-screen-positions.test.ts`; source `engine/scene/element-of.ts` (new),
`selection-outline.ts` (line 39), `entity-screen-positions.ts` (line 23).

**RED:**

- An object with `userData.element` and no `entityId` is outlined when its key is selected.
- The screen position of such an object carries its element key as `id`.
- An object with neither tag is skipped by both, and the floor group is skipped as today.

Note, 2026-12-13: the floor group was not skipped. A junction fill came back under its id and got
a proxy. Cycle 25 of `2026-12-13-remove-and-move-any-element.md` drops it in `useSceneProxies`,
and pull request 4 of this plan keeps that rule when it adds the element tag.

**Commits:** `test: specify that the outline and the screen positions read the element`, `feat: read the element tag in the outline and the screen positions`, `refactor: ...`.

### Cycle 28: near-wall transparency and the run owner read the element

**Files:** test `engine/scene/near-wall-transparency.test.ts`,
`near-wall-transparency-run-owner.test.ts`, `near-wall-transparency-furniture.test.ts`;
source `engine/scene/near-wall-transparency.ts` (lines 178 and 353),
`near-wall-run-owner.ts` (line 74).

**RED:** the existing cases, with objects that carry `userData.element` only: a wall fades by
distance, a piece of furniture against a faded wall is treated as today, and a run of wall
faces has one owner.

**Commits:** `test: specify that near-wall transparency reads the element`, `feat: read the element tag in near-wall transparency`, `refactor: ...`.

### Cycle 29: a wall mesh carries its element from the wall builder

**Files:** test `engine/scene/wall-surface-table.test.ts` (new; the table has no test of its
own today), `engine/scene-view/wall-element-builder.test.ts`; source `engine/scene/wall-surface-table.ts`
(line 40), `engine/scene-view/wall-element-builder.ts` (lines 35-39, `tagElements`, deleted).

**RED:**

- Every mesh the wall builder makes for a wall carries that wall's element when it is made.
- The wall element builder sets no tag after the build.

**Commits:** `test: specify that a wall mesh is built with its element`, `feat: tag a wall mesh with its element where it is built`, `refactor: ...`.

### Cycle 30: no object carries `entityId`

**Files:**

- Test: `tests/architecture/engine-names-objects-by-element.test.ts` (new),
  `engine/testing/geometry-assertions.ts` (lines 40-51: `findByEntityId` becomes
  `findByElementKey`), and the engine tests that read or write `userData.entityId` (about 30
  files; list them with `grep -rln "entityId\|entityIdOf" --include='*.ts*' engine bridge tests`).
- Source: `engine/scene/furniture-builder.ts`, `furniture-model.ts`, `floor-subgroups.ts`
  (line 13), `chimney-builder.ts` (line 126), `opening-fill-builder.ts` (line 51),
  `room-builder.ts` (line 216), `engine/scene-view/per-node-builder.ts` (line 47),
  `engine/scene/entity-id.ts` (deleted), `engine/index.ts`.

**RED:**

- No production file under `engine/` or `bridge/` holds the text `entityId` (the architecture
  test reads the sources, as `plan-drawers-know-no-kind.test.ts` does).
- A built scene of the sample house has `userData.element` on the root object of every
  element and `entityId` on no object.
- A floor level group is found by the name the floor code gives it, and a pick on it still gives no
  element.

**GREEN:** if the floor group's id is read by code outside `floor-subgroups.ts`, keep it under
a name that says what it is (`userData.floorNodeId`), not under the element tag: a floor has no
element reference (spec, section 4).

**Commits:** `test: specify that the engine names objects by their element only`, `feat: remove the entity id tag from the engine`, `refactor: ...`.

---

## Review focus

- **No kind in the shared code.** These files hold no kind id, no node prefix, and no import
  of a kind file: `core/elements/element-hit.ts`, `core/elements/element-label.ts`,
  `core/scene/element-labels.ts`, `editor/plan/plan-hit-test.ts`, `plan-click-target.ts`,
  `hover-target.ts`, `marquee.ts`, `marquee-selection.ts`, `hidden-plan-nodes.ts` (it reads
  `graph.dimensions` for the dimension control, which is the one named array it may touch),
  `draw-plan-primitive-emphasis.ts`, `overlay-entities.ts`, and
  `bridge/selection/selection-store.ts`. `overlay-label.ts` and `overlay-anchor.ts` still
  switch on four kinds, and slice 8 takes that over.
- **Behavior kept.** Compare each rule with the function it replaces: nearest wall, later wall
  at equal distance, later opening on overlap, exact containment for areas, the window rule,
  the crossing rule, the edit layers, and the dimension control. The old tests are the proof:
  a case moves to the new test file with its numbers unchanged.
- **Keys and node ids.** Every comparison of a selection with a node goes through
  `elementKey(node.element)`. Look for `selectedIds.has(node.id)` in code that a stack, a roof,
  or a porch can reach.
- **Stable snapshots.** `getSelectedIds()` and `getSelectedElements()` return the same object
  until the selection changes, or `useSyncExternalStore` loops.
- **The descriptor stays honest.** Five fields are required and used by all ten kinds. No
  field is optional. The helper `derivedByTheSceneGraph` is used by exactly seven kind files.
- **Temporary code is gone.** After cycle 26 no `elementKey(` remains at a store call. After
  cycle 30 no `entityId` remains.
- **Layer rules.** Core files import core only. The bridge reads the engine through its index.
  No new Three.js import outside `engine/`.
- **File and function size.** `draw-plan.ts` and `plan-view.tsx` are over the file limit
  today. New code goes into the new files named above, and neither file grows by more than its
  call lines.

## Risks

1. **The furniture footprint.** The hit test moves from `furnitureSymbol(instance).corners` to
   the node's `footprintCorners`. Both rotate the same four corners about the position. Cycle 7
   pins a turned piece, and the cases of `hit-test-furniture.test.ts` move with their numbers.
2. **A mixed selection that cannot move.** A marquee can now take furniture, a stair, a stack,
   a roof, and a porch with walls. Dragging that selection moves what `elements` of today's
   transform commands move and leaves the rest. Delete removes walls, openings, dimensions,
   and furniture and leaves the rest. Slice 7 closes both gaps. If the owner wants no such
   gap in a release, slices 6 and 7 ship together. This is a condition, not a choice (project
   decision of 2026-12-13): no release is cut between pull request 3 and slice 7 reaching
   `main`, and a release pull request stays unmerged over that span. Cycle 20 pins that Delete
   and a drag on a selection of only such kinds dispatch no command. Pull request 3 lists the
   four behavior changes of ADR-0262 in its body.
   Built, 2026-12-13: slice 7 is built, so the gap is closed. Delete, nudge, and drag cover every
   kind that can move or be removed.
3. **A press on a selected roof.** `use-selection-move` starts a move when the pressed element
   is selected. For a kind that cannot move, the drag does nothing, as for a stair today.
   Cycle 19 pins that it does not throw.
4. **The 3D outline between cycles 14 and 15.** A piece selected in the plan is not outlined
   in 3D for one cycle. Do not merge or release between them.
5. **Label cost.** A label that numbers within a type reads its siblings, so labeling a kind
   is quadratic in the number of its elements. A house has tens of openings. If
   `tests/performance/` shows a cost, the collector passes a counter in the context instead.
6. **Proxy counts in end-to-end specs.** Furniture, stairs, underlays, roofs, stacks, and
   porches gain plan proxies. A spec that counts every option in the plan changes. Cycle 24
   lists them.
7. **A roof with no lines.** A roof that passes the rules can be too thin to derive a face. The
   second round of cycle 4 leaves it out of the graph, so `bounds` always has a point. The roof
   stays in the document but cannot be seen or selected. Follow-up issue for milestone `1.0`:
   the roof rules accept a roof too thin to have a face (#1352).
8. **The name `openingKind`.** `core/registries/opening-kind.ts` exists. Cycle 12 stops if the
   export collides.
9. **Hover over furniture.** The room under a piece no longer lights up when the pointer is
   over the piece. This is correct for the hit order and may look like a loss. The story of
   cycle 23 shows it.
10. **The engine lane touches many tests.** Cycle 30 edits about 30 test files. It is
    mechanical, and it is the reason the change has a pull request of its own.

## Not in this plan

- Delete, nudge, and drag for roofs, stacks, porches, stairs, and underlays, and one undo step
  for a mixed delete (slice 7).
- The editor registry, inspector entries, the measure clause and the anchors as editor fields
  (slice 8).
- Tool entries, and the two one-kind finders `hitTestWalls` and `hitTestUnderlay` (slice 9).
- The derivation of the older kinds in `createNodeDeriver`, and the end of the named arrays
  (slice 10).
- Plan primitives for the older kinds (#690).
- A quadtree behind `buildSpatialIndex`.
- The roof of the floor below in the plan of the floor above (#1034), and its hit test.
- The stair's 3D builder (#169).
- A `useSelectedElements()` hook. Its first reader comes with slice 7.

## Open conflicts

1. **The spec's table in 5.4 has four fields, and this plan adds `crossesRect`.** See decision 6. ADR-0262 records it. Without it the crossing marquee loses its exact rule.
2. **The spec says "No new element behavior", and four things change for existing kinds:**
   the plan proxy wording (decision 15), a named room's 3D label (decision 14), the nested room
   click (decision 11), and furniture and stairs in the marquee (decision 13; the spec names
   the stair). Each follows from one shared path. ADR-0262 lists them for the owner.
3. **The element plan's outline gives slice 6 "about 7 cycles" and a fence without the
   near-wall files.** This plan has 30 cycles, 13 of them in core for ten kinds, and pull
   request 4 edits the near-wall files (decision 19). Pull request 4 can be dropped or deferred
   without loss to slices 7 and 8.
4. **The porch plan puts cycle 17 in its own fourth pull request.** It is built here
   (decision 2 of the owner's list). The porch plan is corrected in the record commit.
