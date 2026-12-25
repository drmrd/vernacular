# Add Brick Bonds, Draw Them in 3D, and Finish a Chimney Stack in Masonry: Implementation Plan

Each cycle runs as red-green-blue: a failing test, the least code that passes it, then a review with a green proof of the commit and a refactor commit (or an empty marker commit). A pin is one `test:` commit that passes at once and needs no product code. The test author sees only the public signatures of this plan.

**Goal:** the cladding picker offers running, common, English, Flemish, and stack bond, laid out as the masonry trade describes them, at the US modular brick size (#1410). The 3D view draws their courses level around a building, and pictures guard that (#1411). A chimney stack can be finished in brick, stone, or stucco, with its mortar color and course height (#1697).

**Design:** ADR-0296 and the section "Exterior wall types and cladding finishes" of `docs/specs/2026-06-29-finishes-system.md`, steps 5, 9, and 11 of its build order. Read "The cladding registry" (the `bond` motif and the table of the five entries), "Colors and size on a clad face", and the rows on chimney stacks before the first cycle. "The spec" below means that section. The spec holds every decision this plan needs, so this plan writes no decision record and the number ADR-0312 stays free.

**Architecture:** a bond is a fourth cladding motif in `core/patterns/`: a list of courses, each a list of stretchers and headers with a shift. One function gives the bricks of a course, and the cell, the line test, and the tests against the masonry sources all read it. The five entries join the cladding registry in `core/registries/`, so the swatches, the picker, the Mortar control, the size field, and the 3D materials serve them with no change of their own. A chimney stack gets a pattern family, the claddings that are not wood, and its Finish section gains the picker and the cladding values that the Outside controls of a wall already have. The render harness gains paint stores and three camera states for the pictures.

**Tech stack:** TypeScript, React, Vitest, Storybook, Three.js in `engine/` tests only. Playwright only after the cycles.

Cycles 1 to 4 are #1410 and the unit-level part of #1411. Cycles 5 to 7 are #1697. Cycles 8 to 10 prepare the pictures of #1411.

## Global constraints

- `core/` imports no React and no Three.js; `editor/` does not import `engine/`. Every stored change goes through `dispatch(command)`.
- ESLint: 40-line functions, 300-line files, 3 parameters, complexity 10, no magic numbers, no nested ternary. A component file exports components only.
- No schema revision. A bond is a `pattern` treatment with a new id, under keys that exist when this branch starts. Never edit a published schema folder.
- `CLADDING_PATTERN_REGISTRY_VERSION` stays 1: no release has the registry yet, and an added entry has not raised the version of the floor or the roofing registry.
- This plan adds no component file. If a refactor splits one out, it needs a story beside it or an entry in `scripts/story-coverage/uncovered-components.ts`.
- Test cases that check a bond name their source in the case title or in a comment above the case: "BIA Technical Note 30" or "BIA Technical Note 10" (see "Masonry sources").
- US spelling, no em-dashes, invented buildings only, no names of other planner products.
- `refactor:` commits never edit test bodies. No commit has a trailer. Never use `git stash`.

## Order with the other branches

This branch is built on a branch that holds all of these. Check each one before cycle 1, and stop if one is missing. If the group branch has another name, use it.

| Branch                                  | What this plan uses from it                                                                                                                                                                                                                                                                                                                                                          |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `feat/show-pattern-swatches`            | All cycles. `PatternCell`, `CellLineTest`, `LeastLine`, `patternShape(motif)` with `lineTest(leastLine)`, `rasterPatternSwatch`, `core/patterns/pattern-raster-test-support.ts`, the registry sweeps in `core/patterns/pattern-swatch-registries.test.ts`, the prefix table in `app/harness-paint.ts` (its cycle 9), and `app/harness-environment-image-textures.ts` (its cycle 10). |
| `feat/draw-the-outdoor-faces-of-a-wall` | `outdoorFaces(geometry)`, `OutdoorFace`, `exteriorRegionRef(wallId, side)`, the `story-exterior` ref, and the drawing of a story's cladding on every outdoor face and on a gable with no finish of its own.                                                                                                                                                                          |
| `feat/clad-an-exterior-wall`            | Cycles 1 to 7 at least. The motifs `plain`, `laps`, `battens`; `CladdingMaterial`, `CladdingPattern`, `builtinCladdingPatterns` with five entries; `patternFamilyFor(surface)`; "Plain color" and `patternInColor`; `PatternPicker({ surface, treatment, dispatch })`; `CladdingValues`; the schema revision with the two cladding keys; the Outside controls of a wall.             |

Three more branches touch the same code:

- The stone sills (ADR-0310) read `material` of a cladding entry. A bond has `material: 'brick'`, so they need no edit.
- The interior wall finishes (ADR-0314) give the whole side of a wall a family of its own in `patternFamilyFor`. Whoever lands second keeps both rows.
- `feat/finish-a-porch-from-the-inspector` adds porch kinds to `patternFamilyFor` and `PATTERN_LEGENDS`. Cycle 5 adds the `chimney` row beside them. Porch piers stay without a family here.

## Facts this plan relies on

Read from the code on 2026-12-24, on `main` and on the three branches above.

1. **What the wall cladding plan already builds.** The `battens` motif and the "Board and batten" entry that #1410 names are cycles 1 and 2 of `docs/plans/2026-12-24-clad-an-exterior-wall.md`. The Mortar control and the size field are its cycle 4 (`CladdingValues`), which decides by `material`. This plan builds none of them and pins that they serve a bond (cycle 3).
2. **No `bond` kind exists.** `PatternMotif` (`core/patterns/pattern-motif.ts`) has `courses`, `seams`, `blocks`, and after the wall cladding plan `plain`, `laps`, `battens`. `patternShape` (`core/patterns/pattern-shape.ts`) is the one switch over the kinds; `rasterPattern`, `rasterPatternSwatch`, `motifUnitSize`, and `patternTiling` go through it.
3. **`rasterPattern` samples the center of each pixel**: pixel column `x` and row `y` test the point `((x + 0.5) * cell.width / 256, (y + 0.5) * cell.height / 256)`, and row 0 is the bottom of the cell. The half pixel is `HALF_PIXEL`, in `core/patterns/pattern-raster.ts` on `main` and in `core/patterns/pattern-pixels.ts` on the swatch branch. `rasterPatternSwatch` reduces its points to the cell first. The line test repeats with the cell anyway, so that a test can ask at any point of a wall. Derive the edge pixels of any motif from pixel centers: a line from 0 to 8 mm in a cell 128 mm high covers the rows 0 to 15.
4. **The 3D view needs no code for #1411.** `SurfaceMaterialProvider.placement` (`engine/materials/surface-material-provider.ts`) gives `patternTiling(pattern.motif, treatment.scale)` for any pattern that `builtinSurfacePatterns` holds, and the pattern texture is `rasterPattern` of the motif with `flipY` false and repeat wrapping (`engine/materials/pattern-material.test.ts`). What #1411 still needs is pins and pictures.
5. **The cell is mirrored top to bottom on a wall.** `tiledUv` (`core/scene/surface-uv.ts`) gives `v = -upward / tileHeight`, and the bottom row of the raster lies at `v = 0`. So going up the wall reads the cell from its top down: the courses of a motif appear in reverse order, each course has its bed joint at its top, and a bed joint fills the joint width just below each multiple of the course height above the world datum. With common bond the header course is the first course above the datum. Every check of cycle 2 is a relation between neighboring courses that holds in both directions, so the mirrored cell is the same bond and the texture is not flipped. Do not change `engine/materials/pattern-texture.ts`.
6. **`wallFaceUv` measures `u` from the plan origin and `v` from the world datum**, not from the start or the foot of a wall. So bed joints are level around a corner and from story to story, and head joints run on along walls in line. At a corner the head joints of the two faces do not register (spec, and "Left out").
7. **A stack already has texture coordinates.** `buildChimneySegment` (`engine/scene/chimney-builder.ts`) draws every mesh with the role `masonry` and the ref `node.surface`. On the sides, `u` counts around the stack from the first corner and `v` is the world height (`origin.height = -placement.floorElevation`). The cap has its own frame around its wider corners. The top face is laid out as a floor. `engine/scene/chimney-builder.test.ts` pins the side and the top coordinates against a recorded placement.
8. **A default stack is 610 by 610 mm** (`DEFAULT_CHIMNEY_WIDTH_MM`, `DEFAULT_CHIMNEY_DEPTH_MM`). Its perimeter of 2440 mm is twelve stretcher modules plus 1.6 mm, so a bond closes around it with a seam of 1.6 mm at the first corner, and the other corners fall at most 1.2 mm from a joint.
9. **The stack's Finish section** (`editor/elements/chimney/chimney-finish-section.tsx`) renders `SectionLabel` "Finish" and one `ColorPicker` with `recent={[]}`. `ChimneyInspector` has `preferencesForUnits(project.meta.units)` at hand. `patternFamilyFor` gives `undefined` for `chimney`, and the wall cladding plan keeps that ("Leave the rows of chimneys and piers (#1697) empty").
10. **The test building** `everyRoofProject()` (`bridge/react/every-roof-harness-fixtures.ts`, scenes `every-roof-building` and `every-roof-building-rear`) has what #1411 lists: an outside corner, two stories (`ground`, `upper`), gables, three bays, a courtyard (room record `court`), and two stacks (`main-stack`, `wing-stack`). Its walls, by their center lines in plan: `main-0` is the front from (100, 100) to (9900, 100), `main-1` the east wall to (9900, 6900), `main-2` the back, and `main-3` the west wall; `upper-0` to `upper-3` stand over them. `wing-0` is the wing front from (9900, 100) to (13900, 100), `wing-1` the far east wall of the wing and the court to (13900, 8900), `wing-2` the far garden wall to (9900, 8900), `wing-3` the garden wall from there to (9900, 6900), and `wing-back-0` the wing back at y 5000. The one tee whose through face is clad and in view is at (9900, 100): `main-0` and `wing-0` run in line and `main-1` meets them from behind. The front camera (`every-roof-building`) stands at x 8820 before the front, and the rear camera (`every-roof-building-rear`) at x -2450 behind the back. So neither sees a face that looks toward greater x: the outer face of `wing-1`, the east face of `main-1` and of `wing-3`, and with them the tee at (9900, 6900). The rear camera sees the far face of `wing-2`, the west face of `wing-3`, the back and the west side of the upper story. The roof of `wing-porch` stands before `wing-0` from x 10500 to 13500, so the front camera sees that wall beside the tee and little more of it. The clad building is this fixture with a paint store. No new geometry fixture.
11. **The harness room** of the `image-textures` scene is 6000 by 4000 mm on story `demo`, with walls `south`, `east`, `north`, `west`, a door centered at x 1500 in the south wall, and an inner wall `return` at x 2500. The room lies on the `left` of each wall and the weather on the `right`. Walls are 114 mm thick, so the outer face of the south wall is at world z 57 and that of the east wall at x 6057. The room extends toward negative z. The state `image-textures-exterior-close` looks square at the south face from 1800 mm at x 4000 and height 1200, with a 75 degree vertical field of view. `resolveHarnessPaint` does not depend on the scene.
12. **No file format text lists pattern ids.** `docs/specs/2026-06-10-vernacular-floor-plan-format.md` describes a `pattern` by `patternId`, `scale`, and colors. A build that does not know a bond id draws the first color flat (`patternParameters`).
13. Any value below that a renderer gives by eye (colors, roughness, camera numbers marked "suggested") is not pinned by a test.

**The issues against the code.** #1410 asks for corners: ADR-0296 (decision 10) defers them, and the sources below show why a repeat cell cannot draw them. #1411 asks to "draw" the bonds in 3D: fact 4. #1697 says the mortar color is out of its scope: the material table of the spec lists a Mortar color for brick and stone on a stack, and the spec is later, so the control is in (cycle 6).

## Masonry sources

Both are free documents of the Brick Industry Association, read on 2026-12-24.

- **BIA Technical Note 30**, "Bonds and Patterns in Brickwork", March 1999: `https://www.gobrick.com/media/file/30-bonds-and-patterns-in-brickwork.pdf`
- **BIA Technical Note 10**, "Dimensioning and Estimating Brick Masonry", February 2009: `https://www.gobrick.com/media/file/10-dimensioning-and-estimating-brick-masonry.pdf`

| What                | The source says                                                                                                                                                                          | What cycle 2 checks                                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| The five bonds      | Note 30: "five basic structural bonds commonly used today ... Running bond, common or American bond, Flemish bond, English bond and block or stack bond"                                 | The five entries, in that order of the spec.                                                                                             |
| Modular brick       | Note 10, Table 1: nominal 4 by 2 2/3 by 8 in. (102 by 68 by 203 mm), joint 3/8 in. (9.5 mm), "3C = 8 in."; "three courses (three brick and three mortar joints) equaling 8 in. (203 mm)" | Module 203.2, joint 9.5, course 67.7, and three courses within 0.2 mm of one module. A header with its joint is 101.6, the nominal 4 in. |
| Running bond        | Note 30: "consists of all stretchers". Note 10: "one-half running bond is the basic pattern ... approximately half of the brick's length overlaps the brick below"                       | Every brick is a stretcher; each starts half a module from the bricks of the course below.                                               |
| Common bond         | Note 30: "a variation of running bond with a course of full length headers at regular intervals ... Header courses usually appear at every fifth, sixth or seventh course"               | One course of headers alone in a repeat of seven; the other six in one-half running bond; the interval lies between five and seven.      |
| English bond        | Note 30: "alternate courses of headers and stretchers. The headers are centered on the stretchers and joints between stretchers in all courses are aligned vertically"                   | Two courses, one of each; each header is centered on a stretcher or on a joint between two stretchers, and both occur.                   |
| Flemish bond        | Note 30: "Each course of brick consists of alternate stretchers and headers, with the headers in alternate courses centered over the stretchers in the intervening courses"              | Each course alternates; the center of each header is the center of a stretcher of the other course.                                      |
| Stack bond          | Note 30: "purely a pattern bond. There is no overlapping of units since all vertical joints are aligned"                                                                                 | One course of stretchers in the repeat, so every vertical joint stands over the one below.                                               |
| Overlap             | Note 30 names stack bond as the one bond with no overlap.                                                                                                                                | In the other four bonds no brick of a course starts where a brick of the next course starts.                                             |
| Corners (not built) | Note 30: "For common bond, a three-quarter brick should start each way from the corner at the header course." Flemish and English corners need a "Dutch corner" or a "queen closure"     | Nothing. A closer is a brick of a third length at one place of a wall, which a repeat cell cannot hold. See "Left out".                  |

The table of the spec was checked by hand against these sentences before this plan was written, with a module of 400: Flemish course 0 has joints at 0 and 400 and course 1 at 100 and 300, so the header centers 500 and 200 are the stretcher centers of the other course. The English header course at shift 1 has header centers at 200 and 400, the center of a stretcher and the joint between two. The header joints of common bond stand at quarters 1 and 3 and the stretcher joints at 0 and 2. Three courses of 67.7 are 203.1.

## Review focus

1. The bricks of a course have one source, `bondCourseBricks`. The line test and the source checks of cycle 2 both read it, so a check cannot pass on a layout that the raster does not draw.
2. A vertical joint that starts near the right edge of the cell goes on at the left edge, and the line test repeats with the cell in both directions. A seam in the texture would show on every wall.
3. The header course of common bond comes once in seven courses, and its headers do not stand over the joints of the stretcher courses beside it.
4. A stack lists no siding, and a stack with no paint entry looks as it does today.
5. Leaving the "Course height" field without a change writes nothing. The field can show 67.7 mm rounded, and the stored size must not follow the rounding.
6. No present picture moves except the ones named in "After the cycles".
7. On a stack in brick or stone every color name stands twice in the Finish section, once among the colors and once in the group "Mortar". A test or a journey that finds a chip by its name alone finds two.

---

## Part A: the bonds (#1410, #1411)

### Cycle 1: a pattern of courses of stretchers and headers

- **Behavior:** `PatternMotif` gains the kind `bond`, with the bricks of each course, a cell, a unit size, and a line test.
- **Kind:** red-green-blue. Hard.
- **Test file:** `core/patterns/bond-raster.test.ts` (new).
- **Public signatures:**

  ```ts
  // core/patterns/pattern-motif.ts, one more member of PatternMotif
  | {
      kind: 'bond'
      /** A stretcher plus one vertical joint. A header plus its joint is half of it. */
      stretcherModule: number
      /** The brick height plus one bed joint. The unit size of the motif. */
      courseHeight: number
      jointWidth: number
      /** The courses of one repeat, from the bottom of the cell up. At least one. */
      courses: readonly BondCourse[]
    }
  export type BondUnit = 'stretcher' | 'header'
  export interface BondCourse {
    /** The bricks of the course in order. The list repeats along the course. At least one. */
    units: readonly BondUnit[]
    /** How far the course is moved toward greater x, in quarters of a stretcher module. */
    shift: number
  }

  // core/patterns/bond-raster.ts
  export type BondMotif = Extract<PatternMotif, { kind: 'bond' }>
  /** One brick of a course, with the vertical joint at its start. */
  export interface BondBrick {
    readonly kind: BondUnit
    /** Millimeters from the left edge of the cell: at least 0 and less than the cell width. */
    readonly start: number
    /** The brick and its joint, in millimeters. A brick that passes the right edge goes on at the left one. */
    readonly length: number
  }
  /** The bricks of course `courseIndex` (0 is the bottom course of the cell) across one cell width, ordered by `start`. */
  export function bondCourseBricks(motif: BondMotif, courseIndex: number): readonly BondBrick[]
  export function bondCellSize(motif: BondMotif): PatternCell
  export function bondLineTest(motif: BondMotif, leastLine: LeastLine): CellLineTest
  ```

  Also used: `patternShape(motif)`, `rasterPattern(motif, colors)`, `rasterPatternSwatch(motif, colors, size)`, `motifUnitSize(motif)`, `patternTiling(motif, unitSize)`, and the helpers of `pattern-raster-test-support.ts`. `BondCourse` and `BondUnit` are exported wherever `PatternMotif` is.

- **The rule:** a stretcher is four quarters of a module long and a header two. A course is as long as its unit list. The cell is as wide as the least common multiple of the lengths of its courses and `courses.length` courses high. Course `i` fills the heights from `i * courseHeight`. A bed joint lies at the bottom of every course and a vertical joint at the start of every brick. The first brick of a course starts at `shift` quarters, taken modulo the length of the course, so a shift of 6 on a course of stretchers equals 2 and a negative shift counts from the right.
- **Motifs of the cases** (S is a stretcher, H a header; a course is written as its units and its shift):
  - `HALF`: module 256, course 64, joint 8; courses `[S] 0`, `[S] 2`.
  - `FLEMISH`: module 400, course 100, joint 10; courses `[S, H] 0`, `[S, H] 3`.
  - `ENGLISH`: module 400, course 100, joint 10; courses `[S] 0`, `[H] 1`.
  - `MIXED`: module 400, course 100, joint 10; courses `[S, H] 0`, `[S] 0`.
- **RED cases:**
  1. Cells: `HALF` is 256 by 128, `FLEMISH` 600 by 200, `ENGLISH` 400 by 200, and `MIXED` 1200 by 200 (the least common multiple of 6 and 4 quarters, not the greater of the two). `patternShape(m).cell` equals `bondCellSize(m)`.
  2. Unit size: `motifUnitSize(HALF)` is 64, and `patternTiling(HALF, 32)` is 128 by 64.
  3. Bricks of `HALF`: course 0 has one stretcher with start 0 and length 256, and course 1 one stretcher with start 128.
  4. Bricks of `FLEMISH`: course 0 has a stretcher at 0 (length 400) and a header at 400 (length 200). Course 1 has a header at 100 and a stretcher at 300, which passes the right edge.
  5. Bricks of `ENGLISH`, course 1: headers at 100 and 300, each 200 long. The unit list repeats across the cell.
  6. Shifts wrap: a course `[S]` with shift 6 gives the bricks of shift 2, shift 4 those of shift 0, and a course `[H]` with shift -1 those of shift 1.
  7. In every course of the four motifs the lengths add up to the cell width, and the starts are in rising order.
  8. Bed joints, with `patternShape(FLEMISH).lineTest({ width: 0, height: 0 })`: every point with y in `[0, 10)` or `[100, 110)` is on a line, at x 5, 250, and 599. The point (200, 50) is not.
  9. Vertical joints of `FLEMISH`: at y 50 the points with x in `[0, 10)` and `[400, 410)` are on a line, and x 10, 200, 399, and 500 are not. At y 150 the lines are at `[100, 110)` and `[300, 310)`, and x 0 and 400 are not on one: a joint ends at the top of its course.
  10. A joint that passes the right edge: module 203.2, course 67.7, joint 9.5, one course `[S]` with shift 3.9. At y 30 the points x 199, 203, 2, and 4.4 are on a line, and x 198 and 4.5 are not.
  11. The test repeats with the cell: for each sample point of cases 8 to 10, the point moved by one cell width and one cell height, in either direction, gives the same answer.
  12. The least line: with joint 1 and `{ width: 4, height: 6 }`, a bed joint is 6 high and a vertical joint 4 wide, each measured from its start.
  13. `rasterPattern(HALF, [FIELD, LINE])`: `lineRowsInColumn(raster, 64)` is rows 0 to 15 and 128 to 143. `lineColumnsInRow(raster, 64)` is columns 0 to 7, and `lineColumnsInRow(raster, 200)` is columns 128 to 135. Every pixel is opaque.
  14. `rasterPatternSwatch(FLEMISH, [FIELD, LINE], { width: 192, height: 128 })` holds pixels of both colors.
- **Sweeps and fixtures in the same step:** any test with a table over every motif kind gains `bond` (grep `'battens'` in the test files). None is known.
- **Implementer may touch:** `core/patterns/pattern-motif.ts`, `core/patterns/pattern-shape.ts`, new `core/patterns/bond-raster.ts`, and `core/index.ts` for the two type names if `PatternMotif` is exported there.
- **GREEN approach:** one table gives the length of a unit in quarters (`stretcher: 4`, `header: 2`), so a closer is one more row on the day corners are built. The cell width in quarters is the least common multiple of the course lengths, by a greatest common divisor of whole numbers. `bondCourseBricks` reduces the shift (a positive modulo), walks the unit list as often as the course fits in the cell, reduces each start modulo the cell width, and sorts. `bondLineTest` builds the starts of every course once, outside the returned function. Inside, it reduces x and y modulo the cell, finds the course, answers true within the bed joint, and otherwise asks whether the distance from any start, taken modulo the cell width, is below the joint width. Joints are `Math.max(jointWidth, leastLine...)` as in `courses-raster.ts`. `patternShape` gets one case with `unitSize: motif.courseHeight`. A motif with no course or an empty unit list is not built by anyone; give it no test and no special path.
- **Commits:** `test: describe a brick bond by its courses of stretchers and headers` / `feat: draw a brick bond from its courses of stretchers and headers`
- [ ] RED, GREEN, BLUE

### Cycle 2: five brick bonds, checked against the masonry sources

- **Behavior:** the cladding registry holds running, common, English, Flemish, and stack bond at the US modular size, and each lays its bricks as BIA Technical Notes 30 and 10 describe.
- **Kind:** red-green-blue. Hard.
- **Test files:** `core/registries/brick-bonds.test.ts` (new), and the sweeps below.
- **Public signatures:** none new. `builtinCladdingPatterns`, `builtinSurfacePatterns`, `getEntry(registry, id)`, `treatmentForPattern(pattern)`, `bondCourseBricks`, `bondCellSize`, and `BondMotif` of cycle 1.
- **How the cases read a bond:** through `bondCourseBricks(motif, i)` for each course of the entry's motif. The center of a brick is `start + length / 2`, compared modulo the cell width with a tolerance of 0.01 mm. "The next course" of the top course is the bottom course, because the cell repeats.
- **RED cases:**
  1. The entries stand after the five of the wall cladding plan, in this order, with these names: `brick-running-bond` "Running bond", `brick-common-bond` "Common bond", `brick-english-bond` "English bond", `brick-flemish-bond` "Flemish bond", `brick-stack-bond` "Stack bond". Each has `material: 'brick'`, a `bond` motif, two colors, and a roughness between 0 and 1. Pin no color and no roughness.
  2. Sizes (BIA Technical Note 10, Table 1, modular brick): every entry has `stretcherModule` 203.2, `jointWidth` 9.5, and `courseHeight` 67.7. Three courses are within 0.2 mm of one module ("3C = 8 in."). `treatmentForPattern(entry).scale` is 67.7.
  3. Running bond (Note 30: "consists of all stretchers"; Note 10: "one-half running bond"): every brick is a stretcher; each brick starts half a module from the bricks of the next course; the cell is 203.2 by 135.4.
  4. Common bond (Note 30: "a course of full length headers at regular intervals ... every fifth, sixth or seventh course"): the repeat has seven courses; one of them holds headers alone and the other six stretchers alone; from one header course to the next are between five and seven courses; neighboring stretcher courses are half a module apart; the cell is 203.2 by 473.9.
  5. English bond (Note 30: "alternate courses of headers and stretchers. The headers are centered on the stretchers and joints between stretchers"): two courses, one of stretchers alone and one of headers alone; the center of each header is the center of a stretcher or the start of a stretcher, and both kinds occur; the cell is 203.2 by 135.4.
  6. Flemish bond (Note 30: "alternate stretchers and headers, with the headers in alternate courses centered over the stretchers in the intervening courses"): in each course stretchers and headers alternate; the center of each header is the center of a stretcher of the other course; the cell is 304.8 by 135.4.
  7. Stack bond (Note 30: "all vertical joints are aligned"): the repeat is one course of stretchers, so the cell is 203.2 by 67.7.
  8. Overlap (Note 30): in the four bonds other than stack, no brick of a course starts where a brick of the next course starts.
  9. `getEntry(builtinSurfacePatterns, id)` gives each of the five entries, and ids stay unique over the families.
- **Sweeps and fixtures in the same step:**
  - `core/registries/claddings.test.ts`: the case that lists the entries in order holds ten ids.
  - `core/registries/surface-patterns.test.ts`: the count over the families.
  - `editor/paint/pattern-picker.test.tsx` and any story or test that counts or lists the names of the group "Cladding" (grep `Coursed stone` in `editor/` and `e2e/`): ten names, the five bonds last.
  - `core/patterns/pattern-swatch-registries.test.ts` reads the registry and needs no edit, but run it: each bond must have 2 to 40 percent of line pixels at 192 by 128 (about 18 to 20 percent by hand), and no two entries of the family may give equal pixels. The swatch of common bond is as high as its cell, so its header course shows and it differs from running bond.
  - Any table over every cladding id in `editor/paint/cladding-values.test.tsx`.
- **Implementer may touch:** `core/registries/claddings.ts`, `core/registries/surface-pattern-builder.ts`, and new `core/registries/brick-bonds.ts` if `claddings.ts` would pass the file limit or the five motifs read better apart.
- **GREEN approach:** the table of the spec, bottom course first:

  | Entry   | Courses (units, shift)                     |
  | ------- | ------------------------------------------ |
  | Running | `[S] 0`, `[S] 2`                           |
  | Common  | `[S] 0`, `[S] 2` three times, then `[H] 1` |
  | English | `[S] 0`, `[H] 1`                           |
  | Flemish | `[S, H] 0`, `[S, H] 3`                     |
  | Stack   | `[S] 0`                                    |

  One helper builds an entry from an id, a name, and its courses; the three sizes are named constants with a comment that cites BIA Technical Note 10, and a comment above the courses cites Note 30. Colors `#8e4a3a` and `#cfc8b8` and roughness 0.9 come from the spec. The registry version stays 1.

- **Commits:** `test: list five brick bonds among the claddings` / `feat: add running, common, English, Flemish, and stack bond`
- [ ] RED, GREEN, BLUE

### Cycle 3: the mortar color and the course height serve a brick bond

- **Behavior:** the controls that the wall cladding plan built for stone work for a bond with no edit, and a bond comes back from a saved file.
- **Kind:** pin: one `test:` commit that passes at once, no product code.
- **Test files:** `editor/paint/cladding-values-brick.test.tsx` (new), `core/format/codec/encode-document-brick-bonds.test.ts` (new, on the model of `encode-document-claddings.test.ts`), and one more story `FlemishBond` in `editor/paint/cladding-values.stories.tsx`.
- **Public signatures:** `CladdingValues(props: CladdingValuesProps)` with `surface`, `treatment`, `recent`, `preferences`, `dispatch`; `patternInColor(treatment, color)`; `treatmentForPattern`; `exteriorRegionRef`; `encodeDocument`, `decodeDocument`.
- **Cases:**
  1. For each of the five bond ids, on `exteriorRegionRef('w', 'left')`: a group named "Mortar" with a search field labeled "Search mortar colors", and a size field labeled "Course height". No "Exposure" and no "Board spacing".
  2. A click on a mortar chip dispatches one `paint/assign` that changes `colors[1]` alone: the id, the scale, and the brick color stay.
  3. Over a live session, a course height of 76.2 mm typed into the field is stored after the pause as `scale` 76.2, and one undo brings 67.7 back.
  4. Focusing the field and leaving it with no change dispatches nothing, in a metric and in an imperial project. The field may show 67.7 rounded.
  5. `patternInColor` on a bond gives the new color as `colors[0]` and keeps the id, the scale, and the mortar.
  6. A project with `brick-common-bond` on a story, `brick-flemish-bond` on the exterior region of a wall, and `brick-english-bond` on a chimney comes back equal from an encode and a decode, at the present schema revision. The test names no revision number.
- **If a case fails**, it is a defect of the wall cladding code. Stop, report it to the coordinator, and make the cycle red-green-blue in the file that the report names.
- **Commit:** `test: pin the mortar color and the course height of a brick bond`
- [ ] Pin

### Cycle 4: a bond on a wall in the 3D view

- **Behavior:** the bed joints of a bond lie at the same world heights on every wall face, whatever its direction, its story, or its place; head joints run on along walls in line; the size follows the stored course height; and the 3D material of a wall is the raster of the bond at the size of its cell.
- **Kind:** pin: one `test:` commit that passes at once, no product code. Hard.
- **Test files:** `core/patterns/bond-on-a-wall.test.ts` (new), `engine/materials/brick-bond-material.test.ts` (new, on the model of `pattern-material.test.ts` and `saved-plank-floor.test.ts`).
- **Public signatures:**

  ```ts
  // core/scene/surface-uv.ts
  export interface WallFacePoint { plan: Point; height: number } // height above the world datum
  export function wallFaceUv(point: WallFacePoint, outwardNormal: Point, tiling: SurfaceTiling): Uv
  // core/patterns
  patternTiling(motif, unitSize): { width: number; height: number }
  patternShape(motif): { cell; lineTest; unitSize }
  // engine/materials
  new PhysicalMaterialProvider({ paint }).placement(role, ref)
  new PhysicalMaterialProvider({ paint }).material(role, ref)
  ```

- **How the core test finds a joint at a point of a wall.** It does what the texture sampler does. With `tiling = { tileSize: patternTiling(motif, scale), rotationDeg: 0 }` and `{ u, v } = wallFaceUv(point, normal, tiling)`, the point of the cell is `x = frac(u) * cell.width` and `y = frac(v) * cell.height`, where `frac` is the positive fractional part and `cell` is `patternShape(motif).cell`. The point is on a joint when `patternShape(motif).lineTest({ width: 0, height: 0 })(x, y)` is true. The test holds this as one helper with a comment that names fact 5 of this plan in words: the bottom row of the raster lies at `v = 0`, and `v` falls as the wall rises.
- **Cases** (the motif and the colors come from the registry entries):
  1. Flemish bond at scale 67.7 on a face with the outward normal `(0, -1)`: the heights `67.7 * k - 5` for k 1, 2, 18, and 40 are on a joint at every sample distance along the wall (0 to 3000 mm in steps of 7). The heights `67.7 * k + 30` are on a joint at some sample distances and not at others.
  2. The same heights are on a joint on a face with the normal `(1, 0)` and on one with the normal `(0.6, 0.8)`, at any plan point: the courses are level around a corner.
  3. A point of an upper story is given by its world height (the floor elevation of 2743 plus the height on the wall), and case 1 holds for it: the courses go on from story to story.
  4. At scale 76.2 the bed joints lie below each multiple of 76.2, and the joint is `9.5 * 76.2 / 67.7` high.
  5. Common bond: in the first course above the datum (heights 5 to 55) the vertical joints are 101.6 apart, and in each of the six courses above it they are 203.2 apart. This is the header course at the foot of every repeat, as fact 5 says.
  6. Two points of the same face that are a whole cell width apart along the wall (304.8 for Flemish bond), on two walls in line, give the same answer at every height.
  7. Engine: with `treatmentForPattern(flemish)` under the key of `exteriorRegionRef('w', 'left')`, the placement of that ref has a tile of 304.8 by 135.4 (to 0.001). For common bond it is 203.2 by 473.9. With the scale changed to 76.2 both sides grow by `76.2 / 67.7`.
  8. Engine: the map of the material holds `rasterPattern(motif, colors).pixels`, repeats in both directions, and has `flipY` false.
- **If a case fails**, stop and report: the cycle becomes red-green-blue, and the review decides where the defect lies.
- **Commit:** `test: pin the courses of a brick bond on a wall in the 3D view`
- [ ] Pin

---

## Part B: a chimney stack in masonry (#1697)

### Cycle 5: a chimney stack lists the masonry claddings

- **Behavior:** the pattern family of a stack is the claddings that are not wood, and the picker shows them under the legend "Masonry".
- **Kind:** red-green-blue.
- **Test files:** `core/registries/masonry-claddings.test.ts` (new), `core/registries/surface-patterns.test.ts`, `editor/paint/pattern-picker-masonry.test.tsx` (new), and one more story `ChimneyStack` in `editor/paint/pattern-picker.stories.tsx`.
- **Public signatures:**

  ```ts
  // core/registries/claddings.ts, exported from core/index.ts
  /** The claddings a chimney stack lists: every cladding whose material is not wood, in registry order. */
  export const builtinMasonryCladdings: Registry<CladdingPattern>
  // core/registries/surface-patterns.ts, unchanged
  export function patternFamilyFor(surface: SurfaceRef): Registry<SurfacePattern> | undefined
  // editor/paint/pattern-picker.tsx, unchanged
  export function PatternPicker(props: { surface; treatment; dispatch }): ReactElement | null
  ```

- **RED cases:**
  1. The ids of `builtinMasonryCladdings`, in order: `stucco`, `coursed-stone`, `brick-running-bond`, `brick-common-bond`, `brick-english-bond`, `brick-flemish-bond`, `brick-stack-bond`. No entry has the material `wood`. Each entry is the same object as in `builtinCladdingPatterns`, and the version is the same.
  2. `patternFamilyFor({ kind: 'chimney', chimneyId: 'c' })` is `builtinMasonryCladdings`. Every `porch-part` ref still gives `undefined`.
  3. The picker for a chimney ref is a group named "Masonry". Its radios are "Plain color" and then the seven names in registry order. It has no "Clapboard siding", no "Shingle siding", and no "Board and batten".
  4. A click on "Common bond" dispatches `paint/assign` under `chimney:<id>` with `treatmentForPattern` of the entry.
  5. A stack with a solid color or with no treatment shows "Plain color" checked. A stack in Flemish bond shows "Flemish bond" checked.
  6. Each of the seven radios has its swatch, as the radios of the other families have.
- **Sweeps and fixtures in the same step:** in `core/registries/surface-patterns.test.ts` the chimney ref leaves the list of surfaces with no family. A test of the legends by kind, if one exists (grep `PATTERN_LEGENDS` and `'Roofing'` in the tests).
- **Implementer may touch:** `core/registries/claddings.ts`, `core/registries/surface-patterns.ts`, `core/index.ts`, `editor/paint/pattern-picker.tsx`.
- **GREEN approach:** `builtinMasonryCladdings` is `createRegistry` of the entries of `builtinCladdingPatterns` filtered by material, so a later cladding joins it by its material alone. `patternFamilyFor` gets a row for `chimney`, and the legend table one row, "Masonry".
- **Commits:** `test: list the masonry claddings for a chimney stack` / `feat: list the masonry claddings for a chimney stack`
- [ ] RED, GREEN, BLUE

### Cycle 6: the Finish section of a stack offers masonry, mortar, and course height

- **Behavior:** the Finish section of the chimney inspector shows the "Masonry" picker, then the colors, then the Mortar color and the "Course height" field for brick and stone. Each change is one undo step.
- **Kind:** red-green-blue.
- **Test files:** `editor/elements/chimney/chimney-finish-masonry.test.tsx` (new), `editor/elements/chimney/chimney-inspector-masonry.test.tsx` (new, over a live session, with `chimney-inspector-test-support.tsx`), and two more stories in `editor/elements/chimney/chimney-finish-section.stories.tsx`: `InCommonBond` and `InCoursedStone`.
- **Public signatures:**

  ```tsx
  // editor/elements/chimney/chimney-finish-section.tsx
  export interface ChimneyFinishSectionProps {
    readonly chimney: Chimney
    readonly treatment: SurfaceTreatment | undefined
    readonly preferences: UnitPreferences
    readonly dispatch: (command: ProjectCommand) => void
  }
  export function ChimneyFinishSection(props: ChimneyFinishSectionProps): ReactElement
  ```

- **RED cases:**
  1. A stack with no treatment: under "Finish" stand the group "Masonry" with "Plain color" checked and then the color swatches. There is no group "Mortar" and no size field.
  2. A click on "Flemish bond" dispatches `paint/assign` under `chimney:<id>` with `treatmentForPattern` of the entry.
  3. A stack in Flemish bond: "Flemish bond" is checked. After the color swatches come a group "Mortar" and a field "Course height", in this order in the document. A click on a color swatch keeps the bond, the scale, and the mortar. A click on a mortar chip changes `colors[1]` alone. Both chip rows list the built-in palettes, so on a stack in brick or stone a color name belongs to two buttons: find a mortar chip within the group "Mortar" and a brick color among the buttons outside that group.
  4. A stack in coursed stone has "Mortar" and "Course height". A stack in stucco has neither.
  5. "Plain color" on a stack in a bond dispatches what the picker dispatches for any surface: a solid color in the brick color.
  6. The section never shows "Applies to", "Exposure", "Board spacing", or a way to clear the finish.
  7. Over a live session: choosing "Common bond" stores the entry's treatment under `chimney:<id>`; a course height of 76.2 mm typed into the field is stored as `scale` 76.2 after the pause; two undo steps bring back a stack with no paint entry.
  8. With two stacks in the project, only the selected one changes.
  9. In a project with imperial units the field shows 0.222 with the unit `ft` pressed, as the other length fields of the inspector start (`DEFAULT_ENTRY_UNIT` in `editor/plan/default-entry-unit.ts`: `ft` for imperial and `m` for metric). A press on `in` shows 2.67, and neither the press nor leaving the field dispatches anything.
- **Sweeps and fixtures in the same step:**
  - `chimney-finish-section.test.tsx`: its render helper passes `preferences` and, because `LiveLengthField` needs it, wraps in an `EditorSessionProvider` as the tests of `CladdingValues` do. The case "offers no choice of what it applies to, no pattern, and no way to clear" loses its line on radios and its words "no pattern".
  - `chimney-inspector-test-support.tsx`: one helper finds a brick color by its name among the buttons outside the group "Mortar", and one finds a mortar chip within that group. `chosenSwatches()` reads the pressed chips of both rows today; it reads the chips outside the group, and a second helper gives the pressed mortar chip. The present cases run on a stack with no pattern, where no group "Mortar" exists, so their results stay.
  - `chimney-finish-section.stories.tsx`: the args of `Default` and `WithAChosenColor` gain `preferences`, and the stories gain the decorator of `cladding-values.stories.tsx`.
  - `chimney-finish-chosen-color.test.tsx`, `chimney-inspector-finish.test.tsx`, and `chimney-inspector.stories.tsx` render the inspector in a session (the first through `renderStack()`) and need no edit; run them.
- **Implementer may touch:** `editor/elements/chimney/chimney-finish-section.tsx`, `editor/elements/chimney/chimney-inspector.tsx`.
- **GREEN approach:** the section renders `PatternPicker`, `ColorPicker`, and `CladdingValues` for the ref `{ kind: 'chimney', chimneyId }`, in the order of the Outside controls of a wall (`editor/plan/outside-finish-controls.tsx`). `CladdingValues` gets `recent={[]}` like the color picker beside it, and the inspector passes `preferencesForUnits(project.meta.units)`. If `CladdingValues` reads anything that only a wall has, stop and report.
- **Commits:** `test: finish a chimney stack in brick, stone, or stucco` / `feat: finish a chimney stack in brick, stone, or stucco`
- [ ] RED, GREEN, BLUE

### Cycle 7: the courses of a stack are level around its four faces

- **Behavior:** a stack in a bond has its bed joints at the same world heights on its four faces and on its cap, in line with a wall in the same bond, after a move, a turn, and a resize, and from one segment of the stack to the next. A stack with no paint entry keeps the masonry material of today.
- **Kind:** pin: one `test:` commit that passes at once, no product code. Hard.
- **Test file:** `engine/scene/chimney-builder-courses.test.ts` (new).
- **Public signatures:** `buildChimneySegment(node: ChimneySceneNode, materials: MaterialProvider): THREE.Group`; `sampleChimneyNode(overrides)`, `trianglesOf(mesh)` of `chimney-node-test-support.ts`; `meshesOf(group)`; `new PhysicalMaterialProvider({ paint, floorElevation })`; `surfaceKey(node.surface)`; `treatmentForPattern`, `patternTiling`, `rasterPattern`, `wallFaceUv`.
- **Cases** (the stack is in common bond, whose tile is 473.9 high):
  1. Every vertex of every upright triangle of the shaft and of the cap has `v = -(height + floorElevation) / 473.9`, with a floor elevation of 3000. So a bed joint has one world height on all four faces.
  2. That `v` equals the `v` of `wallFaceUv` for a wall point at the same world height with the same tile.
  3. Two segments of one stack, one from 0 to 3000 under floor elevation 0 and one from 0 to 1500 under floor elevation 3000: `v` at the top of the lower one equals `v` at the bottom of the upper one.
  4. For a stack moved by (1234, 567), one turned by 30 degrees, and one of 800 by 500: case 1 holds, and `u` at the end of each side equals `u` at the start of the next side, for the three corners after the first.
  5. Every mesh of the stack has a material whose map holds `rasterPattern(motif, colors).pixels`.
  6. With an empty paint store every mesh has a material with no map, and it is the material that the role `masonry` gives with no ref.
  7. The perimeter of a default stack (`DEFAULT_CHIMNEY_WIDTH_MM`, `DEFAULT_CHIMNEY_DEPTH_MM`) is within 2 mm of a whole number of stretcher modules of the brick entries.
- **If a case fails**, it is a defect of the stack builder: stop, report, and make the cycle red-green-blue in `engine/scene/chimney-builder.ts`.
- **Commit:** `test: pin the level courses of a chimney stack in a brick bond`
- [ ] Pin

---

## Part C: the render harness for the pictures (#1411)

### Cycle 8: the test building with every roof shape can be clad

- **Behavior:** `?paint=clad-building` clads the two stories, four single walls, and the two stacks of the `every-roof-building` scenes, so that the front and the rear picture together show a corner, a tee, two stories, a gable, a bay, a courtyard, and every motif kind a cladding has.
- **Kind:** red-green-blue.
- **Test file:** `app/harness-paint-cladding.test.ts` (new).
- **Public signature:** `resolveHarnessPaint(paintParam: string | null): Record<string, SurfaceTreatment> | undefined`. The test also uses `everyRoofProject()`, `deriveSceneGraph(project)` with its `planGeometry` (one entry for each story, by `floorId`), `outdoorFaces(geometry)`, `exteriorRegionRef`, `surfaceKey`, `treatmentForPattern`, and `builtinCladdingPatterns`.
- **RED cases:**
  1. The stories: `story-exterior` of `ground` is `brick-flemish-bond` and of `upper` is `clapboard`, each as `treatmentForPattern` of the entry.
  2. The stacks: `chimney` of `main-stack` is `brick-common-bond` and of `wing-stack` is `brick-english-bond`.
  3. The single walls: `wing-2` is `coursed-stone`, `wing-3` is `board-and-batten`, `upper-2` is `stucco`, and `upper-0` is `shingle-siding`. `wing-0` and `wing-1` have no entry of their own and keep the Flemish bond of the story, so the brick runs over the tee at (9900, 100) with no change of cladding (fact 10). For each wall the store has the entry under `exteriorRegionRef(wallId, side)` for every side that `outdoorFaces` of its story names for that wall, for one side at least, and for no other side.
  4. The store has no other key. Every floor, wall, and stack that a key names exists in `everyRoofProject()`.
  5. The motif kinds of the entries in the store are exactly `plain`, `laps`, `battens`, `courses`, and `bond`.
- **Sweeps and fixtures in the same step:** none. `harness-paint.test.ts` pins the present values and stays green without an edit.
- **Implementer may touch:** new `app/harness-paint-cladding.ts`, and `app/harness-paint.ts` for one row in `NAMED_PAINT_STORES` and one line of the doc comment.
- **GREEN approach:** the new module exports a function that returns the store, built from a short table of ref and cladding id. The sides are literals. The module does not import the fixture: the RED case 3 says which sides are right. `app/harness-paint.ts` is near its line limit, so everything but the table row lives in the new module.
- **Commits:** `test: clad the test building with every roof shape` / `feat: clad the test building with every roof shape`
- [ ] RED, GREEN, BLUE

### Cycle 9: the harness room and the harness stack can be clad

- **Behavior:** `?paint=cladding:<id>` clads the story of the harness room in any cladding, `?paint=brick-and-siding` adds a second cladding on the east wall, and `?paint=brick-stack` lays the stack of the chimney scenes in common bond.
- **Kind:** red-green-blue.
- **Test file:** `app/harness-paint-cladding.test.ts` (more cases).
- **Public signature:** `resolveHarnessPaint`, as in cycle 8. The test also uses `HARNESS_FIXTURES['image-textures']` and `HARNESS_FIXTURES['chimney-roof']` of `bridge/react/harness-fixtures.ts`, which are scene graphs, and `outdoorFaces` on the `planGeometry` of the first.
- **RED cases:**
  1. For each of the ten cladding ids, `cladding:<id>` gives one entry, under `surfaceKey({ kind: 'story-exterior', floorId: 'demo' })`, equal to `treatmentForPattern` of the entry.
  2. `cladding:`, `cladding:unknown`, `cladding:slate`, and `cladding:plank` give `undefined`.
  3. `brick-and-siding` gives two entries: the story `demo` in `brick-flemish-bond`, and `exteriorRegionRef('east', 'right')` in `clapboard`. The side `right` of `east` is an outdoor face of the `image-textures` scene graph.
  4. `brick-stack` gives one entry: `{ kind: 'chimney', chimneyId: 'stack' }` in `brick-common-bond`. The `chimney-roof` scene graph holds a chimney node with that surface.
- **Sweeps and fixtures in the same step:** none.
- **Implementer may touch:** `app/harness-paint-cladding.ts`, and `app/harness-paint.ts` for two rows in `NAMED_PAINT_STORES`, one row in the prefix table, and the doc comment.
- **GREEN approach:** the prefix row looks the id up in `builtinCladdingPatterns`. No branch is added to `resolveHarnessPaint`.
- **Commits:** `test: clad the harness room and the harness stack` / `feat: clad the harness room and the harness stack`
- [ ] RED, GREEN, BLUE

### Cycle 10: the harness can look closely at a clad wall, at its corner, and at a clad stack

- **Behavior:** `?scene=cladding-close` looks square at the south face of the harness room from half a meter, so that a brick course is about 21 pixels high. `?scene=cladding-corner` looks at the south-east corner from outside, so that both faces show. `?scene=chimney-courses-close` looks at the south-east corner of the stack of the `chimney-roof` scene from above the roof, so that a course is about 12 pixels high on two faces and on the cap. In the picture of the `chimney-roof` scene the whole stack is about 20 by 30 pixels and a course about one pixel, so that picture cannot guard a bond on a stack. In the view of `image-textures-exterior-close` a joint of 9.5 mm is less than one pixel, so that view cannot guard a bond.
- **Kind:** red-green-blue. Hard.
- **Test file:** `app/harness-environment-cladding.test.ts` (new).
- **Public signatures:** `harnessEnvironmentState(name)`, `resolveHarnessScene(sceneParam)`.
- **RED cases** (frame sizes at a vertical field of view of 75 degrees and a frame of 4 by 3):
  1. `cladding-close` and `cladding-corner` resolve to the `image-textures` scene, at the site and the instant of `image-textures-exterior-close`, with `realistic: true`.
  2. `cladding-close`: the camera stands outside the south wall (z above 57) and looks square at it: the target has the x and the height of the position and a smaller z.
  3. `cladding-close`: the frame at the outer face of the south wall is between 700 and 900 mm high. So it holds ten courses of 67.7 at least, and a course is 18 pixels or more in a frame 240 pixels high.
  4. `cladding-close`: the frame at the face lies between x 2100 and x 5900 and between the heights 300 and 2100, clear of the door, the corners, the ground, and the top of the wall.
  5. `cladding-corner`: the camera stands outside both walls (x above 6057 and z above 57). The target is within 1 mm of the vertical edge at x 6057 and z 57. The camera is 600 to 1000 mm from the target, and its direction in plan is within 15 degrees of the diagonal of the corner.
  6. `chimney-courses-close` resolves to the `chimney-roof` scene, at the site and the instant of `chimney-breasts-interior`, with `realistic: true`.
  7. `chimney-courses-close`: the camera stands outside the stack, on the diagonal of its south-east corner (within 1 degree in plan), above the roof. Its target is within 1 mm of that vertical edge, read from the chimney node of `HARNESS_FIXTURES['chimney-roof']`: the corner of `corners` with the greatest x and the least plan y, which is (3305, 695) for the default stack at (3000, 1000). A course of 67.7 is 10 pixels or more at the edge, so the camera is at most 1050 mm from the target.
  8. `chimney-courses-close`: the camera is lower than the top of the node and higher than that top less `DEFAULT_CHIMNEY_HEIGHT_ABOVE_ROOF_MM`, which is the height of the roof at the upslope side of the stack. The top of the node lies above the target by less than 0.6 of the distance from the camera to the target (half of the frame height is 0.77 of that distance), so the cap is in the frame. The south-west and the north-east corner of the node lie within 30 degrees of the line of sight in plan, so both faces are in the frame.
- **Sweeps and fixtures in the same step:** none. The test that no state shares a name with a geometry scene reads the list and needs no edit.
- **Implementer may touch:** `app/harness-environment-image-textures.ts`, `app/harness-environment-chimney-breasts.ts`. Not `app/harness-environment.ts`: it has no line left under the file limit, and both modules are spread into its table already.
- **GREEN approach:** two more states in `imageTexturesEnvironmentStates(site, observedAt)` and one more in `chimneyBreastEnvironmentStates(site, observedAt)`. Suggested poses: close, position `{ x: 4000, y: 1200, z: 557 }`, target `{ x: 4000, y: 1200, z: 0 }`, near 50, far 40000 (the frame is about 1023 by 767 mm; a course of 67.7 is 21.2 pixels, a joint of 9.5 about 3, and a clapboard exposure of 114 is 35.7). Corner, position `{ x: 6600, y: 1250, z: 600 }`, target `{ x: 6057, y: 1200, z: 57 }`, near 50, far 40000. Stack, position `{ x: 3900, y: 4000, z: -100 }`, target `{ x: 3305, y: 3900, z: -695 }`, near 50, far 40000 (the camera is 847 mm from the edge; a course of 67.7 is 12.5 pixels; the far corners of the two faces stand 19 degrees off the line of sight; by hand the top of the stack is near 4270, about 370 above the target).
- **Commits:** `test: look closely at a clad wall, at its corner, and at a clad stack` / `feat: look closely at a clad wall, at its corner, and at a clad stack`
- [ ] RED, GREEN, BLUE

---

## After the cycles

The coordinator does these. None is part of a cycle.

### Pictures

Story baselines (linux, `refresh-story-baselines.yml`):

- New: `Editor/CladdingValues` `FlemishBond`; `Editor/PatternPicker` `ChimneyStack`; `Editor/Elements/ChimneyFinishSection` `InCommonBond` and `InCoursedStone`.
- Moved: `editor-elements-chimneyfinishsection--*` and `editor-elements-chimneyinspector--*` (the picker appears); `editor-patternswatch--every-built-in-pattern` if it lists the claddings; every story of a wall that shows the group "Cladding" (ten radios).

Scene baselines (darwin and linux, `refresh-scene-baselines.yml`). The two pictures of the building use `snapshotOfPieces`, as the present captures of those scenes do (`PIECE_TOLERANCE` in `e2e/tests/scene-visual-regression.spec.ts`: threshold 0.1, at most 20 pixels). One percent of the frame is 768 pixels, and a stack, a bay, or a strip of wall can lose its cladding within that. They join the group "The building with every roof shape" of that spec, where the helper is local. The close pictures are captured in the new spec of the pixel checks below, with the tolerance of `e2e/tests/scene-image-textures.spec.ts` (threshold 0.1, at most 1 percent of the pixels):

| Address                                               | Picture                                         | What to look for before accepting it                                                                                                                                                                                                                                                    |
| ----------------------------------------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `&scene=every-roof-building&paint=clad-building`      | `scene-every-roof-building-clad-webgl.png`      | Brick on every ground wall in view. The brick runs from the main front over the tee onto the wing front with no neutral patch and no break in color. Shingles on `upper-0`, the front of the upper story. The gables and the bays in the cladding of their story, both stacks in brick. |
| `&scene=every-roof-building-rear&paint=clad-building` | `scene-every-roof-building-rear-clad-webgl.png` | Stone on the far garden wall, board and batten on the garden wall in line with the main east wall, stucco on the back of the upper story, clapboard on its west side. Brick on the ground story where the porch leaves it in view.                                                      |
| `&scene=cladding-corner&paint=brick-and-siding`       | `scene-cladding-corner-webgl.png`               | Flemish bond on the south face and clapboard on the east face; the bed joints are level; headers and stretchers alternate in each course.                                                                                                                                               |
| `&scene=chimney-courses-close&paint=brick-stack`      | `scene-chimney-courses-close-webgl.png`         | Common bond on the south and the east face of the stack; the bed joints meet at the edge between the two faces and run on around the cap; a course of headers comes once in seven courses.                                                                                              |

A face of the building that stays flat where the list says it is clad is a defect of the outdoor faces work. Report it; do not patch it on this branch.

Pixel checks, in a new spec `e2e/tests/scene-cladding-courses.spec.ts`, with `&scene=cladding-close&paint=cladding:<id>`. The harness always draws through WebGL 2 (`SceneHarnessView` passes `forceWebGL`, and `scene-webgl` is the only GPU project), so these checks run on WebGL 2 alone:

- For each of the five bonds, read the center column of the frame: the bed joints (pixels nearer the mortar color than the brick color) repeat every 21.2 pixels, within 1 pixel, in a frame 240 pixels high. The joint under the eighteenth course (world heights 1209.1 to 1218.6) lies 2.8 to 5.8 pixels above the center row.
- For `clapboard`, the shadow lines repeat every 35.7 pixels.
- For Flemish bond, a row through the middle of a course holds vertical joints at two alternating distances, one twice the other.
- For `&scene=chimney-courses-close&paint=brick-stack`, read one column 20 pixels left of the center column and one 20 pixels right of it, between the roof and the cap: the bed joints lie at the same rows in both, within 1 pixel, because the camera stands on the diagonal of the corner. One face is in the sun and the other in shade, so tell joint from brick in each column against the lightest and the darkest pixel of that column. This is the check that the courses are level around the stack.
- Check once on darwin that the picture of one bond fails against the baseline of another, and that the close picture of the stack fails with no paint, so that the tolerance still tells them apart. Record the result in the pull request.

For WebGPU (#1411, "Done when": the same wall looks the same on WebGPU and WebGL 2), one test in the live 3D pane, in a new spec `e2e/tests/scene-live-view-brick-courses.spec.ts`:

- It uses `guardLiveSceneSupport` of `e2e/tests/live-webgpu.ts`. A file with the `scene-` prefix runs in the `scene-webgl` project, which has a WebGPU adapter on macOS. If the test is written as a journey for the `chromium` project instead, it also calls `configureGpuChromiumOnMac`. On the linux runners the WebGPU half skips itself, and the macOS live view job (`E2E_REQUIRE_WEBGPU=1`) must run it.
- It opens a planted project whose story is in Flemish bond. No planter of `src/e2e-storage-hook.ts` holds a cladding today, so the test adds one, or it opens the project of `openPlantedProject` and lays the bond through the picker.
- It moves close to a wall, stays outside the distance at which a near wall fades (`e2e/tests/journeys/wall-fade-by-distance.spec.ts`), reads a settled frame (`settledLiveFrame` of `e2e/tests/live-pane-frames.ts`), and finds the bed joints at an even spacing in one column.
- It runs the same reading again with WebGPU removed, as `e2e/tests/scene-live-view-webgl-fallback.spec.ts` does, and compares the two: the spacing within 1 pixel, and the mean color of the bricks and of the joints within a tolerance that two repeated captures on darwin give. Record that tolerance in the spec.

If the near wall fades in `cladding-close` (the near-wall transparency of `engine/scene/near-wall-transparency.ts`), move the camera back until it does not, keep the frame inside the limits of cycle 10, and change the numbers above in proportion.

The present baselines must not move. `e2e/tests/scene-color-accuracy.spec.ts` still reads flat colors, because no present store holds a cladding.

### Journeys

- New `e2e/tests/journeys/lay-a-wall-in-a-brick-bond.spec.ts`: draw a room, choose the outside of a wall, pick "Flemish bond", change the mortar color and the course height, save, reload, and find all three again; one undo takes the course height back. The Outside controls show the color names twice once a bond is chosen, so the journey finds the mortar chip within the group "Mortar" and the brick color among the buttons outside it.
- `e2e/tests/journeys/finish-a-chimney-stack.spec.ts` gains a test: pick "Common bond" for a stack, change the mortar, reload, and undo to the plain stack. The page-wide `swatch(page)` of that spec matches two buttons once "Common bond" is chosen, which fails in Playwright's strict mode, so the new test scopes its two locators as the unit tests of cycle 6 do. The present test stays as it is: its stack has no pattern.
- Rows in `e2e/journey-coverage.json` and `e2e/JOURNEYS.md` as the coverage gate asks.

### Checks, documents, and issues

- The full check chain, `pnpm rgb:audit`, and the green proofs of the `feat:` commits, which the coordinator's queue makes.
- No spec edit and no decision record. ADR-0312 stays free.
- The pull request closes #1410, #1411, and #1697. Its text says that corners are not part of it.
- Issues to file, each with the owner's sign-off on its milestone: "Turn brick bonds around a corner with closers" (with the sentences of BIA Technical Note 30 quoted in "Masonry sources"); "Offer more brick bonds and period brick sizes"; "Give the top of a chimney stack a mortar wash".
- A comment on #1697: the mortar color is included because the spec lists it for a stack; porch piers stay without patterns until they have texture coordinates.

## Defaults taken

1. **Corners are not built.** ADR-0296 defers them, and BIA Technical Note 30 shows that a correct corner needs closers at one place of a wall. That needs anchors for each face, the parity of the courses around the outline, and rules at openings and bays: a design of its own. The unit table of cycle 1 leaves room for a closer.
2. **Common bond has a header course every seventh course**, as the spec says. It is inside the range of the source. Fifth and sixth course variants are later entries.
3. **Running bond is the one-half running bond.** The one-third variant is for longer bricks than the modular one.
4. **One brick size: the US modular brick** (BIA Technical Note 10). The course height field changes the size of the whole pattern in proportion.
5. **The battens motif, the Mortar control, and the size field are not built here.** The wall cladding plan builds them; cycle 3 pins that they serve a bond.
6. **A stack lists stucco, coursed stone, and the five bonds, under the legend "Masonry".** "Cladding" would match the wall, but a stack is built of masonry and not clad in it.
7. **A stack gets the Mortar color and the course height.** The spec lists them for a stack, and it is later than the line of #1697 that leaves the mortar out.
8. **A stack with no entry keeps today's look**, and "Plain color" is the first choice of the picker. No stack changes when a file from an earlier version opens.
9. **Porch piers get no patterns.** The spec says so: they have no texture coordinates yet.
10. **No schema revision and no registry version change.**
11. **No decision record.** The sources are named in the test cases and in a comment of the registry file. The spec's own list of sources is not edited, because a spec edit needs a decision record and nothing in the spec is wrong.
12. **The texture is not flipped.** The cell is mirrored on a wall (fact 5), all five bonds are the same bond when mirrored, and a flip would move the present stone, shingle, and roofing pictures.
13. **The clad building is the test building with every roof shape plus a paint store.** A new building would repeat its geometry.
14. **The pictures show the motif kinds a cladding has**: `plain`, `laps`, `battens`, `courses`, `bond`. No cladding has the `seams` or the `blocks` motif.
15. **`bondCourseBricks` is public**, beyond the cell and the line test that the spec names, so that the source checks read as layouts and not as pixels.
16. **A shift is any finite number, taken modulo the length of its course.**
17. **The "Course height" field starts in feet or in meters**, as every length field does. A start in inches and in centimeters would read better for a course. That is a change to `CladdingValues`, which cycle 4 of the wall cladding plan builds, and not to the two files of cycle 6. It is an open question for the coordinator.
18. **The WebGPU check runs in the live 3D pane.** The harness draws through WebGL 2 only, and a second harness backend would move the meaning of every present baseline.
19. **In the clad building `wing-0` and `wing-1` stay in the brick of their story.** The single claddings go to walls that a camera sees: the two garden walls, the back of the upper story, and its front.

## Left out

- Corners with closers, and the registration of head joints at a corner: the issue above.
- More bonds: common bond with a header course every fifth or sixth course, a Flemish header course, English cross bond, garden wall bonds, one-third running bond. Period brick sizes and joint profiles. The issue above.
- A choice of the brick size apart from the course height.
- The top of a stack: it draws the pattern in plan. A mortar wash or a crown is the issue above.
- A break of the bond at the first corner of a stack whose perimeter is not a whole number of modules. On a default stack it is 1.6 mm.
- Patterns on porch piers.
- Relief of the joints in 3D (#1619).
- The band on the plan (#1409) and patterns drawn on the 2D plan.
