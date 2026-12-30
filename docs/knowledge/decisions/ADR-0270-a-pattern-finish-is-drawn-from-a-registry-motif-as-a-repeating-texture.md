---
slug: decisions/ADR-0270-a-pattern-finish-is-drawn-from-a-registry-motif-as-a-repeating-texture
title: 'ADR-0270: A pattern finish is drawn from a registry motif as a repeating texture'
type: decision
tags: [paint, finishes, patterns, registries, engine, core, roofs, floors, schema, public-beta]
related:
  [
    decisions/ADR-0296-a-cladding-is-a-finish-on-the-outdoor-faces-of-a-wall-with-one-default-for-each-story,
    decisions/ADR-0130-finishes-system-architecture,
    decisions/ADR-0056-surface-paint-selection-and-treatments,
    decisions/ADR-0250-tiled-image-finishes-and-world-anchored-texture-coordinates,
    decisions/ADR-0237-a-layered-assembly-holds-structure-and-the-finish-stays-a-surface-treatment,
    decisions/ADR-0226-a-replaced-scene-build-frees-what-it-owns-once-it-is-no-longer-drawn,
    decisions/ADR-0178-schema-version-and-revision,
    decisions/ADR-0190-strict-check-refuses-and-two-classes-of-repair,
    decisions/ADR-0271-the-first-click-on-a-roof-targets-the-whole-roof-and-a-click-on-the-selected-roof-targets-one-plane,
    decisions/ADR-0299-a-pattern-swatch-shows-a-whole-repeat-in-the-pixels-of-the-3d-pattern,
  ]
sourceFiles:
  [
    docs/plans/2026-12-16-roof-finishes.md,
    docs/specs/2026-12-04-roofs-and-porches.md,
    docs/specs/2026-06-10-vernacular-floor-plan-format.md,
    core/model/paint.ts,
    core/patterns/pattern-motif.ts,
    core/patterns/pattern-shape.ts,
    core/patterns/pattern-tiling.ts,
    core/patterns/pattern-raster.ts,
    core/patterns/courses-raster.ts,
    core/patterns/seams-raster.ts,
    core/patterns/blocks-raster.ts,
    core/registries/surface-patterns.ts,
    core/registries/surface-pattern-builder.ts,
    core/registries/floor-patterns.ts,
    core/registries/roofing.ts,
    engine/materials/pattern-texture.ts,
    engine/materials/surface-material-provider.ts,
    engine/scene-view/scene-resource-counts.ts,
    editor/paint/pattern-picker.tsx,
    app/harness-paint.ts,
    engine/materials/saved-plank-floor.test.ts,
  ]
status: current
updated: 2026-12-25
---

# ADR-0270: A pattern finish is drawn from a registry motif as a repeating texture

## Status

Current. Built for issue #1553. It carries out the registry-aware pattern lookup that
[[ADR-0130-finishes-system-architecture]] assigned to the first slice that needs a pattern
outside floors, and that slice is the roof finishes. ADR-0130 carries a dated note that points
here. It also fixes a sentence in [[ADR-0250-tiled-image-finishes-and-world-anchored-texture-coordinates]]
that the roof finishes made incomplete.

## Context

A `pattern` treatment has been in the stored paint since ADR-0056: `{ kind: 'pattern', patternId,
scale, colors }`. Until this change the 3D view drew it as one flat color. A floor finished in
wood plank showed the first color of the pattern with the registry roughness, and nothing repeated.
The floor picker still saved a `scale` of 150, 300, or 100 with it, and nothing read that number.

Roofs need the pattern to show, since a shingle roof drawn as one flat brown sheet is not a
finish. Three questions followed.

1. Where does the drawing of a pattern come from? Image textures are pack assets (ADR-0250), and
   no pack ships roofing images. The finish has to work with no installed assets.
2. Which registry does a `patternId` name once more than one surface family has patterns? ADR-0130
   left a single registry-aware lookup to whoever came first.
3. What does `scale` mean? The field existed and held numbers, but its meaning was written down in
   one doc comment only.

## Decision

### A registry entry carries a motif, and the motif is drawn

Each surface pattern carries a `motif` that names its repeat structure:

- `courses`: running-bond rows (wood shingles, slate, wood plank, and the tile grid, which is
  courses with no stagger).
- `seams`: vertical standing seams.
- `blocks`: parquet blocks with alternating slat directions.

`rasterPattern(motif, colors)` in `core/patterns/` turns a motif and the pattern's colors into the
pixels of one repeat cell, 256 by 256, with no randomness. The cell is seamless at its edges. The
function is pure and lives in `core/`, so the editor can draw picker swatches from it later without
importing `engine/`. `colors[0]` is the field color and `colors[1]` is the line color for joints,
seams, and slat lines.

The engine wraps the pixels in a `THREE.DataTexture` set up like a decoded color image: sRGB,
repeat wrap, mipmaps, no vertical flip. The material is white with the registry roughness, so the
texture carries every color and nothing is tinted twice. `PatternTextureCache` in
`engine/materials/pattern-texture.ts` keeps one texture for each pattern id and set of colors, per
material provider. The provider owns, counts, and frees these textures in `dispose()`, because a
held material does not hold its textures (ADR-0226). The scene view counts them with the other GPU
resources.

`placement()` gives a pattern surface a tiling of `patternTiling(motif, treatment.scale)` with
rotation 0. Every builder that writes texture coordinates for an image (floor, wall face, roof
plane, gable) therefore writes them for a pattern too, with no builder change. A surface with an
image still draws the image, which wins over paint, as in ADR-0250.

A treatment that cannot be drawn keeps the flat tint. That covers an unknown `patternId` and a
pattern with no colors. A project saved by a build that knew more patterns than this one still opens
and still shows a color. A `scale` that is not a finite number above 0 draws the pattern at its
registry cell.

### One registry shape, one lookup

`core/registries/surface-patterns.ts` holds the `SurfacePattern` type (`name`, `colors`,
`roughness`, `motif`), the merged `builtinSurfacePatterns`, and `patternFamilyFor(surfaceKind)`,
which gives the family a picker lists: floor patterns for `floor`, roofing patterns for
`roof-plane`, and none for any other kind. `getEntry(builtinSurfacePatterns, id)` finds a pattern
of any family. A test pins that ids are unique across families, so a family never overrides
another and the lookup needs no namespace. This is the lookup ADR-0130 left open.

The roofing registry seeds `wood-shingles`, `slate`, and `standing-seam-metal`. The floor registry
keeps `plank`, `tile-grid`, and `parquet`, rewritten as motifs that draw at the sizes saved
projects already hold.

### A pattern treatment's `scale` is the motif unit size in millimeters

The `scale` of a `pattern` treatment is the size in millimeters of the motif's own unit. The unit
is a different dimension for each motif, and the registry names it:

| Motif     | Unit size                                 |
| --------- | ----------------------------------------- |
| `courses` | the course height (exposure, plank width) |
| `seams`   | the seam spacing                          |
| `blocks`  | the block size                            |

The defaults by pattern are wood shingles 140, slate 200, standing-seam metal 430, plank 150, tile
grid 300, and parquet 100. `motifUnitSize(motif)` returns the unit size of a motif, and
`patternTiling(motif, unitSize)` returns the repeat cell scaled by `unitSize / motifUnitSize(motif)`.
The repeat cell of a `courses` motif is one unit width wide and two courses high, so a plank at 300
draws at twice the size of a plank at 150, in both directions.

A picker stores `motifUnitSize(pattern.motif)` as the treatment's `scale`. The stored number wins
over the registry, as the stored `colors` do, so a user's choice is not undone by a registry edit.

`SurfacePattern` has no `scale` field of its own. The old `FloorPattern.scale` is gone because the
motif already holds the number, and a second copy could disagree with it.

This adds no field and no new `schemaVersion`, and it needs no migration. Revision 1 of version 19 republishes the `SurfaceTreatment` description with the new wording (ADR-0178). The released floor pickers saved 150, 300, and 100
since v0.3.1, and the floor motifs are pinned so that those numbers still mean the plank width, the
tile size, and the parquet block size. A saved plank floor now draws 150 millimeter courses where
it drew a flat color before. A test decodes a saved plank floor and asserts that (`saved-plank-floor.test.ts`).

## Consequences

- A floor finished in a pattern changes from a flat color to a drawn pattern. No committed scene
  baseline uses a floor pattern, so no baseline moves.
- Each pattern costs one 256 by 256 texture per provider and per set of colors, freed when the
  provider is disposed. A profile may later show that a cache that outlives the provider pays off.
- A new motif kind needs its raster, its repeat cell, and its unit size in one place
  (`pattern-shape.ts`), and a test that pins seamless edges.
- The raster uses two colors and has no relief or metalness, so a standing-seam roof reads as
  flat stripes under raking light. Both limits are tracked as follow-up work.
- A reader of the format specification finds `scale` defined as the unit size in millimeters, not as
  a multiplier.
- The sentence of ADR-0250 below is partly out of date and is amended in place.

## Alternatives considered

- **Make `scale` a multiplier of the registry size, and migrate the saved numbers.** Rejected. It is
  the tidier meaning, but the numbers in released files already mean millimeters. A change of
  meaning would need a new `schemaVersion` (format specification section 7, ADR-0178) with a
  migration that rewrites every saved `scale` by its registry entry. Every build released before
  the change would then refuse the file (ADR-0190), over a field that has no visible effect today.
  The unit-size meaning needs no migration and breaks no saved file.
- **Keep the size in the registry only and ignore the stored `scale`.** Rejected. The stored value
  would be dead data, a user could not resize a roof's shingles, and a registry edit would silently
  resize every saved project. Colors already follow the stored value, and size should too.
- **Ship roofing image textures instead of drawing the motif.** Rejected for this change. It needs
  a pack with roofing textures, the pack surface-family tag, and a texture picker in the roof
  section. The drawn motif works with no installed asset, and image roofing stays on the
  follow-up list.
- **Draw the motif in a shader from the surface position.** Rejected for the reason ADR-0250 gave
  for images: a custom material for every surface, and the mapping split between `core/` and the
  shaders. The baked texture coordinates and one raster keep the formula in a pure, tested place.
- **Add a separate registry lookup for each family.** Rejected. A picker already knows the family
  from the surface kind, and a stored treatment carries only an id, so one lookup by id is what the
  material provider needs.

## Amendments to earlier records

ADR-0130 said that the interior-wall slice owns the registry-aware lookup, because it is the first
to need a non-floor `pattern`. The roof finishes got there first, and they built the merged
`builtinSurfacePatterns`. ADR-0130 now carries a dated note.

ADR-0250 lists the surfaces its work does not texture, and the list ends with "roofs." That is still
true of image textures. It no longer holds for patterns, which roofs now draw. ADR-0250 now carries
a dated note. Its line that `surfaceTint` gives the first color of a pattern is still true, and it
is the color the 2D plan draws and the 3D view shows when a pattern cannot be drawn.

## References

- Issue #1553, and the plan `docs/plans/2026-12-16-roof-finishes.md`.
- [[ADR-0130-finishes-system-architecture]]: the finish seam and the open lookup.
- [[ADR-0056-surface-paint-selection-and-treatments]]: the `pattern` variant and its fields.
- [[ADR-0250-tiled-image-finishes-and-world-anchored-texture-coordinates]]: the image path, which a
  pattern shares for placement.
- [[ADR-0226-a-replaced-scene-build-frees-what-it-owns-once-it-is-no-longer-drawn]]: the provider
  frees what it holds.
- [[ADR-0178-schema-version-and-revision]] and [[ADR-0190-strict-check-refuses-and-two-classes-of-repair]]:
  why a change of meaning for `scale` would need a new `schemaVersion` and would lock out earlier builds.
- [[ADR-0271-the-first-click-on-a-roof-targets-the-whole-roof-and-a-click-on-the-selected-roof-targets-one-plane]]:
  how a roof finish is targeted.
- `docs/specs/2026-12-04-roofs-and-porches.md`, section 9.1; `docs/specs/2026-06-10-vernacular-floor-plan-format.md`,
  the `SurfaceTreatment` entry.

## Update (2026-12-24): cladding adds a family, four motif kinds, and a color rule

[[ADR-0296-a-cladding-is-a-finish-on-the-outdoor-faces-of-a-wall-with-one-default-for-each-story]]
plans three additions to what this record built. A cladding family joins `builtinSurfacePatterns`
beside floors and roofing, and its entries carry a `material`. `PatternMotif` gains `plain`, `laps`,
`battens`, and `bond`, each with the raster, cell, unit size, and seamless-edge test that this
record asks of a motif kind. `patternFamilyFor` takes the surface ref and not the kind. A color pick on a surface
with a pattern will set the first color of the pattern and keep the pattern, where today it stores
a solid color. That last change reaches floors and roofs, so the pattern picker of every family
gains a "Plain color" choice as the way back to a solid color. All of this is now built except the
`bond` motif.

## Update (2026-12-25): a raster has enough pixels for its finest line

The raster of a pattern is not always 256 by 256 pixels. Each axis has enough pixels to show the
finest line of the motif, up to 2048, so the wood plank is 1024 by 256. See
[[ADR-0324-a-plan-drawing-keeps-each-mark-at-its-true-place-and-size]], rule 3.

## Update (2026-12-24): thin lines and swatches

The line test of a motif kind takes a least size, and a line thinner than that is drawn at that size.
The pattern picker draws its swatches from the same test, so a thin joint shows in a small picture.
In the 3D raster the least size is one pixel. It matters only for a line that is still thinner than a
pixel at 2048 pixels, which no entry of the registry has. See
[[ADR-0299-a-pattern-swatch-shows-a-whole-repeat-in-the-pixels-of-the-3d-pattern]].
