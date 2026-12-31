---
slug: decisions/ADR-0320-an-opening-keeps-its-place-and-a-wall-is-solid-where-it-is-drawn
title: 'ADR-0320: An opening keeps its place when its wall changes, and a wall is solid where it is drawn'
type: decision
tags:
  [
    walls,
    openings,
    bays,
    junctions,
    miters,
    hit-testing,
    walk-mode,
    clipboard,
    project-check,
    core,
    engine,
    editor,
  ]
related:
  [
    decisions/ADR-0077-three-dimensional-mitered-wall-junctions,
    decisions/ADR-0080-generalized-wall-junction-geometry,
    decisions/ADR-0122-opening-edits-clamp-against-neighbors,
    decisions/ADR-0125-curved-opening-heads-from-shared-void-contour,
    decisions/ADR-0135-walk-collision-swept-movement-and-thickness-standoff,
    decisions/ADR-0199-derived-tolerances-exact-junctions-and-lengths-that-read-back,
    decisions/ADR-0280-a-bay-window-is-a-hosted-element-kind-whose-facets-are-derived-as-walls-and-openings,
    decisions/ADR-0324-a-plan-drawing-keeps-each-mark-at-its-true-place-and-size,
    decisions/ADR-0331-a-thinner-wall-leaves-the-corner-of-thicker-walls-whole,
  ]
sourceFiles:
  - core/commands/handlers/wall-commands.ts
  - core/commands/handlers/transform-commands.ts
  - core/topology/require-clear-wall.ts
  - core/topology/wall-footprint.ts
  - core/topology/junction-fill.ts
  - core/scene/opening-head.ts
  - core/scene/opening-fill.ts
  - core/scene/wall-hit.ts
  - core/scene/walk-collision.ts
  - engine/scene/wall-builder.ts
status: current
updated: 2026-12-31
---

# ADR-0320: An opening keeps its place when its wall changes, and a wall is solid where it is drawn

## Context

Ten defects in walls and openings came from two gaps in the rules.

The first gap is about place. An opening or a bay stores the distance from the start of its wall to
its own center. Derivation keeps an opening on a wall that has become too short by drawing it at the
nearest place that fits. Some code read the stored distance and some read the drawn place. So a door
moved when the start of its wall was dragged but not when the end was. A second opening could be
placed on top of one that was already drawn there. Two windows on a short wall were drawn at one
spot and the 3D wall face was not cut at all.

The second gap is about the body of a wall. Old houses have outside walls of 450 mm and more next to
partitions of 100 mm, and several parts of the code were written with walls of one modern thickness
in mind. A thick and a thin wall did not join at a corner. A click on the outer band of a thick wall
missed it. An open door in a thick wall stopped the walker. A partition that ended a little past the
centerline of an outside wall cut a hole in the outer face.

## Decision

### Place

1. **What a wall hosts keeps its distance from the end that stays.** When the start of a wall moves,
   the stored position of each opening and each bay on it changes by the change of the wall's length.
   When the end moves, no position changes. If the end moves along the line of the wall, each door,
   window, and bay stays at its plan point. If the wall also turns, each keeps its distance from the
   fixed end. The wall and the positions change in one command, so one undo step restores them.
2. **A stored position may lie outside the wall.** It can be negative after the start is dragged past
   an opening, as it can already be larger than the length after the end is dragged past one.
   Derivation draws the opening on the wall, and a wall that is made long enough again shows the
   opening where it was.
3. **The drawn place decides what is in the way.** An opening is refused where another opening is
   drawn. Placing, moving, dragging a jamb, and typing a width all measure from the drawn neighbors.
   The project check compares drawn places too, so it reports two openings that a short wall draws in
   one place. Making an opening narrower inside the stretch where it is already drawn is allowed
   even if another opening is drawn there, so two piled-up windows can still be made narrower.
4. **A wall too short for its openings still draws all of them.** Each opening goes to its own
   nearest place. No opening that still fits is pushed aside, and none is hidden. Where two of them
   overlap, the wall face is cut once around both.
5. **An opening whose head is above the wall is cut off at the top of the wall and noted.** The wall
   has a clean gap there, with no strip of wall top across it. The leaf, the frame, and the glass end
   at the same height. The Height field and the project check
   say that the head is above the wall. No command refuses it, because a lower ceiling would then be
   refused as well.
6. **A curved head never starts below the sill.** In an opening too low for its head shape, the head
   gets flatter and the size stays. A round and a segmental head become the segmental arc that fits
   the height. A lancet becomes a drop arch, which is a pointed arch with its centers inside the
   springing points, down to a rise of half the width. Below that it is a segmental arc. The plan
   symbol and the 3D view use the same arcs.
7. **A pasted wall brings what the source had.** Pasted openings are checked against the openings and
   the drawn bays that were on the floor before the paste, and against each other by their stored
   positions. A pasted bay does not block a pasted opening. If the two share a stretch, the opening
   wins and the bay is set aside, as on any drawn floor.

### The body of a wall

ADR-0331 changes rule 8 for a corner where a third wall ends and for a slight bend, and it changes
what the consequences below say about the room outline at a slight bend and about the export.

8. **The miter limit follows the thicker wall.** Two walls share a corner point when it lies within
   four times the larger half thickness of the two. The smaller half thickness still counts where
   the walls turn by less than 45 degrees and neither goes on in a straight line past the junction
   at its own thickness or more. A thick and a thin wall meet with a plain step at such a bend. For
   walls of 610 and 114 mm that bend by 15 degrees, a shared corner would make a diagonal 1.9 m long
   out of the step. Where a thinner wall goes on from the thick one, the thick wall ends square and
   the partition ends on the face of the thinner wall. Beside such a thinner wall, the thick wall
   also ends square where the partition leaves it at less than 90 degrees, and the partition then
   keeps its corner on the face of the thick wall if that corner is within the limit. From 90
   degrees up to the slight bend, the two walls share the corner. Where one wall does go on at its
   own thickness or more, as at a slanted T, the other wall needs its corners on the near face,
   whatever the angle. Where only two walls meet and one has a free end, that wall can be too short
   to reach the shared corner. If the corner also lies beyond four times the smaller half thickness,
   both walls keep square ends. A stub 114 mm thick and 100 mm long on the end of a 610 mm wall
   would otherwise cut that end on a slant.

   At a sharp corner of two walls, a shared corner can cut into the thicker wall. It does so where
   the square end of the thicker wall reaches past the far face of the thinner one: half the
   thickness of the thicker wall, times the cosine of the angle between the two, is more than half
   the thickness of the thinner wall. For walls of 450 and 114 mm that is every angle below 75
   degrees. At 20 degrees the shared corner would lie 814 mm out along the thin wall and take 376
   square centimeters off the thick one. At such a corner the thicker wall ends square and the
   thinner wall ends on its near face, as a partition does at a T. Both walls are whole and no part
   is drawn twice. Only the tip of the thinner wall that lies past the end of the thicker one is
   left out, 6 square centimeters at 20 degrees and 28 at 60. At the angle where this starts, the
   point around the end of the thick wall goes away in one step, which is about one thickness of the
   thin wall deep. Walls of one thickness never meet this way. The rule holds where exactly two
   walls meet. A third wall at the corner, also one that is buried in the other two, keeps the
   shared corner, so a partition that runs into such a corner from inside still draws a point past
   it: 306 mm for walls of 450 and 114 mm at 45 degrees. The rule does not apply beyond the miter
   limit, where both ends are square, or where a short wall with a free end cannot reach the shared
   corner. The room outline goes around the square end of the thicker wall as far as the outer face
   of the thinner one, also beyond the miter limit. A gable wall above such a corner ends where the
   wall below it ends when the two gable edges of the roof meet there. A roof made by "Cover this
   story" follows the room outline, so a short side lies between its two gable edges, and the gable
   walls overlap inside the thicker wall. For a chimney stack, the near face of the thicker wall
   stops at the thin wall and goes on past it, so the stack still stands in the inner corner of the
   two walls.

9. **A wall end that is buried in other walls leaves their faces whole.** The end piece past a
   junction is buried when its end cap lies inside or on the bodies of at least two other wall pieces
   at that junction. It then draws nothing and cuts nothing. If another wall goes on in the same line
   from that end, it takes the place of the buried piece and stops at the face. Two partitions drawn
   past each other inside an outside wall come out as a plain cross that way. A wall that passes the
   far face still cuts it.
10. **A click on the body of a wall hits the wall.** The distance is 0 between the two faces.
    Outside the body, a click within the catch distance of the centerline still hits the wall, so a
    thin partition stays easy to pick. ADR-0324, decision 8, sets that distance on the screen. The
    body reaches half a thickness past each end, which covers corners. A click there counts its
    distance past the end, so a wall whose own body holds the click wins over the added end of
    another wall. Where the bodies of two walls both hold the click, the wall whose nearer end is
    farther from it wins, and on a tie the later wall. A thick wall that ends on the centerline of a
    partition therefore leaves the clicks there to the partition. A shorter wall that lies wholly
    inside a longer one, clear of its ends, gives the clicks inside both bodies to the longer one; a
    selection rectangle drawn around the shorter wall still selects it. The Door and Window tools,
    the face picker of the plan, and the selection rectangle use the same body.
11. **A wall is square at a doorway for the walker.** The collision body ends flat at each jamb, and
    the walker keeps its own radius from it. The wall's own two ends keep the round cap of today, and
    the drawn corner where two walls meet counts as well. A doorway narrower than the walker, which is
    400 mm wide, stays shut to it in a wall of any thickness. A step that would end too near a jamb is
    not taken. The same width holds for every other gap between solids; see ADR-0135.

The rules store nothing new, so the file format and the schema revision do not change.

## Alternatives not taken

- Move openings by the plan point also when the wall turns. The point is then no longer on the wall,
  and a projection would shift the opening by an amount that no user can predict.
- Leave bays measured from the start, as section 5.3 of the bay specification said. A bay and a door
  on one wall would then move by different rules in one drag.
- Push neighbors along a short wall until all fit. That moves windows that still have room, and the
  next drag would have to move them back.
- Set aside openings that do not fit, as bays are. The plan would need a mark for a hidden opening,
  and a door that vanishes during a drag is worse than two that overlap.
- Refuse a wall drag that makes openings overlap. A wall is often dragged through a short length on
  its way to the right one.
- Refuse a height above the wall. Lowering the ceiling of a story would then be refused because of
  one window, and older files would open with a value that no command accepts.
- Make a low opening taller to fit its head, or turn the head into a rectangle. The first changes a
  measured size and the second loses the choice of the user.
- Bevel very acute corners instead of the square fallback. It is still possible later and none of the
  ten defects needs it.
- Use the thicker wall for the miter limit at every angle. That is one rule for all corners, and it is
  what the room outline does, but it draws the long diagonal at a slight bend.
- Share the corner at every sharp angle within the limit. Below 75 degrees a wall of 450 mm then
  loses a part of its body to one of 114 mm, and the corner is a spike up to 0.8 m long.
- Keep both ends square at every sharp corner of a thick and a thin wall. The thin wall is then drawn
  inside the thick one, about 750 square centimeters at 20 degrees, and the outer corner has a
  notch.
- Fill the point around the end of the thick wall with a piece of its own, so that nothing changes
  in one step at the angle where the thin wall starts to end on the thick one. A junction of two
  walls has no fill, a gable wall above would need one too, and at 20 degrees the piece is a spike
  again.
- Shrink the walker inside doors. The walker would then pass gaps that are too narrow.

## Consequences

- A saved plan opens with the same stored values. What it draws changes only where one of the defects
  was visible.
- The project check may list more items in an older plan: openings drawn in one place, and heads above
  the wall top.
- A free end of a thick wall catches a click up to half its thickness past the end.
- A rounded cap on the end of a thick wall that stands beside a doorway of another wall can still
  narrow that doorway for the walker.
- A gap between the free ends of two walls in one line needs 400 mm plus the wall thickness.
- At a slight bend between a thick and a thin wall the room outline still runs diagonally from one face
  to the other, as before, while the walls show a step.
- Where a thin wall ends on the near face of a thick one at a sharp corner, the room outline stays
  convex: it runs from the far corner of the thick wall's end along that end to the outer face of
  the thin wall. The corner of the thick wall beyond that face has no floor slab under it. For walls
  of 450 and 114 mm at 20 degrees that corner is 154 mm deep.
- The SVG export strokes wall centerlines, so it never showed the gap of rule 9. Its corners at walls
  of different thickness are a separate matter.
