# Plan: finish a roof in wood shingles, slate, or standing-seam metal (#1553)

Branch `feat/finish-roofs-in-shingles-slate-and-metal`. Spec: `docs/specs/2026-12-04-roofs-and-porches.md` section 9.1 and section 14.1 acceptance item 5. Prior rulings: ADR-0056 (surface treatments), ADR-0130 (one registry-aware pattern lookup, owned by the first slice that needs a pattern outside floors: this one), ADR-0237 (paint map), ADR-0226 (provider retire path).

## Facts this plan rests on

- A 3D click on a roof ends with no paint target: `paintTargetForSelection` (`editor/paint/entity-surface.ts`) returns `clear` for any element that is not a wall or a room.
- `PaintPanel` and `ActiveSurfaceEditor` are not mounted in production. The live finish UI is the inspector sections (`editor/plan/wall-finish-section.tsx`, `room-finish-section.tsx`). The roof UI is a new section of the roof inspector.
- No new field, no new `schemaVersion`, and no migration. Schema version 19 revision 1 only rewords the `SurfaceTreatment` description. A pattern treatment's `scale` keeps its meaning: `patternId` is a free string. An unknown id keeps drawing as the flat first color.
- Every builder already writes UVs when `placement()` returns a tiling (floor, wall face, roof plane, gable). A pattern needs only a placement and a map from the provider.
- No harness fixture uses a floor pattern, so drawing floor patterns changes no committed baseline.
- `engine/scene/dispose-object.ts`: a held material does not hold its textures. The provider owns, counts, and frees its pattern textures.
- ADR numbers: 0269 is taken by the gable-wall-notice lane. This lane uses 0270 and 0271; recheck before landing.

## Decisions

A. How a pattern is drawn.

- Each pattern registry entry carries a `motif`: `courses` (running bond: shingles, slate, plank, tile grid), `seams` (standing seam), or `blocks` (parquet).
- A pure core function turns a motif plus colors into deterministic RGBA pixels for one repeat cell, seamless at the edges, no randomness. Core, so that the editor can later draw picker swatches without `engine/`.
- The provider wraps the pixels in a `THREE.DataTexture` with the settings of `decodeImageTexture` (sRGB, repeat wrap, mipmaps, `flipY` false), on a white base with the registry roughness.
- One texture per pattern id plus color hexes, per provider; freed in `dispose()`.
- `placement()` returns `patternTiling(motif, treatment.scale)`, rotation 0. An image still wins over paint.
- Floors draw through the same path (motif required on the shared entry type).
- `core/registries/surface-patterns.ts` holds the shared `SurfacePattern` type, the merged `builtinSurfacePatterns`, and `patternFamilyFor(surfaceKind)`. A test pins ids unique across families.

B. Whole roof versus one plane: the active surface is the scope. The edge-less `roof-plane` ref is the whole roof; the edge ref is one plane.

- A click on a roof that is not selected targets the whole roof. A click on a plane of the selected roof targets that plane. Selecting a roof in the plan targets the whole roof.
- The roof inspector Finish section has an "Applies to" list (Whole roof, Plane 1 to n) that shows and sets the active surface.
- A plane with no finish of its own shows the roof finish and, once overridden, offers "Same as the roof" (`clearSurfacePaint`).
- The rule lives in the click path through `selection.isSelected(element)` and a core `wholeSurfaceOf(ref)`.

C. One `PatternPicker` lists the family for the surface kind (floor patterns for `floor`, roofing for `roof-plane`, nothing else). The roof section offers the color picker and the roofing list, not the installed-texture picker.

D. ADR-0270 (a pattern finish is drawn from a registry motif as a repeating texture; amends ADR-0130; notes the stale ADR-0250 sentence). ADR-0271 (first click on a roof targets the whole roof, a click on the selected roof targets one plane; amends ADR-0056 and ADR-0224). Spec lines about 642-644, 649-651, 859-860, and 66.

## Contract for the pattern code (pull request 1)

All lengths in millimeters. Colors are `Color` from `core/color/color.ts`; the raster writes each color's `srgbHex` as 8-bit sRGB bytes with alpha 255.

```ts
// core/patterns/pattern-motif.ts
export type PatternMotif =
  | {
      kind: 'courses'
      unitWidth: number
      courseHeight: number
      stagger: number
      jointWidth: number
    }
  | { kind: 'seams'; seamSpacing: number; seamWidth: number }
  | { kind: 'blocks'; blockSize: number; slatsPerBlock: number; lineWidth: number }

// core/patterns/pattern-tiling.ts
export interface PatternTiling {
  width: number
  height: number
} // repeat cell, mm
export function motifUnitSize(motif: PatternMotif): number
export function patternTiling(motif: PatternMotif, unitSize: number): PatternTiling

// core/patterns/pattern-raster.ts
export const PATTERN_RASTER_SIZE = 256
export interface PatternRaster {
  readonly size: number
  readonly pixels: Uint8ClampedArray
}
export function rasterPattern(motif: PatternMotif, colors: readonly Color[]): PatternRaster
```

- `rasterPattern` covers exactly one repeat cell in a `size` by `size` square; `pixels` is RGBA, row-major, row 0 at the bottom of the cell (low v), length `size * size * 4`.
- `colors[0]` is the field color. `colors[1]` (if present, else `colors[0]`) is the line color: joints, seams, slat lines.
- `courses`: the repeat cell is `unitWidth` wide and two courses (`2 * courseHeight`) high, at `scale` 1. A horizontal joint `jointWidth` thick runs at the bottom of each course. Vertical joints of `jointWidth` run at unit boundaries; the second course shifts its joints by `stagger * unitWidth` (stagger is a fraction 0 to 1). Pixels map the cell's millimeters proportionally to the 256 square in each axis. A joint starts at its boundary: a horizontal joint fills the bottom `jointWidth` of each course, and a vertical joint fills `[offset, offset + jointWidth)` wrapped modulo the cell width, where `offset` is 0 in the first course and `stagger * unitWidth` in the second.
- `seams`: the cell is `seamSpacing` wide and `seamSpacing` high; one vertical seam `seamWidth` wide at the left edge (u = 0); no horizontal lines.
- `blocks`: the cell is `2 * blockSize` square, four blocks in a checker; each block has `slatsPerBlock` slats separated by line-color lines, horizontal slats in the bottom-left and top-right blocks and vertical slats in the other two. Each slat is `pitch = blockSize / slatsPerBlock` across. A line `lineWidth` thick fills the start of each slat: in a horizontal-slat block it fills `[k * pitch, k * pitch + lineWidth)` of the height within the block, and in a vertical-slat block the same span of the width, for slat `k` from 0. The ends of the slats get no line.
- Seamless: the left column equals what would follow the right column, and the bottom row what would follow the top row (the pattern is periodic in the cell).
- `motifUnitSize(motif)` is the motif's unit size in millimeters: `courseHeight` for `courses` (plank width, tile size, shingle or slate exposure), `seamSpacing` for `seams`, `blockSize` for `blocks`.
- `patternTiling(motif, unitSize)` returns the repeat cell times `unitSize / motifUnitSize(motif)`. If `unitSize` is not a finite number above 0, it returns the cell unchanged.
- A pattern treatment's `scale` is the unit size in millimeters that the surface is drawn at. It is persisted, it wins over the registry as `colors` do, and its meaning is unchanged from released files (floor pickers since v0.3.1 saved 150, 300, and 100). No migration: a meaning change would need a new `schemaVersion` (format spec section 7, ADR-0178) that every released build refuses (ADR-0190).
- `SurfacePattern` has no `scale` field. A picker stores `motifUnitSize(pattern.motif)`. The floor motifs are pinned to the sizes saved projects hold: `plank` course height 150, `tile-grid` 300 by 300 with stagger 0, `parquet` block size 100. Roofing defaults are 140, 200, and 430.

## Cycles

Pull request 1: the pattern path (core and engine).

| #   | Behavior                                                                                                                                                                                                                                                                    | Test file                                                                                 | Production files                                                                         |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 1   | A `courses` motif rasters deterministic pixels: joints in the line color, the second course offset by the stagger, periodic edges                                                                                                                                           | `core/patterns/courses-raster.test.ts`                                                    | `core/patterns/pattern-motif.ts`, `courses-raster.ts`, `pattern-raster.ts`               |
| 2   | A `seams` motif rasters one seam per cell and no cross joints                                                                                                                                                                                                               | `core/patterns/seams-raster.test.ts`                                                      | `seams-raster.ts`, `pattern-raster.ts`                                                   |
| 3   | A `blocks` motif rasters alternating slat directions                                                                                                                                                                                                                        | `core/patterns/blocks-raster.test.ts`                                                     | `blocks-raster.ts`, `pattern-raster.ts`                                                  |
| 4   | `patternTiling` gives the repeat cell in millimeters                                                                                                                                                                                                                        | `core/patterns/pattern-tiling.test.ts`                                                    | `pattern-tiling.ts`                                                                      |
| 5   | The roofing registry seeds `wood-shingles`, `slate`, `standing-seam-metal` with name, colors, scale, roughness, motif                                                                                                                                                       | `core/registries/roofing.test.ts`                                                         | `core/registries/roofing.ts`, `surface-patterns.ts` (type), `core/index.ts`              |
| 5a  | `patternTiling` sizes the cell from a unit size in millimeters (`motifUnitSize` per kind; 0, negative, NaN, Infinity fall back to the cell)                                                                                                                                 | `core/patterns/pattern-tiling.test.ts`                                                    | `pattern-tiling.ts`, `pattern-shape.ts`, `core/index.ts`                                 |
| 5b  | A surface pattern has no `scale` field                                                                                                                                                                                                                                      | `core/registries/roofing.test.ts`                                                         | `surface-patterns.ts`, `roofing.ts`                                                      |
| 6   | Floor patterns carry a name and a motif whose unit size is 150, 300, 100 (the compatibility pin); the picker stores `motifUnitSize`                                                                                                                                         | `core/registries/floor-patterns.test.ts`, retrofit `editor/paint/finish-picker.test.tsx`  | `floor-patterns.ts`, `editor/paint/finish-picker.tsx`                                    |
| 7   | One lookup finds any family's pattern by id; ids unique across families; `patternFamilyFor` maps floor and roof-plane                                                                                                                                                       | `core/registries/surface-patterns.test.ts`                                                | `surface-patterns.ts`, `core/index.ts`                                                   |
| 8   | A pattern treatment draws a repeating texture in its colors with registry roughness; one pattern shares one texture; an unknown id stays a flat tint                                                                                                                        | `engine/materials/pattern-material.test.ts`                                               | `engine/materials/pattern-texture.ts`, `surface-material-provider.ts`                    |
| 9   | A pattern surface gets UVs at the pattern size: floor, roof plane through the whole-roof fallback, and a gable with no finish over a patterned wall (Done-when 2); a floor saved as `patternTreatment('plank', 150, ...)` gets the plank cell, 300 doubles it, 0 falls back | `surface-material-provider.test.ts`, `roof-builder.test.ts`, `roof-gable-builder.test.ts` | `surface-material-provider.ts`                                                           |
| 10  | The provider frees pattern textures on dispose (twice is safe); the scene view counts them                                                                                                                                                                                  | `pattern-texture-lifecycle.test.ts`, `scene-view-resources-counts.test.ts`                | `surface-material-provider.ts`, `scene-resource-counts.ts`, `framed-scene-reconciler.ts` |

Pull request 2: targeting, picker, proof (core, bridge, editor).

| #   | Behavior                                                                                                                                 | Test file                                                   | Production files                                                     |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------- |
| 11  | `wholeSurfaceOf` drops the edge of a `roof-plane` ref; other refs unchanged                                                              | `core/paint/whole-surface.test.ts`                          | `core/paint/whole-surface.ts`, `core/index.ts`                       |
| 12  | A click on an unselected roof targets the whole roof; a click on a plane of the selected roof targets that plane                         | `bridge/react/scene-selection-roof.test.ts`                 | `bridge/react/scene-selection.tsx`                                   |
| 13  | A selected roof keeps a `roof-plane` target of that roof, else takes the whole roof                                                      | `editor/paint/entity-surface.test.ts`                       | `editor/paint/entity-surface.ts`                                     |
| 14  | `PatternPicker` lists the family of its surface and dispatches `assignSurfaceTreatment`; nothing for a kind with no family               | `editor/paint/pattern-picker.test.tsx` + story              | `pattern-picker.tsx`, `finish-picker.tsx`, `room-finish-section.tsx` |
| 15  | Roof inspector Finish section with "Applies to"; shingles on Whole roof writes the edge-less key with `scale` 140 (the shingle exposure) | `editor/elements/roof/roof-finish-section.test.tsx` + story | `roof-finish-section.tsx`, `roof-inspector.tsx`                      |
| 16  | A plane with no finish shows the roof finish; "Same as the roof" clears an override                                                      | same                                                        | `roof-finish-section.tsx`                                            |

Proof commits (`test:`): cross-layer `bridge/react/roof-finish-acceptance.test.ts` (click, shingles, slate, encode, decode, rebuild); decode the v19 fixture and assert the plank floor draws 150 mm courses; journey `e2e/tests/journeys/finish-a-roof.spec.ts` plus `e2e/journey-coverage.json`; scene baseline `&scene=gable-roof&paint=roof-finishes` (darwin and linux). Docs commit: ADR-0270 (with a section: a pattern treatment's `scale` is the motif unit size in millimeters, per-motif reference dimension, multiplier-plus-migration and registry-only options rejected, no new `schemaVersion`, and version 19 revision 1 for the reworded description), ADR-0271, spec lines, the unit sentence near format spec line 249, the doc comments at `core/model/paint.ts:32-34` and `surface-patterns.ts`, amendment notes.

## Follow-up issues

1. Roofing image textures (`tiled-image` entries, pack surface-family tag, texture picker in the roof section, library apply for roofs).
2. Porch roof and porch part finishes from the inspector.
3. Gable-end wall own finish, roof trim, chimney finishes from the inspector.
4. Highlight the active roof plane; name planes by compass side.
5. Pattern swatch previews in pickers.
6. Relief and metalness for patterns.
7. Check roofing colors and dimensions against period sources.
8. A pattern texture cache that outlives a provider, if a profile shows the cost.

## Registry values (first guesses)

- `wood-shingles` "Wood shingles": unit 150 mm, 140 mm exposure, stagger 0.5, joint 6 mm, roughness 0.85, weathered browns.
- `slate` "Slate": unit 250 mm, 200 mm exposure, stagger 0.5, joint 4 mm, roughness 0.5, blue-grays.
- `standing-seam-metal` "Standing-seam metal": seam spacing 430 mm, seam 25 mm, roughness 0.35, painted gray, no metalness.
