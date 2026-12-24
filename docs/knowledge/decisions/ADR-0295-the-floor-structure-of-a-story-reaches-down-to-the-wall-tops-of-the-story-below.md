---
slug: decisions/ADR-0295-the-floor-structure-of-a-story-reaches-down-to-the-wall-tops-of-the-story-below
title: 'ADR-0295: The floor structure of a story reaches down to the wall tops of the story below'
type: decision
tags: [three-dimensional, floor-slab, rooms, derived-geometry, scene-graph, depth, picking, stories]
related:
  [
    decisions/ADR-0062-three-dimensional-floor-slabs-and-ceilings,
    decisions/ADR-0076-three-dimensional-floor-slab-under-walls,
    decisions/ADR-0129-floor-slab-shared-interior-edges-stop-at-centerline,
    decisions/ADR-0132-surface-edge-overlay-opt-in-view-toggle,
    decisions/ADR-0133-ordered-depth-bias-ladder-for-stacked-coincident-surfaces,
    decisions/ADR-0150-slab-side-face-inset-off-shared-centerline,
    decisions/ADR-0250-tiled-image-finishes-and-world-anchored-texture-coordinates,
    decisions/ADR-0282-undo-steps-record-replaced-slices-and-transactions-replace-coalescing,
    decisions/ADR-0285-a-chimney-stack-cuts-its-footprint-out-of-the-rooms-on-each-floor-it-crosses,
  ]
sourceFiles:
  [
    docs/specs/2026-12-18-command-layer.md,
    docs/specs/2026-12-04-roofs-and-porches.md,
    core/model/floor-above.ts,
    core/scene/floor-slab.ts,
    core/scene/bay-node-id.ts,
    core/scene/room-nodes.ts,
    core/scene/room-outline-stretches.ts,
    core/scene/scene-graph.ts,
    core/scene/scene-graph-assembly.ts,
    core/scene/scene-graph-deriver.ts,
    core/geometry/ring-edges.ts,
    core/geometry/region-difference.ts,
    core/geometry/polygon.ts,
    core/topology/rooms.ts,
    core/topology/room-walk.ts,
    engine/scene/room-builder.ts,
    engine/scene/room-slab-band.ts,
    engine/scene/room-slab-sides.ts,
    engine/scene/surface-uvs.ts,
    engine/scene/selection-outline.ts,
    engine/scene/edge-overlay.ts,
    engine/scene/geometry-utils.ts,
    engine/scene-view/room-scene-node-equal.ts,
    engine/materials/material-provider.ts,
    engine/materials/role-appearance.ts,
    engine/materials/surface-material-provider.ts,
    app/harness-environment.ts,
    app/harness-environment-story-joint.ts,
    app/harness-paint.ts,
    bridge/react/harness-fixtures.ts,
    bridge/react/scene-harness-camera-pose.ts,
    bridge/react/story-joint-harness-fixtures.ts,
    e2e/tests/scene-visual-regression.spec.ts,
  ]
status: current
updated: 2026-12-24
---

# ADR-0295: The floor structure of a story reaches down to the wall tops of the story below

## Status

Current. It covers the geometry of issue #1754 and the finish of the band. The finish and click
behavior in decision 8 is a default, open to change. "Not built yet" below lists the rest of that
issue.

This record supersedes in part [[ADR-0062-three-dimensional-floor-slabs-and-ceilings]]: the 250 mm
placeholder is no longer the slab thickness of a floor that has another floor below it. It extends
[[ADR-0076-three-dimensional-floor-slab-under-walls]],
[[ADR-0133-ordered-depth-bias-ladder-for-stacked-coincident-surfaces]], and
[[ADR-0150-slab-side-face-inset-off-shared-centerline]].

## Context

A project stores the elevation and the ceiling height of each floor. The walls of a floor end at its
ceiling height, and every floor slab was 250 mm thick. Nothing made the three sizes agree. A new
floor has a ceiling height of 2438 mm, and Add floor puts the next floor 3000 mm higher. The lower
walls then stopped at 2438 mm, the slab above them started at 2750 mm, and an open slot 312 mm high
ran around the house.

## Decision

1. **The depth of a floor structure is derived from the floor below.** It is the elevation of the
   floor minus the wall tops below, which are the elevation of the floor below plus its
   `defaultCeilingHeight`. The floor below is the one with the next lower elevation, and on a tie
   the first in the list (`floorBelowOf`). With the default sizes the depth is 562 mm.

2. **Two cases keep the 250 mm placeholder.** One is the lowest floor, which has nothing to reach
   down to. The other is a floor less than 50 mm above the wall tops below, or lower than they are.
   So small a gap is no floor structure.

3. **Each room node carries the depth.** `RoomSceneNode.slabThickness` holds it, and a node of the
   lowest floor omits it. `roomSlabThickness(node)` is the read point and supplies the placeholder.
   The room cache of the scene graph and the comparison that decides whether the 3D view rebuilds a
   room both include the depth, so an edit of the floor below reaches the rooms above. Nothing new is
   stored, and the file format does not change.

4. **The base cap of a slab lies 0.1 mm above the foot of its sides.** The ceiling of the lower room
   and the base of the slab above it share a plane and both face down. Without the lift, a click on
   the ceiling could pick the floor of the story above. The distance is `SLAB_SIDE_FACE_INSET_MM`,
   which already lifts the bottom face of a chimney segment for the same reason. The sides keep
   their full depth, so no slot opens. The lowest slab has the lift too.

5. **The base cap has a surface role of its own, `slabBase`, with a depth bias of factor 1 and
   units 1.** A pick needs only the lift, but at a distance the lift is smaller than one step of the
   depth buffer. The bias then lets the room ceiling win, and also a porch ceiling under an upper
   room. This pair has its own plane, so its rung starts again at 1 and does not continue the Y = 0
   ladder of ADR-0133. A larger factor would let the walls of the upper story show through a thin
   structure: by calculation, for a view 1000 pixels high, from about 6 m away at factor 5 and a
   depth of 50 mm, against 31 m at factor 1. The base always draws the neutral color and never the
   finish of the floor.

6. **Each room node also names the sides it shares with other rooms.** `RoomSceneNode.sharedSides`
   lists the stretches of the room's outer outline where the area just outside lies in another room
   of the same floor: inside that room's outer outline and in none of its holes. The rule covers a
   neighbor whose outline steps past by half a wall, and a room inside a room, all four sides of
   which are shared. Two custom outlines that lie on the same side of a line share nothing there.
   `sharedSidesOf` in `core/scene/room-outline-stretches.ts` compares bounding boxes before it compares
   outlines, and keeps no memo of its own. A node with no shared side omits the field. The
   comparison of the 3D view includes it, so a room rebuilds when a neighbor moves away. The plan
   view and the file format do not change.

7. **Over a story below, no side face stands where the slab meets another room.** The slab has none
   along a shared stretch. A cut room also has none along the holes that its walls give it, around a
   room that stands inside it. The slabs meet there, and the foot of a face would show as a line on
   the ceiling below. The holes that a chimney cut makes keep their faces. The lowest slab keeps
   every face.

8. **Over a story below, the sides that are left along the room's outline are the band, the foot of
   the walls that stand on it.** The band shows the finish of the upper wall face above it. A click on
   it selects that wall, or the bay for a facet of a bay, and makes the face the paint target, so the
   3D pane and the paint panel paint the wall and its band together. The selection outline follows
   the pick: a selected wall or bay is outlined with its band, and the outline of the room leaves
   that part to the wall. The band takes no part in the near-wall fade: a wall that fades leaves its
   band solid, and a click there still selects the wall. The sides that a chimney cut adds stay with
   the floor mesh, and so do all sides of the lowest slab. A room whose sides are all shared has no
   band.

   Note, 2026-12-24: at first this decision drew the band in the neutral `exteriorFace` role with no
   surface of its own, and a click on it selected the room. Seen from outside, the band is the bottom
   of the upper wall, so a paint color or an image on that wall stopped short at the floor line.

9. **A side is split where an outline or a shared stretch ends.** A chimney face can stand in line
   with an outer face at an inside corner. The cut outline then has one edge for both, and only the
   outside part of that edge is band. A neighbor can also touch the middle of a side, which leaves
   band at both ends of that side. `splitEdgesAlong` in `core/geometry/ring-edges.ts` splits the
   edges and sorts the parts, with the same split and side test that the chimney cut uses.

10. **The base cap of every slab is a mesh of its own and gets no edge overlay line.** Over a story
    below, its outline lies just above the ceiling of that story, and a line there would show through
    the ceiling (ADR-0132). The top cap and the sides keep their lines. The base cap carries the
    floor surface, so a pick on it works as before.

11. **The band has no foot line where it stands over a ceiling.** The foot of the band lies in the
    plane of the ceiling below, so under an upper wall that crosses the middle of a lower room an
    edge overlay line along the foot would show on that ceiling. `RoomSceneNode.sidesOverCeiling` lists the stretches of the
    room's outer outline that lie over a ceiling of the floor below: inside the clear outline of a
    room there, in none of its holes, and not along its edge. A room open to the sky has no ceiling
    and does not count. `sidesOverCeilingOf` finds the stretches from the plan geometry of the floor
    below, and the comparison of the 3D view includes the field. The band builder splits the band along
    these stretches and names the foot lines of those parts with `omitFromEdgeOverlay`
    (`engine/scene/edge-overlay.ts`). The overlay still finds the edges of the mesh itself and then
    drops the named ones. The faces stay, and so do the top line, the upright lines at corners, and
    the foot line on every other stretch, where an overhang needs its soffit edge. The lowest slab
    does not change.

12. **Each upper room node also names the wall faces along its outline.**
    `RoomSceneNode.outerWallFaces` lists the sides of the outer outline that run along the outward
    face of a wall, each with the wall id and the side of the wall. Room derivation records in
    `Room.outlineWalls` the wall behind each side of the centerline polygon and how far outside that
    side the outer outline lies. `outsetEdges` (`core/geometry/polygon.ts`) places the sides from the
    same corners that make `outerPolygon`, so their ends agree exactly. `outerWallFacesOf` in
    `core/scene/room-outline-stretches.ts` leaves out what has no outward face: a side on the center
    line of a wall between two rooms, the step between two walls of different thickness, and every
    side of a custom outline. The field is set on every floor that has a floor below, the comparison
    of the 3D view includes it, and nothing new is stored.

13. **The band is one mesh for each wall or bay** (`engine/scene/room-slab-band.ts`). The room
    builder takes the shared stretches out of the sides. The band builder cuts what is left at the
    ends of the faces in `outerWallFaces`, and then over the ceilings below. A part under a face is a
    section with the surface ref of that face, in the same role as the wall builder gives that side.
    Its texture coordinates have the same world anchor as the wall's, so a pattern or an image runs on
    from the wall with no offset
    ([[ADR-0250-tiled-image-finishes-and-world-anchored-texture-coordinates]]).
    The meshes carry the wall or bay in `userData.element`, which a pick reads. They have no entity
    id of their own, and that id is what the fade looks for. The selection outline
    (`engine/scene/selection-outline.ts`) reads the element that a mesh names before any entity id,
    so it takes a band mesh for the same wall or bay as the pick does. A facet wall of a bay names
    its bay in the same way, so a selected bay is outlined with its facets and the band under them.
    The parts under no face are one neutral mesh. A click on that mesh selects the room, and
    selecting a room makes the floor of its story the paint target unless a floor or ceiling of that
    story already is.

    The edge overlay reads one mesh at a time. Where a side face of the band goes on in the same plane
    as another of the same room, the builder omits the upright line at that end, so no line marks the
    change from one wall to the next. Where a partition meets the outer wall, the bands of the two
    rooms each keep their upright line. Two faces count as one plane there when their inset ends are the same point at
    the precision that a geometry stores. At a corner the inset keeps the ends apart, and both lines
    stay.

## Not built yet

These parts of issue #1754 are planned. Their defaults are open to change.

- A rule for the fit of a story refuses a ceiling that reaches into the floor above.
- Add floor puts a new story on a 250 mm structure. It still uses 3000 mm from floor to floor.
- A command sets the height of a story and moves the floors beyond it. With nothing selected, the
  inspector shows the heights of the active floor. No control edits them today.

## Alternatives considered

- **Raise the lower walls to the slab above.** The new surface would be wall, so paint and picking
  would need no work. But an upper story can cover part of a wall, and then the top of that wall has
  to change along its length. That is the `wall.heightProfile` seam reserved for knee walls (#1278).
  Roofs and porches read the wall height as their plate height and would need a second value.
  Rejected.
- **Change only the spacing that Add floor uses.** Every existing file would keep its slot, and a
  later edit of a ceiling height or an elevation would open a new one. Rejected as the whole fix. It
  is one of the planned parts above.
- **Store the depth.** Two elevations and a ceiling height already fix it, so a stored depth could
  only disagree with them. When floors get layered assemblies, the depth of the assembly is a real
  fourth size, and this derivation can check its fit. Rejected for now.
- **Only the lift, or only the bias.** A pick ignores the bias. The lift alone loses the ceiling at a
  distance: on a building with a 20 m diagonal, one depth step at 30 m is about 0.27 mm. Rejected.
- **Count as shared only what lies on another room's outline.** An outline that steps past by half a
  wall, or a room inside a room, would keep faces inside the structure. Rejected.
- **Keep one slab mesh and list its overlay lines by hand, without the base cap.** That is a second
  edge finder, which would have to follow each change of the slab shape. Rejected.

## Consequences

- The slot closes under every upper room whose next lower floor lies under it, and no file is
  changed. A two-story project with the default sizes shows a band 562 mm deep, which is true to the
  sizes it stores but deeper than most real floors.
- Walls keep their flat top at the ceiling height, so roofs, porches, and bays derive as before. The
  structure follows the outline of the upper rooms, so an overhang and a story that covers only part
  of the one below need no special case.
- A floor over a basement follows the same rule. Adding a basement therefore changes the slab depth
  of the floor above it.
- An edit of a ceiling height or an elevation can now rebuild more rooms. A new ceiling height also
  reaches the rooms of the floor above, and a new elevation reaches the rooms of the floor that
  moves and of the floor above it, in each case where the depth changes. In the reference project of
  `tests/performance/`, raising the ceiling of the ground floor rebuilds 20 rooms where it rebuilt 10.
- An edit on the floor below also rebuilds an upper room when it changes the stretches of that
  room's outline that lie over a ceiling.
- A paint color or an image on an outer face of an upper wall now covers the band under it, in
  existing projects too.
- A floor slab was one mesh. It is now the floor mesh, the base mesh, and over a story below a band
  mesh for each wall or bay, with one more for the parts under no face. The renderer draws one item
  for each section of a band mesh, so the draw count rises with the number of wall faces along an
  upper room. A plain room with four outer walls draws four items for its band where one mesh of
  neutral sides would draw one.
- The scene harness shows the joint on an invented house, in `story-joint` and
  `story-joint-interior`. `story-joint-painted` shows a corner of the same house, with an image on
  one upper wall face and a paint color on another. Without the depth rung of the slab base, the
  darwin picture of `story-joint-interior` differs by 22 pixels against a limit of 20, so it catches
  the loss only just. In a probe of such a view, a software renderer lost far more of the ceiling
  than the Mac GPU did. The Linux pictures come from a software renderer and should be the stronger
  guard, although they have not been tried without the rung.

## Known limits

- A room can have a ceiling of its own, higher than the walls of its floor. Under an upper room, the
  slab base then lies below that ceiling, hides it, and takes the click. Such a ceiling used to
  show when it ended below the 250 mm slab. A side of the upper room that stands over such a room
  hangs inside it in plain sight, and the edge overlay draws no line along its foot. See #1775.
- The depth is one number for each floor, taken from the next lower floor even when that floor lies
  under another part of the house. There the slot can stay open. Split levels (#89) need more.
- A gap of less than 50 mm still draws a 250 mm slab that overlaps the lower walls, as before. A
  side of the upper room that stands over a lower room then hangs below the lower ceiling, and the
  edge overlay draws no line along its foot there either.
- Slabs come from rooms. Upper walls that close no room, and a stub that runs on past the upper
  rooms, keep the open air under them.
- An upper room with a custom outline inside its walls takes that outline for its slab, which leaves
  an open recess under the walls, as before.
- A chimney stack that starts on an upper floor leaves a recess in the underside as deep as the
  structure. The sides of the recess belong to the floor mesh and keep all their lines, so with the
  edge overlay on the stack still draws a rectangle on the ceiling below.
- If such a stack stands flush to the line between two rooms, the recess has no wall on the side of
  the other room, whose stretch there still counts as shared.
- A room inside a room can have a custom outline smaller than its walls. A gap then opens between the
  two slabs, and the outer slab shows no side in it.
- The parts of the band under no face stay neutral even below a wall that has a finish: all of a
  custom outline, the step between two thicknesses of one side, and the piece of a partition's center
  line that runs past the thinner of two outer walls.
- At a plain corner a stretch of the band ends where the wall above ends. Where three or more walls
  meet, or at a sharp corner, it runs on below the end of another wall. If a second wall goes on in
  line past the last corner of a room, the last half thickness shows the finish of the room's own
  wall below the face of the second.
- More than about 20 m from the plan origin, two stretches that meet at an angle of only a degree or
  two can round to the same corner, and the upright line there is lost.

## References

- `docs/specs/2026-12-18-command-layer.md`, section 11.
- `docs/specs/2026-12-04-roofs-and-porches.md`, for the flat wall tops.
- [[ADR-0062-three-dimensional-floor-slabs-and-ceilings]]
- [[ADR-0076-three-dimensional-floor-slab-under-walls]]
- [[ADR-0129-floor-slab-shared-interior-edges-stop-at-centerline]]
- [[ADR-0132-surface-edge-overlay-opt-in-view-toggle]]
- [[ADR-0133-ordered-depth-bias-ladder-for-stacked-coincident-surfaces]]
- [[ADR-0150-slab-side-face-inset-off-shared-centerline]]
- [[ADR-0250-tiled-image-finishes-and-world-anchored-texture-coordinates]]
- [[ADR-0282-undo-steps-record-replaced-slices-and-transactions-replace-coalescing]]
- [[ADR-0285-a-chimney-stack-cuts-its-footprint-out-of-the-rooms-on-each-floor-it-crosses]]
- Issues #1754, #89, and #1278.
