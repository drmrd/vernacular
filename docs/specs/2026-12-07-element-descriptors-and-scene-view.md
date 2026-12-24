# Element kind descriptors and one scene view

Date: 2026-12-07
Status: accepted; the owner ruled on the decisions in section 15 on 2026-12-07
Issues: #688 (element kind descriptors, one element reference, run-time registries), #689 (one
scene view object for the live 3D view and the harness), tracked by #682. It unblocks the views
of #86 and #1034 (roofs), #1275 (chimney stacks), and #79 (porches).
Decision records: ADR-0257 (element kinds and the element reference) and ADR-0258 (the scene
view object), both accepted

## 1. Purpose

The core of Vernacular can now store and derive roofs and chimney stacks. Nothing draws them.
The owner ruled on 2026-12-04 that their plan and 3D views wait for the element kind descriptors
(#688) and the scene view object (#689), so that no new kind is wired in by hand
(`docs/specs/2026-12-04-roofs-and-porches.md`, section 17.1, question 10).

The refactor round names both pieces of work and leaves their design to an area specification
(`docs/specs/2026-11-14-architecture-refactor-round.md`, sections 5.5, 5.6, and 8). This is that
specification. It covers both epics in one document because the first new kinds need both: a
roof needs a descriptor to enter the scene graph and a builder registered with the scene view to
be drawn.

The slices in section 14 are ordered so that a roof and a chimney stack draw in the live 3D view
as early as the design allows. The rest of both epics follows.

The owner ruled on the open decisions on 2026-12-07, and section 15 records the rulings. The
implementation plan is `docs/plans/2026-12-07-element-descriptors-and-scene-view.md`.

## 2. What the code does today

Pointers are to `origin/main` at `51635f588`.

### 2.1 One kind, many ids

There is no element reference. An element is known by a string, and the string differs by place.

- The scene graph gives each node a prefixed id. The prefixes are constants in
  `core/scene/scene-graph.ts:34-40`, and the chimney prefix is in
  `core/scene/chimney-scene-node.ts:9`.
- The selection is a set of strings with no knowledge of kinds
  (`bridge/selection/selection-store.ts:1-47`).
- Furniture is the exception. Its scene node id is `furniture:<id>`, but the engine tags its
  meshes with the raw id (`engine/scene/furniture-builder.ts:136`,
  `engine/scene/furniture-model.ts:122`), the plan hit test returns the raw id
  (`editor/plan/hit-test-furniture.ts:19`), and the delete command says so in a comment
  (`editor/commands/editor-commands.ts:5-12`).
- One consequence is still in the code. The accessible labels for the 3D view are keyed by the
  prefixed node id (`bridge/react/entity-labels.ts:49-60,76-85`), and the proxies look them up by
  the raw id the engine wrote (`bridge/react/use-scene-proxies.ts:17-20`). A furniture proxy
  then falls back to showing the raw id. This is read from the code and has not been run.
- A chimney stack has one scene node for each floor it crosses, with the id
  `chimney:<id>:<floorId>`. `chimneySelectionId` gives the id of the whole stack
  (`core/scene/chimney-scene-node.ts:36`), and nothing calls it yet.

About 41 production files read or build a prefixed id. More than 25 places strip a prefix to get
back to the stored id, among them `editor/plan/selection-entities.ts:12-33`,
`editor/shell/inspector.tsx:123`, `engine/scene/build-scene.ts:60`, and
`bridge/react/floor-build.ts:101`.

### 2.2 Each shared operation keeps its own list of kinds

| Operation             | Where                                                     | Kinds it handles                                                               |
| --------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Delete                | `editor/commands/editor-commands.ts:25-41`                | walls, openings, dimensions in one command, then one command for each piece    |
| Delete, in core       | `core/commands/handlers/transform-commands.ts:35-46`      | walls, openings, dimensions                                                    |
| Move and rotate       | `core/commands/handlers/transform-commands.ts:16-31`      | walls, dimensions                                                              |
| Move by dragging      | four hooks under `editor/plan/`                           | one hook each for the selection, furniture, stairs, and underlays              |
| Copy and paste        | `core/clipboard/clipboard.ts:5-9`                         | walls, openings, dimensions; other selected kinds are dropped without a notice |
| Marquee               | `editor/plan/marquee.ts:78-86`                            | walls, rooms, openings, dimensions                                             |
| Plan hit test         | `editor/plan/hit-test.ts:147-162`, `plan-click-target.ts` | openings, walls, dimensions, stairs, rooms; furniture and underlays are added  |
| Plan drawing          | `editor/plan/draw-plan.ts:198-236`                        | one hand-written pass for each kind                                            |
| Hover highlight       | `editor/plan/draw-plan.ts:239-262`                        | openings, walls, dimensions, rooms                                             |
| SVG export            | `core/export/svg/svg-plan-exporter.ts:75-84,94-105`       | rooms, walls, chimneys, openings, labels, dimensions                           |
| Inspector             | `editor/shell/inspector.tsx:320-410`                      | six branches, then nothing                                                     |
| Inspector title       | `editor/shell/inspector.tsx:447-460`                      | found by prefix                                                                |
| Accessible labels     | `bridge/react/entity-labels.ts:76-85`                     | walls, rooms, openings, furniture, stairs                                      |
| 3D builders           | `engine/scene/floor-subgroups.ts`, `build-scene.ts:50-84` | walls, rooms, openings, furniture                                              |
| Live 3D builders      | `bridge/react/floor-build.ts:92-108,166-264`              | the same four, with a reuse rule written out for each                          |
| Near-wall enrollment  | `engine/scene/near-wall-transparency-enrollment.ts`       | the same four                                                                  |
| Scene graph by floor  | `core/scene/scene-graph-for-floor.ts:20-43`               | eight arrays and `chimneys`                                                    |
| Scene graph, building | `bridge/react/view-scene-graph.ts:47-62`                  | eight arrays; `chimneys` and `planGeometry` are missing                        |
| Scene derivation      | `core/scene/scene-graph-deriver.ts:243-269`               | one cache and one validity rule for each kind                                  |
| Scene assembly        | `core/scene/scene-graph-assembly.ts:21-77`                | one member for each kind                                                       |

The row for the building scope shows what a hand list costs. `sceneGraphForBuilding` was not
updated when `chimneys` joined the scene graph, so a chimney node would not reach the live 3D
view today even with a builder.

### 2.3 What a new kind costs

The chimney plan lists the shared files its views would edit
(`docs/plans/2026-12-05-chimney-stacks-across-floors.md`, cycles 9 to 22). There are about 26:
plan drawing, plan scene, hit test, placed-entity selection, tool types, tool labels, the tools
panel, the plan view, the cursor, two authoring hooks, the overlay and its announcements, entity
labels, the pointer handler composition, the inspector, the editor commands, selection entities,
the floor sub-groups, the material provider, the role appearances, the engine index, both scene
assemblies, the scene scoping, and the paint surface lookup. The plan itself says that each
registration goes through the descriptor if #688 has landed.

### 2.4 Two 3D assemblies

Two code paths turn a scene graph into Three.js objects.

- The reference path rebuilds everything: `engine/scene/build-scene.ts:25-84`, called through
  `buildFramedScene` (`bridge/react/framed-scene.ts:83-111`). The harness uses it
  (`bridge/react/scene-harness-view.tsx:293-317`), so the scene baselines cover it.
- The live view builds incrementally: `bridge/react/floor-build.ts` and
  `bridge/react/framed-scene-reconciler.ts`, driven by `bridge/react/use-framed-scene.ts`. It
  keeps a build for each floor, reuses sub-groups whose inputs did not change, and holds
  replaced objects in a queue until the next drawn frame (ADR-0226).

The two have diverged before, and the fixes are recorded as a rule: a visual change to one must
be made in the other in the same change. For an empty scene graph the reconciler calls the
reference path itself (`framed-scene-reconciler.ts:249-255`). The reconciler and the floor build
are plain modules with no React in them. They sit under `bridge/react/` for historical reasons.

Both paths end in a canvas from the React binding for Three.js (`@react-three/fiber`), which
receives the scene root as a `<primitive>`. Fifteen production files import the binding.

### 2.5 The renderer, the frame, and the camera

- The engine owns the rule for releasing a renderer, and the bridge calls it (ADR-0197).
- One function writes the tone-mapping operator (`engine/renderer/tone-mapping.ts:14-19`). It
  has two callers: the renderer factory for the first value
  (`engine/renderer/create-renderer.ts:84`) and a layout effect in
  `bridge/react/scene-lighting.tsx:128-136`. The binding would also write it once, and the `flat`
  property cancels that write (`bridge/react/scene-renderer-canvas.tsx:216-219`). The issue
  about three writers (#680) is closed, but the owner of the value is still a React effect.
- A frame is drawn by `renderSceneFrame` (`engine/postprocessing/render-scene-frame.ts:17-28`),
  called from a hook (`bridge/react/use-ambient-occlusion.ts`). The order of work in a frame is
  the order in which hooks registered their callbacks. It is not written down anywhere.
- Camera mode, the saved camera, the walk pose, the scope, and the other view switches live in
  a store in the bridge (`bridge/scene-session/scene-session-store.ts:24-47`, ADR-0170). The
  round wants camera state in `session/`.

### 2.6 Registries

`core/registries/registry.ts` has `createRegistry`, `getEntry`, and `mergeRegistries`
(lines 10-37). Nothing in production calls `mergeRegistries`. The element type registry is a
constant (`core/registries/element-types.ts:65`) that eleven files outside `core/registries/`
import directly: six in core, one in the engine, and four in the editor. Its category is a
closed union of three names (line 5). A pack cannot add an element type.

### 2.7 Common attributes

Every stored kind has `extensions` except furniture (`core/model/types.ts:286`).

### 2.8 Roofs and chimneys

- `Floor.roofs` and `Project.chimneys` are stored (`core/model/types.ts:193,335`), with their
  commands.
- `deriveRoofGeometry` returns faces, lines, gable-end walls, soffits, and fascias
  (`core/roof/roof-geometry.ts:11-27`). There is no roof scene node. ADR-0255 left the scene
  graph field, the memoization, the texture frames, and the thickness of a gable-end wall to the
  view wiring.
- Chimney scene nodes exist and are derived as if no roof were above them. The assembly is to
  pass the roof height query (`core/roof/roof-surface-height.ts:11`) when the views arrive
  (ADR-0254).
- The surface references for roof planes, gable-end walls, roof trim, and chimneys exist
  (`core/model/paint.ts:16-19`).
- The SVG export draws chimneys (`core/export/svg/svg-chimneys.ts`). The plan view and the 3D
  view draw neither roofs nor chimneys.

### 2.9 The stages this work was to follow

The round puts descriptors after the command layer (#686) and the kernel (#687).

- The command layer is not built. Commands are untyped (`type: string` and `params`), and there
  are no transactions, data inverses, or change sets.
- The kernel is partly built. The tolerance module, the wall path accessor, and the derived plan
  geometry are on `main`. Room records (ADR-0203) and arc walls are not.

Section 12 says what this design needs from each and what it does without.

## 3. Goals and limits

Goals:

1. A new kind of element is its own files plus one registration line in each layer that has
   something to say about it. No shared operation is edited.
2. One element reference names an element in the selection, in hit results, in 3D picking, and
   in the commands that act on any kind.
3. The live 3D view and the harness build the scene with the same code.
4. Roofs and chimneys draw in the 3D view and the plan view through these mechanisms, and
   porches follow the same way.
5. Every existing kind moves to the same mechanisms, and the hand lists in section 2.2 go away.

Limits:

- No new element behavior beyond what the roof, chimney, and porch specifications already
  describe.
- No change to the stored format, except `extensions` on furniture (section 10.3).
- A pack adds types to a kind that exists. A new kind is code and ships with the application.
- A descriptor field is added only when two kinds use it. Section 5.4 lists each field with its
  first two users.

## 4. The element reference

```ts
// core/elements/element-ref.ts
export interface ElementRef {
  readonly kind: string
  readonly id: string
}

export function elementKey(ref: ElementRef): string // `${kind}:${id}`
export function parseElementKey(key: string): ElementRef | null // splits at the first colon
export function sameElement(a: ElementRef, b: ElementRef): boolean
```

- `kind` is the id of a registered kind: `wall`, `opening`, `room`, `stair`, `furniture`,
  `dimension`, `underlay`, `roof`, `chimney`, and later `porch`. It is a plain string. A union
  type would be one more shared list that every new kind edits. A kind id has no colon.
- `id` is the stored id of the element. For a room it is the derived room key until room records
  land, and then whatever ADR-0203 binds a room to. The shape of the reference does not change.
- The key is the text form. Sets, map keys, React keys, DOM attributes, and stored view state
  use the key. For every kind except furniture, the key equals the id that the scene graph and
  the selection use today (`wall:w1`, `opening:o3`). The match is on purpose: code that still
  passes strings keeps working while the code around it moves to references, so the move can be
  done in steps.
- Furniture changes: a selected piece becomes `{ kind: 'furniture', id }` with the key
  `furniture:<id>`. The raw id leaves the selection, the hit test, and the engine.
- A floor is a container and has no element reference. The ground has none. A 3D pick on either
  gives no element, as today.
- A surface reference (`SurfaceRef`) stays what it is: a face of an element that takes a finish.
  A 3D pick returns `{ element, surface }`, either of which can be absent (ADR-0224).

Every scene node of an element carries its reference:

```ts
// core/scene/scene-graph.ts
export interface ElementSceneNode {
  id: string // unique among nodes
  kind: string
  element: ElementRef
  floorId: string
}
```

For most kinds a node's `id` is the key of its element. A chimney stack shows why the two are
separate: it has a node for each floor it crosses, and all of them carry the same `element`. A
click on any segment selects the stack.

Where the reference is used:

- The selection store takes and returns references and keeps keys inside, so its snapshots stay
  comparable for `useSyncExternalStore`.
- The plan hit test and the marquee return references.
- The engine writes `userData.element` on the root object of each element, and the pick reads
  it. `userData.entityId` goes away.
- The commands that act on any kind take `ElementRef[]` (section 5.3). A command that belongs to
  one kind keeps its own parameters, for example `floor/set-roof-parameters`.

## 5. Kind descriptors

A kind is described once in each layer that has something to say about it. The three parts share
the kind id.

### 5.1 Core: `ElementKind`

```ts
// core/elements/element-kind.ts
export interface ElementKind<Node extends ElementSceneNode = ElementSceneNode> {
  readonly id: string
  /** A new deriver with its own memory. Called once for each scene graph deriver. */
  createNodeDeriver(): (project: Project, context: DerivationContext) => readonly Node[]
}

export interface ElementKindRegistry {
  readonly kinds: readonly ElementKind[]
  kind(id: string): ElementKind | undefined
}

export function createElementKindRegistry(kinds: readonly ElementKind[]): ElementKindRegistry
```

That is the whole descriptor in the first slice. It grows by the fields in section 5.4.

Rules for a node deriver:

- It reads the project and the derivation context. It does not read the nodes of another kind,
  so the order of kinds never matters. A chimney needs the roof height above it and gets it from
  the roof height query on the project, not from roof nodes.
- It owns its memoization. Today the scene graph deriver holds one cache and one validity rule
  for each kind in one file. Each of those moves into its kind.
- It returns the same array when no node changed, and the same node object when that node's
  inputs did not change. The scene view depends on this to skip work (section 7.3). It is the
  rule the deriver follows today, written down.
- `DerivationContext` carries what several kinds derive from. It starts with the plan geometry
  of each floor, which walls and rooms read today, and gains the registry context of section
  10.1.

The built-in kinds are listed once, in `core/elements/builtin-kinds.ts`. The registry is passed
as a value to the scene graph deriver, the exporters, and the layers above. Nothing imports it
as a global, so a test can pass a registry with one kind.

### 5.2 The scene graph

```ts
export interface SceneGraph {
  nodes: SceneNode[] // floors
  elements: Readonly<Record<string, readonly ElementSceneNode[]>>
  gradeElevation?: number
  planGeometry?: FloorPlanGeometry[]
  // walls, rooms, openings, ... stay until their readers have moved (section 8)
}

export function nodesOf<Node extends ElementSceneNode>(
  graph: SceneGraph,
  kind: ElementKind<Node>,
): readonly Node[]
```

- `elements` holds the nodes of each kind under the kind id. `nodesOf` is the only reader, and
  the type parameter of the kind gives back the node type, so a caller gets `RoofSceneNode[]`
  without a cast.
- A kind with no nodes has no entry. A project without roofs derives the same scene graph as
  before, plus the field.
- Scoping becomes one function in core that filters every kind by `floorId`. The floor scope
  (`sceneGraphForFloor`) and the building scope (`sceneGraphForBuilding`) both use it, which
  fixes the omission in section 2.2 and stops it from coming back.
- From the first slice, `elements` also holds the arrays of the existing kinds, as the same
  array objects that `graph.walls` and the others hold. A generic consumer can then iterate
  every kind at once, while the readers of the named arrays move one at a time.

### 5.3 Commands that act on any kind

Two commands replace the lists in the transform handlers:

- `elements/remove` with `{ elements: ElementRef[] }`
- `elements/translate` with `{ elements: ElementRef[], delta }`

Each handler groups the references by kind and calls the kind's pure function, which takes the
project and returns a project with new top-level slices. The handler assigns the slices that
changed. This keeps the two things that depend on whole-slice assignment: inverse capture and
memoization by reference (ADR-0005).

A function skips an id that names nothing, so a wall and one of its openings in the same
selection give the same result in any order of kinds (ADR-0263). A function that changes nothing
returns the project it received (ADR-0263). A function keeps the reference of every element it
leaves alone, so dirty tracking stays keyed by element (ADR-0263). The commands carry no floor
id: a stair and a chimney stack are not stored on a floor, so a kind that is stored on a floor
looks for its ids on every floor (ADR-0263). An opening has `remove` but no `translate`, because
its position is a distance along its host wall and it moves with the wall (ADR-0263).

A mixed selection is then removed in one command and one undo step. Today each furniture piece
costs its own undo step. The cascade from a wall to its openings stays inside the wall kind's
remove function until the host relation exists (section 10.2).

Duplicate, paste, and mirror are added the same way, with #428 and #429.

### 5.4 The fields, and the two kinds that bring each one

| Field (core)                      | Used by                                 | First two users         | Slice |
| --------------------------------- | --------------------------------------- | ----------------------- | ----- |
| `id`, `createNodeDeriver`         | scene graph deriver                     | chimney, roof           | 1, 2  |
| `planPrimitives(node, context)`   | plan drawing, SVG export                | roof, chimney           | 5     |
| `bounds(node)`                    | spatial index, marquee, zoom to fit     | every kind with a node  | 6     |
| `hitTest(node, point, tolerance)` | plan hit test                           | every kind with a node  | 6     |
| `hitPriority`                     | plan hit test order                     | every kind with a node  | 6     |
| `crossesRect(node, rect)`         | crossing marquee                        | every kind with a node  | 6     |
| `label(node, index, context)`     | accessible labels in the plan and in 3D | every kind with a node  | 6     |
| `remove(project, ids)`            | `elements/remove`                       | every stored kind       | 7     |
| `translate(project, ids, delta)`  | `elements/translate`, drag, nudge       | walls, dimensions, more | 7     |
| `copy` and `paste`                | clipboard, duplicate                    | walls, openings, more   | 13    |
| `mirror(project, ids, axis)`      | mirror                                  | walls, furniture, more  | 13    |
| `hostOf(stored)`                  | host relation                           | openings, then trim     | 14    |

`hitTest` returns the distance from the point to the element in millimeters, 0 inside an area,
and `null` for a miss. `crossesRect` is true when the element shares any part with the
rectangle, which keeps the crossing marquee exact where `bounds` alone would take every element
whose box overlaps. The window marquee reads `bounds` only. ADR-0262 is the record for both.

`remove`, `translate`, `copy`, `paste`, and `mirror` are optional. A kind without `translate`
cannot be moved by the shared operation, and the editor shows that by not offering the action. A
room is the example: it is derived and has nothing stored to move.

Fields the round names that this table does not have:

- The stored data shape stays in `core/model/`. A descriptor does not need to describe it
  until something generic reads it, and nothing does.
- Domain rules live in command handlers (ADR-0179). A descriptor field for them would
  duplicate that.

### 5.5 Plan primitives

A kind describes its plan drawing as data:

```ts
export type PlanPrimitive =
  | { shape: 'polygon'; points: readonly Point[]; layer: PlanLayer; style: PlanStyle }
  | { shape: 'polyline'; points: readonly Point[]; layer: PlanLayer; style: PlanStyle }

export interface PlanStyle {
  fill?: PlanInk
  stroke?: PlanInk
  dash?: 'hidden' // a line above the cut, such as an eave
}
```

- `PlanLayer` is a short ordered list in core that says where in the drawing a primitive goes:
  below the rooms, below the walls, at the walls, above the walls, annotation (ADR-0303 adds the
  first). No kind appears in it.
- `PlanInk` names a purpose (outline, cut fill, hidden line), and each output resolves it
  against its own palette. A primitive carries no color.
- Two drawers exist, each written once: the canvas drawer in the editor, which gains
  `setLineDash` on `PlanDrawingContext`, and the SVG writer in `core/export/svg/`. Both draw a
  primitive without knowing its kind.
- `planPrimitives` receives the floor being drawn. A roof over the floor below then gives its
  lines to the floor above, as the roof specification asks (section 10 of that document).

The existing kinds keep their hand-written passes for now. The plan drawing model (#690) defines
the full primitive set, with text, arcs, and sheets, and moves them. The two shapes here are the
start of that set. The owner chose this over waiting for #690 (decision 4 in section 15).

### 5.6 Engine: `ElementBuilder`

```ts
// engine/scene-view/element-builder.ts
export interface ElementBuilder<Node extends ElementSceneNode = ElementSceneNode> {
  readonly kind: string
  /** Builds or updates this kind's group for one floor. */
  reconcile(
    nodes: readonly Node[],
    context: FloorBuildContext,
    previous: KindBuild | undefined,
  ): KindBuild
}

export interface KindBuild {
  readonly group: THREE.Group
  /** Objects the previous build drew and this one does not. The scene view frees them later. */
  readonly retired: readonly THREE.Object3D[]
  /** The highest point of this build above the floor's elevation, in millimeters. */
  readonly top: number
}
```

- The unit is one kind on one floor. Walls need that: they are built together for a floor, with
  their openings and the plan geometry. Most kinds build one object for each node, and a helper
  gives them that with reuse:

  ```ts
  export function perNodeBuilder<Node extends ElementSceneNode>(options: {
    kind: string
    build(node: Node, context: FloorBuildContext): THREE.Object3D
    /** Whether a built object can be kept. The default compares node objects. */
    same?(previous: Node, next: Node, context: FloorBuildContext): boolean
    top?(node: Node): number
  }): ElementBuilder<Node>
  ```

  Rooms pass a `same` that compares by value, as `roomSceneNodeEqual` does today. Furniture
  passes one that also compares the readiness of its model.

- `FloorBuildContext` carries the inputs a floor build takes today: the floor node, the
  material provider of the floor's build lineage, paint, surface images, models, the edge
  overlay switch, and the plan geometry. It also has `nodesOf` for the floor, so that walls can
  read their openings.
- A builder sets `userData.element` on the root of each element and the surface reference on
  each mesh that takes a finish.
- Shadows and the edge overlay are applied by the scene view to every kind's group. A builder
  does not call them.
- `top` feeds the building height that the camera framing and the outside test read. Walls,
  roofs, and chimneys report one.

The built-in builders are listed once, in `engine/scene-view/builtin-builders.ts`. A kind with no
3D presence, such as a dimension, has no builder. A test compares the three registration lists
and fails when a kind is in one and not declared in the others. For the editor list it declares
two lists (ADR-0264): `HAS_NO_INSPECTOR` for a kind with no inspector section by design, which
holds the underlay, and `WAITS_FOR_ITS_INSPECTOR` for a kind whose section a later change builds.
A kind leaves the second list when its entry joins the editor list.

### 5.7 Editor: `ElementEditor`

Amended under ADR-0264, 2026-12-14.

```ts
// editor/elements/element-editor.ts
export interface ElementInspectorProps {
  readonly element: ElementRef
  /** Every node of the element in the building graph. */
  readonly nodes: readonly ElementSceneNode[]
  readonly project: Readonly<Project>
  readonly graph: SceneGraph
  readonly activeFloorId: string | null
  readonly dispatch: (command: Command) => void
}

export interface ElementEditor {
  readonly kind: string
  /** The inspector section for a selection of this kind. */
  readonly Inspector: ComponentType<ElementInspectorProps>
  /** What a screen reader hears after the label, for example ", 3.2 m". */
  readonly measure?: (node: ElementSceneNode, preferences: UnitPreferences) => string | null
  /** Where the proxy of the node sits. Without it, the center of the node's bounds. */
  readonly anchor?: (node: ElementSceneNode) => Point
  /** What a drag draws for the node. Without it, the box of the bounds of a node that can move. */
  readonly moveGhost?: (node: ElementSceneNode) => readonly PreviewSegment[]
}

export interface ElementEditorRegistry {
  readonly editors: readonly ElementEditor[]
  editor(kindId: string): ElementEditor | undefined
}

export function createElementEditorRegistry(
  editors: readonly ElementEditor[],
): ElementEditorRegistry
```

The inspector looks up the editor entry for the kind of the one selected element and renders its
`Inspector`. The branches in `SelectionInspector` became entries. A section receives everything
it reads as props, so it is a plain function of them. `nodes` holds every node of the element in
the building graph, and a section edits the node on the active floor, or the first node when the
active floor has none. The inspector title is the element's label, for any one selected element,
also for a kind with no entry.

The registry keeps the order it is given and throws for a kind registered twice. The built-in
entries are listed once, in `editor/elements/builtin-editors.ts`, and a React context gives the
registry to the editor with that list as its default. Each kind keeps its entry and its section
in `editor/elements/<kind>/`.

`measure`, `anchor`, and `moveGhost` are optional. The plan proxies read the first two, and the
drag reads the third, so no shared editor file names a kind for them. The wall, room, opening, and
dimension entries carry `measure` and `anchor`. The wall and dimension entries carry `moveGhost`,
and any other kind that can move shows the box of its bounds during a drag (ADR-0263). The three
fields arrive with the second pull request of the editor registry plan.

`tool?` is a `ToolEntry` (`editor/tools/tool-entry.ts`, ADR-0272). It holds the label, the
cursor, the chip placement, the rail options, and the pointer-handler hook. Tools that belong to
no kind are direct entries in `BUILTIN_TOOLS`. The owner ruled that the small entry is built
ahead of the tool contract (decision 5).

## 6. How a kind flows through the layers

1. Core: the kind's deriver turns stored records into scene nodes under `elements`.
2. Core: the plan drawers and the hit test read the kind's descriptor for those nodes.
3. Engine: the scene view finds the kind's builder and reconciles its group on each floor.
4. Engine: a pick walks up from the hit mesh to `userData.element`.
5. Bridge: the pick goes into the selection as a reference.
6. Editor: the inspector shows the kind's section. Delete and move send `elements/remove` and
   `elements/translate`.

Nothing in steps 2 to 6 names a kind.

## 7. The scene view object

### 7.1 What it is

One object in `engine/scene-view/` that owns the 3D scene for one view. It is built in two
stages (decision 2).

Stage one, the scene content:

```ts
// engine/scene-view/scene-view.ts
export interface SceneViewInput {
  graph: SceneGraph
  paint?: Paint
  images?: SurfaceImages
  models?: FurnitureModelLookup
  ground?: TextureAppearance
  edgeOverlay: boolean
  showRoof: boolean
}

export interface SceneView {
  /** The root to draw. It changes only when the drawable content changed (ADR-0231). */
  readonly root: THREE.Object3D
  /** Bounds, building top, and framing for the content last given to `update`. */
  readonly extent: SceneExtent
  update(input: SceneViewInput): void
  pick(request: ScenePickAt): ScenePick // { element, surface }
  /** Called after a frame drew `root`. Frees what earlier updates retired (ADR-0226). */
  frameDrawn(): void
  /** Counts of live geometries, materials, and textures that this view owns. */
  resourceCounts(): SceneResourceCounts
  dispose(): void
}

export function createSceneView(options: { builders: ElementBuilderRegistry }): SceneView
```

Stage two adds the canvas: `createSceneView({ canvas, builders, backend })`, with `render()`,
`resize()`, and the camera.

### 7.2 What moves where in stage one

- `bridge/react/floor-build.ts`, `framed-scene-reconciler.ts`, and `framed-scene.ts` move to
  `engine/scene-view/`. They have no React in them.
- Their per-kind code (`FloorEntities`, the four `reuseOrBuild` functions) becomes four
  registered builders that wrap the existing build functions in `engine/scene/`.
- `engine/scene/build-scene.ts` and the per-kind lists in `floor-subgroups.ts` are removed. A
  full build is the first `update` of a new scene view.
- The harness creates a scene view, calls `update` once, and draws. The live view keeps one
  scene view and calls `update` on each change. The empty scene graph is handled inside the
  view, with no second path.
- The deferred release of ADR-0226 moves inside the view with its rules unchanged: three
  long-lived owners, one material provider for each floor build lineage, and nothing freed
  before the frame that stops drawing it. `frameDrawn` replaces `releaseRetired`.
- The hooks in `bridge/react/use-framed-scene.ts` shrink to: create the view, call `update`,
  mount `root`, call `frameDrawn`, and dispose.
- The scene still mounts through the existing canvas as a `<primitive>`. Lighting, ambient
  occlusion, the camera, and the near-wall fade stay where they are in stage one.

### 7.3 Updating without change sets

The round says the view is updated from a scene graph and a change set. Change sets come from
the command layer, which is not built. Stage one therefore finds what changed the way the
reconciler does now, by comparing references, and the deriver rules in section 5.1 keep that
cheap: an unchanged kind is one array comparison.

When change sets exist, `update` takes one as an optional second argument and uses it to skip
comparisons. The result of an update never depends on it, so a wrong or missing change set
costs time and leaves the picture as it should be.

### 7.4 Tests that hold the two epics' claims

- The same-scene test. For every harness fixture, a new view updated once and a view that
  reached the same scene graph through a sequence of edits hold equal scenes: the same
  elements, with equal geometry attributes, material parameters, and transforms. This test
  replaces the rule that two code paths be kept in step by hand.
- The resource test. After a run of edits and undos that ends on the first scene graph, with
  `frameDrawn` called between them, `resourceCounts()` equals its first value. A harness test
  checks the renderer's own memory counters the same way.
- The slice that introduces the view changes no scene baseline in either family.

### 7.5 Stage two

Stage two finishes #689. The view takes a canvas and owns:

- the renderer and its release (ADR-0197),
- the lighting rig and the shadow setup,
- the post-processing pipeline,
- the tone-mapping operator, written from one place in the frame function,
- the order of work in a frame, as one function that lists the steps: apply the pending update,
  step the camera, apply the near-wall fade, update the lights, write the tone mapping, draw,
  free what was retired, and publish the drawn revision. The plan for stage two takes the exact
  order from what the hooks do today and records it in that function.
- the camera objects, driven by camera state that moves from the bridge store into `session/`.
  ADR-0170 is superseded in that part when this lands.

`bridge/` then mounts the view on a canvas element and forwards size, input, and state.

Stage two also removes the React binding for Three.js from the live view and the harness
(decision 3). The view creates the renderer and runs the frame loop itself, so the binding's own
tone-mapping write and the renderer workaround of ADR-0197 go away. ADR-0197 is superseded in
that part when this lands.

The first 3D builder for stairs (#169) is the paired feature of this epic. It can be written as
soon as stage one is in, because it only registers a builder for a kind that exists.

## 8. Moving the existing kinds

The existing kinds move a field at a time, in the slice that introduces the field. Each move
wraps a function that exists and deletes the list that called it.

| Kind      | Reference                       | Notes                                                                                                                                             |
| --------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wall      | `wall:<id>`, unchanged          | Builder is per floor and reads openings and plan geometry. Its remove function keeps the cascade to openings. It moves last (section 13, risk 3). |
| Opening   | `opening:<id>`, unchanged       | First user of the host relation.                                                                                                                  |
| Room      | `room:<room key>`, unchanged    | Derived, so no `remove` or `translate`. Its id follows ADR-0203 when room records land.                                                           |
| Stair     | `stair:<id>`, unchanged         | Stored on the project. No 3D builder until #169. Gains the Delete key and marquee selection.                                                      |
| Furniture | raw id becomes `furniture:<id>` | The engine tag, the plan hit test, the selection, and the delete command change together in slice 6. Gains `extensions`.                          |
| Dimension | `dimension:<id>`, unchanged     | No builder.                                                                                                                                       |
| Underlay  | `underlay:<id>`, unchanged      | No builder. Gains delete through the shared operation.                                                                                            |

The derivation of the existing kinds moves into `createNodeDeriver` in its own slice (slice 10),
after the fields that users see. It changes no behavior.

When the last reader of a named array (`graph.walls` and the others) has moved to `nodesOf`, the
array is removed from `SceneGraph`.

## 9. Roofs, chimneys, and porches as kinds

### 9.1 Chimney

- Core: the chimney kind's deriver is today's `createChimneyNodeCache`, now given the roof
  height query, so a stack ends above the roof as ADR-0254 describes. Its nodes move from
  `chimneys?` to `elements.chimney`. All nodes of a stack carry the stack's reference.
- Engine: a per-node builder makes the masonry segment and the cap, with the `chimney` surface
  reference and a masonry role. `top` is the top of the stack.
- Plan: one filled polygon on each floor crossed. The SVG export's chimney code becomes the
  kind's `planPrimitives`.

### 9.2 Roof

- Core: the roof kind's deriver calls `deriveRoofGeometry` and adds what ADR-0255 left to the
  view wiring: the visible convex pieces of each plane, the surface reference and texture frame
  of each plane, and the thickness of each gable-end wall. The node follows section 6.6 of the
  roof specification, with heights relative to the host floor. It is memoized on the roof and
  the floor values the derivation reads.
- Engine: a per-node builder makes the planes, gable-end walls, soffits, and fascias, with the
  roofing and trim roles the roof specification names. `top` is the highest ridge.
- The scene view hides the roof kind's groups when `showRoof` is off. The level cut removes a
  roof above the cut in the scene graph scoping, as it removes the floors above (ADR-0222).
- Plan: the eave, rake, and abutment edges as hidden lines, and ridges, hips, and valleys as lighter hidden lines, in the
  layer above the walls, as section 10 of the roof specification says (ADR-0261). The "Roof
  lines" toggle filters that layer.

### 9.3 Porch

A porch (#79) is the first kind written entirely against the descriptors: stored records on the
floor, a deriver, a builder that makes deck, columns, piers, beam, railing, steps, and roof
body, plan primitives, an inspector entry, and a tool entry. The acceptance test for the porch
slice includes a check of the change itself: outside the porch's own files, it touches only the
registration lists, the schema, and the migration.

### 9.4 What replaces the earlier wiring text

The roof specification says that `SceneGraph` gains `roofs`, `porches`, and `chimneys`, and that
builders are added to `floor-subgroups.ts` and wired in two places (its sections 6.6 and 11).
The chimney plan's cycles 9 to 22 follow the same pattern. Under this design those become
entries under `elements` and registered builders. The model, the derived geometry, the surfaces,
and the acceptance criteria of those documents stand. Section 14.4 lists the text to update.

## 10. The rest of the descriptor epic

### 10.1 Registries at run time

- `session/` owns a registry context: the built-in registries merged with those of the
  installed packs, through `mergeRegistries`.
- Core functions receive registries as a parameter. The scene graph deriver gets them in
  `DerivationContext`, the engine in `FloorBuildContext`, and the editor from a hook.
- The eleven direct imports of `builtinElementTypes` are replaced by reads from the context.
- `ElementType.category` becomes a kind id, so a pack can add types to any kind that declares a
  type registry.
- A project records the registry versions it was saved with, as it does now.

This work shares no files with the roof slices and can run as its own lane at any time.

### 10.2 The host relation

Openings attach to a wall through `hostWallId`. Trim and wall features (#364) need the same
thing. The general relation, a `hostOf` field with a shared rule for what happens to the hosted
element when the host moves or is removed, is designed when the second hosted kind arrives, so
that it is drawn from two real cases. Until then the wall kind's remove function keeps the
cascade.

### 10.3 Common attributes

Furniture gains `extensions`. It is an optional field and needs a schema revision with no
change to existing data. A per-element phase for renovation comparison (#494) would join the
common attributes here if that feature takes that shape.

## 11. What done means for each epic

For #688, from section 7 of the round:

1. Every existing kind has a descriptor, and no shared operation names a kind. A test scans the
   shared operations for kind ids and node prefixes.
2. Move, copy, marquee, delete, and export handle every registered kind that declares the
   field.
3. The selection, hit results, and 3D picking carry the same element reference.
4. A pack adds an element type as data at run time.
5. Furniture has `extensions`.

For #689:

1. The harness and the live view produce the same scene from the same scene graph, shown by the
   test in section 7.4.
2. GPU resource counts return to their starting values after repeated edits.
3. One module writes the tone-mapping operator, and the frame order is one function.
4. `bridge/` mounts the view and holds no scene assembly. Camera state is in `session/`.

Stage one meets points 1 and 2 of #689. Stage two meets points 3 and 4.

## 12. What this needs from the command layer and the kernel

### 12.1 The command layer (#686)

The round orders it first because shared operations and tools emit transactions. This design
needs less than that:

- A mixed delete or move in one undo step needs one command that handles every kind. It does
  not need a transaction. Section 5.3 provides the command.
- Live feedback while dragging is the transaction's job and stays with #686.
- When the typed command map lands, the two generic commands get typed entries like any other
  command.
- Change sets are optional for the scene view (section 7.3).

Nothing here has to be redone when #686 lands. The owner ruled that this work goes ahead of
#686 (decision 6).

### 12.2 The kernel (#687)

Descriptors read the plan geometry, which is on `main`. Two parts are still open:

- Room records. The room kind's id follows them. The room kind moves after they land, or moves
  with the derived key and changes only the id later.
- Arc walls. That lane edits the wall builder and the wall hit test. The wall kind therefore
  moves last, and its descriptor wraps the wall functions without changing them.

## 13. Risks

1. A descriptor can become a place where everything is optional. The round names this risk.
   The rule of two users (section 5.4) answers it, and the review of each slice checks the
   table.
2. Moving the live assembly can break the live view. The reconciler is the code users see, and
   only part of it has pixel coverage. Slice 3 moves the files first with no change to their
   bodies, then replaces the per-kind code, and must change no baseline in either family. The
   same-scene test lands before `build-scene.ts` is removed, so the two paths are compared
   while both exist.
3. This work can collide with the kernel lane. Arc walls change wall code while this work
   moves it.
   Walls move last, and the file moves of slice 3 are agreed with that lane before they start.
4. `elements` on the scene graph and `element` on every node are required fields on shared
   types, and they break hand-built fixtures. The slice counts the construction sites first and
   adds a test helper, as the project has had to do before.
5. Walls do not fit a builder that makes one object for each node. The builder unit is a kind
   on a floor for that reason (section 5.6).
6. Updates may get slower, because generic iteration replaces direct calls. The cost is one
   lookup for each kind on each floor in each update. The performance baseline of the round
   measures an edit before and after slice 3.
7. Two stages leave the view half-owned for a time. Between the stages the scene content has
   one owner, and the renderer and the frame are still spread over hooks. #689 stays open until
   stage two. The roof does not need stage two.
8. The plan primitives may be designed twice. The two shapes of section 5.5 arrive before the
   plan drawing model. They are kept small so that #690 extends them.
9. The registration lists can drift. A kind could be registered in core and forgotten in the
   engine. The test in section 5.6 catches it.
10. The roof specification and the chimney plan describe hand wiring and go stale. They are
    updated in the first slice that contradicts them, with ADR-0257 and ADR-0258 as the reason.
11. Removing the React binding is a large change, and the owner ruled that it is made
    (decision 3). Fifteen files import it. It is in stage two, after the test building of the
    roof specification draws, and gets its own plan.

## 14. Slices

Each slice is one pull request with red, green, and blue cycles. The implementation plan gives
the cycles.

The owner's ruling on decision 7 sets the order. Slice 1 comes first, then slices 2 and 3 side
by side, then slice 4. Slices 5 to 9 follow, then the porch (slice 11), then slices 10 and 12
to 17. The slice numbers are names and are kept as first written, so slice 11 runs before
slice 10.

### 14.1 To the first roof in the 3D view

| Slice | Content                                                                                                                                                                                                                                                | Needs | Visible result                                         |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- | ------------------------------------------------------ |
| 1     | Core: `ElementRef`, the key functions, `ElementKind`, the kind registry, `ElementSceneNode`, `SceneGraph.elements`, `nodesOf`, one scoping function. The chimney is the first kind. The SVG export reads chimneys through `nodesOf`.                   | none  | none; the building scope no longer drops chimney nodes |
| 2     | Core: the roof kind and the roof scene node, with visible pieces, surface references, texture frames, and gable-end wall thickness. The chimney deriver receives the roof height.                                                                      | 1     | none                                                   |
| 3     | Engine: the scene view, stage one. `ElementBuilder`, the builder registry, the four existing 3D kinds registered. The live view and the harness both use it. The same-scene test and the resource test. `build-scene.ts` removed. No baseline changes. | 1     | none                                                   |
| 4     | Roof and chimney builders, their material roles, shadows, the building top, "Show roof", the level cut over a roof, harness fixtures, and baselines in both families.                                                                                  | 2, 3  | **a roof and chimney stacks in the live 3D view**      |

Slice 4 is the first slice that gives a roof in the live 3D view. Slices 2 and 3 share no files
and can run as two lanes after slice 1, so the roof is three pull requests deep on the longest
path.

After slice 4, a click on a roof or a chimney in 3D selects it, because the builder tags it and
the selection takes the key. Painting a roof plane works through the surface reference. The
inspector shows nothing for it until slice 8.

Until a roof tool exists, a roof enters a project through the commands, from a fixture or an
imported file. The Roof tool belongs to the roof specification. It registers through the tool
entry of slice 9 (decision 5). Slice 9 needs only slice 2, so it can be built beside slice 4.

### 14.2 The plan view and editing

| Slice | Content                                                                                                                                                                                                         | Needs | Visible result                                                    |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ----------------------------------------------------------------- |
| 5     | Plan primitives in core, the generic pass in the canvas drawer with `setLineDash`, the generic pass in the SVG export, the "Roof lines" toggle.                                                                 | 2     | roofs and chimneys in the plan view and the SVG                   |
| 6     | The element reference in the selection store, the plan hit test, the marquee, and the 3D pick. `bounds`, `hitTest`, `crossesRect`, `hitPriority`, and `label` for every kind. Furniture takes its prefixed key. | 1     | roofs and chimneys selectable in the plan; furniture labels fixed |
| 7     | `elements/remove` and `elements/translate`, with `remove` on every kind that stores something and `translate` on each of them but the opening (ADR-0263). Delete, nudge, and drag-move go through them.         | 6     | a mixed delete is one undo step; stairs and underlays delete      |
| 8     | The editor registry. The inspector branches become entries. Roof and chimney inspector sections.                                                                                                                | 6     | roof and chimney fields in the inspector                          |
| 9     | Tool entries in the editor registry, with the Roof and Chimney tools as the first two.                                                                                                                          | 2     | roofs and chimneys can be drawn                                   |

Slices 5, 6, and 9 do not depend on one another. The owner can put slice 9 first if drawing a
roof matters more than seeing it in the plan.

### 14.3 The porch, then the rest of both epics

Slice 11 comes first in this group (decision 7).

| Slice | Content                                                                                                                                                                             | Needs   |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 10    | The derivation of each existing kind moves into its `createNodeDeriver`. The named arrays leave `SceneGraph`. Walls last.                                                           | 7       |
| 11    | The porch kind (#79), against the descriptors only.                                                                                                                                 | 5, 8, 9 |
| 12    | The stair 3D builder (#169).                                                                                                                                                        | 3       |
| 13    | `copy`, `paste`, and `mirror`; duplicate and paste (#428) and mirror (#429) for every kind.                                                                                         | 7       |
| 14    | The host relation, with the first trim or wall feature kind (#364).                                                                                                                 | 10      |
| 15    | `extensions` on furniture, with the schema revision.                                                                                                                                | none    |
| 16    | Registries at run time: the registry context in `session/`, packs merged in, the direct imports removed.                                                                            | none    |
| 17    | The scene view, stage two: renderer, frame order, tone mapping, lighting, camera state in `session/`. The React binding for Three.js is removed from the live view and the harness. | 3       |

Slices 15 and 16 can run at any time. Slice 17 is several pull requests and gets its own plan.

### 14.4 Documents to update

- The roof specification, sections 6.6, 11, and 14.1: the scene graph fields and the builder
  wiring.
- The chimney plan, cycles 9 to 22: planned again against slices 4 to 9.
- The refactor round, section 6: stage 5 (descriptors) and the first part of stage 6 (the scene
  view) now come before stage 3 (commands), by decision 6. The text is updated in slice 1.
- `ARCHITECTURE.md`: the scene view in the engine and the element folders, when slice 3 lands.
- ADR-0170: superseded in part when camera state moves, in slice 17.
- ADR-0197: superseded in part when the React binding for Three.js is removed, in slice 17.

## 15. Owner rulings

The owner ruled on all seven decisions on 2026-12-07 and took the first option of each. The
options are kept as they were offered, so that the trade-offs stay on record. Each decision
states the ruling first.

### Decision 1: what the first roof in 3D waits for

Ruling: option 1. The scene assembly is unified in slice 3 before the roof builder is written.

1. **One scene assembly first (slice 3), then the roof builder.** Chosen. The roof is written
   once, against the code users see, and the baselines cover that code. It costs one pull
   request that changes no pixels before the roof appears, and that pull request moves the live
   view's assembly, which is the riskiest move in this document.
2. **Register builders now and loop over them in both existing assemblies.** The roof appears
   one pull request sooner. Both assemblies are edited, the rule to keep them in step by hand
   stays, and the live reuse rules for roofs are written against code that slice 3 then
   replaces.

Hand wiring in both paths, as the chimney plan described, was already ruled out by the ruling on
question 10.

### Decision 2: the scene view in one stage or two

Ruling: option 1. The scene view is built in two stages.

1. **Two stages: scene content first, then the renderer and the frame.** Chosen. The roof needs
   only the first. The first stage is a move of plain modules and can be shown to change
   nothing. #689 stays open across the stages, and the frame order stays undocumented until the
   second.
2. **One stage.** The epic closes in one piece and the view never exists half-owned. The roof
   then waits for the camera, lighting, and post-processing moves, which are several pull
   requests with their own risk.

### Decision 3: whether the React binding for Three.js stays under the 3D view

Ruling: option 1. Stage two removes the binding from the live view and the harness. The owner
decided this now and did not leave it to the planning of stage two.

1. **Remove it from the live view and the harness in stage two.** Chosen. The scene view then
   owns the renderer and the loop directly, the binding's own tone-mapping write and the
   renderer workaround of ADR-0197 go away, and the frame order is one function with nothing
   else scheduling work. The fifteen files that import the binding are rewritten, and it is the
   largest change in either epic.
2. **Keep it as the host.** The binding creates the canvas and runs the loop, and the scene view
   is called from one hook. Much less is rewritten. The order of work in a frame still depends
   on hook priorities, and the workarounds stay.
3. **Decide when stage two is planned.** Nothing before slice 17 depends on the answer.

### Decision 4: how a new kind draws in the plan before the plan drawing model exists

Ruling: option 1. Plan primitives go into core now.

1. **Plan primitives in core now, two shapes, as the start of #690 (section 5.5).** Chosen.
   Roofs and chimneys reach the canvas and the SVG through one description. #690 inherits a
   primitive type that was designed for three kinds and may have to change it.
2. **Wait for #690.** The primitive set is designed once, with text and sheets in view. Roofs
   and chimneys have no plan drawing until that epic is planned and its first slices land.
3. **A canvas draw function for each kind in the editor entry.** It is the least new design. The
   SVG export needs a second function for each kind, and both are rewritten under #690.

### Decision 5: how a new kind gets a placement tool before the tool contract exists

Ruling: option 1. A small tool entry goes into the editor registry in slice 9.

1. **A small tool entry in the editor registry now (slice 9).** Chosen. The Roof and Chimney
   tools register in one place, and the tools panel, the labels, the cursor, and the pointer
   composition read the registry. The tool itself is written in today's hook style and is
   ported when #691 lands.
2. **Wait for #691.** Tools are written once, as state machines. No roof can be drawn in the
   application until then, so the test building would come from an imported file.
3. **Wire the two tools by hand, as stairs are.** This is the fastest way to a drawable roof and
   goes against the ruling on question 10.

### Decision 6: going ahead of the command layer

Ruling: option 1. This work goes ahead of #686.

1. **Go ahead of #686.** Chosen. Section 12 shows that nothing here is redone when it lands. The
   round's written order (stage 3 before stage 5) changes, and the generic commands are untyped
   until then, like every other command.
2. **Build the typed command map and transactions first.** The round's order holds, and the
   shared operations are written once against transactions. The roof views wait for an epic
   that has no plan yet.

### Decision 7: what follows the first roof

Ruling: option 1. The house comes first: slices 5 to 9, then the porch (slice 11), then the
rest.

1. **The house first: slices 5 to 9, then the porch (11), then the rest.** Chosen. The test
   building gets its views, inspector, and tools as early as possible. The paired features of the
   round (#428, #429, #169) and the run-time registries come after, and #688 stays open longer.
2. **The epics first: slices 6, 7, 10, 13, and 16 before the plan view and tools for roofs.**
   Both epics close sooner and the hand lists go away earlier. The test building waits.
3. **Two lanes.** The house slices and the epic slices run side by side where they share no
   files (15, 16, and 12 beside anything; 13 beside 8 and 9). This is the fastest overall and
   needs the most review time from the owner at once.
