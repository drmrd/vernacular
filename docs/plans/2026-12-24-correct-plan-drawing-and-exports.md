# Correct the Plan Drawing and the Exports Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review`, then `/refactor` or an empty marker commit.

**Goal:** Each mark that the plan, the image exports, and the plank floor draw is at its true place and size, and a click or a pan acts on what the user sees. Ships in 0.5.1.

**Architecture:** Corrections at the cause, in `core/geometry`, `core/scene`, `core/patterns`, `core/export/svg`, and `editor/plan`. No change to stored data, to a schema, or to a control.

**Design:** `docs/knowledge/decisions/ADR-0324-a-plan-drawing-keeps-each-mark-at-its-true-place-and-size.md`. "Rule N" below means its numbered decisions. Read it first.

## Global Constraints

- Build on `main` as it is. Node v22 first on PATH: `$HOME/.nvm/versions/node/v22.22.3/bin`.
- `core/` imports no React and no Three.js; `engine/` is the only Three.js importer.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers. `core/export/svg/svg-plan-exporter.ts` has 389 lines already, so new export code goes into new modules and that file only shrinks.
- The test author sees only the public signatures below, never the implementation.
- `refactor:` commits never edit test bodies. A test fix from review lands as `test:`.
- No em-dashes, US spelling, no names of other products, invented test buildings only, no trailers.
- Lane rules: `git commit --no-verify` after eslint, `prettier --check`, typecheck, and commitlint by hand; never `git stash`; heavy commands through `heavy.sh` with the sandbox off.
- Only ADR-0324. If a second record seems needed, stop and report.

## What a probe showed (2026-12-25)

A throwaway version of cycles 1 to 4, 7, 8, and the ruler part of 9 ran against 12,945 tests of `core`, `editor`, `engine`, `session`, `bridge/react`, and `tests`. It was removed. Eight existing tests failed, and the cycles below name each one as a fixture. It did not cover cycles 5, 6, and 10, the scale bar, or lone surrogates, so expect more fallout there. It accepted a centroid anywhere inside the centerline outline; cycle 1 asks for the inside of the wall faces, so room labels need a second look at the fallout.

## Meets other lanes of the same release

- `correct-walls-and-openings`, Task 8, also adds `distanceToWallBody` and `hitBounds`. Cycle 8 here uses the same names, signatures, and rule. At the join take **their** version of `core/scene/wall-hit.ts`, `core/elements/element-hit.ts`, `editor/plan/plan-hit-test.ts`, `editor/plan/hit-test.ts`, `editor/plan/hit-test-wall-face.ts` and of the tests for them, then keep the catch distance parameter of this lane. Their calls of `planClickTarget(selectables, world)` need a third argument, `DEFAULT_HIT_TOLERANCE_MM`.
- `correct-selection-and-drawing-tools` adds a primary-press gate in `compose-pointer-handlers.ts` (their Task 1), builds one `clickTargetAt: (world: Point) => ElementRef | null` in `usePlanLayers` (their Task 2), and changes `useSpaceHeld` (their Task 7). At the join `clickTargetAt` closes over `catchDistanceMm(viewport)`. A middle press still pans through their gate. Cycle 10 here does not touch `useSpaceHeld`.

## Review Focus

1. A label is never on a wall, in a void, or on a stack (cycle 1), and a room label never paints a line that the layout did not choose (cycle 2).
2. The export draws no line without a width and no text outside the frame (cycles 5 and 6). Both have sweep tests over a full house.
3. At the nearest zoom a click between the faces of a wall still hits it (cycle 8).
4. After a lost release no plain mouse move changes the view (cycle 10).

---

### Task 1: The label of a room stands on the floor of the room

- **Defect:** `label-outside-its-room.md`. Rule 1.
- **Behavior:** `polygonCentroid` gives the centroid of the area. `roomLabelAnchor` keeps the centroid of `room.polygon` when it is on the floor: inside `clearPolygon` and outside `holes`, or inside a piece of `cut.clear` when the room is cut. Otherwise it gives an interior point of the floor (of its largest piece). A room with no floor left keeps the centroid.
- **Test files:** `core/geometry/polygon.test.ts`, `core/scene/room-label-anchor.test.ts`; new `editor/plan/room-label-place.test.ts` (through `drawPlan`) and one case in `core/export/svg/svg-plan-exporter.test.ts`.
- **Implementer may touch:** `core/geometry/polygon.ts`, `core/scene/room-label-anchor.ts`, `core/porch/flight-aim-from-scene.ts` (the doc comment of `deckMiddle`).
- **Public signatures (unchanged):** `polygonCentroid(polygon: readonly Point[]): Point`; `roomLabelAnchor(room: RoomSceneNode): Point`; `pointInPolygon(point, polygon): boolean`; `interiorPoint(outline, holes?): Point | undefined`.
- **RED cases:**
  1. `polygonCentroid`: a 10000 x 4000 rectangle with extra corners at (7000,4000), (8000,4000), (9000,4000) gives (5000,2000), as without them; L (0,0), (6000,0), (6000,1200), (1200,1200), (1200,6000), (0,6000) gives (1933.33, 1933.33) within 0.01; both windings give the same point; the same polygon moved by (1e6, -1e6) gives the moved point; a rectangle with whole coordinates gives exact numbers.
  2. A polygon with no area (two points, or all on a line) gives the mean of its corners. The empty polygon gives the origin.
  3. Walls 114 thick on that L: the anchor is (600, 3543), inside `clearPolygon`.
  4. A 10000 x 4000 room whose north wall meets partitions of the next rooms at x = 7000, 8000, 9000: (5000, 2000).
  5. A U room, 6000 wide, arms 1200 wide and 5000 deep: on its floor and not in the yard between the arms.
  6. A 6000 x 4000 room with a 2000 x 2000 courtyard in the middle and no stack: on the floor, outside the hole.
  7. An L whose centroid lies on the centerline of a wall, (0,0), (4000,0), (4000,1000), (1000,1000), (1000,3000), (0,3000): the anchor is inside `clearPolygon`, not at (1500,1000).
  8. The text of the plan and of the SVG export for the L of case 3 is drawn at the projected anchor. Read it from the recorded `fillText` calls and the `<text>` element. Use an unnamed room, whose one line stands at the anchor before and after Task 2. In the export take the place of the anchor from the end of a wall's `<line>` in the same file and the distance in plan millimeters, not from a literal or a margin, so that the test survives the new frame of Task 6.
- **Sweeps and fixtures in the same RED step:** `editor/elements/room/room-editor.test.ts` "anchors a room at the centroid of its polygon": give `lShapedRoomNode()` in `editor/plan/overlay-element-fixtures-test-support.ts` a `clearPolygon` inset by 57 ((57,57), (3943,57), (3943,943), (943,943), (943,2943), (57,2943)) and state (500, 1943) as the anchor, with a new constant name. All cases of `room-label-anchor.test.ts` stay true. Grep the tests for `polygonCentroid` and `room-label` in `editor/plan` and `editor/shell` for rooms that are not rectangles.
- **GREEN approach:** shoelace sums relative to the first corner, so whole coordinates stay exact; `isDegeneratePolygon` picks the fallback. The anchor treats an uncut room as one region `{ outline: clearPolygon, holes }` and then follows the path that the cut room follows today. `engine/scene/porch-support-builder.ts` has its own mean, used only as an origin for float precision; leave it.
- [ ] RED: `test: expect a room label to stand on the floor of its room`
- [ ] GREEN: `fix: place a room label at the centroid of the area or inside the room`
- [ ] BLUE

### Task 2: A room label shows only the lines that fit

- **Defect:** `room-area-line-overflow.md`. Rule 2.
- **Behavior:** a room whose layout is `name-only` shows its name and no area. A label of two lines is centered on its anchor: name 7 px above, area 7 px below. One line stands at the anchor.
- **Test file:** `editor/plan/draw-plan.test.ts`; new `editor/plan/room-label-lines.test.ts`.
- **Implementer may touch:** `editor/plan/draw-plan.ts`; new `editor/plan/draw-room-label.ts` if the function moves (keep the export from `draw-plan.ts`).
- **Public signatures:** `drawRoomLabel(ctx, room, options)` gains optional `kind?: RoomLabelPlacement['kind']` in `options`; absent means all lines, `'name-only'` means the name, `'hidden'` paints nothing. `drawPlan` and `layoutRoomLabels` do not change. Font 12 px, line height 14 px.
- **RED cases:**
  1. `drawPlan` with a 6000 x 1200 room named "Hall" at scale 0.02: the texts painted are exactly `['Hall']`.
  2. The same room at 0.08: name and area.
  3. A sweep over scales 0.01 to 0.2 for three named rooms, each alone in its scene and each at least 1300 deep: 6000 x 1300, 4000 x 3000, 10000 x 4000. The texts painted agree with `kind` of `layoutRoomLabels`, and each text, taken as 12 px high around its y, lies inside the footprint of its room on the screen. A lower room is no case here. In one, no line shows, because each line shows only where its whole text box is on the floor.
  4. A room at the lowest scale that gives name and area: the area line is not on the south wall.
  5. An unnamed room paints its area at the anchor. A hidden label paints nothing.
  6. Two labels pushed apart by the declutter keep both lines centered in the boxes that `layoutRoomLabels` gives.
- **Fixtures in the same RED step:** `draw-plan.test.ts` "paints the name then the area below it at the projected centroid for a named room": the y of the name is now centroid - 7 and of the area centroid + 7.
- **GREEN approach:** pass `layout.kind` from `drawRoomLabels`. The export always draws both lines at a fixed size in millimeters and stays.
- [ ] RED: `test: expect a tight room to show its name alone and both lines centered`
- [ ] GREEN: `fix: paint only the label lines that fit the room`
- [ ] BLUE

### Task 3: Each leaf of a double door is half the opening

- **Defect:** `double-door-leaves.md`.
- **Behavior:** on the plan each leaf of a double door is half as long as the opening is wide, and both arcs close at the middle of the opening. A single door does not change.
- **Test files:** `editor/plan/opening-geometry.test.ts`, `editor/plan/draw-opening.test.ts`.
- **Implementer may touch:** `editor/plan/opening-geometry.ts`, `editor/plan/draw-opening.ts`.
- **Public signatures:** `swingLeafGeometry(node: OpeningSceneNode, options?: { leaf?: 'primary' | 'secondary'; double?: boolean }): SwingLeafGeometry` with `{ hinge, leafEnd, closed, counterclockwise }`. Hinges stay at the jambs.
- **RED cases:**
  1. For a door 1626 wide, both hinge sides, both facings, walls along x, along y, and slanted: with `double`, `distance(hinge, leafEnd)` and `distance(hinge, closed)` are 813, `closed` is `node.center` for both leaves, and the two hinges are the two jambs.
  2. `drawOpening` with `door-swing` and `double: true`: two arcs of radius 813 x scale, ending at the projected center, and two leaf segments of that length.
  3. The arc of each leaf is still the short one (at most 180 degrees).
  4. A single door 813 wide: leaf 813, closing at the other jamb.
- **Fixtures:** none; the present double door cases stay true.
- [ ] RED: `test: expect each leaf of a double door to be half the opening`
- [ ] GREEN: `fix: draw the leaves of a double door at half the width of the opening`
- [ ] BLUE

### Task 4: A plank floor shows the end joints of its boards

- **Defect:** `plank-end-joints.md`. Rule 3.
- **Behavior:** each axis of a pattern raster has the smallest power of two that is at least cell length / line width, from 256 to 2048. The plank is 1024 x 256. Slate, wood shingles, metal, tile, and parquet stay 256 x 256.
- **Test files:** `core/patterns/courses-raster.test.ts`, `blocks-raster.test.ts`, `seams-raster.test.ts`; new `core/patterns/pattern-lines-of-each-registry-entry.test.ts`; `engine/materials/pattern-material.test.ts`.
- **Implementer may touch:** `core/patterns/pattern-raster.ts`, `core/patterns/pattern-shape.ts`, `core/index.ts`, `engine/materials/pattern-texture.ts`.
- **Public signatures:** `interface PatternRaster { readonly width: number; readonly height: number; readonly pixels: Uint8ClampedArray }` (`size` is gone); `PATTERN_RASTER_SIZE = 256` stays as the smallest side; new `PATTERN_RASTER_MAX_SIZE = 2048`; `PatternShape` gains `readonly lineWidth: number` (joint, seam, or slat line, in mm). `rasterPattern(motif, colors)` and `patternShape(motif)` keep their form.
- **RED cases:**
  1. Plank of the registry: 1024 x 256. In the middle of each of the two rows of boards there are pixels in the line color. The joints of the two rows are half a board apart.
  2. For every entry of `builtinSurfacePatterns`: each stretch where `isLine` holds along a line through the middle of a course, block, or pan has at least one line pixel within one pixel of its place, and the run of line pixels is at most one pixel wider than the line.
  3. For every entry `cell / raster side` is not above `lineWidth` on either axis, and each side is a power of two from 256 to 2048.
  4. A line too thin for 2048 pixels gives a side of 2048.
  5. The texture of a plank floor has an image of 1024 x 256 with `4 * 1024 * 256` bytes.
- **Fixtures in the same RED step:** `core/patterns/pattern-raster-test-support.ts` (`pixelAt` reads `raster.width`); "covers one repeat cell with opaque RGBA pixels" in the three raster tests (`width` and `height`); grep `raster.size` and `PATTERN_RASTER_SIZE` in `core`, `engine`, `editor`.
- **GREEN approach:** `patternShape` names the line width per motif kind; the raster computes one side per axis. The joint keeps its true width.
- [ ] RED: `test: expect a plank floor to show the end joints of its boards`
- [ ] GREEN: `fix: give a pattern raster enough pixels for its finest line`
- [ ] BLUE

### Task 5: The export fills wall corners and states every line width

- **Defects:** `notch-at-export-corner.md`, `thin-lines-in-image-exports.md`. One file and the same byte-for-byte fixtures. Rule 4.
- **Behavior:** a wall with an opening gets a disc, as wide as the wall, at each of its own ends that a standing stretch reaches. Jambs are 20 mm wide. Boxes of projecting windows, dimension lines, extension lines, and arrowheads are 10 mm wide.
- **Test files:** new `core/export/svg/svg-plan-exporter-corners.test.ts` and `svg-plan-exporter-line-widths.test.ts`.
- **Implementer may touch:** `core/export/svg/svg-plan-exporter.ts`; new `core/export/svg/svg-wall-strokes.ts`; `svg-arrowheads.ts`, `svg-plan-palette.ts`, `svg-document.ts`.
- **Public signatures:** `new SvgPlanExporter(kinds?).export(project, options?): { content: string }`. The output is the contract: a disc is `<circle cx cy r fill data-node-id>` in the group `data-layer="walls"`, directly after the line of its stretch, with `r` = half the effective thickness, `fill` = the wall ink `#222222`, and the node id of the wall. `svgElement('circle', ...)` serializes it. `SVG_PLAN_LAYER_STROKE_WIDTH_MM` gives 20 (`atWalls`) and 10 (`annotation`).
- **RED cases:**
  1. A square house of four walls with one window in the south wall: a disc at each end of the south wall, at the projected corner. Take the place of the corner from the end of a neighbor wall's `<line>` in the same file, not from a literal, so that the test survives the new frame of Task 6. The south wall is two `<line>`s with `butt` caps; the other walls are one line with round caps and no disc.
  2. Two openings in one wall: two discs, none at a jamb.
  3. An opening flush with the start of the wall: no disc at that end. An opening over the whole wall: no line and no disc.
  4. A masonry wall: `r` from the effective thickness.
  5. A slanted wall and a wall of a bay: the disc is on the wall end, read from the end of the stretch it follows.
  6. Sweep: in the export of a house with walls, a door, a garden window, two dimensions, a stair, a chimney, and a roof, every element with a `stroke` has a `stroke-width` above 0.
  7. The same sweep over `createPlanPreview` of that house.
- **Fixtures in the same RED step:** `svg-plan-exporter-wall-output.test.ts` (`stroke`, `jambs`, and expected files: `stroke-width="20"` on jambs and a `<circle>` where due); `svg-plan-exporter.test.ts`; `svg-plan-exporter-bays.test.ts`; `svg-plan-exporter-bay-sides-on-one-line.test.ts`; `svg-plan-exporter-garden-window.test.ts`; `plan-preview.test.ts` (`circle` in `ALLOWED_ELEMENTS`; `cx`, `cy`, `r` in `ALLOWED_ATTRIBUTES`).
- **GREEN approach:** move the wall stroke functions into the new module. `wallFaceGeometry` passes the ends of the run through untouched, so exact equality tells whether a stretch reaches an end, as `isUncutStretch` does today.
- **Default taken:** a jamb nearer to the corner than half the wall thickness is partly under the disc, as it is today under the round end of a neighbor wall.
- [ ] RED: `test: expect filled corners and a stated width on every line of the plan export`
- [ ] GREEN: `fix: fill the wall corners and state the line widths in the plan export`
- [ ] BLUE

### Task 6: The export frame holds everything it draws

- **Defect:** `export-frame-cuts-drawing.md`. Rule 5.
- **Behavior:** the frame counts each end of a wall with a box of half the effective thickness in every direction, and the box of every line of text. The default margin of 100 mm is outside that. Labels do not count when annotations are off. An empty plan keeps the margin-only view.
- **Test files:** `core/export/svg/svg-view.test.ts`; new `core/export/svg/svg-plan-labels.test.ts` and `core/export/svg/svg-plan-exporter-frame.test.ts`.
- **Implementer may touch:** `core/export/svg/svg-view.ts`, `core/export/svg/svg-plan-exporter.ts`, new `core/export/svg/svg-plan-labels.ts`, `core/index.ts`.
- **Public signatures:**
  - `interface SvgPlanLabel { readonly text: string; readonly at: Point }`; `at` is in world millimeters, the middle of the baseline.
  - `svgPlanLabels(graph: SceneGraph, preferences: UnitPreferences): readonly SvgPlanLabel[]`: names and areas of rooms, and dimension texts, in drawing order.
  - `svgPlanLabelBounds(label: SvgPlanLabel): PlanBounds`.
  - `planContentBounds(graph, drawn, labels?: readonly SvgPlanLabel[]): PlanBounds | null`; absent means none.
  - Width in em of 280 mm: 1 for M, W, m, w, @, %, and characters from U+2E80 up; 0.8 for other capitals and other characters outside ASCII; 0.65 for the rest. Height: 1 em above the baseline, 0.3 em below. The second line of a room label is 320 mm below the first.
- **RED cases:**
  1. A 10000 x 8000 room, walls 114, with an overall dimension 600 outside each of the four sides: every `<text>` box lies inside the `viewBox`. In the test take 0.5 em for each character, 1 em up, 0.2 em down.
  2. The same with one dimension only, once for each side, in metric and in imperial.
  3. Walls of 316 (stone) and 305: the frame of a 4000 x 3000 wall loop is the centerline box grown by half the thickness, then by 100, on all sides.
  4. A room 1000 wide at the west edge named "Butler's Pantry Passage": the name is inside.
  5. `annotations: false`: the frame is that of the walls, whatever the names and dimensions.
  6. `marginMm: 0`: no wall ink and no text outside.
  7. A single slanted wall: its round ends are inside.
  8. Every `<text>` of the export is one of `svgPlanLabels`, at its projected place, so the frame and the drawing cannot disagree.
  9. `createPlanPreview`: wall ink inside its `viewBox`.
- **Fixtures in the same RED step:** `svg-view.test.ts` (bounds grow by half of each wall thickness); `svg-plan-exporter-wall-output.test.ts` (sizes and all coordinates); `svg-plan-exporter-room-cut.test.ts` (literal 4200 x 3200 with all its coordinates, and the label place in "labels the room with the area that is left, at the label anchor", which adds only `MARGIN_MM` and now adds half the wall thickness too); `svg-plan-exporter-chimneys.test.ts` (`toSvg` adds half the wall thickness; the two cases with a stack past the walls or alone stay true); `svg-plan-exporter.test.ts` (two places build a view from `planContentBounds(graph, [])` and must pass the labels); the literal sizes in `svg-plan-exporter-options`, `-elements`, `-garden-window`, `-all-floors`, and `plan-preview.test.ts`. Grep `viewBox`, `MARGIN`, `width="`, `height="`, and `planContentBounds` in the export tests of `core`, `editor`, `app`, `session`, `tests`, and `e2e`.
- **GREEN approach:** the renderer draws from `svgPlanLabels`, so there is one source for text. Elements keep their point bounds; their lines are at most 20 mm wide, inside the margin.
- [ ] RED: `test: expect the export frame to hold the walls and the text`
- [ ] GREEN: `fix: frame a plan export around the full walls and the text`
- [ ] BLUE

### Task 7: A control character in a name does not break the export

- **Defect:** `control-character-in-export.md`. Rule 6.
- **Behavior:** in text and in attributes the export writes a space for each character that XML 1.0 forbids: U+0000 to U+0008, U+000B, U+000C, U+000E to U+001F, U+FFFE, U+FFFF, and a surrogate without its partner. Tab, line feed, and carriage return stay. The project is not changed.
- **Test files:** `core/export/svg/svg-document.test.ts`; new `core/export/svg/svg-plan-exporter-names.test.ts` (jsdom).
- **Implementer may touch:** `core/export/svg/svg-document.ts`.
- **Public signatures (unchanged):** `escapeXmlText(value: string): string`, `escapeXmlAttribute(value: string): string`.
- **RED cases:**
  1. The export of a house with a room named `'Front\u000bParlor'`: `DOMParser` with `image/svg+xml` gives no `parsererror`, and the text is `Front Parlor`.
  2. A sweep over all forbidden characters in both functions, and in a wall id of the export.
  3. A lone high and a lone low surrogate become a space. A paired emoji and accented letters stay.
  4. Tab, line feed, and `&`, `<`, `>`, `"` are written as today.
  5. The room record keeps its name after the export.
- **Fixtures:** none.
- **GREEN approach:** one replacement before the present ones. Check the code points in a function; a regular expression with control characters breaks the lint rule.
- [ ] RED: `test: expect a plan export to open when a name holds a control character`
- [ ] GREEN: `fix: write a space for a character that XML forbids`
- [ ] BLUE

### Task 8: A pointer catches within the same distance on the screen at every zoom

- **Defect:** `catch-distance-ignores-zoom.md`. Rule 8.
- **Behavior:** a click, a hover, the start of a drag, the face highlight, and the placement of an opening with a pointer catch within 12 px. A wall is hit at distance 0 between its faces and up to half a thickness past each end; outside its body it is hit within the catch distance of its centerline. The face highlight keeps its own measure: distance 0 between the faces, and up to the catch distance beyond a face line, between the ends of the wall. The keyboard keeps 150 mm.
- **Test files:** new `editor/plan/catch-distance.test.ts` and `editor/plan/catch-distance-at-each-zoom.test.tsx` (whole plan); `core/scene/wall-hit.test.ts`; `editor/plan/hit-test.test.ts`.
- **Implementer may touch:** new `editor/plan/catch-distance.ts`; `editor/plan/plan-click-target.ts`, `hover-target.ts`, `use-plan-hover.ts`, `use-plan-selection.ts`, `selection-move-rules.ts`, `use-selection-move.ts`, `use-opening-placement.ts`, `authoring-tool-handlers.ts`, `use-wall-face-plan-highlight.ts`, `hit-test.ts`, `hit-test-wall-face.ts`, `plan-hit-test.ts`; `core/scene/wall-hit.ts`, `core/elements/element-hit.ts`, `core/index.ts`.
- **Public signatures:**
  - `CATCH_DISTANCE_PX = 12`; `catchDistanceMm(viewport: Pick<Viewport, 'scale'>): number`.
  - `planClickTarget(selectables: PlanSelectables, world: Point, catchMm: number): ElementRef | null`.
  - `interface PlanPick { readonly world: Point; readonly catchMm: number }`; `hoverTarget(selectables, pick: PlanPick, selectedKeys): ElementRef | null`; `selectionGrabGhost(scene, selectedIds, pick: PlanPick)`.
  - `PlacementPlan` gains `readonly catchMm: number`; `placeOpeningNear(plan, point, type)` keeps its form.
  - `distanceToWallBody(node: WallSceneNode, point: Point, tolerance: number): number | null`; optional `hitBounds?(node: Node): PlanBounds` in `ElementHitFields`.
  - `DEFAULT_HIT_TOLERANCE_MM = 150` stays for the keyboard. `hitTestWalls(walls, point, tolerance)` and `hitTestWallFace(walls, point, tolerance)` keep their form.
- **RED cases:**
  1. `catchDistanceMm` is 150 at 0.08, 600 at 0.02, and 3 at 4.
  2. Whole plan (`mountDragPlan`, `zoomTo`) at 0.02, 0.08, and 1: a click 10 px beside the centerline of a 114 wall selects it (at 1 it lies inside the body); a click at the larger of 14 px and half the thickness plus 2 px does not. Also at the smallest scale, 0.002.
  3. The same distances for hover, for the start of a drag of a selected wall, and for a door placed with the pointer. The refusal "no host wall" comes beyond them.
  4. At scale 4 a click 50 mm from the centerline of a 114 wall selects the wall, and 60 mm does not.
  5. `planClickTarget` of a 600 wall with a catch of 3: 290 hits, 310 misses, on both sides and past a free end. A wall with a thicker masonry profile goes by the effective thickness.
  6. A dimension line catches within 12 px at 0.02 and at 1.
  7. The order of kinds stays: a chair over a wall wins, and a wall over a room.
  8. The keyboard places a door 140 mm from a wall and not 160, at scales 0.02 and 4.
  9. `hitTestWallFace` on a 600 wall at 10 mm from the centerline gives the side of the pointer with a tolerance of 3. At 302 from the centerline it gives a side, at 304 none, on both sides.
  10. A wall of no length is hit within the tolerance of its point, and gives no NaN.
- **Fixtures in the same RED step:** `wall-hit.test.ts`: "hits at the distance to the centerline", "hits at the tolerance", "misses beyond the tolerance", and "measures from the path end past either end" use a wall 200 thick with a tolerance of 50, so a point inside the body is now at distance 0 and the misses move past 100. `wall-picking-geometry.test.ts`: in "measures the distance to a slanted wall at right angles to it" the miss moves to 110 mm. New arguments in `plan-click-target.test.ts`, `hover-target.test.ts`, `selection-move-rules.test.ts`, and any other caller (grep the four names). `element-kind-test-support.ts` compares `hitBounds` too. `use-opening-placement.test.ts` runs at scale 1; check that each distance there still means what its title says.
- **GREEN approach:** work in the frame of the wall; the body is `length + thickness` by `thickness`. `planHitTest` indexes `kind.hitBounds?.(node) ?? kind.bounds(node)`. `crossesRect` does not change here; the walls lane changes it.
- **Default taken:** at a far zoom 12 px can cover a small room, and the wall then wins, as the hit order says.
- [ ] RED: `test: expect a pointer to catch within 12 pixels at every zoom`
- [ ] GREEN: `fix: catch plan elements within a distance on the screen`
- [ ] BLUE

### Task 9: Imperial ruler labels and the scale bar state exact inches

- **Defect:** `imperial-ruler-labels.md`, and the same fault in the scale bar. Rule 7.
- **Behavior:** below one foot the labels step by 1, 2, 3, or 6 inches; from one foot by 1, 2, or 5 times a power of ten in feet. The scale bar takes the largest step not above its target from the same steps, with 1/2, 1/4, and 1/8 inch below one inch. Metric does not change.
- **Test files:** `editor/plan/ruler-label-spacing.test.ts`, `editor/plan/ruler.test.ts`, `editor/plan/scale-bar.test.ts`.
- **Implementer may touch:** `editor/plan/ruler-label-spacing.ts`, `editor/plan/scale-bar.ts`, `editor/plan/nice-numbers.ts`; new `editor/plan/nice-imperial-lengths.ts`; `editor/plan/ruler.ts` (only its comment, which says "whole feet in imperial").
- **Public signatures (unchanged):** `rulerLabelSpacingMm(preferences: UnitPreferences, scale: number): number`; `scaleBar(scale, preferences, targetPx): { lengthPx: number; label: string }`. Constants: least label gap 60 px, scale bar target 80 px, largest scale 4 px/mm, 25.4 mm per inch.
- **RED cases:**
  1. Label spacing at 0.3 is 1 ft, at 0.5 is 6 in, at 1 is 3 in, at 2 is 2 in, at 4 is 1 in, each within 1e-9.
  2. Sweep of scales from 0.002 to 4: the gap is at least 60 px, and `parseLength` of each label text gives the position of its tick within 1e-6 mm. No two neighbor labels are equal.
  3. Scale bar, target 80 px: at 0.5 it is 6" and 76.2 px; at 1 it is 3"; at 4 it is 1/2" and 50.8 px. For the same sweep the label is the exact length of the bar and the bar is at most 80 px.
  4. The existing imperial and metric cases stay.
- **Fixtures:** check `ruler.test.ts` for imperial labels below a foot.
- **GREEN approach:** one list of steps in inches that both functions read. `axisSamples` in `viewport.ts`, which adds the step for each tick, stays as it is: over 2000 ticks its error is about 1e-7 mm, below the 1e-6 of case 2. The minor ticks stay on the metric grid, as the comment there says.
- [ ] RED: `test: expect imperial rulers and the scale bar to state exact inches`
- [ ] GREEN: `fix: step imperial rulers and the scale bar by whole inches below a foot`
- [ ] BLUE

### Task 10: A pan ends with its pointer and the fit key leaves shortcuts alone

- **Defects:** the pan of #1247 and the fit key of #1687. Rule 9.
- **Behavior:** a pan ends, and the view stays, when its pointer is canceled, loses its capture, or moves with no button held. That move does not pan. While a pan runs another pointer neither moves nor ends it, and a press of another pointer does nothing. A new press of the same pointer ends the old pan first. F does not fit the plan while Control, Command, or Alt is held; F with Shift or Caps Lock fits.
- **Test files:** new `editor/plan/pan-interrupted.test.tsx` (whole plan); `editor/plan/use-viewport-controls.test.ts` (`.tsx` if that is its name); `editor/plan/compose-pointer-handlers.test.ts`.
- **Implementer may touch:** `editor/plan/use-viewport-controls.ts`; `editor/plan/compose-pointer-handlers.ts`. The pan (`usePanGesture`, with its calls of `setPointerCapture` and `releasePointerCapture`) moves to new `editor/plan/use-pan-gesture.ts`. `useSpaceHeld` and the exports of `use-viewport-controls.ts` stay where they are.
- **Public signatures:** `ViewportControls` gains `isPanHeld: () => boolean`, `onPanPointerCancel: (event) => void`, `onPanLostPointerCapture: (event) => void`. `onPanPointerMove(event)` returns true for every move while a pan runs, and false for the move that ends it. `useFitToContent(target, setViewport)` keeps its form.
- **RED cases:**
  1. Middle press, drag, `pointercancel`, then a plain move: the view changed by the drag only.
  2. The same with `lostpointercapture`, and with neither: a move with `buttons` 0 ends the pan. The next plain move hovers as usual.
  3. Space and the primary button: the same three.
  4. A normal pan and release moves the view by the drag, and the `lostpointercapture` that a browser sends after a release changes nothing.
  5. A second pointer moves, is canceled, and is released during a pan: the pan goes on and follows only its own pointer. Its primary press selects and draws nothing.
  6. A press of the same pointer after a lost release starts a new pan from the new point, with no jump.
  7. Releasing a pointer whose capture is already gone does not throw.
  8. F, Shift+F, and F with Caps Lock fit. Control+F, Command+F, and Alt+F do not, and their default action is not prevented. F in a text field does not fit, as today.
- **Fixtures in the same RED step:** `tests/architecture/pointer-capture-only-in-the-gesture.test.ts`: replace `editor/plan/use-viewport-controls.ts` in `CAPTURING_FILES` with `editor/plan/use-pan-gesture.ts`. Partial `controls` objects in `compose-pointer-handlers.test.ts` get the new members. `plan-drag-test-support.tsx` always sends `button: 0`; give `Who` an optional `button` (and the matching `buttons`), and keep every existing export.
- **GREEN approach:** keep the id of the pan's pointer with the origin. `oneDragAtATime` counts `controls.isPanHeld()` as a held drag and cancels the pan on a press of its own pointer. Guard `releasePointerCapture` with `hasPointerCapture`. For the key follow `turnDirectionOf` in `turn-key.ts`.
- [ ] RED: `test: expect a pan to end with its pointer and the fit key to ignore shortcuts`
- [ ] GREEN: `fix: end a pan with its pointer and fit the plan on a plain key only`
- [ ] BLUE

---

## After the cycles (the coordinator does these)

1. Run the full check chain, `pnpm rgb:audit`, and `pnpm green:proof` over the range.
2. Story baselines: none is expected to move. No story draws a room label or a double door on the plan, and the pattern picker shows no raster. If `editor-bayplansymbol--*`, `editor-porchplansymbol--*`, or an opening chooser story moves, find out why before you refresh it.
3. Scene baselines: no harness fixture uses the plank, so none should move.
4. `e2e/tests/visual-regression.spec.ts` captures the home page only. If a card there shows a preview, its frame is new.
5. Browser journeys, run after `pnpm build`: `export-plan-svg.spec.ts`, `canvas-pan-alignment.spec.ts`, `edit-layer-scope.spec.ts`, `keyboard-authoring.spec.ts`, `wall-drawing.spec.ts`, and the journeys that click beside a wall. Look for clicks that relied on 150 mm at a zoom other than the default.
6. Look at one PNG and one PDF export of an invented house with a window near a corner and dimensions on all sides.
7. #1247 can close when this lands, since only the pan was left. #1687 stays open for the letters of the tools.

## Left out

- Mitered wall faces in the export (#1477, #1501) and dimensions and openings in the shared drawing model (#1502): a new export drawing, planned separately. The discs and stated widths go away with it.
- Declutter of room labels in the export: labels there have a fixed size in millimeters, and a rule for paper scale needs its own design.
- A new floor test for a label that was pushed apart from another: each line shows only where its whole text box is on the floor, tested where the label stands before the push.
- Letters for the tools (rest of #1687): new controls.
- Minor ruler ticks in inches: the minor ticks share the metric grid by an earlier decision.
