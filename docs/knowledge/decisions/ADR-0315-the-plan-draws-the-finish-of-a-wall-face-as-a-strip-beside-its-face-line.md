---
slug: decisions/ADR-0315-the-plan-draws-the-finish-of-a-wall-face-as-a-strip-beside-its-face-line
title: 'ADR-0315: The plan draws the finish of a wall face as a strip beside its face line'
type: decision
tags: [2d-plan, canvas, walls, paint, finishes, cladding, bay-window, inspector, editor]
related:
  [
    decisions/ADR-0296-a-cladding-is-a-finish-on-the-outdoor-faces-of-a-wall-with-one-default-for-each-story,
    decisions/ADR-0160-plan-wall-poche-and-face-lines,
    decisions/ADR-0159-plan-ink-weight-hierarchy,
    decisions/ADR-0056-surface-paint-selection-and-treatments,
    decisions/ADR-0280-a-bay-window-is-a-hosted-element-kind-whose-facets-are-derived-as-walls-and-openings,
  ]
sourceFiles:
  [
    docs/specs/2026-06-29-finishes-system.md,
    editor/plan/draw-surface-paint.ts,
    editor/plan/draw-plan.ts,
    editor/plan/use-surface-paint-layer.ts,
    editor/plan/plan-ink.ts,
    editor/plan/hit-test-wall-face.ts,
    editor/plan/use-wall-face-plan-highlight.ts,
    editor/elements/bay/bay-inspector.tsx,
    editor/elements/bay/bay-facet-names.ts,
    core/topology/wall-footprint.ts,
    core/geometry/wall-face.ts,
  ]
status: current
updated: 2026-12-24
---

# ADR-0315: The plan draws the finish of a wall face as a strip beside its face line

## Status

Current. It settles how the plan shows a cladding (#1409) and how a facet of a bay window takes
one from the inspector (#1789). It was written with the build plan
`docs/plans/2026-12-24-draw-cladding-on-the-plan.md`, before the code. It amends decision 11 of
[[ADR-0296-a-cladding-is-a-finish-on-the-outdoor-faces-of-a-wall-with-one-default-for-each-story]]
and the paint band of [[ADR-0160-plan-wall-poche-and-face-lines]].

## Context

ADR-0296 says that the plan draws the color of a cladding in "the band it has". That band is a
stroke 3 px wide, centered on the face line of the wall (`BAND_LINE_WIDTH` in
`editor/plan/draw-surface-paint.ts`). `drawPlan` strokes the face line itself after the band, on
the same center, and the line is 2.5 px wide (`PLAN_INK_WIDTH.cut`). A quarter of a pixel of the
finish is left on each side of the ink. The band was made before the face lines were, and
nothing noticed when the lines covered it, because the unit tests check the stroke and no
picture shows a painted wall on the plan.

The band has a second fault. It runs between the endpoints of the wall as drawn, with square
ends, so at a corner it stops short on one side and runs too far on the other. ADR-0160 recorded
this and left it. Under 2.5 px of ink it did not show. A visible band would show it at every
corner of a house.

The mark for a highlighted face is the same stroke at 4 px in brass. It covers the finish it is
meant to point at, and three quarters of a pixel of it shows on each side.

In the inspector, a bay window has a button "Apply to all facets" already. It copies the default
window to each facet. The issue gives the same name to a button that copies the finish.

## Decision

### 1. The finish is a strip beside the ink

A painted wall face has a filled strip on the side it faces: outdoors for a cladding, in the
room for the paint of a room. The strip starts at the face line and reaches past the ink by 3 px.
The ink is drawn over its inner edge, so 3 px of color show at every zoom.

One rule holds for all wall faces. A strip for cladding beside an almost invisible band for room
paint would be two ways to draw one thing.

The strip follows the graph edges of the walls, as the poche does. Its inner line is the face line
and its outer line runs parallel to it. The ends are mitered at corners and tees and cut square at
the jambs of an opening. At a bay the host wall meets the first and the last facet in ordinary
junctions, so its strip is mitered with the strip of the facet beside it. Where a face is so short
on the screen that the two mitered ends would cross, the strip ends in the point where they cross.
A jamb that is nearer to an inside corner than the reach of the strip cuts through the miter, and
the stub of wall beside it keeps the part of the strip on its side.

A wall footprint stays square at a corner whose miter would be longer than four half thicknesses
of the thinner wall. A 114 mm partition on a 500 mm masonry wall is such a case. The strip takes
that decision from the faces, for both of its lines. Judged by itself, the outer line would often
pass the limit that the inner line fails, and the strip would paint a wedge over the masonry.

One rule covers every line that has no miter. It starts at the last point where it comes out of a
wall of the junction that covers its face, and it is square where no wall does. The face decides
which walls cover. Each line of the strip then leaves such a wall through its side, where it crosses
the line at the same distance beside that wall, or through its end.

- A partition that tees into a thick wall at a slant starts outside all of that wall, also where the
  other half of the wall lies over it.
- On the inside of a corner past the limit, the strip starts where it crosses the side of the thick
  wall, because the partition stands inside the thick wall up to that point.
- A thin wall may leave the end of a thick one at a wide angle, such as a slight bend in a run of
  wall. The faces then cross behind the square end of the thick wall and the ground past that end is
  open, so the strip starts where its face comes out of the end. The outer line starts on the line of
  that end too, unless it crosses the outer line of the thick wall ahead of the end. It then starts
  at that crossing, so the two strips meet without a notch. Another wall of the junction that covers
  this ground moves the start past itself.
- On the outside of an acute corner the face of the thin wall can run into the thick wall. The strip
  starts where the face comes out again, which for walls of 500 and 114 mm happens below about 77
  degrees. At wider angles the face stays clear of the thick wall and the strip is square, like the
  wall.

### 2. Each edge shows what its face draws

The strip of an edge asks for the finish at the middle of that edge. In an outdoor face it is the
first entry of the draw list of ADR-0296: the wall's own cladding, then the cladding of the
story, then the whole side. Elsewhere it is the entry of the whole side. A wall that is outdoors
along half of a side shows its cladding there and the color of the room along the rest. An edge
side is outdoors along all of its length or none of it, so one question for each edge is enough.

### 3. The marks stand outside the finish

A mark is a brass strip against the outer edge of the finish strip, so the color stays in view
while a user chooses it. It stands at the same distance from an unpainted face.

- The active cladding surface has a mark 2 px wide. For the exterior region of a side it runs
  along the outdoor faces of that side. For the story it runs along every outdoor face of the
  story, which shows how far the next choice reaches. The surface of another story marks nothing.
- The highlighted face has a mark 3 px wide. The face that a pointer is over, or that the
  inspector shows, therefore still reads while the whole story is marked.
- An active whole side keeps the brass line on the center of the wall. When a whole side is
  highlighted, its outdoor parts have no mark, because a choice for the whole side does not show
  there under a cladding.

### 4. The pointer names an outdoor face

With one wall selected and the pointer over one of its outdoor faces on the plan, the exterior
region of that side is highlighted, and the inspector previews its Outside option. Over the
rest of the side it is the whole side with its letter, as before. When the pointer leaves the face
or the plan, the highlight that was there before comes back. That is the face the inspector shows,
which need not be the active surface: with the story active, the inspector still shows one face.

### 5. A bay chooses its cladding by facet

The bay inspector has a Finish section when at least one facet has an outdoor face. "Bay facet"
lists the facets that have one, from the left, by the names the window fields use. Below it are
the Outside controls of the wall inspector, the same component, with "This facet" for "This
wall".

Choosing a facet keeps the story as the target while the story is the target and has no cladding.
In every other case the target becomes the exterior region of the facet. This differs from
"Outside" on a wall in one case. On a bare story, a user who has set "Applies to" to "This facet"
and then goes to the next facet still means one facet, and does not have to set it again.

A click in 3D on the room side of a facet makes that whole side active, as on any wall. The section
then shows the facet with "This facet", and a cladding chosen there goes to its outside. It stays
on that facet when the user chooses "This story" next.

A facet of a bay on a garden wall can have two outdoor sides. The section shows the side that is
active, and the left side when neither is.

### 6. "Apply finish to all facets"

The button carries this name because "Apply to all facets" is taken by the windows of the same
inspector, and a screen reader would read two buttons alike. It is there while "Applies to" is
"This facet". It gives every facet of the bay the state of the one shown, on the same side: a
copy of its own cladding, or no own cladding when the facet shown has none and so follows its
story. It covers facets that have no outdoor face now, so a facet that is uncovered later matches
the others. It is one undo step, and it is disabled when all facets match.

### 7. No hatch, and no change to the exported plan

ADR-0296 stands on both. The strip is one flat color, also for a brick bond.

## Alternatives considered

- **Draw the band above the ink.** The colored line would replace the cut line of a painted
  wall. In a plan the dark line is what says "cut here", and a pale finish would open the wall.
- **Make the stroke wider.** A stroke centered on the face puts half of the color inside the
  poche. Color inside the wall reads as what the wall is made of.
- **Shift the stroke outward and leave its ends square.** It is less code. It leaves a gap or an
  overlap at every corner, now in plain sight.
- **Give the strip a width in millimeters.** Brick veneer is about 90 mm thick, but a paint film
  has no thickness worth drawing, and at the scale of a whole house both would vanish.
- **Fill the marked face with brass, as the old highlight did.** It hides the color that is
  being chosen.
- **A select for the facet, as the window fields have.** The facet is a surface choice, like
  "Wall face" and "Applies to", and those are button groups that also preview on hover.
- **Rename the button for the windows.** Its name is right in its own group, and tests and the
  habits of users rest on it.

## Consequences

- Room paint on walls becomes visible on the plan, in every project that has any. This changes
  the look of the plan for projects that never had a cladding.
- The strip takes room from the floor beside it. At a scale where 4 px is a third of a closet,
  it covers a visible part of that closet.
- A painted face costs two more passes over the wall junctions for each redraw, one for each line of
  the strip, and each mark two more. A plan with nothing painted and nothing marked pays for none.
- The recorded counts of drawing calls change, since a strip is a fill.
- Two finishes that meet at a corner share the mitered line. Nothing is drawn between them.
- The finish of interior gables and other surfaces that join the plan later can use the same
  lookup, by place along a side.
- A click on the plan still selects a bay as a whole. A facet is chosen in the inspector or in
  the 3D view.
