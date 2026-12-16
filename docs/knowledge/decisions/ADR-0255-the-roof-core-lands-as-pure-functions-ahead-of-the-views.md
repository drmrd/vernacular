---
slug: decisions/ADR-0255-the-roof-core-lands-as-pure-functions-ahead-of-the-views
title: 'ADR-0255: The roof core lands as pure functions ahead of the views'
type: decision
tags: [roofs, model, schema, derived-geometry, commands, public-beta]
related:
  [
    decisions/ADR-0178-schema-version-and-revision,
    decisions/ADR-0179-domain-rules-in-command-handlers,
    decisions/ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity,
    decisions/ADR-0246-porches-and-chimney-stacks-join-the-public-beta,
    decisions/ADR-0256-a-roof-footprint-is-the-intersection-of-the-outset-half-planes,
    decisions/ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle,
  ]
sourceFiles:
  [
    docs/specs/2026-12-04-roofs-and-porches.md,
    docs/plans/2026-12-05-derived-roofs-core.md,
    core/model/roof.ts,
    core/roof/roof-geometry.ts,
    core/roof/roof-rules.ts,
    core/roof/roof-form.ts,
    core/roof/cover-story.ts,
    core/geometry/convex-hull.ts,
    core/registries/registry.ts,
    core/registries/roof-presets.ts,
    core/commands/handlers/roof-commands.ts,
  ]
status: current
updated: 2026-12-15
---

# ADR-0255: The roof core lands as pure functions ahead of the views

## Status

Accepted with the plan `docs/plans/2026-12-05-derived-roofs-core.md`. The core of slice 1 of the
roof design has landed. The plan view and the SVG export draw roof lines (ADR-0261), and the 3D view draws the roof.

## Context

ADR-0245 fixed the roof model, and ADR-0246 ruled that the core work starts now while the 3D
view and the editor wait for the element kind descriptors (#688) and the scene view object
(#689). The design put the scene nodes in the first pull request of slice 1. A `roofs` field on
the scene graph is wiring that the descriptors replace, and each hand-built scene graph in the
other layers would have needed it. The design also left some handler rules, command shapes, and
the behavior of the form buttons open.

## Decision

### The scene graph does not change yet

`deriveRoofGeometry(roof, floor)` in `core/roof/` returns what a roof node will hold: the
footprint, a face for each eave edge, the lines, the gable-end walls, and the soffit and fascia
of each boxed eave. `SceneGraph` and `assembleSceneGraph` stay as they were. The view wiring adds
the field, the memoization, the texture frames, and the thickness of a gable-end wall.

### The document can hold a roof before a view shows one

`Floor.roofs` lands with the commands, as revision 3 of schema version 18. No control in the app
adds a roof until the tool lands, so the only document with a roof is one written by a later
build.

### Rules the design left open

- A roof outline is strictly convex. Two consecutive edges on one line are refused, because two
  eave edges on one line would give two equal planes.
- A roof id is unique across all floors, because a paint key names a roof by its id alone. Edge
  ids are unique within a roof.
- No roof id or edge id contains a colon, because the colon separates the parts of a paint key.
- Every outline corner and every footprint corner lies within the supported extent, 1,000,000 mm
  from the origin on each axis (ADR-0256).
- A document with a roof that breaks one of these rules still opens. The roof is kept as it is
  and gives no geometry and no roof surface height. The roof id rule is not checked on read
  (format specification, section 4.1). A clockwise outline is read as its counterclockwise
  form.
- Note, 2026-12-14: a roof outline must also give a roof face. An outline too thin to give a face
  is refused (issue #1352). The check runs last, so a roof that breaks
  an earlier rule gets that rule's message. A loaded file can still hold such a roof, and it
  gives no geometry, like any other roof that breaks a rule.
- The schema checks the shape of a roof. The ranges for pitch, overhang, and plate height are
  handler rules (ADR-0179).
- `floor/set-roof-parameters` carries all four values. A command with no plate height clears the
  stored one.
- Only `floor/remove-roof` removes paint keys. An edit of the outline or of an edge kind leaves
  the keys of edges that are gone, as deleting a wall leaves its keys.

### Roof forms are read around the abutting edges

An abutting edge says where the roof stops against the house. It is not part of the form, so a
form is read from, and set on, the edges that are not abutting, and no form function changes an
abutting edge.

- `roofFormOf` reads no eave as mixed and one eave as shed. Four edges with two eaves on
  opposite edges read as gable, an eave on every edge that is not abutting reads as hip, and
  anything else reads as mixed. A porch roof with three eaves and one abutting edge therefore
  reads as hip, and a lean-to with one eave, two gables, and one abutting edge reads as shed.
- The gable form needs four edges and two opposite edges that are not abutting, and throws
  otherwise. When only one opposite pair is free, that pair takes the eaves. When both are free,
  the eaves go on the pair that lies closer together, so the ridge runs the long way. The
  distance of a pair is the largest distance from a corner of one edge to the line of the other.
  Two distances within `LENGTH_TOLERANCE_MM` tie, and a tie puts the eaves on the first and third
  edges. Comparing the sums of the pair lengths, or taking the more nearly parallel pair, each
  gave a bad roof on an ordinary shape: a trapezoid whose eaves land on its legs has a crease
  that is a hip and no ridge, and a block that tapers by a few degrees flips its ridge to the
  short way.
- The shed form puts its one eave on the edge that faces most directly away from the abutting
  edges and makes the other free edges gables. The sum of the outward unit normals of the
  abutting edges, each scaled by its length, says which way that is. Edges within
  `LENGTH_TOLERANCE_MM` of the best tie, and a tie goes to the longest edge, then to the lowest
  index. With no abutting edge every edge ties, so the eave lands on the first of the longest
  edges.
- `roofFormsFor` offers, in the order hip, gable, shed, each form that can be set and that
  `roofFormOf` then reads back as that form, so the button the user pressed is the form the
  inspector shows.
- "Turn ridge" swaps the eaves and gables of a gable roof that has no abutting edge, moves the
  eave of a shed roof to the next edge that is not abutting, and returns any other roof
  unchanged.
- No form is stored, so these rules cost no schema change and can be revised without touching a
  document.

### Starting points

- A period's roof preset gives a starting pitch and eave overhang. A period with no preset takes
  the `unknown` entry. The registry lookup (`getEntry`) reads own entries only, so an id such as
  `constructor` finds nothing.
- "Cover this story" makes one hip roof on the convex hull of the rooms' outer polygons. The hull
  leaves out a corner that lies within `LENGTH_TOLERANCE_MM` of the line between its neighbors.
  Corners within `OUTLINE_TOLERANCE_MM` of that line are dropped as well, with the convex hull's
  own routine, so the roof has no corner that no one can see.
  The roof is made only when room polygon edges that lie on each hull side, within
  `OUTLINE_TOLERANCE_MM`, cover that side from end to end, with gaps up to the same tolerance.
  When the story is not convex, or a hull side is open, the call makes nothing. It also makes
  nothing when the roof rules refuse the roof it would build.

> Superseded in part by
> [[ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle]]
> on 2026-12-15. A story whose rooms do not cover their convex hull now gets one hip body for each
> maximal rectangle when the story has right-angle corners, forms one outline, and has no side
> shorter than 300 mm. Any other such story still gets nothing.

## Alternatives considered

- **Add `SceneGraph.roofs` now.** It matches the design as written. It touches every layer that
  builds a scene graph by hand, for wiring that #688 rewrites. Rejected.
- **Hold `Floor.roofs` until a view exists.** The published schema would then wait for the view
  work. The commands and their tests need the field, and the owner ruled that the core starts
  now. Rejected.
- **Let the schema hold the ranges.** A document from another tool with a pitch of 6 would then
  fail to open. The handlers already keep such rules. Rejected.
- **Read the form from every edge, abutting ones included.** It is simpler, but a porch, a bay,
  or a lean-to would read as mixed, and each form button would turn the abutment into an eave
  that overhangs the house. The spec already names a porch roof a hip, a gable, or a shed.
  Rejected.

## Consequences

- A roof in a document is invisible until the view wiring lands.
- A flaw in the roof shape that the view work finds costs another schema revision.
- An outline that needs two edges on one line, such as an edge that is part eave and part
  abutting, is not possible until the rule is relaxed with a tie-break between equal planes.
- Paint keys of edges that are gone can stay in a document. They are harmless and are removed
  with the roof.
- The gable and shed defaults are engineering choices that "Turn ridge" and the per-edge kind
  control reverse in a press. The spec changes in sections 4.1 and 12.1 record them.
- The porch and the lobes of a later slice reuse the form functions and keep their abutting
  edge.

## References

- `docs/specs/2026-12-04-roofs-and-porches.md`, sections 4.1, 4.4, 6.6, 12.1, 12.2, and 14.1.
- [[ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity]]
- [[ADR-0246-porches-and-chimney-stacks-join-the-public-beta]]
- [[ADR-0256-a-roof-footprint-is-the-intersection-of-the-outset-half-planes]]
- Issues #1034, #688, #689.
