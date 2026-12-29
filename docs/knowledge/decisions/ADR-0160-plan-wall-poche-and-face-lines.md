---
slug: decisions/ADR-0160-plan-wall-poche-and-face-lines
title: 'ADR-0160: Plan walls draw as poche between two face lines'
type: decision
tags: [2d-plan, canvas, geometry, walls, junctions, openings, construction-profiles]
related:
  [
    decisions/ADR-0159-plan-ink-weight-hierarchy,
    decisions/ADR-0080-generalized-wall-junction-geometry,
    decisions/ADR-0082-three-dimensional-wall-junction-fill,
    decisions/ADR-0137-wall-construction-profiles,
    decisions/ADR-0018-scene-graph-derivation,
    decisions/ADR-0201-wall-path-accessor-and-the-arc-wall-made-by-bending,
    decisions/ADR-0315-the-plan-draws-the-finish-of-a-wall-face-as-a-strip-beside-its-face-line,
    decisions/ADR-0331-a-thinner-wall-leaves-the-corner-of-thicker-walls-whole,
  ]
sourceFiles:
  [
    core/geometry/wall-face.ts,
    core/topology/wall-footprint.ts,
    core/topology/junction-fill.ts,
    core/topology/wall-cut.ts,
    core/scene/construction-profile.ts,
    core/scene/scene-graph.ts,
    editor/plan/draw-plan.ts,
    editor/plan/plan-wall-graph.ts,
    editor/plan/plan-scene.ts,
    editor/plan/draw-opening.ts,
    core/scene/wall-cut-of-floor.ts,
    editor/plan/draw-surface-paint.ts,
    core/export/svg/svg-plan-exporter.ts,
    core/export/svg/svg-wall-shapes.ts,
    editor/plan/hit-test-wall-face.ts,
    editor/plan/plan-palette.ts,
    editor/design-system/tokens.css,
  ]
status: current
updated: 2026-12-28
---

# ADR-0160: Plan walls draw as poche between two face lines

## Status

Current.

## Context

The 2D plan drew each wall as a single stroked centerline whose line width was the wall's
projected thickness. That reads as a diagram of a building rather than a drawing of one. A plan is
a horizontal section: the drafting convention is to draw the two wall faces the section cuts
through as lines, and to fill the material between them. The fill is called poche, and it is what
lets a reader see at a glance which parts of the page are solid.

Drawing a wall as a thick line also made two other things impossible to express. A wall could not
show where an opening interrupts it, because a stroke has no interior to interrupt; the opening
painter worked around this by painting a rectangle of floor color back over the stroke, a
compromise recorded in [[ADR-0159-plan-ink-weight-hierarchy]] and tracked for a real fix in issue
#521. And the drawn width came from the wall's raw `thickness` field while the 3D builder had been
sizing its footprints from the construction-profile assembly total since issue #365, so a masonry
wall was modeled at 231 mm and drawn at whatever its raw thickness happened to be. That mismatch
is issue #414, a named deferral in [[ADR-0137-wall-construction-profiles]].

## Decision

### 1. A wall draws as a filled poche polygon between two stroked face lines

The centerline stroke is gone. Each wall stretch fills the closed polygon between its two faces in
a palette poche color, then strokes both face lines at `PLAN_INK_WIDTH.cut`, the heaviest role in
the ink hierarchy. This keeps the cut plane reading as the cut plane under
[[ADR-0159-plan-ink-weight-hierarchy]], with the ink now marking the actual faces rather than
approximating them with a wide stroke.

The old `MIN_WALL_PIXELS` floor is gone with the centerline. It existed so a wall too thin to
project visibly still read as a line. The face lines already guarantee that: at extreme zoom-out
the two faces converge and their two cut-weight strokes merge into a single legible line, so
thinness degrades on its own without a special case.

### 2. Mitred corners come from the existing junction fan, not from new geometry

[[ADR-0080-generalized-wall-junction-geometry]] already resolves every junction as a fan of its
incident edges and produces mitred footprint corners, with a miter limit that falls back to a
square cap on corners too acute to cut. `core/topology/wall-footprint.ts` is that implementation,
and the 3D builder has drawn on it since. The plan now composes the same helper rather than
offsetting centerlines itself.

This matters beyond avoiding duplicated trigonometry. Two independent miter implementations would
drift, and the 2D plan and the 3D model would quietly disagree about where a wall's corner is.
Sharing one source means a junction that tiles in the model tiles on the page.

`core/geometry/wall-face.ts` is the new module, and it takes the mitred corners as data rather
than importing the topology that produces them. Geometry stays below topology in `core/`, which is
the direction the rest of the layer already runs. The caller composes the two.

### 3. The graph edge, not the authored wall, is the unit of drawing

A wall that another wall tees into is split into several graph edges, and only the per-edge
footprint carries the corners that make that tee tile. Drawing per authored wall would put a
square end in the middle of a junction. The owning wall node is resolved per edge for its
selection state, so selection still tracks the entity the user thinks they picked.

### 4. Openings cut clear spans out of the poche

Each opening projects onto its host edge as a span of centerline distances, and the poche stops at
each jamb instead of running behind the opening. A wall with one interior opening therefore fills
two polygons rather than one, and its face lines break at the same places.

The spans are normalized before use: clamped to the edge, ordered, and merged where they overlap.
Clamping is what makes a split wall work without special handling. An opening that belongs to
another sub-edge of the same wall projects outside this one, clamps to a zero-length span, and
drops out, so no caller needs to work out which sub-edge hosts which opening.

The cut is taken perpendicular to the wall axis. That is exact on a mitred face, because mitring
slides a face's corners along a line that stays parallel to the centerline; it never tilts the
face. So the perpendicular meets both faces at the same centerline distance and the jamb reads
square, which is what a drawn opening should look like.

This is the geometric break issue #521 asked for. The painted gap in `draw-opening.ts` is now
redundant, since there is no poche behind an opening to cover, but it is left in place rather than
removed in the same change; retiring it is a separate cycle with its own tests.

### 5. Drawn thickness resolves through the construction profile, with the raw thickness as fallback

The footprint thickness per edge comes from `effectiveWallThickness`, so a wall carrying a known
construction-profile id draws at its assembly total. The helper already owns the whole fallback
rule: a wall with no profile draws at its raw `thickness`, and a profile id the registry does not
carry falls back to the raw thickness too, so a missing entry degrades to the previous behavior
instead of collapsing the wall to nothing.

This mirrors the split `engine/scene/wall-builder.ts` established for the 3D side. The planar
graph is still built from raw thicknesses, since it only needs geometry to node the arrangement,
and the resolved thicknesses feed the footprint pass that actually sizes what is drawn. Following
the existing split rather than inventing a second arrangement keeps the two renderers reading the
same way.

### 6. Poche is a palette color, solid in both themes

`--color-canvas-poche` joins the canvas tokens and `PlanPalette` gains a matching `poche` field,
resolved the same way `roomFill` is. Light theme uses a warm mid tone from the vellum ramp against
near-white paper; dark theme uses a mid ink tone, lighter than its room fill, so the wall still
reads as a solid mass when the canvas inverts. A solid fill was chosen over a hatch because a
hatch has to be retuned at every zoom level or it turns into noise, and nobody has asked for
hatching yet.

### 7. The wall pass straddles the surface-paint layer

The poche fill paints below the surface-paint bands and the face lines above them. The poche is
the solid a finish is applied to, so a band should read as a finish laid onto the wall's material,
while the face lines are the cut itself and belong on top. Painting the whole wall pass in one
place would have buried the bands under an opaque fill.

## Consequences

- The claim in [[ADR-0159-plan-ink-weight-hierarchy]] that a wall's stroke width is
  `wall.thickness * viewport.scale`, with the cut weight applying only as a floor at extreme
  zoom-out, no longer describes the code. Walls do not stroke at a thickness-scaled width at all.
  The cut weight now applies unconditionally to both face lines, and thickness drives the poche
  polygon instead. That ADR's ink-role decisions are otherwise untouched.
- The wall graph is rebuilt on every `drawPlan` call, and `drawPlan` runs on viewport changes as
  well as model changes, so a pan or zoom recomputes wall topology that did not change.
  `buildWallGraph` is O(n squared) in wall count. This is accepted for now rather than solved,
  because the memoization seam belongs at the plan-scene layer rather than inside the draw pass.
  It will bite first on exactly the plans this product exists to serve, old houses carved into many
  small rooms, so it should not sit unaddressed for long. Issue #546 carries the memoization.
  2026-11-20: the memo now exists and the graph no longer rebuilds on every draw; see the update
  of that date below.
- The surface-paint bands still compute their endpoints as square offsets from each wall's own
  endpoints, independent of the mitred corners the faces now use. Under the old uniform stroke that
  mismatch was hidden inside thick ink; against a drawn face line a painted band will visibly fall
  short of, or run past, the mitred corner at a non-collinear junction. This folds into issue #547.
- Only the drawn wall symbol resolves its thickness through the construction profile. Three
  neighbours still read the raw `thickness` field: the surface-paint band offset
  (`editor/plan/draw-surface-paint.ts`), the wall-face hit band
  (`editor/plan/hit-test-wall-face.ts`), and the `hostThickness` a scene-graph opening node carries
  (`core/scene/scene-graph.ts`). On a wall with a construction profile the drawn faces therefore sit
  at the assembly half-thickness while a paint band, a face hit target, and an opening's jamb caps
  sit at the raw half-thickness, so they no longer line up with the ink. Bringing them onto
  `effectiveWallThickness` is issue #547. It was left out of this change deliberately: each one is a
  behavior change with its own tests, and hit targets moving is a thing a user feels.
- Where an opening's jamb stands past a face corner that a miter has pulled back, the material left
  between the jamb and the corner is a triangle, and a four-corner ring cannot express one. That
  stretch is dropped rather than returned, so an acute corner with a door hard against it shows a
  small unfilled wedge. Dropping is the safer of the two available repairs: returning the stretch as
  a ring with a repeated corner paints 10694 square mm where the real material is 7290, laying 3404
  square mm of poche across the door opening, and painting into a void reads worse than leaving a
  notch. The exact fix clips the ring against the miter edge and needs a variable-length ring.
- The hover cue still strokes the wall centerline, which now runs through the middle of the poche
  rather than along drawn ink. It works and is still tested, but tracing the footprint would read
  better, and that is worth a look in a later pass.
- No committed visual baseline covers the 2D plan canvas. The home-page baseline renders an empty
  new project with no walls, and neither the Storybook nor the scene baselines render `PlanView`,
  so no baseline needed refreshing.

## Update (2026-08-15): the three raw-thickness neighbours close

Two consequences above named issue #547, and one of them is now settled. The surface-paint
band (`editor/plan/draw-surface-paint.ts`), the wall-face hit band
(`editor/plan/hit-test-wall-face.ts`), and the `hostThickness` a scene-graph opening node
carries (`core/scene/scene-graph.ts`) all read `effectiveWallThickness`. On a solid masonry
wall the band, the face hit target, and an opening's jamb caps sat about 4.7 px inside the
poche at default scale; they now land on the drawn face. The fallback rule is untouched in all
three: no profile, or a profile id the registry does not carry, still resolves to the raw
thickness. Three was the count of neighbours that should have followed the ink, not the count
of raw `thickness` readers left in the tree. Wall topology still nodes the arrangement from the
raw figure on purpose (`editor/plan/draw-plan.ts`, `core/topology/rooms.ts`), which is what
decision 5 above describes; the walker's standoff in `core/scene/walk-collision.ts` read raw
against 3D walls that render at the assembly total. That mismatch was issue #552, fixed on
2026-08-17: the walker now stands off the same resolved assembly face (see ADR-0135's update).

`hostThickness` was the one worth tracing before moving it, since the scene graph feeds 3D as
well as the page. Nothing in `engine/` or `bridge/` reads it. The 3D wall builder sizes its
own footprints from `effectiveWallThickness` on the wall node, and the void it carves reads
only an opening's width, height, and sill height, so nothing converts twice. Its production
readers all draw the page: the plan opening symbol (`editor/plan/draw-opening.ts`,
`editor/plan/opening-geometry.ts`) and the SVG plan export (`core/export/svg/`). No 3D output
moved and no scene baseline needed refreshing.

The change does leave a new mismatch inside that export. `renderWalls` in
`core/export/svg/svg-plan-exporter.ts` still strokes a wall at its raw `thickness`. The canvas
stopped doing that in this decision, and the exporter's own opening gap has now stopped too, so
an exported plan of a profiled wall draws a gap wider than the wall it breaks. Putting the
exporter's wall symbol on the same resolver is its own cycle.

The other #547 consequence stands unchanged. A painted band still takes its endpoints as
square offsets from the wall's own endpoints, so at a non-collinear junction it still falls
short of or runs past the mitred corner. Only the thickness half of that issue closed here.

## Update (2026-08-17): the svg export wall stroke closes

`renderWalls` in `core/export/svg/svg-plan-exporter.ts` now reads a wall's stroke width through
`effectiveWallThickness`, the same resolver its opening gap and jamb caps already used. A
construction-profiled wall now strokes at its assembly total, so an exported opening gap no
longer outruns the wall it breaks. Issue #550 is closed.

## Update (2026-09-07): the painted gap retires and the face bands break

Decision 4 above left the old workaround in place. `draw-opening.ts` still filled the opening
footprint in the palette room fill before stroking its jamb caps, and the decision named retiring
that as a separate cycle. The cycle has landed. `drawGapAndJambs` is now `drawJambCaps`, `OpeningPainter` has
no `gapFill` field, and an opening paints no fill of its own. The jamb caps are untouched and still
ink at `PLAN_INK_WIDTH.cut` per [[ADR-0159-plan-ink-weight-hierarchy]] decision 2.

What the fill got wrong was that one opaque color can only match one backdrop. On an exterior wall
it matched the interior room across the inner half of the thickness and laid a pale tab over the
canvas across the outer half. In a room carrying a floor paint override it mismatched on the inside
too. Nothing is painted over an opening now, so the grid, an underlay photo, a stair tread, or a
painted floor reads through the doorway on both sides of the wall. Issue #521 closes when this update merges.

Decision 5 of [[ADR-0159-plan-ink-weight-hierarchy]] describes where that fill sourced its color. It
no longer describes the code, in the same way this decision's face lines superseded that ADR's
wall-stroke-width claim. Its ink roles are otherwise untouched.

One layer was relying on the cover-up. `drawSurfacePaint` strokes a painted wall face as a band
offset half a thickness from the centerline, running the wall end to end, and the opening's fill was
painting over the part of it that crossed a doorway. Without the fill a painted wall would have
shown its finish running through the door, so the bands now break at the same spans. A band is a
line parallel to the centerline at a half-thickness offset, which is what `wallFaceGeometry` already
cuts, so the band routine composes that helper with the square offsets from the wall's own endpoints
as its corners rather than repeating the span algebra. Each returned stretch carries the left band as
`plusFace` and the right as `minusFace`. A wall with no openings yields one stretch whose faces are
the endpoints the routine drew before, so nothing moved on an unbroken wall.

The band offsets still come off the wall's own endpoints rather than the mitred corners, so the
junction mismatch in the consequences above is unchanged and issue #547 still carries it. The
active-surface accent centerline also still runs the whole wall: it names which wall is being
painted rather than marking a face, and a wall with a door in it is one wall.

Both wall layers need the same projection, so it lives in one place now,
`editor/plan/opening-spans.ts`.
`openingSpansAlong` filters the openings by `hostWallId` and projects each jamb onto a run's axis.
The plan's wall pass hands it a graph edge and the paint layer hands it the authored wall; the
clamping that drops an opening belonging to another sub-edge stays downstream in `wallFaceGeometry`,
so one helper covers both.

The SVG plan export was not part of this. `core/export/svg/` still paints its own opening gap the
way the canvas did, and putting it on the geometric break is its own cycle with its own export
tests.

## Update (2026-09-07): the SVG plan export takes the same break

The update above closed the canvas and said the export was not part of it. Issue #661 closes the
export. `core/export/svg/svg-plan-exporter.ts` no longer fills an opaque rectangle over an opening
before stroking its jamb caps, and `renderWalls` no longer strokes a wall straight through the
opening that cuts it. A door in an interior wall used to land a white tab over the room fill on
both sides of the wall, and anything the export grows underneath later would have been covered the
same way.

The exported wall symbol is still a stroked centerline, not the poche between two drawn faces this
decision gave the canvas. Porting the drafting symbol is a separate question from breaking the
wall, and only the break was asked for. So the exporter composes `wallFaceGeometry` on a run whose
two faces are the centerline itself: `aPlus` and `aMinus` are the wall's start point, `bPlus` and
`bMinus` its end. Every stretch that comes back repeats the centerline sub-segment as its
`plusFace`, which is the pair of endpoints a `<line>` needs, and the span clamping, ordering,
merging, and degenerate-stretch dropping stay in the one place that owns them. A wall with one
interior opening exports two `<line>`s, both carrying the wall node id, since they are two pieces
of one wall.

One thing had to move that the canvas never had to think about. A round linecap extends the ink
half a stroke width past the endpoint, and an exported wall strokes at its full thickness, so a
round cap at a jamb would push half the wall's thickness of dark ink back into the doorway. A
stretch bounded by a cut therefore strokes with `stroke-linecap: butt` and stops square at the
jamb, which is the perpendicular cut decision 4 describes. A stretch still reaching both of its
wall's own endpoints keeps the round cap, because the exporter draws each authored wall end to end
with no mitring and those rounded ends fill the notch where two walls meet. A wall with no openings
exports what it exported before.

The projection is not shared with the canvas. `editor/plan/opening-spans.ts` is built on
`openingJambs` and `projectPointOntoWall`, both of which live in `editor/plan/opening-geometry.ts`,
and `core/` does not import from `editor/`. The exporter carries its own filter by host wall id and
its own scalar projection of each jamb onto the wall axis, a dozen lines built from
`core/geometry/vector` and `core/scene/wall-id`. Lifting one copy into a shared core module and
pointing the canvas at it is worth doing once a second caller inside `core/` wants the same answer.

One consequence is new. A zero-length wall used to export a round dot, since a `<line>` with equal
endpoints and a round cap still paints. `wallFaceGeometry` treats a run that short as having no
direction and returns no stretches, so such a wall now exports nothing. Neither the canvas nor the
export has ever drawn a zero-length wall on purpose.

## Update (2026-11-20): derived rooms inset by the resolved thickness

The room derivation in `core/topology/rooms.ts` now reads `effectiveWallThickness`, so both the
clear boundary and the outer boundary of a room sit on the drawn assembly faces. Where the profile
total differs from the raw figure, both polygons used to sit off the drawn faces; they now meet
them. The 2026-08-15 update said `rooms.ts` reads the raw figure on purpose. That no longer holds:
the thickness map behind the inset and the outset was the only raw reader in the file, and the
wall graph that nodes the arrangement reads no thickness at all.

The fallback rule is the same as for the other readers: a wall with no profile, or a profile id
the registry does not carry, resolves to its raw thickness. Issue #674 closes with this change.

## Update (2026-11-20): the plan wall graph is built once per scene change

The consequences above accepted a wall graph rebuilt on every `drawPlan` call and named where the
fix belonged: a memo at the plan-scene layer, invalidated when the scene graph changes rather than
on every draw. That memo now exists, and issue #546 closes.

`editor/plan/plan-wall-graph.ts` holds the plan's graph builder, `planWallGraph` (moved out of
`draw-plan.ts`, where it was `wallGraphOf`, with its body unchanged), and `createPlanWallGraphMemo`,
a single-entry cache keyed by the identity of the walls array. Given the array it saw last, the
memo returns the graph it built last. Given any other array, it builds a new graph and keeps that
pair instead. `usePlanRedraw` in `editor/plan/plan-scene.ts` creates one memo per mounted plan
and passes it to `drawPlan` as the `wallGraphFor` option. `drawPlan` hands that function the
walls it is about to draw, so the graph always matches them. Other callers of `drawPlan` pass no
`wallGraphFor` and still build the graph on each call.

Array identity is a safe key because the model updates immutably
([[ADR-0005-command-pattern-framework-captured-inverse]]). A dispatch, an undo, or a redo that
changes something produces a new scene graph, and the active-floor filter then builds a new walls
array from it. A floor switch builds a new array too. Between those events the array keeps its
reference. For the memo to return a stale graph, a wall would have to change in place, and that
would break the scene graph first. The graph also reads only each wall's `id`, `start` and `end`.
Drawn thickness reaches the poche through `wallFootprints` and `effectiveWallThickness`, which
still run on every draw, so a thickness edit shows at once.

A redraw that leaves the walls alone (a pan, a zoom, a hover change, a snap, a marquee, or a wall
preview while drawing) reuses the graph. Any model edit rebuilds it once, even one that touches no
wall, because the walls array is new. A key on each wall node would skip that rebuild, but no
gesture dispatches once per pointer move today, so it would save at most one build per dispatch.
If that changes, the key can change behind the same seam.

`editor/plan/plan-scene-wall-graph.test.ts` pins the behavior. It counts calls to the core
`buildWallGraph` export while `usePlanRedraw` redraws. Two draws over the same walls array build
the graph once, and a third draw over a new array with a moved wall builds it again and draws the
faces out to the moved end.

## Update (2026-11-29): the graph reads wall ends from the path

A wall scene node now carries a `path` and no `start` or `end`
([[ADR-0201-wall-path-accessor-and-the-arc-wall-made-by-bending]]). Where the section above says
that the graph reads each wall's `id`, `start` and `end`, `planWallGeometry` in
`editor/plan/plan-wall-graph.ts` takes the two ends from the path with `pathStart` and `pathEnd`.
It passes the wall's `thickness` to the graph builder as well.

## Update (2026-12-24): the paint band becomes a strip beside the face line

The decision above puts the paint band between the poche and the face lines so that it stays
visible. It does not: the band is 3 px wide and the ink over it 2.5 px, on the same center.
[[ADR-0315-the-plan-draws-the-finish-of-a-wall-face-as-a-strip-beside-its-face-line]] replaces the
band with a filled strip that reaches 3 px past the ink. The strip takes its ends from the mitered
footprints, which also closes the gap at corners that this record left open. The order of drawing
stays: poche, finish, face lines.

## References

- [[ADR-0159-plan-ink-weight-hierarchy]] (the ink roles this builds on; its wall-stroke-width claim
  is superseded here).
- [[ADR-0080-generalized-wall-junction-geometry]] (the junction fan and miter limit this composes).
- [[ADR-0137-wall-construction-profiles]] (the profile registry, and the named deferral of the 2D
  symbol that issue #414 closes).
- `core/geometry/wall-face.ts` (`wallFaceGeometry`, `WallFaceStretch`).
- `core/topology/wall-footprint.ts` (`wallFootprints`, the mitred corners).
- `core/scene/construction-profile.ts` (`effectiveWallThickness` and its fallback rule).
- `editor/plan/draw-plan.ts` (`drawableWalls`, `drawWallPoche`, `drawWallFaces`).
- Issue #414 (size the 2D plan wall symbol from the construction-profile thickness).
- Issue #521 (the durable geometric break for the wall-break gap fill, closed by the 2026-09-07
  update).
- Issue #546 (memoize the plan wall graph so a pan or zoom stops rebuilding topology, closed by
  the 2026-11-20 update).
- Issue #547 (bring the surface-paint band, the wall-face hit band, and an opening's `hostThickness`
  onto the construction-profile thickness the drawn symbol now uses).
- Issue #550 (bring the SVG plan export's wall stroke onto the same resolver, so an exported
  opening gap stops outrunning the wall it breaks).
- Issue #552 (the walk-mode collision standoff, fixed on 2026-08-17: the walker now stands
  off the resolved assembly face the 3D view renders; ADR-0135 carries the record).
- Issue #661 (retire the opening gap fill in the SVG plan export, closed by the 2026-09-07 export
  update above).

## Update (2026-12-25): the wall ends and line widths of the SVG export

A stretch of wall that an opening cuts gets a disc where it reaches an end of its own wall, so the
corner of the house stays filled. The jamb stays square. Every line of the export states its width.
See [[ADR-0324-a-plan-drawing-keeps-each-mark-at-its-true-place-and-size]], rule 4.

## Update (2026-12-26): the core of a junction is solid in the plan

Mitered pieces do not always tile a junction, as decision 2 assumed. At a T, a crossing, or a corner
of three walls they leave a core open between their ends, and the plan showed it as a pale wedge. The
3D walls close that core with `junctionFills`
([[ADR-0082-three-dimensional-wall-junction-fill]]). `cutWalls` in `core/topology/wall-cut.ts` now
gives the plan the same fills, together with the pieces of the walls.

- An opening that lies across a junction, or reaches into it, stays clear. It cuts the fill only when
  its wall goes on past the junction. A door in a partition that starts inside an outside wall
  leaves the outside wall whole.
- The canvas fills all pieces and cores as one path. Filled one by one, two rings that share an edge
  leave a pale seam along it.
- A piece between a jamb and a miter is drawn also where only one of its faces has a length. The
  consequences above describe that triangle as dropped. `wallFaceGeometry` cuts the piece along the
  miter, and the plan strokes the one face that stands there. Where both faces have a length, the
  piece joins their ends with a straight line and still leaves out the small triangle beyond it.

The 3D walls and the exports are unchanged. The SVG export strokes each wall over its whole length at
its full width, and the PNG and PDF exports are made from it, so none of them had the wedge.

## Update (2026-12-28): the export fills the cut walls of the plan

The SVG export now draws the same wall cut as the plan
([[ADR-0331-a-thinner-wall-leaves-the-corner-of-thicker-walls-whole]], decision 9). `svgWallShape` in
`core/export/svg/svg-wall-shapes.ts` fills the pieces and cores that `cutWalls` returns as one path
per floor, with the id of the floor in `data-floor-id`. The PNG and PDF exports are still made from
the SVG, so they change with it. This replaces parts of the updates above:

- The export no longer strokes each wall along its centerline, as the updates of 2026-08-17,
  2026-09-07, and 2026-12-26 describe. The round caps are gone, and so is the disc of the 2026-12-25
  update. The line widths of that update still apply, and an opening keeps its jamb caps.
- The canvas and the export share one projection of the openings onto a wall. `openingSpansAlong`
  moved from `editor/plan/opening-spans.ts` to `core/scene/wall-cut-of-floor.ts`, and the export's
  own copy from the second 2026-09-07 update is gone.

The face lines of the plan changed too. Where a wall ends on the face of another, the plan strokes no
line across its mouth (ADR-0331, decision 10).
