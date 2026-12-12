# Element plan primitives, inks, and the two plan drawers: implementation plan

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads
> implementation source and the implementer never reads test source. Every cycle ends with a
> `refactor:` commit, empty when the review finds nothing.

## Decisions the owner has made

These come from section 15 of the element descriptor spec (rulings of 2026-12-07) and from the
porch rulings of 2026-12-11. This plan is written for them.

1. **Plan primitives live in `core/` from slice 5 on** (decision 4). They go ahead of the plan
   drawing model (#690), which later defines the full set with text, arcs, and sheets.
2. **The house first** (decision 7). After the roof and the chimney draw in 3D, their plan view
   comes next (this plan), then selection, commands, the inspector, and the tools (slices 6 to
   9), then the porch.
3. **The porch deck takes a light fill of its own** (porch decision 3 of 2026-12-11). The porch
   plan adds that ink. This plan leaves room for it and does not add it.

---

**Goal:** A chimney stack and a roof show in the plan canvas and in the SVG, PNG, and PDF
exports, drawn by two generic drawers from data that each kind returns. A "Roof lines" control
in the header hides and shows the lines above the walls. This is slice 5 of the element
descriptor work, epics #688 and #689.

**Spec:** `docs/specs/2026-12-07-element-descriptors-and-scene-view.md`, sections 5.4, 5.5, 9.1,
and 9.2. The roof content comes from `docs/specs/2026-12-04-roofs-and-porches.md`, section 10
and acceptance 6. Decision records: ADR-0257 (element kinds; "A kind draws in the plan as
data"), ADR-0261 (what a primitive carries and what each output owns; written with this plan),
ADR-0159 (the weight roles of the plan canvas), ADR-0254 (one chimney node for each floor
crossed), ADR-0255 (the roof lines), ADR-0230 (free software).

**Architecture:** `core/elements/plan-primitive.ts` holds the vocabulary: the ordered layer
list, the ink list, the two shapes, and the context a kind receives. Each kind gains
`planPrimitives(node, context)`, written in a file of its own beside the kind. One function in
`core/scene/` asks every node of every kind for its primitives on the floor being drawn. The
canvas drawer in `editor/plan/` and the SVG writer in `core/export/svg/` each draw a list of
primitives one layer at a time. Neither receives a kind. Each output owns two small tables: a
color for every ink and a line weight for every layer. The "Roof lines" control is view state
that removes the layer above the walls from the canvas drawing.

**Tech stack:** TypeScript, the scene derivation in `core/scene/`, the canvas plan drawer in
`editor/plan/` with its recording context, the SVG exporter in `core/export/svg/`, the header
toggles in `editor/shell/`, and Playwright for the story baselines and one end-to-end spec.

Line numbers below are as of `main` at `d941fc30b`.

## What the user sees when this lands

| What changes on screen                                                                             | Cycles          |
| -------------------------------------------------------------------------------------------------- | --------------- |
| Nothing, through pull request 1                                                                    | 1 to 4          |
| The SVG, PNG, and PDF exports show a roof's eave dashed and its ridges and hips dashed and lighter | 3, 5 to 8       |
| The exports frame the eaves, which lie outside the walls                                           | 8               |
| The project card preview stays as it is (a stack shows, roof lines do not)                         | 9               |
| A chimney stack shows in the plan canvas as a filled outline on every floor it crosses             | 2, 11, 13, 14   |
| A roof shows in the plan canvas of its host floor: eave dashed, ridges and hips dashed and lighter | 3, 10, 12 to 14 |
| "Roof lines" in the header hides and shows the lines above the walls                               | 15, 16          |
| The stack in the SVG export keeps its look; only the name of its group changes                     | 7               |

## Global constraints

- Every change to the document goes through `dispatch(command)`. This plan adds no command, no
  stored field, and no schema revision. `pnpm schema:check` must report no change.
- `core/` imports nothing outside `core/`. `core/elements/` never imports
  `core/scene/scene-graph.ts`, so `tests/architecture/import-cycles.test.ts` stays green. That
  is why the collecting function lives in `core/scene/`.
- A registry is passed as a value. No module reads a registry from a global. The SVG exporter
  takes the registry as a constructor argument with the built-in registry as its default (see
  "Decisions this plan makes"). The plan view names the built-in registry
  once and passes it down.
- A primitive carries a layer and inks, never a color, a width, or a kind id. A drawer receives
  primitives, never a kind or a scene node. No draw routine holds a color literal for an ink.
- `planPrimitives` is a pure function of the node and the context. It reads no other kind's
  nodes and no view state.
- Without element primitives the plan canvas makes the same context calls as today, so
  `tests/performance/baseline-plan-draw.json` holds (the reference project has no roof and no
  stack).
- Lint limits: 40 lines for a function, 300 counted lines for a file, 3 parameters, no magic
  number outside tests, stories, and registries. New code goes into new small files.
  `core/export/svg/svg-plan-exporter.ts` has 272 counted lines, so it takes a few lines at most
  and gives back the ones it loses. `editor/plan/draw-plan.ts` and `editor/plan/plan-view.tsx`
  carry a recorded exception and take one line for each call.
- Commit order for `pnpm rgb:audit`: `test:`, then `feat:`, then `refactor:`. Files under a
  `testing/` or `fixtures/` folder, files named `*-test-support.ts`, `*-test-fixtures.ts`, or
  ending in `fixtures.ts`, `*.stories.tsx`, `tests/`, and `e2e/` count as test files and go in
  the `test:` or `test(e2e):` commit. A `refactor:` commit may touch a test file only when its
  diff follows a rename or a move. `docs:` commits are exempt.
- No stored field, kind id, or user-facing text names a product. US English. No em-dashes.
- The feature is free and needs no account (ADR-0230).

## Decisions this plan makes

Each is a choice the spec leaves open. ADR-0261 records the ones that set a contract between
`core/` and the outputs.

- **The layer and ink lists are walkable arrays.** `PLAN_LAYERS` is
  `['belowWalls', 'atWalls', 'aboveWalls', 'annotation']` and `PLAN_INKS` is
  `['outline', 'cutFill', 'hiddenLine', 'lightHiddenLine']`, both `as const`, and the types come from them. Reason:
  the spec asks for "a short ordered list in core", and a test can walk a list to prove that
  every output has a color for every ink. The names are camel case so that the porch plan's
  `surfaceFill` joins them without a rename.
- **`planPrimitives` is a required field of `ElementKind`.** Reason: spec section 5.4 lists it
  without the "optional" mark, and the spec's first risk warns against a descriptor where
  everything is optional. A kind with nothing to draw returns an empty list. To avoid stub
  commits, cycles 2 and 3 write the two functions first and cycle 4 adds the field with both
  kinds wired in the same commit.
- **Each kind's function sits in its own file beside the kind**
  (`core/scene/chimney-plan-primitives.ts`, `core/scene/roof-plan-primitives.ts`), with one line
  in the kind file. Reason: the lanes of slices 6 and 9 add fields to the same kind files, and
  the element plan asks for this shape.
- **The context is `PlanContext { floorId }` and nothing else.** Reason: the spec says the
  function "receives the floor being drawn". A later field (the floor below, a scale) is
  additive.
- **The return type is `readonly PlanPrimitive[]`.** A function that returns a plain array fits
  it, so the porch plan's `porchPlanPrimitives` needs no change.
- **One function collects, and it asks the nodes of every floor.**
  `elementPlanPrimitives(graph, kinds, context)` in `core/scene/` takes the whole graph, not a
  floor-scoped one, and each kind decides which floors it answers for. Reason: spec section 5.5
  says a roof over the floor below gives its lines to the floor above. A collector that saw only
  the nodes of the floor being drawn could never do that. Each result names its node
  (`PlacedPlanPrimitive { nodeId, primitive }`), so the SVG keeps `data-node-id` and slice 6
  can find what to emphasize.
- **The collector does not sort.** It returns registry order, then node order, then the kind's
  own order. A drawer asks for one layer at a time with `planPrimitivesInLayer`. Reason: the
  hand-written passes sit between the layers, so a drawer never draws the whole list in one go.
- **The chimney is one polygon at the walls** with the cut fill and an outline stroke, on the
  floor of its node only. There is one node for each floor crossed (ADR-0254), so each floor
  gets its own. It carries no tint from its finish: a primitive carries no color, and the
  finish comes with #1272 and #690.
- **The roof answers on its host floor only, with one two-point polyline for each roof line.**
  The footprint lines (eave, rake, abutment) take the hidden-line ink and `dash: 'hidden'`. The
  creases (ridge, hip, valley) take the light hidden-line ink and `dash: 'hidden'`. All are in
  the layer above the walls. Reason: section 10 of the roof spec says the creases are "drawn
  dashed and lighter", and the owner ruled on 2026-12-12 that this holds; section 9.2 of the
  element spec is corrected to match, with ADR-0261 as the record. One polyline for each line
  keeps the order of `node.lines` and starts the dash pattern again at every corner.
- **"Lighter" is a color, so the creases get an ink of their own.** The eave and the creases sit
  in the same layer, so they draw at the same weight, and only the color can set the creases
  apart. `lightHiddenLine` is that ink. Each output draws it the way it draws `hiddenLine`
  (the same dash, the weight of the layer), in a lighter color that the output picks: the canvas
  reads a new `PlanPalette` field, `lightLine`, and the SVG export a gray from its palette. The
  primitive still carries no color.
- **Line weight follows the layer, not the ink.** On the canvas: below the walls draws at the
  fixture weight, at the walls at the cut weight, above the walls and annotation at the
  annotation weight (`PLAN_INK_WIDTH` of ADR-0159). In the SVG, in millimeters: 12, 20, 8, 8.
  The 20 is today's chimney outline. Reason: a primitive has no width field, and the cut plane
  is what drafting draws heaviest.
- **The hidden dash is a constant of each output.** Canvas: 6 pixels on, 4 off, set with
  `setLineDash` and reset to `[]` after the stroke. SVG: `stroke-dasharray="150 100"` in
  millimeters, the same 3 to 2 ratio.
- **The canvas ink table maps an ink to a field of `PlanPalette`.** `outline` and `hiddenLine`
  read `wall`, `cutFill` reads `poche`, and `lightHiddenLine` reads `lightLine`. `lightLine` is
  a new field, resolved from a new token, `--color-canvas-light-line`, in each of the four theme
  blocks (the light and the dark block of `tokens.css` and of `tokens-arris.css`). Reason: both
  themes already tune `wall` and `poche`, the dash and the weight tell a hidden line from an
  outline, and a lighter line has to be tuned for each canvas background. A new ink then costs
  one palette field, one token in each theme, and one table line.
- **The SVG export gets a palette file.** `core/export/svg/svg-plan-palette.ts` holds the wall
  ink, the room fill (moved from the exporter), the cut fill (today's chimney fill, `#d9cdb4`),
  the light line (`#888888`, a gray lighter than the wall ink on white), the ink table, the layer widths, and the dash. Reason: the porch plan adds an ink to "the SVG
  writer's palette" and stops for a ruling if there is none.
- **Core's `PlanInk` and the editor's `PlanInkRole` keep their names.** The first is a color
  purpose and the second a weight role. The new editor file is named for primitives
  (`plan-primitive-inks.ts`) and maps a layer to a role, so the two meet in one table.
- **Where each layer goes in the canvas drawing** (`drawPlan`, lines 198 to 237 of
  `editor/plan/draw-plan.ts`): below the walls after `drawRooms` and before `drawStairs`; at
  the walls after `drawWallFaces` and before `drawOpenings`; above the walls right after
  `drawFurnitureLayer`; annotation right after `drawDimensions`. Reason: the roof spec puts the
  deck fill after the room fills and the roof lines above furniture and below dimensions, and
  the SVG export already draws the stack between the walls and the openings.
- **The SVG groups are named by layer:** `data-layer="elements-below-walls"`,
  `"elements-at-walls"`, `"elements-above-walls"`, and `"elements-annotation"`. An empty layer
  writes no group. The group `data-layer="chimneys"` goes away. Each shape keeps `data-node-id`.
  Reason: the writer does not know the kind.
- **The exporter collects once for each floor it draws** (`options.floorIds`, or every floor)
  from the whole graph, and frames what it draws: `planContentBounds` takes the drawn
  primitives' points in place of its chimney case, so the eaves lie inside the picture.
- **The SVG exporter takes the registry in its constructor,** with `BUILTIN_ELEMENT_KINDS` as
  the default. Reason: its three callers in `app/use-export-actions.ts` and the preview build it
  with no argument, and a test can then pass a registry with a test kind.
- **The export has one new option, `roofLines`** (default true), which leaves out the layer
  above the walls. The project card preview passes `false`: a thumbnail of one floor with no
  text gains nothing from dashed lines that also widen its frame. The app's export commands
  always include the lines, because exports do not read view state today.
- **"Roof lines" is session view state, on by default,** next to the grid and dimension flags
  in `ViewOverlayValue`. It is not stored and has no keyboard shortcut. It filters the layer
  above the walls in `buildDrawOptions`, so the porch eave hides with it and the deck stays.
- **The slice has 17 cycles, not the "about 6" of the outline.** The outline counted features.
  This plan gives one behavior to each cycle and each output its own lane. Owner ruling of
  2026-12-12: accepted.
- **The fence grows by six places the outline did not name:**
  `editor/viewport/view-overlay-context.ts` (the flag), `editor/design-system/` (the light line
  token), `tests/performance/` (two fixtures that must follow a type), `tests/cross-layer/` and
  `tests/architecture/` (the pins), and `e2e/` (two specs, the baselines). Owner ruling of
  2026-12-12: accepted.
- **"Roof lines" hides the whole layer above the walls** (owner ruling of 2026-12-12). The roof
  spec describes a toggle for roof lines, and the element spec says it "filters that layer". The
  control removes every primitive above the walls, a porch eave included, and whatever a later
  kind draws there (a beam, a soffit). If such a kind should stay visible, the control needs a
  second layer or a tag, which is a decision for #690.
- **A chimney stack draws after the walls and before the openings in both outputs** (owner
  ruling of 2026-12-12). Cycle 9 of the chimney plan drew the stack after the openings on the
  canvas, and the SVG export draws it before them. This ruling supersedes the order of that
  cycle, so the two outputs agree.
- **The roof answers for its host floor only for now** (deferred to #1034). Element spec section
  5.5 says a roof over the floor below gives its lines to the floor above. The roof spec defers
  that drawing to a later slice, and `sceneGraphForFloor` and `narrowGraph` drop the nodes of
  other floors before any drawer runs. The collector takes the whole graph and asks every node,
  so the later slice needs no new plumbing.
- **No tint from a finish** (owner ruling of 2026-12-12: accepted). The roof spec and cycle 9 of
  the chimney plan give the stack and the roof above a tint from their finish, but element spec
  section 5.5 says a primitive carries no color. The plan draws with inks only. The finish
  reaches the plan with #1272 and #690, as an ink that an output resolves against the finish,
  not as a color on the primitive.
- **The SVG exporter is a third entry point that may default to the built-in registry** (owner
  ruling of 2026-12-12: accepted). The element plan's global constraints allow the default on
  two entry points only. The exporter is built with no argument in four places and must know
  the kinds. ADR-0261 records the exception. The alternative, a registry argument at each call
  site in `app/` and `session/`, spreads the built-in name further.
- **An export of every floor at once overlays every floor's roof lines** (owner ruling of
  2026-12-12: accepted). The app's export commands pass no `floorIds`, so the export overlays
  all floors, as it does today for walls and stacks. An export of the active floor, or of one
  sheet for each floor, is an issue under #690.

## What the porch plan gets from this plan

The porch plan (`docs/plans/2026-12-11-porch-views.md`, cycles 28, 15, 16, and its pins) was
written against the outline. Its contract check can use this table.

| The porch plan expects                                   | This plan gives                                                                                                                                            |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PlanPrimitive`, `PlanLayer`, `PlanInk`                  | the same names, in `core/elements/plan-primitive.ts`, exported from `core/index.ts`                                                                        |
| `PlanContext`                                            | the same name; it holds `floorId` only                                                                                                                     |
| `planPrimitives(node, context)` returning an array       | the same; the field's type is `readonly PlanPrimitive[]`, which a plain array satisfies                                                                    |
| "the `PlanInk` list in `core/`"                          | `PLAN_INKS` in `core/elements/plan-primitive.ts`, tested in `core/elements/plan-primitive.test.ts`                                                         |
| "the canvas drawer's ink table"                          | `PLAN_INK_PALETTE_FIELD` in `editor/plan/plan-primitive-inks.ts`: an ink maps to a field of `PlanPalette`, so `surfaceFill` is one field and one line      |
| "the SVG writer's palette in `core/export/svg/`"         | `SVG_PLAN_PALETTE` and `SVG_PLAN_INK_COLOR` in `core/export/svg/svg-plan-palette.ts`; the room fill and the cut fill are there to compare against          |
| a test that walks the ink list for each output           | cycles 5 and 10 write those tests; the new ink fails them until both tables have it                                                                        |
| the layers below, at, and above the walls                | `'belowWalls'`, `'atWalls'`, `'aboveWalls'`                                                                                                                |
| an outline stroke on the deck, the columns, the treads   | drawn; the weight comes from the layer, so the deck and the railing draw at the fixture weight and the columns at the cut weight. The porch plan sets none |
| a polygon with a stroke and no fill (the treads)         | drawn (cycles 6 and 11)                                                                                                                                    |
| a polyline of more than two points (the arrowhead)       | drawn (cycles 6 and 12)                                                                                                                                    |
| the eave: above the walls, hidden-line ink, `'hidden'`   | the same style the roof's eave takes here                                                                                                                  |
| "with 'Roof lines' off the eave is not drawn"            | the control removes the layer above the walls and nothing else (cycle 15)                                                                                  |
| "a story beside the plan drawer's stories"               | `editor/plan/draw-plan-primitives.stories.tsx`, in the light and the dark theme                                                                            |
| SVG output with the deck, the columns, and a dashed eave | the shapes sit in groups named by layer, not by kind; find them by `data-node-id`                                                                          |
| a third output, if this slice landed one                 | there is none; PNG and PDF are made from the SVG                                                                                                           |

Differences that the porch lane must act on: none in a type or a signature. Three points are
new to it: the weight comes from the layer; the SVG groups are named by layer; and
`core/scene/porch-kind.ts` needs a `planPrimitives` line as soon as the field is required (see
the gate below).

## Dependencies and gates outside this plan

| Gate                                                                              | State               | Affects                        |
| --------------------------------------------------------------------------------- | ------------------- | ------------------------------ |
| Element kinds, `SceneGraph.elements`, `nodesOf`, `scopeSceneGraph` (element plan) | on `main`           | everything                     |
| The roof node's `lines` and the chimney node's `corners`                          | on `main`           | cycles 2, 3                    |
| Roofs and chimneys in the 3D view (#1343), with `plantProjectWithRoofAndChimney`  | on `main`           | the end-to-end spec            |
| The porch kind lane, `feat/porch-kind-and-outline-functions`                      | in flight           | cycle 4; see below             |
| The porch plan's pull request 3 (`feat/porch-in-the-plan`)                        | waits for this plan | reads the table above          |
| Slices 6 and 9 of the element work                                                | no plan yet         | the kind files; `editor/plan/` |
| The plan drawing model (#690)                                                     | later               | moves the hand-written passes  |
| The roof of the floor below in the plan of the floor above (roof slices, #1034)   | later               | not here                       |
| Roof and chimney finishes (#1272)                                                 | later               | no tint here                   |
| Linux story baselines need a workflow run on GitHub, after hours                  | at pull request 3   | the baseline commits           |

**The porch kind and the required field.** Before cycle 4, run
`git ls-tree -r origin/main --name-only | grep 'core/scene/.*-kind\.ts$'`. For each kind file
other than the chimney's and the roof's (today there is none), cycle 4 adds
`planPrimitives: () => []` in its `feat:` commit, and the lane that owns the kind replaces it.
If the porch kind lands after cycle 4, the porch lane adds the same line when it rebases, and
its cycle 15 replaces it. Tell the porch lane when pull request 1 merges.

**Fake kinds in tests.** A required field breaks every test that builds an `ElementKind`. Before
the RED of cycle 4, list them with `grep -rln 'createNodeDeriver' --include='*.ts*' .` (leave
out `node_modules`). Today they are `core/elements/element-kind.test.ts`,
`core/scene/scene-graph-empty.test.ts`, `core/scene/nodes-of.test.ts`, and
`core/scene/chimney-kind.test.ts`. Each gets the field in the `test:` commit.

**Fake drawing contexts.** `setLineDash` on `PlanDrawingContext` breaks every hand-built
context. Before the RED of cycle 12, list them with
`grep -rln 'PlanDrawingContext' --include='*.ts*' .`. The recorder in
`editor/plan/draw-plan-test-fixtures.ts` and the context in
`tests/performance/timing/plan-redraw-timing.ts` are known. Each gets the member in the `test:`
commit.

**Pull request 3 merges after pull request 2.** The two lanes share no file and run side by
side. The pin of cycle 17 reads the SVG export, so the canvas lane rebases onto `main` after
pull request 2 merges and before that cycle.

## Baselines

| Baseline                                                               | Change          | Refreshed in    |
| ---------------------------------------------------------------------- | --------------- | --------------- |
| Every baseline                                                         | must not change | requests 1, 2   |
| `editor-viewtoggles--over-the-plan-linux.png`                          | changes         | pull request 3  |
| `editor-viewtoggles--inert-in-the-three-dimensional-view-linux.png`    | changes         | pull request 3  |
| `editor-planprimitives--on-the-host-floor-linux.png`                   | new             | pull request 3  |
| `editor-planprimitives--on-the-host-floor-in-the-dark-theme-linux.png` | new             | pull request 3  |
| `editor-planprimitives--with-roof-lines-off-linux.png`                 | new             | pull request 3  |
| Every other story baseline, and every scene and live view baseline     | must not change | pull request 3  |
| `tests/performance/baseline-plan-draw.json`                            | must not change | requests 1 to 3 |
| `home-*.png` of `e2e/tests/visual-regression.spec.ts`                  | must not change | requests 1 to 3 |

The story baselines are Linux only and live under `e2e/stories/__screenshots__/`. Take them
from the `story-baselines` artifact of the `refresh-story-baselines.yml` workflow. Baseline
commits are `test(e2e):`. Read each diff before committing it: the two toggle stories gain one
button and change nowhere else.

The SVG text of an export changes in pull request 2, and no image baseline holds it. For a
project with a stack, the group name changes and nothing else. For a project with a roof, the
drawing gains the group above the walls and its frame grows to the eaves. The existing tests in
`core/export/svg/` that pin the old group name are rewritten in the `test:` commit of cycle 7.

## Order

| Pull request | Branch                                      | Cycles                         | Starts          |
| ------------ | ------------------------------------------- | ------------------------------ | --------------- |
| 1            | `feat/plan-primitives-in-core`              | 1 to 4                         | now             |
| 2            | `feat/element-primitives-in-the-svg-export` | 5 to 9, one end-to-end pin     | after request 1 |
| 3            | `feat/roofs-and-chimneys-in-the-plan`       | 10 to 17, the story, baselines | after request 1 |

Pull requests 2 and 3 share no file and run as two parallel lanes. Their fences:

| Lane               | May edit                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1, the core lane   | `core/elements/plan-primitive*` (new), `core/elements/element-kind.ts`, `core/scene/*-plan-primitives*` (new), `core/scene/element-plan-primitives*` (new), `core/scene/chimney-kind.ts` and `core/scene/roof-kind.ts` (one line each), the tests with a fake kind, `core/index.ts` (appends)                                                                                                                                                                                                                                                                                                                                               |
| 2, the SVG lane    | `core/export/svg/`, `e2e/tests/export-plan-svg.spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 3, the canvas lane | `editor/plan/` (new files; `draw-plan.ts`, `draw-plan-test-fixtures.ts`, `plan-scene.ts`, `plan-view.tsx`, `plan-palette.ts` and their tests), `editor/design-system/tokens.css`, `editor/design-system/tokens-arris.css`, `editor/design-system/light-line-tokens.test.ts` (new), `editor/viewport/view-overlay-context.ts`, `editor/shell/view-toggles*`, `tests/performance/reference-plan-scene.ts`, `tests/performance/timing/plan-redraw-timing.ts`, `tests/cross-layer/` (new files), `tests/architecture/plan-drawers-know-no-kind.test.ts` (new), `e2e/tests/roof-lines-in-the-plan.spec.ts` (new), `e2e/stories/__screenshots__/` |

A lane that needs a file outside its fence, or a shared config file (`eslint.config.js`,
`package.json`, a workflow), stops and tells the orchestrating session. No lane uses `git stash`.
Name each worktree without the text `scene-` (the Playwright project pattern matches it), for
example `vernacular.wt/plan-primitives-canvas`.

Local gate for every pull request: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`,
`pnpm build`, `pnpm schema:check`, and `pnpm rgb:audit --range origin/main..HEAD`. Pull requests 2
and 3 add `pnpm build` followed by `pnpm exec playwright test --project=chromium`.

---

## Pull request 1: plan primitives in core

Nothing draws yet. No baseline and no export changes.

### Cycle 1: the plan primitive vocabulary

**Files:** test `core/elements/plan-primitive.test.ts` (new); source
`core/elements/plan-primitive.ts` (new), `core/index.ts` (appends).

**Interfaces produced:**

```ts
// core/elements/plan-primitive.ts
export const PLAN_LAYERS = ['belowWalls', 'atWalls', 'aboveWalls', 'annotation'] as const
export type PlanLayer = (typeof PLAN_LAYERS)[number]

export const PLAN_INKS = ['outline', 'cutFill', 'hiddenLine', 'lightHiddenLine'] as const
export type PlanInk = (typeof PLAN_INKS)[number]

export interface PlanStyle {
  fill?: PlanInk
  stroke?: PlanInk
  dash?: 'hidden'
}

export type PlanPrimitive =
  | { shape: 'polygon'; points: readonly Point[]; layer: PlanLayer; style: PlanStyle }
  | { shape: 'polyline'; points: readonly Point[]; layer: PlanLayer; style: PlanStyle }

/** What a kind is told about the drawing it contributes to. */
export interface PlanContext {
  readonly floorId: string
}

/** A primitive together with the scene node that gave it. */
export interface PlacedPlanPrimitive {
  readonly nodeId: string
  readonly primitive: PlanPrimitive
}

export function planPrimitivesInLayer(
  placed: readonly PlacedPlanPrimitive[],
  layer: PlanLayer,
): readonly PlacedPlanPrimitive[]
```

**RED:**

- `PLAN_LAYERS` is exactly the four names above, in that order (the drawing order, lowest
  first).
- `PLAN_INKS` is exactly the four names above.
- No member of either list is the id of a kind in `BUILTIN_ELEMENT_KINDS`.
- `planPrimitivesInLayer` keeps the primitives of the layer in their given order and returns an
  empty list for a layer with none.
- A polygon and a polyline, each with a layer and a style, satisfy `PlanPrimitive` (the test
  builds one of each with `satisfies`).

**GREEN:** the file imports `Point` and nothing from `core/scene/`.

**Commits:** `test: specify the plan primitive vocabulary`, `feat: add plan primitives, layers, and inks to core`, `refactor: ...`.

### Cycle 2: the chimney's plan primitives

**Files:** test `core/scene/chimney-plan-primitives.test.ts` (new); source
`core/scene/chimney-plan-primitives.ts` (new).

**Interfaces produced:**

```ts
export function chimneyPlanPrimitives(
  node: ChimneySceneNode,
  context: PlanContext,
): readonly PlanPrimitive[]
```

**RED**, with the nodes of a stack that crosses two floors:

- For the floor of the node, the result is one polygon whose points are `node.corners` in their
  order, in the layer `'atWalls'`, with the style `{ fill: 'cutFill', stroke: 'outline' }`.
- The style has no `dash`.
- For any other floor id the result is an empty list. Each of the two nodes answers for its own
  floor only.
- A stack turned by its rotation gives the turned corners (the points equal `node.corners`, not
  an axis-aligned box).

**Commits:** `test: specify the plan primitives of a chimney stack`, `feat: describe a chimney stack for the plan`, `refactor: ...`.

### Cycle 3: the roof's plan primitives

**Files:** test `core/scene/roof-plan-primitives.test.ts` (new); source
`core/scene/roof-plan-primitives.ts` (new).

**Interfaces produced:**

```ts
export function roofPlanPrimitives(
  node: RoofSceneNode,
  context: PlanContext,
): readonly PlanPrimitive[]
```

**RED**, with the node of a hip roof, the node of a gable roof, and one hand-built node:

- On the host floor (`node.floorId`) the result has one polyline for each entry of
  `node.lines`, in the same order. Each has two points: the plan `x` and `y` of the line's
  `from` and `to`, with no height.
- Every primitive is in the layer `'aboveWalls'` and has no fill.
- A line of kind `eave`, `rake`, or `abutment` has the style
  `{ stroke: 'hiddenLine', dash: 'hidden' }`.
- A line of kind `ridge` or `hip` has the style `{ stroke: 'lightHiddenLine', dash: 'hidden' }`.
- A hand-built node with a `valley` line gives it the style of a ridge (the derivation makes no
  valley today).
- No roof line takes the `outline` ink.
- For any other floor id the result is an empty list.
- A node with no lines gives an empty list.

**GREEN:** a table from `RoofLineKind` to a style, so a new line kind fails the type check until
it has a style.

**Commits:** `test: specify the plan primitives of a roof`, `feat: describe a roof for the plan`, `refactor: ...`.

### Cycle 4: a kind carries its plan primitives, and one function collects them

**Files:**

- Test: `core/scene/element-plan-primitives.test.ts` (new), `core/scene/chimney-kind.test.ts`,
  `core/scene/roof-kind.test.ts`, and every test that builds a fake kind (see "Fake kinds in
  tests"), each of which gains the field.
- Source: `core/elements/element-kind.ts` (line 18 on), `core/scene/element-plan-primitives.ts`
  (new), `core/scene/chimney-kind.ts` and `core/scene/roof-kind.ts` (one line each),
  `core/index.ts` (appends).

**Interfaces produced:**

```ts
// core/elements/element-kind.ts
export interface ElementKind<Node extends ElementSceneNode = ElementSceneNode> {
  readonly id: string
  createNodeDeriver(): NodeDeriver<Node>
  planPrimitives(node: Node, context: PlanContext): readonly PlanPrimitive[]
}

// core/scene/element-plan-primitives.ts
export function elementPlanPrimitives(
  graph: Pick<SceneGraph, 'elements'>,
  kinds: ElementKindRegistry,
  context: PlanContext,
): readonly PlacedPlanPrimitive[]
```

**RED:**

- With a registry of two test kinds and a hand-built graph, the result holds each kind's
  primitives in registry order, then node order, then the order the kind returned them, each
  with the `id` of its node.
- Each kind's `planPrimitives` is called once for every one of its nodes, on every floor, with
  the given context. A test kind that answers for a floor other than its node's floor has its
  primitives in the result.
- A kind in `graph.elements` that is not in the registry gives nothing, and a kind in the
  registry with no nodes gives nothing. Neither throws.
- A graph with no element nodes gives an empty list.
- `chimneyKind.planPrimitives` and `roofKind.planPrimitives` give what `chimneyPlanPrimitives`
  and `roofPlanPrimitives` give for the same node and context.
- With `BUILTIN_ELEMENT_KINDS` and the derived graph of a house with two floors, a hip roof on
  the upper floor, and a stack through both: the upper floor gets one stack polygon and the
  roof's polylines; the ground floor gets one stack polygon and no polyline.

**GREEN:** declare `planPrimitives` with method syntax, as `createNodeDeriver` is, so a kind of
one node type still fits `ElementKind` in the registry. The collector reads its nodes with
`nodesOf`. If a kind file other than the two exists on `main`, give it `planPrimitives: () => []`
(see the gate).

**Commits:** `test: specify the plan primitives of every element kind on a floor`, `feat: collect the plan primitives of every element kind`, `refactor: ...`.

---

## Pull request 2: element primitives in the SVG export

The stack keeps its look. A roof appears. The file `core/export/svg/svg-chimneys.ts` goes away.

### Cycle 5: the palette, the ink colors, and the layer weights of the SVG export

**Files:** test `core/export/svg/svg-plan-palette.test.ts` (new); source
`core/export/svg/svg-plan-palette.ts` (new), `core/export/svg/svg-plan-exporter.ts` (the
`ROOM_FILL` constant moves out).

**Interfaces produced:**

```ts
// core/export/svg/svg-plan-palette.ts
export const SVG_PLAN_PALETTE: {
  readonly wall: string
  readonly roomFill: string
  readonly cutFill: string
  readonly lightLine: string
}
export const SVG_PLAN_INK_COLOR: Readonly<Record<PlanInk, string>>
export const SVG_PLAN_LAYER_STROKE_WIDTH_MM: Readonly<Record<PlanLayer, number>>
export const SVG_HIDDEN_LINE_DASH_MM: readonly [number, number]
```

**RED:**

- Every member of `PLAN_INKS` has a color in `SVG_PLAN_INK_COLOR`, written as a six-digit hex
  color. The test walks the list.
- `outline` and `hiddenLine` are the wall ink, `#222222`. `cutFill` is `#d9cdb4`, and it
  differs from the room fill. `lightHiddenLine` is `SVG_PLAN_PALETTE.lightLine`, `#888888`: it
  differs from the wall ink and has a lower contrast with white than the wall ink has.
- Every member of `PLAN_LAYERS` has a positive width. `atWalls` is 20, `aboveWalls` is narrower
  than `atWalls`, and `belowWalls` lies between the two.
- The dash is `[150, 100]`.
- The room fill of an exported room is `SVG_PLAN_PALETTE.roomFill`, and the existing tests that
  expect `#eef2f6` still pass.

**GREEN:** `SVG_PLAN_PALETTE.wall` reads `WALL_INK` of `svg-document.ts`. No other file changes
its colors.

**Commits:** `test: specify the palette of the plan SVG export`, `feat: give the plan SVG export a palette and an ink table`, `refactor: ...`.

### Cycle 6: the SVG writer draws one layer of primitives

**Files:** test `core/export/svg/svg-plan-primitives.test.ts` (new); source
`core/export/svg/svg-plan-primitives.ts` (new).

**Interfaces produced:**

```ts
/** The group of one layer, or an empty list when the layer has no primitive. */
export function renderPlanPrimitiveLayer(
  placed: readonly PlacedPlanPrimitive[],
  layer: PlanLayer,
  view: SvgView,
): string[]
```

**RED**, with hand-built primitives and no kind:

- A polygon with a fill and a stroke is one `<polygon>` with its points mapped through the
  view, `fill` set to the color of its fill ink, `stroke` set to the color of its stroke ink,
  `stroke-width` set to the width of its layer, and `data-node-id` set to its node id.
- A polygon with a stroke and no fill has `fill="none"`. A polygon with a fill and no stroke
  has no stroke.
- A polyline is one `<polyline>` with `fill="none"`, its stroke color, and the width of its
  layer. A polyline of three points keeps all three.
- A primitive with `dash: 'hidden'` has `stroke-dasharray="150 100"`. One without has no such
  attribute.
- The shapes of a layer sit in one group whose `data-layer` is `elements-below-walls`,
  `elements-at-walls`, `elements-above-walls`, or `elements-annotation`, in the order given.
- Primitives of another layer are left out. A layer with none returns `[]`, with no empty
  group.
- For every member of `PLAN_INKS`, a primitive that strokes with it and one that fills with it
  carry `SVG_PLAN_INK_COLOR` of that ink. The test walks the list.

**GREEN:** use `svgPolygon`, `svgPolyline`, and `svgGroup` of `svg-document.ts`. The file
imports no kind and holds no color.

**Commits:** `test: specify the SVG writer for plan primitives`, `feat: write plan primitives to SVG by layer and ink`, `refactor: ...`.

### Cycle 7: the exporter draws every kind through the writer

**Files:**

- Test: `core/export/svg/svg-plan-exporter-elements.test.ts` (new),
  `core/export/svg/svg-plan-exporter-chimneys.test.ts` (rewritten: the group name, and its
  direct test of `renderChimneys` goes, because cycle 6 covers the writer).
- Source: `core/export/svg/svg-plan-exporter.ts` (lines 60 to 90), `core/export/svg/svg-chimneys.ts`
  (deleted).

**Interfaces produced:**

```ts
export class SvgPlanExporter implements Exporter<SvgPlanExportOptions> {
  constructor(kinds: ElementKindRegistry = BUILTIN_ELEMENT_KINDS)
}
```

**RED:**

- A project with a stack exports one `<polygon>` for each floor crossed, with the fill
  `#d9cdb4`, the stroke `#222222`, the stroke width 20, the node's corners, and the node's id,
  as today. It sits in the group `elements-at-walls`, after the group `walls` and before the
  group `openings`. No group `chimneys` exists.
- A project with a hip roof exports the group `elements-above-walls` after the group
  `openings` and before the room labels. Every roof line is dashed. The eave lines stroke with
  the wall ink, `#222222`, and the ridge and hips with the light line, `#888888`.
- A primitive below the walls sits after the group `rooms` and before the group `walls`. An
  annotation primitive sits after the group `dimensions` and is left out with
  `annotations: false`. Both use a test kind passed to the constructor.
- With `floorIds` naming the ground floor of a house whose roof is on the upper floor, the
  export has the stack and no roof line. With the upper floor, it has both.
- With no `floorIds`, each floor's primitives are drawn once (two stack polygons for a stack
  through two floors, and the roof's lines once).
- A test kind that answers for a floor other than its node's has its primitive in the export
  of that floor.
- A project with no element exports the same text as before, with no `elements-` group.
- `new SvgPlanExporter()` draws the built-in kinds, and a registry with only a test kind draws
  that kind and no stack.

**GREEN:** collect from the whole graph, before `narrowGraph`, once for each drawn floor id.
Keep the collection in `svg-plan-primitives.ts` (for example `collectDrawnPrimitives`), so the
exporter gains four `...renderPlanPrimitiveLayer(...)` lines and the constructor and loses the
chimney import. `deriveSceneGraph` takes the same registry.

**Commits:** `test: specify element primitives in the plan SVG export`, `feat: draw every element kind in the plan SVG through one writer`, `refactor: ...`.

### Cycle 8: the frame holds every drawn primitive

**Files:** test `core/export/svg/svg-view.test.ts`, `core/export/svg/svg-plan-exporter-elements.test.ts`;
source `core/export/svg/svg-view.ts` (line 70 and the chimney case above it),
`core/export/svg/svg-plan-exporter.ts` (the call).

**Interfaces produced:**

```ts
export function planContentBounds(
  graph: SceneGraph,
  drawn: readonly PlacedPlanPrimitive[],
): PlanBounds | null
```

**RED:**

- The bounds hold every point of every drawn primitive. A roof whose eaves lie outside the
  walls widens the bounds to the eaves on all four sides.
- A stack past every wall stays inside the drawing, and a floor with only a stack is framed by
  it (the two existing expectations, now through `drawn`).
- With an empty `drawn` list the bounds are what they are today for the same graph.
- An empty graph and an empty list give `null`.
- `svg-view.ts` no longer reads the chimney nodes: a hand-built graph with a chimney node and an
  empty `drawn` list is framed without it.

**Commits:** `test: specify that the plan SVG frames its element primitives`, `feat: frame the plan SVG around the element primitives it draws`, `refactor: ...`.

### Cycle 9: an export can leave out the roof lines

**Files:** test `core/export/svg/svg-plan-exporter-options.test.ts`,
`core/export/svg/plan-preview.test.ts`; source `core/export/svg/svg-plan-exporter.ts` (the
options at line 42), `core/export/svg/svg-plan-primitives.ts`, `core/export/svg/plan-preview.ts`.

**Interfaces produced:**

```ts
export interface SvgPlanExportOptions {
  // ...the existing options
  /** False leaves out the layer above the walls. Default true. */
  roofLines?: boolean
}
```

**RED:**

- With `roofLines: false`, the export of a house with a roof has no group
  `elements-above-walls`, keeps its stack, and has the frame of the same house with no roof.
- With `roofLines: true` or with no option, the export is that of cycle 7.
- `createPlanPreview` of a one-story house with a roof and a stack shows the stack and no roof
  line, and its `viewBox` is the one it has today.

**GREEN:** drop the primitives of the layer where they are collected, so the frame follows.

**Commits:** `test: specify the roof lines option of the plan SVG export`, `feat: let a plan export leave out the roof lines`, `refactor: ...`.

### The end-to-end pin of pull request 2 (a `test(e2e):` commit)

In `e2e/tests/export-plan-svg.spec.ts`, plant the project of
`plantProjectWithRoofAndChimney()`, export the plan as SVG the way the spec's other tests do,
and expect a group `elements-above-walls` with a dashed line and a group `elements-at-walls`
with one polygon. Commit: `test(e2e): pin the roof and the stack in the exported plan`.

---

## Pull request 3: roofs and chimneys in the plan canvas

### Cycle 10: the canvas ink table, the light line color, and the layer weights

**Files:**

- Test: `editor/plan/plan-primitive-inks.test.ts` (new), `editor/plan/plan-palette.test.ts`,
  `editor/design-system/light-line-tokens.test.ts` (new), and every hand-built `PlanPalette` in
  a test or a fixture (list them with `grep -rln 'PlanPalette' --include='*.ts*' .`), each of
  which gains the field.
- Source: `editor/plan/plan-primitive-inks.ts` (new), `editor/plan/plan-palette.ts` (the field,
  its fallback, its token), `editor/design-system/tokens.css` and
  `editor/design-system/tokens-arris.css` (one token in each theme block).

**Interfaces produced:**

```ts
export const PLAN_INK_PALETTE_FIELD: Readonly<Record<PlanInk, keyof PlanPalette>>
export const PLAN_LAYER_INK_ROLE: Readonly<Record<PlanLayer, PlanInkRole>>
export const HIDDEN_LINE_DASH_PX: readonly [number, number]

export function planInkColor(ink: PlanInk, palette: PlanPalette): string
```

**RED:**

- Every member of `PLAN_INKS` resolves, through `planInkColor`, to a color of the given
  palette. The test walks the list with a palette whose every field is a different marker
  string.
- `outline` and `hiddenLine` resolve to `palette.wall`, `cutFill` to `palette.poche`, and
  `lightHiddenLine` to `palette.lightLine`.
- `resolvePlanPalette` reads `lightLine` from `--color-canvas-light-line` and falls back to the
  light-theme value of `DEFAULT_PLAN_PALETTE` when the token reads empty.
- Each of the four theme blocks of `tokens.css` and `tokens-arris.css` sets the token. In each,
  the light line has a lower contrast with the canvas room fill than the wall has, and a
  contrast of at least 3 to 1 (read with `css-token-test-support`).
- Every member of `PLAN_LAYERS` has a role: `belowWalls` is `fixture`, `atWalls` is `cut`,
  `aboveWalls` and `annotation` are `annotation`.
- The dash is `[6, 4]`.

**Commits:** `test: specify the ink table of the plan canvas`, `feat: map plan inks and layers to the canvas palette and weights`, `refactor: ...`.

**Baselines:** the new token is read by no existing drawing, so no baseline changes here.

### Cycle 11: the canvas drawer draws a polygon

**Files:** test `editor/plan/draw-plan-primitives.test.ts` (new); source
`editor/plan/draw-plan-primitives.ts` (new).

**Interfaces produced:**

```ts
export interface PlanPrimitivesDrawing {
  primitives: readonly PlacedPlanPrimitive[]
  layer: PlanLayer
  viewport: Viewport
  palette: PlanPalette
}

export function drawPlanPrimitives(ctx: PlanDrawingContext, drawing: PlanPrimitivesDrawing): void
```

**RED**, with `recordingContext()` and hand-built primitives:

- A polygon with a fill and a stroke is one closed path through its points in screen
  coordinates, filled with the color of its fill ink and then stroked with the color of its
  stroke ink at `PLAN_INK_WIDTH` of its layer's role.
- A polygon with a stroke and no fill is not filled, and one with a fill and no stroke is not
  stroked.
- A polygon of sixteen points keeps all sixteen.
- Primitives of another layer are not drawn. With none in the layer, the context receives no
  call.
- The colors come from the palette given: a marker palette shows up in the recorded fills and
  strokes, and a second palette changes them.
- Two polygons draw in the order given.

**GREEN:** the drawer imports `core` types, the viewport transform, the palette, and
`plan-primitive-inks.ts`. It imports no kind and holds no color.

**Commits:** `test: specify the canvas drawing of a plan polygon`, `feat: draw plan polygons on the canvas by layer and ink`, `refactor: ...`.

### Cycle 12: the canvas drawer draws a polyline, dashed for a hidden line

**Files:**

- Test: `editor/plan/draw-plan-primitives.test.ts`, `editor/plan/draw-plan-test-fixtures.ts`
  (the recorder records `setLineDash`), `tests/performance/timing/plan-redraw-timing.ts`, and
  any other hand-built context (see "Fake drawing contexts").
- Source: `editor/plan/draw-plan.ts` (`PlanDrawingContext`, line 48 on),
  `editor/plan/draw-plan-primitives.ts`.

**Interfaces produced:**

```ts
export interface PlanDrawingContext {
  // ...the existing members
  setLineDash(segments: readonly number[]): void
}
```

**RED:**

- A polyline is one open path through its points, stroked with the color of its stroke ink at
  the weight of its layer, and never filled. A polyline of three points draws two joined
  segments.
- A polyline with `dash: 'hidden'` is stroked between a `setLineDash([6, 4])` call and a
  `setLineDash([])` call. The primitive drawn after it is solid.
- A polyline with no dash makes no `setLineDash` call.
- A polygon with `dash: 'hidden'` has its outline dashed the same way and its fill unchanged.
- The recorder lists each `setLineDash` argument in call order.

**GREEN:** the browser's 2D context already has `setLineDash`, so no adapter changes.

**Commits:** `test: specify the canvas drawing of a plan polyline and its dash`, `feat: draw plan polylines on the canvas, dashed when hidden`, `refactor: ...`.

### Cycle 13: `drawPlan` places each layer in the drawing

**Files:** test `editor/plan/draw-plan-element-primitives.test.ts` (new); source
`editor/plan/draw-plan.ts` (`DrawPlanOptions` at line 87 and `drawPlan` at line 198).

**Interfaces produced:**

```ts
export interface DrawPlanOptions {
  // ...the existing options
  /** The primitives of the element kinds on the floor being drawn. Default: none. */
  elementPrimitives?: readonly PlacedPlanPrimitive[]
}
```

**RED**, with a plan that has a room, a stair, walls, an opening, furniture, a dimension, and
one marked primitive in each layer:

- The primitive below the walls draws after the room fill and before the stair.
- The primitive at the walls draws after the wall faces and before the opening.
- The primitive above the walls draws after the furniture and before the room labels and the
  dimension.
- The annotation primitive draws after the dimension.
- With `elementPrimitives` absent or empty, the recorded calls equal those of the same plan
  today, call for call.

**GREEN:** four one-line calls in `drawPlan`. Nothing else in the file moves.

**Commits:** `test: specify where element primitives sit in the plan drawing`, `feat: draw element primitives between the passes of the plan`, `refactor: ...`.

### Cycle 14: the plan view collects the primitives of the active floor

**Files:**

- Test: `editor/plan/use-element-primitives.test.tsx` (new), `editor/plan/plan-scene.test.ts`,
  `editor/plan/plan-scene-wall-graph.test.ts`, `tests/performance/reference-plan-scene.ts` (the
  last three build a `PlanScene` and gain the leaf).
- Source: `editor/plan/use-element-primitives.ts` (new), `editor/plan/plan-scene.ts`
  (`PlanScene` at line 25, `buildDrawOptions` at line 107, the dependency list of
  `usePlanRedraw` at lines 157 to 179), `editor/plan/plan-view.tsx` (`buildPlanScene` at line
  129 and `usePlanLayers` at line 211).

**Interfaces produced:**

```ts
// editor/plan/use-element-primitives.ts
export function useElementPrimitives(kinds: ElementKindRegistry): readonly PlacedPlanPrimitive[]

// editor/plan/plan-scene.ts
export interface PlanScene {
  // ...the existing leaves
  /** What the element kinds draw on the active floor. */
  elementPrimitives: readonly PlacedPlanPrimitive[]
}
```

**RED:**

- Under the session and active floor providers, with a house that has a roof on the upper
  floor and a stack through both floors, the hook gives the stack polygon and the roof lines
  while the upper floor is active, and the stack polygon alone while the ground floor is
  active.
- The hook returns the same array while the graph and the active floor do not change, and an
  empty list while no floor is active.
- The hook reads the whole scene graph, not the graph of the active floor: a test kind that
  answers for a floor other than its node's has its primitive on that floor.
- `buildDrawOptions` passes `scene.elementPrimitives` to `elementPrimitives`.
- A change of `scene.elementPrimitives` alone redraws the canvas (a test beside the redraw
  tests that `plan-scene.test.ts` already has).

**GREEN:** `plan-view.tsx` calls `useElementPrimitives(BUILTIN_ELEMENT_KINDS)` and hands the
result to `buildPlanScene`. That is the one place in `editor/` that names the registry.

**Commits:** `test: specify the element primitives of the active floor in the plan view`, `feat: draw the element kinds of the active floor in the plan view`, `refactor: ...`.

### Cycle 15: "Roof lines" view state filters the layer above the walls

**Files:**

- Test: `editor/viewport/view-overlay-context.test.tsx` (new), `editor/plan/plan-scene.test.ts`,
  `tests/performance/reference-plan-scene.ts` (`ALL_OVERLAYS_SHOWN` gains `showRoofLines: true`;
  its type fails the check until it does).
- Source: `editor/viewport/view-overlay-context.ts` (lines 3 to 8 and the provider),
  `editor/plan/plan-scene.ts` (`OverlayVisibility`, `buildDrawOptions`, the dependency list).

**Interfaces produced:**

```ts
export interface ViewOverlayValue {
  showGrid: boolean
  showDimensions: boolean
  showRoofLines: boolean
  toggleGrid: () => void
  toggleDimensions: () => void
  toggleRoofLines: () => void
}

export type OverlayVisibility = Pick<
  ViewOverlayValue,
  'showGrid' | 'showDimensions' | 'showRoofLines'
>
```

**RED:**

- `showRoofLines` starts true, `toggleRoofLines` flips it, and it does not change the other two
  flags.
- With `showRoofLines` true, `buildDrawOptions` passes every element primitive.
- With it false, the options hold no primitive of the layer `'aboveWalls'` and every primitive
  of the other three layers, in their order.
- A flip of the flag alone redraws the canvas.
- The grid and dimension behavior of `buildDrawOptions` is unchanged.

**Commits:** `test: specify the roof lines view state of the plan`, `feat: hide the plan layer above the walls with the roof lines state`, `refactor: ...`.

### Cycle 16: the "Roof lines" button

**Files:** test `editor/shell/view-toggles.test.tsx` (new), `editor/shell/view-toggles.stories.tsx`
(no new story; the two stories gain the button); source `editor/shell/view-toggles.tsx`.

**RED:**

- The header shows a third labeled button, "Roof lines", after "Dimensions". It is pressed at
  the start (`aria-pressed="true"`).
- A click flips `aria-pressed` and the `showRoofLines` state, and leaves the other two buttons
  as they were.
- In the 3D-only view mode the button is disabled and its `title` is "Draws the roof lines
  over the plan. Switch to plan or split view to use it."
- In the other modes its `title` is "Roof lines", and it names no keyboard shortcut.

**GREEN:** one more `IconButton` with a house outline icon from the icon set already in use,
and one more entry in `PLAN_ONLY_TITLES`.

**Commits:** `test: specify the roof lines button of the header`, `feat: add a roof lines button to the view toggles`, `refactor: ...`.

### Cycle 17: a roof and a stack reach both outputs

This cycle pins a property that should already hold. Rebase onto `main` with pull request 2
first.

**Files:** test `tests/cross-layer/roof-and-chimney-in-the-plan.test.ts` (new), with the house
of `tests/cross-layer/roof-and-chimney-in-the-scene-test-support.ts`, and
`tests/architecture/plan-drawers-know-no-kind.test.ts` (new), with the import graph helpers of
that folder.

**RED** (expected to pass):

- On the upper floor, `drawPlan` with the collected primitives fills one closed path on the
  stack's corners with `palette.poche`, strokes it at the cut weight, and strokes every roof
  line at the annotation weight. Every roof line is dashed. Each eave segment strokes with
  `palette.wall` and each ridge and hip with `palette.lightLine`.
- On the ground floor it draws the stack and no roof line.
- With "Roof lines" off (`buildDrawOptions` with `showRoofLines: false`), no roof line is drawn
  and the stack is.
- The SVG export of the same house holds the same stack corners and the same line ends as the
  canvas drawing, every roof line is dashed in both, and in both the ridge and hips take the
  light line color.
- The architecture test: none of `editor/plan/draw-plan-primitives.ts`,
  `editor/plan/plan-primitive-inks.ts`, `core/export/svg/svg-plan-primitives.ts`, and
  `core/export/svg/svg-plan-palette.ts` imports a module whose name ends in `-kind` or a kind's
  plan primitive file, and no source file under `core/export/svg/` imports a `-kind` module.

**Commits:** `test: pin the roof and the chimney in the plan canvas and the SVG export`, a `fix:` only if a difference is found, `refactor: ...`.

### The story, the end-to-end spec, and the baselines of pull request 3

1. `editor/plan/draw-plan-primitives.stories.tsx` (title `Editor/PlanPrimitives`): a small
   canvas that calls `drawPlan` with the walls, the room, and the collected primitives of
   `buildChimneyRoofProject()` from `bridge/react/roof-harness-fixtures`, with the palette
   resolved from the canvas element as `plan-view.tsx` does. Three stories: `OnTheHostFloor`,
   `OnTheHostFloorInTheDarkTheme` (inside a wrapper with `data-theme="dark"`), and
   `WithRoofLinesOff`. Commit: `test: add a story of the element primitives in the plan`.
2. `e2e/tests/roof-lines-in-the-plan.spec.ts` (the `chromium` project): plant the project of
   `plantProjectWithRoofAndChimney()`, open it in the plan view, read the plan canvas pixels,
   click "Roof lines", and expect the pixels to differ and the button to read
   `aria-pressed="false"`; click again and expect the first pixels. It compares the canvas with
   itself and adds no image baseline. Commit: `test(e2e): pin the roof lines control in the plan view`.
3. The story baselines from `refresh-story-baselines.yml`: three new, two changed. Look at each
   new one: the stack reads as cut masonry, the eave is dashed and outside the walls, the ridge
   and hips are dashed and lighter than the eave, and the dark theme keeps all of them legible. Commit:
   `test(e2e): add the linux baselines for the element primitives in the plan`.

### Records for pull request 3 (the `docs:` commits)

- ADR-0257, the status paragraph: core has `planPrimitives`, and both outputs draw it.
- ADR-0261, the status paragraph: the three pull requests have landed.
- `docs/plans/2026-12-07-element-descriptors-and-scene-view.md`, the outline row of slice 5: a
  pointer to this plan.
- `docs/plans/2026-12-05-chimney-stacks-across-floors.md`, cycle 9: a note that this plan
  replaced it.
- The two ADRs are read by people, so their changed prose passes the humanizer.

---

## Review focus

Inputs the spec does not spell out, each with the cycle whose tests pin it:

1. A kind that answers for a floor other than its node's floor: its primitives are drawn on
   that floor in both outputs (cycles 4, 7, 14).
2. A kind in the graph with no registration, and a registered kind with no node: nothing drawn,
   nothing thrown (cycle 4).
3. A primitive with neither a fill nor a stroke, and a polygon with a stroke only: nothing, or
   an outline with no fill (cycles 6, 11).
4. A dashed stroke followed by a solid one: the dash is reset after every dashed stroke
   (cycle 12).
5. A layer with no primitive: no context call on the canvas and no group in the SVG (cycles 6,
   11, 13).
6. An export of every floor at once: each floor's primitives once, none twice (cycle 7).
7. A roof whose eaves lie outside every wall: inside the SVG frame, and outside the preview's
   concern (cycles 8, 9).
8. "Roof lines" off: only the layer above the walls goes; the stack and anything below or at
   the walls stay (cycles 15, 17).
9. No active floor: no primitive and no error (cycle 14).
10. A plan with no element: the same canvas calls and the same SVG text as before (cycles 7,
    13).

## Risks

- **The required field breaks a lane in flight.** Any kind file or fake kind written on another
  branch fails the type check after pull request 1. The gate above names the check; tell the
  porch lane and any slice 6 or 9 lane at the merge.
- **The exporter's size.** `svg-plan-exporter.ts` is 28 counted lines under the limit. Cycle 7
  must put the collection and the layer loop in `svg-plan-primitives.ts`. If the file still
  goes over, move `narrowGraph` to a file of its own in a `refactor:` commit before the cycle
  and report it.
- **The draw count gate.** `tests/performance/plan-draw-counts.test.ts` fails if a layer call
  in `drawPlan` makes a context call with no primitive. Cycle 13 pins this call for call.
- **The story canvas.** A canvas story draws in an effect, so its capture can run before the
  drawing. If the story baseline flakes, draw in a layout effect and report it; do not add a
  wait to the story runner.
- **The colors are first choices.** The eave's hidden line reads apart from a wall by its dash
  and its weight only. If the baseline review finds it too close to a wall line, a hidden-line
  field of its own on `PlanPalette` (with a token in each theme) is a follow-up of one cycle,
  the shape of `lightLine` in cycle 10. If the light line is too faint on either canvas, its
  four token values change and nothing else does.
- **A stack that overlaps an opening.** The stack draws before the openings in both outputs, so
  an opening's gap can paint over part of it. A stack that stands in an opening is not a
  sensible model, but nothing in this plan refuses it; if a review finds a case, file it
  against #690.
- **Dash length in the SVG.** It is in millimeters of the plan, so it does not follow the print
  scale. Sheets and scales belong to #690.

## Not in this plan

- The roof of the floor below in the plan of the floor above, solid and tinted. The roof spec
  gives it to a later roof slice (#1034). It needs an additive context field (the floor below)
  and the porch plan's surface fill ink.
- A tint from a finish on any plan fill (#1272, #690).
- Selection and hover emphasis, the hit test, the marquee, and bounds for zoom to fit (slice 6).
- The roof tool's solid lines and handles while editing (slice 9 and the roof tool plan).
- The surface fill ink and every porch primitive (the porch plan).
- Text, arcs, sheets, and moving the walls, rooms, openings, stairs, and furniture to
  primitives (#690).
- A "Roof lines" choice in the export dialog. The option exists on the exporter; no screen sets
  it.
- A stored preference for the control. It is session view state, like the grid.

## Open conflicts

None. The owner ruled on every conflict on 2026-12-12; the rulings are in "Decisions this plan
makes".
