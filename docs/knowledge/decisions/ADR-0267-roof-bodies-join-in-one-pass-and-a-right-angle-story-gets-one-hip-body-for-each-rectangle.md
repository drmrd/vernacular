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
    decisions/ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces,
  ]
sourceFiles:
  [
    docs/specs/2026-12-04-roofs-and-porches.md,
    docs/plans/2026-12-14-joined-roof-bodies.md,
    core/geometry/convex-parts.ts,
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
updated: 2026-12-19
---

# ADR-0267: Roof bodies join in one pass, and a right-angle story gets one hip body for each rectangle

## Status

Accepted on 15 December 2026 as a project decision, with the plan
`docs/plans/2026-12-14-joined-roof-bodies.md`. Pull request #1597 landed the joined derivation in
`core/roof/`. The second pull request wires it into the roof and porch scene nodes, the plan view,
and the SVG export, and it gives "Cover this story" a rule for right-angle stories. Both are part
of issue #1034.

The plan raised six open questions where the roofs design is silent or looks wrong. Work went
ahead on the plan's recommendation for each one. The owner ruled on 15 December 2026 and accepted
all six, one by one. On the fourth, the owner asked to keep whichever form is more flexible and
realistic, and a design review found the form of this work, one hip body for each maximal
rectangle, better on both counts. The spec is updated in the same pull request as this record, and
"Changes to the spec" below lists what it now says.

This record supersedes in part
[[ADR-0255-the-roof-core-lands-as-pure-functions-ahead-of-the-views]]: it replaces the rule that a
story which is not convex gets no roof.

Note, 2026-12-18: a porch roof that stands above the eave of a roof of its floor now runs its
abutting edge on into that roof before the pass, so the pass finds the valleys
([[ADR-0279-a-porch-roof-above-the-eave-runs-on-into-the-roof-of-its-floor]]). The rulings here stand.

## Context

ADR-0245 makes every roof a convex body and says that the parts of one body inside the solid of
another are hidden. Until now each roof node was derived from its own roof and its own floor, so a
cross gable and the hip roof under it simply overlapped, a wing roof ran into the main roof, and
no valley was drawn. Section 14.3 of the spec asks for valleys, a wing roof that runs under the main
eave, a porch roof that joins the house roof, lower roofs drawn on the floor above, and "Cover this
story" for outlines with right-angle corners.

## Decision

### The joined pass

1. **A body is hidden by every body it is joined with, one pair at a time.** No global arrangement
   is built. The scene joins a roof only with the bodies whose footprint boxes can touch its own
   (see "The cache key of a roof node and a porch node"), so `n` bodies make at most `n * (n - 1)`
   pair tests. Inside the pass only the naming of the lines skips by box: it asks a body about a
   point only inside the box of its footprint. `visibleRoofFaces` subtracts
   the hidden regions of every body it is given: a hidden region is computed over the whole plane,
   and each caller cuts it to its own face, soffit, or line, so a region outside the face removes
   nothing. The one new primitive is "subtract a convex polygon from a convex polygon"
   (`core/geometry/convex-subtract.ts`).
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

The owner accepted each ruling as the plan recommended it.

1. **Trim inside another body.** The same solids that hide planes hide trim. A soffit is a level
   surface and is cut as a plane is. A fascia is cut to the spans of its line that stay outside
   other bodies, and a span no longer than `LENGTH_TOLERANCE_MM` is dropped. An eave end is kept or
   dropped whole, by the middle of its quad. Two rules came out of the fascia work: an interior
   board is dropped where another body holds the plan just outside it, and on a shared eave line
   the body with the lower order keeps the board only where the other body's own fascia overlaps
   the span in plan and in height. Height ranges that only touch do not overlap.
2. **A surface that two bodies share.** The body that comes first in the pass order keeps it, and
   the later body loses it.
   [[ADR-0281-a-porch-outline-may-have-inside-corners-and-its-roof-is-one-body-for-each-maximal-rectangle]]
   puts one rule before this order: a body past one of its own gable lines gives way to a body that
   is not. Two planes, or a plane and a soffit, count as shared when they are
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
   notice waits for issue #1598.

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
roof's own `PlacedRoofBody` and `others` are the other bodies that overlap it, as described below. The plan gave it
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
  `{ roof, elevation, plateHeight, precedes }` (`OverlappingBody` in
  `core/scene/overlapping-roof-bodies.ts`). `roof` is the roof that the joined pass reads from the
  stored roof or porch. Two bodies match when the other three values are equal and `roof` is the
  same object or, failing that, when the two roofs have the same shape: the same id, pitch,
  overhang, rake overhang, profile breaks, and outline edges (id, kind, and start point). An edit
  that leaves the roof alone, such as a new deck drop on a porch, makes a new stored object but
  rebuilds no other node. `elevation` is the elevation of its floor. `plateHeight` is its resolved
  plate height. `precedes` says whether it comes before this body in the pass.

A roof that earlier bodies cover entirely has a joined node with no faces and no lines. It keeps
that node, so the user can still select it, inspect it, and see its label. Only a roof that has no
lines on its own, because it is too thin or rejected, gives no node.

A covered roof's node keeps its eave outline as `footprint`. With no lines to measure, its plan
bounds come from that outline, and window marquee selection and the label position use them. A
click or a crossing marquee still cannot pick it, because both test the lines.

A body overlaps when the bounding box of its footprint overlaps the bounding box of this body's
footprint. Boxes that only touch count as overlapping, and the body may be on any floor.

The same test chooses the bodies a roof is joined with, so the join reads only the bodies that
can touch it and the cost of deriving a roof does not grow with the number of far-off roofs. The
test widens the box of the roof by `LENGTH_TOLERANCE_MM`, so a body that lies within the tolerance
of it is joined too. Both uses go through one function in `core/scene/overlapping-roof-bodies.ts`.

The key holds `precedes` and not the absolute order, so a body added or removed earlier in the pass
does not rebuild every node after it. Only the relative order decides which body keeps a shared
surface.

### "Cover this story" on a right-angle story

`coverStoryRoofs` keeps the convex path first, but only when the rooms fill their convex hull. Two
tests decide that. The room sides must cover every side of the hull, and the hull, less the convex
parts of the rooms (`convexParts` in `core/geometry/convex-parts.ts`, by ear clipping, taken out
with `subtractConvexPolygons`), must leave only degenerate pieces, no wider than
`OUTLINE_TOLERANCE_MM` on average. A story that passes both still gets the one hip body it got
before. A ring of rooms around a courtyard passes the first test and fails the second, because the
court is left over, so it goes to the right-angle path. Otherwise `maximalRectangles` (`core/geometry/maximal-rectangles.ts`)
finds the maximal rectangles of the union of the room outlines, and the story gets one hip body for
each rectangle, every edge an eave, the larger rectangles first. A square ring therefore gets four
bar bodies and no roof over the court. The bodies overlap, and the joined pass gives the valleys
where they cross. An L-shaped story, for example, gives one valley, the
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

### The spec keeps the maximal-rectangles form of section 7.1

Section 7.1 of the spec used to make the largest rectangle the main body and run each other lobe
into it as far as the main ridge line, with an abutting inner edge. This work gives every rectangle
all eave edges and lets the joined pass find the valleys, so no body needs an inner edge placed by
a separate rule. The owner ruled that the spec keeps whichever form is more flexible and realistic.
A design review found this form both. It needs no rule for how far a lobe runs, and the valleys
come out where the planes cross, so it is the more flexible and the more realistic. The spec is rewritten to it.

The review also found three things where the old form was better, and they remain:

- The gable button on a wing gables both ends of that body, so a stray gable shows on the main
  slope until the edge kind control of issue #1592 lands.
- Bumps on opposite sides of a rectangle give four bodies, one of them with no visible faces. The
  old form gives three.
- A wing whose plate is lowered shows a second eave band.

## Changes to the spec

`docs/specs/2026-12-04-roofs-and-porches.md` now says the following.

- **Section 6.2, "Several bodies".** The same solids cut soffits and fascias, and an eave end is
  dropped by the middle of its quad. A surface within `LENGTH_TOLERANCE_MM` of another body's, and
  parallel to it, counts as below it only when the other body comes first in the pass order. The
  section states the pass order.
- **Section 6.3, "Lines".** An edge inside the footprint where a piece stops against another body
  is an `abutment`. A crease is a `valley` when it is concave and a `ridge` or `hip` when it is
  convex. The section gains the crease ownership rule above.
- **Section 7.1, "Why the roof does not follow the walls".** "Cover this story" makes one hip body
  with all-eave edges for each maximal rectangle. The section states the one-outline rule, the
  300 mm minimum side, and the courtyard rule.
- **Section 10, "The plan view".** The lower roof is drawn in the `surfaceFill` and `outline` inks
  in the `aboveWalls` layer, and the section says which floor is the floor above. The sentence
  that said this needs a pass that comes with slice 3 is gone.
- **Section 14.3, "Slice 3".** The contents carry the one-outline and 300 mm limits, and name only
  the function that finds the gable-end notice, with its inspector row in #1598. Acceptance item 1
  counts only a gable-end wall that has a piece, and item 3 is met by an authored trapezoid body.
- **Section 17.1, "Rulings".** One entry records the six rulings and points here.

## Alternatives considered

- **Build one global arrangement of all the roof planes.** It would find every crease at once, but
  it is a much larger algorithm than the two convex operations ADR-0245 settled on, and the pair
  tests already give every case of section 1.1. Rejected.
- **List a crease only from the body with the lower order.** This was the first version. Valleys
  came out short and depended on the order. Rejected, as described above.
- **Key the node cache on the absolute pass order.** Adding or removing a body early in the pass
  would shift the order of every body after it and rebuild their nodes. Rejected in favor of
  `precedes`.
- **Keep the spec form of section 7.1.** The largest rectangle is the main body, and each other
  lobe runs into it as far as the main ridge. It gives fewer bodies for bumps on opposite sides and
  no stray gable, but it needs a separate rule for how far a lobe runs and for its abutting edge.
  Rejected by the owner's ruling in favor of the form of this work.
- **Let "Cover this story" roof any right-angle story.** Steps and gaps of a few millimeters would
  give sliver bodies and long troughs. Rejected in favor of the one-outline rule and the 300 mm
  minimum.

## Consequences

- The 3D view, the plan view, and the SVG export show valleys, cross gables, wing roofs under the
  main eave, and porch roofs joined to the house. A roof that stands alone derives exactly as
  before, and the existing roof and porch scene baselines are unchanged. The scene harness gains
  one invented two-story house with joined roofs, `joined-roofs`, with its own baseline.
- A body costs a pair test against each body whose footprint box overlaps its own, not against every
  body in the project. A node is rebuilt only when one of those bodies changes.
- The Roof tool and its "Cover this story" button, the inspector row for the notice (#1598),
  "Refit to walls" for several bodies, and the other notices of section 12.4 are not built yet.

Note, 2026-12-17: the Roof tool and its "Cover this story" button are built
([[ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces]]).
The button calls `storyCover`, which gives the same bodies as `coverStoryRoofs` or the reason a
story gets none, and it refuses a story that already has a roof.

Note, 2026-12-17: a room whose purpose is open to the sky is left open and gets no roof
([[ADR-0277-a-room-purpose-can-mark-a-room-open-to-the-sky-and-cover-this-story-leaves-it-open]]).

Note, 2026-12-24: the Gable button leaves an end that joins another roof an eave, and a lower roof is
drawn under the rooms and walls of the floor above
([[ADR-0303-the-gable-button-leaves-an-end-that-runs-into-another-roof-hipped-and-a-lower-roof-is-drawn-under-the-floor-above]]).
Ruling 5 and the stray gable of the section on section 7.1 are amended by it.

## Known limits and follow-ups

- A gable-end wall inside another body's boxed eave band is not cut. That body's eave hides the
  part inside the band, so the fault does not show.
- The corners that `maximalRectangles` returns are rotated back from the frame of the longest side
  and are not snapped to the derived grid afterwards.
- When two sides tie for the longest, the frame is taken from the first of them in input order. The
  order of rectangles of equal area, and the corner each outline starts at, follow from that
  frame.
- #1584: make the ends of roof lines on nearly coincident planes independent of body order.
- #1585: list the roof line under two crossing rake overhangs.
- #1586: keep a hip whole when it crosses a corner of another roof body.
- #1588: joined roof fascias that overlap in part of their height depend on the roof order.
- #1598: an inspector notice for a gable edge that rises above another roof.
- #1599: snap the end points of joined roof lines.
- #1600: draw the floor-above roof fill under the upper walls.
- #1601: build the maximal rectangles without every grid range at once.
- #1602: "Cover this story" still roofs a courtyard that has its own walls, because such a court
  derives as a room.
- #1603: the gable button on a covered wing also gables the end that joins the main roof.
- The stray gable on a main slope goes away when the edge kind control of #1592 lands. The extra
  body for bumps on opposite sides and the second eave band for a lowered wing plate remain.

## References

- `docs/specs/2026-12-04-roofs-and-porches.md`, sections 6.2 to 6.6, 7.1, 10, 12.4, and 14.3.
- `docs/plans/2026-12-14-joined-roof-bodies.md`.
- [[ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity]]
- [[ADR-0254-a-chimney-stack-is-derived-as-one-segment-for-each-floor-it-crosses]]
- [[ADR-0255-the-roof-core-lands-as-pure-functions-ahead-of-the-views]]
- [[ADR-0260-a-porch-is-one-element-kind-and-its-node-carries-its-roof]]
- [[ADR-0261-a-plan-primitive-names-a-layer-and-an-ink-and-each-plan-output-owns-its-colors-and-weights]]
- Issues #1034, #1584, #1585, #1586, #1588, #1592, #1598 to #1603; pull requests #1597 and #1604.
