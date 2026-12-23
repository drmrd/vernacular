# Edge courtyards and canted bay hips

Date: 2026-12-18
Status: accepted on 2026-12-18; the owner's rulings are in section 5
Issues: #1658 (an edge courtyard), #1659 (a hip roof over a canted bay), both part of #1034
Decision record: ADR-0286
Changes: `docs/specs/2026-12-04-roofs-and-porches.md`, section 7.1 (the "Cover this story"
paragraph on open rooms) and section 12.1 (the Roof bullet)

## 1. Purpose

Two gaps are left after the roof tool (#1551), open courtyards (#1602), and the canted bay roof
(#1556) landed.

- A walled yard on the edge of a story, tagged Courtyard, makes "Cover this story" refuse the whole
  story with "A side of this story is too short to roof". The far wall of the yard is a garden
  wall, and a roof one wall thick would have to run along it. When the garden walls are 300 mm
  thick or more, the cover gives those thin bodies instead of refusing.
- The model can hold the three-facet hip roof of a canted bay (three eaves and one abutting edge),
  but the tools cannot make it. The Roof tool draws rectangles only, and nothing sets an edge
  against a wall.

This spec covers both. It adds no schema change and no new command.

## 2. An edge courtyard leaves its garden walls bare

### 2.1 What the user sees

A story whose rooms include a Courtyard or Light Well on its edge gets hip bodies over the other
rooms only. The yard and its garden walls stay open to the sky. The eave on the yard side of the
house runs along the yard face of the wall the house shares with the yard, with the period's
overhang past it. The thickness of the garden walls makes no difference.

A court inside the story, with covered rooms on every side, is roofed as ADR-0277 describes. Its
walls are still covered all the way to the court face.

### 2.2 The rule

`storyCover` learns which outer polygons belong to open rooms. It still finds the maximal
rectangles over every room's outer polygon, open rooms included, with each open room's clear
polygon as a hole, so the band of a shared wall between its center line and the court face is
still roofed. Then, before the group, short-side, and sliver checks, it drops each rectangle that
covers no part of a covered room by itself. In detail:

1. The covered region is the union of the outer polygons of the rooms that are not open.
2. A rectangle's own part is what is left of it after the other rectangles that are still kept are
   taken out.
3. A rectangle whose own part has no area inside the covered region, within
   `OUTLINE_TOLERANCE_MM`, is dropped. Dropping goes one rectangle at a time, the narrowest first,
   and the own parts are worked out again after each drop. Every point of the covered region that
   a rectangle covered before the drops is still covered after them.
4. The rest of the cover runs as before on the rectangles that are left: one overlapping group,
   sides of at least `MINIMUM_COVER_STORY_SIDE_MM`, no sliver body, and the roof rules.

Over an edge yard, the rectangles along the garden walls cover only the yard's own outer polygon,
so they are dropped. Around an inner court every rectangle reaches into a covered room, so nothing
changes there.

A story whose rooms are all open has nothing to cover and is refused with "This story has no rooms
to cover". An open room whose clear polygon is degenerate is treated as covered, as today.

### 2.3 The known limit

Walls keep a flat top at the floor's wall height (roofs and porches spec, section 7.2). A garden
wall that meets the house runs up to the plate line, so near the house it stands inside the eave
overhang. A lower garden wall needs a height for each wall, which is the wall height profile of
section 16 of that spec.

## 3. Drawing a roof by its corners

### 3.1 The shape choice

The Roof tool's options gain a choice named "Shape" with two values, "Rectangle" and "Corners".
"Rectangle" is the default and works as ADR-0274 describes. The choice stays while the session
lasts, including when the user switches to another tool and back. Changing it clears any corners
in progress.

### 3.2 Corners

In Corners, every press sets one corner, and the corners snap as the rectangle's corners do: to
the corners and sides of the outer polygons of the active floor's rooms while snapping is on. The
plan shows the outline from the first corner through each corner to the candidate and back to the
first corner. The candidate is the point where Enter sets the next corner. ADR-0274 says what moves it
and when it snaps, under "How a tool that draws by corners takes a corner".

The user closes the outline in one of two ways: by setting a corner on the first corner, or by
setting one on the last corner again. A press within the snap radius of the first corner counts as
that corner whether snapping is on or off. A press within the radius of both the first and the last
corner closes on the nearer one. When the outline closes, the tool places a hip roof with
the period's pitch and overhang and every edge an eave. Corners that repeat a corner, or that lie
on the line between their neighbors, are dropped first. The new roof is selected, the plan says
"Roof placed", and the tool stays armed with no corners.

A press and Enter both move the candidate to the corner they set and say so, such as "Roof corner set
on a wall face". When one of them closes the outline, the candidate moves to the first or last corner
it closed on, whether the tool places the roof or refuses the outline. A change of shape leaves the
candidate at its point.

From the keyboard, Enter sets a corner at the candidate, and Enter again without moving closes the
outline. After a pointer move Enter closes the outline where a press would, within the snap radius of
the first or last corner. Backspace removes the last corner and says "Roof corner removed". Escape
clears every corner and says "Roof corner cleared", as it does for the rectangle. The plan gives the
place of the candidate in whole millimeters, such as "Candidate at 3059, -100".

While a radio button of the "Shape" choice has the focus, Enter and Backspace still go to the tool.
They do not reach it from a radio button or checkbox anywhere else on the page. Escape reaches it
from all of them.

The plan refuses an outline in four cases. The corners stay, so the user can fix the outline.

| Case                                                                     | Notice                                |
| ------------------------------------------------------------------------ | ------------------------------------- |
| Fewer than three corners after the drops                                 | "A roof needs at least three corners" |
| The outline turns inward at any corner                                   | "A roof outline cannot turn inward"   |
| Another roof on the floor has the outline (ADR-0274, note of 2026-12-23) | "A roof already covers that outline"  |
| The roof rules refuse the roof                                           | "No roof fits that outline"           |

The refusal "This story has a slanted side. Draw its roof by corners" now names a way that exists.

### 3.3 Core

`outlineRoof(corners, values)` in `core/roof/outline-roof.ts` returns `{ roof }` or
`{ refusal }`, where the refusal is `'too-few-corners'`, `'turns-inward'`, or `'roof-rule'`. It
accepts either winding. The editor keeps the check for a roof that other roofs hide, as it does for
the rectangle, and runs it on the roof with its sides already set against the walls, since a side
that abuts a wall has no overhang there.

## 4. Sides against a wall

### 4.1 The automatic rule

A side of a new roof goes against a wall by itself when a wall rises above the roof along the
whole side. That is the case when all four of these hold:

- The wall stands on the roof's floor or on a floor above it, and its top is higher than the
  roof's plate line. The top of a wall is its floor's elevation plus the wall's height
  (`wallHeight`). The plate line is the host floor's elevation plus the roof's plate height. Of the
  floors above, only those at the lowest elevation that has a wall this high count, because a wall
  farther up does not reach down to the roof.
- One face of the wall is parallel to the side and lies within 1 mm of it (`OUTLINE_TOLERANCE_MM`).
- The wall stands outside the outline, beyond the side. A wall over the outline is under the roof,
  not beside it.
- The faces of such walls, end to end, run the side from one corner to the other, within the same
  1 mm.

The Roof tool applies the rule whenever it places a roof: by Rectangle, by Corners, and by "Cover
this story". The sides that pass become `abutting` before the roof is added, so a placement is
still one command and one undo step. If every side passes, none changes, because a roof needs at
least one eave. If the roof rules refuse the roof once those sides are set, the roof is placed with
every side an eave. After a Rectangle or Corners placement the plan says "Roof placed with 1 side
against a wall", or "with 2 sides", and so on. A roof with no such side still says "Roof placed".
"Cover this story" keeps its own sentence.

The rule runs at placement only. Drawing, moving, or deleting a wall later leaves the kinds of an
existing roof alone. The checkboxes in 4.2 change them.

In the house with every roof shape, the back side of the bay roof lies along the outer face of the
upper story's front wall, and the west side of the wing roof lies along the upper story's east
wall. Both go against the wall by themselves, with no checkbox.

### 4.2 The control

The inspector of a selected roof gains a group named "Against a wall" with one checkbox for each
side of the outline, in outline order. Each checkbox is named for the compass point the side faces
(`roofEdgeFacing`, with the site's north bearing), such as "North side". When two sides face the
same point, each name gets its place in the outline order: "North side 1" and "North side 2".

The checkboxes show what the rule set, and they override it. Checking a side sets it to
`abutting`. Unchecking it sets it to `eave`. Each change is one `floor/set-roof-edge-kind` command
and one undo step. The checkbox of the only eave left stays focusable but is unavailable, and it
gives the reason "A roof needs at least one eave" (ADR-0227).

The form buttons and "Turn ridge" already leave abutting edges as they are, and three eaves with
one abutting edge read as a hip. A canted bay roof is therefore four corners in Corners. Its back
side goes against the wall by the rule in 4.1, and its checkbox turns it back into an eave if the
user wants one there.

### 4.3 What it does not do

Setting a side as a gable stays with the form buttons. Showing the kind of an edge selected on the
plan is #1592, and corner and edge handles are #1552. A wall edited after a roof is placed does
not change the roof.

### 4.4 Core

`sidesAgainstWalls(project, floorId, roof)` in `core/roof/sides-against-walls.ts` returns the ids
of the edges that pass the rule in 4.1. `withSidesAgainstWalls(project, floorId, roof)` returns the
roof with those edges set to `abutting`. It returns the roof unchanged when every side passes or
when the roof rules refuse the result. The editor calls it before each `addRoofs`.

## 5. The owner's rulings

The owner answered the three questions of the first draft on 2026-12-18.

1. **A drawn side becomes abutting by itself.** The rule in 4.1 lands in this change, and the
   checkboxes in 4.2 are the manual override.
2. **Checkboxes, not a kind for each side.** Gables stay with the form buttons.
3. **The shape choice lives in a roof tool provider** in `editor/shell/shell-providers.tsx`, as
   the opening and furniture tools keep theirs. A generic store for tool settings is not part of
   this change.

## 6. Evidence

- Node tests in `core/roof/` for the edge yard (garden walls of 200, 300, and 600 mm, and a yard
  held on three sides by wings of the house), for a story of open rooms only, and for
  `outlineRoof`.
- Node tests for the rule in 4.1: a wall of the floor above along a side, a wall of the same floor
  that stands above a lowered plate, a wall over the outline, a wall along part of a side, two
  walls end to end along one side, a side 1 mm and 2 mm off a face, and a roof whose every side
  passes.
- Editor tests for the shape choice, the Corners pointer and keyboard flows, the four refusals, the
  rule on each way of placing a roof, and the "Against a wall" control. The test that builds the
  house with every roof shape draws its bay roof and its wing roof with the tools and sets no side
  by hand.
- A scene harness view `edge-courtyard-roof` of a small invented house with a walled yard, with
  baselines for darwin and Linux.
- An end-to-end journey that draws a canted bay roof by its corners, sees its back side go against
  the wall by itself, and turns it back into an eave with the checkbox.
