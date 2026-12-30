---
slug: decisions/ADR-0331-a-thinner-wall-leaves-the-corner-of-thicker-walls-whole
title: 'ADR-0331: A thinner wall leaves the corner of thicker walls whole, and rooms and exports follow the drawn walls'
type: decision
tags: [walls, junctions, miters, rooms, openings, export, core, engine, editor]
related:
  [
    decisions/ADR-0080-generalized-wall-junction-geometry,
    decisions/ADR-0082-three-dimensional-wall-junction-fill,
    decisions/ADR-0129-floor-slab-shared-interior-edges-stop-at-centerline,
    decisions/ADR-0160-plan-wall-poche-and-face-lines,
    decisions/ADR-0320-an-opening-keeps-its-place-and-a-wall-is-solid-where-it-is-drawn,
    decisions/ADR-0324-a-plan-drawing-keeps-each-mark-at-its-true-place-and-size,
  ]
sourceFiles:
  - core/topology/wall-footprint.ts
  - core/topology/junction-fill.ts
  - core/topology/wall-cut.ts
  - core/topology/room-walk.ts
  - core/topology/room-holes.ts
  - core/export/svg/svg-plan-exporter.ts
  - engine/scene/wall-builder.ts
status: current
updated: 2026-12-28
---

# ADR-0331: A thinner wall leaves the corner of thicker walls whole, and rooms and exports follow the drawn walls

## Context

ADR-0320 gave rules for two walls of different thickness that meet at a corner. It left open what
happens when a third wall ends there, and it kept the room outline on a diagonal at a slight bend.
Both showed up in plans of old houses, where a 450 mm outside wall, a 300 mm wall, and a 114 mm
partition often end at one point:

- A partition that runs into a sharp corner brings back the point that ADR-0320 removed. For walls of
  450 and 114 mm at 45 degrees it is 306 mm long.
- A partition that goes on in line with one of two thick walls cuts a notch out of the outside of
  their corner. For two walls of 300 mm it is 17 square centimeters.
- In 400 random junctions of three walls of mixed thickness, 166 lost more than 12 square centimeters
  of some wall's body.

Other readers of the same corners had their own errors. The area of a room around another room
stopped at the centerline of the inner walls, so a room of 44.88 square meters read 47.7. A door near
a sharp junction was painted over by the junction core. The export drew walls as strokes with round
ends, and a partition behind a thick wall showed as a bump on the outside.

## Decision

1. **A thinner wall never changes the corner of thicker walls.** Where three or more walls meet and
   they are not all of one thickness, the thicker walls make the corner first. A thinner wall ends on
   the face of a thicker one when both of its faces, followed in from its far end, first reach the
   same long face of one thicker neighbor. It also does so where it stands across the outer corner
   point of two thicker neighbors: each of its faces ends on one of the two, and the tip of the
   corner lies inside its end. It then takes no part in the corner. Every other wall joins the
   corner by the rules of ADR-0320. A wall stays part of the corner in these cases:
   - one of its faces reaches an end or a corner point, or the two reach an inner corner;
   - a wall no thicker than itself goes on from it in a straight line;
   - its two neighbors in the corner are one straight run of equal thickness, which is a plain T;
   - it has a free end and is too short to reach the face.
2. **The number of walls that make the corner decides which rule of ADR-0320 applies.** If two are
   left after decision 1, or after a buried end is taken out, they meet as two walls do. This
   replaces the sentences of rule 8 that keep the shared corner whenever a third wall is there.
3. **Two thinner walls that end side by side on one face share the point where their near faces
   cross.** A small fill closes the triangle between that point and the face.
4. **At a slight bend, a thin wall ends on the end of the thick wall.** Its corners lie on the line of
   that end. Before, both ends were square and overlapped in a wedge on one side.
5. **No face of a wall piece runs backward.** A piece can be shorter than what the walls at its ends
   take from it, between two junctions or between a junction and a free end. If one face would run
   backward, both corners of that face move to the point where the two ends cross, and the piece is a
   triangle. If both would, the piece draws nothing, like a buried end.
6. **The outline of a room follows the drawn walls.** Where two walls of an outline share a corner
   point, the outline goes through it. Where they step, the outline steps too. A room with walls of
   one thickness keeps its outline.
7. **A room that goes around another room ends at the faces of the inner walls.** Its area, its floor
   slab, its ceiling, and the place of its label use the outer faces of the inner walls. The fill of
   the plan and the click test keep the centerline, so a doorway in an inner wall is filled from both
   sides. The two sets of rings are separate fields: `holes` goes with `polygon`, and `clearHoles`
   goes with `clearPolygon` and `outerPolygon`. Faces can overlap where centerlines do not, so the
   floor is what is left of the outline outside all inner rooms, and it can be more than one piece.
8. **An opening beside a junction is clear up to the body of another wall.** The junction core does
   not close a door or a window, whatever the angle. If the wall of the opening ends at that
   junction and the opening starts inside another wall, that other wall stays whole. An opening of a
   wall that runs on through the junction is clear over the full depth of that wall. The 3D fill
   leaves the same ground clear from the sill to the head. Where a roof cuts the walls, the fill over
   an opening ends below the roof as they do (ADR-0297).
9. **The export draws the same cut as the plan.** The walls of a floor are one filled path made of
   the rings of `cutWalls`. No stroke is involved, so no wall has a round end, and no seam can show
   between two walls. The path carries the id of the floor. A wall no longer has a shape of its own
   in the walls layer.
10. **A face line stops where the end of another wall stands on it.** The plan, the chimney snap, and
    any later reader get the line in pieces beside that end.

The rules store nothing new, so the file format and the schema revision do not change.

## Alternatives not taken

- Extend the two-wall rule to three walls case by case: a partition inside the corner, one outside
  it, a buried end, a wall that goes on in line. The one rule about thinner walls covers all four.
- Let the thinner wall take part in the corner and fill the loss with a larger core. The
  point past the corner is part of the walls and not of the core, so it would stay.
- Compute the union of all wall bodies at a junction. It gives the right ink, but the 3D view needs a
  piece per wall for finishes, picking, and fading.
- One set of rings for a room around another. With the faces only, half of each doorway in an inner
  wall has no fill on the plan. With the centerlines only, the area and the slab are wrong.
- Let a partition across an outer corner point join the corner, as it does at an inner one. A
  partition of 114 mm then takes up to 386 square centimeters off the corner of two 610 mm walls.
- Clear the whole opening of a wall that ends at a junction, also inside the body of the other wall.
  A door that is placed too near a corner would then cut a hole in the wall it runs into.
- One path per wall in the export. Neighboring paths leave a hairline between them in some viewers.

## Consequences

- A saved plan opens with the same stored values. Junctions of mixed thickness, areas of rooms
  around other rooms, and areas of rooms with a slight bend can read differently.
- Junctions of equal thickness, and all junctions of two walls except the slight bend, draw as before, unless one of the walls is a short wall piece (decision 5).
- In the same random junctions, 7 of 400 still lose more than 12 square centimeters. They are two
  thin walls that both leave the end of a thick one at about 135 degrees, three thick walls within 25
  degrees, and a partition on a thick run that bends by about 10 degrees.
- A script that read one `line` element per wall from an exported plan has to read the walls path of
  the floor. The openings, rooms, and dimensions keep their elements and ids.
- A partition that stands in the outer room and touches the inner walls is not taken out of the area,
  as in any other room.
- In 3D, the wall that holds an opening still has a slanted jamb where a miter cuts one of its faces
  back past the start of the opening. A wedge of that wall then stands in the opening. For a door
  240 mm from a corner of two 450 mm walls that are 30 degrees apart, the wedge covers 312 square
  centimeters of the doorway. The plan and the 3D fill are clear there, so decision 8 holds in 3D for
  the fill and not yet for the wall of the opening.
