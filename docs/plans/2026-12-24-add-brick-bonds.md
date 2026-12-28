# Add Brick Bonds, Draw Them in 3D, and Finish a Chimney Stack in Masonry: Implementation Plan

Each cycle runs as red-green-blue: a failing test, the least code that passes it, then a review with a green proof of the commit and a refactor commit (or an empty marker commit). A pin is one `test:` commit that passes at once and needs no product code. The test author sees only the public signatures of this plan.

**Goal:** the cladding picker offers running, one-third running, common, English, Flemish, and stack bond, laid out as the masonry trade describes them, at any of twelve named brick sizes or at a typed one (#1410). A new bond starts at the US modular size. The 3D view draws their courses level around a building, and pictures guard that (#1411). A chimney stack can be finished in brick, stone, or stucco, with its mortar color and course height (#1697).

**Design:** ADR-0296 and the section "Exterior wall types and cladding finishes" of `docs/specs/2026-06-29-finishes-system.md`, steps 5, 9, and 11 of its build order. Read "The cladding registry" (the `bond` motif and the table of the six brick entries), "Colors and size on a clad face", and the rows on chimney stacks before the first cycle. "The spec" below means that section. The brick sizes are "The size of the brick" there and decision 7 of the record; both were revised with this plan on 2026-12-25, after the owner asked for all the sizes and for one-third running bond as a pattern of its own. This plan writes no decision record of its own, and the number ADR-0312 stays free.

**Architecture:** a bond is one more motif kind in `core/patterns/`: a list of courses, each a list of stretchers and headers with a shift. The motif holds the size of one brick, and a surface stores a size of its own beside the course height. One function gives the bricks of a course, and the cell, the line test, and the tests against the masonry sources all read it. The six entries join the cladding registry in `core/registries/`, so the swatches, the picker, and the Mortar control serve them. The named sizes are a registry beside it. The 3D materials read the motif at the stored size, and the size field of the wall cladding plan gains a list and two more lengths for a bond. A chimney stack gets a pattern family, the claddings that are not wood, and its Finish section gains the picker and the cladding values that the Outside controls of a wall already have. The render harness gains paint stores and three camera states for the pictures.

**Tech stack:** TypeScript, React, Vitest, Storybook, Three.js in `engine/` only. Playwright only after the cycles.

Cycles 1 to 9 are #1410 and the unit-level part of #1411. Cycles 10 to 12 are #1697. Cycles 13 to 15 prepare the pictures of #1411.

## Global constraints

- `core/` imports no React and no Three.js; `editor/` does not import `engine/`. Every stored change goes through `dispatch(command)`.
- ESLint: 40-line functions, 300-line files, 3 parameters, complexity 10, no magic numbers, no nested ternary. A component file exports components only.
- One schema revision, for the optional `brick` of a `pattern` treatment (cycle 4). A bond is otherwise a `pattern` treatment with a new id, under keys that exist when this branch starts. Never edit a published schema folder. The drift test compares the published schema with the types, comments included, so the field, its comments, and the revision land in one commit, and no later cycle edits a comment of `BrickSize` or of `SurfaceTreatment`.
- `CLADDING_PATTERN_REGISTRY_VERSION` stays 1: no release has the registry yet, and an added entry has not raised the version of the floor or the roofing registry.
- This plan adds two component files, `editor/paint/brick-size-fields.tsx` and `editor/paint/cladding-size-field.tsx` (cycle 7). They and any that a refactor splits out need a story beside them or an entry in `scripts/story-coverage/uncovered-components.ts`.
- Test cases that check a bond name their source in the case title or in a comment above the case: "BIA Technical Note 30" or "BIA Technical Note 10" (see "Masonry sources"). A case that checks a brick size names the source of its row.
- In code, notes, and tests, "actual" is the size of the brick alone and "nominal" is the brick with its joint. (Note 10 calls the first one "specified" and keeps "actual" for one measured brick.) A number with no word beside it is actual.
- US spelling, no em-dashes, invented buildings only, no names of other planner products and no names of brick makers.
- `refactor:` commits never edit test bodies. No commit has a trailer. Never use `git stash`.

## Order with the other branches

This branch starts from `feat/clad-an-exterior-wall`. That branch holds `feat/show-pattern-swatches`, `feat/draw-the-outdoor-faces-of-a-wall`, cycles 1 to 5 of the stone sills plan, and the cycles of the wall cladding plan (`docs/plans/2026-12-24-clad-an-exterior-wall.md`) as they land. Before cycle 1, replay the `docs:` commits of `feat/add-brick-bonds` onto it: this plan, the brick sizes in the spec, and decision 7 of ADR-0296. The base changed the same two documents in other places. If a hunk does not apply, keep both texts.

A cycle starts when the cycles it needs are on the base. Check each name of its row before the cycle, and stop if one is missing.

| Cycles of this plan | Cycles of the wall cladding plan on the base                 | What they use from the base                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 to 3              | 1 to 4 (commit `ab20e4dd4`)                                  | `PatternCell`, `CellLineTest`, `LeastLine`, `patternShape(motif)` with `lineTest(leastLine)` and `lineWidth`, `rasterPatternSwatch`, `core/patterns/pattern-raster-test-support.ts`, and the registry sweeps of `core/patterns/`. The motifs `plain`, `laps`, `battens`; `CladdingMaterial`, `CladdingPattern`, `builtinCladdingPatterns` with five entries; `patternFamilyFor(surface)` and `takesCladding(surface)`. |
| 4                   | 5                                                            | The schema revision with the two cladding keys, and `core/format/codec/encode-document-claddings.test.ts` as the model of the new test.                                                                                                                                                                                                                                                                                |
| 5 to 7              | 8 for the last sentence of case 9 in cycle 5; 4 for the rest | "Plain color", `PatternFinish`, and `patternInColor`; `PatternPicker({ surface, treatment, dispatch })`; `CladdingValues`; `startUnits` of a length field and `CLADDING_FIELD_UNITS`; the size check of `paint/assign`; `paint/set-entries`.                                                                                                                                                                           |
| 8                   | 9 for case 5; 5 for the rest                                 | "Apply to every story" and "Use the story's cladding" (case 5); `encode-document-claddings.test.ts` as the model of the file test (case 4).                                                                                                                                                                                                                                                                            |
| 9                   | 4                                                            | `exteriorRegionRef(wallId, side)` and `wallFaceUv`.                                                                                                                                                                                                                                                                                                                                                                    |
| 10 to 12            | 4                                                            | `patternFamilyFor`, `PATTERN_LEGENDS` of the picker, and `CladdingValues`. Cycle 11 follows the order of controls of `editor/plan/outside-finish-controls.tsx`, which cycle 7 of that plan adds, and does not import it. Cycles 10 and 12 need no more than cycle 5 of this plan.                                                                                                                                      |
| 13 to 15            | 4                                                            | The `story-exterior` ref, `outdoorFaces(geometry)`, the drawing of a story's cladding on every outdoor face and on a gable with no finish of its own, `PREFIXED_PAINT_STORES` in `app/harness-paint.ts`, and `app/harness-environment-image-textures.ts`.                                                                                                                                                              |

If cycle 8 of the wall cladding plan is not on the base when cycle 5 is written, cycle 5 leaves the last sentence of its case 9 out, and the cycle that builds `paint/set-entries` takes the check from `core/paint/pattern-length-rules.ts` with that case.

More branches touch the same code:

- The stone sills (ADR-0310) read `material` of a cladding entry. A bond has `material: 'brick'`, so they need no edit. Cycle 10 of the stone sills plan waits for cycle 3 of this plan: it lays a story in `brick-running-bond`, so that id does not change. It also adds a row to `NAMED_PAINT_STORES` in `app/harness-paint.ts` and a case to `app/harness-paint.test.ts`, as cycles 13 and 14 do. Whoever lands second keeps both rows.
- The schema revision is the next free one on the branch when cycle 4 starts (see "The number" there). The finish regions and the interior walls each take one too. A branch that joins first takes its number first, and each one that joins later is renumbered at its join.
- The finish regions (`feat/divide-finishes-on-walls-and-ceilings`) take a schema revision too, and change `core/model/paint.ts` and `core/commands/handlers/paint-commands.ts`, where cycles 4 and 5 work. Whoever lands second keeps both fields and both checks.
- The interior wall finishes (ADR-0314) give the whole side of a wall a family of its own in `patternFamilyFor`, a motif of their own in `core/patterns/pattern-motif.ts` and `core/patterns/pattern-shape.ts`, and more names in `editor/paint/cladding-values.tsx`. Whoever lands second keeps both tests of the family, both motif kinds, and both sets of names.
- `feat/finish-a-porch-from-the-inspector` adds porch kinds to `patternFamilyFor` and `PATTERN_LEGENDS`. Cycle 10 adds the `chimney` test and the `chimney` legend beside them. Porch piers stay without a family here.

## Facts this plan relies on

Read from the code on 2026-12-26, on `feat/clad-an-exterior-wall` at `ab20e4dd4`, which has cycles 1 to 4 of the wall cladding plan.

1. **What the wall cladding plan has built.** The `battens` motif and the "Board and batten" entry that #1410 names are cycles 1 and 2 of `docs/plans/2026-12-24-clad-an-exterior-wall.md`. The Mortar control and the size field are its cycle 4 (`CladdingValues` in `editor/paint/cladding-values.tsx`), which decides by `material`: brick and stone get the group "Mortar" and the field "Course height". Its size fields start in inches or millimeters already. For a bond, this plan keeps its Mortar control and its "Course height" field and adds the list and the two lengths beside them (cycle 7). Cycle 8 pins the rest.
2. **No `bond` kind exists.** `PatternMotif` (`core/patterns/pattern-motif.ts`) has `courses`, `seams`, `blocks`, `plain`, `laps`, and `battens`. `patternShape` (`core/patterns/pattern-shape.ts`) is the one switch over the kinds, with one `<kind>CellSize` and one `<kind>LineTest` from `core/patterns/<kind>-raster.ts` for each. It gives `{ cell, lineTest, lineWidth, unitSize }`; `rasterPattern`, `rasterPatternSwatch`, `motifUnitSize`, and `patternTiling` go through it.
3. **`rasterPattern` samples the center of each pixel**: pixel column `x` and row `y` test the point `((x + 0.5) * cell.width / raster.width, (y + 0.5) * cell.height / raster.height)`, and row 0 is the bottom of the cell. The half pixel is `HALF_PIXEL`, in `core/patterns/pattern-pixels.ts`. A raster is not always 256 pixels square: on each axis its side is the smallest of 256, 512, 1024, and 2048 whose pixels are no wider than `lineWidth` of the shape (`sideInPixels` in `core/patterns/pattern-raster.ts`, rule 3 of ADR-0324), and the line test gets one pixel as the least line. So a joint is at least one pixel wide in every raster. The six bonds in the twelve listed sizes all give 256 by 256, where the formula above has 256 in both places; a typed size can give more (cycle 1, cases 15 and 16). `rasterPatternSwatch` reduces its points to the cell first. The line test repeats with the cell anyway, so that a test can ask at any point of a wall. Derive the edge pixels of any motif from pixel centers: a line from 0 to 8 mm in a cell 128 mm high covers the rows 0 to 15.
4. **The 3D view needs code only for the size of the brick.** `SurfaceMaterialProvider.placement` (`engine/materials/surface-material-provider.ts`) gives `patternTiling(pattern.motif, treatment.scale)` for any pattern that `builtinSurfacePatterns` holds, and the pattern texture is `rasterPattern` of the motif with `flipY` false and repeat wrapping (`engine/materials/pattern-material.test.ts`). Both read the motif of the registry entry, and `PatternTextureCache.get(patternId, motif, colors)` (`engine/materials/pattern-texture.ts`) keys a texture by pattern id and colors, so two walls in one bond with two brick sizes would share a texture. Cycle 6 changes these three places. What #1411 still needs after that is pins and pictures.
5. **The cell is mirrored top to bottom on a wall.** `tiledUv` (`core/scene/surface-uv.ts`) gives `v = -upward / tileHeight`, and the bottom row of the raster lies at `v = 0`. So going up the wall reads the cell from its top down: the courses of a motif appear in reverse order, each course has its bed joint at its top, and a bed joint fills the joint width just below each multiple of the course height above the world datum. With common bond the header course is the first course above the datum. Every check of cycle 3 is a relation between neighboring courses that holds in both directions, so the mirrored cell is the same bond and the texture is not flipped. Do not change `engine/materials/pattern-texture.ts`.
6. **`wallFaceUv` measures `u` from the plan origin and `v` from the world datum**, not from the start or the foot of a wall. So bed joints are level around a corner and from story to story, and head joints run on along walls in line. At a corner the head joints of the two faces do not register (spec, and "Left out").
7. **A stack already has texture coordinates.** `buildChimneySegment` (`engine/scene/chimney-builder.ts`) draws every mesh with the role `masonry` and the ref `node.surface`. On the sides, `u` counts around the stack from the first corner and `v` is the world height (`origin.height = -placement.floorElevation`). The cap has its own frame around its wider corners. The top face is laid out as a floor. `engine/scene/chimney-builder.test.ts` pins the side and the top coordinates against a recorded placement.
8. **A default stack is 610 by 610 mm** (`DEFAULT_CHIMNEY_WIDTH_MM`, `DEFAULT_CHIMNEY_DEPTH_MM`). Its perimeter of 2440 mm is twelve modules of the modular brick plus 1.6 mm, so a bond in the default size closes around it with a seam of 1.6 mm at the first corner, and the other corners fall at most 1.2 mm from a joint. In another size the seam is a cut brick.
9. **The stack's Finish section** (`editor/elements/chimney/chimney-finish-section.tsx`) renders `SectionLabel` "Finish" and one `ColorPicker` with `recent={[]}`. `ChimneyInspector` has `preferencesForUnits(project.meta.units)` at hand. `patternFamilyFor` (`core/registries/surface-patterns.ts`) is three tests in a row and then `undefined`, which a `chimney` ref gets today; `core/registries/surface-patterns.test.ts` lists "a chimney" among the surfaces with no family. The legends of the picker are the map `PATTERN_LEGENDS` in `editor/paint/pattern-picker.tsx`, read after `takesCladding`.
10. **The test building** `everyRoofProject()` (`bridge/react/every-roof-harness-fixtures.ts`, scenes `every-roof-building` and `every-roof-building-rear`) has what #1411 lists: an outside corner, two stories (`ground`, `upper`), gables, three bays, a courtyard (room record `court`), and two stacks (`main-stack`, `wing-stack`). Its walls, by their center lines in plan: `main-0` is the front from (100, 100) to (9900, 100), `main-1` the east wall to (9900, 6900), `main-2` the back, and `main-3` the west wall; `upper-0` to `upper-3` stand over them. `wing-0` is the wing front from (9900, 100) to (13900, 100), `wing-1` the far east wall of the wing and the court to (13900, 8900), `wing-2` the far garden wall to (9900, 8900), `wing-3` the garden wall from there to (9900, 6900), and `wing-back-0` the wing back at y 5000. The one tee whose through face is clad and in view is at (9900, 100): `main-0` and `wing-0` run in line and `main-1` meets them from behind. The front camera (`every-roof-building`) stands at x 8820 before the front, and the rear camera (`every-roof-building-rear`) at x -2450 behind the back. So neither sees a face that looks toward greater x: the outer face of `wing-1`, the east face of `main-1` and of `wing-3`, and with them the tee at (9900, 6900). The rear camera sees the far face of `wing-2`, the west face of `wing-3`, the back and the west side of the upper story. The roof of `wing-porch` stands before `wing-0` from x 10500 to 13500, so the front camera sees that wall beside the tee and little more of it. The clad building is this fixture with a paint store. No new geometry fixture.
11. **The harness room** of the `image-textures` scene is 6000 by 4000 mm on story `demo`, with walls `south`, `east`, `north`, `west`, a door centered at x 1500 in the south wall, and an inner wall `return` at x 2500. The room lies on the `left` of each wall and the weather on the `right`. Walls are 114 mm thick, so the outer face of the south wall is at world z 57 and that of the east wall at x 6057. The room extends toward negative z. The state `image-textures-exterior-close` looks square at the south face from 1800 mm at x 4000 and height 1200, with a 75 degree vertical field of view. `resolveHarnessPaint` does not depend on the scene.
12. **No file format text lists pattern ids.** `docs/specs/2026-06-10-vernacular-floor-plan-format.md` describes a `pattern` by `patternId`, `scale`, and colors. A build that does not know a bond id draws the first color flat (`patternParameters`).
13. **An older build keeps a brick size it does not know.** Every released build is one: 0.5.0 has neither the bonds nor `brick`. It reads a file of a later revision tolerantly and says that a newer build wrote it (ADR-0178). On a save, `graftUnionWithTable` (`core/format/codec/graft.ts`) puts an unknown key back on a treatment whose `kind` did not change, and drops it when the kind changed. So the brick survives an edit elsewhere, and a chimney that is painted a plain color there loses it with the bond. One more case: a bond that such a build turns into slate keeps the kind `pattern`, so the graft leaves a `brick` on the slate. Nothing reads it there, no rule judges it, and a bond chosen later starts at the default (cycle 5).
14. **A length field reads fractions.** `parseLength` takes `7 5/8 in` and `3/8"`. `formatEntryMagnitude` shows whole millimeters and two decimals of an inch, and a field that shows a rounded value writes nothing when it is left. A typed text that equals the shown one stands for the stored value too. So `10` typed over a joint of 9.5 mm in millimeters changes nothing, while `10.0` or `3/8 in` does. The difference is at most half a millimeter, so the plan leaves it.
15. **A copy and paste carries no finish.** `ClipboardSnapshot` (`core/clipboard/clipboard.ts`) holds walls, openings, dimensions, and bays, and no paint. So the rules of ADR-0325 for fields of a newer build never meet a `brick`. If a later change copies finishes, a paste that leaves `brick` out still draws: the default brick at the stored course height.
16. **A project that is opened is checked against the rules of the commands.** `ruleBreaksOf` (`core/model/rule-breaks-of.ts`) lists the breaks, and `core/model/rule-breaks-of-each-rule.test.ts` fails for a rule that a command can break and that neither a stored sample nor the list of excuses names. It does not read `paint` today.
17. Any value below that a renderer gives by eye (colors, roughness, camera numbers marked "suggested") is not pinned by a test.

**The issues against the code.** #1410 asks for corners: ADR-0296 (decision 10) defers them, and the sources below show why a repeat cell cannot draw them. #1411 asks to "draw" the bonds in 3D: fact 4. #1697 says the mortar color is out of its scope: the material table of the spec lists a Mortar color for brick and stone on a stack, and the spec is later, so the control is in (cycle 11).

## Masonry sources

The bonds rest on two free documents of the Brick Industry Association, read on 2026-12-24.

- **BIA Technical Note 30**, "Bonds and Patterns in Brickwork", March 1999: `https://www.gobrick.com/media/file/30-bonds-and-patterns-in-brickwork.pdf`
- **BIA Technical Note 10**, "Dimensioning and Estimating Brick Masonry", February 2009: `https://www.gobrick.com/media/file/10-dimensioning-and-estimating-brick-masonry.pdf`

| What                | The source says                                                                                                                                                                                                                                                                                                                                                   | What cycle 3 checks                                                                                                                                         |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Five of the bonds   | Note 30: "five basic structural bonds commonly used today ... Running bond, common or American bond, Flemish bond, English bond and block or stack bond"                                                                                                                                                                                                          | The entries, in the order of the spec.                                                                                                                      |
| Modular brick       | Note 10, Table 1: nominal 4 by 2 2/3 by 8 in. (102 by 68 by 203 mm), joint 3/8 in. (9.5 mm), "3C = 8 in."; "three courses (three brick and three mortar joints) equaling 8 in. (203 mm)"                                                                                                                                                                          | Module 203.2, joint 9.5, course 67.7, and three courses within 0.2 mm of one module. A header with its joint is 101.6, the nominal 4 in.                    |
| Running bond        | Note 30: "consists of all stretchers". Note 10: "one-half running bond is the basic pattern ... approximately half of the brick's length overlaps the brick below"                                                                                                                                                                                                | Every brick is a stretcher; each starts half a module from the bricks of the course below.                                                                  |
| One-third running   | Note 30, Figure 3, draws "1/3 Running Bond" beside "Running Bond": every second course is moved by a third of a brick, and the course after it is back in line with the first. Note 10: "select one-half running bond for applications when brick width is one-half of brick length; select one-third running bond when brick width is one-third of brick length" | An entry of its own. Every brick is a stretcher, each starts a third of a module from the nearest brick of the next course, and the repeat has two courses. |
| Common bond         | Note 30: "a variation of running bond with a course of full length headers at regular intervals ... Header courses usually appear at every fifth, sixth or seventh course"                                                                                                                                                                                        | One course of headers alone in a repeat of seven; the other six in one-half running bond; the interval lies between five and seven.                         |
| English bond        | Note 30: "alternate courses of headers and stretchers. The headers are centered on the stretchers and joints between stretchers in all courses are aligned vertically"                                                                                                                                                                                            | Two courses, one of each; each header is centered on a stretcher or on a joint between two stretchers, and both occur.                                      |
| Flemish bond        | Note 30: "Each course of brick consists of alternate stretchers and headers, with the headers in alternate courses centered over the stretchers in the intervening courses"                                                                                                                                                                                       | Each course alternates; the center of each header is the center of a stretcher of the other course.                                                         |
| Stack bond          | Note 30: "purely a pattern bond. There is no overlapping of units since all vertical joints are aligned"                                                                                                                                                                                                                                                          | One course of stretchers in the repeat, so every vertical joint stands over the one below.                                                                  |
| Overlap             | Note 30 names stack bond as the one bond with no overlap.                                                                                                                                                                                                                                                                                                         | In the other five bonds no brick of a course starts where a brick of the next course starts.                                                                |
| Corners (not built) | Note 30: "For common bond, a three-quarter brick should start each way from the corner at the header course." Flemish and English corners need a "Dutch corner" or a "queen closure"                                                                                                                                                                              | Nothing. A closer is a brick of a third length at one place of a wall, which a repeat cell cannot hold. See "Left out".                                     |

The table of the spec was checked by hand against these sentences, with a module of 400 and two headers to a stretcher: Flemish course 0 has joints at 0 and 400 and course 1 at 100 and 300, so the header centers 500 and 200 are the stretcher centers of the other course. The English header course has header centers at 200 and 400, the center of a stretcher and the joint between two. In headers of common bond the joints stand at 0.5 and 1.5, and the stretcher joints at 0 and 1. With three headers to a stretcher the numbers are, in headers: Flemish joints at 0 and 3 against 1 and 2, English 0 against 0.5, 1.5, and 2.5, and common 0 against 1 and then 1 and 0 against 0.5, 1.5, and 2.5. No joint stands over another. Three courses of 67.7 are 203.1.

The review of 2026-12-25 laid all six bonds in all twelve sizes, and in a brick four headers long, by a script that follows the rule of cycle 1. Every course fills its cell. In the five bonds that overlap, the nearest joints of two neighboring courses are half a header apart or more. In one-third running bond they are a third of a module apart: 67.7 mm in `modular`, 101.6 in `norman` and `roman`, 103.7 in `roman-1889`. The mortar takes 9 to 24 percent of the area. Each of these 72 textures is 256 pixels on both axes. The thinnest joint in them is 2.7 pixels, the bed joint of common bond in `us-face-1900`. The swatches show the default brick alone. No line of a swatch is thinner than a sixty-fourth of its height, two pixels of 128 (ADR-0299), and the joint of 9.5 mm is more than that in all six: 2.6 pixels in common bond, whose swatch is one cell of 473.9 mm high.

### The sizes in the list

Actual sizes, without mortar, as length by height by width. The registry (cycle 2) stores the last columns in millimeters. The source of the length and the height is not always the source of the joint, so both are named. The course is the coursing of the source where it gives one, and the height plus the joint elsewhere. For `modular`, `us-standard`, and `norman` the two differ: 2 1/4 and 3/8 in. are 66.7 mm and three courses in 8 in. are 67.7, because the bed joint is laid a little thicker ("Actual bed joint thicknesses vary based on vertical coursing", A). The motif has one joint width, so the drawn brick is 1 mm higher there.

| Id                      | Name                         | Group      | Actual size (in.)       | Joint (in.) | Courses         | Length | Width | Joint | Course | Source                                                                            |
| ----------------------- | ---------------------------- | ---------- | ----------------------- | ----------- | --------------- | ------ | ----- | ----- | ------ | --------------------------------------------------------------------------------- |
| `modular`               | Modular                      | made today | 7 5/8 x 2 1/4 x 3 5/8   | 3/8         | 3 in 8 in.      | 193.7  | 92.1  | 9.5   | 67.7   | A, Table 1 (nominal 8 x 2 2/3 x 4)                                                |
| `us-standard`           | Standard, 1920               | made today | 8 x 2 1/4 x 3 5/8       | 3/8         | 3 in 8 in.      | 203.2  | 92.1  | 9.5   | 67.7   | A, Table 2; D and E for its date (they give a width of 3 3/4)                     |
| `engineer-modular`      | Engineer modular             | made today | 7 5/8 x 2 13/16 x 3 5/8 | 3/8         | 5 in 16 in.     | 193.7  | 92.1  | 9.5   | 81.3   | A, Table 1 (nominal 8 x 3 1/5 x 4)                                                |
| `norman`                | Norman                       | made today | 11 5/8 x 2 1/4 x 3 5/8  | 3/8         | 3 in 8 in.      | 295.3  | 92.1  | 9.5   | 67.7   | A, Table 1 (nominal 12 x 2 2/3 x 4)                                               |
| `roman`                 | Roman                        | made today | 11 5/8 x 1 5/8 x 3 5/8  | 3/8         | 2 in 4 in.      | 295.3  | 92.1  | 9.5   | 50.8   | A, Table 1 (nominal 12 x 2 x 4)                                                   |
| `uk-metric`             | UK metric                    | made today | 215 x 65 x 102.5 mm     | 10 mm       | 75 mm each      | 215    | 102.5 | 10    | 75     | F (coordinating size 225 x 75 x 112.5 mm)                                         |
| `us-common-1889`        | Common brick, 1889           | older      | 8 1/4 x 2 1/4 x 4       | 1/4         | 2 1/2 in. each  | 209.6  | 101.6 | 6.4   | 63.5   | B, section 230: adopted by two trade associations in 1887 and 1889; joint: B, 234 |
| `us-common-new-england` | Common brick, New England    | older      | 7 3/4 x 2 1/4 x 3 3/4   | 1/4         | 2 1/2 in. each  | 196.9  | 95.3  | 6.4   | 63.5   | B, section 230: "averages about"; the same in C; joint: B, 234                    |
| `us-common-west`        | Common brick, Western States | older      | 8 1/2 x 2 1/2 x 4 1/8   | 1/4         | 2 3/4 in. each  | 215.9  | 104.8 | 6.4   | 69.9   | B, section 230: "in most of the Western States"; the same in C; joint: B, 234     |
| `us-face-1900`          | Pressed face brick           | older      | 8 3/8 x 2 3/8 x 4 1/8   | 3/16        | 2 9/16 in. each | 212.7  | 104.8 | 4.8   | 65.1   | B, section 230: "the prevailing size for pressed brick"; joint: B, 235            |
| `roman-1889`            | Roman, 1889                  | older      | 12 x 1 1/2 x 4          | 1/4         | 1 3/4 in. each  | 304.8  | 101.6 | 6.4   | 44.5   | D: adopted in 1889; B, section 230, gives the same size; joint: B, 235            |
| `us-handmade-1700s`     | Handmade, early 1700s        | older      | 9 x 2 1/2 x 4           | 1/2         | 3 in. each      | 228.6  | 101.6 | 12.7  | 76.2   | G for the size; H for the joint, at its upper end. The least certain row          |

The notes of the entries, in the same order:

| Id                      | Note                                                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `modular`               | 7 5/8 by 2 1/4 in., 3/8 in. joint (nominal 8 by 2 2/3 in.). The usual brick of the United States today.                                    |
| `us-standard`           | 8 by 2 1/4 in., 3/8 in. joint. The United States standard from about 1920, still made.                                                     |
| `engineer-modular`      | 7 5/8 by 2 13/16 in., 3/8 in. joint. A taller brick of today, five courses in 16 in.                                                       |
| `norman`                | 11 5/8 by 2 1/4 in., 3/8 in. joint (nominal 12 by 2 2/3 in.). Around 1920 it was 12 by 2 3/4 in. Usually laid in one-third running bond.   |
| `roman`                 | 11 5/8 by 1 5/8 in., 3/8 in. joint (nominal 12 by 2 in.). The long, low brick as it is made today. Usually laid in one-third running bond. |
| `uk-metric`             | 215 by 65 mm, 10 mm joint. The usual brick of the United Kingdom today.                                                                    |
| `us-common-1889`        | 8 1/4 by 2 1/4 in., 1/4 in. joint. The United States trade standard for common brick by 1889.                                              |
| `us-common-new-england` | 7 3/4 by 2 1/4 in., 1/4 in. joint. About average for New England in the 1890s.                                                             |
| `us-common-west`        | 8 1/2 by 2 1/2 in., 1/4 in. joint. Usual in most of the Western States in the 1890s.                                                       |
| `us-face-1900`          | 8 3/8 by 2 3/8 in., 3/16 in. joint. The smooth front brick of the 1890s, with thin joints.                                                 |
| `roman-1889`            | 12 by 1 1/2 in., 1/4 in. joint. The size the United States trade adopted in 1889.                                                          |
| `us-handmade-1700s`     | 9 by 2 1/2 in., 1/2 in. joint. Set by law in 1703 and 1711; later bricks were often smaller. Measure yours.                                |

The last sentence of `norman` and `roman` rests on the rule of Note 10 quoted in the table of the bonds. `roman-1889` does not have it, because no source read here says how that brick was laid. The sentence is a hint and nothing more: a choice of a size never changes the bond, and a choice of a bond never changes the size.

The sources, read on 2026-12-25 and opened again for a second check of every number on the same day:

- **A.** BIA Technical Note 10, February 2009, Tables 1 and 2 (address above). A nominal size is the brick "plus the intended thickness of its intended mortar joint". Table 2 lists bricks that are not modular, with no nominal size. Both tables call the sizes "specified dimensions". "Some manufacturers may use a brick designation different from that shown." It gives the joint of 1/2 in. too, with bricks 1/8 in. smaller and the same courses.
- **B.** F. E. Kidder, "Building Construction and Superintendence", Part I, "Masons' Work", 1898, sections 230, 234, and 235 (pages 202 to 207), read in the scan because the text layer loses the fractions: `https://archive.org/details/buildingconstruc01kiddiala`. "In this country there is no legal standard for the size of bricks, and the dimensions vary with the maker and also with the locality." Common brick is laid in a bed "at least 3/16 and not more than 3/8 of an inch thick"; joints of 3/4 in. are "not uncommon". Joints of face brick "should not exceed 3/16 of an inch", but with long, low brick "the horizontal joints are made 1/4 of an inch". The 1/4 in. joint of the three common bricks is the most that the rule of section 234 for a whole wall allows: the height of eight courses "should not exceed by more than 2 inches the height of eight courses of the same brick laid dry". With it two headers and a joint are exactly one stretcher in all three. The standard of 1887 and 1889 has a face brick too, 8 3/8 by 4 1/8 by 2 1/4 in.; `us-face-1900` takes the "prevailing size", 1/8 in. higher.
- **C.** F. E. Kidder, "The Architects' and Builders' Pocket-Book", page 1455, in an edition with notes dated 1915: `https://archive.org/details/buildearchitects00kiddrich`. It repeats the sizes of B and adds 8 1/4 by 4 by 2 1/2 in. as a second common standard.
- **D.** G. A. Hool and N. C. Johnson, "Handbook of Building Construction", 1920, page 915: `https://archive.org/details/handbookbuildin00hoolgoog`. Building and face brick of 2 1/4 by 3 3/4 by 8 in., adopted by three associations in 1918 and 1920; Roman brick of 1 1/2 by 4 by 12 in., adopted in 1889; Norman brick of 2 3/4 by 4 by 12 in., with no year. The fractions were read in the scan.
- **E.** Bureau of Standards, Circular 109, "Sand-Lime Brick", January 1921, section 6, which prints the standard specification for building brick: the same standard size of 2 1/4 by 3 3/4 by 8 in., adopted by the American Society for Testing Materials in 1920. `https://www.govinfo.gov/content/pkg/GOVPUB-C13-e0a3f4809397be4cbfeb77507c673889/pdf/GOVPUB-C13-e0a3f4809397be4cbfeb77507c673889.pdf`
- **F.** Brick Development Association, "Designing to Brickwork Dimensions", 2023, pages 6 and 7: work size 215 by 102.5 by 65 mm, "nominal 10mm mortar joints", co-ordinating size 225 by 112.5 by 75 mm.
- **G.** Two web pages on local history report that a Massachusetts act of 1711 (`https://historicipswich.net/83-high-street/`) and a New York law of 1703 (`https://archinect.com/blog/article/150038321/a-history-of-the-new-york-city-brick-and-how-it-got-laid`) both set 9 by 4 by 2 1/2 in. The acts themselves were not read. The first page links to O. W. Carroll, "Early Brick Laws in Massachusetts", by a restoration architect of the National Park Service, which quotes the earlier law of 1679: "nine inches long, two and a quarter inches thick, and four and an half inches broad". The first page adds that "between 1750 and 1780, bricks diminished in size despite the law", down to about 7 1/4 by 1 3/4 by 3 1/2 in. So the name says "early 1700s".
- **H.** National Park Service, Preservation Brief 2, "Repointing Mortar Joints in Historic Masonry Buildings", figure 19: "Mortar joints of 18th century brick buildings were often as much as 1/2 inch wide". `https://www.nps.gov/orgs/1739/upload/preservation-brief-02-repointing.pdf`

**How far to trust the older sizes.** They are averages and trade standards, not the size of a house. Region mattered as much as date: B has New England bricks 3/4 in. shorter than those of the Western States in the same year, and no source here gives a size for the South or the Middle Atlantic. The hard bricks of one kiln load were up to 3/16 in. smaller than the soft ones (B). So the notes say "about" and "usual", and the last one tells the user to measure.

**Not in the list,** though a source has them: queen and king (A, Table 2, with a range of sizes for each and a width that is not half of the length; veneer brick), engineer standard and closure brick, utility and the 16 in. bricks (A), the second common standard of C, the Norman brick of 1920 (D gives no year of adoption; the note of `norman` names it), and the English sizes of before 1965, for which the sources disagree. "Oversize" is a word of the trade and not one size in A. A typed size covers all of them.

## Review focus

1. The bricks of a course have one source, `bondCourseBricks`. The line test and the source checks of cycle 3 both read it, so a check cannot pass on a layout that the raster does not draw.
2. A vertical joint that starts near the right edge of the cell goes on at the left edge, and the line test repeats with the cell in both directions. A seam in the texture would show on every wall.
3. The header course of common bond comes once in seven courses, and its headers do not stand over the joints of the stretcher courses beside it.
4. A stack lists no siding, and a stack with no paint entry looks as it does today.
5. Leaving a size field without a change writes nothing. A field can show 67.7 mm as 68, and the stored size must not follow the rounding.
6. No present picture moves except the ones named in "After the cycles".
7. On a stack in brick or stone every color name stands twice in the Finish section, once among the colors and once in the group "Mortar". A test or a journey that finds a chip by its name alone finds two.
8. The size of a brick has one home for each length: `scale` for the course and `brick` for the rest. A second copy of the course height, in the code or in the file, is a defect.
9. Two walls in one bond and color but two sizes must not share a texture. The 3D view would draw one of them in the wrong bricks.
10. Running bond is moved by half a brick in every size and one-third running bond by a third in every size. No code picks a bond by the length of the brick or a size by the bond.
11. No bond may line up the joints of two neighboring courses at any listed size. Bricks that are three headers long are where a layout made for two breaks.
12. A note says "nominal" wherever it gives a nominal size, and every period claim in it stands in the sources table.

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
      /** A stretcher plus one vertical joint. */
      stretcherModule: number
      /** How many headers with their joints fill one stretcher module: 2, or 3 for a long brick. */
      headersPerStretcher: number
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
    /** The course is moved toward greater x by the sum of these. Empty means not moved. */
    shift: readonly BondStep[]
  }
  /** A part of a stretcher module or of a header module, joint included. */
  export type BondStep = 'half-stretcher' | 'half-header' | 'third-stretcher'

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

  Also used: `patternShape(motif)`, which gives `{ cell, lineTest, lineWidth, unitSize }`; `rasterPattern(motif, colors)`, which gives `{ width, height, pixels }`; `rasterPatternSwatch(motif, colors, size)`, `motifUnitSize(motif)`, `patternTiling(motif, unitSize)`, and the helpers of `pattern-raster-test-support.ts`. `BondCourse`, `BondUnit`, and `BondStep` are exported from `core/index.ts` beside `PatternMotif`.

- **The rule:** a header is `stretcherModule / headersPerStretcher` long, joint included, and `headersPerStretcher` is a whole number, so every course is a whole number of headers long. A course is as long as its unit list. The cell is as wide as the least common multiple of the lengths of its courses and `courses.length` courses high. Course `i` fills the heights from `i * courseHeight`. A bed joint lies at the bottom of every course and a vertical joint at the start of every brick. The first brick of a course starts at the sum of the steps in `shift`, taken modulo the length of the course, so three half stretchers on a course of stretchers equal one. A header has a step of its own, so that a header stays over the middle of a stretcher whether two or three headers fill the stretcher. A third of a stretcher is a third of its module in every brick. It is one header only where three headers fill the stretcher.
- **Motifs of the cases** (S is a stretcher, H a header; a course is written as its units and its shift, and in a shift S is half a stretcher, H half a header, and T a third of a stretcher; each has 2 headers for one stretcher unless it says 3):
  - `HALF`: module 256, course 64, joint 8; courses `[S] []`, `[S] [S]`.
  - `FLEMISH`: module 400, course 100, joint 10; courses `[S, H] []`, `[S, H] [S, H]`.
  - `ENGLISH`: module 400, course 100, joint 10; courses `[S] []`, `[H] [H]`.
  - `MIXED`: module 400, course 100, joint 10; courses `[S, H] []`, `[S] []`.
  - `THIRD`: module 600, course 100, joint 10; courses `[S] []`, `[S] [T]`.
  - `LONG_FLEMISH`: as `FLEMISH`, but module 600 and 3 headers. `LONG_ENGLISH`: as `ENGLISH`, but module 600 and 3 headers.
- **RED cases:**
  1. Cells: `HALF` is 256 by 128, `FLEMISH` 600 by 200, `ENGLISH` 400 by 200, `MIXED` 1200 by 200 (the least common multiple of 3 and 2 headers, not the greater of the two), `THIRD` 600 by 200, `LONG_FLEMISH` 800 by 200, and `LONG_ENGLISH` 600 by 200. `patternShape(m).cell` equals `bondCellSize(m)`.
  2. Unit size: `motifUnitSize(HALF)` is 64, and `patternTiling(HALF, 32)` is 128 by 64.
  3. Bricks of `HALF`: course 0 has one stretcher with start 0 and length 256, and course 1 one stretcher with start 128.
  4. Bricks of `FLEMISH`: course 0 has a stretcher at 0 (length 400) and a header at 400 (length 200). Course 1 has a header at 100 and a stretcher at 300, which passes the right edge.
  5. Bricks of `ENGLISH`, course 1: headers at 100 and 300, each 200 long. The unit list repeats across the cell. Bricks of `LONG_ENGLISH`, course 1: headers at 100, 300, and 500. Bricks of `LONG_FLEMISH`, course 1: a header at 200 and a stretcher at 400, which passes the right edge. Bricks of `THIRD`: course 0 has one stretcher at 0 and course 1 one at 200, which passes the right edge. With 3 headers in place of 2 the starts are the same.
  6. Shifts wrap: a course `[S]` with the shift `[S, S, S]` gives the bricks of the shift `[S]`, and with `[S, S]` those of the shift `[]`. So does `[T, T, T]`. The order of the steps in a shift does not matter.
  7. In every course of the seven motifs the lengths add up to the cell width, and the starts are in rising order.
  8. Bed joints, with `patternShape(FLEMISH).lineTest({ width: 0, height: 0 })`: every point with y in `[0, 10)` or `[100, 110)` is on a line, at x 5, 250, and 599. The point (200, 50) is not.
  9. Vertical joints of `FLEMISH`: at y 50 the points with x in `[0, 10)` and `[400, 410)` are on a line, and x 10, 200, 399, and 500 are not. At y 150 the lines are at `[100, 110)` and `[300, 310)`, and x 0 and 400 are not on one: a joint ends at the top of its course.
  10. A joint that passes the right edge: module 200, course 200, joint 60, one course `[H]` with the shift `[H]`. The cell is one header wide, 100, and its header starts at 50, so on the wall the joints start at 50 and 150. At y 100 the points x 50, 109, 150, 199, 0, and 9 are on a line, and x 11, 49, and 111 are not.
  11. The test repeats with the cell: for each sample point of cases 8 to 10, the point moved by one cell width and one cell height, in either direction, gives the same answer.
  12. The least line: with joint 1 and `{ width: 4, height: 6 }`, a bed joint is 6 high and a vertical joint 4 wide, each measured from its start.
  13. `rasterPattern(HALF, [FIELD, LINE])`: `lineRowsInColumn(raster, 64)` is rows 0 to 15 and 128 to 143. `lineColumnsInRow(raster, 64)` is columns 0 to 7, and `lineColumnsInRow(raster, 200)` is columns 128 to 135. Every pixel is opaque.
  14. `rasterPatternSwatch(FLEMISH, [FIELD, LINE], { width: 192, height: 128 })` holds pixels of both colors.
  15. A joint thinner than a pixel of the smallest raster: `HALF` with a joint of 0.4 gives a raster 1024 wide and 512 high, so a pixel is 0.25 mm each way. `lineRowsInColumn(raster, 256)` is rows 0, 1, 256, and 257. `lineColumnsInRow(raster, 128)` is columns 0 and 1, and `lineColumnsInRow(raster, 384)` is columns 512 and 513.
  16. A joint that the largest raster cannot hold: the courses of `HALF` with module 8192, course 64, and joint 2 give a raster 2048 wide and 256 high, so a pixel is 4 mm across. The vertical joint is one column wide: `lineColumnsInRow(raster, 64)` is column 0 alone and `lineColumnsInRow(raster, 192)` column 1024 alone. The bed joint keeps its 2 mm: `lineRowsInColumn(raster, 64)` is rows 0 to 3 and 128 to 131.
- **Sweeps and fixtures in the same step:** in `core/patterns/pattern-lines-of-each-registry-entry.test.ts` the table of the group "patternShape line width" has one row for each motif kind with a line. It gains a row for a bond with the line width 10, its joint: the motif `FLEMISH` of this cycle, written out in that file. `core/patterns/thin-lines-raster.test.ts` holds the checks of a line thinner than a pixel for courses, seams, and blocks; cases 15 and 16 are those checks for a bond and stay in the new file. No other test lists the motif kinds (grep `'battens'` in the test files).
- **Implementer may touch:** `core/patterns/pattern-motif.ts`, `core/patterns/pattern-shape.ts`, new `core/patterns/bond-raster.ts`, and `core/index.ts` for the three type names beside `PatternMotif`.
- **GREEN approach:** one function gives the length of a unit in headers (`headersPerStretcher` for a stretcher, 1 for a header), so a closer is one more row on the day corners are built. A second one gives the length of a step in the same unit. The cell width in headers is the least common multiple of the course lengths, by a greatest common divisor of whole numbers. `bondCourseBricks` reduces the shift (modulo the length of the course), walks the unit list as often as the course fits in the cell, reduces each start modulo the cell width, and sorts. `bondLineTest` builds the starts of every course once, outside the returned function. Inside, it reduces x and y modulo the cell, finds the course (taken modulo the number of courses, because the height of a cell such as 7 times 67.7 is not exact in floating point), answers true within the bed joint, and otherwise asks whether the distance from any start, taken modulo the cell width, is below the joint width. Joints are `Math.max(jointWidth, leastLine...)` as in `courses-raster.ts`. `patternShape` gets one case with `lineWidth: motif.jointWidth` and `unitSize: motif.courseHeight`, as the case of `courses` has. The raster then grows by itself where a joint is thinner than a pixel (fact 3), and `bondLineTest` needs no knowledge of the raster. A motif with no course or an empty unit list is not built by anyone; give it no test and no special path.
- **Commits:** `test: describe a brick bond by its courses of stretchers and headers` / `feat: draw a brick bond from its courses of stretchers and headers`
- [ ] RED, GREEN, BLUE

### Cycle 2: twelve named brick sizes, and a bond laid at any of them

- **Behavior:** a registry lists twelve sourced brick sizes, and one function gives a bond at a brick size: its module, its header, its joint, and its course.
- **Kind:** red-green-blue. Hard.
- **Test files:** `core/registries/brick-sizes.test.ts` (new), `core/patterns/bond-at-size.test.ts` (new).
- **Public signatures:**

  ```ts
  // core/model/paint.ts
  /** A brick without its mortar, and the width of the joint between bricks. Millimeters. */
  export interface BrickSize {
    length: number
    /** The depth of the brick into the wall, which is the length of a header on the face. */
    width: number
    joint: number
  }

  // core/patterns/bond-raster.ts
  export interface LaidBrick {
    readonly brick: BrickSize
    /** One brick and one bed joint. */
    readonly courseHeight: number
  }
  export function bondAtSize(motif: BondMotif, laid: LaidBrick): BondMotif

  // core/registries/brick-sizes.ts, exported from core/index.ts
  export interface NamedBrickSize extends RegistryEntry, LaidBrick {
    name: string
    /** The size as the trade writes it, and its period. Two or three short sentences. */
    note: string
    group: 'made-today' | 'older'
  }
  export const builtinBrickSizes: Registry<NamedBrickSize>
  export const DEFAULT_BRICK_SIZE: NamedBrickSize // the entry `modular`
  ```

- **The rule of `bondAtSize`:** `stretcherModule` is the length plus the joint, `jointWidth` is the joint, `courseHeight` is the course, and the courses stay. `headersPerStretcher` is the module divided by the width plus the joint, rounded to a whole number, never below 2 and never above 8. The upper limit keeps a mistyped length or a damaged file from asking for thousands of headers in one cell, which the raster would test one by one at each pixel. A real brick has 2, 3, or 4.
- **The registry** is the table "The sizes in the list" under "Masonry sources", in that order, with its names, notes, and groups.
- **RED cases:**
  1. The twelve ids and names, in the order of the table. The first six are in the group `made-today` and the last six in `older`. `DEFAULT_BRICK_SIZE` is `modular`.
  2. Each entry has the length, the width, the joint, and the course of the table, to 0.05 mm. The title of each case names the source.
  3. The coursing of the sources, to 0.3 mm: three courses of `modular`, `us-standard`, and `norman` are 203.2; five of `engineer-modular` are 406.4; two of `roman` are 101.6; the course of `uk-metric` is 75 and its module 225.
  4. `bondAtSize` over a motif with other numbers gives module 203.2, joint 9.5, course 67.7, and 2 headers for `modular`; 212.7 and 2 for `us-standard`; 304.8 and 3 for `norman` and `roman`; 311.2 and 3 for `roman-1889`; 241.3, joint 12.7, course 76.2, and 2 for `us-handmade-1700s`. The courses are the same object, and the given motif is not changed.
  5. With a width of 92.1 and a joint of 9.5, a length of 60 still gives 2 headers, one of 396.9 gives 4, and one of 20000 gives 8.
  6. Any two entries differ by more than 0.4 mm in the length, the joint, or the course, so that a stored size has one name at most (cycle 5).
  7. In each entry the joint is thinner than the course and every note is at most 160 characters long. The notes of `norman` and `roman`, and no others, name one-third running bond (BIA Technical Note 10).
- **Sweeps and fixtures in the same step:** none. The interface is in no stored type until cycle 4, so the schema drift test stays green.
- **Implementer may touch:** `core/model/paint.ts` (the interface alone), `core/patterns/bond-raster.ts`, new `core/registries/brick-sizes.ts`, `core/index.ts` (`BrickSize`, `LaidBrick`, `NamedBrickSize`, `builtinBrickSizes`, `DEFAULT_BRICK_SIZE`, `bondAtSize`).
- **GREEN approach:** `bond-raster.ts` takes `BrickSize` with `import type` from `core/model/paint.ts`. It is the first import of the model in `core/patterns/`, and `paint.ts` imports no pattern module, so there is no circle. The lengths are written in millimeters to one decimal, as every size of the pattern registries is, with a comment above each entry that cites its source and gives the inches. `width`, `joint`, and the inches of the note are actual sizes. A nominal size appears in a note only, with the word "nominal".
- **Commits:** `test: list twelve brick sizes and lay a bond at each` / `feat: list twelve brick sizes and lay a bond at any of them`
- [ ] RED, GREEN, BLUE

### Cycle 3: six brick bonds, checked against the masonry sources

- **Behavior:** the cladding registry holds running, one-third running, common, English, Flemish, and stack bond at the default size, and each lays its bricks as BIA Technical Notes 30 and 10 describe, at that size and at every other listed one.
- **Kind:** red-green-blue. Hard.
- **Test files:** `core/registries/brick-bonds.test.ts` (new), and the sweeps below.
- **Public signatures:** none new. `builtinCladdingPatterns`, `builtinSurfacePatterns`, `getEntry(registry, id)`, `treatmentForPattern(pattern)`, `bondCourseBricks`, `bondCellSize`, and `BondMotif` of cycle 1; `bondAtSize`, `builtinBrickSizes`, and `DEFAULT_BRICK_SIZE` of cycle 2.
- **How the cases read a bond:** through `bondCourseBricks(motif, i)` for each course of the entry's motif. The center of a brick is `start + length / 2`, compared modulo the cell width with a tolerance of 0.01 mm. "The next course" of the top course is the bottom course, because the cell repeats.
- **RED cases:**
  1. The entries stand after the five of the wall cladding plan, in this order, with these names: `brick-running-bond` "Running bond", `brick-one-third-running-bond` "One-third running bond", `brick-common-bond` "Common bond", `brick-english-bond` "English bond", `brick-flemish-bond` "Flemish bond", `brick-stack-bond` "Stack bond". Each has `material: 'brick'`, a `bond` motif, two colors, and a roughness between 0 and 1. Pin no color and no roughness.
  2. Sizes (BIA Technical Note 10, Table 1, modular brick): every entry has `stretcherModule` 203.2, `headersPerStretcher` 2, `jointWidth` 9.5, and `courseHeight` 67.7, and equals `bondAtSize` of itself at `DEFAULT_BRICK_SIZE`. Three courses are within 0.2 mm of one module ("3C = 8 in."). `treatmentForPattern(entry).scale` is 67.7.
  3. Running bond (Note 30: "consists of all stretchers"; Note 10: "one-half running bond"): every brick is a stretcher; each brick starts half a module from the bricks of the next course; the cell is 203.2 by 135.4.
  4. One-third running bond (Note 30, Figure 3, "1/3 Running Bond"; Note 10): every brick is a stretcher; the repeat has two courses, so the third course stands over the first; each brick starts a third of a module, 67.7 mm, from the nearest start in the next course; the cell is 203.2 by 135.4. Its courses are not those of running bond.
  5. Common bond (Note 30: "a course of full length headers at regular intervals ... every fifth, sixth or seventh course"): the repeat has seven courses; one of them holds headers alone and the other six stretchers alone; from one header course to the next are between five and seven courses; neighboring stretcher courses are half a module apart; the center of each header is the center or the start of a stretcher in the course below; the cell is 203.2 by 473.9.
  6. English bond (Note 30: "alternate courses of headers and stretchers. The headers are centered on the stretchers and joints between stretchers"): two courses, one of stretchers alone and one of headers alone; the center of each header is the center of a stretcher or the start of a stretcher, and both kinds occur; the cell is 203.2 by 135.4.
  7. Flemish bond (Note 30: "alternate stretchers and headers, with the headers in alternate courses centered over the stretchers in the intervening courses"): in each course stretchers and headers alternate; the center of each header is the center of a stretcher of the other course; the cell is 304.8 by 135.4.
  8. Stack bond (Note 30: "all vertical joints are aligned"): the repeat is one course of stretchers, so the cell is 203.2 by 67.7.
  9. Overlap (Note 30), at each of the twelve sizes: in the five bonds other than stack, every brick of a course starts at least half a header from the start of every brick of the next course (modulo the cell, with 0.01 mm to spare). In running bond the bricks start half a module apart at every size, and in one-third running bond a third of a module at every size, also where the brick is two headers long.
  10. The bonds at `norman`, where three headers fill a stretcher: the header of Flemish bond is centered on a stretcher of the other course, and the cell is 406.4 by 135.4. In English bond one header in three is centered on the joint between two stretchers and no header on the middle of a stretcher, which is all that three headers allow without a joint over a joint. In common bond neighboring stretcher courses are 101.6 apart, one header, and not 152.4. Running bond is 152.4 apart and one-third running bond 101.6.
  11. `getEntry(builtinSurfacePatterns, id)` gives each of the six entries, and ids stay unique over the families.
- **Sweeps and fixtures in the same step:**
  - `core/registries/claddings.test.ts`: the cases "holds stucco, three wood sidings, and coursed stone, in that order" and "gives stucco one color and every other cladding a second one for its lines" compare the whole registry with the table `CLADDINGS`. They compare the first five entries with it, and case 1 of the new test holds the six that follow. The cases on wood and on the roughness read the registry and stay.
  - `core/registries/surface-patterns.test.ts` holds no count and needs no edit; its case "keeps ids unique across families" is the second half of case 11.
  - `editor/paint/pattern-picker.test.tsx`, the case "lists the claddings by name for %s under the Cladding legend": eleven names after "Plain color", the six bonds last. No other test, story, or journey lists the names (grep `Coursed stone` in `editor/` and `e2e/`).
  - `core/patterns/pattern-lines-of-each-registry-entry.test.ts` reads the registry and needs no edit, but run it: for each bond its groups "the lines of the registry pattern" and "the raster of the registry pattern" ask that every joint is drawn in its place, no wider than one pixel more, in a raster of 256 by 256.
  - `core/patterns/pattern-swatch-registries.test.ts` reads the registry and needs no edit, but run it: each bond must have 2 to 40 percent of line pixels at 192 by 128 (about 18 to 20 percent by hand), and no two entries of the family may give equal pixels. The swatch of common bond is as high as its cell, so its header course shows and it differs from running bond. One-third running bond has the cell of running bond and differs by the place of the joints in every second course.
  - `editor/paint/cladding-values.test.tsx` and `editor/paint/cladding-values-size.test.tsx` have tables over stone and wood alone and need no edit. `core/paint/pattern-colors.test.ts` filters the registry for wood and needs none.
- **Implementer may touch:** `core/registries/claddings.ts`, `core/registries/surface-pattern-builder.ts`, and new `core/registries/brick-bonds.ts` if `claddings.ts` would pass the file limit or the six motifs read better apart. No edit of `core/index.ts`: the entries come through `builtinCladdingPatterns`.
- **GREEN approach:** the table of the spec, bottom course first, in the short form of cycle 1:

  | Entry             | Courses (units, shift)                             |
  | ----------------- | -------------------------------------------------- |
  | Running           | `[S] []`, `[S] [S]`                                |
  | One-third running | `[S] []`, `[S] [T]`                                |
  | Common            | `[S] []`, `[S] [H, H]` three times, then `[H] [H]` |
  | English           | `[S] []`, `[H] [H]`                                |
  | Flemish           | `[S, H] []`, `[S, H] [S, H]`                       |
  | Stack             | `[S] []`                                           |

  Common bond moves its stretcher courses by one whole header (`[H, H]`). For two headers to a stretcher that is the half brick of running bond. For three it is a third, and a shift of half a brick would put a joint of the header course over a joint below it. One helper builds an entry from an id, a name, and its courses, through `bondAtSize` with `DEFAULT_BRICK_SIZE`, so that no size stands in this file. A comment above the courses cites Note 30. Colors `#8e4a3a` and `#cfc8b8` and roughness 0.9 come from the spec. The registry version stays 1.

- **Commits:** `test: list six brick bonds among the claddings` / `feat: add six brick bonds to the claddings`
- [ ] RED, GREEN, BLUE

### Cycle 4: a schema revision with the size of a brick

- **Behavior:** the published format has the optional `brick` of a `pattern` treatment, and a file with it round-trips.
- **Kind:** red-green-blue. Hard.
- **Why it comes before the cycle that stores a size:** `tests/format/schema-drift.test.ts` compares the published schema with the types. A commit that adds the field without the revision fails it, and a strict read would refuse a bond stored in between.
- **The number:** the next free one on the branch. Read `CURRENT_SCHEMA_REVISION` first: the cycle starts after cycle 5 of the wall cladding plan, which takes the revision with the two cladding keys. The number is 10 if this branch is the first to join after the claddings, and one more for each of the finish regions and the interior walls that joined before it; it is renumbered at the join. It stands in one constant of the new test, in `tests/format/schema-drift.test.ts` (the title and the expectation of the case "is revision <n> while the version is 19"), in `core/model/factories.ts` (the constant and the comment above it), in `schema/README.md`, in one sentence of the format specification, and in the folder name. Nowhere else, this plan's other cycles included. Never edit a revision folder that another branch or `main` has.
- **Test files:** `core/format/codec/encode-document-brick-size.test.ts` (new, on the model of `encode-document-claddings.test.ts`), `tests/format/schema-drift.test.ts`.
- **Public signatures:** `encodeDocument`, `decodeDocument`, `CURRENT_SCHEMA_REVISION`, `publishedSchema(version, revision)`, and in `core/model/paint.ts`:

  ```ts
  | { kind: 'pattern'; patternId: string; scale: number; colors: Color[]; brick?: BrickSize }
  ```

- **RED cases:**
  1. In the new schema the `pattern` variant has the optional object `brick` with the required numbers `length`, `width`, and `joint`, each above 0, and no other key. Nothing else differs from the revision before but the description of the treatment.
  2. A project with three `pattern` treatments that hold a `brick`, written as literals, on a story, a wall, and a chimney, comes back equal from an encode and a decode.
  3. A document of the revision before with a bond and no `brick` opens and is written again with no `brick`.
  4. When the surface changes from a bond to slate, a write over the old document leaves no `brick` behind. This holds only when the table of known keys was generated again.
  5. A `brick` that lacks its `joint`, one with a length of 0, and one with a key of its own invention are each an error in a document that states the present revision.
- **Sweeps and fixtures in the same step:** the drift test names the number. `tests/format/known-keys-variants.test.ts` lists the variants of `SurfaceTreatment` by name and needs no edit, because `brick` adds no variant; run it. `core/model/rule-breaks-of-each-rule.test.ts` reads every stored sample against the strict schema; no sample holds a `brick` before cycle 5.
- **GREEN approach:** each field of `BrickSize` gets the tag `@exclusiveMinimum 0`, as the lengths of a gutter have in `core/model/roof.ts`; a limit that is left out now cannot be added later without a new version. The comment on `SurfaceTreatment` says that `brick` belongs to a brick bond, that its lengths are actual sizes, and that `scale` is the course height there and scales nothing else. No file changes its meaning, because no published revision had a bond.
- **Implementer may touch:** `core/model/factories.ts` (the constant and its comment), `core/model/paint.ts` (the field, the comments, and the tags), `schema/19/revision-<n>/` (new, from `pnpm schema:generate`), `core/format/generated/*.js`, `core/model/known-keys.json` (generated), `schema/README.md` (one sentence for the revision, as each earlier one has).
- **Then one `docs:` commit** (after a pass with the `humanizer` skill): the `SurfaceTreatment` entry of `docs/specs/2026-06-10-vernacular-floor-plan-format.md` says that `brick` belongs to a brick bond, that its lengths are actual sizes without mortar, that `scale` is the course height there and does not scale the other lengths, what a reader does when `brick` is absent or stands on another pattern, and that the name of a size is not stored. Subject: `docs: describe the size of a brick in the file format`.
- **Commits:** `test: store and reload the size of a brick` / `feat: publish a schema revision with the size of a brick`
- [ ] RED, GREEN, BLUE, format commit

### Cycle 5: a surface stores the size of its brick

- **Behavior:** a bond is stored with its brick size, keeps it through a new color and a new bond, and gives the name of a listed size when it has one. A size that cannot be laid is refused.
- **Kind:** red-green-blue. Hard.
- **Test files:** `core/paint/brick-size.test.ts` (new), `core/commands/handlers/paint-brick-size.test.ts` (new), `editor/paint/pattern-picker-keeps-the-brick.test.tsx` (new).
- **Public signatures:**

  ```ts
  // core/registries/surface-patterns.ts, same signature
  /** For a bond, the treatment holds the default brick and its course height. */
  export function treatmentForPattern(pattern: SurfacePattern): SurfaceTreatment

  // core/paint/brick-size.ts, exported from core/index.ts
  /** The brick a treatment is laid in, or undefined when its pattern is no bond. */
  export function laidBrickOf(treatment: PatternFinish): LaidBrick | undefined
  /** The listed size that a bond is laid in, or undefined for a typed size. */
  export function namedBrickSizeOf(treatment: PatternFinish): NamedBrickSize | undefined
  /** The same bond and colors in another brick, its joint and its course. */
  export function inBrickSize(treatment: PatternFinish, laid: LaidBrick): PatternFinish
  /** What choosing `pattern` stores on a surface that shows `present` now. */
  export function treatmentInPattern(
    pattern: SurfacePattern,
    present: SurfaceTreatment | undefined,
  ): SurfaceTreatment
  /** The motif a treatment draws: a bond at its stored size, any other motif as it is. */
  export function drawnMotif(pattern: SurfacePattern, treatment: PatternFinish): PatternMotif
  ```

- **The rule:** for a bond, `scale` stays the course height, as in every pattern of courses, and `brick` holds the other three lengths. The height of the brick alone is `scale` less the joint and is stored nowhere. So no two stored lengths can say different things. One pair can be impossible, a joint as thick as the course or as long as the brick, and case 9 refuses it. A new joint keeps the course and so changes the drawn height of the brick, which suits a course measured over ten courses of the wall. The present "Course height" field needs no change to what it stores. A bond with no `brick` is laid in the default brick, at the course height of its `scale`. `brick` on a pattern that is no bond means nothing and is not read.
- **RED cases:**
  1. `treatmentForPattern` of each bond has `scale` 67.7 and the `brick` of `modular`. For clapboard, coursed stone, slate, and planks the treatment has no key `brick`.
  2. `laidBrickOf`: the stored brick with `scale` as the course; the default brick when `brick` is absent; the default brick when one of its lengths is not a finite number above 0; undefined for coursed stone, also when it holds a `brick`, and for an unknown id.
  3. `namedBrickSizeOf` finds each of the twelve sizes from its own numbers. It finds `us-common-1889` from the exact inches (209.55, 6.35, 63.5) and `us-face-1900` from the two decimals of an inch that its fields show (212.85, 4.83, 65.02). So the tolerance is 0.2 mm: half of the last digit of a field, 0.127, and the rounding of the registry, 0.05. It ignores the width. A length, a joint, or a course that is 1 mm off gives undefined.
  4. `inBrickSize` changes `brick` and `scale` and nothing else. For each of the twelve sizes, a surface in running bond stays in `brick-running-bond`, and one in one-third running bond stays in `brick-one-third-running-bond`.
  5. `treatmentInPattern`: from Flemish bond in `roman-1889` with two colors of its own to common bond, only the id changes. The same from running bond in `norman` to one-third running bond and back. From slate, a solid color, an image, or nothing to a bond, it is `treatmentForPattern` of the bond. From a bond to stucco it is `treatmentForPattern` of stucco, with no `brick`.
  6. `drawnMotif`: a bond in `norman` has the module 304.8, 3 headers, and the course 67.7; a slate gives the motif object of its entry.
  7. `patternInColor` on a bond with a `brick` keeps it. Today it builds the treatment again with `patternTreatment`, which has no brick.
  8. The picker: a click on "Common bond" over a surface in Flemish bond dispatches one `paint/assign` with the brick, the course, and both colors of the surface. A click on the checked bond dispatches nothing new.
  9. The command: `paint/assign` refuses a brick whose length, width, or joint breaks the rule `length/positive`, which `requirePatternSize` in `core/commands/handlers/paint-commands.ts` asks of the size of a pattern today (`assertPositiveLength`: from 1 mm to 100 m). The labels are "Brick length", "Brick width", and "Joint width", and the rejection holds the label and the value. It refuses a joint that is not thinner than `scale` or not shorter than the length, with the rule `brick/joint-fits` and the message "The joint must be thinner than a course and shorter than a brick". The length rule is asked first, so a brick with the length 0 breaks `length/positive` and not `brick/joint-fits`. Nothing changes. A rule is asked only when one of the lengths it reads differs from the entry under that key, so a new color on a file with a bad brick still works. Neither rule reads the `brick` of a pattern that is no bond. `paint/set-entries` refuses the same, and no entry of its list changes.
  10. `ruleBreaksOf` lists a stored bond with a joint of 80 mm in courses of 67.7 as one break of `brick/joint-fits` with no element, and a stored pattern with a `scale` of 0 as one of `length/positive`. A stray `brick` on a slate is no break.
- **Sweeps and fixtures in the same step:**
  - `LENGTH_RULE_SITES` in `core/commands/testing/rule-breaking-samples.ts` gains three sites of `paint/assign`, one for each label, each with the value 0 that `site` gives. The comment above the table counts the sites; set the count again. `core/commands/rule-breaking-samples.test.ts` then dispatches each of them.
  - `OTHER_RULE_SAMPLES` (`core/commands/testing/other-rule-samples.ts`) gains a command that breaks `brick/joint-fits`, or the type check of `core/commands/rule-breaking-samples.test.ts` fails.
  - The two stored breaks of case 10 join the table `STORED_BREAKS` of `core/model/rule-breaks-of-each-rule.test.ts`, or its case "account for every rule that the command handlers know" fails. They are built with `storedBreak`. `core/model/stored-other-breaks-test-support.ts` has about 260 of its 300 lines of code, so they go into a new `core/model/stored-paint-breaks-test-support.ts`, as the roofs, porches, and bays have a file each. That test reads each stored break against the strict schema. A joint of 80 and a `scale` of 0 pass it; a brick length of 0 does not, after cycle 4, and is no stored break.
  - Run `core/patterns/pattern-tiling.test.ts`, `app/harness-paint.test.ts`, and the picker tests: they build treatments with `patternTreatment`, which stays without a `brick`. `editor/paint/pattern-picker.test.tsx`, `app/harness-paint-floor-pattern.test.ts`, `app/harness-paint-story-joint.test.ts`, and `engine/materials/strip-wood-floor.test.ts` call `treatmentForPattern` for patterns that are no bond and stay green. Any test that writes the treatment of a bond by hand uses `treatmentForPattern`.
- **Implementer may touch:** `core/model/rejection.ts`, `core/model/rule-breaks-of.ts`, new `core/paint/pattern-length-rules.ts`, `core/registries/surface-patterns.ts`, new `core/paint/brick-size.ts`, `core/paint/pattern-colors.ts`, `core/commands/handlers/paint-commands.ts`, `core/index.ts`, `editor/paint/pattern-picker.tsx`.
- **GREEN approach:** `drawnMotif` is `bondAtSize(motif, laidBrickOf(treatment))` for a bond. `treatmentForPattern` takes the default brick from `core/registries/brick-sizes.ts` and nothing from `core/paint/`, because `core/paint/brick-size.ts` imports `surface-patterns.ts`. `patternInColor` copies the `brick` into the treatment it builds. The check of the lengths stands beside the check of the pattern size in one function of `core/paint/pattern-length-rules.ts`: `requirePatternSize` moves there from `paint-commands.ts`, and both commands and `ruleBreaksOf` call it. `ruleBreaksOf` reads no `paint` today; it gets one list of breaks over the entries of `project.paint`. `RuleNameWithoutDetail` gains the new name. The picker calls `treatmentInPattern(pattern, treatment)` in place of `treatmentForPattern(pattern)`.
- **Commits:** `test: store the size of the brick with a bond` / `feat: store the size of the brick with a bond`
- [ ] RED, GREEN, BLUE

### Cycle 6: the 3D view draws a bond at its stored size

- **Behavior:** the material and the placement of a surface follow the stored brick. Two walls in one bond and one color, but in two sizes, have two textures.
- **Kind:** red-green-blue.
- **Test file:** `engine/materials/brick-size-material.test.ts` (new, on the model of `pattern-material.test.ts`).
- **Public signatures:** none new. `PhysicalMaterialProvider`, `drawnMotif`, `inBrickSize`, `rasterPattern`, `patternTiling`.
- **RED cases:**
  1. Flemish bond in `roman-1889`: the tile of the placement is 414.9 by 89 (to 0.1), and the map holds `rasterPattern(drawnMotif(pattern, treatment), colors).pixels`.
  2. Two walls in Flemish bond in the same colors, one in `modular` and one in `roman-1889`: two different maps, each with its own pixels. Today the texture cache finds the first one by id and colors.
  3. Two walls in the same bond, colors, and size share one map. Two roofs in slate with different `scale` share one map, as today.
  4. A course height of 76.2 on a modular bond gives a tile of 304.8 by 152.4: the width stays, and the joint stays 9.5.
  5. A bond with no `brick` draws as `modular`.
- **Sweeps and fixtures in the same step:** none. Run `pattern-material.test.ts` and `pattern-texture-lifecycle.test.ts`, which hold the sharing of textures as it is today.
- **Implementer may touch:** `engine/materials/surface-material-provider.ts`, `engine/materials/pattern-texture.ts`.
- **GREEN approach:** `placement` and `patternParameters` both ask `drawnMotif(pattern, treatment)`. After that `patternTiling(motif, treatment.scale)` gives the cell of the drawn motif, because its unit size is `scale`. The key of `PatternTextureCache` gains the motif, as `JSON.stringify(motif)`. A motif that is no bond does not depend on the treatment, so its key does not depend on the scale. The cache does not grow while a length is typed: a change of the paint store makes a new provider with a new cache (`sharesMaterialLineage` in `engine/scene-view/floor-build.ts`) and disposes of the old one. One raster is bounded as every raster is, at 2048 pixels on an axis (fact 3). Cases 2 and 3 count the textures, which is the one cost that this cycle could raise, so `tests/performance/` gets no file: its tests are counts of the same kind (`<subject>-counts.test.ts`), and no test of this repository measures time.
- **Commits:** `test: draw a brick bond at its stored size` / `feat: draw a brick bond at its stored size`
- **After the review:** the review found nothing to correct, so this cycle has no correction: no further RED, no `fix:` commit, and no second refactor. The refactor of the cycle took the pattern id out of the key of `PatternTextureCache`. Its signature is now `get(motif, colors)`, and a texture is shared by the drawn motif and the colors alone, because its pixels depend on nothing else. One pin followed as case 6, `test: keep the modular brick at another course height when none is stored`: a bond with no `brick` at a course height of 76.2 gives a tile of 304.8 by 152.4 with the joint of 9.5, as case 4 does for a stored `modular`. The next commit is the RED of cycle 7.
- [ ] RED, GREEN, BLUE

### Cycle 7: the controls for the size of a brick

- **Behavior:** a surface in a bond has a list "Brick size", with the period of the chosen size under it, and the fields "Brick length", "Course height", and "Joint width".
- **Kind:** red-green-blue. Hard.
- **Test files:** `editor/paint/cladding-values-brick-size.test.tsx` (new, over a live session where a case needs one), and the stories `FlemishBond` and `OlderBrick` in `editor/paint/cladding-values.stories.tsx`.
- **Public signatures:**

  ```tsx
  // editor/paint/cladding-values.tsx, unchanged props
  export function CladdingValues(props: CladdingValuesProps): ReactElement | null
  // editor/paint/brick-size-fields.tsx (new)
  export interface BrickSizeFieldsProps {
    surface: SurfaceRef
    treatment: PatternFinish
    preferences: UnitPreferences
    dispatch: (command: ProjectCommand) => void
  }
  export function BrickSizeFields(props: BrickSizeFieldsProps): ReactElement
  ```

- **RED cases:**
  1. A bond shows, in document order: the group "Mortar", the list "Brick size", "Brick length", "Course height", "Joint width". Coursed stone shows "Mortar" and "Course height" alone, and clapboard "Exposure" alone.
  2. The list has the group "Sizes made today" with six names and "Older sizes" with six, in registry order. A new bond shows "Modular", and the note of `modular` is the description of the list (`aria-describedby`). The list and the three fields each have a visible label that is their accessible name.
  3. Choosing "Roman, 1889" dispatches one `paint/assign` with the brick and the course height of the entry. The id and both colors stay. The note changes with it, and it has the role `status`, so a screen reader says the new note. One undo brings the old size back.
  4. A size that no entry has shows "Custom size", an option that stands at the head of the list only then and cannot be chosen, with the note "The lengths below. Measure a few bricks and ten courses of the wall." Undo to a listed size takes the option away.
  5. A typed brick length changes `brick.length` alone, a typed joint `brick.joint` alone, and a typed course height `scale` alone. Each is stored after the pause as one undo step. The list then shows "Custom size".
  6. `7 5/8 in` typed into "Brick length" of a surface in "Standard, 1920", in a metric project, stores 193.675, and the list shows "Modular": the two sizes have the same joint and course.
  7. A joint of 80 mm in courses of 67.7 stays in the field with the message of the rule, and the project does not change. The field is marked invalid (`aria-invalid`) and the message is its description, as for every refused length.
  8. In an imperial project the three fields start with `in` pressed and show 7.63, 2.67, and 0.37 for `modular`. In a metric project they start with `mm` pressed and show 194, 68, and 10. Leaving a field with no change dispatches nothing.
  9. A joint of 80 mm is refused and stays in the field. Choosing "Norman", which has the same joint as "Modular", shows the stored joint again and no message. The three fields have three different input ids.
  10. A size never changes the bond. On a wall in "Running bond", choosing "Norman" and then "Roman" shows a note that names one-third running bond, and the stored id is still `brick-running-bond`. On a wall in "One-third running bond", choosing "Modular" keeps `brick-one-third-running-bond`.
  11. On a surface whose treatment has no `brick`, the fields show the default brick, and a typed length stores a whole `brick`.
- **Sweeps and fixtures in the same step:** none. `cladding-values.test.tsx` renders stone and wood and stays green without an edit. Run `editor/paint/cladding-values-size.test.tsx`: its cases "that was refused does not stay in the field of another surface" and "that was refused does not stay when another cladding with the same size is picked" hold the key of the size field, which keeps its two parts.
- **Implementer may touch:** new `editor/paint/brick-size-fields.tsx`, new `editor/paint/cladding-size-field.tsx`, `editor/paint/cladding-values.tsx`, `scripts/story-coverage/uncovered-components.ts` (one entry `{ component, file, reason }` for each new component, whose reason names the story that shows it: `Editor/CladdingValues`).
- **GREEN approach:** a native `select` with two `optgroup` elements, as in `editor/plan/opening-type-chooser.tsx`, inside `Field` of `editor/design-system/field.tsx` with the note as `hint` and `hintRole="status"`. `Field` gives the list its label and makes the note its description. The value is the id of `namedBrickSizeOf(treatment)`. The three fields are `LiveLengthField` with `startUnits={CLADDING_FIELD_UNITS}`. "Course height" is the present field, taken out into `cladding-size-field.tsx` so that `CladdingValues` and `BrickSizeFields` can both use it with no import in a circle. It keeps its `inputId`, `cladding-size-` and the surface key; the two new fields get `brick-length-` and `joint-width-` before the same key. Each `key` is the present one, the surface key and the pattern id, with a count of the choices made in the list, because a live field keeps a refused text until its stored value changes (case 9). Do not put the name of the size in the key: a typed length changes the name, and the field would lose the focus in the middle of the entry.
- **Commits:** `test: choose or type the size of a brick` / `feat: choose or type the size of a brick`
- **After the review:** the review found nothing to correct, so this cycle has no correction: no further RED and no `fix:` commit. The refactor of the cycle made the stories build each finish the way a first pick does, so that a bond in a story has its `brick`. Two pins followed as `test: clear a refused joint on another surface or in another bond`, in `editor/paint/cladding-values-brick-lengths.test.tsx`, which holds the cases of the three fields: a joint that was refused does not stay in the field when another surface in the same bond is shown, and it does not stay when the surface gets another bond with the same brick. Both pass on the code of the cycle, because the key of the three fields holds the surface key and the pattern id. The next commit is the RED of cycle 8.
- [ ] RED, GREEN, BLUE

### Cycle 8: the mortar color serves a brick bond, and a bond survives a file

- **Behavior:** the Mortar control that the wall cladding plan built for stone works for a bond with no edit, and a bond comes back from a saved file in each family of surfaces.
- **Kind:** pin: one `test:` commit that passes at once, no product code.
- **Test files:** `editor/paint/cladding-values-brick.test.tsx` (new), `core/format/codec/encode-document-brick-bonds.test.ts` (new, on the model of `encode-document-claddings.test.ts`), `editor/elements/wall/wall-inspector-story-brick.test.tsx` (new, on the model of `wall-inspector-story.test.tsx` of cycle 9 of the wall cladding plan).
- **Public signatures:** `CladdingValues(props: CladdingValuesProps)` with `surface`, `treatment`, `recent`, `preferences`, `dispatch`; `patternInColor(treatment, color)`; `treatmentForPattern`; `inBrickSize`; `exteriorRegionRef`; `encodeDocument`, `decodeDocument`.
- **Cases:**
  1. For each of the six bond ids, on `exteriorRegionRef('w', 'left')`: a group named "Mortar" with a search field labeled "Search mortar colors". No "Exposure" and no "Board spacing".
  2. A click on a mortar chip dispatches one `paint/assign` that changes `colors[1]` alone: the id, the scale, the brick, and the brick color stay.
  3. `patternInColor` on a bond in `us-face-1900` gives the new color as `colors[0]` and keeps the id, the scale, the brick, and the mortar.
  4. A project with `brick-common-bond` on a story, `brick-flemish-bond` on the exterior region of a wall, and `brick-english-bond` on a chimney, each in another listed size, comes back equal from an encode and a decode, at the present schema revision. The test names no revision number.
  5. Over a live session, on a plan with two stories: "Apply to every story" stores the bond of this story on the other one with the same `brick`, and "Use the story's cladding" on a wall with a bond of its own in another size shows the size of the story again in the list "Brick size".
- **Needs:** cases 1 to 3 need cycle 4 of the wall cladding plan, case 4 its cycle 5, and case 5 its cycle 9, which builds the two buttons. If cycle 9 is not on the base when this cycle is reached, cases 1 to 4 are the pin, and case 5 follows as a pin of its own.
- **If a case fails**, it is a defect of the wall cladding code or of cycle 5. Stop, report it to the coordinator, and make the cycle red-green-blue in the file that the report names.
- **Commit:** `test: pin the mortar color and the stored file of a brick bond`
- [ ] Pin

### Cycle 9: a bond on a wall in the 3D view

- **Behavior:** the bed joints of a bond lie at the same world heights on every wall face, whatever its direction, its story, or its place; head joints run on along walls in line; the courses follow the stored course height and the bricks the stored brick; and the 3D material of a wall is the raster of the bond at the size of its cell.
- **Kind:** pin: one `test:` commit that passes at once, no product code. Hard.
- **Test files:** `core/patterns/bond-on-a-wall.test.ts` (new), `engine/materials/brick-bond-material.test.ts` (new, on the model of `pattern-material.test.ts` and `saved-plank-floor.test.ts`).
- **Public signatures:**

  ```ts
  // core/scene/surface-uv.ts
  export interface WallFacePoint { plan: Point; height: number } // height above the world datum
  export function wallFaceUv(point: WallFacePoint, outwardNormal: Point, tiling: SurfaceTiling): Uv
  // core/patterns
  patternTiling(motif, unitSize): { width: number; height: number }
  patternShape(motif): { cell; lineTest; lineWidth; unitSize }
  // engine/materials
  new PhysicalMaterialProvider({ paint }).placement(role, ref)
  new PhysicalMaterialProvider({ paint }).material(role, ref)
  ```

- **How the core test finds a joint at a point of a wall.** It does what the texture sampler does. With `motif = drawnMotif(entry, treatment)` and `tiling = { tileSize: patternTiling(motif, treatment.scale), rotationDeg: 0 }` and `{ u, v } = wallFaceUv(point, normal, tiling)`, the point of the cell is `x = frac(u) * cell.width` and `y = frac(v) * cell.height`, where `frac` is the positive fractional part and `cell` is `patternShape(motif).cell`. The point is on a joint when `patternShape(motif).lineTest({ width: 0, height: 0 })(x, y)` is true. The test holds this as one helper with a comment that names fact 5 of this plan in words: the bottom row of the raster lies at `v = 0`, and `v` falls as the wall rises.
- **Cases** (the entries come from the registry, in the default brick unless a case names another):
  1. Flemish bond at scale 67.7 on a face with the outward normal `(0, -1)`: the heights `67.7 * k - 5` for k 1, 2, 18, and 40 are on a joint at every sample distance along the wall (0 to 3000 mm in steps of 7). The heights `67.7 * k + 30` are on a joint at some sample distances and not at others.
  2. The same heights are on a joint on a face with the normal `(1, 0)` and on one with the normal `(0.6, 0.8)`, at any plan point: the courses are level around a corner.
  3. A point of an upper story is given by its world height (the floor elevation of 2743 plus the height on the wall), and case 1 holds for it: the courses go on from story to story.
  4. At a course height of 76.2 the bed joints lie below each multiple of 76.2, the joint is still 9.5 high, and the vertical joints stand where they stood at 67.7. In `us-face-1900` the bed joints lie below each multiple of 65.1 and are 4.8 high.
  5. Common bond: in the first course above the datum (heights 5 to 55) the vertical joints are 101.6 apart, and in each of the six courses above it they are 203.2 apart. This is the header course at the foot of every repeat, as fact 5 says.
  6. One-third running bond in `norman`: in each course the vertical joints are 304.8 apart. Those of the next course up stand 101.6 to one side of them and 203.2 to the other, and those of the second course up stand straight over them. Up the wall the courses go to and fro and do not step on in one direction.
  7. Two points of the same face that are a whole cell width apart along the wall (304.8 for Flemish bond), on two walls in line, give the same answer at every height.
  8. Engine: with `treatmentForPattern(flemish)` under the key of `exteriorRegionRef('w', 'left')`, the placement of that ref has a tile of 304.8 by 135.4 (to 0.001). For common bond it is 203.2 by 473.9. With the scale changed to 76.2 the heights are 152.4 and 533.4 and the widths stay.
  9. Engine: the map of the material holds `rasterPattern(drawnMotif(entry, treatment), colors).pixels`, repeats in both directions, and has `flipY` false.
- **If a case fails**, stop and report: the cycle becomes red-green-blue, and the review decides where the defect lies.
- **Commit:** `test: pin the courses of a brick bond on a wall in the 3D view`
- [ ] Pin

---

## Part B: a chimney stack in masonry (#1697)

### Cycle 10: a chimney stack lists the masonry claddings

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
  1. The ids of `builtinMasonryCladdings`, in order: `stucco`, `coursed-stone`, `brick-running-bond`, `brick-one-third-running-bond`, `brick-common-bond`, `brick-english-bond`, `brick-flemish-bond`, `brick-stack-bond`. No entry has the material `wood`. Each entry is the same object as in `builtinCladdingPatterns`, and the version is the same.
  2. `patternFamilyFor({ kind: 'chimney', chimneyId: 'c' })` is `builtinMasonryCladdings`. Every `porch-part` ref still gives `undefined`. `builtinSurfacePatterns` holds each id once, as before: the masonry registry is a view of entries that it has already.
  3. The picker for a chimney ref is a group named "Masonry". Its radios are "Plain color" and then the eight names in registry order, each named by its visible text, and all nine are one radio group for the keyboard. It has no "Clapboard siding", no "Shingle siding", and no "Board and batten".
  4. A click on "Common bond" dispatches `paint/assign` under `chimney:<id>` with `treatmentForPattern` of the entry.
  5. A stack with a solid color or with no treatment shows "Plain color" checked. A stack in Flemish bond shows "Flemish bond" checked.
  6. Each of the eight radios has its swatch, as the radios of the other families have.
- **Sweeps and fixtures in the same step:** in `core/registries/surface-patterns.test.ts` the row "a chimney" leaves the table of surfaces with no family, and case 2 stands in the same file. Its case "keeps ids unique across families" stays as it is. No test lists the legends by kind. `editor/elements/chimney/chimney-finish-section.test.tsx` stays green: the section shows no picker before cycle 11. Run `editor/paint/pattern-picker-swatches.test.tsx`, which reads the family of each surface.
- **Implementer may touch:** `core/registries/claddings.ts`, `core/registries/surface-patterns.ts`, `core/index.ts`, `editor/paint/pattern-picker.tsx`.
- **GREEN approach:** `builtinMasonryCladdings` is `createRegistry` of the entries of `builtinCladdingPatterns` filtered by material, so a later cladding joins it by its material alone. It is not merged into `builtinSurfacePatterns`, whose ids are unique across the families. `patternFamilyFor` gets one more test, for the kind `chimney`, before it returns `undefined`, and the map `PATTERN_LEGENDS` of the picker one entry, `chimney` with "Masonry". The radios take their group name from the kind of the surface, so a stack needs no other edit.
- **Commits:** `test: list the masonry claddings for a chimney stack` / `feat: list the masonry claddings for a chimney stack`
- [ ] RED, GREEN, BLUE

### Cycle 11: the Finish section of a stack offers masonry, mortar, and the size of the brick

- **Behavior:** the Finish section of the chimney inspector shows the "Masonry" picker, then the colors, then the Mortar color, and the size: the "Course height" for stone, and for brick the list and the three lengths of cycle 7. Each change is one undo step.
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
  3. A stack in Flemish bond: "Flemish bond" is checked. After the color swatches come a group "Mortar", the list "Brick size", and the fields "Brick length", "Course height", and "Joint width", in this order in the document. A click on a color swatch keeps the bond, the scale, and the mortar. A click on a mortar chip changes `colors[1]` alone. Both chip rows list the built-in palettes, so on a stack in brick or stone a color name belongs to two buttons: find a mortar chip within the group "Mortar" and a brick color among the buttons outside that group.
  4. A stack in coursed stone has "Mortar" and "Course height" and no "Brick size". A stack in stucco has none of them.
  5. "Plain color" on a stack in a bond dispatches what the picker dispatches for any surface: a solid color in the brick color.
  6. The section never shows "Applies to", "Exposure", "Board spacing", or a way to clear the finish.
  7. Over a live session: choosing "Common bond" stores the entry's treatment under `chimney:<id>`; a course height of 76.2 mm typed into the field is stored as `scale` 76.2 after the pause; "Common brick, New England" from the list stores its brick and its course height; three undo steps bring back a stack with no paint entry.
  8. With two stacks in the project, only the selected one changes.
  9. In a project with imperial units "Course height" starts with `in` pressed and shows 2.67. A press on `ft` shows 0.222, and neither the press nor leaving the field dispatches anything.
- **Sweeps and fixtures in the same step:**
  - `chimney-finish-section.test.tsx`: its render helper passes `preferences` and, because `LiveLengthField` needs it, wraps in an `EditorSessionProvider` as the tests of `CladdingValues` do. The case "offers no choice of what it applies to, no pattern, and no way to clear" loses its line on radios and its words "no pattern".
  - `chimney-inspector-test-support.tsx`: one helper finds a brick color by its name among the buttons outside the group "Mortar", and one finds a mortar chip within that group. `chosenSwatches()` reads the pressed chips of both rows today; it reads the chips outside the group, and a second helper gives the pressed mortar chip. The present cases run on a stack with no pattern, where no group "Mortar" exists, so their results stay.
  - `chimney-finish-section.stories.tsx`: the args of `Default` and `WithAChosenColor` gain `preferences`, and the stories gain the decorator of `cladding-values.stories.tsx`.
  - `chimney-finish-chosen-color.test.tsx`, `chimney-inspector-finish.test.tsx`, and `chimney-inspector.stories.tsx` render the inspector in a session (the first through `renderStack()`) and need no edit; run them.
  - `editor/plan/plan-view-active-wall-face.test.tsx`: its first case selects a stack with the inspector mounted, and its `getContext` spy hands the recorder of the plan to every canvas. The masonry picker brings a swatch canvas into that inspector, and the recorder has no `createImageData`. The spy gives the recorder to the canvas labeled "Floor plan" alone and no context to any other canvas, as jsdom does, so a swatch paints nothing there. The wide run of GREEN found no other file that fails for this reason.
- **Implementer may touch:** `editor/elements/chimney/chimney-finish-section.tsx`, `editor/elements/chimney/chimney-inspector.tsx`.
- **GREEN approach:** the section renders `PatternPicker`, `ColorPicker`, and `CladdingValues` for the ref `{ kind: 'chimney', chimneyId }`, in this order. It is the order of the Outside controls of a wall (`editor/plan/outside-finish-controls.tsx`, which cycle 7 of the wall cladding plan adds; this cycle does not import it and does not wait for it). `CladdingValues` brings the controls of cycle 7 with it. It gets `recent={[]}` like the color picker beside it, and the inspector passes `preferencesForUnits(project.meta.units)`. If `CladdingValues` reads anything that only a wall has, stop and report.
- **Commits:** `test: finish a chimney stack in brick, stone, or stucco` / `feat: finish a chimney stack in brick, stone, or stucco`
- [ ] RED, GREEN, BLUE

### Cycle 12: the courses of a stack are level around its four faces

- **Behavior:** a stack in a bond has its bed joints at the same world heights on its four faces and on its cap, in line with a wall in the same bond, after a move, a turn, and a resize, and from one segment of the stack to the next. A stack with no paint entry keeps the masonry material of today.
- **Kind:** pin: one `test:` commit that passes at once, no product code. Hard.
- **Test file:** `engine/scene/chimney-builder-courses.test.ts` (new).
- **Public signatures:** `buildChimneySegment(node: ChimneySceneNode, materials: MaterialProvider): THREE.Group`; `sampleChimneyNode(overrides)`, `trianglesOf(mesh)` of `engine/scene/chimney-node-test-support.ts`; `meshesOf(group)` of `engine/scene/opening-motion-test-support.ts`; `new PhysicalMaterialProvider({ paint, floorElevation })`; `surfaceKey(node.surface)`; `treatmentForPattern`, `patternTiling`, `rasterPattern`, `wallFaceUv`.
- **Cases** (the stack is in common bond, whose tile is 473.9 high):
  1. Every vertex of every upright triangle of the shaft and of the cap has `v = -(height + floorElevation) / 473.9`, with a floor elevation of 3000. So a bed joint has one world height on all four faces.
  2. That `v` equals the `v` of `wallFaceUv` for a wall point at the same world height with the same tile.
  3. Two segments of one stack, one from 0 to 3000 under floor elevation 0 and one from 0 to 1500 under floor elevation 3000: `v` at the top of the lower one equals `v` at the bottom of the upper one.
  4. For a stack moved by (1234, 567), one turned by 30 degrees, and one of 800 by 500: case 1 holds, and `u` at the end of each side equals `u` at the start of the next side, for the three corners after the first.
  5. Every mesh of the stack has a material whose map holds `rasterPattern(motif, colors).pixels`.
  6. With an empty paint store every mesh has a material with no map, and it is the material that the role `masonry` gives with no ref.
  7. The perimeter of a default stack (`DEFAULT_CHIMNEY_WIDTH_MM`, `DEFAULT_CHIMNEY_DEPTH_MM`) is within 2 mm of a whole number of stretcher modules of the default brick.
  8. In `us-common-1889` case 1 holds with the tile height of that size (7 courses of 63.5, which is 444.5), and `u` still runs on over the three corners after the first.
- **If a case fails**, it is a defect of the stack builder: stop, report, and make the cycle red-green-blue in `engine/scene/chimney-builder.ts`.
- **Commit:** `test: pin the level courses of a chimney stack in a brick bond`
- [ ] Pin

---

## Part C: the render harness for the pictures (#1411)

### Cycle 13: the test building with every roof shape can be clad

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
- **Sweeps and fixtures in the same step:** none. `app/harness-paint.test.ts` pins the present values and stays green without an edit; no test lists the names of the table.
- **Implementer may touch:** new `app/harness-paint-cladding.ts`, and `app/harness-paint.ts` for one row in `NAMED_PAINT_STORES` and one line in the comment above `resolveHarnessPaint`, which lists every value.
- **GREEN approach:** the new module exports a function that returns the store, built from a short table of ref and cladding id. The sides are literals. The module does not import the fixture: the RED case 3 says which sides are right. Everything but the table row lives in the new module. `app/harness-paint.ts` has about 200 of its 300 lines of code, and the stone sills and the interior walls add rows to the same tables, so each lane keeps its stores in a module of its own.
- **Commits:** `test: clad the test building with every roof shape` / `feat: clad the test building with every roof shape`
- [ ] RED, GREEN, BLUE

### Cycle 14: the harness room and the harness stack can be clad

- **Behavior:** `?paint=cladding:<id>` clads the story of the harness room in any cladding, `?paint=brick-size:<id>` clads it in Flemish bond at a listed brick size, `?paint=brick-and-siding` adds a second cladding on the east wall, and `?paint=brick-stack` lays the stack of the chimney scenes in common bond.
- **Kind:** red-green-blue.
- **Test file:** `app/harness-paint-cladding.test.ts` (more cases).
- **Public signature:** `resolveHarnessPaint`, as in cycle 13. The test also uses `HARNESS_FIXTURES['image-textures']` and `HARNESS_FIXTURES['chimney-roof']` of `bridge/react/harness-fixtures.ts`, which are scene graphs, and `outdoorFaces` on the `planGeometry` of the first.
- **RED cases:**
  1. For each of the eleven cladding ids, `cladding:<id>` gives one entry, under `surfaceKey({ kind: 'story-exterior', floorId: 'demo' })`, equal to `treatmentForPattern` of the entry.
  2. `cladding:`, `cladding:unknown`, `cladding:slate`, and `cladding:plank` give `undefined`.
  3. `brick-and-siding` gives two entries: the story `demo` in `brick-flemish-bond`, and `exteriorRegionRef('east', 'right')` in `clapboard`. The side `right` of `east` is an outdoor face of the `image-textures` scene graph.
  4. `brick-stack` gives one entry: `{ kind: 'chimney', chimneyId: 'stack' }` in `brick-common-bond`. The `chimney-roof` scene graph holds a chimney node with that surface.
  5. For each of the twelve brick sizes, `brick-size:<id>` gives one entry under the same key as case 1: `inBrickSize` of Flemish bond at that size. `brick-size:` and `brick-size:unknown` give `undefined`.
- **Sweeps and fixtures in the same step:** none.
- **Implementer may touch:** `app/harness-paint-cladding.ts`, and `app/harness-paint.ts` for two rows in `NAMED_PAINT_STORES`, two rows in `PREFIXED_PAINT_STORES` (`cladding` and `brick-size`), and the comment above `resolveHarnessPaint`.
- **GREEN approach:** each prefix row is a function from the text after the colon to a store or `undefined`, as the four rows of today are. The two new ones look the id up in `builtinCladdingPatterns` and `builtinBrickSizes`. No branch is added to `resolveHarnessPaint`.
- **Commits:** `test: clad the harness room and the harness stack` / `feat: clad the harness room and the harness stack`
- [ ] RED, GREEN, BLUE

### Cycle 15: the harness can look closely at a clad wall, at its corner, and at a clad stack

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
- **Sweeps and fixtures in the same step:** none. No test lists the names of the states. Run `app/harness-environment-image-textures.test.ts`, `app/harness-environment-chimney-breasts.test.ts`, and `app/harness-environment.test.ts`, which hold the states that these two modules give today.
- **Implementer may touch:** `app/harness-environment-image-textures.ts`, `app/harness-environment-chimney-breasts.ts`. Not `app/harness-environment.ts`: both modules are spread into its table already, and it has about 270 of its 300 lines of code, which cycle 10 of the stone sills plan also draws on.
- **GREEN approach:** two more states in `imageTexturesEnvironmentStates(site, observedAt)` and one more in `chimneyBreastEnvironmentStates(site, observedAt)`. Suggested poses: close, position `{ x: 4000, y: 1200, z: 557 }`, target `{ x: 4000, y: 1200, z: 0 }`, near 50, far 40000 (the frame is about 1023 by 767 mm; a course of 67.7 is 21.2 pixels, a joint of 9.5 about 3, and a clapboard exposure of 114 is 35.7). Corner, position `{ x: 6600, y: 1250, z: 600 }`, target `{ x: 6057, y: 1200, z: 57 }`, near 50, far 40000. Stack, position `{ x: 3900, y: 4000, z: -100 }`, target `{ x: 3305, y: 3900, z: -695 }`, near 50, far 40000 (the camera is 847 mm from the edge; a course of 67.7 is 12.5 pixels; the far corners of the two faces stand 19 degrees off the line of sight; by hand the top of the stack is near 4270, about 370 above the target).
- **Commits:** `test: look closely at a clad wall, at its corner, and at a clad stack` / `feat: look closely at a clad wall, at its corner, and at a clad stack`
- [ ] RED, GREEN, BLUE

---

## After the cycles

The coordinator does these. None is part of a cycle.

### Pictures

Story baselines (linux, `refresh-story-baselines.yml`):

- New: `Editor/CladdingValues` `FlemishBond` and `OlderBrick`; `Editor/PatternPicker` `ChimneyStack`; `Editor/Elements/ChimneyFinishSection` `InCommonBond` and `InCoursedStone`.
- Moved: `editor-elements-chimneyfinishsection--*` and `editor-elements-chimneyinspector--*` (the picker appears); `editor-patternswatch--every-built-in-pattern` if it lists the claddings; every story of a wall that shows the group "Cladding" (eleven radios). "One-third running bond" is the longest name in that group: check that it is neither cut off nor laid over its swatch, in the group "Masonry" of `ChimneyStack` too. `editor-claddingvalues--coursed-stone` and `--clapboard` must not move.

Scene baselines (darwin and linux, `refresh-scene-baselines.yml`). The two pictures of the building use `snapshotOfPieces`, as the present captures of those scenes do (`PIECE_TOLERANCE` in `e2e/tests/scene-visual-regression.spec.ts`: threshold 0.1, at most 20 pixels). One percent of the frame is 768 pixels, and a stack, a bay, or a strip of wall can lose its cladding within that. They join the group "The building with every roof shape" of that spec, where the helper is local. The close pictures are captured in the new spec of the pixel checks below, with the tolerance of `e2e/tests/scene-image-textures.spec.ts` (threshold 0.1, at most 1 percent of the pixels):

| Address                                               | Picture                                         | What to look for before accepting it                                                                                                                                                                                                                                                    |
| ----------------------------------------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `&scene=every-roof-building&paint=clad-building`      | `scene-every-roof-building-clad-webgl.png`      | Brick on every ground wall in view. The brick runs from the main front over the tee onto the wing front with no neutral patch and no break in color. Shingles on `upper-0`, the front of the upper story. The gables and the bays in the cladding of their story, both stacks in brick. |
| `&scene=every-roof-building-rear&paint=clad-building` | `scene-every-roof-building-rear-clad-webgl.png` | Stone on the far garden wall, board and batten on the garden wall in line with the main east wall, stucco on the back of the upper story, clapboard on its west side. Brick on the ground story where the porch leaves it in view.                                                      |
| `&scene=cladding-corner&paint=brick-and-siding`       | `scene-cladding-corner-webgl.png`               | Flemish bond on the south face and clapboard on the east face; the bed joints are level; headers and stretchers alternate in each course.                                                                                                                                               |
| `&scene=chimney-courses-close&paint=brick-stack`      | `scene-chimney-courses-close-webgl.png`         | Common bond on the south and the east face of the stack; the bed joints meet at the edge between the two faces and run on around the cap; a course of headers comes once in seven courses.                                                                                              |

A face of the building that stays flat where the list says it is clad is a defect of the outdoor faces work. Report it; do not patch it on this branch.

Pixel checks, in a new spec `e2e/tests/scene-cladding-courses.spec.ts`, with `&scene=cladding-close&paint=cladding:<id>`. The harness always draws through WebGL 2 (`SceneHarnessView` passes `forceWebGL`, and `scene-webgl` is the only GPU project), so these checks run on WebGL 2 alone:

- For each of the six bonds, read the center column of the frame: the bed joints (pixels nearer the mortar color than the brick color) repeat every 21.2 pixels, within 1 pixel, in a frame 240 pixels high. The joint under the eighteenth course (world heights 1209.1 to 1218.6) lies 2.8 to 5.8 pixels above the center row.
- The size of the brick, with `&paint=brick-size:<id>`: the bed joints repeat every 13.9 pixels for `roman-1889` and every 23.8 for `us-handmade-1700s`, within 1 pixel. In a course of `roman-1889` the vertical joints stand at two alternating distances, one three times the other.
- For running bond and one-third running bond, read a row through the middle of each of three neighboring courses. The vertical joints of a course are 63.6 pixels apart. From one course to the next the nearest ones are 31.8 pixels apart in running bond and 21.2 in one-third running bond, and the third course repeats the first, each within 1 pixel.
- For `clapboard`, the shadow lines repeat every 35.7 pixels.
- For Flemish bond in the default size, a row through the middle of a course holds vertical joints at two alternating distances, one twice the other.
- For `&scene=chimney-courses-close&paint=brick-stack`, read one column 20 pixels left of the center column and one 20 pixels right of it, between the roof and the cap: the bed joints lie at the same rows in both, within 1 pixel, because the camera stands on the diagonal of the corner. One face is in the sun and the other in shade, so tell joint from brick in each column against the lightest and the darkest pixel of that column. This is the check that the courses are level around the stack.
- Check once on darwin that the picture of one bond fails against the baseline of another, and that the close picture of the stack fails with no paint, so that the tolerance still tells them apart. Record the result in the pull request.

For WebGPU (#1411, "Done when": the same wall looks the same on WebGPU and WebGL 2), one test in the live 3D pane, in a new spec `e2e/tests/scene-live-view-brick-courses.spec.ts`:

- It uses `guardLiveSceneSupport` of `e2e/tests/live-webgpu.ts`. A file with the `scene-` prefix runs in the `scene-webgl` project, which has a WebGPU adapter on macOS. If the test is written as a journey for the `chromium` project instead, it also calls `configureGpuChromiumOnMac`. On the linux runners the WebGPU half skips itself, and the macOS live view job (`E2E_REQUIRE_WEBGPU=1`) must run it.
- It opens a planted project whose story is in Flemish bond. No planter of `src/e2e-storage-hook.ts` holds a cladding today, so the test adds one, or it opens the project of `openPlantedProject` and lays the bond through the picker.
- It moves close to a wall, stays outside the distance at which a near wall fades (`e2e/tests/journeys/wall-fade-by-distance.spec.ts`), reads a settled frame (`settledLiveFrame` of `e2e/tests/live-pane-frames.ts`), and finds the bed joints at an even spacing in one column.
- It runs the same reading again with WebGPU removed, as `e2e/tests/scene-live-view-webgl-fallback.spec.ts` does, and compares the two: the spacing within 1 pixel, and the mean color of the bricks and of the joints within a tolerance that two repeated captures on darwin give. Record that tolerance in the spec.

If the near wall fades in `cladding-close` (the near-wall transparency of `engine/scene/near-wall-transparency.ts`), move the camera back until it does not, keep the frame inside the limits of cycle 15, and change the numbers above in proportion.

The present baselines must not move. `e2e/tests/scene-color-accuracy.spec.ts` still reads flat colors, because no present store holds a cladding.

### Journeys

- New `e2e/tests/journeys/lay-a-wall-in-a-brick-bond.spec.ts`: draw a room, choose the outside of a wall, pick "Flemish bond", change the mortar color, choose "Roman, 1889" from "Brick size", type a brick length, pick "One-third running bond", save, reload, and find the bond, the mortar, and the three lengths again under "Custom size"; one undo before the save takes the bond back and keeps the brick. The Outside controls show the color names twice once a bond is chosen, so the journey finds the mortar chip within the group "Mortar" and the brick color among the buttons outside it.
- `e2e/tests/journeys/finish-a-chimney-stack.spec.ts` gains a test: pick "Common bond" for a stack, change the mortar, reload, and undo to the plain stack. The page-wide `swatch(page)` of that spec matches two buttons once "Common bond" is chosen, which fails in Playwright's strict mode, so the new test scopes its two locators as the unit tests of cycle 11 do. The present test stays as it is: its stack has no pattern.
- Rows in `e2e/journey-coverage.json` and `e2e/JOURNEYS.md` as the coverage gate asks.

### Checks, documents, and issues

- The full check chain, `pnpm rgb:audit`, and the green proofs of the `feat:` commits, which the coordinator's queue makes.
- The spec and ADR-0296 have the brick sizes already, from the `docs:` commits of this plan. The format specification gains `brick` in cycle 4. No new decision record: ADR-0312 stays free.
- One `docs:` commit corrects a sentence of the brick bonds section of `docs/specs/2026-06-29-finishes-system.md`, which says that the texture of a pattern is 256 pixels square, so that a thin joint can vanish. Since rule 3 of ADR-0324 each axis of the raster has the smallest power of two, from 256 to 2048, that gives the thinnest line one pixel. The sentence on the common bond stays: its cell is drawn at 256 by 256, and the joint of 9.5 is five pixels high. ADR-0324 is the decision record of the change.
- The pull request closes #1410, #1411, and #1697. Its text says that corners are not part of it.
- Issues to file, each with the owner's sign-off on its milestone: "Turn brick bonds around a corner with closers" (with the sentences of BIA Technical Note 30 quoted in "Masonry sources", and the three cut bricks named under "Left out"); "Offer more brick bonds" (the list under "Left out"); "Give the top of a chimney stack a mortar wash".
- A comment on #1697: the mortar color is included because the spec lists it for a stack; porch piers stay without patterns until they have texture coordinates.

## Defaults taken

1. **Corners are not built.** ADR-0296 defers them, and BIA Technical Note 30 shows that a correct corner needs closers at one place of a wall. That needs anchors for each face, the parity of the courses around the outline, and rules at openings and bays: a design of its own. The unit table of cycle 1 leaves room for a closer.
2. **Common bond has a header course every seventh course**, as the spec says. It is inside the range of the source. Fifth and sixth course variants are later entries.
3. **Running bond is moved by half a brick in every size, and one-third running bond is the sixth entry.** The owner ruled so on 2026-12-25: "Include it, but that shouldn't change the half shift for older US bricks". So the user chooses the bond and the size apart, and neither changes the other. The notes of `norman` and `roman` say which bond is usual for them. Three details of the entry:
   - The shift is exactly a third of the module in every size. In a brick two headers long that is 67.7 mm for `modular`, two thirds of a header. One header would be the half of running bond there, and two entries would draw one wall.
   - The courses go to and fro: one in line, one moved by a third, one in line again. Figure 3 of Technical Note 30 draws it so. That repeat is the same bond when it is mirrored, so the entry needs no choice of direction, and the mirrored cell of fact 5 does no harm.
   - At a corner or an opening nothing is added, as in the other bonds. In a wall with real corners every second course would start with a third of a brick (Figure 3), which at a corner is the end of a brick three headers long. See "Left out".
4. **Twelve named brick sizes and a typed size.** The owner asked for all of them on 2026-12-25: US modular, the older US standard size, and several historic ones. A new bond starts at US modular, also in an old house: no source supports one size for a period, and the list is one step away.
5. **The battens motif, the Mortar control, and the size field are not built here.** The wall cladding plan builds them. Cycle 7 adds to the size field for a bond, and cycle 8 pins that the Mortar control serves one.
6. **A stack lists stucco, coursed stone, and the six bonds, under the legend "Masonry".** "Cladding" would match the wall, but a stack is built of masonry and not clad in it.
7. **A stack gets the Mortar color and the size controls.** The spec lists them for a stack, and it is later than the line of #1697 that leaves the mortar out.
8. **A stack with no entry keeps today's look**, and "Plain color" is the first choice of the picker. No stack changes when a file from an earlier version opens.
9. **Porch piers get no patterns.** The spec says so: they have no texture coordinates yet.
10. **One schema revision, for `brick`, and no registry version change.** Its number is the next free one when cycle 4 starts and is set again when the branch joins (cycle 4, "The number"). No other cycle, test, or document of this plan names it.
11. **No decision record.** The brick sizes revise decision 7 of ADR-0296, which is not built yet, and the spec section it points to. The sources are named there, in the test cases, and in a comment of the registry file.
12. **The texture is not flipped.** The cell is mirrored on a wall (fact 5), all six bonds are the same bond when mirrored, and a flip would move the present stone, shingle, and roofing pictures.
13. **The clad building is the test building with every roof shape plus a paint store.** A new building would repeat its geometry.
14. **The pictures show the motif kinds a cladding has**: `plain`, `laps`, `battens`, `courses`, `bond`. No cladding has the `seams` or the `blocks` motif.
15. **`bondCourseBricks` is public**, beyond the cell and the line test that the spec names, so that the source checks read as layouts and not as pixels.
16. **A shift is a list of named steps, taken modulo the length of its course:** half a stretcher, half a header, or a third of a stretcher. The first draft counted quarters of a stretcher, which puts a header off center when three headers fill a stretcher.
17. **The size fields of a cladding start in inches or in millimeters,** not in feet or meters as every other length field does. The rule is built in cycle 4 of the wall cladding plan. A joint of 3/8 inch would read 0.031 in feet. For metric, the application itself writes a length under 100 mm in millimeters (`formatAdaptiveLength`), and the brick sources give millimeters. Centimeters would be as exact, because a field shows them to one decimal, but a joint would read 1.
18. **The WebGPU check runs in the live 3D pane.** The harness draws through WebGL 2 only, and a second harness backend would move the meaning of every present baseline.
19. **In the clad building `wing-0` and `wing-1` stay in the brick of their story.** The single claddings go to walls that a camera sees: the two garden walls, the back of the upper story, and its front.
20. **A size is stored as lengths, and its name is found by comparing them.** A course height in `brick` as well would be a second copy of `scale`, and `scale` cannot be left out, because the format requires it. A name in the file would need a rule for a name that a reader does not know and for a listed size that is corrected later. With lengths a wall never changes because the list did.
21. **For a bond the "Course height" field changes the course alone.** The first draft grew the whole brick in proportion, which was a stand-in for a missing length field. Stone still grows in proportion.
22. **A change of the size keeps the bond and both colors and brings the joint of the new size.** A change of the bond keeps the brick, the joint, the course, and the colors. A change to another material drops the brick, and a later bond starts at the default again.
23. **The header follows the width of the brick and has no field.** Two or three headers fill a stretcher, whichever is nearer. So a header is drawn at most 7 percent longer or 5 percent shorter than the brick is wide (4.8 mm longer for `us-standard`, 6.3 for `us-handmade-1700s`), which a mason takes up in the joints. A typed length keeps the width of the size it started from.
24. **Common bond in a long brick moves its stretcher courses by a third.** With half a brick, a joint of the header course would stand over a joint of the course below. Only a long brick is laid so: in a brick two headers long the step is half a brick, as in running bond. Running bond itself stays at half a brick in every size (default 3).
25. **The roman and norman bricks of today and the roman brick of 1889 are separate entries,** because their courses differ by an eighth. For norman the older height stands in the note.
26. **The notes give inches, and millimeters for the UK brick, whatever the units of the project are.** These are the names of the sizes in the trade. The fields below show the lengths in the units of the project.
27. **A typed size never loses its joints in the 3D view.** The raster of a bond grows as that of every pattern does, to 2048 pixels on an axis, and past that the joint is drawn one pixel wide (cycle 1, cases 15 and 16). The twelve listed sizes need 256 pixels in all six bonds.
28. **The note under "Brick size" is announced when the size changes** (the role `status`), and a refused length is announced as every refused length is. The list is a native `select`, so it is reached and changed with the keyboard, and "Custom size" is a line of text in it, not a color or an icon.
29. **No test measures time.** The one cost that a stored size could raise is the number of textures, and cycle 6 counts them. A raster is made once for each bond, size, and pair of colors that a project shows.
30. **The masonry list of a stack is a view of the cladding registry**, filtered by material. It is no family of its own in `builtinSurfacePatterns`, so an id stays unique, and a later masonry cladding joins the list with no edit.
31. **The harness stores of this plan stand in a module of their own**, `app/harness-paint-cladding.ts`, with one row for each name in the tables of `app/harness-paint.ts`. Other branches add rows to the same tables, and a module for each keeps their joins to one line.

## Left out

- Corners with closers, and the registration of head joints at a corner: the issue above. Three cut bricks belong to it. A queen closer is a brick cut in half along its length, which shows a quarter of a brick on the face and stands beside the header at the corner in English and Flemish bond. A three-quarter bat starts the header course of common bond at a corner and makes the Dutch corner. A king closer is a brick with one corner cut off, at a splayed reveal.
- The third of a brick that starts every second course of one-third running bond at a corner, and the cut third at a jamb.
- Closers at the jambs of doors and windows, and header or upright courses over them and at a sill. An opening cuts the bricks where it falls, and its head and its sill need not meet a bed joint.
- More bonds: common bond with a header course every fifth or sixth course, a Flemish header course, English cross bond, garden wall bonds, and a stretcher bond whose courses step on by a third in one direction (a raking bond). The last one leans to one side, so it would be the first bond that the mirrored cell of fact 5 turns around. Joint profiles. The issue above.
- Sizes that no source was read for, and sizes that are rare on houses: see "Not in the list" under "Masonry sources". The typed size covers them.
- A default size that follows the period of the project.
- A bed joint and a head joint of two widths, which face brick of the 1890s sometimes had.
- Brick lengths that differ from brick to brick, as in handmade work.
- A swatch in the picker at the stored size. The swatches show the bonds in the default brick.
- The top of a stack: it draws the pattern in plan. A mortar wash or a crown is the issue above.
- A break of the bond at the first corner of a stack whose perimeter is not a whole number of modules. On a default stack in the default brick it is 1.6 mm, and in another size it is a cut brick.
- Patterns on porch piers.
- Relief of the joints in 3D (#1619).
- The band on the plan (#1409) and patterns drawn on the 2D plan.
