---
slug: decisions/ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle
title: 'ADR-0267: Roof bodies join in one pass, and a right-angle story gets one hip body for each rectangle'
type: decision
tags: [roofs, porches, derived-geometry, scene-graph, plan-view, memoization, public-beta]
related:
  [
    decisions/ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity,
    decisions/ADR-0246-porches-and-chimney-stacks-join-the-public-beta,
    decisions/ADR-0254-a-chimney-stack-is-derived-as-one-segment-for-each-floor-it-crosses,
    decisions/ADR-0255-the-roof-core-lands-as-pure-functions-ahead-of-the-views,
    decisions/ADR-0256-a-roof-footprint-is-the-intersection-of-the-outset-half-planes,
    decisions/ADR-0259-the-porch-core-lands-as-pure-functions-and-its-roof-is-a-roof-body,
    decisions/ADR-0260-a-porch-is-one-element-kind-and-its-node-carries-its-roof,
    decisions/ADR-0261-a-plan-primitive-names-a-layer-and-an-ink-and-each-plan-output-owns-its-colors-and-weights,
  ]
sourceFiles:
  [
    docs/specs/2026-12-04-roofs-and-porches.md,
    docs/plans/2026-12-14-joined-roof-bodies.md,
    core/geometry/convex-subtract.ts,
    core/geometry/maximal-rectangles.ts,
    core/geometry/rectangle-union.ts,
    core/model/floor-above.ts,
    core/roof/placed-roof-bodies.ts,
    core/roof/roof-hidden-regions.ts,
    core/roof/visible-roof-faces.ts,
    core/roof/joined-roof-lines.ts,
    core/roof/joined-gable-end-walls.ts,
    core/roof/joined-roof-eaves.ts,
    core/roof/joined-roof-geometry.ts,
    core/roof/roof-notices.ts,
    core/roof/cover-story.ts,
    core/scene/roof-scene-node.ts,
    core/scene/roof-kind.ts,
    core/scene/overlapping-roof-bodies.ts,
    core/scene/roof-plan-primitives.ts,
    core/scene/porch-kind.ts,
    core/scene/porch-roof-node.ts,
    core/scene/porch-scene-node.ts,
    core/scene/porch-plan-primitives.ts,
    bridge/react/roof-harness-fixtures.ts,
  ]
status: current
updated: 2026-12-15
---

# ADR-0267: Roof bodies join in one pass, and a right-angle story gets one hip body for each rectangle

## Status

Accepted on 15 December 2026 as a project decision, with the plan
`docs/plans/2026-12-14-joined-roof-bodies.md`. Pull request #1597 landed the joined derivation in
`core/roof/`. The second pull request wires it into the roof and porch scene nodes, the plan view,
and the SVG export, and it gives "Cover this story" a rule for right-angle stories. Both are part
of issue #1034.

The plan raised six open questions where the roofs design is silent or looks wrong. Work went
ahead on the plan's recommendation for each one. The owner has not ruled on them yet, so
`docs/specs/2026-12-04-roofs-and-porches.md` is unchanged. "Sentences of the spec that wait for a
ruling" below lists what the spec would say differently if the owner accepts the recommendations.

This record supersedes in part
[[ADR-0255-the-roof-core-lands-as-pure-functions-ahead-of-the-views]]: it replaces the rule that a
story which is not convex gets no roof.

## Context

ADR-0245 makes every roof a convex body and says that the parts of one body inside the solid of
another are hidden. Until now each roof node was derived from its own roof and its own floor, so a
cross gable and the hip roof under it simply overlapped, a wing roof ran into the main roof, and
no valley was drawn. Section 14.3 of the spec asks for valleys, a wing roof that runs under the main
eave, a porch roof that joins the house roof, lower roofs drawn on the floor above, and "Cover this
story" for outlines with right-angle corners.

## Decision

### The joined pass

1. **A body is hidden by every other body, one pair at a time.** No global arrangement is built.
   For `n` bodies the pass makes `n * (n - 1)` pair tests. `visibleRoofFaces` subtracts the hidden
   regions of every other body with no bounding-box skip: a hidden region is computed over the
   whole plane, and each caller cuts it to its own face, soffit, or line, so a region outside the
   face removes nothing. The one new primitive is "subtract a convex polygon from a convex
   polygon" (`core/geometry/convex-subtract.ts`).
2. **`deriveRoofGeometry` keeps its meaning,** the geometry of one body alone.
   `deriveJoinedRoofGeometry` is a new function with the same result type, so every reader of
   `RoofGeometry` takes the joined result without a change of shape. `faces` may now hold several
   faces with one edge id.
3. **A gable edge whose wall has no piece gives no wall.** The inner end of a cross gable is an
   authored gable edge, and "one gable-end wall" in acceptance item 1 of section 14.3 counts walls
   that have a piece.
4. **Collinear lines of one kind that share an end are one line,** so a line count does not
   depend on how a face was cut into pieces. An edge between two pieces of one plane, or between
   planes that coincide, is no line.
5. **A roof node is rebuilt only when the roof, its floor inputs, or a body that overlaps it
   changes.** Section 6.6 asks for memoizing on the roofs of every floor. This is the same rule,
   limited to the bodies that can change the result. The cache key is described below.
6. **A porch gable wall still ignores the house walls** (ADR-0260). Other bodies raise its bottom
   as they raise the bottom of any gable wall.

The pass order is the floor order, then the stored order of the roofs of a floor, then the porches
of that floor (`placedRoofBodies`). Heights inside the pass are world heights. Every height in
`RoofGeometry` and in a scene node stays relative to the host floor. The project schema does not
change.

### Rulings on the open questions

Each ruling follows the plan's recommendation.

1. **Trim inside another body.** The same solids that hide planes hide trim. A soffit is a level
   surface and is cut as a plane is. A fascia is cut to the spans of its line that stay outside
   other bodies, and a span no longer than `LENGTH_TOLERANCE_MM` is dropped. An eave end is kept or
   dropped whole, by the middle of its quad. Two rules came out of the fascia work: an interior
   board is dropped where another body holds the plan just outside it, and on a shared eave line
   the body with the lower order keeps the board only where the other body's own fascia overlaps
   the span in plan and in height. Height ranges that only touch do not overlap.
2. **A surface that two bodies share.** The body that comes first in the pass order keeps it, and
   the later body loses it. Two planes, or a plane and a soffit, count as shared when they are
   parallel and within `LENGTH_TOLERANCE_MM` of each other. Without the rule both bodies would keep
   the shared part and their meshes would fight, or both would lose it and leave a hole.
3. **Line kinds the spec does not name.** A crease is named by its shape: `valley` when it is
   concave, and `ridge` or `hip` when it is convex (`ridge` when its two ends are level). A
   low-pitch porch roof that meets a steeper house plane therefore gives a valley, although the
   surface rises on only one side. A step, where a piece stops against the wall, the fascia, or
   the soffit of another body, is an `abutment`, because the roof stops against something taller.
4. **"Cover this story" for right-angle outlines.** One hip body for each maximal rectangle of the
   story outline. The full rule is in its own section below.
5. **Lower roofs on the floor above.** A roof is drawn on the floor above its host floor with the
   `surfaceFill` ink for its pieces and the `outline` ink for its lines, with no dash, in the
   `aboveWalls` layer. The plan primitives have no ink that follows a finish (ADR-0261), and the
   porch deck already reads "a tint from its finish" as `surfaceFill`. In that layer the
   "Roof lines" toggle and the `roofLines` export option hide lower roofs together with the other
   roof lines. The floor above is the floor with the lowest elevation strictly above the host
   floor, and the first in the floor list when several share that elevation, as for chimney
   segments (ADR-0254). `floorAboveOf` in `core/model/floor-above.ts` computes it. A porch roof
   is drawn on the floor above in the same way, without its deck, columns, or steps.
6. **The notice of section 12.4.** This work lands `roofNotices`, the pure function that finds the
   gable edges that show above a roof they should die into. The inspector row that shows the
   notice waits for a follow-up.

### Crease ownership between joined bodies

A crease between two bodies belongs to the pair of planes that make it. Its extent is the union of
the crease parts that the visible pieces of both bodies trace between those two planes, of one
kind. Parts that overlap, or that meet within `LENGTH_TOLERANCE_MM` along the line where the planes
cross, form one line. The body with the lower order lists the line, and the other body's parts are
added to it, not dropped. The order decides which body lists a crease and never how far the crease
runs. A body does not list a crease whose two sides both belong to one other body.

Each edge of a visible piece is split at every corner of every visible piece that lies inside it,
of the body and of the other bodies, so each part has one kind along its length. An edge that two
visible pieces of one plane share is a cut and is never a roof line.

An earlier version listed a crease only from the body with the lower order and dropped the other
body's parts. Valleys came out short where the later body's rake overhang covered a stretch, and
the set of lines changed with the order of the bodies. Tests now pin that the valleys do not
depend on body order for a cross gable, a short gable, an L-shaped story, and a porch.

### The roof scene node takes its placed body

The signature is `roofSceneNode(roof, floor, joined?: { placed, others })`, where `placed` is the
roof's own `PlacedRoofBody` and `others` are all the other bodies of the project. The plan gave it
an `others` list only. With that list alone, the node would have to build its own placed body again and
guess its place in the pass from the gap in the orders of the others. The placed body from the one
pass already carries the true order, the world elevation of the host floor, and the stored source
object. A roof that the rules reject has no placed body. Its `joined` is then undefined and it
derives alone, as does a roof with no other bodies, so a roof that stands alone gives the same
node as before.

### The cache key of a roof node and a porch node

A roof node is reused while all of these stay the same, and a porch node likewise:

- The stored roof or porch object, compared by identity.
- The floor inputs: the floor id, its elevation, and its default ceiling height. A roof also reads
  the wall under each gable edge, and a porch reads the grade elevation.
- `floorAboveId`.
- For each overlapping body, in pass order, the tuple
  `{ source, roof, elevation, plateHeight, precedes }` (`OverlappingBody` in
  `core/scene/overlapping-roof-bodies.ts`). `source` is the stored roof or porch object, and `roof`
  is the roof that the joined pass reads from it. Two bodies match when `source` is the same object
  or, failing that, when the two roofs have the same shape: the same id, pitch, overhang, rake
  overhang, and outline edges (id, kind, and start point). An edit that leaves the roof alone, such
  as a new deck drop on a porch, makes a new stored object but rebuilds no other node. `elevation`
  is the elevation of its floor. `plateHeight` is its resolved plate height. `precedes` says whether
  it comes before this body in the pass.

A roof that earlier bodies cover entirely has a joined node with no faces and no lines. It keeps
that node, so the user can still select it, inspect it, and see its label. Only a roof that has no
lines on its own, because it is too thin or rejected, gives no node.

A body overlaps when the bounding box of its footprint overlaps the bounding box of this body's
footprint. Boxes that only touch count as overlapping, and the body may be on any floor.

The key holds `precedes` and not the absolute order, so a body added or removed earlier in the pass
does not rebuild every node after it. Only the relative order decides which body keeps a shared
surface.

### "Cover this story" on a right-angle story

`coverStoryRoofs` keeps the convex path first. A story whose rooms cover their convex hull still
gets the one hip body it got before. Otherwise `maximalRectangles` (`core/geometry/maximal-rectangles.ts`)
finds the maximal rectangles of the union of the room outlines, and the story gets one hip body for
each rectangle, every edge an eave, the larger rectangles first. The bodies overlap, and the joined
pass gives the valleys where they cross. An L-shaped story, for example, gives one valley, the
ridge of the larger body, and the visible part of the smaller body's ridge.

A story gets these roofs only when two conditions hold. The rectangles form one connected group,
where two rectangles join when they overlap with an area above zero, so a shared side or a shared
corner alone does not join them. And every side of the boundary of their union, courtyard sides
included, is at least `MINIMUM_COVER_STORY_SIDE_MM` long (300 mm, in `core/roof/cover-story.ts`),
less `LENGTH_TOLERANCE_MM`. Any other story gets no body. The result is all or nothing: if the roof
rules refuse any one body, the story gets none. The union checks live in
`core/geometry/rectangle-union.ts`.

A story with a slanted side, such as a rectangle with a canted bay, still gets no body. Its bay
roof is drawn by hand as a trapezoid, so acceptance item 3 of section 14.3 is met by an authored
body, not by "Cover this story".

The reasons for the limits:

- Section 7.1 of the spec and ADR-0245 both speak of the floor's one outer outline. Rooms that
  make two separate outlines, or that touch only at a corner, are not one.
- A 50 mm step in a wall would give a sliver body 25 mm proud of the main plane, and a 50 mm gap
  between rooms would give a valley trough 6 m long. No command should make either.
- Returning nothing now and roofs later only adds behavior. Returning a roof now and nothing later
  would take behavior away.

### This departs from section 7.1 of the spec

Section 7.1 makes the largest rectangle the main body and runs each other lobe into it as far as
the main ridge line, with an abutting inner edge. This work gives every rectangle all eave edges
and lets the joined pass find the valleys, so no body needs an inner edge placed by a separate
rule. The owner has to rule on which form the spec keeps.

## Sentences of the spec that wait for a ruling

The spec changes only after the owner rules. These are the sentences of
`docs/specs/2026-12-04-roofs-and-porches.md` that the recommendations would change, with their line
numbers as of this record.

Section 6.2, "Several bodies":

- Lines 398 and 399: "A point of one body's roof plane is hidden when it lies inside the solid of
  another body. The visible roof is each body's faces with the hidden parts removed." Under ruling
  1, the same rule also cuts soffits and fascias and drops eave ends.
- Lines 405 to 407, rules 1 and 2: "inside B's plate outline, where `q` is below B's surface" and
  "where `q` is below B's surface and at or above B's soffit." Line 409: "'`q` is below B's
  surface' means `q` is below every eave plane of B". Under ruling 2, a surface within
  `LENGTH_TOLERANCE_MM` of B's counts as below only when B comes first in the pass order.

Section 6.3, "Lines":

- Line 434: "`eave`, `rake`, or `abutment`, when the edge lies on the footprint boundary;". Under
  ruling 3, an edge inside the footprint where the piece stops against another body is an
  `abutment` too.
- Lines 435 to 437: "`ridge`, for a level crease where the surface falls away on both sides;",
  "`hip`, for a sloped crease of that kind;", and "`valley`, for a crease where the surface rises
  on both sides." Under ruling 3, a crease is a `valley` when it is concave and a `ridge` or `hip`
  when it is convex.
- Line 439: "The kind is found by sampling the visible surface a small distance to each side of
  the edge." The section would gain the crease ownership rule above.

Section 7.1, "Why the roof does not follow the walls":

- Lines 511 to 513: "In slice 3 it handles outlines with right-angle corners: the largest rectangle
  becomes the main body, and each remaining lobe becomes a body that extends into the main body as
  far as the main ridge line, with that inner edge `abutting`." Under ruling 4, each maximal
  rectangle becomes a hip body with every edge an eave, and the section would state the one-outline
  rule and the 300 mm minimum side.

Section 10, "The plan view":

- Lines 678 and 679: "the lower roof is drawn solid with its lines and a tint from its finish."
  Under ruling 5, the tint is the `surfaceFill` ink, the lines use the `outline` ink in the
  `aboveWalls` layer, and the section would say which floor is the floor above.
- Lines 679 to 681: "This needs a pass that draws something from the floor below, which the plan
  does not have today. It comes with slice 3." This is out of date once the second pull request
  lands.

Section 14.3, "Slice 3":

- Lines 864 and 865, the contents: "'Cover this story' for outlines with right-angle corners" and
  "the notices of section 12.4". Under ruling 4 the first gains the one-outline and 300 mm limits.
  Under ruling 6 only the function that finds the gable edges lands, and the inspector row and the
  other notices of section 12.4 wait.
- Lines 870 and 871, acceptance item 1: "A gable body drawn across the front of a hip roof gives
  two valleys and one gable-end wall". Under decision 3, "one gable-end wall" counts walls that
  have a piece.
- Line 873, acceptance item 3: "A trapezoid outline over a canted bay gives a roof with three
  facets." Under ruling 4 this is met by an authored trapezoid body, not by "Cover this story".

## Alternatives considered

- **Build one global arrangement of all the roof planes.** It would find every crease at once, but
  it is a much larger algorithm than the two convex operations ADR-0245 settled on, and the pair
  tests already give every case of section 1.1. Rejected.
- **List a crease only from the body with the lower order.** This was the first version. Valleys
  came out short and depended on the order. Rejected, as described above.
- **Key the node cache on the absolute pass order.** Adding or removing a body early in the pass
  would shift the order of every body after it and rebuild their nodes. Rejected in favor of
  `precedes`.
- **Let "Cover this story" roof any right-angle story.** Steps and gaps of a few millimeters would
  give sliver bodies and long troughs. Rejected in favor of the one-outline rule and the 300 mm
  minimum.

## Consequences

- The 3D view, the plan view, and the SVG export show valleys, cross gables, wing roofs under the
  main eave, and porch roofs joined to the house. A roof that stands alone derives exactly as
  before, and the existing roof and porch scene baselines are unchanged. The scene harness gains
  one invented two-story house with joined roofs, `joined-roofs`, with its own baseline.
- A body costs a pair test against every other body in the project. A node is rebuilt only when a
  body whose footprint box overlaps it changes.
- The Roof tool and its "Cover this story" button, the inspector row for the notice, "Refit to
  walls" for several bodies, and the other notices of section 12.4 are not built yet.

## Known limits and follow-ups

- A gable-end wall inside another body's boxed eave band is not cut. That body's eave hides the
  part inside the band, so the fault does not show.
- A rectangular ring of rooms around a courtyard covers its convex hull, so it takes the convex
  path and gets one hip roof over the whole ring, courtyard included. The courtyard sides are not
  checked there, so this holds even for a courtyard side of 299 mm.
- The corners that `maximalRectangles` returns are rotated back from the frame of the longest side
  and are not snapped to the derived grid afterwards.
- When two sides tie for the longest, the frame is taken from the first of them in input order. The
  order of rectangles of equal area, and the corner each outline starts at, follow from that
  frame.
- #1584: make the ends of roof lines on nearly coincident planes independent of body order.
- #1585: list the roof line under two crossing rake overhangs.
- #1586: keep a hip whole when it crosses a corner of another roof body.
- #1588: joined roof fascias that overlap in part of their height depend on the roof order.

## References

- `docs/specs/2026-12-04-roofs-and-porches.md`, sections 6.2 to 6.6, 7.1, 10, 12.4, and 14.3.
- `docs/plans/2026-12-14-joined-roof-bodies.md`.
- [[ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity]]
- [[ADR-0254-a-chimney-stack-is-derived-as-one-segment-for-each-floor-it-crosses]]
- [[ADR-0255-the-roof-core-lands-as-pure-functions-ahead-of-the-views]]
- [[ADR-0260-a-porch-is-one-element-kind-and-its-node-carries-its-roof]]
- [[ADR-0261-a-plan-primitive-names-a-layer-and-an-ink-and-each-plan-output-owns-its-colors-and-weights]]
- Issues #1034, #1584, #1585, #1586, #1588; pull request #1597.
