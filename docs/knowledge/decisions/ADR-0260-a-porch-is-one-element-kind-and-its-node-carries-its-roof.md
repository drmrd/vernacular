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
    core/porch/porch-rules.ts,
    core/commands/handlers/porch-commands.ts,
    core/commands/handlers/porch-command-handlers.ts,
    core/scene/roof-scene-node.ts,
    core/scene/roof-kind.ts,
    core/elements/element-kind.ts,
    core/elements/builtin-kinds.ts,
  ]
status: proposed
updated: 2026-12-22
---

# ADR-0260: A porch is one element kind and its node carries its roof

## Status

Proposed with the spec `docs/specs/2026-12-11-porch-views.md` and the plan
`docs/plans/2026-12-11-porch-views.md`. No code for it has landed.

The owner ruled on the seven decisions in section 12 of the spec on 2026-12-11. Those decisions
were the owner's and stood outside this record. Five of the rulings add to a contract or bear on
the shape of the kind, and "Rulings of 2026-12-11" below records them.

Note of 22 December 2026, for issue #1459: no command merges any more, and a drag of the porch
outline is one undo step through its drag transaction, so what this record says about coalescing
describes the code as it was.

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
plan symbol hands the roof to `roofPlanPrimitives`. Without that, a shed or gable porch would draw
as loose lines. With it, porch and house roofs follow one rule on a sheet. No file of the
roof kind changes. Sections 10 and 14.2 of the roofs and porches spec say the same: the plan draws a porch
roof's lines as it draws a house roof's, not a dashed eave alone.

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

### Rulings of 2026-12-11

The owner ruled on the seven decisions of the spec's section 12. These five belong in this
record.

- **A roof cover tag.** The porch roof and the porch ceiling follow "Show roof". The builder
  contract of ADR-0258 gains one tag, `ROOF_COVER`, which a builder sets on an object that
  covers the building from above. The scene view detaches every tagged object while roofs are
  hidden, and it does not name the roof kind. The roof builder tags the group of each roof,
  and the porch builder tags the group that holds its ceiling and its roof. In the one-floor
  view a hidden cover counts toward neither the scene framing nor the building top, and in the
  whole-building view it still counts. A builder that tags a cover must give `uncoveredTop`, the
  top with the cover left out. A porch node carries `partsTop` for it.
- **A fourth neutral role, `decking`.** The deck top and the steps take it until finishes land.
  Their build functions do not name the role. Each reads it from its own entry in one table,
  `PORCH_PART_ROLES`. The owner wants wood and masonry decks, stoops, and stairs in any
  combination later (#1334). A material field on a part then changes that part's entry, with
  wood giving `decking` and masonry giving `masonry`, and the build functions stay as they are.
- **A surface fill ink.** The deck is filled in the plan. The fill is a new ink beside the
  outline, cut fill, and hidden line inks of ADR-0261, and each output gives it a color in its
  own palette: the plan canvas in each theme, and the SVG export.
- **A move marks the edges again.** The kind's `translate` moves the corners and then marks
  each edge attached or open from the walls of the host floor. An edge that holds a flight
  stays open. The node deriver still reads no wall.
- **L-shaped and wrap-around porches.** The owner ruled for corner and edge handles on a
  selected porch and added: "Keep in mind for both the porch roof and porch itself that
  L-shaped and all manner of other wrap-around porches are common and need to be definable in
  the UI." A porch is one convex outline (ADR-0245), and its roof is a roof body on that
  outline. The tool draws a rectangle and the handles resize one. Two porches that touch keep
  their columns, railing, and eave along the edge between them, because only a wall attaches an
  edge. Section 11.1 of the spec records this gap as deferred work, tracked as #1336 (public-beta).
  This record does not settle whether a wrap-around becomes one porch with an outline that is
  not convex or a group of convex porches that the editor joins. The node, the builder, and the
  plan symbol draw the parts of one outline and can serve both.

The tag, the role, and the ink are the three changes of the porch work outside its own files
that are not a line in a registration list.

The other two rulings change no contract and are in the spec only: the starting values of each
period are first guesses, and an "Add steps" button in the inspector arms one click.

### Two flights overlap only by more than the length tolerance

ADR-0259 says that two flights on one edge do not overlap. This refines it. Two flights count as
overlapping only when each starts before the other ends by more than `LENGTH_TOLERANCE_MM`
(0.001 mm). Flights that sit flush, or that overlap by no more than that, are accepted. The fit of
steps to a new outline pushes flights apart with the same tolerance. A build from before this change refuses a stored file whose flights
overlap within the tolerance.

### An outline edit carries its steps

ADR-0259 says that the tool clamps or moves a flight before it sends the outline. That line stays.
This section refines it: the flight and the outline now travel in one command.

`floor/set-porch-outline` takes `{ floorId, porchId, outline, steps? }`. Without `steps`, the
command works as before. The stored flights keep their place in plan, and the edit is refused if
they do not fit. With `steps`, the list replaces the stored flights. The handler winds the outline
counterclockwise, takes the positions as given, and runs `checkedPorch` once on the whole porch.
The positions are measured along the new outline wound counterclockwise, which is what
`stepsFittedTo` returns, so they are not wound again. The editor sends the outline and the list
from `stepsFittedTo`. One undo restores both.

Two commands cannot do this. If the steps go first, the edit fails when the start of an edge
moves, because the old outline no longer holds the new flight. If the outline goes first, the edit
fails when an edge shrinks, because the old flight no longer fits. Coalescing also merges only
commands of the same type, so alternating the two would give two undo steps for each pointer move.

A new command type gains nothing over an optional field, and it needs a registry entry and a spec
row. The handler does not fit the steps itself. That would break the rule that every edit that
breaks a rule throws, and it would fit from the state in the middle of a drag, not from the porch
as it was when the drag began. `floor/set-porch-steps` stays for edits in the inspector. The
change touches no stored format.

A plain outline edit does not merge into an earlier edit that carries steps. The merged command
would lose the steps, and a redo would replay a porch that the user never saw. See
`core/commands/handlers/porch-commands.ts`.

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
- "Show roof" hides whatever carries the roof cover tag. A later kind that covers the building
  from above tags its cover and needs no change to the scene view.
- The neutral provider has four roles for the new kinds, and each output palette has one more
  ink. A new theme or a new output has to give the surface fill a color.
- A wrap-around porch is several porches for now, with a seam the user cannot clear (spec
  section 11.1).
- A porch gable end draws with the wall roles of the engine until finishes land (#1272),
  because the roof build function asks for those roles.
- The pass that hides overlapping roof parts (roofs design, slice 3) has to read porch roofs
  from the porch nodes as well as roofs from the roof nodes.
- When the user can place piers, columns, and flank stations by hand (the rulings of 2026-12-11
  in ADR-0259), the node keeps its shape. Only the source of the positions changes.

## References

- `docs/specs/2026-12-11-porch-views.md`, sections 4 and 5, section 11.1, and the rulings in
  section 12.
- `docs/specs/2026-12-07-element-descriptors-and-scene-view.md`, sections 5, 9.3, and 14.3.
- `docs/specs/2026-12-04-roofs-and-porches.md`, sections 8.1, 9.1, and 14.2.
- [[ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity]]
- [[ADR-0257-element-kinds-are-described-once-per-layer-and-named-by-one-element-reference]]
- [[ADR-0258-one-scene-view-object-builds-the-3d-scene-for-the-live-view-and-the-harness]]
- [[ADR-0259-the-porch-core-lands-as-pure-functions-and-its-roof-is-a-roof-body]]
- Issues #79, #688, #689, #1272, #1330, #1331, #1334.
