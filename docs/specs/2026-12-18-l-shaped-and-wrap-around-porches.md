# L-shaped and wrap-around porches

Date: 2026-12-18
Status: accepted. The owner ruled on every decision of section 13 on 18 December 2026, and no
decision is open.
Issues: #1564 (this design). It gates #1565 (store the outline), #1566 (derive one porch), #1567
(the hip at an outside corner), #1572 (valleys and arms that differ), #1569 (draw one with the
Porch tool), and #1571 (roof form and edge kinds in the inspector). The porch work as a whole is
#79. The straight Porch tool is #1515, and #1569 extends it.
Decision records: ADR-0281 (a porch outline may have inside corners), written with this
document. It amends ADR-0245 and ADR-0259 and settles the point ADR-0260 left open. It builds on
ADR-0267 (joined roof bodies), ADR-0276, and ADR-0279.

## 1. Purpose

A porch outline is one strictly convex loop today. The porch rules refuse an L, and the roofs and
porches spec tells the user to compose a wrap-around from two porches that touch. Two porches
that touch read as two porches: each puts columns, a beam, a railing, and an apron along the
shared edge, and each has its own fields.

The owner asked for more with the ruling on resizing: "Keep in mind for both the porch roof and
porch itself that L-shaped and all manner of other wrap-around porches are common and need to be
definable in the UI."

This document says how a wrap-around porch is stored, what core derives from it, how its roof
turns a corner, and how a user draws, resizes, and roofs one. It answers the six questions of
section 11.1 of the porch views spec (`docs/specs/2026-12-11-porch-views.md`), and it reports the
check that section asked for. The implementation plan is
`docs/plans/2026-12-18-l-shaped-and-wrap-around-porches.md`.

The examples use one invented building: a story 10000 by 6000 mm whose outer wall faces lie on
x = 0, y = 0, x = 10000, and y = 6000. South is toward negative y.

## 2. What exists and what this adds

| Piece                           | Today                                                   | With this design                                                           |
| ------------------------------- | ------------------------------------------------------- | -------------------------------------------------------------------------- |
| The stored porch                | One strictly convex outline                             | One outline that may have inside corners. No new field                     |
| Deck, ceiling, area             | Read the outline's corners, drawn as one fan            | Same outline, drawn from convex parts                                      |
| Columns, beams, railing, aprons | Along each open edge                                    | Unchanged. One column stands at an inside corner between two open edges    |
| The porch roof                  | One roof body on the outline                            | One body for a convex outline; else one body for each maximal rectangle    |
| Hips and valleys                | The joined roof pass (#1554) joins bodies of any source | The same pass joins the bodies of one porch. The pass does not change      |
| The Porch tool (#1515)          | One rectangle against the house                         | A rectangle across a corner of the house places the part outside the house |
| Adding to a porch               | Nothing                                                 | "Add arm" in the inspector joins one more rectangle                        |
| Handles (#1515)                 | Four corners and four edges of a rectangle              | One handle for each corner and each edge of a right-angle outline          |
| Roof controls in the inspector  | Pitch and overhang                                      | Form buttons, and the roof edge kind of each open edge                     |
| Commands                        | Eight porch commands                                    | The same eight. No new command                                             |
| Schema                          | Version 19, revision 1                                  | A new revision of version 19 that rewords one description. No migration    |

## 3. Words

- An **outside corner** of an outline is a corner where the outline, walked counterclockwise,
  turns left. Every corner of a rectangle is one.
- An **inside corner** is a corner where it turns right. An L has one, and a porch around three
  sides of a house has two.
- An **arm** is a stretch of porch along one wall, or a part that projects from the rest. The word
  is only for this text. The document stores no arm.
- A **seam** is a line inside the porch where one arm meets the next. No seam is stored or drawn.

An inside corner of the porch can sit at an outside corner of the house or away from the house,
and the two cases roof differently. Where a porch wraps an outside corner of the house, both
edges at the inside corner are attached, and the roof gets a hip. Where a porch follows two walls
that meet at an inside corner of the house, or has an entry bay that projects from its front,
both edges at the inside corner are open, and the roof gets a valley.

## 4. The model

### 4.1 One porch, one outline

A wrap-around porch is one `Porch` with one `outline`. The outline may have inside corners. The
porch keeps one id, one name, one deck drop, one plate height, one wall tie, one set of supports,
one railing, one list of steps, and one roof pitch and overhang. The user selects it with one
click and edits it in one inspector.

`PorchEdge` does not change. Each edge is `attached` or `open`, and only a wall face attaches an
edge, as `withAttachedEdges` decides today.

### 4.2 The outlines the rules accept

The porch rules accept an outline when it is a closed loop that goes around once, has at least
three edges, has no edge shorter than 1 mm, has no corner that lies on the line between its
neighbors, and is one of these:

1. **Strictly convex**, at any angles. This is today's rule, and every porch in an existing file
   passes it as before.
2. **Right-angled, with one or more inside corners.** Every corner is a quarter turn, left or
   right, and no two edges cross or touch except at a shared corner. The outline may be turned
   to any angle in the plan, so a porch can follow a house that is not square to the grid.

An outline with an inside corner and an oblique edge is refused with "A porch outline with an
inside corner must have square corners". A loop that crosses itself is refused with "A porch
outline must not cross itself".

Shape 2 covers an L, a porch around three sides (a U), a porch with a projecting entry bay (a T),
a stepped front, and a porch that follows a jog in the wall. It does not cover a canted or
rounded corner on a porch that also has an inside corner, or a porch that rings the whole house.
A ring is a loop with a hole, and one outline cannot store it. A porch around three sides and a
second porch along the fourth is the way to model a ring for now.

The restriction is on which outlines the rules accept. The stored shape is a list of corners
either way, so a later design can admit more outlines without a change to any file.

The other rules carry over. The loop is wound counterclockwise, a clockwise loop is read
as the same loop reversed, a porch needs at least one open edge, a flight stands on an open edge
and lies within it, and the outline stays inside the supported extent. The column line rule is
unchanged in its wording: the outline moved inward by half a pier width keeps every edge at
least one pier width long. On an L that rule also keeps an arm from being narrower than a pier.
The column line must also not cross or touch itself, so a neck between two parts of a porch with
supports must be wider than one pier width. Such a porch is refused with "The column line of a
porch must not cross or touch itself".

### 4.3 No stored seam

Nothing in the document marks a seam. Section 11.1 of the porch views spec asked how an edge
between two parts is marked and what a move, a resize, or a removal does to that mark. With one
outline there is no such edge. A move shifts every corner and marks the wall edges again, as it
does for a rectangle (ADR-0276). A removal removes one porch. With no mark in the document, none
can point at an edge that is gone.

### 4.4 Schema effect

No field is added, removed, or renamed, and no stored value changes its meaning. The one change
is the description of `Porch.outline`, which reads "Closed convex loop, counterclockwise" today
and becomes "Closed loop, counterclockwise: convex, or right-angled with inside corners". The
published schema repeats that description, so the change lands as a new revision of schema
version 19 with no migration. Revision 1 of version 19 set the precedent: it reworded one
description and added no field.

A file saved before this change opens as before. A file with an L-shaped porch opens in an older
build too. That build keeps the porch in the document and writes it back unchanged, but derives
no geometry from it, as it does for any porch that breaks a rule (ADR-0259). The porch entry of
the format specification gets the new outline rule.

### 4.5 Commands

No command is added. `floor/add-porch`, `floor/set-porch-outline` (with its optional steps),
`floor/set-porch-parameters`, `floor/set-porch-steps`, the two step commands of ADR-0276, the
shared move, and the shared remove all work on the outline as a list of edges. Each one checks
the porch with the porch rules, so each accepts the new outlines once the rules do. One undo
reverses each.

## 5. The derived parts

The porch stays one derivation: one set of levels, one node, one builder call.

- **Deck and ceiling.** Each keeps the outline as its edge, which is what the plan symbol fills
  and what the hit test reads. Each also carries the convex parts of the outline
  (`convexParts`, which returns the outline itself when it is convex). The 3D builder draws the
  top, the underside, and the ceiling from those parts as one mesh with one surface, so the deck
  has no line across it. For a convex outline the parts are the outline, so nothing drawn today
  changes.
- **Area.** `porchArea` is the area of the outline. It counts each square millimeter once
  because no part overlaps another.
- **Stations, columns, and piers.** The column line is still the outline moved inward by half a
  pier width, and stations still stand along each open edge. At an inside corner between two
  open edges the two column lines cross inside the porch, half a pier width in from each edge,
  and one column stands there, under the foot of the valley. At an inside corner between two
  attached edges nothing stands, because attached edges have no stations. That corner is the
  corner of the house.
- **Beams, railing, and aprons.** One run for each open edge, between its stations, as today. No
  beam, railing, or apron exists along a seam because a seam is not an edge.
- **Steps.** A flight stands on any open edge, and the railing stops at each flight. The rules
  do not check a flight against another arm. A flight placed close to an inside corner can run
  into the flight on the next edge or, across a narrow notch, into the opposite arm. The user
  then has to move it. A check needs the grade and the floor height, which the porch rules do not
  see, and it is a follow-up (#1678).
- **The plan symbol and the hit test.** The symbol fills and strokes the outline as one polygon.
  A press in the notch of an L, outside the outline, does not hit the porch.

## 6. The roof

### 6.1 One body for each maximal rectangle

The roof model stays as ADR-0245 made it: a roof body is a convex outline with one pitch. The
porch roof of a convex outline is one body, as today, and nothing about it changes.

The porch roof of an outline with inside corners is the union of several bodies: one for each
maximal rectangle of the outline. A maximal rectangle is a rectangle inside the outline that
cannot grow on any side. `maximalRectangles` already computes them for "Cover this story"
(ADR-0274), in the frame of the outline's longest side, so a turned outline works. A rectangle
with a side partly along the house and partly in the open gives more than one body (section 6.2).

For a porch 2000 mm deep around the south-west corner of the example building, with the outline
(-2000, -2000), (10000, -2000), (10000, 0), (0, 0), (0, 6000), (-2000, 6000), the bodies are:

- the south arm with the corner, from x = -2000 to 10000 and y = -2000 to 0;
- the west arm with the corner, from x = -2000 to 0 and y = -2000 to 6000.

The two bodies overlap in the corner square, so neither arm owns the corner. If the pieces only
touched, one arm would have to take it, and that goes wrong when the arms differ in depth
(section 7).

Every body has the porch's pitch, overhang, and plate height.

### 6.2 Edge kinds and ids

A side of a roof body takes its roof edge kind and its id from the porch outline. An outline
edge has the roof edge kind in its `roofEdge`, or `abutting` when it is attached and `eave` when
it is open.

Along a side of a maximal rectangle the outline edges follow each other, with the mouth of an
arm between any two of them. No side of a body may lie along an attached edge and an open edge,
because one kind cannot be right for both: an eave would shed water into the house wall and an
abutting side would leave a lean-to with no wall behind it. A rectangle with such a side is
divided into one piece for each run of edges of one kind. A piece keeps the depth of the
rectangle. Along the side it reaches from the end of the run before it to the start of the run
after it, or to the end of the rectangle, so neighboring pieces overlap across the mouth between
them. The end of a piece at such a cut takes the id and the roof edge kind of the arm edge that
leaves the side at that corner. A piece that still has such a side is divided again. A piece
with a side that lies along no outline edge, other than a cut end, is left out.

For example, take a wrap-around porch at a house corner whose front arm runs on past the side
arm. The front rectangle is divided at the house corner. The piece along the wall ends at the
far side of the side arm and takes that edge's eave, so it is the lean-to of the plain
wrap-around porch, hip included. The piece along the open back edge starts at the house corner
with a plain cut that the lean-to covers. It has an eave at its back and a ridge down its
middle. The two meet in a valley from the inside corner and a hip up to the house corner.

A side along attached edges takes the id and the kind of the first of them. The open edges that
body sides lie along form roof sides: two open edges belong to one roof side when one body side
lies along both. The edges of one roof side must have the same roof edge kind, and a porch that
breaks this is refused with "Porch edges under one roof slope must have the same roof edge
kind". Every body side on a roof side takes that kind and the id of the first edge of the roof
side, also a body side that lies along only a later edge. "First" is counted counterclockwise
along the side. It does not change when a length changes or when the outline is stored from
another corner. The planes of all bodies on one roof side therefore share one id and one
`porch-roof` surface reference.

Each body must meet the roof rules. With a roof, every outline edge must have a roof body along
its whole length, or the porch is refused with "Porch <id> has an edge with no roof body: the
outline is too thin there to give a roof".

### 6.3 The bodies go through the joined roof pass

`placedRoofBodies` lists the bodies of a project in pass order: for each floor, its roofs, then its
porches. A porch now contributes one placed body for each of its roof bodies, in the order
`maximalRectangles` returns the rectangles (largest first), with the pieces of a divided rectangle
in its place. The joined roof pass (ADR-0267, built under #1554) then treats them as it treats any
bodies. It keeps a shared surface once, hides what lies inside another body, and derives hips,
valleys, and the ends of eaves where bodies meet.

The pass changes for gable sides on one line that face one way. Past that line the rakes of two
bodies cover the same strip, and the higher roof draws it alone, so the side has one rake. This
holds for two house roofs too. One of the two bodies also draws the wall below that they share, and
the other draws only what rises above it. Where a slope of one body runs on in the same plane past a
gable side of another, the body whose slope runs on draws it past that side, and the rake begins
where the two surfaces part. One stored porch can place several bodies, so the code that looks up
"the body of this porch" gets a list.

Every body carries the porch id as its roof id, as the single body does today. The pass does not
key on roof ids, and no derived id is stored, used as a node id, or used in a paint key.

A porch roof that stands above the eave of a one-story roof runs on into that roof when it is
one body with one abutting edge (ADR-0279). The bodies of a porch with an inside corner are
placed as they are, and each body that lies along a wall is followed by a run-on body: its own
planes with no overhang, carried on over the house roof until they meet it. At a corner of the house
the two run-ons carry the same hip plane, so the hip continues from the corner of the house up to
the house roof. A run-on that would end in the air is left out. That happens where an arm has less
wall than its depth plus two reaches, or has a gable at a free end that is closer to a hip corner of
the house than the reach, and such a porch keeps the gap. A run-on that would cover a court with no
roof over it is left out as well. A straight porch that ADR-0279 refuses, such as one flush with the
corner of a hip house, takes a run-on body in the same way.

### 6.4 One roof node, and no seam lines

The porch node still carries one `RoofSceneNode`. It is the bodies' joined geometry put together:
planes merged by outline edge id, and the gable walls, soffits, fascias, eave ends, and roof lines
of every body in one list each. Fascias, soffits, and lines that run straight on from one body to
the next are joined, so a straight eave has one board and one line, whichever side of the house
the porch is on. "Show roof" hides the roof as a whole, with the ceiling, through the roof cover
tag of ADR-0260.

One kind of line is dropped when the node is put together. A body's abutting side can run past the
end of the attached edge it lies along and on across the porch. The south arm's north side, for
example, lies along the house from x = 0 to 10000 and along the seam from x = -2000 to 0. The pass
reports an abutment line along the whole side. The node drops the part on the seam, because there
another body of the porch carries the roof on from the other side of the line, at the same height.
It keeps every other part of an abutment line. The line along a wall stays, and so do the lines
where the porch roof ends against the house roof, for example under the overhang of a roof on the
floor above.

A run-on body adds planes, gable walls, hips, valleys, and ridges to the node, and nothing else. A
body that runs on has no abutment line.

### 6.5 A hip at an outside corner of the house

With arms of equal depth the two bodies give one surface. In the corner square both bodies
describe the same two planes, the south slope and the west slope, and the pass keeps them once.
The slopes meet in one hip that runs from the outer corner of the eaves to the corner of the
house. For the example porch at pitch 0.25, overhang 300, and plate height 2400, the hip runs
from (-2300, -2300) at height 2325 to (0, 0) at height 2900. The fascia runs around the outer
corner without a break, and nothing stands at the seam.

A porch around three sides has three bodies and two hips.

### 6.6 A valley at an inside corner of the house

Take an invented L-shaped house whose main block has a south face on y = 0 and whose wing has a
west face on x = 5000. A porch fills the angle and turns along the wing, with the outline
(0, -2000), (3000, -2000), (3000, -4000), (5000, -4000), (5000, 0), (0, 0). Its inside corner is
at (3000, -2000), between two open edges. The bodies are the strip along the main block and the
strip along the wing, and they overlap in the corner next to the house.

The pass gives a valley from the corner of the eaves at (2700, -2300), height 2325, up to the
corner of the house at (5000, 0), height 2900. Each eave stops at the valley. One column stands
at the inside corner of the column line, under the low end of the valley.

A projecting entry bay works the same way. The bay is a third rectangle that overlaps the main
strip, and its two sides meet the main slope in two valleys. With the bay's front edge set to
`gable` (section 10) the bay becomes a cross gable over the entry.

### 6.7 Arms of different depth

A porch has one pitch and one plate height. When one arm is deeper than the other, the deeper
arm's slope climbs for longer, so it meets its wall higher. For a west arm 3000 deep and a south
arm 2000 deep at pitch 0.25, the west slope meets the west wall at 3150 and the south slope
meets the south wall at 2900. The hip still starts at the outer corner of the eaves and still
runs at 45 degrees in plan, so it misses the corner of the house. It passes 1000 mm to the side
and ends on the west wall 1000 mm north of the corner. The roof is one closed surface with no
gap and no plane showing through another.

This is how such a roof is framed when both arms keep one pitch. The other way to build it gives
each arm its own pitch, so that both meet the wall at one height and the hip lands on the corner
of the house. That needs a pitch for each edge in the roof model. It is an optional field that
can be added later without changing any stored porch. The owner chose one pitch for now and a
pitch for each edge as a follow-up (section 13).

### 6.8 Arms that differ in pitch, plate height, or deck height

A porch has one pitch, one plate height, and one deck height, so in this design such arms are not
one porch. Two porches that touch remain the way to model them, and they still read as two
porches at the shared edge. Arms with their own plate or deck height are a follow-up (#1676), and
so is a pitch for each edge (section 15).

### 6.9 Which corners need the joined roof pass

Issue #1564 asked which roof corners need the pass that joins several roof bodies.

- A convex porch needs nothing new. Its roof is one body. The pass joins it to the house roof
  where ADR-0279 applies, as today.
- Every porch with an inside corner uses the pass: for the hip of equal arms, for the valley,
  and for arms of different depth. None of them needs new roof geometry.

So the hip of #1567 and the valley of #1572 come from the same mechanism, and #1572 no longer
waits for anything, because the pass is on `main`.

## 7. The check of section 11.1

Section 11.1 of the porch views spec made a claim and said no test had checked it: two convex
pieces with the same depth, pitch, overhang, and plate height, with the edge between them marked
attached, should give one deck surface and one roof surface.

The claim was checked with roof bodies on the example building, through `placedRoofBodies` and
`deriveJoinedRoofGeometry` at commit e98dea8ab. Each case below is one probe.

| Case                                                                    | Result                                                                                                                   |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Two touching pieces, equal depth, the seam abutting on both             | The surfaces are continuous across the seam and the hip is right. Both pieces list an abutment line along the seam       |
| Two touching pieces, unequal depth, the deeper piece owns the corner    | Continuous                                                                                                               |
| Two touching pieces, unequal depth, the shallower piece owns the corner | The heights differ at the seam, so the roof has a step                                                                   |
| Two overlapping maximal rectangles, equal depth                         | One surface, one hip from (-2300, -2300, 2325) to (0, 0, 2900), one unbroken fascia. One stray abutment line on the seam |
| Two overlapping maximal rectangles, west arm 3000 deep, south arm 2000  | One closed surface. The hip ends on the west wall at (0, 1000, 3150). Stray abutment lines on the seam                   |
| Two overlapping rectangles at an inside corner between open edges       | A valley from (2700, -2300, 2325) to (5000, 0, 2900). Each eave stops at the valley                                      |

The claim holds for the roof surface and fails for the roof lines: the plan would draw a line
along the seam. It also depends on which piece owns the corner once the depths differ. As two
porches, each piece would still draw its own deck edge at the seam and keep its own fields.

The check therefore supports the design of section 6: overlapping maximal rectangles instead of
touching pieces, and a rule that drops abutment lines on a seam. The plan turns the rows into
core tests. Its first cycle pins the first row, on two porches that touch. The cycle that builds
the roof node pins the fourth, fifth, and sixth rows on one porch.

## 8. Drawing a wrap-around porch

Two gestures make every outline of section 4.2. Both reuse the two-corner rectangle input of the
Porch tool (#1515), with its snap to wall faces and its keyboard path.

### 8.1 A rectangle across a corner of the house

With the Porch tool, the user presses two corners of a rectangle that reaches across a corner of
the house. The rectangle is cut at the walls, and the porch is the part of it outside the house.

The owner ruled on this on 18 December 2026: "Cut at the walls is good UX for construction, but
internally it shouldn't be stored as that rectangle. It should be converted to a wrap-around
porch." The rectangle is only the gesture. The document stores the porch outline with inside
corners, the L or the wrap-around shape, with its wall edges marked attached. The drawn rectangle
is never stored, in the porch or anywhere else, and nothing later reads it. A rectangle that lies
wholly inside the house is still refused.

On the example building, a rectangle from (10000, -2000) to (-2000, 4000) gives an L: a south
arm 2000 deep along the whole south wall and a west arm 2000 deep that runs 4000 up the west
wall. A rectangle from (12000, -2000) to (-3000, 4000) gives a porch around three sides whose
west arm is 3000 deep and whose other arms are 2000. How far the rectangle reaches past each
wall is the depth of that arm.

While the pointer moves, the tool's outline shows the porch that a press would place, not the
bare rectangle. The second press places it with one `floor/add-porch` command that carries the
cut outline, so one undo removes it. The new porch is selected and the tool stays armed, as
#1515 has it.

The straight tool of #1515 refuses a rectangle that overlaps a room with "A porch cannot stand
inside the house". This gesture replaces that refusal wherever the part outside the house is one
outline that the rules accept. The refusal stays for a rectangle that lies inside the house, one
that the house cuts into two pieces, one that surrounds the house, and one that meets a wall that
is not square to it. Only the walls inside the rectangle count, so a canted bay elsewhere on the
house does not get in the way. A slanted wall between two rooms does not count either, because it
does not show on the outline of the house.

The rooms of the floor are cut out together, at the outer faces of their walls. A cut moves no
corner for an overlap within the join distance of 1 mm, and it leaves no strip thinner than that.

Core owns the shape. `porchPlacement`, the one function of #1515 that turns corners into a porch
or a named refusal, takes the same two corners and returns a porch whose outline is the cut
outline. The tool passes corners in, draws what comes back, and sends that porch in the command.

### 8.2 "Add arm" for the rest

Some outlines are not a rectangle minus the house: the porch of section 6.6 that turns along a
wing, and any projecting entry bay. For these the porch inspector has an "Add arm" button next
to "Add steps". Pressing it arms one placement, as "Add steps" does in #1515. The user presses
two corners of a rectangle that overlaps the selected porch or shares a stretch of one of its
edges. The porch's outline becomes the union of the two, less any part inside the house. This is
one `floor/set-porch-outline` command with the fitted steps, so one undo removes the arm. Then
the tool returns to Select with the porch still selected. While the second corner moves, the plan
shows the porch with the arm, not the bare rectangle. Escape returns to Select, also after the
first corner, and so does a change of the selection. The placement needs the plan, so while only
the 3D view shows, the button is unavailable and says "Show the plan to add an arm".

The sides of the arm run in the direction of the longest side of the porch, because no other
direction gives a right-angled outline. The corners snap to the wall faces and to the outline of the
porch. A first corner on the outline says "Arm corner set on an edge of the porch" (ADR-0323).

An edge of the old outline that survives keeps its id, its roof edge kind, and its flights. When
the arm splits an edge in two, the part that comes first counterclockwise keeps the id, and the
other part gets a new id and a copy of both its kinds. The first edge of a slope gives the slope
its id (section 6.2), so the slope keeps its id and its paint. Every edge is then marked open or
attached from the walls. An edge that this changes from open to attached, or back, loses its stored
roof edge kind and takes the default of its new state, so no eave is left against a wall.

A shed porch is the exception to the kept roof edge kinds. When an open edge that meets the house has
a gable, the open edges take the kinds that section 8.4 gives a new shed porch with the joined
outline. An edge that stays on its line, or that the arm moves outward, keeps a kind that differs
from its starting one, because the user chose it (ADR-0323).

A flight keeps its place in plan, on the edge that is there after the arm joins. A flight whose
middle is under the new arm is dropped.

A rectangle that does not touch the selected porch adds nothing and shows "An arm must touch the
porch". A union that the rules refuse shows "No porch fits that rectangle", and so does a rectangle
that adds nothing to the porch because it lies inside the porch or the house.

A rectangle drawn with the Porch tool itself never joins an existing porch, even when it touches
one. Two porches that touch stay possible, which section 6.8 needs.

### 8.3 Keyboard and announcements

Both gestures use the keyboard path of the rectangle input: arrow keys move the candidate corner
and Enter sets it. Activating "Add arm" from the keyboard arms the placement and moves focus to
the proxy of the porch in the plan, where the candidate starts at the middle of the porch's longest
open edge. While the placement is armed, the arrow keys, Enter, and Space on a proxy go to the
placement and do not move between the proxies or select. Shift does not make the step larger.

The live region says "Porch placed" for the first gesture and "Arm added" for the second. The
porch keeps its one proxy in the accessible overlay.

### 8.4 Starting values

A wrap-around porch takes the same starting values as a rectangle: the porch preset of the
floor's period for supports, railing, deck drop, pitch, and overhang. It has no steps
until the user adds a flight.

Note, 2026-12-23: this section first gave a new porch one flight, on the longest open edge that
shares no corner with an attached edge. The owner ruled that a porch must not start with steps
(ADR-0293).

The preset's roof form sets the starting edge kinds. For `hip`, every open edge is an eave, so
the arm ends are hipped and the corner gets its hip. For `shed`, the open edges that touch an
attached edge (the arm ends) are gables and the others are eaves, so each arm is a shed against
its wall and the corner still gets its hip. Open edges under one roof slope get one kind, so when
one of them is an arm end, all of them are gables (ADR-0323). When every open edge touches an
attached edge, all of them are eaves, because a roof needs one.

## 9. Resizing and moving

A selected porch with a right-angle outline shows one handle at each corner and one at the
middle of each edge. A rectangle shows the eight handles of #1515. An L shows twelve.

- An **edge handle** moves its edge along its normal. The two neighboring edges get longer or
  shorter. Dragging the outer edge of an arm changes that arm's depth, and dragging the end of
  an arm changes its length.
- A **corner handle** moves the two edges that meet at the corner, each along its own normal.
  This holds at an inside corner too. At an inside corner between two open edges it changes the
  depth of both arms at once. At the inside corner on the house it would pull both attached
  edges off the wall, and the handle snaps back to the wall faces as any handle point does.

A drag keeps every corner square. A step that the rules refuse changes nothing: the porch stays at
the last outline that held, as a rectangle does, and it is not moved on to the limit of the rules.
An edge handle can still reach the line of a parallel side, which folds the arm away: a drag snaps
to that line within the snap radius, and an arrow key goes on to it from a refused step (ADR-0289).
So a drag cannot cross the outline over itself or squeeze an arm thinner than a pier. After each
move the wall edges are marked again and the flights are fitted, as for a rectangle. An edge that
the marks change from open to attached, or back, takes the default roof edge kind of its new state.
The drag is computed from the porch at the press, so a drag out and back gives the stored kinds
back.

One drag removes an arm. When the end edge of an arm is dragged back until it lies within 1 mm of
the line of the edges on either side of the arm, the arm is gone: its side edges vanish, and the
edges in line become one edge. That edge takes the id of the first of them, counterclockwise, and
the kinds of one that is against the house, if there is one. Between that line and the narrowest arm
that the rules accept, a step changes nothing. Because a handle drag is always computed from the
porch as it stood when the drag began, dragging back out restores the arm before release.

A drag never adds a corner. To add one, the user has "Add arm".

A convex outline that is not a rectangle has no handles, as in #1515.

Handle proxies are named by the compass side an edge faces, as flights are, and each name is used
once on a porch. An edge that starts a roof side has the name of its row in the roof group
(section 10), so the numbers agree: "South edge 1 of Porch 1" and "South edge 2 of Porch 1" where
two roof sides face south. The other edges, attached edges included, are named the same way and
numbered in outline order after those names where a name repeats. On the porch around the
southwest corner of section 6, the open end of the west arm is the "North edge" and the attached
edge along the south wall is the "North edge 2". A corner is named by the sides its two edges face,
numbered in the same way, and an inside corner is named as one: "Southwest inside corner of
Porch 1". An attached edge faces the house, so on that porch the corner at the house is the
"Northeast inside corner".

After a key moves a handle, the live region says the size of the porch: the box around it in the
directions of its first edge, the side that runs more across the plan first. A porch with an inside
corner adds its floor area, as in "Porch 12.00 m by 8.00 m, floor area 36 m²". A rectangle keeps
the sentence of #1515.

A move is unchanged. It shifts every corner, marks the wall edges again, keeps an edge with a
flight open, and never fails (ADR-0276). As after a drag, an edge that the marks change takes the
default roof edge kind of its new state.

## 10. The inspector

The roof group of the porch inspector gains two controls. Both serve a plain rectangle as well.

- **Form buttons.** "Hip", "Gable", and "Shed", as on the roof inspector. For a convex porch the
  buttons set the roof edge kinds through `edgeKindsForForm`, a form the outline cannot take is
  not offered, and the group shows the form it reads from the edges or "Mixed". A form button
  never changes an attached edge. For a porch with an inside corner the only named form is
  "Hip", which makes every open edge an eave. Any other arrangement reads "Mixed".
- **Edge kinds.** A list of the roof sides (section 6.2), named by compass side as the flights are
  ("South edge", or "South edge 1" and "South edge 2" where two sides face south), each with a
  choice of "Eave", "Gable", or "Against a wall" (stored as `abutting`). On a convex porch that is
  one row for each open edge. The choice is stored in `PorchEdge.roofEdge` on every edge of the
  roof side. A kind equal to the edge's default is stored as no `roofEdge`.

Both controls send `floor/set-porch-outline`. Each press sends it once, so one undo reverses one
press. A choice that the roof rules refuse leaves the porch as it was and shows the message of the
rule.

"Add arm" sits with "Add steps" (section 8.2). No other field is new. The deck drop, supports,
railing, pitch, and overhang fields edit the whole porch.

## 11. Period defaults

The porch presets of the porch views spec (decision 4) apply unchanged. No preset is specific to
a wrap-around, because the shape comes from what the user draws.

- **A Queen Anne wrap porch** is a Victorian porch: round columns 150 mm wide at most 2400 mm
  apart, on piers 750 high and 400 wide, a railing 750 high, and a hip roof at pitch 0.25 with
  a 300 mm overhang. Such porches typically wrap two or three sides at one depth of about
  2400 mm, with a low roof that hips at each corner. The design gives that with one rectangle
  across the corner.
- **A Craftsman L porch** is an Interwar porch: square columns 300 mm wide at most 3600 mm
  apart, on piers 900 high and 500 wide, no railing, and a hip roof at pitch 0.33 with a 500 mm
  overhang. Such porches typically cover the front and turn down one side, and many have a
  gable over the entry. The user draws the L, adds the entry bay with "Add arm", and sets the
  bay's front edge to "Gable".

The Antebellum, Contemporary, and Unknown rows apply the same way. A turret on a Queen Anne porch
is outside this design, and so is a canted corner (section 15, #1675).

## 12. The six questions

Each question of section 11.1 gets one answer here, with the options that were not taken.

1. **One porch or a group?** One porch whose outline has inside corners.
   Not taken: a group of convex porches that the editor joins. It needs a group entity or a
   mark on each shared edge, fields kept equal across the members, and a rule for every edit
   that could break the group. Also not taken: one porch that stores a list of convex pieces. It
   stores seams that the user never asked for and lets two files describe the same porch
   differently.
2. **How is an edge between two parts marked?** It is not marked. The document stores no seam, so
   a move, a resize, and a removal have nothing to maintain. Not taken: a third edge kind for a
   seam, or `attached` on an edge that lies on no wall.
3. **How does the user draw it?** Rectangle by rectangle. One rectangle across a corner of the
   house makes the usual wrap-around in two presses, and "Add arm" joins one more rectangle.
   Not taken: corner by corner. An L takes six presses and a U takes eight, each of which has to
   land square to the last, and it would be a second input beside the rectangle of #1515. Also
   not taken: joining any rectangle that touches a porch. That hides a rule in the tool and
   rules out two porches that touch.
4. **How does the user resize it?** A handle at every corner and every edge, inside corners
   included. A drag keeps the corners square, and folding an arm flat removes it.
   Not taken: handles on the outer edges only, which cannot change both arms at an inside
   corner. Also not taken: a depth field for each arm, since the document stores no arm.
5. **How do the roofs meet where depths or pitches differ, and does a column stand at a seam?**
   One pitch for the porch. Arms of different depth meet in a hip that leaves the corner of the
   house (section 6.7). Arms that differ in pitch or plate height are two porches for now. No
   column stands at a seam. One column stands at an inside corner between two open edges.
   Not taken for now: a pitch for each arm (section 13).
6. **Which roof controls does the inspector need?** Form buttons and a roof edge kind for each
   roof side (section 10).
   Not taken: new named forms for wrap-around roofs.

## 13. Owner decisions

The owner ruled on all six items on 18 December 2026. Each ruling took the first option, which
this design had assumed.

1. **The model.** One porch with one outline that may have inside corners.
2. **The first set of outlines.** Convex outlines, plus right-angled outlines with inside corners,
   turned to any angle. Any simple polygon is deferred (#1675).
3. **How the user draws.** A rectangle across a corner of the house is cut at the walls and
   stored as the outline, never as the rectangle (section 8.1). "Add arm" in the inspector is
   accepted with it.
4. **Arms of different depth.** One pitch for each porch. A pitch for each edge is a follow-up
   for a future milestone (#1685).
5. **Removing an arm.** The user drags the arm flat. One undo restores it.
6. **Scope of #1572.** The valley lands with the hip of #1567, from one mechanism. #1572 keeps
   only its test scene and baselines. Arms of different pitch leave #1572 and join the follow-up
   of item 4. #1572 no longer waits for #1034.

## 14. Effect on the sub-issues

- **#1565** stores no seam mark, so its lines about seams fall away. Its schema work is a
  revision that rewords one description. The function that lists a porch's roof bodies and the
  roof side rule of section 6.2 land here, because the porch rules check each body against the
  roof rules.
- **#1566** is as written. The deck and the ceiling gain their convex parts, and the engine
  draws from them.
- **#1567** gets its hip from the joined roof pass, not from a marked seam.
- **#1572** does not wait for #1034. The pass it needs came with #1554. Under this design it is
  small: pins, fixtures, baselines, and the valley line in the plan. "Arms of different pitch"
  leaves its scope (section 6.8). It could land with #1567.
- **#1569** draws rectangle by rectangle. The wrap-around from one rectangle is one undo step.
  Each arm added later is one more.
- **#1571** is as written, with the rule that a porch with an inside corner offers only "Hip" as
  a named form.

## 15. Out of scope, and what follows

Each follow-up has its own issue.

- A canted or rounded corner on a porch with inside corners, and a porch that rings the whole
  house (#1675). These need a roof over a general polygon, or a polygon with a hole.
- A pitch for each open edge, so that arms of different depth meet the wall at one height (#1685).
- Arms of one porch with different plate heights or deck heights (#1676).
- A wrap-around porch above a one-story eave whose arm has less wall than its depth plus two
  reaches. It needs one roof over the corner in place of two bodies (#1713).
- The same gap where an arm has a gable at a free end near a hip corner of the house, and the
  other small gaps and doubled strips where porch and house roofs meet that ADR-0281 lists
  (#1713).
- A check that a flight does not run into another arm or another flight at an inside corner
  (#1678).
- Placing each column by hand (#1331) and deck and step materials (#1334), which were already
  outside #1564.

## 16. Risks

- **Edge kinds the bodies cannot take.** The probes of section 7 ran with every open edge an eave.
  Tests now pin the shed arrangement of section 8.4, the entry gable of section 6.6, and two gable
  sides on one line. A gable side across a slope that runs on into another body draws that slope
  once. Where two edges that meet at an inside corner are both gables, the square where their rake
  overhangs cross is still drawn twice (#1713).
- **Baselines.** Every existing porch is convex and must draw exactly as before. The plan keeps
  the convex path through the same functions with one body and one deck part, and the existing
  scene baselines are the check.
- **The functions of the Porch tool.** Sections 8 and 9 extend functions that #1515 adds
  (`porchPlacement`, `startingPorch`, `porchHandles`, `porchResized`, the secondary tool of
  "Add steps"). They have those names in `core/porch/` and `editor/elements/porch/`, and the
  plan's later cycles extend them.
- **The end of a divided rectangle.** When the arm at a wall end is narrower than half the depth of
  the divided rectangle (section 6.2), the open piece stands above the lean-to piece at the cut, and
  nothing closes that end. For a front 2000 deep and an arm 500 wide at pitch 0.25, the step is 125
  mm high at the ridge (#1704).
- **Thin bodies.** A short jog in the outline gives maximal rectangles that overlap almost
  entirely. The pass handles overlap, but a stepped outline with many jogs places many bodies.
  One scene deriver places the bodies of a project once and shares them between the roof and
  porch kinds (ADR-0281). The search for the rectangles still grows fast with the number of
  corners, and a faster one is #1703.
