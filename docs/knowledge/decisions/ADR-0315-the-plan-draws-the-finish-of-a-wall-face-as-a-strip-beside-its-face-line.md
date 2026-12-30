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
    decisions/ADR-0320-an-opening-keeps-its-place-and-a-wall-is-solid-where-it-is-drawn,
    decisions/ADR-0314-a-room-gives-its-walls-one-finish-and-a-gable-wall-and-the-roof-trim-are-parts-of-the-roof-finish,
    decisions/ADR-0326-a-finish-region-is-a-record-with-anchored-parts-that-lies-over-the-finishes-of-a-room-or-of-the-outside-of-a-story,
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
    core/topology/wall-face-offsets.ts,
    core/geometry/wall-face.ts,
    editor/plan/wall-face-strips.ts,
    editor/plan/marked-faces.ts,
    editor/plan/wall-face-finish.ts,
    editor/elements/bay/bay-finish-section.tsx,
  ]
status: current
updated: 2026-12-29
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

The footprint of a wall decides how the strip ends, by the rules of
[[ADR-0320-an-opening-keeps-its-place-and-a-wall-is-solid-where-it-is-drawn]].
Both lines of the strip take the decision from the face. Judged by itself, the outer line could pass
a miter limit that the face fails, and the strip would paint a wedge over the masonry.

- Where the face ends on the face of another wall, the two finishes share a miter. Each line of the
  strip starts where it crosses the line at the same distance beside that wall. This holds inside
  and outside a right angle of a 500 mm and a 114 mm wall too. At a sharp corner of a thick and a
  thin wall, the thin wall ends on the near face of the thick one, and its strips start there on
  both sides, as they do at a tee.
- Where the face ends square, the strip is square.
- A corner that belongs to no other face, on the free end of a short wall, starts both lines at the
  same distance along the wall. This also holds where another wall goes on in the same line.

Then one rule covers every line. If a wall of the junction still covers the face past that start, or
the core that the plan paints between the walls (ADR-0160) does, the strip begins at the last point
where it comes out of it. A partition that tees into a thick
wall at a slant therefore starts outside all of it, and a thin wall at a slight bend starts where it
leaves the end of the thick one. A wall that reaches less than 5 mm over the face only touches it and
does not count. A wall end that is buried in other walls has no strip.

At a sharp corner, a piece of the near face of the thick wall lies outside the thin one. For walls of
450 and 114 mm at 45 degrees it is 144 mm long. It has no strip: the rest of that face lies in the
room, and one side of an edge has one finish.

A partition that leaves the inner corner of two thicker walls ends on the near face of one of them
([[ADR-0331-a-thinner-wall-leaves-the-corner-of-thicker-walls-whole]]). The piece of that face
between the corner and the partition has no strip for the same reason. Beside a partition of 114 mm
that leaves the corner of two 450 mm walls at 20 degrees it is 226 mm long. The 3D view draws the
finish of the wall there.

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

## Update, 2026-12-29: an edge can show more than one finish

Two later records change what decision 2 says about an edge.

- [[ADR-0314-a-room-gives-its-walls-one-finish-and-a-gable-wall-and-the-roof-trim-are-parts-of-the-roof-finish]]
  gives a stretch toward a room a list of its own: the entry of the whole side, then the walls of the
  room, then the walls of the story. Decision 2 knew only the first.
- [[ADR-0326-a-finish-region-is-a-record-with-anchored-parts-that-lies-over-the-finishes-of-a-room-or-of-the-outside-of-a-story]]
  lets an area cover part of a face. The strip shows the finish at 1200 mm above the floor and is divided
  where an area begins or ends at that height. One question for each edge is therefore no longer enough
  on a face that an area reaches.

The marks of decision 3 also stand beside the walls of a room, the walls of a story, and an area while
one of them is the target. The mark of an area runs along its walls whatever its height, and before it has
a finish.
