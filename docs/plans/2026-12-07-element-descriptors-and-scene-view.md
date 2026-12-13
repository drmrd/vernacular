# Element kind descriptors and one scene view: implementation plan

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads
> implementation source and the implementer never reads test source. Every cycle ends with a
> `refactor:` commit, empty when the review finds nothing.

## Decisions the owner has made

The owner ruled on all seven decisions of spec section 15 on 2026-12-07 and took the first option
of each. The plan below is written for these rulings.

1. **What the first roof in 3D waits for.** One scene assembly first (slice 3), then the roof
   builder (slice 4). The roof builder is written once, against the code users see.
2. **The scene view in one stage or two.** Two stages. This plan builds stage one (scene content).
   Stage two (the renderer and the frame) is a later slice.
3. **The React binding for Three.js.** It is removed from the live view and the harness in stage
   two. Nothing in this plan adds a new use of it, and the scene still mounts as a `<primitive>`
   until stage two.
4. **Plan primitives.** They live in `core/` from slice 5 on.
5. **The tool entry.** A small tool entry in the editor registry, in slice 9.
6. **Order against the arc wall kernel work (#686).** This work goes first.
7. **Order of the slices.** The house first: slices 5 to 9, then the porch (slice 11), then the
   rest.

---

**Goal:** A roof and a chimney stack appear in the live 3D view and in the harness, built by one
scene assembly from one registration for each kind. Before that, the scene graph learns to carry
any element kind, every node names its element with one reference, and the live view and the
harness build their scene through one scene view object. Epics #688 and #689.

**Spec:** `docs/specs/2026-12-07-element-descriptors-and-scene-view.md`, sections 4 to 9 and 13
to 15. Decision records: ADR-0257 (element kinds and the element reference), ADR-0258 (the scene
view), ADR-0226 (release after the frame is drawn), ADR-0231 (root identity), ADR-0132 (edge
overlay), ADR-0245 and ADR-0254 (chimney stacks), ADR-0255 (roof geometry). The roof content
comes from `docs/specs/2026-12-04-roofs-and-porches.md`, sections 6.4, 6.6, 9, and 11.

**Architecture:** `core/elements/` holds the element reference, the kind descriptor, and the
registry of built-in kinds. `SceneGraph` gains `elements`, a map from kind id to nodes, and one
scoping function in `core/scene/` filters every kind by floor. `engine/scene-view/` holds the
scene view object, the builder contract, and the registry of built-in builders. The three bridge
files that assemble the live scene move there, and their per-kind code becomes registered
builders. The roof and the chimney are then two core kinds and two engine builders.

**Tech stack:** TypeScript, the scene derivation in `core/scene/`, the roof and chimney
derivations in `core/roof/` and `core/chimney/`, the scene builders in `engine/scene/`, the
material provider in `engine/materials/`, and the scene harness and its Playwright baselines.

Line numbers below are as of `main` at `51635f588`.

## What the user sees when this lands

| What changes on screen                                                                | Cycles         |
| ------------------------------------------------------------------------------------- | -------------- |
| Nothing, through pull requests 1 to 3: every scene, plan, and story baseline holds    | 1 to 20        |
| A roof shows in the live 3D view and in the harness, with planes, gable ends and trim | 8 to 10, 21-26 |
| A chimney stack shows in 3D on every floor it crosses                                 | 5, 6, 25, 26   |
| A stack ends its set height above the real roof and follows a pitch change            | 11             |
| The camera frames ridges and chimney tops                                             | 27             |
| "Show roof" in the 3D toolbar hides and shows the roofs                               | 28             |

## Global constraints

- Every change to the document goes through `dispatch(command)`. Slices 1 to 4 add no command, no
  stored field, and no schema revision. `pnpm schema:check` must report no change.
- `core/` imports nothing outside `core/`. `engine/` is the only importer of the 3D library.
  `core/elements/` never imports `core/scene/scene-graph.ts`, so
  `tests/architecture/import-cycles.test.ts` stays green. The layer table in `ARCHITECTURE.md`
  holds, and pull request 3 updates it.
- A registry is passed as a value. No module reads a registry from a global. Only the two entry
  points named in cycle 5 take the built-in registry as a default argument.
- A node deriver reads the project and the derivation context only, never another kind's nodes.
  It owns its memoization and returns the same array and the same node objects when its inputs
  did not change (spec section 5.2).
- Handlers reassign top-level slices whole (ADR-0005), so a memo keyed on object identity is
  safe for the values a handler did not touch.
- Lint limits: 40 lines for a function, 300 counted lines for a file, 3 parameters, no magic
  number outside tests, stories, and registries. New code goes into new small files.
  `bridge/react/scene-nav-toolbar.tsx` (327 lines) and `bridge/react/harness-fixtures.ts` (321
  lines) take one line each at most.
- Commit order for `pnpm rgb:audit`: `test:`, then `feat:`, then `refactor:`. Files under a
  `testing/` or `fixtures/` folder, files named `*-test-support.ts`, `*-test-fixtures.ts`, or
  ending in `fixtures.ts`, `*.stories.tsx`, `tests/`, and `e2e/` count as test files and go in
  the `test:` or `test(e2e):` commit. A `refactor:` commit may touch a test file only when its
  diff follows a rename or a move. `docs:` commits are exempt.
- Pull requests 1 to 3 change no baseline in either family (harness and live view). A baseline
  diff there is a defect, not a refresh.
- No stored field, kind id, or user-facing text names a product. US English. No em-dashes.
- The feature is free and needs no account (ADR-0230).

## Decisions this plan makes

- **One pull request for each slice.** Slices 1 to 4 are pull requests 1 to 4.
- **Where the node base type lives.** `ElementSceneNode` is declared in
  `core/elements/element-scene-node.ts` and re-exported by `core/scene/scene-graph.ts`.
- **Every existing node type gains `element` in slice 1.** It is a required field. The element id
  of a wall, opening, room, stair, dimension, underlay, or furniture node is its node id after
  the first colon, so `elementKey(node.element) === node.id`. A chimney segment names its stack:
  `{ kind: 'chimney', id: chimneyId }`, whose key is `chimneySelectionId(chimneyId)`. The floor
  node and the ground have no reference.
- **`elements` is required on `SceneGraph`, and one constructor builds every graph.**
  `sceneGraphOf(parts)` is the only production code that writes `elements`. It holds each
  non-empty named array under its kind id as the same array object
  (`elements.wall === graph.walls`), and each non-empty extra kind. A kind with no nodes has no
  entry.
- **Named arrays win.** `sceneGraphOf` ignores an entry of `parts.elements` under one of the
  seven named kind ids (`wall`, `room`, `underlay`, `opening`, `dimension`, `stair`,
  `furniture`) and rebuilds it from the named array, so
  `sceneGraphOf({ ...graph, dimensions: [] })` is the way to replace one array.
- **Test literals go through two helpers.** `sceneNode(fields)` and `sceneGraph(parts)` in
  `core/scene/scene-node-test-support.ts` fill `element` and `elements`, so the next required
  field costs one edit, not three hundred.
- **`SceneGraph.chimneys` goes away in cycle 5.** Chimney nodes live at `elements.chimney` and
  are read with `nodesOf(graph, chimneyKind)`.
- **The existing kinds get engine builders before core descriptors.** Wall, room, opening, and
  furniture are registered builders from slice 3. Their core descriptors arrive with the later
  slices. A declared list in the registration test names them until then (cycle 26).
- **The scene view wraps the moved reconciler.** `createSceneView` is the one public creator.
  `createFramedSceneReconciler` stays as an internal module of `engine/scene-view/` that takes
  the builder registry. An architecture test keeps every other file from reaching it.
- **`root` and `extent` are getters.** They return the scene of the last `update`. The rules for
  when a root is a new object stay as the reconciler has them today (ADR-0231).
- **`pick` takes no root.** `SceneView.pick(request: Omit<ScenePickAt, 'root'>)` picks in the
  view's own root. `ScenePick` keeps `entityId` until slice 6.
- **The four existing builders report a `top` of 0.** Their height still reaches the extent
  through `floorTopWorld`, so slice 3 moves no camera. Roofs and chimneys report real tops.
- **Roof planes are sheets drawn on both sides.** One piece for each face of the roof geometry.
  The pass that hides parts of overlapping bodies is not in core yet, so two bodies that overlap
  pass through each other and the depth test sorts them.
- **A gable-end wall is flush with the wall under it.** The node carries the wall thickness and
  the offset of the wall's center line from the roof edge. With no wall under the edge the wall
  is 114 mm thick (`DEFAULT_WALL_THICKNESS_MM`) and centered on the edge.
- **Which wall is under an edge.** A wall of the host floor that is parallel to the edge, whose
  center line is within half its thickness plus the length tolerance of the edge line, and that
  overlaps the edge along its length. The wall with the longest overlap wins.
- **Finish fallbacks are resolved at build time.** A node names its own surface and its fallback.
  `surfaceDrawnAs(paint, surface, fallback)` picks the reference whose paint entry is drawn. The
  mesh always carries its own surface for picking and painting.
- **A hidden roof is detached, not invisible.** With "Show roof" off the roof groups leave the
  floor groups, so they draw nothing, cast no shadow, and take no pick. They are not rebuilt
  when the toggle turns back on, and they still count toward the building top.
- **"Show roof" defaults to on and applies in the whole-building view.** In the one-floor view
  the roof is hidden and the toggle is unavailable. This follows the recommendation of the
  still-open question 3 of the roof spec (see "Dependencies and gates outside this plan").
- **Neutral colors of the new roles.** Roofing `0x5f5a55`, trim `0xece8df`, masonry `0x8f5a48`.

## Dependencies and gates outside this plan

| Gate                                                             | State                    | Affects                        |
| ---------------------------------------------------------------- | ------------------------ | ------------------------------ |
| ADR-0257, ADR-0258, and the spec                                 | accepted, on this branch | everything; lands first        |
| Roofs core: `deriveRoofGeometry`, `roofSurfaceHeightAt`          | on `main`                | cycles 8 to 11                 |
| Chimney model and derivation (chimney plan, pull request 1)      | on `main`                | cycles 5, 11, 25               |
| Porch core lane, `feat/porches-in-the-document`                  | in flight                | must not collide; see below    |
| Arc wall kernel work (#686)                                      | waits for this (ruling)  | the move in pull request 3     |
| Texture and finish lanes (plans dated 2026-12-05)                | check open branches      | the move in pull request 3     |
| Roof and chimney finishes (#1272)                                | later                    | paint entries for the new refs |
| The level cut (ADR-0222)                                         | not built                | scoping only, cycle 6          |
| Roof spec question 3 (the default of "Show roof")                | open                     | cycle 28                       |
| The several-bodies pass of the roof (roof spec section 6.2)      | not in core              | cycles 8, 23                   |
| Linux scene baselines need a workflow run on GitHub, after hours | at pull request 4        | the baseline commits           |

**The porch core lane must not collide.** `feat/porches-in-the-document` takes schema 18 revision
5 and owns `core/model/porch.ts` and `core/porch/`. Slices 1 to 4 make no schema revision and
touch nothing under `core/model/`, `core/format/`, `core/commands/`, or `core/porch/`. That lane
stops at derived geometry: it adds no field to `SceneGraph` or `SceneNodeDerivations` and no
scene node, because the porch reaches the scene as an element kind in slice 11. `core/index.ts`
is shared: both lanes only append export lines, and the later one rebases. The retrofit of
cycles 3 and 4 edits many test files; if the porch lane has edited one of them, the later lane
rebases and reruns the retrofit on its own new literals.

**Before the move in pull request 3**, list the open branches that touch
`bridge/react/floor-build.ts`, `bridge/react/framed-scene-reconciler.ts`, or
`bridge/react/framed-scene.ts` (`git branch -r --contains` is not enough; use
`git log origin/main..<branch> -- <paths>` for each open lane). Agree the order with each lane
before the move commit is made. The move goes first when a lane has not started those files.

## Baselines

| Baseline                                         | Change          | Refreshed in   |
| ------------------------------------------------ | --------------- | -------------- |
| Every scene, live view, plan, and story baseline | must not change | requests 1-3   |
| `scene-hip-roof-webgl.png` (macOS and Linux)     | new             | pull request 4 |
| `scene-gable-roof-webgl.png` (macOS and Linux)   | new             | pull request 4 |
| `scene-chimney-webgl.png` (macOS and Linux)      | new             | pull request 4 |
| `scene-chimney-roof-webgl.png` (macOS and Linux) | new             | pull request 4 |
| `live-view-roof-webgpu.png` (macOS only)         | new             | pull request 4 |
| 3D toolbar stories (the "Show roof" button)      | changes         | pull request 4 |
| Every other baseline in pull request 4           | must not change |                |
| `tests/performance/baseline-scene-rebuild.json`  | must not change | requests 1-4   |

Refresh the macOS scene baselines with
`pnpm exec playwright test --project=scene-webgl --update-snapshots=all` (sandbox off). Take the
Linux scene baselines from the `scene-baselines` artifact of the `refresh-scene-baselines.yml`
workflow and the story baselines from the `story-baselines` artifact of
`refresh-story-baselines.yml`. Baseline commits are `test(e2e):`. Read each diff before
committing it. A timing run of `tests/performance/timing/` before and after pull request 3 is
made only when the owner schedules it.

## Order

| Pull request | Branch                                 | Cycles                          | Starts              |
| ------------ | -------------------------------------- | ------------------------------- | ------------------- |
| 1            | `feat/element-reference-and-kinds`     | 1 to 6, the records             | now                 |
| 2            | `feat/roof-kind-in-the-scene-graph`    | 7 to 11                         | after request 1     |
| 3            | `feat/one-scene-view-for-the-3d-scene` | the move, 12 to 20, the records | after request 1     |
| 4            | `feat/roofs-and-chimneys-in-3d`        | 21 to 28, the baselines         | after requests 2, 3 |

Pull requests 2 and 3 share no file and run as two parallel lanes. Their fences:

| Lane                     | May edit                                                                                                                                                                                        |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2, the core lane         | `core/roof/`, `core/scene/roof-*`, `core/scene/surface-frame*`, `core/scene/chimney-*`, `core/chimney/`, `core/paint/` (new files), `core/elements/builtin-kinds.ts`, `core/index.ts` (appends) |
| 3, the engine and bridge | `engine/scene-view/`, `engine/scene/`, `engine/testing/`, `engine/index.ts`, `bridge/react/`, `tests/architecture/`, `tests/cross-layer/`, `tests/performance/`, `e2e/`, `ARCHITECTURE.md`      |

A lane that needs a file outside its fence, or a shared config file (`eslint.config.js`,
`package.json`, a workflow), stops and tells the orchestrating session. No lane uses `git stash`.
Name each worktree without the text `scene-` (the Playwright project pattern matches it), for
example `vernacular.wt/one-view-of-3d`.

Local gate for every pull request: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`,
`pnpm build`, `pnpm schema:check`, and `pnpm rgb:audit --range origin/main..HEAD`. Pull requests 3
and 4 add `pnpm build` followed by `pnpm exec playwright test --project=scene-webgl` and
`pnpm exec playwright test --project=chromium`.

---

## Pull request 1: the element reference, the kinds, and the scoped graph

### Cycle 1: the element reference

**Files:** test `core/elements/element-ref.test.ts` (new); source `core/elements/element-ref.ts`
(new), `core/index.ts`.

**Interfaces produced:**

```ts
export interface ElementRef {
  readonly kind: string
  readonly id: string
}
export function elementKey(ref: ElementRef): string // `${kind}:${id}`
export function parseElementKey(key: string): ElementRef | null // splits at the first colon
export function sameElement(a: ElementRef, b: ElementRef): boolean
```

**RED:**

- `elementKey({ kind: 'wall', id: 'w1' })` is `'wall:w1'`.
- `parseElementKey('room:floor-1:3')` is `{ kind: 'room', id: 'floor-1:3' }`: the id keeps its
  own colons.
- `parseElementKey(elementKey(ref))` equals `ref` for `{ kind: 'chimney', id: 'c1' }` and for
  `{ kind: 'furniture', id: 'a:b:c' }`.
- `parseElementKey` gives `null` for `'wall'` (no colon), `':w1'` (empty kind), `'wall:'` (empty
  id), and `''`.
- `sameElement` is true for two objects with equal kind and id, false when either differs.

**Commits:** `test: specify the element reference and its key`, `feat: add the element reference and its key`, `refactor: ...`.

### Cycle 2: the kind descriptor and its registry

**Files:** test `core/elements/element-kind.test.ts` (new); source
`core/elements/element-scene-node.ts`, `core/elements/element-kind.ts` (both new),
`core/index.ts`.

**Interfaces produced:**

```ts
// core/elements/element-scene-node.ts
export interface ElementSceneNode {
  id: string
  kind: string
  element: ElementRef
  floorId: string
}

// core/elements/element-kind.ts
export interface DerivationContext {
  readonly planGeometry: readonly FloorPlanGeometry[]
}
export type NodeDeriver<Node extends ElementSceneNode> = (
  project: Project,
  context: DerivationContext,
) => readonly Node[]
export interface ElementKind<Node extends ElementSceneNode = ElementSceneNode> {
  readonly id: string
  createNodeDeriver(): NodeDeriver<Node>
}
export interface ElementKindRegistry {
  readonly kinds: readonly ElementKind[]
  kind(id: string): ElementKind | undefined
}
export function createElementKindRegistry(kinds: readonly ElementKind[]): ElementKindRegistry
```

**RED:**

- `createElementKindRegistry([a, b]).kinds` is `[a, b]` in that order, and `kind('a')` is `a`.
- `kind('missing')` is `undefined`.
- Two kinds with the same id throw `Element kind "a" is registered twice`.
- A kind whose id holds a colon, or is empty, throws `Element kind id "a:b" is not valid`.
- An empty registry has no kinds and throws nothing.

**GREEN:** `FloorPlanGeometry` comes from `core/topology/floor-plan-geometry`. Neither new file
imports `core/scene/scene-graph.ts`.

**Commits:** `test: specify the element kind registry`, `feat: add the element kind descriptor and its registry`, `refactor: ...`.

### Cycle 3: every scene node names its element

**Before RED, the orchestrating session makes the worklist.** In a scratch edit, add
`element: ElementRef` as a required field to the eight node interfaces, run `pnpm typecheck`,
save the list of failing files to the session scratchpad, and revert the edit with
`git checkout -- core/scene`. The count at `51635f588` is about 303 node literals in about 140
test assets. Hand the list to the test author.

**Files:**

- Test: `core/scene/scene-node-element.test.ts` (new), `core/scene/scene-node-test-support.ts`
  (new), and every test asset on the worklist.
- Source: `core/scene/scene-graph.ts` (the seven node interfaces at lines 49 to 183 and the
  derivations that build them), `core/scene/chimney-scene-node.ts`.

**Interfaces produced:**

```ts
// core/scene/scene-node-test-support.ts, a test asset
export function sceneNode<Node extends { id: string }>(
  fields: Omit<Node, 'element'>,
  element?: ElementRef, // default: parseElementKey(fields.id)
): Node
```

Each of `WallSceneNode`, `RoomSceneNode`, `UnderlaySceneNode`, `OpeningSceneNode`,
`DimensionSceneNode`, `StairSceneNode`, `FurnitureSceneNode`, and `ChimneySceneNode` extends
`ElementSceneNode`.

**RED:**

- For a project with a wall, an opening, a room, a stair, a dimension, an underlay, and a
  furniture item, every node of `deriveSceneGraph(project)` in those seven arrays has
  `elementKey(node.element) === node.id` and `node.element.kind === node.kind`.
- For a stack that crosses two floors, both segments have `element` equal to
  `{ kind: 'chimney', id: chimneyId }`, and `elementKey(element)` equals
  `chimneySelectionId(chimneyId)`.
- The floor node has no `element` key.
- `sceneNode<WallSceneNode>({ id: 'wall:w1', ... })` has `element` `{ kind: 'wall', id: 'w1' }`,
  and the second argument replaces it.
- The retrofit, in the same `test:` commit: every node literal on the worklist is wrapped as
  `sceneNode<TheNodeType>({ ... })`. A chimney literal passes its stack reference as the second
  argument. No assertion changes. The helper compiles before and after the field exists, so the
  retrofitted tests stay green in this commit and only the new test fails.

**GREEN:** if a room node id does not begin with `room:`, stop and report; the key rule of the
spec depends on it.

**Commits:** `test: specify the element reference on every scene node`, `feat: name the element on every scene node`, `refactor: ...`.

### Cycle 4: the graph carries a map of kinds, and one constructor builds it

**Before RED**, the orchestrating session makes the worklist the same way with `elements` as a
required field of `SceneGraph`. The count at `51635f588` is 59 files with hand-built graphs.

**Files:**

- Test: `core/scene/scene-graph-of.test.ts`, `core/scene/nodes-of.test.ts` (both new),
  `core/scene/scene-node-test-support.ts`, a case in the existing test of
  `editor/plan/plan-scene.ts`, and every file on the worklist.
- Source: `core/scene/scene-graph-of.ts`, `core/scene/nodes-of.ts` (both new),
  `core/scene/scene-graph.ts` (the interface at lines 185 to 208),
  `core/scene/scene-graph-assembly.ts`, `core/scene/scene-graph-for-floor.ts` (its `emptyGraph`),
  `editor/plan/plan-scene.ts:73`, `core/index.ts`.

**Interfaces produced:**

```ts
// core/scene/scene-graph.ts
export interface SceneGraph {
  // the existing fields, then
  elements: Readonly<Record<string, readonly ElementSceneNode[]>>
}

// core/scene/scene-graph-of.ts
export type SceneGraphParts = Omit<SceneGraph, 'elements'> & {
  elements?: Readonly<Record<string, readonly ElementSceneNode[]>>
}
export function sceneGraphOf(parts: SceneGraphParts): SceneGraph

// core/scene/nodes-of.ts
export function nodesOf<Node extends ElementSceneNode>(
  graph: Pick<SceneGraph, 'elements'>,
  kind: ElementKind<Node>,
): readonly Node[]

// core/scene/scene-node-test-support.ts, a test asset
export function sceneGraph(parts?: Partial<SceneGraphParts>): SceneGraph
```

**RED:**

- `sceneGraphOf` with two walls and one room gives `elements.wall === graph.walls` and
  `elements.room === graph.rooms` (the same array objects), and no key for the five empty kinds.
- An extra kind passed as `elements: { marker: [node] }` is kept as the same array. An extra
  kind with an empty array has no key.
- `sceneGraphOf({ ...graph, dimensions: [] })` has no `dimension` key, and every other entry of
  `elements` is the same array object as in `graph`.
- `parts.chimneys`, while the field exists, is held at `elements.chimney` as the same array.
- `nodesOf(graph, kind)` gives the kind's array. For a kind with no entry it gives an empty
  array, and the same empty array object on every call.
- `deriveSceneGraph(project).elements` holds every non-empty named array as the same object.
- The plan scene's graph (the one `editor/plan/plan-scene.ts` makes with no dimensions) has no
  `dimension` key in `elements`.
- `sceneGraph()` is a graph with seven empty arrays and empty `elements`. `sceneGraph(parts)` and
  `sceneGraphOf` of the same full parts are deeply equal.
- The retrofit, in the same `test:` commit: every hand-built graph literal on the worklist goes
  through `sceneGraph({ ... })`.

**GREEN:** `assembleSceneGraph`, `emptyGraph`, and `plan-scene.ts` build their graph with
`sceneGraphOf`. `core/scene/wall-runs-test-fixtures.ts` already exports a test helper named
`nodesOf`; a test that imports both gives one an alias, and the new core function keeps the name.

**Commits:** `test: specify the map of element kinds on the scene graph`, `feat: carry every element kind on the scene graph`, `refactor: ...`.

### Cycle 5: the chimney is the first registered kind

**Files:**

- Test: `core/scene/chimney-kind.test.ts`, `core/elements/builtin-kinds.test.ts` (both new), the
  existing tests of `core/export/svg/svg-chimneys.ts` and `svg-view.ts` (their hand-built graphs
  place the nodes at `elements.chimney`), and the existing chimney scene tests that read
  `graph.chimneys`.
- Source: `core/scene/chimney-kind.ts`, `core/elements/builtin-kinds.ts` (both new),
  `core/scene/scene-graph.ts` (`chimneys?` at line 185 on and `chimneyNodes` in
  `PURE_NODE_DERIVATIONS` at line 379 are removed; `deriveSceneGraph` at line 393),
  `core/scene/scene-graph-assembly.ts`, `core/scene/scene-graph-deriver.ts`,
  `core/scene/scene-graph-of.ts`, `core/export/svg/svg-chimneys.ts`,
  `core/export/svg/svg-view.ts:58`, `session/editor-session/editor-session.ts:112`,
  `core/index.ts`.

**Interfaces produced:**

```ts
// core/scene/chimney-kind.ts
export const CHIMNEY_KIND_ID = 'chimney'
export const chimneyKind: ElementKind<ChimneySceneNode>

// core/elements/builtin-kinds.ts
export const BUILTIN_ELEMENT_KINDS: ElementKindRegistry

// core/scene/scene-graph.ts and core/scene/scene-graph-deriver.ts
export function deriveSceneGraph(
  project: Project,
  kinds: ElementKindRegistry = BUILTIN_ELEMENT_KINDS,
): SceneGraph
export function createSceneGraphDeriver(
  kinds: ElementKindRegistry = BUILTIN_ELEMENT_KINDS,
): (project: Project) => SceneGraph
```

**RED:**

- `BUILTIN_ELEMENT_KINDS.kinds.map((kind) => kind.id)` is `['chimney']`.
- For a project with a stack across two floors, `nodesOf(deriveSceneGraph(project), chimneyKind)`
  deeply equals `deriveChimneyNodes(project, NO_ROOF_OVER)`.
- A project with no stack gives a graph with no `chimney` key in `elements` and no `chimneys` key.
- `deriveSceneGraph(project, createElementKindRegistry([testKind]))` holds the test kind's nodes
  at `elements[testKind.id]` and no chimney nodes. The test kind's deriver receives the project
  and a context whose `planGeometry` is the graph's `planGeometry`.
- One deriver made by `createSceneGraphDeriver(registry)` calls `createNodeDeriver` once for each
  kind, not once for each project. After an edit that touches no stack, the chimney array of the
  next graph is the same array object.
- The SVG export of a project with a stack is byte-for-byte what it was (the existing
  expectations hold).

**GREEN:** the chimney deriver wraps `createChimneyNodeCache()` and still finds no roof. The
session passes `BUILTIN_ELEMENT_KINDS` explicitly. `sceneGraphHasGeometry` and the two SVG
readers use `nodesOf(graph, chimneyKind)`. If `import-cycles.test.ts` reports a cycle through
the default argument, move the two defaults into a new file
`core/scene/derive-with-builtin-kinds.ts` and report it.

**Commits:** `test: specify the chimney as a registered element kind`, `feat: derive chimney nodes through the kind registry`, `refactor: ...`.

### Cycle 6: one scoping function keeps every kind

**Files:**

- Test: `core/scene/scene-scope.test.ts` (new), cases in the existing tests of
  `bridge/react/view-scene-graph.ts` and `core/scene/scene-graph-for-floor.ts`.
- Source: `core/scene/scene-scope.ts` (new), `core/scene/scene-graph-for-floor.ts`,
  `bridge/react/view-scene-graph.ts` (`sceneGraphForBuilding` at line 47 and `ScopedSceneGraph`),
  `bridge/react/use-view-scene-graph.ts`, `bridge/react/framed-scene-reconciler.ts` (one import
  line), `core/export/svg/svg-plan-exporter.ts` (`narrowGraph` at line 94), `core/index.ts`.

**Interfaces produced:**

```ts
// core/scene/scene-scope.ts
export interface ScopedSceneGraph extends SceneGraph {
  framedFloorId?: string | null
}
export function scopeSceneGraph(
  graph: SceneGraph,
  keepsFloor: (floorId: string) => boolean,
): SceneGraph
```

**RED:**

- With floors `f1` and `f2`, `scopeSceneGraph(graph, (id) => id === 'f1')` keeps the floor node
  of `f1`, the nodes of every named array whose `floorId` is `f1`, the nodes of every `elements`
  entry whose `floorId` is `f1`, and the `planGeometry` entry of `f1`.
- The result keeps the invariant of cycle 4: `elements.wall === result.walls`.
- A kind left with no node has no key. A made-up kind `marker` with one node on each floor keeps
  the node of `f1`.
- A scope that keeps no floor gives a graph with no nodes and empty `elements`, and
  `gradeElevation` unchanged.
- A scope that keeps every floor gives arrays with the same node objects.
- `sceneGraphForFloor(graph, 'f1')` and `sceneGraphForBuilding(graph, options)` equal
  `scopeSceneGraph` with their floor rule. For a building with a stack, the building scope now
  keeps the chimney nodes and the `planGeometry` entries of the floors it shows, and drops those
  of a floor the underground toggle hides.
- The SVG export of the two-floor fixture, narrowed to one floor, is unchanged.

**GREEN:** `ScopedSceneGraph` moves to core and `bridge/react/view-scene-graph.ts` re-exports
nothing; its three users import the type from core. `narrowGraph` today leaves floor nodes,
underlays, stairs, and furniture unfiltered. If an existing export expectation changes when it
uses `scopeSceneGraph`, stop and report before changing the expectation.

**Commits:** `test: specify one floor scope for every element kind`, `feat: scope every element kind with one function`, `refactor: ...`.

### Records for pull request 1 (the `docs:` commits)

- `docs/specs/2026-11-14-architecture-refactor-round.md`, section 6: the registry work is now
  specified by the element descriptor spec and ADR-0257; point there.
- `docs/specs/2026-12-04-roofs-and-porches.md`, section 6.6: the roof, porch, and chimney nodes
  live at `SceneGraph.elements`, and no field is added to `SceneNodeDerivations`. ADR-0257 is
  the record for this change to the spec.
- `docs/plans/2026-12-05-chimney-stacks-across-floors.md`: a note at the head of its pull
  requests 2 to 5 that cycles 9 to 22 are planned again here and in the plans of slices 5 to 9.
- The two specs are read by people, so their changed prose passes the humanizer.

---

## Pull request 2: the roof kind in the scene graph

This is the core lane. It reads `core/roof/` and writes no engine or bridge file.

### Cycle 7: a surface frame and its texture coordinates

**Files:** test `core/scene/surface-frame.test.ts` (new); source `core/scene/surface-frame.ts`
(new), `core/scene/surface-uv.ts` (`tiledUv` at line 24 becomes an export), `core/index.ts`.

**Interfaces produced:**

```ts
/** A point in a floor's space: plan x and y in mm, and the height above the floor in mm. */
export interface SurfacePoint {
  x: number
  y: number
  height: number
}
/** `uAxis` and `vAxis` are unit vectors. */
export interface SurfaceFrame {
  origin: SurfacePoint
  uAxis: SurfacePoint
  vAxis: SurfacePoint
}
export function frameSurfaceUv(point: SurfacePoint, frame: SurfaceFrame, tiling: SurfaceTiling): Uv
```

**RED:** with the frame origin `(0, 0, 2700)`, `uAxis` `(1, 0, 0)`, and `vAxis`
`(0, 1, 0.5) / sqrt(1.25)`, which is `(0, 0.894427, 0.447214)`:

- The origin maps to `u = 0`, `v = 0`.
- The point `(5000, 3000, 4200)` lies 5000 mm along and 3354.10 mm up the slope. With a tile of
  1000 by 1000 mm and no rotation it maps to `u = 5`, `v = -3.3541` (up the surface is `-v`).
- With a tile of 500 by 2000 mm the same point maps to `u = 10`, `v = -1.67705`.
- With a rotation of 90 degrees and the 1000 mm tile it maps to `u = 3.3541`, `v = 5`.
- A point below the origin line, `(0, -400, 2500)`, has a positive `v` of `0.44721`.

**GREEN:** project the offset from the origin on each axis, then apply the rule of `tiledUv`.

**Commits:** `test: specify texture coordinates from a surface frame`, `feat: map a surface point to texture coordinates by its frame`, `refactor: ...`.

### Cycle 8: the roof node and its planes

**Files:** test `core/scene/roof-planes.test.ts`, `core/scene/roof-scene-node.test.ts`,
`core/paint/surface-drawn-as.test.ts` (all new); source `core/scene/roof-scene-node.ts`,
`core/scene/roof-planes.ts`, `core/paint/surface-drawn-as.ts` (all new), `core/index.ts`.

**Interfaces produced:**

```ts
// core/scene/roof-scene-node.ts
export const ROOF_NODE_PREFIX = 'roof:'
export interface RoofPlaneNode {
  edgeId: string
  surface: SurfaceRef // roof-plane with roofId and edgeId
  fallbackSurface: SurfaceRef // roof-plane with roofId only: the whole roof
  frame: SurfaceFrame
  pieces: readonly (readonly RoofPoint[])[] // convex, heights above the host floor
}
export interface RoofSceneNode extends ElementSceneNode {
  kind: 'roof'
  roofId: string
  plateHeight: number
  planes: readonly RoofPlaneNode[]
  gableWalls: readonly GableWallNode[] // cycle 9
  soffits: readonly RoofSoffit[] // cycle 9
  fascias: readonly RoofFascia[] // cycle 9
  trimSurface: SurfaceRef // cycle 9
  lines: readonly RoofLine[] // cycle 9
  top: number // highest point, mm above the host floor
}
export function roofSceneNode(roof: Roof, floor: Floor): RoofSceneNode

// core/scene/roof-planes.ts
export function roofPlanesOf(roof: Roof, geometry: RoofGeometry): RoofPlaneNode[]

// core/paint/surface-drawn-as.ts
export function surfaceDrawnAs(
  paint: Project['paint'],
  surface: SurfaceRef,
  fallback?: SurfaceRef,
): SurfaceRef
```

**RED**, with `sampleRoof(HIP_KINDS)` from `core/roof/roof-samples-test-support.ts` (10000 by 6000
mm, pitch 0.5) on a floor `f1` with elevation 0 and ceiling height 2700:

- The node has id `roof:roof-sample`, kind `roof`, element `{ kind: 'roof', id: 'roof-sample' }`,
  `floorId` `f1`, `roofId` `roof-sample`, and `plateHeight` 2700.
- It has four planes, in the order of the faces of `deriveRoofGeometry`, one for each of the
  edges `south`, `east`, `north`, and `west`.
- The south plane's `surface` is the `roof-plane` reference with the roof id and edge `south`,
  and its `fallbackSurface` is the `roof-plane` reference with the roof id and no edge.
- Frames. South: origin `(0, 0, 2700)`, `uAxis` `(1, 0, 0)`, `vAxis` `(0, 0.894427, 0.447214)`.
  East: origin `(10000, 0, 2700)`, `uAxis` `(0, 1, 0)`, `vAxis` `(-0.894427, 0, 0.447214)`.
  North: origin `(0, 6000, 2700)`, `uAxis` `(-1, 0, 0)`, `vAxis` `(0, -0.894427, 0.447214)`.
  The origin is the foot of the plan origin on the plate line of the edge, at plate height. The
  first axis runs along the edge in its stored direction. The second runs up the slope.
- The pieces of a plane are the corners of the faces of `deriveRoofGeometry` with that edge id,
  each coordinate snapped to `DERIVED_COORDINATE_GRID_MM`. The highest corner of the south plane
  is at 4200 (2700 plus 3000 times 0.5), and `top` is 4200.
- `roofPlanesOf` with a hand-built geometry that holds one sliver face (three corners within
  0.001 mm of one line) drops the sliver, and a plane left with no piece is dropped.
- A roof at pitch 0, when `acceptedRoof` accepts it, has planes at height 2700, `top` 2700, and
  frames whose `vAxis` has height 0. When the rules reject it, this case moves to cycle 10 as a
  roof with no node.
- `surfaceDrawnAs(paint, own, fallback)` is `own` when `paint` holds an entry under
  `surfaceKey(own)`, `fallback` when only the fallback has an entry, and `own` when neither has
  one, when `paint` is undefined, or when no fallback is given.

**GREEN:** `roofSceneNode` returns empty `gableWalls`, `soffits`, `fascias`, and `lines` and the
`roof-trim` reference until cycle 9.

**Commits:** `test: specify the roof scene node and its planes`, `feat: derive the planes of a roof scene node`, `refactor: ...`.

### Cycle 9: gable-end walls, soffits, fascias, and lines on the node

**Files:** test `core/scene/roof-gable-walls.test.ts`, `core/scene/roof-node-trim.test.ts` (both
new); source `core/scene/roof-gable-walls.ts`, `core/scene/wall-under-edge.ts` (both new),
`core/scene/roof-scene-node.ts`.

**Interfaces produced:**

```ts
export interface GableWallNode {
  edgeId: string
  from: Point
  to: Point
  pieces: readonly GableWallPiece[]
  thickness: number // mm
  centerOffset: number // mm from the edge line to the wall's center line, positive inward
  outside: SurfaceRef // gable-wall, side 'outside'
  inside: SurfaceRef // gable-wall, side 'inside'
  outsideFallback?: SurfaceRef // the exterior wall-face of the wall under the edge
  frame: SurfaceFrame
}
export interface WallUnderEdge {
  wallId: string
  thickness: number
  centerOffset: number
  exteriorSide: 'left' | 'right'
}
export function wallUnderEdge(
  walls: readonly Wall[],
  from: Point,
  to: Point,
): WallUnderEdge | undefined
```

**RED**, with `sampleRoof(GABLE_KINDS)`:

- The node has one gable wall for each entry of `deriveRoofGeometry(...).gableEndWalls`, with the
  same `edgeId`, `from`, `to`, and `pieces`.
- With no wall on the floor, `thickness` is 114, `centerOffset` is 0, and `outsideFallback` is
  absent.
- With a wall 230 mm thick whose center line is the gable edge, `thickness` is 230 and
  `centerOffset` is 0. With the same wall moved 115 mm to the inside, so that its outer face is
  on the edge, `centerOffset` is 115.
- With two walls in line under the edge, 2000 mm long at 150 mm thick and 4000 mm long at 230 mm
  thick, the 230 mm wall wins.
- A wall parallel to the edge but 500 mm inside, a wall that crosses the edge at a right angle,
  and a wall in line with the edge that stops before it starts are not under the edge.
- `outside` and `inside` are the `gable-wall` references with the roof id, the edge id, and the
  side. `outsideFallback` is the `wall-face` reference of the wall under the edge on the side
  whose normal points out of the roof outline. The same wall drawn from its other end gives the
  other side.
- The frame of the gable wall on the east edge, on a floor at elevation 3000: origin
  `(10000, 0, -3000)`, `uAxis` `(0, 1, 0)`, `vAxis` `(0, 0, 1)`. The second axis is world
  height, so the origin height is minus the floor elevation.
- `soffits` and `fascias` are those of `deriveRoofGeometry`, snapped to the grid, `lines` are its
  lines, and `trimSurface` is the `roof-trim` reference with the roof id.
- `top` is 4200 for the gable sample.

**Commits:** `test: specify the gable-end walls and trim of a roof node`, `feat: carry gable-end walls, soffits, and fascias on the roof node`, `refactor: ...`.

### Cycle 10: the roof is a registered kind

**Files:** test `core/scene/roof-kind.test.ts` (new), `core/elements/builtin-kinds.test.ts`;
source `core/scene/roof-kind.ts` (new), `core/elements/builtin-kinds.ts`, `core/index.ts`.

**Interfaces produced:**

```ts
export const ROOF_KIND_ID = 'roof'
export const roofKind: ElementKind<RoofSceneNode>
```

**RED:**

- `BUILTIN_ELEMENT_KINDS.kinds.map((kind) => kind.id)` is `['chimney', 'roof']`.
- A project whose floor `f1` holds the sample hip roof gives one node at
  `nodesOf(graph, roofKind)`. Two floors with one roof each give two nodes, in floor order.
- With one deriver from `createSceneGraphDeriver()`: after a furniture edit, and after a wall
  edit away from any gable edge, the roof array and its node are the same objects.
- After the pitch changes from 0.5 to 0.75 the node is a new object with `top` 4950.
- After the floor's elevation changes from 0 to 3000 the node is a new object. After the wall
  under a gable edge changes its thickness, the node is a new object with the new thickness.
- A roof that `acceptedRoof` rejects gives no node, and the other roofs still derive.
- A project with no roof has no `roof` key in `elements`.
- `scopeSceneGraph` to another floor drops the roof node. A roof is scoped with its host floor;
  the level cut is not built, so nothing else is pinned for it here.

**GREEN:** key the memo of one roof on the `Roof` object, the host floor's elevation and ceiling
height, and the `WallUnderEdge` results of its gable edges compared by value. If an edit that
does not touch the roof still gives a new `Roof` object, stop and report.

**Commits:** `test: specify the roof as a registered element kind`, `feat: derive roof nodes through the kind registry`, `refactor: ...`.

### Cycle 11: the chimney top reads the real roof

This is cycle 21 of the chimney plan, against the kind.

**Files:** test `core/chimney/roof-height-query.test.ts`, `core/scene/chimney-roof-height.test.ts`
(both new); source `core/chimney/roof-height-query.ts` (new), `core/scene/chimney-kind.ts`,
`core/scene/chimney-node-cache.ts`.

**Interfaces produced:**

```ts
export function roofHeightQueryFor(project: Pick<Project, 'floors'>): RoofHeightQuery
```

**RED**, with the sample hip roof on a floor at elevation 0 and a stack 610 by 610 mm with
`heightAboveRoof` 914:

- `roofHeightQueryFor(project)` at `(5000, 3000)` is 4200, and it is `undefined` at
  `(20000, 3000)`.
- A stack centered at `(5000, 3000)` has its top at 5114 (4200 plus 914) and `roofOver` true.
- After the pitch rises to 0.75 the top is 5864.
- A stack half outside the roof outline takes the highest sample that is over the roof.
- A project with no roof gives nodes deeply equal to `deriveChimneyNodes(project, NO_ROOF_OVER)`.
- With one session deriver: a roof edit gives a new chimney array, and a wall edit gives the same
  array.

**GREEN:** the chimney deriver reads the roofs through the project, not through the roof nodes.

**Commits:** `test: specify a chimney top that follows the roof`, `feat: end a chimney stack above the real roof`, `refactor: ...`.

---

## Pull request 3: one scene view for the live view and the harness

This is the engine and bridge lane. It changes no pixel. Every existing test of the moved files
keeps its assertions, and both baseline families hold.

### The move (one `refactor:` commit, before cycle 12)

Move four files from `bridge/react/` to `engine/scene-view/` with no change to any body:
`floor-build.ts`, `framed-scene-reconciler.ts`, `framed-scene.ts`, and `room-scene-node-equal.ts`.

- Only import lines change. Inside the engine the moved files import their neighbors by path
  (`../scene/...`, `../materials/...`), not through `engine/index.ts`. `ScopedSceneGraph` comes
  from core since cycle 6.
- `engine/index.ts` exports what the bridge still uses: `createFramedSceneReconciler`,
  `FramedSceneReconciler`, `FramedScene`, `buildFramedScene`, `FurnitureModelLookup`, and the
  other names the bridge imports today. Bridge files change their import line only.
- A test that imports only moved modules moves with them (`floor-build-paint.test.ts`,
  `framed-scene*.test.ts`, the `framed-scene-reconciler*.test.ts` files and
  `framed-scene-reconciler-dispose-test-support.ts`). A moved test that imports a bridge file
  (for example `harness-fixtures.ts`) stays in `bridge/react/` and changes its import line. The
  audit accepts test files in a `refactor:` commit when the diff only follows a move.
- `eslint.config.js:338` holds a line-limit exception for `bridge/react/framed-scene.test.ts`.
  The path follows the file. That is shared config, so the orchestrating session makes the edit
  in the same commit.
- Verify with `git diff -M --stat`: every moved file shows as a rename, and the only changed
  lines are imports.

**Commit:** `refactor: move the scene assembly from the bridge to the engine`.

### Cycle 12: the builder contract and the per-node builder

**Files:** test `engine/scene-view/per-node-builder.test.ts`,
`engine/scene-view/element-builder-registry.test.ts` (both new); source
`engine/scene-view/element-builder.ts`, `engine/scene-view/per-node-builder.ts`,
`engine/scene-view/element-builder-registry.ts` (all new), `engine/index.ts`.

**Interfaces produced:**

```ts
// engine/scene-view/element-builder.ts
export interface FloorBuildContext {
  readonly floor: SceneNode
  readonly materials: MaterialProvider // of the floor's build lineage
  readonly paint: Project['paint']
  readonly images: SurfaceImages | undefined
  readonly models: FurnitureModelLookup | undefined
  readonly edgeOverlay: boolean
  readonly planGeometry: FloorPlanGeometry | undefined
  nodesOf<Node extends ElementSceneNode>(kindId: string): readonly Node[] // this floor only
}
export interface KindBuild {
  readonly group: THREE.Group
  readonly retired: readonly THREE.Object3D[]
  readonly top: number // highest point above the floor's elevation, mm
}
export interface ElementBuilder<Node extends ElementSceneNode = ElementSceneNode> {
  readonly kind: string
  reconcile(
    nodes: readonly Node[],
    context: FloorBuildContext,
    previous: KindBuild | undefined,
  ): KindBuild
}
/** Set on an object the view's edge overlay pass must skip (ADR-0132). */
export const SKIP_EDGE_OVERLAY = 'skipEdgeOverlay'

// engine/scene-view/per-node-builder.ts
export interface PerNodeBuilderSpec<Node extends ElementSceneNode> {
  kind: string
  build(node: Node, context: FloorBuildContext): THREE.Object3D
  same?(previous: Node, next: Node, context: FloorBuildContext): boolean
  top?(node: Node): number
}
export function perNodeBuilder<Node extends ElementSceneNode>(
  spec: PerNodeBuilderSpec<Node>,
): ElementBuilder<Node>

// engine/scene-view/element-builder-registry.ts
export interface ElementBuilderRegistry {
  readonly builders: readonly ElementBuilder[]
  builder(kind: string): ElementBuilder | undefined
}
export function createElementBuilderRegistry(
  builders: readonly ElementBuilder[],
): ElementBuilderRegistry
```

**RED:**

- A first `reconcile` of nodes `[a, b]` calls `build` twice. The group's children are the two
  built objects in node order, and `retired` is empty.
- A second `reconcile` of `[a, b2]`, where `b2` is a new object, keeps the object of `a`, builds
  `b2`, and returns the old object of `b` in `retired`.
- With `same` given, a new node object that `same` accepts keeps its built object.
- A node that left the list has its object in `retired` and not in the group.
- `[b, a]` after `[a, b]` builds nothing, and the children are in the order `b`, `a`.
- When every node is reused in the same order, `reconcile` returns `previous` itself.
- A `context.materials` object other than the one of the previous build reuses nothing, and
  every previous object is in `retired`.
- `top` is the largest `spec.top(node)`, and 0 with no `top` function or no node.
- Each built object has `userData.element` equal to `node.element`. It has `userData.entityId`
  equal to `elementKey(node.element)` only when `build` set none.
- `reconcile([], context, previous)` returns an empty group with every previous object retired.
- The registry keeps order, finds a builder by kind, gives `undefined` for a missing kind, and
  throws `Element builder "wall" is registered twice` for a repeated kind.

**Commits:** `test: specify the element builder contract and the per-node builder`, `feat: add the element builder contract and the per-node builder`, `refactor: ...`.

### Cycle 13: the wall builder

**Files:** test `engine/scene-view/wall-element-builder.test.ts` (new); source
`engine/scene-view/wall-element-builder.ts` (new).

**Interfaces produced:** `export const wallBuilder: ElementBuilder<WallSceneNode>` with kind
`'wall'`.

**RED:**

- For the walls and openings of one floor, the group holds the meshes `buildWalls` gives for the
  same input (`buildFloorWallGraph(walls)`, `groupOpeningsByHostWall(openings)`): the same count,
  equal position attributes, and the same `userData.entityId` on each.
- The openings come from `context.nodesOf('opening')`, not from an argument.
- Each wall mesh has `userData.element` `{ kind: 'wall', id }` for its wall.
- A second `reconcile` with the same wall array contents and the same hosted opening nodes
  returns `previous`.
- One new wall node object, or one new opening node object, rebuilds the whole group and retires
  the old one. A new `context.materials` does the same.
- `top` is 0. The builder applies no edge overlay and sets no shadow flag.

**Commits:** `test: specify the wall element builder`, `feat: build walls through a registered element builder`, `refactor: ...`.

### Cycle 14: the room, opening, and furniture builders, and the built-in registry

**Files:** test `engine/scene-view/room-element-builder.test.ts`,
`engine/scene-view/opening-element-builder.test.ts`,
`engine/scene-view/furniture-element-builder.test.ts`, `engine/scene-view/builtin-builders.test.ts`
(all new); source the three matching builder files and `engine/scene-view/builtin-builders.ts`
(all new), `engine/index.ts`.

**Interfaces produced:**

```ts
export const roomBuilder: ElementBuilder<RoomSceneNode> // kind 'room'
export const openingBuilder: ElementBuilder<OpeningSceneNode> // kind 'opening'
export const furnitureBuilder: ElementBuilder<FurnitureSceneNode> // kind 'furniture'
export const BUILTIN_ELEMENT_BUILDERS: ElementBuilderRegistry
```

**RED:**

- Room: the built object equals `buildRoomShell(node, materials)`. A new node object that
  `roomSceneNodeEqual` accepts keeps its object, and a changed outline rebuilds it.
- Opening: the built object equals `buildOpeningFill(node, materials)`. The same node object
  keeps it, and a new node object rebuilds it.
- Furniture: the built object is what `buildFloorBuild` gives today for each state of
  `context.models` (the model, the failed box, the loading box, the plain box). The same node in
  the same state keeps its object. A model that becomes ready rebuilds it. A loaded model carries
  `userData[SKIP_EDGE_OVERLAY]` true (ADR-0132), and a massing box does not.
- `BUILTIN_ELEMENT_BUILDERS.builders.map((builder) => builder.kind)` is
  `['wall', 'room', 'opening', 'furniture']`, the order in which `buildFloorBuild` adds its
  sub-groups today.
- Every one of them reports a `top` of 0.

**GREEN:** each builder is a `perNodeBuilder`. The furniture builder records the state it built
each node in, and its `same` compares that with the state under the current context.

**Commits:** `test: specify the room, opening, and furniture element builders`, `feat: build rooms, openings, and furniture through registered builders`, `refactor: ...`.

### Cycle 15: the scene view builds its floors from the registry

**Files:**

- Test: `engine/scene-view/scene-view.test.ts`, `engine/scene-view/scene-view-kinds.test.ts`
  (both new), and one mechanical edit in every test asset that calls the reconciler creator (17
  files at `51635f588`: the reconciler and framing tests, three more bridge tests, and three
  files under `tests/performance/`): `createFramedSceneReconciler(view)` becomes
  `createFramedSceneReconciler(view, BUILTIN_ELEMENT_BUILDERS)`.
- Source: `engine/scene-view/scene-view.ts` (new), `engine/scene-view/floor-build.ts`
  (`FloorEntities`, `floorEntities`, and the four `reuseOrBuild` paths give way to a loop over
  the registry), `engine/scene-view/framed-scene-reconciler.ts` (line 390 takes the registry),
  `engine/index.ts`.

**Interfaces produced:**

```ts
export interface SceneViewInput {
  graph: ScopedSceneGraph
  paint?: Project['paint']
  images?: SurfaceImages
  models?: FurnitureModelLookup
  ground?: TextureAppearance
  edgeOverlay: boolean
  showRoof: boolean
}
export type SceneExtent = Omit<FramedScene, 'root'>
export interface SceneResourceCounts {
  geometries: number
  materials: number
  textures: number
}
export interface SceneView {
  readonly root: THREE.Object3D
  readonly extent: SceneExtent
  update(input: SceneViewInput): void
  pick(request: Omit<ScenePickAt, 'root'>): ScenePick
  frameDrawn(): void // cycle 16
  resourceCounts(): SceneResourceCounts // cycle 16
  dispose(): void // cycle 16
}
export function createSceneView(options: { builders: ElementBuilderRegistry }): SceneView

// engine/scene-view/framed-scene-reconciler.ts, internal to the engine
export function createFramedSceneReconciler(
  view: EdgeOverlayOptions,
  builders: ElementBuilderRegistry,
): FramedSceneReconciler
```

**RED**, with `createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })` unless a case says
otherwise:

- After one `update`, `root` holds one group for each floor node, named with the floor node id,
  at the floor's elevation, and each furniture object in it has `userData.element.kind`
  `'furniture'`.
- A second `update` with the same input leaves `root` the same object, and a spy builder's
  `build` is not called again (ADR-0231).
- An empty graph gives a root with the ground plane only and an extent with no near-wall target
  and no room polygon.
- A test kind `marker` with a registered `perNodeBuilder`: its object sits in the floor group of
  its `floorId`. The view sets `castShadow` on its mesh. With `edgeOverlay` true the mesh gets
  one edge line, and still one after an unrelated update. An object that carries
  `userData[SKIP_EDGE_OVERLAY]` gets none.
- The same graph with no builder for `marker`: the kind is ignored and nothing throws.
- A `marker` node whose `floorId` names no floor node of the graph is not built and nothing
  throws.
- A flip of `edgeOverlay` builds every node again.
- `ground` reaches the ground plane as `setGroundAppearance` does today, and `images` reaches the
  builders as `setSurfaceImages` does today.
- `pick` with a ray through a wall gives the same `ScenePick` as `pickSceneAt` with `root`.
- `showRoof` is accepted and changes nothing yet.
- A builder is not called for a kind that has no node on the floor and no previous build there.

**GREEN:** the view owns one reconciler and makes a new one when `edgeOverlay` flips. The view
applies `applyEdgeOverlay` and `markShadowCasters` once to each newly built object of every kind;
a reused object is not treated again. `FloorBuildContext.nodesOf` reads the scoped graph's
`elements` filtered to the floor. Keep `sharesMaterialLineage` and `isCachedBuildFresh` as they
are.

**Commits:** `test: specify the scene view over the builder registry`, `feat: build the scene through one scene view and its builder registry`, `refactor: ...`.

### Cycle 16: the frame signal, the resource counts, and disposal

**Files:** test `engine/scene-view/scene-view-resources.test.ts` (new); source
`engine/scene-view/scene-view.ts`, `engine/scene-view/scene-resource-counts.ts` (new).

**RED:**

- Update to graph A, call `frameDrawn`, and record `resourceCounts()`. Update to B (one wall
  moved), then to C (a room added), then back to A, with `frameDrawn` after each. The counts
  equal the recorded ones.
- Geometry retired by an `update` is not disposed before `frameDrawn` and is disposed after it
  (ADR-0226).
- Two updates with no `frameDrawn` between them, then one `frameDrawn`: everything both retired
  is disposed, and the counts match a view that drew each frame.
- A flip of `edgeOverlay` while objects are still retired: after the next `frameDrawn` every
  object of the old builds is disposed.
- `dispose` while objects are still retired disposes them and everything displayed. Every count
  is then 0, and a second `dispose` does nothing.
- An `update` after `dispose` builds the scene again from nothing.
- With the `image-textures` graph, a texture held by the image texture cache is not counted and
  is not disposed by `dispose`.

**GREEN:** `frameDrawn` calls the reconciler's `releaseRetired` for the displayed scene. The
counts walk the objects the view built and has not freed, each geometry and material once.

**Commits:** `test: specify the resources a scene view holds and frees`, `feat: count and free the resources of a scene view`, `refactor: ...`.

### Cycle 17: the same scene from a fresh view and from an edited view

This cycle pins a property that should already hold. If its tests pass when written, the cycle is
a `test:` commit and an empty `refactor:` marker with no `feat:`. A failing case is a finding:
stop and report it before any fix.

**Files:** test `tests/cross-layer/same-scene.test.ts`, `engine/testing/scene-compare.ts` (both
new), `engine/testing/index.ts`.

**Interfaces produced:**

```ts
// engine/testing/scene-compare.ts, a test asset
export function expectSameScene(actual: THREE.Object3D, expected: THREE.Object3D): void
```

`expectSameScene` matches objects by `userData.element` (and floor groups by name) and asserts the
same set of elements, equal geometry attributes, equal material parameters (color, opacity,
side, map presence, polygon offset), and equal world transforms.

**RED:**

- For every entry of `HARNESS_FIXTURES`: a fresh view updated once with the fixture, and a view
  that reaches the same graph through edits (updated first with another fixture, then with the
  target; and updated with the target scoped to one floor, then with the whole target), hold the
  same scene.
- While `buildFramedScene` exists: for every fixture, the view's root and extent equal the root
  and the fields of `buildFramedScene(graph, paint, options)`. Cycle 20 removes this case with
  the function.
- `expectSameScene` fails on a moved mesh, a changed color, and a missing element (three small
  cases, so the helper cannot pass by comparing nothing).

**Commits:** `test: pin the same scene from a fresh view and an edited view`, a `fix:` only if a difference is found and ruled a defect, `refactor: ...`.

### Cycle 18: the live view uses the scene view

**Files:** test `tests/architecture/one-scene-assembly.test.ts` (new), the existing tests of
`bridge/react/use-framed-scene.ts` and `bridge/react/scene-selection.tsx`; source
`bridge/react/use-framed-scene.ts` (256 lines today), `bridge/react/scene-selection.tsx:57`.

**RED:**

- Architecture: no source file under `bridge/` (test assets aside) names
  `createFramedSceneReconciler`, `releaseRetired`, `setGroundAppearance`, or `setSurfaceImages`.
- The hook keeps one view across a flip of the edge overlay (the mounted scene is rebuilt, and
  the geometry of the old scene is disposed after the next drawn frame, not at the flip).
- A click selects the same entity and paints the same surface as before, through `view.pick`.
- On unmount every geometry the view built is disposed.
- The existing tests of the hook keep their assertions.

**GREEN:** the hook creates the view with `BUILTIN_ELEMENT_BUILDERS`, calls `update` with the
graph, paint, images, models, ground, the edge overlay, and `showRoof: true`, mounts `view.root`
as a `<primitive>`, calls `frameDrawn` where it calls `releaseRetired` today (line 82), and
calls `dispose` where it disposes the reconciler today. `scene-selection.tsx` receives the
view's `pick` where it receives the root today.

**Commits:** `test: specify the live view over the scene view`, `feat: build the live 3D view through the scene view`, `refactor: ...`.

### Cycle 19: the harness uses the scene view

**Files:** test `tests/architecture/one-scene-assembly.test.ts`,
`bridge/react/scene-harness-revisit.test.ts` (new); source
`bridge/react/scene-harness-view.tsx` (`useFramedHarnessScene` at lines 293 to 317),
`bridge/react/scene-harness-revisit.ts` (new). Then `e2e/tests/scene-harness-memory.spec.ts`
(new).

**Interfaces produced:**

```ts
export interface HarnessRevisit {
  first: string // a key of HARNESS_FIXTURES
  other: string
}
/** Reads `scene` and `revisit` from the harness query; null with no valid `revisit`. */
export function harnessRevisit(params: URLSearchParams): HarnessRevisit | null
```

**RED:**

- Architecture: `bridge/react/scene-harness-view.tsx` does not name `buildFramedScene`.
- `harnessRevisit` of `scene=shell&revisit=furniture` is `{ first: 'shell', other: 'furniture' }`.
  It is `null` with no `revisit`, with an unknown fixture name, and when both names are equal.
- The existing harness tests keep their assertions.

**GREEN:** the harness creates one view, updates it once with the fixture, frames from
`view.extent`, and calls `frameDrawn` after the ready frame. With a revisit it records the
renderer's memory counters at the first ready frame in `data-harness-memory-first`, updates to
the other fixture, draws, calls `frameDrawn`, returns to the first, draws, calls `frameDrawn`,
writes the counters to `data-harness-memory-after`, and only then sets `data-harness-ready`.
Each attribute is `<geometries>/<textures>` on the `scene-harness` element.

**Then one `test(e2e):` commit:** `e2e/tests/scene-harness-memory.spec.ts` opens
`?fixture=scene-harness&scene=shell&revisit=furniture` and
`&scene=image-textures&revisit=shell` in the `scene-webgl` project and asserts that the two
attributes are equal. No screenshot.

**Commits:** `test: specify the harness over the scene view`, `feat: build the harness scene through the scene view`, `refactor: ...`, `test(e2e): check that a revisited harness scene holds no extra GPU memory`.

**Shadow note found in cycle 17:** the ground plane casts a shadow in the harness today and
not in the view. `buildFramedScene` (`engine/scene-view/framed-scene.ts` line 90) calls
`markShadowCasters(root)` on the whole tree, ground plane included. The view calls
`markShadowCasters` only on kind objects (`engine/scene-view/floor-build.ts` line 110), and
`engine/scene/ground-plane.ts` sets only `receiveShadow`. When the harness moves to the view,
scene baselines can change. Before GREEN, the orchestrating session decides which behavior is
correct (a ground plane at grade casts no visible shadow, so the view's behavior is the
likely keep) and, if baselines move, refreshes them in a `test(e2e):` commit and records the
reason in the pull request description. This revises the "no baseline changes" gate below for
this one cause only.

### Cycle 20: the second assembly is removed

**Before RED**, the orchestrating session lists the test files that call `buildScene`,
`buildFramedScene`, `buildRoomSubgroup`, `buildOpeningSubgroup`, `buildFurnitureSubgroup`, or
`buildWallSubgroup` (about 100 call sites in about 50 files at `51635f588`), and the test files
outside `engine/scene-view/` that call `createFramedSceneReconciler` (six at `51635f588`, three
of them under `tests/performance/`), and hands the list to the test author. A test outside
`engine/scene-view/` that drives the reconciler moves to `createSceneView` with `update` and
`frameDrawn`. The counts in `tests/performance/baseline-scene-rebuild.json` must not change.

**Files:**

- Test: `tests/architecture/one-scene-assembly.test.ts`, `engine/testing/scene-once.ts` (new),
  `engine/testing/index.ts`, every file on the list, and the removal of
  `engine/scene/build-scene.test.ts` and of the sub-group cases of
  `engine/scene/floor-subgroups.test.ts`.
- Source: `engine/scene/build-scene.ts` (removed), `engine/scene/floor-subgroups.ts` (only
  `assembleFloorRoot` stays), `engine/scene-view/framed-scene.ts` (`buildFramedScene` at line 83
  removed), `engine/scene-view/scene-types.ts` (new, takes `SceneRoot` and `BuildSceneOptions`),
  `engine/index.ts`.

**Interfaces produced:**

```ts
// engine/testing/scene-once.ts, a test asset
export interface SceneOnce {
  root: THREE.Object3D
  extent: SceneExtent
  view: SceneView
}
export function sceneOnce(
  graph: SceneGraph,
  options?: Partial<Omit<SceneViewInput, 'graph'>>,
): SceneOnce
```

**RED:**

- Architecture: `engine/scene/build-scene.ts` does not exist. No file names `buildScene(` or
  `buildFramedScene`. Outside `engine/scene-view/`, no file names `createFramedSceneReconciler`,
  test assets included. `engine/index.ts` exports `createSceneView` and none of the removed
  names.
- `sceneOnce(graph)` gives the root and extent of a fresh view updated once with the built-in
  builders, `edgeOverlay` false, and `showRoof` true.
- The migration, in the same `test:` commit: each call on the list becomes `sceneOnce(...)`. A
  test that needs its own material provider calls the kind's build function (`buildWalls`,
  `buildRoomShell`, `buildOpeningFill`, `buildFurnitureMassing`) directly. A test that walked the
  tree shape of `buildScene` is written against the view's tree and keeps what it asserts about
  the meshes. The comparison case of cycle 17 is removed.

**Commits:** `test: specify one scene assembly and move the tests to it`, `feat: remove the second scene assembly`, `refactor: ...`.

### Gates and records for pull request 3

- No baseline changes in either family. `tests/performance/baseline-scene-rebuild.json` does not
  change.
- `docs:` commits: `ARCHITECTURE.md` (the scene view and the builder registry live in
  `engine/scene-view/`; the bridge holds the React wiring only), and
  `docs/specs/2026-12-04-roofs-and-porches.md` sections 11 and 14.1 (builders are registered in
  `engine/scene-view/builtin-builders.ts`; ADR-0258 is the record). Both pass the humanizer.

---

## Pull request 4: roofs and chimneys in the 3D view

### Cycle 21: the roofing, trim, and masonry roles

**Files:** test `engine/materials/role-appearance-roof.test.ts` (new); source
`engine/materials/material-provider.ts` (`SurfaceRole` at line 6),
`engine/materials/role-appearance.ts`.

**RED:**

- The neutral provider gives a material for each of `'roofing'`, `'trim'`, and `'masonry'`, with
  the colors `0x5f5a55`, `0xece8df`, and `0x8f5a48`, and the names `roofing`, `trim`, `masonry`.
- The roofing material is drawn on both sides. Trim and masonry are drawn on the front side.
- None of the three is transparent, and none carries a polygon offset.
- The provider returns the same material object for the same role and reference, as it does for
  the wall roles.

**GREEN:** `ROOFING_COLOR`, `TRIM_COLOR`, and `MASONRY_COLOR` are named constants with a comment
each, like `NEUTRAL_COLOR`. If `role-appearance.ts` would pass 300 counted lines, put the three
in `engine/materials/roof-role-appearance.ts`.

**Commits:** `test: specify the roofing, trim, and masonry roles`, `feat: add neutral roofing, trim, and masonry materials`, `refactor: ...`.

### Cycle 22: texture coordinates from a frame, in the engine

**Files:** test `engine/scene/surface-uvs-frame.test.ts` (new); source
`engine/scene/surface-uvs.ts`.

**Interfaces produced:**

```ts
export function frameSurfaceUvs(
  positions: ArrayLike<number>, // mesh-local, in the floor group's space
  frame: SurfaceFrame,
  tiling: SurfaceTiling,
): Float32Array
```

**RED:**

- For the south plane frame of cycle 8 and a 1000 mm tile, the local position of the plan point
  `(5000, 3000)` at height 4200 gives `(5, -3.3541)`, and the local position of the frame origin
  gives `(0, 0)`.
- The plan point of a local position is found by the rule `wallFaceUvs` and `planSurfaceUvs`
  use: the test builds its positions with the same helper the existing tests of those two
  functions use.
- The result has two numbers for each three of the input, in order.

**Commits:** `test: specify frame texture coordinates for a mesh`, `feat: write texture coordinates from a surface frame`, `refactor: ...`.

### Cycle 23: the roof builder, planes

**Files:** test `engine/scene/roof-builder.test.ts`,
`engine/scene-view/roof-element-builder.test.ts` (both new); source
`engine/scene/roof-builder.ts`, `engine/scene-view/roof-element-builder.ts` (both new).

**Interfaces produced:**

```ts
// engine/scene/roof-builder.ts
export function buildRoofPlanes(
  node: RoofSceneNode,
  materials: MaterialProvider,
  paint: Project['paint'],
): THREE.Group

// engine/scene-view/roof-element-builder.ts
export const roofBuilder: ElementBuilder<RoofSceneNode> // kind ROOF_KIND_ID
```

**RED**, with the node of the sample hip roof:

- One mesh for each plane. Its vertices are the corners of the plane's pieces in the floor
  group's space, each convex piece has `corners - 2` triangles, and the highest local height
  is 4200.
- Every triangle normal points up (a positive height component).
- Each mesh carries `userData.surface` equal to the plane's own `surface`.
- The material is asked as `materials.material('roofing', ref)`. `ref` is the plane's surface
  when `paint` has no entry for the roof, the fallback when `paint` has an entry under the whole
  roof only, and the plane's surface when it has its own entry (through `surfaceDrawnAs`).
- The `uv` attribute equals `frameSurfaceUvs(positions, plane.frame, tiling)` with the placement
  the provider gives for that role and reference, found as the wall builder finds it.
- A node with no plane builds an empty group.
- `roofBuilder` is a per-node builder: the same node object keeps its group, a new node object
  rebuilds it, its root has `userData.element` `{ kind: 'roof', id }`, and the `top` of its
  build is `node.top` (4200).

**Commits:** `test: specify the planes of a roof in 3D`, `feat: build the planes of a roof in 3D`, `refactor: ...`.

### Cycle 24: the roof builder, gable-end walls, soffits, and fascias

**Files:** test `engine/scene/roof-gable-builder.test.ts`, `engine/scene/roof-trim-builder.test.ts`
(both new); source `engine/scene/roof-gable-builder.ts`, `engine/scene/roof-trim-builder.ts`
(both new), `engine/scene-view/roof-element-builder.ts`.

**Interfaces produced:**

```ts
export function buildGableWalls(
  node: RoofSceneNode,
  materials: MaterialProvider,
  paint: Project['paint'],
): THREE.Group
export function buildRoofTrim(node: RoofSceneNode, materials: MaterialProvider): THREE.Group
```

**RED**, with the node of the sample gable roof:

- One mesh for each piece of each gable wall: a prism between the piece's bottom and top lines,
  `thickness` deep, centered `centerOffset` to the inside of the edge line. With the wall of
  230 mm under the edge at offset 0, the faces lie 115 mm on each side of the edge line.
- The mesh has three material groups: the outside face with
  `materials.material('exteriorFace', ref)`, where `ref` is
  `surfaceDrawnAs(paint, outside, outsideFallback)`; the inside face with `'interiorFace'` and
  `inside`; and the remaining faces with `'junction'` and no reference.
- A pick on the outside face gives the `outside` reference, on the inside face the `inside`
  reference, and on an end face no surface (the surface table of the wall meshes).
- The `uv` of the two faces comes from `frameSurfaceUvs` with the gable wall's frame.
- A piece whose top equals its bottom at both ends builds no mesh.
- Each soffit is a flat mesh at its `height` that faces down, and each fascia is an upright mesh
  between `bottom` and `top` that faces out of the roof outline. Both take
  `materials.material('trim', node.trimSurface)` and carry `userData.surface` equal to
  `trimSurface`. Their `uv` comes from `planSurfaceUvs` and `wallFaceUvs`.
- The roof element builder's object holds the planes, the gable walls, and the trim.

**Commits:** `test: specify gable-end walls, soffits, and fascias in 3D`, `feat: build gable-end walls, soffits, and fascias in 3D`, `refactor: ...`.

### Cycle 25: the chimney builder

This is cycle 16 of the chimney plan, against the per-node builder.

**Files:** test `engine/scene/chimney-builder.test.ts`,
`engine/scene-view/chimney-element-builder.test.ts` (both new); source
`engine/scene/chimney-builder.ts`, `engine/scene-view/chimney-element-builder.ts` (both new).

**Interfaces produced:**

```ts
export function buildChimneySegment(
  node: ChimneySceneNode,
  materials: MaterialProvider,
): THREE.Group
export const chimneyBuilder: ElementBuilder<ChimneySceneNode> // kind CHIMNEY_KIND_ID
```

**RED:**

- A segment with no cap is a prism on the four `corners` from `bottom` to `top`.
- With a cap, the shaft runs to `top - cap.height`, and the cap above it is wider by the cap's
  overhang on each side.
- A segment whose `top` equals its `bottom` builds no mesh, and the group is empty.
- Every mesh takes `materials.material('masonry', node.surface)` and carries `userData.surface`
  equal to `node.surface`.
- The group carries `userData.entityId` equal to `chimneySelectionId(node.chimneyId)`, which is
  also `elementKey(node.element)`, so a pick on any segment selects the stack.
- The side faces take their `uv` around the stack from the first corner, by world height (the
  local height plus the floor's elevation, through a frame for each side and `frameSurfaceUvs`).
  The top face takes `planSurfaceUvs`.
- `chimneyBuilder` keeps the group of an unchanged node object, and its `top` is the largest
  `node.top` of the floor's segments.

**Commits:** `test: specify a chimney stack segment in 3D`, `feat: build chimney stack segments in 3D`, `refactor: ...`.

### Cycle 26: both builders are registered, and the registration lists agree

**Files:** test `tests/cross-layer/roof-and-chimney-in-the-scene.test.ts`,
`tests/architecture/element-registrations.test.ts` (both new),
`engine/scene-view/builtin-builders.test.ts`; source `engine/scene-view/builtin-builders.ts`.

**RED:**

- `BUILTIN_ELEMENT_BUILDERS` has the kinds `wall`, `room`, `opening`, `furniture`, `roof`,
  `chimney`, in that order.
- Registration lists: every kind of `BUILTIN_ELEMENT_KINDS` has a builder, and every builder
  kind is a core kind or is on the list
  `BUILT_AHEAD_OF_THEIR_DESCRIPTOR = ['wall', 'room', 'opening', 'furniture']` declared in the
  test.
- A project with floors at 0 and 3000, a hip roof on the upper floor, and a stack through both:
  the roof group is under the upper floor's group, each chimney segment is under its floor's
  group, and the top of the lower segment equals the bottom of the upper one in world space.
- The view scoped to the lower floor holds that floor's segment and no roof.
- With a basement hidden by the underground toggle, a segment and a roof on the hidden floor are
  not built.
- Every roof and chimney mesh casts and receives shadows.
- A wall edit rebuilds no roof group and no chimney group (the same objects stay mounted).
- A pitch edit rebuilds the roof and the chimney segments and nothing else.
- A project with no roof and no stack builds the same scene as before this cycle
  (`expectSameScene` against the `shell` fixture built with only the four first builders).
- After adding and removing a roof with `frameDrawn` between, the geometry and texture counts
  of `resourceCounts()` return to their first values. The material count stays at or under its
  count with the roof (ADR-0226 role materials stay until a paint edit). A second add and
  remove gives the same counts. A paint edit returns all counts to their first values.

**Commits:** `test: specify roofs and chimneys in the scene view`, `feat: register the roof and chimney builders`, `refactor: ...`.

### Cycle 27: the building top takes ridges and chimney tops

**Files:** test `engine/scene-view/scene-view-building-top.test.ts` (new); source
`engine/scene-view/framed-scene.ts` (`floorTopWorld` at line 66 and `frameStackedScene` at line
209), `engine/scene-view/floor-build.ts`.

**RED:**

- The sample hip roof on a floor at elevation 3000 gives `extent.buildingTopWorld` 7200 (3000
  plus 4200).
- A stack with no roof that ends 914 mm above the top wall sets `buildingTopWorld` to that wall
  top plus 914 (cycle 18 of the chimney plan).
- A project with no roof and no stack has the `buildingTopWorld` it has today.
- With `showRoof` false the value is the same as with it true, so the toggle moves no camera.

**GREEN:** the building top is the larger of today's value and, over the floors, the floor's
elevation plus the largest `KindBuild.top` of its kinds.

**Commits:** `test: specify a building top that counts ridges and chimney tops`, `feat: count ridges and chimney tops in the building top`, `refactor: ...`.

### Cycle 28: "Show roof"

**Files:**

- Test: `bridge/scene-session/scene-session-store-show-roof.test.ts`,
  `engine/scene-view/scene-view-show-roof.test.ts`, `bridge/react/scene-nav-toolbar-roof.test.tsx`
  (all new), and a story beside the existing `scene-nav-toolbar` stories.
- Source: `bridge/scene-session/scene-session-store.ts` (108 lines; `showRoof` beside
  `showUnderground` at lines 30 and 59), `bridge/react/use-building-view-state.ts`,
  `bridge/react/scene-nav-roof-toggle.tsx` (new, so `scene-nav-toolbar.tsx` gains one line),
  `bridge/react/scene-nav-toolbar.tsx`, `bridge/react/scene-view-toolbar.tsx`,
  `bridge/react/use-framed-scene.ts`, `engine/scene-view/scene-view.ts`.

**RED:**

- The store starts with `showRoof` true, `toggleRoof` flips it, and the document does not change
  (no command is dispatched, and undo has nothing to undo).
- The toolbar has a button labeled "Show roof" beside "Underground levels". It is pressed while
  `showRoof` is true, and activating it calls `toggleRoof`.
- In the one-floor view the button is unavailable with the reason "Roofs show in the
  whole-building view".
- The live view passes `showRoof && scope === 'building'` to the scene view.
- With `showRoof` false, no object of a roof is under `view.root`. The chimney segments and
  every other kind stay.
- A pick straight down through the place of a hidden roof hits the room floor under it.
- Turning `showRoof` back on mounts the same roof objects: the roof builder's `build` is not
  called again.
- `resourceCounts()` is the same with the roof hidden as with it shown, and `dispose` frees a
  hidden roof.

**GREEN:** the view detaches the build group of the kind `ROOF_KIND_ID` from each floor group
while `showRoof` is false and attaches it again when it turns true.

**Commits:** `test: specify the Show roof toggle`, `feat: show and hide roofs in the 3D view`, `refactor: ...`.

### The scene baselines (the `test(e2e):` commits)

**Changes during delivery:**

- The harness fixture commit also added the four keys to `HARNESS_GEOMETRY_SCENE_KEYS` in `app/harness-environment.ts`.
- The gable cap got its own biased `top` section.
- The boxed eave is now closed where it meets a rake: core `eaveEnds` on `RoofEaves`, `RoofGeometry`, and `RoofSceneNode`, drawn as `trim` by `engine/scene/roof-trim-builder.ts`. There is no return face under a flush rake. Spec 6.2 and ADR-0245 are unchanged.
- The Reset view button moved to the start of the camera-preset group, so the 3D view toolbar keeps two rows at 1280x720 (ADR-0220) with the Show roof toggle.

1. **Harness fixtures.** `bridge/react/roof-harness-fixtures.ts` (new, a test asset by its name)
   adds four entries, spread into `HARNESS_FIXTURES` at `bridge/react/harness-fixtures.ts:306`.
   A key with a hyphen takes the naming-convention lint comment the existing keys carry.
   Each is a project built with the core factories and derived with
   `deriveSceneGraph(project, BUILTIN_ELEMENT_KINDS)`: one room of 6000 by 4000 mm with walls
   2700 high.
   - `hip-roof`: a hip roof over the room's outline, pitch 0.5, eave overhang 400.
   - `gable-roof`: the same with the two short edges as gables and a rake overhang of 300.
   - `chimney`: no roof, and a stack 610 by 610 mm at the room's center, 914 above the wall top.
   - `chimney-roof`: the hip roof with the stack through its south plane, centered 1000 mm from
     the south wall.
2. **Harness baselines.** Four cases in `e2e/tests/scene-visual-regression.spec.ts` with
   `captureShell(page, '&scene=<name>', 'scene-<name>-webgl.png')`, for macOS and Linux. The
   `chimney-roof` case covers acceptance 6 of the chimney plan's last pull request.
3. **Live view baseline.** `plantProjectWithRoofAndChimney()` in `src/e2e-storage-hook.ts` (as
   `plantProjectWithMixedPaintEntries` is) plants the `chimney-roof` project. A case in
   `e2e/tests/scene-live-view-visual-regression.spec.ts` opens it and captures
   `live-view-roof-webgpu.png` with the thresholds of the file (macOS only; the spec skips
   itself elsewhere).
4. Look at each new image before committing it: the eave shades the wall, the gable ends are
   closed, the stack passes through the plane with no gap, and no surface flickers between two
   runs. Then confirm that no other baseline changed.

**Commits:** `test(e2e): add roof and chimney fixtures to the scene harness`, `test(e2e): pin the roof and chimney scenes to baselines`, `test(e2e): pin the live view of a roof to a baseline`.

---

## Slices 5 to 9, in outline

Each of these gets its own plan when its turn comes. The fields are those of spec sections 5.3 to
5.7. The cycles of the chimney plan that they replace are named, so nothing is planned twice.

| Slice | What it adds                                                                                                                                                                                                                                                                                   | Needs     | Replaces chimney plan cycles | Size                             |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ---------------------------- | -------------------------------- |
| 5     | `planPrimitives(node, context)` on a kind; `PlanPrimitive` (polygon or polyline with `layer` and `style`); one canvas drawer (with `setLineDash`) and one SVG writer; roof and chimney in the plan; "Roof lines" (detailed in `docs/plans/2026-12-12-element-plan-primitives-and-inks.md`)     | 2         | 9                            | about 6 cycles                   |
| 6     | `bounds`, `hitTest(node, point, tolerance)`, `hitPriority`, `label(node, index, context)`; the selection holds `ElementRef`; `ScenePick.element`; the plan hit test, the marquee, and overlay proxies by kind (planned and built in `docs/plans/2026-12-13-element-selection-and-hit-test.md`) | 1, then 4 | 10, the proxies of 12        | about 7 cycles                   |
| 7     | `elements/remove { elements }` and `elements/translate { elements, delta }`; `remove(project, ids)` and `translate(project, ids, delta)` on a kind; delete, nudge, and drag through them (planned in `docs/plans/2026-12-13-remove-and-move-any-element.md`)                                   | 6         | 13, 15                       | 19 cycles over two pull requests |
| 8     | `ElementEditor.Inspector`; the inspector picks its section by kind; the chimney and roof inspectors; the notice for a stack with no roof over it                                                                                                                                               | 6         | 14, 22                       | about 5 cycles                   |
| 9     | `ElementEditor.tool` (a small tool entry); the tools panel lists tools from the registry; the chimney tool and the roof tool                                                                                                                                                                   | 2         | 11, the keyboard of 12       | about 4 cycles                   |

Cycles 19 and 20 of the chimney plan (the finish) stay with #1272.

**Lanes.** After pull requests 2 and 3, slices 4, 5, and 9 can run side by side. Slice 6 starts
after slice 4, because both edit the pick and the tags the builders set. Slices 7 and 8 run side
by side after slice 6. Slice 9 lands before slice 8: it creates
`editor/elements/element-editor.ts` with `ElementEditor { kind; tool? }`, and slice 8 adds
`Inspector` to it.

| Slice | May edit                                                                                                                                                                                  |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 4     | `engine/materials/`, `engine/scene/` (new files, `surface-uvs.ts`), `engine/scene-view/`, `bridge/scene-session/`, `bridge/react/` (toolbar, fixtures), `e2e/`, `src/e2e-storage-hook.ts` |
| 5     | `core/elements/` (plan primitive files), `core/scene/*-kind.ts` (the `planPrimitives` field), `editor/plan/` (the drawer), `core/export/svg/`, `editor/shell/view-toggles.tsx`            |
| 6     | the selection store, the plan hit test and marquee in `editor/plan/`, `engine/scene/pick-scene.ts`, `engine/scene-view/per-node-builder.ts`, `core/scene/*-kind.ts` (the hit fields)      |
| 7     | `core/commands/`, `core/scene/*-kind.ts` (`remove`, `translate`), the delete, nudge, and drag code of `editor/`                                                                           |
| 8     | `editor/elements/`, `editor/shell/inspector*`, the inspector files of each kind                                                                                                           |
| 9     | `editor/elements/`, the tools panel, the tool files of each kind                                                                                                                          |

Slices 5, 6, 7 and 9 all add a field to the kind files under `core/scene/`. Two of them that run
at the same time each add their field in a separate file beside the kind (for example
`core/scene/chimney-plan-primitives.ts`) and one line in the kind file, and the later one
rebases that line.

---

## Review focus

Inputs the spec does not spell out, each with the cycle whose tests pin it:

1. A kind id or an element id that holds a colon: the key splits at the first colon, and a kind
   id with a colon is refused at registration (cycles 1, 2).
2. A hand-built or spread graph whose `elements` and named arrays disagree: the constructor
   rebuilds the named kinds, so they cannot (cycle 4).
3. A node whose floor is not in the graph, and a scope that keeps no floor: nothing is built and
   nothing throws (cycles 6, 15).
4. A kind in `elements` with no registered builder: ignored by the view (cycle 15), and caught
   for the built-in lists by the registration test (cycle 26).
5. Two updates before one frame is drawn, an edge overlay flip, or a `dispose` while objects are
   retired but not yet freed: everything is freed once (cycle 16).
6. A roof the rules reject, and a roof at pitch 0: no node, or level planes with `top` at the
   plate (cycles 8, 10).
7. A chimney segment of zero height: a node, an empty group, and no error (cycle 25).
8. A roof or a stack on a floor that the underground toggle or the one-floor view hides: not
   built (cycles 6, 26).
9. A hidden roof under the pointer: it takes no pick and casts no shadow (cycle 28).
10. A gable edge with several walls, or no wall, under it: the longest overlap decides, and the
    default thickness applies (cycle 9).

## Risks

- **The size of the retrofit.** Cycles 3 and 4 touch about 140 and 59 test files, and cycle 20
  about 50. Each is mechanical and made from a compiler worklist, but each conflicts with any
  lane that edits the same test files. Land pull request 1 quickly and have the other lanes
  rebase.
- **The move collides with other lanes.** The arc wall kernel work waits by ruling. The texture
  and finish lanes may hold edits to the three bridge files. Check before the move (see
  "Dependencies and gates outside this plan").
- **A difference between the two assemblies.** The harness and the live view may not build the
  same scene today. Cycle 17 finds that. A difference is reported and ruled on; it is not hidden
  by changing a baseline.
- **Tests that walk the tree of `buildScene`.** The view's tree has one group for each kind
  build. Cycle 20 rewrites those tests. If more than a handful need new assertions, stop and
  report the list before going on.
- **New folders and the lint boundaries.** `core/elements/` and `engine/scene-view/` should fall
  under the layer patterns of `core/` and `engine/`. If `pnpm lint` or
  `tests/architecture/layer-boundaries.test.ts` disagrees, the fix is in shared config: stop and
  tell the orchestrating session.
- **File size.** `framed-scene-reconciler.ts` (431 lines) and `floor-build.ts` (344 lines) are
  near or under an exception today. Cycle 15 shrinks `floor-build.ts`. A cycle that would push a
  moved file over its limit puts the new code in a new file and never raises a limit.
- **Overlapping roof bodies.** Until the several-bodies pass lands in core, two bodies pass
  through each other. From outside the depth test shows the right surface. Inside the attic the
  hidden parts are visible. No fixture of this plan has two bodies.
- **The joint between chimney segments.** Two segments meet in a floor plane, so the edge overlay
  may draw a line around the stack there. Look at a two-floor project in the whole-building view
  before pull request 4 merges.
- **The roof and the near-wall fade.** Roofs and stacks are not enrolled in the near-wall
  transparency. A camera under the roof sees its underside. Left as is.
- **Linux baselines.** They come from a workflow run on GitHub, which waits for off hours.
- **The name `nodesOf`.** A test helper of that name exists in
  `core/scene/wall-runs-test-fixtures.ts`. See cycle 4.

## Not in this plan

Stage two of the scene view (the renderer, the frame order, and the removal of the React binding
for the 3D library from the live view and the harness). The plan view, the selection, the
commands, the inspector, and the tools of roofs and chimneys (slices 5 to 9, outlined above). The
porch as a kind (slice 11) and slices 10 and 12 to 17. Core descriptors for walls, rooms,
openings, stairs, dimensions, underlays, and furniture. The pass that hides parts of overlapping
roof bodies, a roof underside with thickness, the level cut over a roof, and finishes for the new
surfaces (#1272). The timing comparison of the scene rebuild, which runs when the owner schedules
it.
