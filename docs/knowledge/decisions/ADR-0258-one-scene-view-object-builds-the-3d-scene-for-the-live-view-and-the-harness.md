---
slug: decisions/ADR-0258-one-scene-view-object-builds-the-3d-scene-for-the-live-view-and-the-harness
title: 'ADR-0258: One scene view object builds the 3D scene for the live view and the harness'
type: decision
tags: [scene-view, engine, live-view, harness, reconciler, gpu-resources, tone-mapping, roofs]
related:
  [
    decisions/ADR-0018-scene-graph-derivation,
    decisions/ADR-0170-scene-session-state-in-a-bridge-provider,
    decisions/ADR-0175-session-layer-for-application-state,
    decisions/ADR-0197-scene-renderer-lifecycle,
    decisions/ADR-0222-public-beta-scope-of-stairs-and-the-cutaway,
    decisions/ADR-0224-one-3d-pick-gives-the-selection-and-the-paint-target,
    decisions/ADR-0226-a-replaced-scene-build-frees-what-it-owns-once-it-is-no-longer-drawn,
    decisions/ADR-0231-the-live-3d-readiness-signal-names-the-drawn-revision,
    decisions/ADR-0255-the-roof-core-lands-as-pure-functions-ahead-of-the-views,
    decisions/ADR-0257-element-kinds-are-described-once-per-layer-and-named-by-one-element-reference,
  ]
sourceFiles:
  [
    docs/specs/2026-12-07-element-descriptors-and-scene-view.md,
    docs/specs/2026-11-14-architecture-refactor-round.md,
    engine/scene-view/scene-view.ts,
    engine/scene-view/builtin-builders.ts,
    engine/scene-view/element-builder-registry.ts,
    engine/scene-view/floor-build.ts,
    engine/scene-view/framed-scene.ts,
    engine/scene-view/framed-scene-reconciler.ts,
    engine/scene-view/empty-graph-scene.ts,
    engine/scene/floor-subgroups.ts,
    engine/scene/pick-scene.ts,
    engine/scene/dispose-object.ts,
    engine/renderer/tone-mapping.ts,
    engine/renderer/create-renderer.ts,
    engine/postprocessing/render-scene-frame.ts,
    bridge/react/use-owned-scene-view.ts,
    bridge/react/use-framed-scene.ts,
    bridge/react/scene-harness-view.tsx,
    bridge/react/live-scene-view.tsx,
    bridge/react/scene-renderer-canvas.tsx,
    bridge/react/scene-lighting.tsx,
    bridge/scene-session/scene-session-store.ts,
  ]
status: current
updated: 2026-12-11
---

# ADR-0258: One scene view object builds the 3D scene for the live view and the harness

## Status

Accepted. Proposed on 7 December 2026 with the design in
`docs/specs/2026-12-07-element-descriptors-and-scene-view.md`, and accepted by the owner the same
day. Section 15 of that document records the rulings. Three of them bear on this decision:

- The two scene assemblies become one before the roof builder is written (decision 1).
- The scene view is built in two stages (decision 2).
- Stage two removes the React binding for Three.js from the live view and the harness
  (decision 3).

Stage one is built. It is the move commit plus plan cycles 12 to 20, which make up all of pull
request 3 of `docs/plans/2026-12-07-element-descriptors-and-scene-view.md`. One scene view in
`engine/scene-view/` builds the scene for the live pane and the harness. The builder registry
lists the four built-in builders in `engine/scene-view/builtin-builders.ts`. The old assembly in
`engine/scene/build-scene.ts` is removed. The floor build, the reconciler, `framed-scene.ts`, and
`room-scene-node-equal.ts` moved from `bridge/react/` into the engine. The bridge keeps the React
wiring in `bridge/react/use-owned-scene-view.ts`. The ground plane no longer casts shadows, in
the empty scene or in the scene harness (on main the harness marked the whole tree, ground
included, as shadow casters). The scene-webgl screenshots did not change, and
`engine/scene-view/scene-view.test.ts` pins it. Stage two, the canvas and the removal of the React
binding for Three.js, is not built, and #689 stays open for it.

## Context

Two code paths turn a scene graph into Three.js objects. The harness rebuilds everything through
`engine/scene/build-scene.ts`, and the scene baselines cover that path. The live view builds
incrementally through `bridge/react/floor-build.ts` and `framed-scene-reconciler.ts`, which reuse
what did not change and free replaced objects after the next drawn frame (ADR-0226). The two
have diverged more than once, and a rule asks that every visual change be made in both. Each
path lists the four kinds it builds.

The refactor round asks for one scene view object in `engine/` that the harness and the live
view both use (epic #689). It also asks that every GPU resource have an owner, that the order of
work in a frame be written in one place, that one owner write the tone-mapping operator, and
that camera state live in `session/`.

Parts of that are already true. ADR-0226 gave replaced builds an owner. One function writes the
tone-mapping operator, though its runtime caller is a React effect. Other parts are not. The
order of work in a frame is the order in which hooks registered, and camera state lives in a
bridge store (ADR-0170).

Roofs and chimney stacks have no builder. The owner ruled that their 3D view waits for this
object (ADR-0255). The roof needs one assembly and a place to register a builder. It does not
need the renderer or the frame loop to move.

## Decision

### One object in the engine owns the scene content

`createSceneView({ builders })` in `engine/scene-view/` returns a view with `root`, `extent`,
`update(input)`, `pick(request)`, `frameDrawn()`, `resourceCounts()`, and `dispose()`. The input
is the scene graph with the paint, the surface images, the furniture models, the ground
appearance, and the view switches that change what is built.

A full build is the first `update` of a new view. The harness creates a view and updates it
once. The live view keeps one and updates it on each change. `engine/scene/build-scene.ts` is
removed, and an empty scene graph is handled inside the view.

### Kinds register builders

An `ElementBuilder` builds or updates one kind's group for one floor and reports what it
retired and how high it reaches. The unit is a kind on a floor because walls are built together
for a floor. A helper gives the other kinds one object for each node with reuse. The view
applies shadows and the edge overlay to every group, and iterates the registered builders. It
names no kind (ADR-0257).

### It is built in two stages

Stage one moves the floor build, the reconciler, and the framing from `bridge/react/` to
`engine/scene-view/`, turns their per-kind code into four registered builders, and puts the
harness on the same path. The scene still mounts through the existing canvas. This stage must
change no scene baseline. The roof and chimney builders register after it.

Stage two gives the view a canvas. It then owns the renderer and its release, the lighting, the
post-processing, the tone-mapping write, the camera objects, and one function that lists the
steps of a frame in order. Camera state moves to `session/`.

### Stage two removes the React binding for Three.js

The live view and the harness stop using the React binding for Three.js. The view creates the
renderer and runs the frame loop, and `bridge/` mounts it on a canvas element and forwards size,
input, and state. The binding's own tone-mapping write and the renderer workaround of ADR-0197
go away with it. Fifteen production files import the binding today, and all of them are
rewritten or removed.

### Resource ownership keeps the rules of ADR-0226

The deferred release moves inside the view unchanged: the same long-lived owners, one material
provider for each floor build lineage, and nothing freed before the frame that stops drawing it.
`frameDrawn` replaces `releaseRetired`. `root` changes only when the drawable content changed,
so the readiness signal of ADR-0231 works as before.

### Updates compare references until change sets exist

The view finds what changed by comparing node and array references, as the reconciler does
today. When the command layer provides change sets, `update` takes one as an optional hint. The
result of an update never depends on it.

### Two tests replace the rule of keeping two paths in step

For every harness fixture, a view updated once and a view that reached the same scene graph
through a sequence of edits hold equal scenes. After a run of edits and undos that returns to
the first scene graph, the resource counts equal their first values.

## Alternatives considered

- Builders could be registered and looped over in both existing paths. A roof would draw one
  pull request sooner. Both paths are edited, they can still diverge, and the roof's reuse rules
  are written against code that is then replaced. The owner ruled against it (decision 1).
- The whole object could be built in one stage. The view is then never half-owned. The roof
  waits for the camera, lighting, and post-processing moves, which it does not need.
- The full rebuild could stay as the reference, with a test of the reconciler against it. Two
  assemblies remain, and each new kind is written twice.
- The assembly could stay in the bridge. Its files have no React in them, the engine is the
  layer that owns Three.js objects, and the round asks that the bridge only mount the view.
- `update` could require a change set now. The command layer that produces change sets is not
  built.
- The React binding could stay as the host in stage two, with the view called from one hook.
  Much less is rewritten. The order of work in a frame then still depends on hook priorities,
  and the workarounds stay.

## Consequences

- A baseline tests the code the user sees, and a new kind's builder is written once.
- Stage one is a large move of working code with partial pixel coverage on the live path. The
  move is done before the per-kind code changes, and the equal-scene test lands while both paths
  still exist.
- Between the stages the scene content has one owner, and the renderer and the frame are still
  spread over hooks. #689 stays open until stage two.
- ADR-0170 is superseded in the part about camera state when stage two lands. ADR-0197 is
  superseded in the part about the binding's renderer when the binding is removed.
- Removing the binding is the largest change in either epic. It comes after the test building of
  the roof specification draws.
- The first 3D builder for stairs (#169) can be written after stage one.

## Known limits and follow-ups

- Stage two is several pull requests and gets its own plan.
- The exact order of the frame steps is taken from what the hooks do today when stage two is
  planned.
- The near-wall fade and the reveal of the interior stay where they are in stage one.

## References

- `docs/specs/2026-12-07-element-descriptors-and-scene-view.md`
- `docs/specs/2026-11-14-architecture-refactor-round.md`, sections 5.6, 6, and 7
- [[ADR-0257-element-kinds-are-described-once-per-layer-and-named-by-one-element-reference]]
- [[ADR-0226-a-replaced-scene-build-frees-what-it-owns-once-it-is-no-longer-drawn]]
- [[ADR-0231-the-live-3d-readiness-signal-names-the-drawn-revision]]
- [[ADR-0197-scene-renderer-lifecycle]]
- [[ADR-0170-scene-session-state-in-a-bridge-provider]]
