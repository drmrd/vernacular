---
slug: decisions/ADR-0324-a-plan-drawing-keeps-each-mark-at-its-true-place-and-size
title: 'ADR-0324: A plan drawing keeps each mark at its true place and size'
type: decision
tags:
  [
    plan,
    rendering,
    rooms,
    labels,
    openings,
    export,
    svg,
    patterns,
    units,
    hit-testing,
    pointer-input,
    keyboard,
  ]
related:
  [
    decisions/ADR-0032-broad-then-narrow-hit-test-and-multi-select,
    decisions/ADR-0033-drawing-snap-model,
    decisions/ADR-0036-room-metadata-overrides-and-labels,
    decisions/ADR-0068-pdf-plan-export,
    decisions/ADR-0101-label-declutter-layout-seam,
    decisions/ADR-0160-plan-wall-poche-and-face-lines,
    decisions/ADR-0285-a-chimney-stack-cuts-its-footprint-out-of-the-rooms-on-each-floor-it-crosses,
    decisions/ADR-0262-an-element-kind-carries-its-hit-test-its-marquee-test-and-its-label,
    decisions/ADR-0270-a-pattern-finish-is-drawn-from-a-registry-motif-as-a-repeating-texture,
    decisions/ADR-0329-where-doors-open-stacks-end-and-names-follow-their-walls,
    decisions/ADR-0331-a-thinner-wall-leaves-the-corner-of-thicker-walls-whole,
  ]
sourceFiles:
  [
    docs/plans/2026-12-24-correct-plan-drawing-and-exports.md,
    core/geometry/polygon.ts,
    core/scene/room-label-anchor.ts,
    core/scene/wall-hit.ts,
    core/patterns/pattern-raster.ts,
    core/export/svg/svg-document.ts,
    core/export/svg/svg-plan-exporter.ts,
    core/export/svg/svg-view.ts,
    editor/plan/draw-plan.ts,
    editor/plan/opening-geometry.ts,
    editor/plan/ruler-label-spacing.ts,
    editor/plan/scale-bar.ts,
    editor/plan/plan-click-target.ts,
    editor/plan/use-viewport-controls.ts,
  ]
status: current
updated: 2026-12-28
---

# ADR-0324: A plan drawing keeps each mark at its true place and size

## Status

Accepted on 25 December 2026. It amends ADR-0036 (where a room label stands), ADR-0101 (how a label
of two lines is placed), ADR-0160 (the wall ends in the SVG export), ADR-0262 (how far a click
reaches), and ADR-0270 (the size of a pattern raster).

## Context

A search for defects found marks that the plan, its image exports, and the 3D floor drew in the
wrong place, at the wrong size, or not at all. Several of them go back to a rule that an earlier
record had stated loosely or had not stated.

- ADR-0036 puts a room label at the centroid. The code took the mean of the corners, which moves
  with each corner added to a straight wall and can lie in the room next door.
- ADR-0101 lets a tight room show its name only. The layout decided that, and the painter ignored it.
- ADR-0160 kept round wall ends in the export for walls with no opening. A wall with a window
  became square at the house corner as well as at the jamb.
- ADR-0270 fixed a pattern raster at 256 by 256 pixels. A 1200 mm board then gets one pixel for
  each 4.7 mm, and a 2 mm joint falls between two pixel centers.
- ADR-0033 says that a catch distance is kept in pixels. A click used a fixed 150 mm.

## Decision

### 1. A room label stands on the floor of its room

`polygonCentroid` returns the centroid of the area. A polygon with no usable area keeps the mean of
its corners. The label of a room stands at the centroid of the room's outline when that point is on
the floor of the room: inside the wall faces, and outside voids and chimney stacks. Otherwise it
stands at an interior point of the largest piece of the floor. The rule that ADR-0285 gave to a room
cut by a stack now serves every room.

### 2. The painter draws the lines that the layout chose, centered as one block

A label placed as "name only" is one line at the anchor. A label of two lines is centered on the
anchor as a block, because the layout measures it that way. Before this change the area line hung
7 px lower than the space that the layout had checked.

A line shows only where its whole text box is on the floor: inside the wall faces and outside voids
and chimney stacks, measured where the line is painted. This holds in a turned room, in the leg of
an L or U room, and in a ring around a court. The box is as high as the font, and its width is an
estimate from the number of characters. The layout tests a label where it stands before two labels
are pushed apart, so a label that was pushed is not tested again.

Note, 2026-12-26: the exports look for the place of a label in the same way. They always write both
lines ([[ADR-0329-where-doors-open-stacks-end-and-names-follow-their-walls]], decision 11).

### 3. A pattern raster has enough pixels for its finest line

Each axis of the raster has the smallest power of two that gives the motif's line at least one
pixel, from 256 up to 2048. The wood plank becomes 1024 by 256. Every other pattern in the registry
stays at 256 by 256. The alternative was to widen a thin line to one pixel, which would have drawn
the end joint of a board more than twice as wide as the joint along it. A test covers every
registered pattern, so a new one that needs more than 2048 pixels fails there.

### 4. The export draws a round joint at a wall's own end and a square end at a jamb

A stretch of wall that an opening cuts keeps its square line. Where the stretch reaches an end of
its wall, the export adds a disc as wide as the wall. The disc fills the corner in the same way as
the round end of a wall with no opening. The export remains a drawing of centerlines; drawing the
wall faces as the canvas does is the subject of #1477 and #1501.

Note (2026-12-28): decision 9 of ADR-0331 replaces the paragraph above. The export now fills the
same cut of the walls as the plan, one path for each floor, so it strokes no centerlines and adds
no discs. The line widths below still apply.

Every line in the export states its width. Jambs have the width of the layer at the walls, and
dimensions, arrowheads, and the boxes of projecting windows have the width of the annotation layer.

### 5. The export frame holds the ink

The frame counts each wall at its full thickness and each line of text. The core has no font to
measure, so text is measured from a small table of character widths that are no narrower than those
of common sans-serif and serif faces. The frame can therefore be slightly wide beside a long name.
The margin of 100 mm outside the ink stays.

### 6. Text in the export is valid XML

A character that XML 1.0 forbids becomes a space when the export writes text or an attribute. The
stored name is not changed, so a file from another program opens and saves with the name it had.

### 7. Imperial scales step by inches below one foot

Ruler labels step by 1, 2, 3, or 6 inches below one foot, and by 1, 2, or 5 times a power of ten in
feet from there. The scale bar uses the same steps and can go down to 1/8 inch. Each label states
the exact position of its tick.

### 8. A click catches by the pixel

A click, a hover, the start of a drag, and the placement of an opening reach 12 px from the
centerline of a wall or from a dimension line. That equals the former 150 mm at the default zoom. A
wall is also caught anywhere between its faces. At a near zoom, where 12 px is less than half the
thickness of the wall, its body alone is the target. The highlight of a wall face takes the same
12 px but measures it from the face line, as before, so it reaches a little past the body at every
zoom. The keyboard places an opening from a marker that moves in steps of 100 mm and has no pointer,
so it keeps its fixed 150 mm.

### 9. A pan ends when its pointer does

A pan is one of the drags of the plan. A canceled pointer, a lost capture, or a move with no button
down ends it, and the view stays where it is. Another finger cannot start a drag while a pan runs.
The key that fits the plan to the window does nothing while Control, Command, or Alt is held.

## Consequences

- Room labels move on the canvas, in the export, and in the keyboard overlay wherever a room is not
  a plain rectangle. Labels of two lines move up by 7 px.
- An exported file gets a larger frame than before, by the wall thickness and by any text at the
  edge. The preview on a project card uses the same frame, and shows the change when the project is
  next saved.
- At a far zoom the reach of a wall covers more of the building, up to several meters. A click in a
  small room can then select a wall, as 12 px on the screen is 12 px of a small drawing.
- The plank texture takes four times the memory of the others, 1 MB before mipmaps.
- Work on the walls in the same release lets a click hit a wall anywhere on its body. It measures
  the same way: the body first, then the catch distance from the centerline.
- `planClickTarget` requires the catch distance from its caller, so a new caller cannot fall back to
  a fixed one.
