---
slug: decisions/ADR-0297-the-top-of-a-wall-is-cut-to-the-roof-over-it
title: 'ADR-0297: The top of a wall is cut to the roof over it'
type: decision
tags:
  [
    three-dimensional,
    walls,
    roofs,
    porches,
    derived-geometry,
    scene-graph,
    depth,
    picking,
    stories,
    visual-regression,
  ]
related:
  [
    decisions/ADR-0062-three-dimensional-floor-slabs-and-ceilings,
    decisions/ADR-0082-three-dimensional-wall-junction-fill,
    decisions/ADR-0102-depth-bias-for-coincident-surfaces,
    decisions/ADR-0133-ordered-depth-bias-ladder-for-stacked-coincident-surfaces,
    decisions/ADR-0150-slab-side-face-inset-off-shared-centerline,
    decisions/ADR-0152-linux-scene-baseline-lane,
    decisions/ADR-0218-exterior-walls-follow-the-rooms-along-the-wall,
    decisions/ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity,
    decisions/ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle,
    decisions/ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces,
    decisions/ADR-0279-a-porch-roof-above-the-eave-runs-on-into-the-roof-of-its-floor,
    decisions/ADR-0286-an-edge-courtyard-leaves-its-garden-walls-bare-and-the-roof-tool-draws-an-outline-by-its-corners,
    decisions/ADR-0291-a-box-gutter-is-a-lined-trough-set-into-the-top-of-a-roof-along-an-eave-edge,
    decisions/ADR-0295-the-floor-structure-of-a-story-reaches-down-to-the-wall-tops-of-the-story-below,
    decisions/ADR-0310-an-opening-has-a-sill-setting-and-a-lintel-setting-and-masonry-cladding-makes-them-stone,
  ]
sourceFiles:
  [
    docs/specs/2026-12-04-roofs-and-porches.md,
    docs/plans/2026-12-24-cut-wall-tops-to-the-roof.md,
    core/scene/scene-graph.ts,
    core/scene/wall-node.ts,
    core/scene/wall-height.ts,
    core/scene/wall-top.ts,
    core/scene/wall-top-cut.ts,
    core/scene/scene-graph-assembly.ts,
    core/scene/scene-graph-deriver.ts,
    core/scene/roof-scene-node.ts,
    core/scene/roof-kind.ts,
    core/scene/porch-kind.ts,
    core/scene/wall-under-edge.ts,
    core/scene/porch-roof-node.ts,
    core/elements/element-kind.ts,
    core/roof/roof-thickness.ts,
    core/roof/roof-gutters.ts,
    core/roof/roof-surface-height.ts,
    core/roof/sides-against-walls.ts,
    core/roof/wall-cover.ts,
    core/roof/keyed-region-clip.ts,
    core/porch/porch-roof.ts,
    core/geometry/convex-clip.ts,
    core/geometry/convex-subtract.ts,
    core/topology/wall-footprint.ts,
    core/topology/wall-ground.ts,
    engine/scene/wall-builder.ts,
    engine/scene/wall-prism.ts,
    engine/scene/wall-head-band.ts,
    engine/scene/wall-aperture-union.ts,
    engine/scene/wall-cut-top.ts,
    engine/scene/cut-top-edges.ts,
    engine/scene/wall-opening-cut-top.ts,
    engine/scene/wall-opening-outline.ts,
    engine/scene/void-prism.ts,
    engine/scene/junction-fill-builder.ts,
    engine/scene/roof-gable-builder.ts,
    engine/scene/geometry-utils.ts,
    engine/scene/surface-uvs.ts,
    engine/scene/edge-overlay.ts,
    engine/scene-view/wall-element-builder.ts,
    engine/materials/role-appearance.ts,
    editor/elements/roof/roof-plate-height.tsx,
    bridge/react/harness-fixtures.ts,
    bridge/react/roof-harness-fixtures.ts,
    bridge/react/every-roof-harness-fixtures.ts,
    e2e/tests/scene-visual-regression.spec.ts,
    e2e/tests/scene-live-view-visual-regression.spec.ts,
  ]
status: current
updated: 2026-12-28
---

# ADR-0297: The top of a wall is cut to the roof over it

## Status

Current. This is the design note that issue #1342 asks for, and the change that adds this record
builds it, along the plan in `docs/plans/2026-12-24-cut-wall-tops-to-the-roof.md`. The context below
describes the code before the change, and the line references in this record are to that code.

The owner decided one thing before this record: the roof stays where it is and the wall gives way.
Roof heights, eaves, trim, and room ceilings do not move. Four choices in this record are defaults
and open to change: the 0.1 mm gap in decision 4, the step in decision 7, the gable walls in
decision 12, and the new wording of the notice in decision 14.

This record changes section 7.2 of `docs/specs/2026-12-04-roofs-and-porches.md`, which used to say
that walls keep their flat top under a roof and now states the rule of this record.
It extends [[ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity]] and
[[ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle]].

## Context

In the 3D view the top of a wall can stand above the roofing. The first scene of a room under a hip
roof shows a thin strip of wall along every eave, 28.5 mm high.

### How a wall top is made today

Every wall is a prism with a flat top. A wall node has one height, the ceiling height of its floor
(`core/scene/wall-node.ts:23`), and `wallHeight(node)` is the only way to read it
(`core/scene/wall-height.ts:8`). The 3D view builds one mesh for each stretch of a wall between two
junctions (`buildWalls`, `engine/scene/wall-builder.ts:67`). Four builders read the height:

- A stretch with no opening is a prism over its mitered footprint, with one flat quad as its top
  (`engine/scene/wall-prism.ts:68` and `:130`).
- A stretch with openings draws one rectangle from the floor to the height, cuts the openings out
  of it, and uses the same outline for both long faces. Its top is one quad across the thickness
  (`engine/scene/wall-builder.ts:203`, `:263`, `:362`).
- The fill where three or more walls meet rises to the tallest of those walls
  (`engine/scene/wall-builder.ts:137`, `engine/scene/junction-fill-builder.ts:56`).
- The band of wall over the head of a bay window runs from the head height to the wall height
  (`engine/scene/wall-head-band.ts:59` and `:74`).

The facets of a bay window are wall nodes from the same derivation
(`core/scene/wall-node.ts:40`), so they go through the first two builders. A wall under a porch
roof is an ordinary wall. Walls are straight: `WallPath` is a line (`core/geometry/wall-path.ts:11`)
and a bow window is made of straight facets. The gable wall, the triangle between the wall top and
the roof at a gable end, is not a wall node. The roof derives it and `roof-gable-builder.ts` draws
it, with its top in the plane of the roof.

### What the roof draws

Inside its plate line a roof is a sheet with no thickness. The roofing is drawn double-sided
(`engine/materials/role-appearance.ts:186`) and nothing is drawn under it. The roof thickness in
the model is a placeholder of 200 mm (`core/roof/roof-thickness.ts`) that does two things: it puts
the level soffit of a boxed eave 200 mm under the eave line, and it limits the depth of a box
gutter. So a roof has an underside only outside the plate line, and that underside is level.

Roof bodies are joined in one pass over the whole project (ADR-0267). A part of a roof that lies
inside another roof body is not drawn. Each roof node lists what it draws: the roofing as convex
pieces with a height at each corner (`core/scene/roof-scene-node.ts:37`), and the level floors of
its box gutter troughs (`core/roof/roof-gutters.ts:17`), which lie below the roofing in the eave
band (ADR-0291). A porch roof is a roof node inside the porch node.

### Where walls stand above a roof

A throwaway test, not committed, sampled every scene fixture with a roof. It compared the flat
wall top with the lowest roofing drawn over it and found four cases.

1. **The roof outline lies on the center line of the wall.** The roof passes through the plate
   line at the plate height and rises from there. Outside the plate line it falls. A wall whose
   center line is the plate line has half its thickness outside, under the falling part. With a
   114 mm wall and a pitch of 0.5 the outer edge of the wall top is 57 mm × 0.5 = 28.5 mm above the
   roof. The older scene fixtures are built like this (`hip-roof`, `gable-roof`, `chimney-roof`,
   `joined-roofs`, the porch scenes with a house roof, `canted-bay-roof`). The spec puts the
   outline on the outer face of the wall (section 4.1, "The outline lies on the plate line, which is
   the outer face of the exterior walls"), and the roof tools do that. An eave on an outer face
   leaves no wall above the roof: `box-gutter-house`, `two-plane-roof-house`, and most of the test
   building with every roof shape measure zero.
2. **A roof edge follows a wall that has a roofed room on one side only.** The test building holds
   what the tools store. Its wing has a roof whose back edge lies on the center line of the wall
   between the wing and an open courtyard. Half of that wall is under the eave, 75 mm above the
   roofing.
3. **A wall runs out under an overhang.** A garden wall that continues past the house passes under
   the eave overhang (ADR-0286). It stands 300 mm above the roofing at the eave line in
   `edge-courtyard-roof` and in the test building.
4. **The plate is below the wall height.** The spec allows this and the roof inspector warns that
   "the walls show through the roof".

The same test found walls that stand above a roof and must stay as they are. A wall of an upper
story stands over the roof of a lower wing. A house wall rises behind a porch roof or a wing roof
that ends against it: 700 mm in `porch-wrap-around`, 243 mm in `story-joint`, 200 mm in
`joined-roofs`, 141 mm beside the bay roof in `canted-bay-roof`. In the older fixtures the roof
edge that ends against such a wall lies on the center line of the wall, so the roof reaches half
the thickness into the wall.

### What core has

Core has no function that gives the cut. It has the parts: the drawn pieces on the roof nodes,
`clipConvexPolygon` (`core/geometry/convex-clip.ts:58`), `subtractConvexPolygons`
(`core/geometry/convex-subtract.ts:50`), and `halfPlaneBelow`, the side of a line where one roof
plane is under another (`core/roof/keyed-region-clip.ts:52`). `roofSurfaceHeightAt`
(`core/roof/roof-surface-height.ts:11`) gives the highest roof body over one point. It cannot give
the cut. It knows nothing of gutter troughs, of stories, or of the walls a roof ends against, and
it answers for one point where a wall top needs areas.

## Decision

1. **The roof does not move.** A roof stays where its outline, plate height, pitch, and overhang
   put it. The wall top changes, and nothing else does.

2. **A wall ends under the roof.** Over each point of the ground a wall stands on, the wall rises
   to its flat top, which is the ceiling height of its floor. Where a roof surface that counts
   (decisions 3, 5, and 6) lies lower than the flat top, the wall ends 0.1 mm under that surface.
   Where no roof lies over a point, the wall keeps its flat top.

3. **The surface is what the roofs draw facing up.** It is the roofing pieces of every roof and
   every porch roof, after the bodies are joined, and the floors of the box gutter troughs. Where
   two of them lie over one point, the lower one counts. Soffits, fascias, gable walls, and the
   sides of a trough are not part of it. The cut reads the same pieces that the 3D view draws, from
   the roof nodes, so the wall and the roof cannot disagree.

4. **The wall is cut to the sheet, with a gap of 0.1 mm.** The roof has no underside inside the
   plate line, so "the underside of the roof" is the sheet itself. Under an eave the wall ends
   inside the boxed eave, above the soffit, where the soffit and the fascia hide it. The gap is
   `SLAB_SIDE_FACE_INSET_MM` (`engine/scene/geometry-utils.ts:27`), and the 3D builders apply it,
   not core: it exists so that a click on the roofing cannot pick the wall top, which is why
   ADR-0295 lifts the base of a floor slab by the same distance. At a distance the gap is smaller
   than one step of the depth buffer. The wall top then relies on the depth bias that its surface
   role `top` already has (`engine/materials/role-appearance.ts:190`), which lets the roofing win.
   The cut adds no surface role and no bias value.

   The bias does not help the lines of the edge overlay. A line has no depth bias and takes its
   depth from its edge, so an edge 0.1 mm under the roofing shows through it as a thin dark line.
   The overlay therefore leaves out the edges of a cut top (`engine/scene/cut-top-edges.ts`): every
   edge of a cut part, the edge of a flat part where the roof meets it, and the edges of the upright
   face, 0.1 mm high, that closes the step between the two. That face is flat, but the mesh stores
   its corners as 32-bit numbers, and far from the plan origin the rounding tilts its triangles
   enough for the overlay to draw the edges between them. Prisms, walls with openings, junction
   fills, and head bands all leave these edges out. Where the top steps up past the end of a roof,
   the edge at the full height keeps its line.

5. **A roof cuts the walls of its own story and of the stories below it.** It never cuts a wall of
   a story above its host floor, compared by floor elevation. An upper wall that stands over the
   roof of a lower wing keeps its flat top.

6. **For the cut, a roof ends at the wall it ends against.** An edge of kind `abutting` says that a
   wall rises beside the roof there. An attached edge of a porch is such an edge
   (`core/porch/porch-roof.ts:6`). For each abutting edge the cut looks for the walls of the host
   story that are parallel to the edge, hold the line of the edge in their body or on a face, and
   share some length with the roof along that line, eave overhangs included. The roof surface of
   decision 3 is then cut back along the whole line to the wall face nearest to the roof. With the
   edge on the wall face, as the tools draw it, this changes nothing. With the edge on the center
   line it takes away the half thickness that reaches into the wall. The cut follows the whole
   line, not only the span of the edge, for two reasons. At the corner of a wrap-around porch the
   end of the next wall lies inside the wall the porch is attached to. And the eave of a bay roof
   runs past the ends of its abutting edge into the house wall beside the bay.

   A porch roof takes these limits from the attached edges of the porch as it is stored. That
   holds for every body, a body that runs on over the house (ADR-0281) included, because a run-on
   can still end against the wall along part of that side, as at the low ends of a hip. Beyond a
   limit the surface stays on four kinds of ground:
   - Inside the footprint of another body of the same porch, short of the walls that body ends
     against. A porch with inside corners has several roof bodies, and only one of them draws a
     surface that two of them share.
   - On the strip from the wall face to the line of the attached edge, along the stretch where the
     porch's drawn roofing carries on past that line.
   - Past that line, wherever the porch's roofing is drawn. A run-on is drawn there only where it
     rises above the house roof.
   - Beyond the wall face, wherever the porch's roofing is drawn above another roof of the same
     story, short of the walls that roof ends against. A roof that ends against a wall puts no
     surface over it, so the porch roof hides nothing of that roof there and the wall keeps its
     flat top. Beside a house roof with an eave overhang, the valley between the two roofs crosses
     the wall at a slant. From the valley to where the porch roofing leaves the line of the
     attached edge, the porch roof lies above the overhang and hides the house roof, so the house
     roof puts no surface over the wall there. Where the porch roofing lies under the overhang,
     as at the low ends of a hip, this ground does not apply.

   On the last three of these grounds the troughs of the porch's box gutters count as part of its
   roofing. A trough takes its strip out of the roofing piece of its roof side, so the roofing alone
   leaves a gap there. Without the troughs, a trough that runs on over the wall into the house roof
   would have that wall standing in it at full height.

   The footprint of a run-on body is not ground in itself. Where its roofing neither passes the
   line nor lies above another roof, the wall cover ends at the wall face like that of any other
   roof.

7. **The top of a cut wall is a set of flat pieces.** Under one roof plane the top is one sloped
   face. Under a hip, a valley, a ridge, or the break of a two-plane roof it has one face for each
   plane, and the line between them lies under the roof line. The slope can change across the
   thickness: with the plate line on the center line, the inner half of the top stays flat and the
   outer half falls. Where the roof ends over a wall, the top steps up to the flat height at the
   edge of the roof. A garden wall under an eave is therefore notched below the overhang and
   stands at full height beyond the eave line.

8. **Each wall node carries its cut.** `WallSceneNode` gets an optional field, with the working
   name `topCut`: convex pieces in plan millimeters with a height above the host floor at each
   corner. The heights are those of the roof surface, without the gap. The pieces cover only the
   ground where the surface is lower than the flat top by more than `LENGTH_TOLERANCE_MM`, inside
   the rectangle of the wall lengthened at each end by the longest miter (`longestMiter`,
   `core/topology/wall-footprint.ts`): `MITER_LIMIT` times half the thickness of the thickest wall
   of the floor. The thicker of two walls sets the miter limit at their corner, so a thin wall can
   reach farther there than its own thickness allows.

   A piece stays only if it cuts the ground that the wall is built on (`wallGrounds`,
   `core/topology/wall-ground.ts`). That ground is the convex outline of the mitered pieces of the
   wall, of the fills at its junctions, and of its open stretches, where a head band can stand. It
   comes from the wall network of the floor, which has the same pieces and fills as the 3D view. A
   piece that stays is not trimmed: the corners of a trimmed one round differently, and the wall
   under it then gets other triangles. A wall that no piece cuts has no `topCut`, and its mesh is
   unchanged, though its node can still carry `roofBelowTop` (ADR-0310, decision 8). That includes
   a wall under an eave that only passes its corner, as in a house with the plate line of its roof
   on the outer wall faces. `height` keeps its meaning, the flat height, and `wallHeight` does not
   change.

   Until 2026-12-28 every piece in the rectangle stayed. The walls of such a house carried pieces
   past their ends, which drew nothing but changed with the pitch and the plate height, and each
   change rebuilt the walls of the floor.

9. **The scene graph derives the cut after the roofs.** `assembleSceneGraph` already derives the
   element nodes before the walls (`core/scene/scene-graph-assembly.ts:139`). An element kind can
   say what it cuts out of rooms (`roomCut`, `core/elements/element-kind.ts:53`). In the same way
   a kind can now give the surface that its nodes put over walls, and the roof kind and the porch
   kind do. A roof node holds that surface, already cut back at the walls of decision 6, so the
   node is derived again when one of those walls changes. The pure projection and the cached
   deriver both use the surface and give equal graphs. The
   cached deriver compares a cut by value and keeps the cut node while the wall, its cut, and the
   roofs below its flat top (`roofBelowTop`) are the same. The 3D view rebuilds the walls of a
   floor when a wall node differs in anything but `roofBelowTop`, which only the stones of an
   opening read ([[ADR-0310-an-opening-has-a-sill-setting-and-a-lintel-setting-and-masonry-cladding-makes-them-stone]],
   decision 8).

10. **One function in core gives the top over a piece of ground.** It takes a polygon, the flat
    height, and cut pieces, and returns the flat parts and the cut parts that tile the polygon.
    Where cut pieces overlap, the lower one wins, and two equal ones count once. Every builder
    uses it: the prism, the wall with openings, the junction fill, and the head band. A junction
    fill passes the pieces of all the walls that meet there.

11. **The cap and the faces of a wall share their corners.** The long faces and the end faces
    follow the edge of the top pieces above them, so each long face has its own top line. A mesh
    with corners that do not meet would draw extra lines in the edge overlay and could show a
    crack.

12. **Gable walls do not change.** Their top already lies in the roof plane and takes the depth
    bias (`engine/scene/roof-gable-builder.ts:51`). The wall under a gable wall is cut like any
    other wall, which matters only at its ends near the eaves.

13. **An opening is clipped by the top of its wall.** A void that reaches above the top line of a
    face ends there, and the reveal lines only the part under the line. The top of the wall is open
    where the void passes it, as it is on a wall with a flat top. A void that stands at a mitered
    corner is cut from each long face up to the corner of that face. The model has no rule that
    keeps a window under a roof, and this record adds none.

14. **The cut belongs to the building.** It does not depend on "Show roof" or on the one-floor
    view, so with the roof hidden a cut wall shows its sloped top. The notice for a
    plate below the wall height stays, because the roof then cuts walls off below their full
    height. Its text changes to "The plate height is below the wall height, so the roof cuts the
    walls off below their full height." The notice does not mention ceilings. A room ceiling is
    one plane that faces down and is drawn from that side only
    ([[ADR-0062-three-dimensional-floor-slabs-and-ceilings]]), so from above it does not show
    through the roof, apart from its lines when the edge overlay is on. The effect on a ceiling is
    seen from inside the room, where the roofing, drawn on both sides, hangs below the flat
    ceiling near the eaves. A room can also set its own ceiling height, which neither the walls
    nor the notice read.

## What stays the same

- Ceilings, the depth of a floor structure (ADR-0295), the plate height of a roof, porches, and
  chimneys read `defaultCeilingHeight` of the floor, not the wall mesh.
- `sidesAgainstWalls` asks whether a wall rises beside a roof edge and reads the flat height
  (`core/roof/sides-against-walls.ts:36`). It must keep doing so, or a cut wall would no longer
  count as a wall the roof ends against.
- Texture coordinates of a wall face come from the world position of each corner
  (`engine/scene/surface-uvs.ts:41`), so a finish does not shift when the top line moves.
- Shadows, the selection outline, and the fade of near walls work on the meshes and follow the new
  shape. The edge overlay does too, apart from the edges that decision 4 leaves out. No setting
  changes.
- The plan view, plan hit tests, walk collision, and the SVG export read the path and the thickness
  of a wall and never its height.
- Nothing new is stored. The file format does not change.

## Not built yet

- A wall whose top follows the roof on purpose, such as a knee wall or an attic room with a sloped
  ceiling. The spec reserves `wall.heightProfile` for that (section 16, issue #1278).
- A real underside of the roof. When a layered roof assembly replaces the placeholder thickness,
  the surface of decision 3 becomes the underside of that assembly.
- A rule that keeps openings below the roof (decision 13).

## Alternatives considered

- **Move the roof outline to the outer face of the wall.** Ruled out before this record. It would
  also leave cases 2 to 4 of the context as they are.
- **Cut to the highest roof over a point (`roofSurfaceHeightAt`).** It is right for bodies that are
  joined, where the lower part is hidden. It is wrong for a porch roof under a house eave, where
  both are drawn and the wall would pass through the lower one, and it ignores gutter troughs.
- **Cut to the soffit under an eave.** The wall would end 200 mm lower outside the plate line than
  inside it. Nobody would see the difference, since the eave box hides that part of the wall.
- **Put the wall top exactly in the roof plane, with the depth bias alone.** The gable walls do
  this. A click then hits the roofing and the wall top at the same distance.
- **Exempt a wall from a roof that ends against it, wall by wall.** At the corner of a wrap-around
  porch the neighbor wall, which the porch is not attached to, would get a notch.
- **Cut a wall only where the roof covers its whole thickness.** It fails in case 1, which is the
  reported defect.
- **Cut only while the roof is drawn.** The walls would change shape with a view toggle, and every
  toggle would rebuild them.
- **Keep one roof surface for each floor outside the wall nodes.** The builders would need a second
  input next to the nodes, and the rule that a build is reused while its nodes are the same objects
  would need a second condition.
- **Draw the edges of a cut top a few millimeters lower (`limitEdgeOverlay`).** The outline of the
  wall would then stay when the roof is hidden. But a line covers whole pixels, and with a house in
  view one pixel spans ten millimeters or more, so a line that little under a roof seen at an angle
  could still show through.

## Consequences

- A house whose roof edges lie on outer wall faces, with the plate at the wall height and no
  garden walls under an eave, gets the same meshes as before, and its wall nodes carry no cut
  (decision 8).
- Every other roofed scene changes by the strip that stood above the roofing. The plan lists the
  screenshot baselines that move, for darwin and for linux.
- The older scene fixtures keep their roof outlines on the wall center lines. They are the
  regression case for this rule, and the fixtures with outlines on outer faces show that such a
  house does not change.
- One test builds the walls of every scene fixture with a roof and checks that no point of a wall,
  a fill, or a head band lies above the roof surface over it, and that the roofs of decisions 5
  and 6 lower no wall that they leave alone. A wall under two roofs, such as the wall of a house
  that a porch roof ends against, is cut by the roof of the house only.
- A roof edit that changes the `topCut` of a wall rebuilds the walls of that floor with it. In a
  house whose roof cuts no wall top, a new pitch, plate height, or overhang that leaves the tops
  uncut rebuilds no wall.
- Where the roof does cut the walls, an overhang edit can still rebuild them without a visible
  change: if the eave ends within the longest miter of a wall end, the pieces there end with it.
- With the edge overlay on, as in the drafting view style, the cut part of a wall top has no lines.
  Under a drawn roof nobody can see that part. With the roof hidden, it shows as a plain face: the
  line along its outer edge is missing, and so are the lines between its pieces and at the foot of
  a step. The upright corners of the wall, its foot, and the flat part of its top keep their lines.
- A cut wall has more triangles: one top piece for each roof plane over it, and a face strip under
  each.

## Known limits

- An eave edge that runs into a taller wall of its own story cuts that wall. The edge should be
  abutting, and the roof tools set that (`withSidesAgainstWalls`). A roof stored with the wrong
  edge kind shows the fault as a notch in the wall.
- The step of decision 7 leaves a wall face that rises from the edge of the roof. That is right
  for a wall taller than the eave, though it looks odd on a garden wall.
- A wall with its outer face on the plate line is not cut, and the outer edge of its flat top lies
  in the roofing. The edge overlay draws that edge, as it did before this record, so a line can show
  on the roofing along the plate line. The top edges of a gable wall (decision 12) show through the
  roofing beside the rake in the same way.
- A chimney stack leaves a hole in the roof. A wall under that hole keeps its flat top there, and
  the stack hides it.

## References

- Issue #1342 (the defect and the request for this note), issue #1278 (wall height profile).
- `docs/specs/2026-12-04-roofs-and-porches.md`, sections 4.1, 7.2, and 16.
- `docs/plans/2026-12-24-cut-wall-tops-to-the-roof.md`.
- [[ADR-0295-the-floor-structure-of-a-story-reaches-down-to-the-wall-tops-of-the-story-below]],
  decisions 4 and 5, for the 0.1 mm lift and the depth bias.
- [[ADR-0291-a-box-gutter-is-a-lined-trough-set-into-the-top-of-a-roof-along-an-eave-edge]] for
  the trough floors.
- [[ADR-0152-linux-scene-baseline-lane]] for the two baseline families.
