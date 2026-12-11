---
slug: decisions/ADR-0260-a-porch-is-one-element-kind-and-its-node-carries-its-roof
title: 'ADR-0260: A porch is one element kind and its node carries its roof'
type: decision
tags: [porches, roofs, element-kinds, scene-graph, scene-view, registries, public-beta]
related:
  [
    decisions/ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity,
    decisions/ADR-0246-porches-and-chimney-stacks-join-the-public-beta,
    decisions/ADR-0255-the-roof-core-lands-as-pure-functions-ahead-of-the-views,
    decisions/ADR-0257-element-kinds-are-described-once-per-layer-and-named-by-one-element-reference,
    decisions/ADR-0258-one-scene-view-object-builds-the-3d-scene-for-the-live-view-and-the-harness,
    decisions/ADR-0259-the-porch-core-lands-as-pure-functions-and-its-roof-is-a-roof-body,
  ]
sourceFiles:
  [
    docs/specs/2026-12-11-porch-views.md,
    docs/plans/2026-12-11-porch-views.md,
    docs/specs/2026-12-07-element-descriptors-and-scene-view.md,
    docs/specs/2026-12-04-roofs-and-porches.md,
    core/porch/porch-geometry.ts,
    core/porch/porch-roof.ts,
    core/scene/roof-scene-node.ts,
    core/scene/roof-kind.ts,
    core/elements/element-kind.ts,
    core/elements/builtin-kinds.ts,
  ]
status: proposed
updated: 2026-12-11
---

# ADR-0260: A porch is one element kind and its node carries its roof

## Status

Proposed with the spec `docs/specs/2026-12-11-porch-views.md` and the plan
`docs/plans/2026-12-11-porch-views.md`. No code for it has landed. The open decisions in section
12 of the spec are the owner's and are not part of this record.

## Context

ADR-0259 landed the porch in `core/` as a stored record and a set of pure functions.
`derivePorchGeometry` gives the parts of a porch, and `porchRoof` turns the porch into a `Roof`,
so the roof derivation serves it. Nothing draws a porch.

ADR-0257 and ADR-0258 say how a new kind reaches the views: a kind descriptor in `core/` whose
deriver gives scene nodes, and a builder in `engine/` registered with the scene view. The element
spec names the porch as the first kind written entirely against those two contracts (section
9.3). It also asks that the porch touch nothing outside its own files except the registration
lists.

Two questions were left for the view work. The first is how the roof of a porch reaches the 3D
builder and the plan, given that a roof kind already exists and already has a builder. The
second is when the porch kind joins the list of built-in kinds, given that the kind and its
builder land in different pull requests.

## Decision

### One kind, one node for each porch

`porchKind` has the id `porch`. Its deriver gives one `PorchSceneNode` for each porch that passes
`checkedPorch`. The node id is `porch:<porchId>` and its element reference is
`{ kind: 'porch', id: porchId }`.

The node carries the parts of `PorchGeometry` as they are, one surface reference for each part
that takes a finish, the direction its square columns and piers are turned to, and the highest
point of the porch above its floor. The deck, the columns,
the railing, and the steps are not elements. A pick on any of them selects the porch, and the
surface reference on the mesh says which part a finish goes to.

### The roof is a roof node on the porch node

`PorchSceneNode.roof` is a `RoofSceneNode` value, absent for a porch with no roof. Core builds
it with `roofSceneNode(porchRoof(porch), floor)` and then gives it the references of a porch:

- each plane takes `porch-roof:<porchId>:<edgeId>`, with `porch-roof:<porchId>` as its fallback;
- the soffits, the fascias, and both faces of each gable end take `porch-part:<porchId>:trim`;
- its element reference is the porch.

This roof node is not among the nodes of the roof kind. The porch builder passes it to the roof
build functions of the engine (`buildRoofPlanes`, `buildGableWalls`, `buildRoofTrim`), and the
plan symbol reads its eave lines. No file of the roof kind changes.

The roof node is derived without the walls of the floor. A porch gable end stands on the porch
beam, so it does not take the thickness or the finish of a house wall. The porch node then
depends on the porch, the floor's id, elevation, and wall height, and the site grade, and on
nothing else. The deriver memoizes on those.

### A kind joins the built-in list together with its builder

`porchKind` is exported from `core/` when it is written and is tested with a registry made for
the test. It is added to `BUILTIN_ELEMENT_KINDS` in the same commit that adds `porchBuilder` to
`BUILTIN_ELEMENT_BUILDERS`.

This holds for any later kind that draws in 3D. A kind that is registered with no builder makes
the scene graph report geometry that nothing draws, and the registration test fails for it.

## Alternatives considered

None of these was taken.

- **Give the porch roof to the roof kind.** The roof kind's deriver would read `floor.porches`
  and emit a roof node for each porch roof, and the roof builder would draw it with no new code.
  The roof kind would then know porches, which is an edit outside the porch's own files. A porch
  would be two elements with two labels and two overlay proxies, and a click on its roof would
  open the roof inspector for a roof that no command can edit. Every operation on roofs would
  need a rule for the ones that are not stored.
- **Build the porch roof with code of its own.** The porch would not depend on the shape of
  the roof node. It would also repeat the planes, the gable ends, the trim, and their texture
  coordinates, and each later fix to roofs would have to be made twice.
- **A node for each part of the porch.** Columns and railings as their own nodes would let the
  builder reuse a column when only the railing changes. A porch is small enough to rebuild whole,
  and ADR-0245 made it one entity so that the user edits a few numbers and the parts follow.
- **Let the porch gable end follow a house wall under it.** This is what a house roof does. It
  would add the floor's walls to what the porch node depends on. The case it serves is a porch
  gable edge that lies on a house wall, and such an edge is an attached edge, which abuts the
  wall unless the user overrides its roof edge kind.
- **Register the kind in core as soon as it exists.** The porch nodes would be derived and
  never drawn for as long as the builder is unbuilt, and the element plan's registration test
  would fail when it arrives.

## Consequences

- The porch builder depends on the signatures of the roof build functions. A change to them is
  a change to the porch builder as well.
- "Show roof" detaches the groups of the roof kind, and a porch roof is not in one. Whether it
  hides with the house roof is decision 1 of the spec.
- A porch gable end draws with the wall roles of the engine until finishes land (#1272),
  because the roof build function asks for those roles.
- The pass that hides overlapping roof parts (roofs design, slice 3) has to read porch roofs
  from the porch nodes as well as roofs from the roof nodes.
- When the user can place piers, columns, and flank stations by hand (the rulings of 2026-12-11
  in ADR-0259), the node keeps its shape. Only the source of the positions changes.

## References

- `docs/specs/2026-12-11-porch-views.md`, sections 4 and 5.
- `docs/specs/2026-12-07-element-descriptors-and-scene-view.md`, sections 5, 9.3, and 14.3.
- `docs/specs/2026-12-04-roofs-and-porches.md`, sections 8.1, 9.1, and 14.2.
- [[ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity]]
- [[ADR-0257-element-kinds-are-described-once-per-layer-and-named-by-one-element-reference]]
- [[ADR-0258-one-scene-view-object-builds-the-3d-scene-for-the-live-view-and-the-harness]]
- [[ADR-0259-the-porch-core-lands-as-pure-functions-and-its-roof-is-a-roof-body]]
- Issues #79, #688, #689, #1272.
