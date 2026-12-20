# Edge courtyards and canted bay hips

Date: 2026-12-18
Status: proposed on 2026-12-18; three questions for the owner are in section 5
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
  but the tools cannot make it. The Roof tool draws rectangles only, and no control sets an edge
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
plan shows the outline from the first corner through each corner to the pointer and back to the
first corner.

The user closes the outline in one of two ways: by setting a corner on the first corner, or by
setting one on the last corner again. A press within the snap radius of the first corner counts as
that corner whether snapping is on or off. When the outline closes, the tool places a hip roof with
the period's pitch and overhang and every edge an eave. Corners that repeat a corner, or that lie
on the line between their neighbors, are dropped first. The new roof is selected, the plan says
"Roof placed", and the tool stays armed with no corners.

From the keyboard, Enter sets a corner at the candidate, and Enter again without moving closes the
outline. Backspace removes the last corner and says "Roof corner removed". Escape clears every
corner and says "Roof corner cleared", as it does for the rectangle.

The plan refuses an outline in four cases. The corners stay, so the user can fix the outline.

| Case                                     | Notice                                |
| ---------------------------------------- | ------------------------------------- |
| Fewer than three corners after the drops | "A roof needs at least three corners" |
| The outline turns inward at any corner   | "A roof outline cannot turn inward"   |
| Existing roofs would hide the whole roof | "A roof already covers that outline"  |
| The roof rules refuse the roof           | "No roof fits that outline"           |

The refusal "This story has a slanted side. Draw its roof by corners" now names a way that exists.

### 3.3 Core

`outlineRoof(corners, values)` in `core/roof/outline-roof.ts` returns `{ roof }` or
`{ refusal }`, where the refusal is `'too-few-corners'`, `'turns-inward'`, or `'roof-rule'`. It
accepts either winding. The editor keeps the check for a roof that other roofs hide, as it does for
the rectangle.

## 4. Setting a side against a wall

### 4.1 The control

The inspector of a selected roof gains a group named "Against a wall" with one checkbox for each
side of the outline, in outline order. Each checkbox is named for the compass point the side faces
(`roofEdgeFacing`, with the site's north bearing), such as "North side". When two sides face the
same point, each name gets its place in the outline order: "North side 1" and "North side 2".

Checking a side sets it to `abutting`. Unchecking it sets it to `eave`. Each change is one
`floor/set-roof-edge-kind` command and one undo step. The checkbox of the only eave left stays
focusable but is unavailable, and it gives the reason "A roof needs at least one eave" (ADR-0227).

The form buttons and "Turn ridge" already leave abutting edges as they are, and three eaves with
one abutting edge read as a hip. A canted bay roof is therefore drawn by its four corners in
Corners, and its back side is then checked against the wall.

### 4.2 What it does not do

Setting a side as a gable stays with the form buttons. Showing the kind of an edge selected on the
plan is #1592, and corner and edge handles are #1552.

## 5. Questions for the owner

1. **Does a drawn side become abutting by itself?** A side drawn along the outer face of a wall
   that rises above the roof can never be an eave, so the tool could set it against the wall. This
   spec has the user check it in the inspector. Recommendation: the explicit control only in this
   change, and a follow-up issue for the automatic rule, because it needs the walls of the story
   above and the rule would apply to rectangles too.
2. **Checkboxes or a kind for each side?** The control could be a choice of Eave, Gable, or Against
   a wall for each side instead of one checkbox. Recommendation: the checkboxes, which match the
   issue, and leave gables to the form buttons.
3. **Where the shape choice lives.** The options and the pointer handlers of a tool render in
   different places, so the choice needs shared state. Recommendation: a roof tool provider in
   `editor/shell/shell-providers.tsx`, as the opening and furniture tools have. A generic store for
   tool settings would serve all three, but it is a change of its own.

## 6. Evidence

- Node tests in `core/roof/` for the edge yard (garden walls of 200, 300, and 600 mm, and a yard
  held on three sides by wings of the house), for a story of open rooms only, and for
  `outlineRoof`.
- Editor tests for the shape choice, the Corners pointer and keyboard flows, the four refusals, and
  the "Against a wall" control. The test that builds the house with every roof shape draws its bay
  roof with the tools.
- A scene harness view `edge-courtyard-roof` of a small invented house with a walled yard, with
  baselines for darwin and Linux.
- An end-to-end journey that draws a canted bay roof by its corners and sets its back side against
  the wall.
