---
slug: decisions/ADR-0329-where-doors-open-stacks-end-and-names-follow-their-walls
title: 'ADR-0329: Where doors open, where stacks end, and how a room name follows its walls'
type: decision
tags:
  [
    three-dimensional,
    openings,
    chimneys,
    roofs,
    porches,
    bays,
    rooms,
    room-identity,
    export,
    labels,
    units,
  ]
related:
  [
    decisions/ADR-0128-opening-animation-motion-model,
    decisions/ADR-0199-derived-tolerances-exact-junctions-and-lengths-that-read-back,
    decisions/ADR-0203-room-records-bind-to-rooms-by-wall-faces-and-an-anchor,
    decisions/ADR-0250-tiled-image-finishes-and-world-anchored-texture-coordinates,
    decisions/ADR-0254-a-chimney-stack-is-derived-as-one-segment-for-each-floor-it-crosses,
    decisions/ADR-0259-the-porch-core-lands-as-pure-functions-and-its-roof-is-a-roof-body,
    decisions/ADR-0280-a-bay-window-is-a-hosted-element-kind-whose-facets-are-derived-as-walls-and-openings,
    decisions/ADR-0322-how-the-3d-view-draws-gable-walls-upper-porches-rigged-models-and-its-camera,
    decisions/ADR-0324-a-plan-drawing-keeps-each-mark-at-its-true-place-and-size,
  ]
sourceFiles:
  [
    docs/plans/2026-12-24-correct-doors-chimneys-and-gables.md,
    core/scene/opening-motion.ts,
    core/geometry/polygon.ts,
    core/chimney/chimney-extent.ts,
    core/scene/chimney-node-cache.ts,
    core/commands/room-record-binding.ts,
    core/topology/room-records-rebind.ts,
    core/scene/roof-gable-walls.ts,
    core/porch/porch-beam-ceiling.ts,
    core/porch/porch-deck.ts,
    engine/scene/wall-head-band.ts,
    core/export/svg/svg-plan-labels.ts,
    editor/plan/room-label.ts,
  ]
status: current
updated: 2026-12-27
---

# ADR-0329: Where doors open, where stacks end, and how a room name follows its walls

## Status

Accepted on 26 December 2026. The project owner has not ruled on these decisions. Each one is a
default and can change. The code lands with the branch that carries this record.

It amends ADR-0254 (the bottom of a stack) and ADR-0203 (the anchor of a room record), and it adds to
ADR-0128, ADR-0259, ADR-0322, and ADR-0324.

## Context

Nine defects were confirmed on 24 December 2026. Most of them break a
rule that is already written down. A door hinged at the start of its opening swings to the other side
in 3D than the plan shows. A brick image shifts its courses above a bay window. Those need a
correction and no new decision.

For the others the written rule was missing or wrong:

- ADR-0254 ends a stack at grade only when its base floor is the lowest floor. "Add basement" makes a
  new lowest floor, so the chimney on the outside of the house lost its foot and hung at the level of
  the first floor.
- ADR-0203 leaves the anchor of a room record where it is until the room is rewritten. A room that was
  copied, pasted 300 mm aside, and then moved away from the copy left its anchor behind and lost its
  name.
- The specification gives a porch ceiling and a porch deck the whole outline of the porch. A bay
  window that stands under the porch roof got two ceilings at one height.
- ADR-0324 looks for a place on the floor for each line of a room label in the plan. The exports did
  not look, so a label in a narrow room ran over the walls.

No correction changes the plan file.

## Decision

### Doors and windows

1. **A leaf opens to the side that its facing names, at either hinge.** The plan already draws it that
   way, and the 3D view and the walk mode follow the plan. This covers swing doors, casements, and the
   folding and pivot doors that still move as one swinging leaf.

### Points on an edge

2. **A point on an edge of a polygon is inside it, also when its coordinates are rounded.** That was
   the rule, but the test was exact: a house drawn square to the axes passes it, and a turned house
   fails it on rounding. The test now allows two steps of the grid that derived coordinates round to
   (0.000002 mm, ADR-0199). That is more than the rounding of a point and of an edge together. A
   chimney that touches the gable end of a house now finds the same roof at every angle.

### Chimneys

3. **A stack outside the house goes to the ground, also over a basement.** The bottom of a
   stack is the lower of its base floor and grade in two cases. One is the case of ADR-0254: the base
   floor is the lowest floor. The other is new: only basements lie under the base floor, and some part
   of the stack is outside the house. A floor counts as a basement here when it starts below grade. A
   floor less than three quarters of its ceiling height lower, such as the lower half of a split
   level, does not lie under the base floor (ADR-0322 uses the same fraction). In every other case the
   stack starts at its base floor.
4. **"Outside the house" is measured at the four corners and the center of the stack.** A point is
   outside when no room of the base floor or of a floor below it holds the point within the outer
   faces of its walls. A courtyard is outside, also when one room runs all the way around it. A
   stack built half into an exterior wall is outside in part and goes to the ground. A stack inside
   the house starts at its base floor once the house has a basement, because it would otherwise hang
   into the basement room. To carry it down, the user sets its base floor to the basement.
5. **A stack that starts on an upper story stays there.** A stack drawn on the second floor and not on
   the first is what the user asked for, also outside the walls.

### Room names

6. **The anchor of a room record moves with the walls of the room.** When a command moves or turns
   at least two of the wall faces of a record, and more than half of them, by one and the same
   motion, the anchor makes that motion too. One wall is not a room, so a record that names a single
   face keeps its anchor in place. The anchor also has to lie inside the bounding box that the moved
   walls had before the motion. The faces of a room include those of walls that stand free inside
   it, such as the walls of a closet, and these can be more than half of its faces. Moving the
   closet does not move the room around it. The box of an L-shaped closet also covers ground outside
   the closet, where the anchor of the room can lie. So the anchor also stays when the bounding box
   of the record's other walls contains the box of the moved walls and the two boxes differ. Equal
   boxes still carry, because a room can pass exactly over its own copy. The step runs inside the
   command, before the faces are matched again, so one undo takes everything back. The binding
   itself stays a function of the document alone, as ADR-0203 requires. Moving one wall of a room
   leaves the anchor where it is. A record whose anchor moved is not matched again in that command.
   It keeps its stored faces, unless the second try below is what moved the anchor.
   An arrow key moves a room in many small steps, and each step is a command of its own. If
   each one matched the faces again while the room still lies across its copy, the record would take
   over the faces of the copy and lose the name. A command that moves a room, and adds and removes
   no wall on the floor, also keeps the stored faces of every record there none of whose walls it
   changed. A command moves a room when it moves the anchor of a record on that floor, or when the
   walls it changed enclose a room by themselves. A room that passes across a named room then does not take
   the name off it, also when the moving room has no name. A partition is not a room. When one that
   is already drawn moves alone into a named room, the record takes the faces of the half that holds
   its anchor, and the name goes with that half when it moves later. All records left as stored
   still take part in the matching, so no other record gets their rooms. The next command on the
   floor that adds or removes a wall, or that moves walls but no room, matches the faces of every
   record there again, except those of a record whose anchor it moves.

   The moving room can also stop on the anchor of a room that stood still. A closet moved into the
   middle of a parlor does that. The parlor keeps its stored faces, and its anchor goes to a point of
   the parlor outside the closet. Left inside the closet, the anchor would take the name off the
   parlor as soon as a partition divided it, or one of its walls was deleted and drawn again. The rule
   also holds for the room that moved. A parlor moved so that it stops around a closet, or across a
   part of a neighboring room, can carry its anchor into that other room, and the anchor then goes to
   a point of the parlor outside it. Nothing changes when the closet has a name of its own, when
   it stands across a wall of the parlor, and when only a wall of it covers the anchor. The anchor
   does not go back when the closet moves on.

   The anchor stays where it is while the other room cuts the named room in parts. The room is in
   parts when the room that the record binds lacks a stored face, or when another room with at least
   half of the stored faces has the anchor inside the outer faces of its walls. A room of about the
   same size that passes across does this for a few steps, and the anchor is right again once it has
   passed.

   A partition can also arrive with walls that enclose something, such as a closet. That command
   moves a room by the test above, so the record keeps the faces of the whole room, and they no
   longer describe the half. The anchor therefore gets a second try. When the stored faces give no
   motion, and the command changed at least two of the walls that they name, the anchor tries the
   faces of the room that the record was bound to on the floor from before the command. After such a
   move, those are the faces of the half. When this second try moves the anchor, the record takes
   those faces in place of the stored ones. The stored faces still name the rest of the old room. A
   half that then crossed that rest in several commands would be matched with it, and the next second
   try would follow the wrong walls and lose the name. A room that only passes by changes none of the
   named walls, so it cannot take the name this way.

   Three cases are still open. In the first, a partition and a closet came into the named room
   together, so its record still has the faces of the whole room. When another closet stops on the
   anchor before a wall is added or removed on the floor, that closet takes the name at once. In the
   second, a room of about the same size stops across a part of the named room and covers the anchor.
   If a wall of the named room is then deleted or moved, the other room takes the name. In the third,
   a strip that reaches from wall to wall stands in the named room beside the anchor and is then moved
   onto it. The strip shows the name at once, and it keeps the name when a partition is then drawn.
   The name goes back when the strip moves on first. The record is not lost in any of these cases, and
   an undo of the last step brings the name back. No single rule was found that corrects them without
   a wrong name in another case.

7. **The name stays with the original and not with the copy, when only one of the two is moved.** After
   a paste, the original is the room whose walls the record named before the paste. It keeps the name
   when the original or the copy is moved until the two are apart, in one move or in many steps.

   One case is still open. The copy is moved first but still lies across the original, and then the
   original is moved away. The first move can leave the record with the strip where the two rooms
   overlap, and half of the faces of that strip belong to the copy. The anchor then does not follow
   the original, and the name ends on the copy. For example, a room of 4000 by 3000 mm is pasted
   (300, 300) aside, the copy is moved by (-1000, 300), and then the original is moved away. A
   correction has to keep the record on the walls that it named before the paste. That is a larger
   change and needs an issue of its own.

### Gables, porches, and bays

8. **A gable over a box bay stands on the front of the bay.** The gable-end wall takes its thickness,
   its place, and its outside finish from the wall below it, and a facet of a bay is such a wall. The
   roof over a box bay now looks like the wall under it.
9. **A porch ceiling and a porch deck stop at the outside of a bay.** The ceiling leaves out the ground
   of each bay on its floor when the porch plate is no higher than the tops of the walls. The deck does
   so when its top is level with the finished floor. A deck that lies lower passes under the bay, as
   today, because the bay may hang over it. The outline of the porch, its area, and the place where a
   click selects it do not change.

### Exports

10. **An export writes a dimension as the plan writes it.** 114 mm reads "11.4 cm" in both. The export
    used to write "0.11 m", which hides the difference between a 110 mm and a 114 mm partition.
11. **An export looks for the place of a room label as the plan does, and always writes both lines.**
    The label stands at its anchor when it fits there, and otherwise at the place on the floor that
    holds the most lines. The plan drops the area in a tight room because the user can zoom in. A
    printed drawing cannot be zoomed, so the export writes both lines also where they do not fit, and
    at the anchor when no place holds even one.

## Consequences

- One search for the place of a room label serves the plan and the exports. The drawing gives it the
  size of the text and gets a point back.
- Decision 2 holds for every caller of the point test: roofs, rooms, daylight, and the walk mode. A
  point on the wall line between two turned rooms is now in both, as it always was in a house drawn
  square to the axes.
- A stack reads the outlines of the rooms now. A wall edit that puts the stack outside the house, or
  inside it, changes the stack. Every other wall edit leaves the derived stacks as they are.
- A site has one grade height. A walkout basement whose floor lies exactly at grade cannot be told from
  a first floor, so a stack that starts on the floor above it stays there. The user can set its base
  floor to the basement.
- A porch ceiling beside a bay has more pieces than before. The pieces lie in one plane and take one
  finish.

## Alternatives not taken

- **The length tolerance of 0.001 mm for the point test.** It was tried. The step that cuts a chimney
  breast out of a room asks whether the middle of a short edge is in the room. With the wide
  tolerance a stack 0.0011 to 0.0015 mm off a wall loses its cut, and existing tests refuse that.
- **Setting the base floor of outside stacks to the new basement when it is added.** It repairs the
  common order of steps only. A stack drawn after the basement would still hang, and an undo of the
  basement would have to know which stacks it had moved.
- **Taking every stack down to the lowest floor.** A stack in the middle of the house would appear in
  the basement plan of every house, also where the real stack stops on a beam or a lintel above it.
- **Binding a pasted room before the walls are moved.** The pasted walls cut the first room while they
  lie across it, so any binding made at that moment is made to a strip of the room.
- **Lowering or raising the porch ceiling by a millimeter beside a bay.** Both ceilings would still be
  inside the bay, and the lower one would hide the finish of the room.
