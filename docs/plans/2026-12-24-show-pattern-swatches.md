# Show Pattern Swatches Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review` with `pnpm green:proof --commit HEAD` in the background, then `/refactor` or an empty marker commit.

**Goal:** Every pattern in a finish picker shows a small picture of itself, drawn by the code that draws the 3D pattern (issue #1618). The floor patterns gain a narrow strip wood floor (issue #1652).

**Architecture:** `core/patterns/` draws the pixels of a swatch from the line test of a motif, the test that the 3D texture already reads. `editor/paint/pattern-swatch.tsx` copies the pixels to a canvas. `PatternPicker` puts one swatch in each choice, so every surface with a pattern family has them. The strip floor is one registry entry.

**Tech Stack:** TypeScript, Vitest, React, Storybook, Playwright (pictures).

**Design:** `docs/knowledge/decisions/ADR-0299-a-pattern-swatch-shows-a-whole-repeat-in-the-pixels-of-the-3d-pattern.md`. Read it first; "decision N" below means its numbered decisions.

## Global Constraints

- `core/` imports no React and no Three.js. `editor/` does not import `engine/`.
- No schema change and no revision: `patternId` is a free string, and no stored field changes.
- No stored project changes, and the values of the entries `plank`, `tile-grid`, `parquet`, `wood-shingles`, `slate`, and `standing-seam-metal` stay as they are.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers. A component file exports components only (`react-refresh/only-export-components`).
- Editor CSS uses tokens for colors, radii, and font sizes (`editor/design-system/css-literal-guard.test.ts`).
- No em-dashes in new text; US spelling; no names of other planner products; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no milestone tags, no trailers. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Lane rules: commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand; never run `git stash`; node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`).
- `refactor:` commits never edit test bodies. A test fix from review lands as `test:`. Stories and test support files are test assets, so they land in the RED commit.
- ADR number: only ADR-0299. If a second record seems needed, stop and report.

## Facts this plan rests on (checked on this branch, 2026-12-24)

- `PatternPicker` (`editor/paint/pattern-picker.tsx`) is the only pattern picker. `RoomFinishSection` mounts it for the floor and `RoofFinishSection` for a roof, a plane, and the deck. It lists `patternFamilyFor(surface.kind)` and renders nothing without a family. Ceilings, chimney stacks, and walls have no pattern family today, so they have nothing to draw a swatch of. They get swatches when their family exists and their section mounts the picker.
- `rasterPattern(motif, colors)` samples the center of each pixel. The plank's end joint (2 mm of a 1200 mm cell, 4.7 mm for each pixel) is on no pixel center, so the 3D view does not draw it. Checked by running the line tests: 1024 line pixels today, all of them in the long joints. The other five entries give the same pixels with and without a least width of one pixel, and so does a 900 mm strip.
- Issue #1652 says the plan shows narrow boards. The plan does not draw any pattern: `useSurfacePaintLayer` and `draw-surface-paint.ts` fill with `surfaceTintHex`, the first color. The strip floor is a flat wood color on the plan, like the plank.
- jsdom has no 2D context: `getContext('2d')` gives a null-like value and prints "Not implemented" to the console. It has no `ImageData` constructor either.
- `resolveHarnessPaint` is at the complexity limit of 10, and `app/harness-environment.ts` is at the limit of 300 lines without blank lines and comments. One more branch in the first, or one import and one spread in the second, fails lint.
- `RoofFinishSection` passes on `shownTreatment`, so a plane without its own finish shows the finish of the roof.

The scale rule was tried on the six entries, the strip, and the cladding entries that ADR-0296 plans, at 96 by 64 CSS pixels. Height is the height of the picture in millimeters.

| Pattern               | Height | Unit on the swatch (CSS px) | Pattern             | Height | Unit on the swatch (CSS px) |
| --------------------- | ------ | --------------------------- | ------------------- | ------ | --------------------------- |
| `plank`               | 800    | 12                          | clapboard           | 320    | 23                          |
| `wood-strip`          | 600    | 6                           | board and batten    | 320    | 51                          |
| `tile-grid`           | 600    | 32                          | coursed stone       | 700    | 32                          |
| `parquet`             | 320    | 20                          | brick, running bond | 320    | 14                          |
| `wood-shingles`       | 320    | 28                          | brick, common bond  | 474    | 9                           |
| `slate`               | 400    | 32                          | brick, English bond | 320    | 14                          |
| `standing-seam-metal` | 430    | 64                          | brick, Flemish bond | 320    | 14                          |

All of them were readable, and the bonds could be told apart. The common bond shows its header course.

## Review Focus

1. A repeat is the whole cell, not the motif formula carried on: the third course of a `courses` motif with a stagger of 0.25 starts again at 0, as on the 3D texture (Cycle 2).
2. Row 0 of the 3D raster is the bottom of the cell, and row 0 of a canvas is the top. The swatch must not be upside down (Cycle 2).
3. The pixels of every entry but the plank stay equal, byte for byte, so no roof picture moves (Cycle 1).
4. The name of each radio button stays the pattern name alone. The journeys find it with `exact: true` (Cycle 5).
5. A stored pattern with an empty color list must not throw (Cycle 6).

---

## Part A: the pixels (core)

### Cycle 1: a joint thinner than a pixel is still drawn

- **Behavior:** in `rasterPattern`, a line thinner than one pixel is drawn one pixel wide, separately across and up. A line of one pixel or more is drawn as before.
- **Kind:** red-green-blue. Hard.
- **Test file:** `core/patterns/thin-lines-raster.test.ts` (new).
- **Public signatures:** `rasterPattern(motif: PatternMotif, colors: readonly Color[]): PatternRaster` (unchanged; `size` is 256 and row 0 is the bottom of the cell). Helpers: `pixelAt`, `colorBytes`, `indices`, `FIELD`, `LINE` in `core/patterns/pattern-raster-test-support.ts`.
- **RED cases:**
  1. `courses`, unit 1200, course 150, stagger 0.5, joint 2: in row 64 the only line column is 0, and in row 192 it is 128. In column 64 the line rows are 0, 1, 128, 129 (the long joint keeps its width).
  2. `courses`, unit 256, course 1280, stagger 0.5, joint 2: in column 64 the line rows are 0 and 128. In row 64 the line columns are 0 and 1, and in row 192 they are 128 and 129.
  3. `seams`, spacing 2560, seam 5: the only line column of every row is 0.
  4. `blocks`, block 1280, 2 slats, line 2: in column 0 the line rows of the lower half are 0 and 64. In row 0 the line columns of the right half are 128 and 192.
  5. The built-in `plank` drawn in `FIELD` and `LINE`: rows 64 and 192 each hold one line pixel.
- **Sweeps and fixtures in the same step:** none. `courses-raster.test.ts`, `seams-raster.test.ts`, `blocks-raster.test.ts`, and `engine/materials/pattern-material.test.ts` must stay green without an edit; they pin the patterns that do not change.
- **Implementer may touch:** `core/patterns/pattern-motif.ts`, `pattern-shape.ts`, `pattern-raster.ts`, `courses-raster.ts`, `seams-raster.ts`, `blocks-raster.ts`.
- **GREEN approach:** the shape gives a function in place of the ready line test: `lineTest(leastLine: PatternCell): CellLineTest`, with `leastLine` in millimeters across and up. Each motif takes the larger of its own line and `leastLine.height` for a horizontal line, or `leastLine.width` for a vertical line. `rasterPattern` passes the size of one pixel. `CellLineTest` keeps its meaning.
- **Commits:** `test: draw the end joints of a long board in a pattern texture`, `fix: draw a pattern line thinner than one pixel one pixel wide`.
- [ ] RED, GREEN, BLUE

### Cycle 2: a swatch repeats the cell with the first row at the top

- **Behavior:** `rasterPatternSwatch` draws a motif at a size in pixels, repeated from its bottom left corner, 320 mm high.
- **Kind:** red-green-blue. Hard.
- **Test file:** `core/patterns/pattern-swatch.test.ts` (new).
- **Public signatures** (exported from the core barrel; the test imports them from `../index` once to pin that):

  ```ts
  // core/patterns/pattern-swatch.ts
  export interface PatternSwatchSize {
    /** Pixels. */
    readonly width: number
    readonly height: number
  }

  /** RGBA bytes, row-major, row 0 at the top, as a canvas takes them. */
  export interface PatternSwatchRaster extends PatternSwatchSize {
    readonly pixels: Uint8ClampedArray
  }

  export function rasterPatternSwatch(
    motif: PatternMotif,
    colors: readonly Color[],
    size: PatternSwatchSize,
  ): PatternSwatchRaster
  ```

  `colors[0]` is the field and `colors[1]`, or `colors[0]` without it, is the line, as in `rasterPattern`.

- **RED cases**, at 96 by 64 pixels (5 mm for each pixel), with `courses`, unit 100, course 80, stagger 0.25, joint 10:
  1. The result has the asked width and height, `96 * 64 * 4` bytes, and every alpha is 255.
  2. In column 12 the line rows are 14, 15, 30, 31, 46, 47, 62, 63: each joint lies along the bottom of its course.
  3. In row 55 (first course) the line columns are 0, 1, 20, 21, 40, 41, 60, 61, 80, 81. In row 39 (second) they are 5, 6, 25, 26, 45, 46, 65, 66, 85, 86. Row 23 (third) equals row 55, and row 7 equals row 39.
  4. With joint 1 every line is one pixel wide: column 12 has the rows 15, 31, 47, 63, and row 55 the columns 0, 20, 40, 60, 80. At 192 by 128 pixels the same lines are two pixels wide.
  5. One color gives a plain picture in that color. No color throws `/at least one color/`.
- **Sweeps and fixtures in the same step:** none. `pixelAt` takes a square `PatternRaster`; write a local reader for `width` in the new test.
- **Implementer may touch:** `core/patterns/pattern-swatch.ts` (new), `core/patterns/pattern-raster.ts` (share the fill loop and the colors, no copy), an optional new module beside them for that shared loop, `core/index.ts` (the export only).
- **GREEN approach:** the height is a constant 320 mm. For each pixel take its center in millimeters from the bottom left, reduce it by the cell in both directions, and call `lineTest` with a least line of 1/64 of the height in both directions.
- **Commits:** `test: draw a pattern as a small picture with its repeats`, `feat: draw a pattern as a small picture with its repeats`.
- [ ] RED, GREEN, BLUE

### Cycle 3: a large repeat fits its swatch and stays readable

- **Behavior:** decision 3. The height of the picture in millimeters is `min(max(320, cell height, cell width * size.height / size.width), 12 * unit size)`.
- **Kind:** red-green-blue. Hard.
- **Test files:** `core/patterns/pattern-swatch-scale.test.ts` (new) and `core/patterns/pattern-swatch-registries.test.ts` (new).
- **Public signatures:** `rasterPatternSwatch` as in Cycle 2; `builtinFloorPatterns`, `builtinRoofingPatterns`, `builtinSurfacePatterns` (`Registry<SurfacePattern>`, entries under `.entries`).
- **RED cases**, at 96 by 64 pixels:
  1. High cell: `courses`, unit 300, course 480, stagger 0.5, joint 20 is drawn 960 mm high. The line rows of column 5 are 31 and 63.
  2. Wide cell: `courses`, unit 1200, course 150, stagger 0.5, joint 2 is drawn 800 mm high. The line rows of column 20 are 3, 15, 27, 39, 51, 63. The only line column of row 57 is 0, and of row 45 it is 48.
  3. The limit wins over the whole repeat: `courses`, unit 6000, course 40, stagger 0.5, joint 2 is drawn 480 mm high. Column 48 has 12 line rows and none of them touch.
  4. A small pattern is enlarged: `courses`, unit 10, course 10, stagger 0, joint 1 is drawn 120 mm high. Column 3 has 12 line rows and none of them touch.
  5. The number of pixels does not change the scale: case 2 at 192 by 128 has the line rows 6, 7, 30, 31, 54, 55, 78, 79, 102, 103, 126, 127 in column 40.
  6. Registry sweep over every entry of `builtinSurfacePatterns` with more than one color, at 192 by 128: between 2 and 40 percent of the pixels are in the line color.
  7. Family sweep: in one family no two entries give equal pixels when all are drawn in the same two colors.
- **Sweeps and fixtures in the same step:** none.
- **Implementer may touch:** `core/patterns/pattern-swatch.ts`.
- **GREEN approach:** one named function for the height, from the cell and the unit size of `patternShape`. The numbers 320, 12, and 64 are named constants, each with one line on why.
- **Commits:** `test: fit a large repeat into a pattern swatch`, `feat: scale a pattern swatch to show a whole repeat`.
- [ ] RED, GREEN, BLUE

## Part B: the picker (editor)

### Cycle 4: a swatch paints the pattern on a canvas

- **Behavior:** `PatternSwatch` paints `rasterPatternSwatch(motif, colors, { width: 192, height: 128 })` on a canvas of that size before the first frame shows, and paints again when the motif or the colors change.
- **Kind:** red-green-blue.
- **Test files:** `editor/paint/pattern-swatch.test.tsx` (new), `editor/paint/pattern-swatch-test-support.ts` (new), `editor/paint/pattern-swatch.stories.tsx` (new).
- **Public signatures:**

  ```tsx
  // editor/paint/pattern-swatch.tsx
  export interface PatternSwatchProps {
    motif: PatternMotif
    colors: readonly Color[]
  }
  export function PatternSwatch(props: PatternSwatchProps): ReactElement
  ```

  It renders one `<canvas class="pattern-swatch" aria-hidden="true">`. It uses the context calls `createImageData(width, height)` and `putImageData(image, 0, 0)` and no `ImageData` constructor.

- **Test support** (written by the test author): `recordSwatchPaints(): SwatchPaint[]` with `SwatchPaint = { canvas: HTMLCanvasElement; pixels: Uint8ClampedArray }`. It replaces `HTMLCanvasElement.prototype.getContext` by a stand-in whose `createImageData` gives `{ width, height, data }` and whose `putImageData` records a copy of the data with the canvas. Cycles 5 and 6 use it.
- **RED cases:**
  1. One paint, on a canvas 192 wide and 128 high, equal to `rasterPatternSwatch(motif, colors, { width: 192, height: 128 }).pixels`.
  2. New colors give one more paint, in the new colors. So does a new motif.
  3. A render with the same motif and colors objects gives no further paint.
  4. With `getContext` giving `null` the component renders and does not throw.
  5. The canvas has no role in the accessibility tree.
- **Story:** title `Editor/PatternSwatch`, story `EveryBuiltInPattern`: each entry of `builtinSurfacePatterns` in its own colors, with its name, in a grid like the picker's. It loops over the registry, so later entries join it. The story coverage guard needs this file.
- **Sweeps and fixtures in the same step:** none.
- **Implementer may touch:** `editor/paint/pattern-swatch.tsx` (new), `editor/paint/pattern-swatch.css` (new).
- **GREEN approach:** a layout effect with the motif and the colors as dependencies. CSS: block, full width, `aspect-ratio: 3 / 2`, and the border and radius of `.texture-swatch__image` (`1px solid var(--color-border)`, `var(--radius-sm)`).
- **Commits:** `test: paint a pattern swatch on a canvas`, `feat: paint a pattern swatch on a canvas`.
- [ ] RED, GREEN, BLUE

### Cycle 5: each choice of the pattern picker shows its swatch

- **Behavior:** every choice in `PatternPicker` holds a swatch above its radio button and name, in the registry colors of the entry.
- **Kind:** red-green-blue.
- **Test file:** `editor/paint/pattern-picker-swatches.test.tsx` (new).
- **Public signatures:** `PatternPicker({ surface, patternId, dispatch })`, unchanged in this cycle. `patternFamilyFor(kind)`.
- **RED cases:**
  1. For the surface kinds `floor`, `roof-plane`, and `roof-deck`: the label of each entry of `patternFamilyFor(kind)` holds one canvas, painted with the pixels of that entry's motif and registry colors. The cases loop over the family and name no entry.
  2. The accessible name of each radio button is the pattern name and nothing more.
  3. A click on the swatch dispatches the same command as a click on the radio button (one `paint/assign` with the pattern).
  4. A surface kind with no family renders no canvas.
- **Sweeps and fixtures in the same step:** none. `pattern-picker.test.tsx`, its stories, and the journey `finish-a-roof` keep passing as they are.
- **Implementer may touch:** `editor/paint/pattern-picker.tsx`, `editor/paint/pattern-picker.css` (new).
- **GREEN approach:** a small component for one choice. The fieldset, its legend, and the radio buttons stay, since the "Finish" and "Image texture" groups beside it look like that. Inside the fieldset the choices stand in a grid, `repeat(auto-fill, minmax(5rem, 1fr))` with a gap of `var(--space-2)`. That gives two columns in the inspector at its default width of 15rem, and more when the panel is wider. Each label is the swatch over the radio button and the name, and a long name wraps. The swatch of the checked choice has the ring of the texture swatches in the library: `border-color: var(--color-indicator)` and `box-shadow: 0 0 0 2px var(--color-indicator)`, through `:has(input:checked)`. The radio button carries the choice where shadows are off.
- **Commits:** `test: show a swatch for each pattern in the pattern picker`, `feat: show a swatch for each pattern in the pattern picker`.
- [ ] RED, GREEN, BLUE

### Cycle 6: the chosen pattern shows the colors of the surface

- **Behavior:** decision 5. The picker takes the treatment of the surface, as `ColorPicker` and `TexturePicker` do. The chosen entry is drawn in the stored colors and the others in their registry colors.
- **Kind:** red-green-blue.
- **Test files:** `editor/paint/pattern-picker-swatches.test.tsx` (more cases) and `editor/elements/roof/roof-finish-section-pattern-swatches.test.tsx` (new).
- **Public signatures:**

  ```ts
  export interface PatternPickerProps {
    surface: SurfaceRef
    /** The finish the surface shows now. */
    treatment: SurfaceTreatment | undefined
    dispatch: (command: ProjectCommand) => void
  }
  ```

  `patternId` is removed. `patternTreatment(patternId, scale, colors): SurfaceTreatment` builds the fixtures.

- **RED cases:**
  1. Slate stored with two other colors: "Slate" is checked and its swatch is painted in the stored colors. The other swatches keep their registry colors.
  2. Slate stored with no colors: its swatch is in the registry colors and nothing throws.
  3. A solid finish, no finish, and a pattern id the family does not hold: no choice is checked and every swatch is in its registry colors.
  4. New stored colors paint the chosen swatch again.
  5. In `RoofFinishSection`, a plane without its own finish on a roof with recolored slate shows the slate swatch in the colors of the roof.
- **Sweeps and fixtures in the same step:** `editor/paint/pattern-picker.test.tsx` and `editor/paint/pattern-picker.stories.tsx` pass `treatment` in place of `patternId` (eight renders, two stories). Add the story `RoofPlaneInStoredColors` to the stories.
- **Implementer may touch:** `editor/paint/pattern-picker.tsx`, and the picker's line and the unused `patternId` constant in `editor/plan/room-finish-section.tsx` and `editor/elements/roof/roof-finish-section.tsx`.
- **GREEN approach:** read the stored pattern from the treatment once. One function gives the colors of an entry: the stored ones when the entry is chosen and the list is not empty, else the registry ones. Keep both arrays by reference, so that Cycle 4 does not paint again for nothing.
- **Commits:** `test: draw the chosen pattern in the colors of the surface`, `feat: draw the chosen pattern in the colors of the surface`.
- [ ] RED, GREEN, BLUE

## Part C: the strip wood floor

### Cycle 7: a floor can be finished in strip wood

- **Behavior:** the floor patterns hold `wood-strip`, "Wood strip", right after the plank.
- **Kind:** red-green-blue.
- **Test file:** `core/registries/floor-patterns.test.ts`.
- **Public signatures:** `builtinFloorPatterns`, `getEntry(registry, id)`, `motifUnitSize(motif)`.
- **RED cases:**
  1. The ids in order are `plank`, `wood-strip`, `tile-grid`, `parquet`.
  2. The entry has the name "Wood strip" and the motif `{ kind: 'courses', unitWidth: 900, courseHeight: 57, stagger: 0.5, jointWidth: 2 }`, and `motifUnitSize` gives 57.
  3. It has two colors, both different from the plank's, and a roughness above 0 and at most 1.
  4. The motifs of the plank, the tile grid, and the parquet equal their full present values (`toEqual`).
- **Sweeps and fixtures in the same step:** `SEED_IDS` in the same file. The picker tests and the sweeps of Cycle 3 read the registry and need no edit. `surface-patterns.test.ts` counts from the registries and needs none.
- **Implementer may touch:** `core/registries/floor-patterns.ts`.
- **GREEN approach:** one entry: `hexes: ['#b98a4e', '#6e4c2a']`, `roughness: 0.55`, with the comment "Oak strip flooring; a strip is 2-1/4 inches (57 mm) wide." The registry version stays 1, as an added entry has not raised the version of this registry or the roofing one.
- **Commits:** `test: offer a narrow strip wood floor`, `feat: add a narrow strip wood floor pattern`.
- [ ] RED, GREEN, BLUE

### Cycle 8: the 3D view draws boards 57 mm wide

- **Behavior:** a floor finished as the picker stores it is laid in the 3D view in courses of 57 mm, with the pixels of the registry entry.
- **Kind:** pin: one `test:` commit that passes at once, no product code.
- **Test file:** `engine/materials/strip-wood-floor.test.ts` (new), on the model of `saved-plank-floor.test.ts`.
- **Public signatures:** `treatmentForPattern(pattern)`, `surfaceKey(ref)`, `new PhysicalMaterialProvider({ paint })` with `.placement('top', ref)` and `.material('top', ref)`.
- **Cases:** the tile size is `{ width: 900, height: 114 }`; the map of the material holds `rasterPattern(motif, colors).pixels`.
- **Commit:** `test: pin the board width of a strip wood floor in the 3D view`.
- [ ] Pin

### Cycle 9: the render harness can finish its floor in any pattern

- **Behavior:** `?paint=floor-pattern:<id>` finishes the harness floor in that built-in pattern, as the picker would. The picture of the strip floor needs it, with the view of Cycle 10.
- **Kind:** red-green-blue.
- **Test file:** `app/harness-paint-floor-pattern.test.ts` (new; `harness-paint.test.ts` is over 300 lines).
- **Public signature:** `resolveHarnessPaint(paintParam: string | null): Record<string, SurfaceTreatment> | undefined`.
- **RED cases:** `floor-pattern:wood-strip` gives one entry, under `surfaceKey({ kind: 'floor', floorId: 'demo' })`, equal to `treatmentForPattern` of the entry; `floor-pattern:plank` gives the plank; `floor-pattern:`, an unknown id, and `slate` (a roofing pattern) give `undefined`.
- **Sweeps and fixtures in the same step:** none. `harness-paint.test.ts` and `harness-paint-story-joint.test.ts` pin the present values and stay green without an edit.
- **Implementer may touch:** `app/harness-paint.ts` (with the doc comment of `resolveHarnessPaint`; the file has 249 lines).
- **GREEN approach:** do not add a branch to `resolveHarnessPaint` (complexity limit). Put the prefixed forms (`tiled-image:`, `story-joint-painted:`, `exterior:`, and the new `floor-pattern:`) in one table from prefix to a function of the rest of the value, beside `NAMED_PAINT_STORES`. Look the prefix up once: it is the text up to and including the first colon. The present results stay the same. `floor-pattern:` looks the id up in `builtinFloorPatterns`.
- **Commits:** `test: finish the harness floor in a built-in pattern`, `feat: finish the harness floor in a built-in pattern`.
- [ ] RED, GREEN, BLUE

### Cycle 10: the render harness can look at a floor from close by

- **Behavior:** `?scene=floor-pattern-close` shows the floor of the `image-textures` room from 150 mm above it. In the view of `image-textures-interior` the joints of a strip floor fade almost to nothing, so that view cannot guard them.
- **Kind:** red-green-blue.
- **Test file:** `app/harness-environment-image-textures.test.ts` (more cases; it holds the helper for the bounds of the room).
- **Public signatures:** `harnessEnvironmentState(name)`, `resolveHarnessScene(sceneParam)`.
- **RED cases:**
  1. `floor-pattern-close` resolves to the `image-textures` scene, at the site and instant of `image-textures-interior`, with `realistic: true`.
  2. The camera is inside the room, at most 200 mm above the floor, and its target is a point of the floor inside the room.
  3. The camera looks steeply down but not exactly vertical: the horizontal distance from the camera to the target is above 0 and at most a quarter of the camera height.
  4. An end joint of the strip is in the frame: the `x` of the target is a multiple of the `unitWidth` of `wood-strip`, and the frame is at least one repeat cell (two courses) high at the target, at 75 degrees.
- **Sweeps and fixtures in the same step:** none. The test that no state shares a name with a geometry scene reads the list and needs no edit.
- **Implementer may touch:** `app/harness-environment-image-textures.ts` (new) and `app/harness-environment.ts`.
- **GREEN approach:** `app/harness-environment.ts` has no line left for an import and a spread, so the new module takes over the other two states of the same scene. `imageTexturesEnvironmentStates(site, observedAt)`, on the model of `chimneyBreastEnvironmentStates`, returns `image-textures-interior`, `image-textures-exterior-close`, and `floor-pattern-close`. The poses and comments of the first two move with no change of value, and the present cases of the test file pin them. The new pose: position `{ x: 3600, y: 150, z: -2000 }`, target `{ x: 3600, y: 0, z: -2024 }`, near 50, far 40000. A floor texture starts at the plan origin, so every second course has an end joint at x 3600. The frame then shows about 350 by 240 mm of floor, clear of the walls.
- **Commits:** `test: look at the harness floor from close by`, `feat: look at the harness floor from close by`.
- [ ] RED, GREEN, BLUE

## Decisions taken as defaults

1. A swatch shows the colors that choosing the entry gives, not the present colors of the surface on every entry (decision 5).
2. The least line width also reaches the 3D view, so saved plank floors gain their end joints there. Their data does not change, but their look does, and #1652 asks that a saved plan be unchanged. The alternative is to use the least width in the swatch only: saved floors then look as before, but the plank swatch shows board ends that the 3D view does not draw, against #1618, which asks that the two match. The coordinator puts this to the owner and records the answer on #1652 before the merge. Cycle 1 can go ahead on the default. If the owner chooses the other way, `rasterPattern` passes a least size of 0, and the Cycle 1 tests, decision 2 and the first consequence of ADR-0299, and the dated note in ADR-0270 change with it. The other cycles stay as they are.
3. Swatches have no common scale and carry no size text (decision 4).
4. The radio buttons stay visible under the swatches, like the groups beside them.
5. The name is "Wood strip", beside "Wood plank". The id `wood-strip` leaves room for a strip in another material.
6. The strip is 57 mm wide and 900 mm long. The width is the common 2-1/4 inch strip. The length is a drawing choice, shorter than the plank's 1200.

## Left out

- Patterns drawn on the 2D plan. No pattern is drawn there today. A 57 mm board is one or two pixels wide at the scale of a whole house, so it needs its own rule for small scales. The coordinator files an issue and says so on #1652.
- Boards of random length, which need a motif of their own.
- The picture of an installed texture in the finish section (#1309).
- "Plain color", and a color pick that keeps the pattern (#1408). The stored colors of Cycle 6 already follow such a pick.

## Other lanes that touch the same code

- Room finishes (#1560) edits `PATTERN_LEGENDS`, `patternFamilyFor`, and the picker's call in `room-finish-section.tsx`. Whoever lands second keeps both edits. A `room-floor` surface then has swatches with no more work.
- Cladding (#1408, #1410) adds motif kinds and `CladdingPattern`. Each new kind gives a `lineTest(leastLine)` as in Cycle 1. The sweeps of Cycle 3 need the cladding registry added to the family sweep. "Plain color" has no motif, so #1408 decides what stands in its place.
- ADR-0296 also adds a dated note at the end of ADR-0270. Keep both notes.

## After the cycles (coordinator)

Story baselines (linux only, from `.github/workflows/refresh-story-baselines.yml`):

- Expected to move: `editor-patternpicker--floor`, `editor-patternpicker--roof-plane`, `editor-elements-roominspector--default`, `editor-elements-rooffinishsection--default`, `editor-elements-rooffinishsection--plane-with-its-own-finish`, and `editor-elements-roofinspector--*` (`gable`, `hip`, `mansard`, `mansard-with-deck`, `plate-below-the-wall-height`).
- New: `editor-patternswatch--every-built-in-pattern`, `editor-patternpicker--roof-plane-in-stored-colors`.
- Expected not to move: `editor-roomfinishsection--default`, which ends on the ceiling and so shows no pattern picker, and the two gutter lining pictures of the roof finish section, since a lining has no pattern family. Explain any other picture that moves before it is committed.

Scene baselines:

- New: `scene-wood-strip-floor-webgl.png` in `e2e/tests/scene-visual-regression.spec.ts`, with the query `&scene=floor-pattern-close&paint=floor-pattern:wood-strip`, on darwin and linux. It takes its own tolerance, a threshold of 0.1 and at most 1 percent of the pixels, as in `scene-image-textures.spec.ts`. `SHELL_TOLERANCE` would pass a plank floor or a flat color.
- Check once on darwin that the picture fails with `floor-pattern:plank` in the query, then put the query back. By a calculation with the light of the present interior picture, about 3 percent of the pixels differ from a plank floor and about 2 percent from a flat color. At a height of 250 mm the plank comes to little more than 1 percent, so the camera stands lower. If the check does not fail, move the camera closer; do not loosen the tolerance.
- The end joints are too faint for this tolerance. Cycles 1 and 8 pin them.
- Expected not to move: `scene-hip-roof-finishes-webgl` and every other scene. No present scene has a plank floor.
- darwin: on the development Mac, one playwright run at a time, after `pnpm build`. linux: `.github/workflows/refresh-scene-baselines.yml`.

Browser journey: `e2e/tests/journeys/finish-a-floor-in-strip-wood.spec.ts` with a row in `e2e/journey-coverage.json`. In a story with one room, select the room, see a painted canvas in each floor pattern choice, choose "Wood strip" by a click on its swatch, see it checked, and see it still checked after a reload. Run the present journey `finish-a-roof` too.

By hand in the running app: the picker at the narrowest inspector width, in the dark theme, and in the Arris design language.

Commits: `test(e2e): show the pattern swatches and the strip wood floor in the pictures`, `test(e2e): finish a floor in strip wood`. A last `docs:` commit adds the new modules to `sourceFiles` of ADR-0299. Then the full check chain and `pnpm rgb:audit`.
