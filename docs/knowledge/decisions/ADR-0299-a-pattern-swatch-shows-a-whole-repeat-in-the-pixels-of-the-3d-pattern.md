---
slug: decisions/ADR-0299-a-pattern-swatch-shows-a-whole-repeat-in-the-pixels-of-the-3d-pattern
title: 'ADR-0299: A pattern swatch shows a whole repeat in the pixels of the 3D pattern'
type: decision
tags: [paint, finishes, patterns, registries, editor, core, inspector, floors, roofs]
related:
  [
    decisions/ADR-0056-surface-paint-selection-and-treatments,
    decisions/ADR-0130-finishes-system-architecture,
    decisions/ADR-0252-the-library-lists-textures-as-swatches-on-their-own-shelf,
    decisions/ADR-0270-a-pattern-finish-is-drawn-from-a-registry-motif-as-a-repeating-texture,
  ]
sourceFiles:
  [
    docs/plans/2026-12-24-show-pattern-swatches.md,
    core/patterns/pattern-shape.ts,
    core/patterns/pattern-raster.ts,
    core/registries/floor-patterns.ts,
    core/registries/surface-patterns.ts,
    engine/materials/pattern-texture.ts,
    editor/paint/pattern-picker.tsx,
  ]
status: current
updated: 2026-12-24
---

# ADR-0299: A pattern swatch shows a whole repeat in the pixels of the 3D pattern

## Status

Current. Written for issues #1618 (swatches in the finish pickers) and #1652 (the strip wood
floor). It builds on
[[ADR-0270-a-pattern-finish-is-drawn-from-a-registry-motif-as-a-repeating-texture]].

## Context

`PatternPicker` lists the patterns of a surface as radio buttons with a name. The user cannot see a
pattern before choosing it. ADR-0270 put the drawing of a pattern in `core/patterns/` so that the
editor could draw a swatch later without importing `engine/`.

One repeat cell, scaled down into a small picture, makes a poor swatch. The cells run from 200 mm
square for parquet to 1200 by 300 mm for the plank, so each picture would have its own proportions
and scale. The lines are 2 to 25 mm wide and most of them would fall between the pixels.

The 3D view has the second problem already. A pattern texture is 256 pixels across one cell, so a
pixel of the plank covers 4.7 mm of its 1200 mm board. The end joint is 2 mm wide, no pixel center
lies on it, and it is not drawn. A plank floor therefore shows boards that never end, although the
registry entry has a staggered joint.

## Decision

1. The 3D texture and the swatch read the same line test. A motif kind has one shape in
   `core/patterns/pattern-shape.ts`: its cell, its unit size, and its line test. The swatch is drawn
   in `core/` and the editor copies the pixels to a canvas.

2. A line is never thinner than what the picture can show. The line test takes a least width and a
   least height, and draws a line at its own size or at the least size, whichever is larger. For the
   3D texture the least size is one pixel. Every other entry already has lines at least one pixel
   wide, so among today's entries only the plank changes: its end joints appear.

3. A swatch is a picture 3 wide to 2 high, and it covers at least one whole repeat in both
   directions. The base height is 320 mm. A larger cell raises the height until the cell fits. The
   height stays at or below 12 units of the motif (courses, seam spacings, or blocks), and this
   limit wins, so the courses of a very long repeat stay readable and the repeat is cut off instead.
   The least line in a swatch is 1/64 of its height, which is one CSS pixel at the size the picker
   draws.

4. Swatches do not share one scale. The plank is drawn at 12.5 mm for each CSS pixel and the wood
   shingles at 5. At one scale either the coursed stone would show a single block or the parquet
   would turn to noise. A strip floor still reads as narrower than a plank floor, because the long
   boards of both set the scale. The size of a unit is not written on the swatch.

5. A swatch shows the colors that the surface has or would get. The chosen entry is drawn in the
   colors stored with the surface. Every other entry is drawn in its registry colors, because those
   are the colors that choosing it stores. An entry chosen with an empty color list falls back to
   its registry colors.

6. `PatternPicker` draws a swatch for every entry of the family it lists. A new registry entry has a
   swatch as soon as it is listed. A new motif kind has one once it has its shape, which ADR-0270
   already asks for.

7. The strip wood floor is the entry `wood-strip`, "Wood strip": courses of 57 mm (2-1/4 inches),
   boards 900 mm long, a stagger of one half, and a 2 mm joint. The plank, the tile grid, and the
   parquet keep their values.

## Consequences

- A floor already finished in planks shows its end joints in the 3D view after this change. The
  stored finish does not change, but the floor looks different. Issue #1652 asks that a saved plan be
  unchanged, so this part of decision 2 is a default for the owner to confirm before the merge.
- A line drawn at the least size looks wider than it is. On the plank the joint takes 4.7 mm of a
  1200 mm board.
- Two entries of one family that differ only in the size of the whole pattern would look the same.
  Their names have to tell them apart.
- The swatch ignores the stored `scale`. A larger course height scales the whole cell, so the
  picture would hardly change.
- The 2D plan still fills a floor with the first color of its pattern. Issue #1652 says that the
  plan shows narrow boards, but the plan draws no pattern today, for any floor. That is separate
  work.
- Boards of one floor all have the same length, since the `courses` motif has one unit width.

## Alternatives considered

- **Repeat the 256 pixel cell as a CSS background.** Rejected. The browser scales the thin lines away,
  and the picker would need the cell size of each pattern anyway.
- **Use the least line size in the swatch only.** A saved plank floor would then look as it did before.
  But the plank swatch would show board ends that the 3D view leaves out, and issue #1618 asks that
  the two match. The line test takes the least size as an argument, so changing to this later means
  passing 0 for the 3D texture.
- **Average several samples in each pixel.** This is closer to what a camera sees, but it would
  blur every line edge, change the pixels of every pattern, and move the roof pictures. A 2 mm
  joint would also come out so faint in a swatch that it could not be read.
- **Draw every swatch at one scale.** Rejected for the reason in decision 4.
- **Draw every swatch in the present colors of the surface.** Rejected. Choosing slate on a roof with
  brown shingles stores the slate colors, so a brown slate swatch would show something the user
  does not get.
- **Take the swatch from a render of the 3D view.** Rejected. It needs a second renderer or a wait for
  the first, and the swatch would change with the light.
