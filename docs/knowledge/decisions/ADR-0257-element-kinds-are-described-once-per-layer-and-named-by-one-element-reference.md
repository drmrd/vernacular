---
slug: decisions/ADR-0257-element-kinds-are-described-once-per-layer-and-named-by-one-element-reference
title: 'ADR-0257: Element kinds are described once per layer and named by one element reference'
type: decision
tags: [element-kinds, descriptors, element-reference, selection, scene-graph, registries, roofs]
related:
  [
    decisions/ADR-0005-command-pattern-framework-captured-inverse,
    decisions/ADR-0006-registry-pattern,
    decisions/ADR-0018-scene-graph-derivation,
    decisions/ADR-0179-domain-rules-in-command-handlers,
    decisions/ADR-0203-room-records-bind-to-rooms-by-wall-faces-and-an-anchor,
    decisions/ADR-0224-one-3d-pick-gives-the-selection-and-the-paint-target,
    decisions/ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity,
    decisions/ADR-0254-a-chimney-stack-is-derived-as-one-segment-for-each-floor-it-crosses,
    decisions/ADR-0255-the-roof-core-lands-as-pure-functions-ahead-of-the-views,
    decisions/ADR-0258-one-scene-view-object-builds-the-3d-scene-for-the-live-view-and-the-harness,
  ]
sourceFiles:
  [
    docs/specs/2026-12-07-element-descriptors-and-scene-view.md,
    docs/specs/2026-11-14-architecture-refactor-round.md,
    docs/specs/2026-12-04-roofs-and-porches.md,
    core/scene/scene-graph.ts,
    core/scene/scene-graph-deriver.ts,
    core/scene/scene-graph-assembly.ts,
    core/scene/scene-graph-for-floor.ts,
    core/scene/chimney-scene-node.ts,
    core/elements/element-ref.ts,
    core/elements/element-kind.ts,
    core/elements/builtin-kinds.ts,
    core/scene/scene-graph-of.ts,
    core/scene/nodes-of.ts,
    core/scene/scene-scope.ts,
    core/scene/chimney-kind.ts,
    core/scene/roof-kind.ts,
    core/commands/handlers/transform-commands.ts,
    core/clipboard/clipboard.ts,
    core/registries/registry.ts,
    core/registries/element-types.ts,
    bridge/selection/selection-store.ts,
    bridge/react/view-scene-graph.ts,
    editor/plan/hit-test.ts,
    editor/plan/draw-plan.ts,
    editor/shell/inspector.tsx,
    editor/commands/editor-commands.ts,
  ]
status: current
updated: 2026-12-17
---

# ADR-0257: Element kinds are described once per layer and named by one element reference

## Status

Accepted. Proposed on 7 December 2026 with the design in
`docs/specs/2026-12-07-element-descriptors-and-scene-view.md`, and accepted by the owner the same
day. Section 15 of that document records the rulings. Four of them bear on this decision:

- Plan primitives go into `core/` now, ahead of the plan drawing model (decision 4).
- A small tool entry goes into the editor registry now, ahead of the tool contract (decision 5).
- This work goes ahead of the command layer (decision 6).
- After the first roof draws in 3D, the plan view, the inspector, and the tools for roofs and
  chimneys come first, then the porch, then the rest of the epic (decision 7).

Core now has the element reference, the kind registry with the chimney and roof kinds, `SceneGraph.elements`, `nodesOf`, and `scopeSceneGraph`. The kinds also carry `planPrimitives`, and the plan canvas and the SVG export both draw what it returns (ADR-0261). The scene view builds each kind through its element builder in `engine/scene-view/`, with builders for rooms, walls, openings, furniture, chimneys, and roofs, and a framed scene reconciler. The plan is `docs/plans/2026-12-07-element-descriptors-and-scene-view.md`.

## Context

The refactor round asks for a descriptor for each kind of element, one element reference, and
registries resolved at run time (epic #688), and leaves the names and signatures to an area
specification. Three things made the design due now.

Roofs and chimney stacks are stored and derived in `core/`, and the owner ruled that their views
wait for the descriptors and the scene view object, so that no new kind is wired in by hand
(ADR-0255). The chimney plan counted about 26 shared files that hand wiring would edit.

The code has no element reference. An element is a string whose form depends on the place.
Furniture is selected under its raw id while its scene node has a prefixed id, and about 41
production files build or strip a prefix.

Each shared operation keeps its own list of kinds. Delete, move, copy, marquee, hit test, plan
drawing, export, the inspector, the labels, the 3D builders, and the scene graph scoping each
name the kinds they handle, and the lists disagree. The building scope of the scene graph was
not updated when chimney nodes were added, so it drops them.

The round orders the command layer (#686) before this work. That layer is not built.

## Decision

### One element reference

`ElementRef` is `{ kind, id }` in `core/elements/`. `kind` is the id of a registered kind and is
a plain string, with no union type behind it. `id` is the stored id of the element.

`elementKey(ref)` gives the text form `<kind>:<id>`, and `parseElementKey` reads it back by
splitting at the first colon. For every kind except furniture the key equals the prefixed id in
use today. Code that still passes strings therefore keeps working while the code around it
moves to references. Furniture takes the key `furniture:<id>` everywhere, and its raw id leaves
the selection, the hit test, and the engine.

The selection, the plan hit test, the marquee, and the 3D pick carry the reference. Commands
that act on any kind take a list of references. A command that belongs to one kind keeps its own
parameters. A floor and the ground have no element reference. A surface reference stays the name
of a face that takes a finish, and a 3D pick returns both.

### Scene nodes carry the reference

Every scene node of an element has `id`, `kind`, `element`, and `floorId`. The node id is unique
among nodes. The element is what a click selects. For most kinds the node id is the key of the
element. A chimney stack has one node for each floor it crosses and one element.

### The scene graph holds nodes by kind

`SceneGraph.elements` holds the nodes of each kind under the kind id, and `nodesOf(graph, kind)`
is its typed reader. One scoping function filters every kind by floor, and both the floor scope
and the building scope use it. The named arrays (`walls`, `rooms`, and the others) stay until
their readers have moved, and `elements` holds the same array objects in the meantime.

### A kind is described once in each layer

- `core/`: `ElementKind`, which starts with `id` and `createNodeDeriver`. A deriver reads the
  project and a derivation context, never the nodes of another kind, and owns its memoization.
  It returns the same array and the same node objects when their inputs did not change.
- `engine/`: `ElementBuilder`, which builds or updates the kind's group for one floor (ADR-0258).
- `editor/`: `ElementEditor`, with the inspector section and, if the kind has one, a placement
  tool entry.

The three parts share the kind id. Each layer lists its built-in kinds in one file, and the
registry is passed as a value. A test compares the lists.

### A field is added when two kinds use it

The core descriptor grows by `planPrimitives`, `bounds`, `hitTest`, `hitPriority`, `label`,
`remove`, `translate`, `copy`, `paste`, `mirror`, and `hostOf`, each in the slice where two kinds
need it. The stored data shape and the domain rules are not descriptor fields. The model types
stay in `core/model/`, and the rules stay in command handlers (ADR-0179).

### Two commands act on any kind

`elements/remove` and `elements/translate` take element references, group them by kind, and
call the kind's pure function. The handler assigns the top-level slices that changed, which
keeps inverse capture and memoization by reference (ADR-0005). A mixed selection is removed in
one undo step.

### A kind draws in the plan as data

`planPrimitives` returns polygons and polylines with a layer and a named ink. The canvas drawer
and the SVG writer each draw a primitive without knowing its kind. Roofs and chimneys are the
first users. The existing kinds keep their hand-written passes until the plan drawing model
(#690) moves them. The owner chose this over waiting for #690 (decision 4).

### Roofs and chimneys are the first two kinds

The chimney kind's deriver is the existing chimney node cache, now given the roof height. The
roof kind's deriver calls `deriveRoofGeometry` and adds what ADR-0255 left to the view wiring.
The `roofs`, `porches`, and `chimneys` fields that the roof specification planned for the scene
graph become entries under `elements`.

### This work goes ahead of the command layer

A mixed delete or move in one undo step needs one command that handles every kind. It does not
need a transaction. The two generic commands get typed entries when the typed command map lands.
Nothing in this decision is redone then. The owner confirmed the order (decision 6), which
changes the stage order written in the refactor round.

## Alternatives considered

- A union type for the kind gives exhaustive switches. It is also a shared list that every new
  kind edits, and exhaustive switches over kinds are what the descriptors remove.
- A reference object could be the member of every set and map. Objects do not compare by
  value, so the selection would need its own equality everywhere. The key form keeps sets, map
  keys, and stored view state simple.
- Each new kind could get one more named array. This is what ADR-0018 described and what the
  roof specification planned. Every scoping function and every hand-built scene graph then changes
  for each kind, and one such list has already missed a field.
- One descriptor object could serve all layers. The engine part imports Three.js and the
  editor part imports React, and `core/` may import neither.
- The full descriptor could be written up front. The round names this as a risk: a field with
  one user has no second case to shape it.
- The work could wait for the command layer. The roof views would then wait for an epic that
  has no plan, for a dependency this design does not have.
- Roofs and chimneys could wait for the plan drawing model (#690) and the tool contract (#691)
  before they draw in the plan or get a tool. Each would be designed once. The test building of
  the roof specification would have no plan drawing and no drawing tool until both epics were
  planned and under way.

## Consequences

- A new kind is its own files and one registration line in each layer that describes it.
- Every hand-built scene graph and scene node in the tests gains a field. The slice that adds
  the fields counts those sites first.
- Furniture changes its selection id. Nothing stored depends on the raw form.
- While the existing kinds move, the named arrays and `elements` hold the same nodes. The
  arrays are removed kind by kind.
- The roof specification's text on scene graph fields and builder wiring, and cycles 9 to 22 of
  the chimney plan, are replaced by the slices of the new specification.
- The two shapes of plan primitive arrive before the plan drawing model and may change under it.

## Known limits and follow-ups

- The host relation is designed when a second hosted kind exists (#364). Until then the wall
  kind's remove function keeps the cascade to openings.
- Registries at run time, with a registry context in `session/` and packs merged into it, are
  part of #688 and have their own slice.
- Furniture gains `extensions` in a schema revision of its own.
- The room kind's id follows ADR-0203 when room records land.
- The placement tool entry is a stopgap until the tool contract (#691) exists. The tools that
  register through it are ported then.

Note, 2026-12-17: the tool contract now exists as the tool registry, and the stopgap is gone.
A tool is a `ToolEntry` that hangs off its kind's editor as `ElementEditor.tool`
([[ADR-0272-a-tool-is-one-entry-in-a-tool-registry-and-its-readers-name-no-tool]]).

## References

- `docs/specs/2026-12-07-element-descriptors-and-scene-view.md`
- `docs/specs/2026-11-14-architecture-refactor-round.md`, sections 5.5, 6, 7, and 10
- [[ADR-0258-one-scene-view-object-builds-the-3d-scene-for-the-live-view-and-the-harness]]
- [[ADR-0255-the-roof-core-lands-as-pure-functions-ahead-of-the-views]]
- [[ADR-0254-a-chimney-stack-is-derived-as-one-segment-for-each-floor-it-crosses]]
- [[ADR-0018-scene-graph-derivation]]
- [[ADR-0006-registry-pattern]]
