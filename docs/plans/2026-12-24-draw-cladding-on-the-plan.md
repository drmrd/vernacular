# Draw Cladding on the Plan and Clad a Bay from the Inspector Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review`, then `/refactor` or an empty marker commit. The coordinator commits.

**Goal:** The 2D plan shows the finish of every wall face as a visible strip of color, with the cladding along each outdoor face, and marks how far the next choice reaches (#1409). The inspector of a bay window gets a Finish section, so a facet can have a cladding of its own (#1789).

**Architecture:** `editor/plan/wall-face-strips.ts` turns the wall graph into one ring for each side of each standing stretch, between two distances from the face. `drawSurfacePaint` fills those rings with the finish and with the brass marks. A pure lookup answers "what does this side draw at this distance along the wall" from the paint map and `outdoorFaces`. The bay section holds the Outside controls that #1408 and #1412 build for the wall, moved into a component that both inspectors share.

**Tech Stack:** TypeScript, React, canvas 2D, Vitest, Testing Library, Storybook.

**Design:** `docs/knowledge/decisions/ADR-0315-the-plan-draws-the-finish-of-a-wall-face-as-a-strip-beside-its-face-line.md` ("decision N" below), ADR-0296, and in `docs/specs/2026-06-29-finishes-system.md` the sections "The paint target", "The wall inspector", "A bay window", and "The plan".

## Global Constraints

- No schema revision and no new command. If a cycle seems to need one, stop and report.
- `core/` imports no React and no Three.js; `editor/` does not import `engine/`. All mutations go through `dispatch(command)`.
- ESLint: 40-line functions, 300-line files, 3 parameters, complexity 10, no magic numbers. A component file exports components only. `editor/plan/draw-plan.ts` has max-lines turned off; keep new logic out of it.
- Controls: `Segmented`, `SectionLabel`, `Button`, `ColorPicker`, `PatternPicker`, and `editor/plan/finish-section.css`. No new CSS file.
- No em-dashes in new text; US spelling; no names of other planner products; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no milestone tags, no trailers of any kind. Commit with `--no-verify` after eslint, prettier, typecheck, and commitlint by hand. No `git stash`. Node v22 first on PATH.
- `refactor:` never edits test bodies. Test support files and stories land in the RED commit. If GREEN breaks a test that the cycle does not name, stop and report.
- ADR number: only ADR-0315.
- Test on the smallest set of files that proves the cycle. The owner may be using the machine.

## Order and dependencies

The base is `feat/clad-an-exterior-wall`. It holds the outdoor faces (#1407, #1788), the room finishes, cycles 1 to 4 of the cladding plan, and cycles 1a and 1b of this plan. Commit `ab20e4dd4` of that branch, or any later commit of it that closes a cycle, is a start for cycles 2 to 4. A `test:` commit of a cycle that is still open is not a start: its test fails until the cycle is built.

| Cycles | State | Start when the base has                                                                       | Why                                                                                  |
| ------ | ----- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| 1a, 1b | built | (done)                                                                                        | The strips and `wallFaceOffsets` are in the base                                     |
| 2 to 4 | open  | the outdoor faces, which it has now                                                           | `outdoorFaces`, `outdoorFaceAt`, `outdoorFaceDrawList`, `surfaceDrawnAs` over a list |
| 5      | open  | cycle 10 of the cladding plan (#1412, which stands on #1408), and cycle 4 of this plan        | The Outside option, the side that the section keeps, and the story as a target       |
| 6, 7   | open  | cycle 10 of the cladding plan                                                                 | The Outside controls as one component, `outdoorSidesOf`                              |
| 8      | open  | cycles 6 and 7, and the bay-facet-paint change of `bay-inspector.tsx` (see "Merges to watch") | `paint/set-entries`, "Applies to" with the story, "Use the story's cladding"         |
| 9      | open  | cycle 8                                                                                       | The section of cycle 8                                                               |
| 10     | open  | cycles 5 and 9                                                                                | `useWallFaceHighlight(shown, surfaceOf)` of cycle 5                                  |

- **Cycles 2, 3 and 4 run in that order, one after the other.** Each one changes `draw-surface-paint.ts` or `use-surface-paint-layer.ts`. They can be built beside cycles 6 to 10 of the cladding plan and beside the stone sill cycles, because they share no file with either: the touch lists of the cladding plan name none of `draw-surface-paint.ts`, `use-surface-paint-layer.ts`, `draw-plan.ts`, `plan-view.tsx`, and `core/index.ts` is not changed here. The stone sill plan draws in `draw-opening.ts` and `use-opening-layer.ts`.
- **Cycles 6 and 7 are independent of each other and of cycle 5.** They can be built beside each other.
- **Nothing here needs the wall tops that a roof cuts** (`fix/cut-wall-tops-to-the-roof`, ADR-0297). That branch changes no file under `editor/plan` and no function that this plan calls. The plan strip shows the cladding of a face along its whole length, also where the 3D wall is cut low.
- **No performance baseline moves in cycles 2 to 4.** `tests/performance/reference-plan-scene.ts` passes a `treatmentForFace` of two arguments and no `outdoor`, so it draws what it drew.

## Claims checked against the code (2026-12-24)

Claims 1 and 2 describe the plan before cycles 1a and 1b, which repaired them. Claims 4 to 9 hold on the base at `ab20e4dd4`.

1. #1409 says the plan draws the color band along a painted face. It does, and the ink hides it. The band is a 3 px stroke on the face line, and `drawWallFaces` then strokes 2.5 px on the same center. A quarter of a pixel shows on each side. Cycle 1b repairs this for every finish.
2. The band runs between the wall's authored endpoints with square ends, so it misses mitered corners.
3. No story and no scene picture shows a painted wall on the plan. That is why fact 1 went unseen.
4. The exported SVG plan draws no finish. It stays so.
5. #1789 is right that a bay has no Finish section and that its facets are walls (`bay:<bay id>:facet:<n>`). Its button name is taken: `BayDefaultWindowFields` has "Apply to all facets". The new one is "Apply finish to all facets".
6. An edge side of the wall graph is outdoors along its whole length or none of it, so its middle decides.
7. For walls that overlap, `drawSurfacePaint` gets the runs of `paintWallRuns`: the id of the wall with the path of one run. A distance measured on those starts at the run, while `OutdoorFace` counts from the start of the authored wall. So the strips measure on the authored walls.
8. At a real bay the host wall is split, and the first and last facets start on its center line at the same points. Those are ordinary junctions, so the host and the facet are mitered there.
9. `restoreActiveFace` (`use-wall-face-plan-highlight.ts`) highlights the active surface on each miss and on each leave, also with no wall selected. With a story active, that would take the heavy mark off the face that the inspector shows. Cycle 5 repairs it.

## Names from the other lanes

These are in the base and exported from `core/index.ts`: `OutdoorFace { wallId, side, fromMm, toMm }`, `outdoorFaces(geometry)`, `outdoorFaceAt(faces, { wallId, side, alongMm })`, `exteriorRegionRef(wallId, side)`, `outdoorFaceDrawList(wallId, side, floorId)`, `surfaceDrawnAs(paint, drawList)`, `distanceAlongWall(wall, point)`, `facetWallId(bayId, index)`, `MAX_BOW_SEGMENTS` (9), `wallFaceOffsets`, `WallFaceGap`, `PlanarGraph`, `FloorPlanGeometry` (with its `floorId`), and `deriveFloorPlanGeometry`. The surface kind `story-exterior` with its `floorId` is in the model. Cycles 2 to 4 need no new export.

Three facts about them that the cases below rely on:

- The draw list of an outdoor face is the exterior region of the side, then the story, then the whole side. `surfaceDrawnAs` returns the first ref of the list when none is painted, so the paint map has no entry under it and the face draws no strip.
- A wall that stands alone has both sides outdoors. An edge side of the wall graph is outdoors along its whole length or along none of it.
- The claddings in the registry are `stucco`, `clapboard`, `shingle-siding`, `board-and-batten`, and `coursed-stone`. Brick comes with the brick bonds (#1410). Where a case below says brick, wood or shingles, any two different claddings of the base serve, and any treatment with a color serves on the plan.

The plan of #1408 and #1412 is `docs/plans/2026-12-24-clad-an-exterior-wall.md` on `feat/clad-an-exterior-wall` ("the cladding plan" below). Cycle 5 and Part B take the names of this table from its cycles 6 to 10. They are not in code yet. Compare them with the built code before cycle 5, and correct this plan in a `docs:` commit of its own if one moved.

| Name                                                                                                                                                              | Where                                                                     | Comes with its cycle |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | -------------------- |
| `outdoorFacesOfStory(graph, floorId)`, `outdoorSidesOf(faces, wallId)`, `OutdoorExtent`, `outdoorExtentOf(faces, { wallId, side, lengthMm })`                     | `core/scene/outdoor-faces-of-story.ts`                                    | 6 and 7              |
| `shownOutdoorTreatment(face, treatmentFor)`, with `face` as `{ wallId, side, floorId }`                                                                           | `editor/paint/shown-outdoor-treatment.ts`                                 | 7                    |
| `OutdoorWall { floorId, extents, preferences, story }`, with `story` as `{ hasCladding, ownCladdings, ownCladdingRefs, otherFloorIds }`                           | `editor/plan/outdoor-wall.ts`                                             | 7 and 9              |
| The builder `outdoorWall(overrides)` for tests                                                                                                                    | `editor/plan/outdoor-wall-test-support.ts`                                | 9                    |
| The controls under Outside, one component made to be mounted by the bay inspector. That plan fixes its file and not its name or its props                         | `editor/plan/outside-finish-controls.tsx`                                 | 7 and 9              |
| The options of the wall section and the hook that holds the one shown                                                                                             | `editor/plan/wall-face-options.ts`, `editor/plan/use-wall-face-option.ts` | 7                    |
| "Applies to" with "This story" and "This wall"; under "This wall" the line "This side shows the cladding of its story." and the button "Use the story's cladding" | `editor/plan/wall-finish-section.tsx`, `outside-finish-controls.tsx`      | 9                    |
| The actions under "This story": "Remove the story's cladding", "Apply to every story", and the count of own claddings with "Reset them"                           | `editor/plan/story-cladding-actions.tsx`                                  | 9                    |
| `storyExteriorOf(graph, floorId)`, `storyHasCladding(paint, story)`, `ownCladdingCount`, `ownCladdingsOnStory`                                                    | `core/scene/story-exterior.ts`, `core/paint/story-cladding.ts`            | 9                    |
| `setSurfaceEntries(changes, description)`, `SurfaceEntryChange { surface, treatment? }`                                                                           | `core/commands/handlers/paint-commands.ts`                                | 8                    |
| A selected bay keeps the region of any of its facets, and the story ref (`isSurfaceOfSelection(surface, selectedIds, graph)`)                                     | `editor/paint/entity-surface.ts`, `editor/paint/outdoor-paint-target.ts`  | 6 and 10             |
| The test file with the case "The plan highlight is the whole side for Outside too"                                                                                | `editor/plan/wall-finish-section-outside.test.tsx`                        | 7                    |
| One entry for `outside-finish-controls.tsx` in the list of components with no story of their own                                                                  | `scripts/story-coverage/uncovered-components.ts`                          | 7                    |

Two points of that plan change here. Its highlight on the plan is the whole side for Outside too, since the plan did not know a region; cycle 5 makes it the region. Its fact 9 (the plan reads an active region by wall and side alone, so it draws the centerline) ends with cycle 4.

## Measures

| Name                  | Value                                                          | Meaning                               |
| --------------------- | -------------------------------------------------------------- | ------------------------------------- |
| Finish strip          | from the face to `PLAN_INK_WIDTH.cut / 2 + 3` = 4.25 px        | 3 px show past the ink                |
| Mark of the active    | 4.25 to 6.25 px (`PLAN_INK_OVERLAY_WIDTH` = 2 px)              | Region or story                       |
| Mark of the highlight | 4.25 to 7.25 px (`PLAN_INK_OVERLAY_WIDTH + PLAN_INK_EMPHASIS`) | Any highlighted wall face, drawn last |
| Active whole side     | 2 px stroke on the centerline, as today                        | Unchanged                             |

Pixels turn into millimeters with `viewport.scale` at each redraw. Put the constants beside each other in `draw-surface-paint.ts` or `plan-ink.ts`.

## Review Focus

1. The color is in view: at three zooms, the finish strip reaches 3 px past the ink (Cycle 1b).
2. Corners: the strips of two walls share the mitered line, outside and inside, with walls of different thickness, and no strip lies in the poche of another wall (Cycles 1a and 1b). A door beside a corner keeps the strip on its stub.
3. A partition that meets a clad wall from inside does not break or notch the outdoor strip (Cycle 2).
4. A pan or a hover rebuilds no lookup and no outdoor faces (Cycle 3).
5. Two choices in a row on a bare story, from the bay section, leave no entry on the facet (Cycle 8).
6. The pointer leaves the plan on its way to the inspector, and the face shown there keeps its mark (Cycles 5 and 10).

---

## Part A: the plan (#1409)

Cycles 1a and 1b are built and in the base. Do not build them again. Their text stays here as the description of what the open cycles stand on. Six later commits of the base changed where a strip starts at a junction (`844caf300`, `d5d524f65`, `fda50c429`, `c455ca3cf`, `19b17ca9f`, `68e36c78c`): a strip starts where its face comes out of the painted core of a junction, the finish of a partition ends as a strip on the wall it meets, and the strips are traced with the shared plan path helper. Where a figure of cycle 1a or 1b differs from a test of the base, the test holds.

### Cycle 1a (built): A line beside a wall face ends where the open ground ends

- **Changed with version 0.5.1:** the wall footprints now follow the miter limits of ADR-0320, and a buried wall end has none. `wallFaceOffsets` reads those footprints and does not decide on a miter itself. It lives in its own file, `core/topology/wall-face-offsets.ts`; `wall-footprint.ts` only exports what the new file needs. The cycle is one set of test, feat and refactor. Where the cases below differ, these values hold (distance 0, then 53):
  - A 500 mm and a 114 mm wall at a right angle, 108 or 80 degrees apart miter outside as well as inside. Along the thin wall that is 250 and 303 mm, 244.3 and 282.9 mm, 263.9 and 327.1 mm: ahead of the junction inside, behind it outside. At 45 degrees the thin wall ends on the near face of the thick one: 410.6 and 538.5 mm inside, 296.6 and 318.5 mm outside, both ahead of the junction. The thick wall is square outside. The 231 mm and 114 mm walls 60 degrees apart meet the same way.
  - The 150 degree pair with a third wall at 270 degrees: 7 and 46.2 mm.
  - The partitions at 45 and 135 degrees on a 500 mm through wall keep their own miter, at 57 and 110 mm. With the second one at 90 degrees it is 137.6 and 265.6 mm.
  - Walls of 114, 500, 500 and 231 mm at 0, 90, 180 and 225 degrees: the left line of the last one starts where it comes out of the third, at 238.1 and 260 mm.
  - A sweep at distance 0 over 114, 231 and 500 mm walls (two walls in 5 degree steps, three in 15, four in 45) finds at most 63 mm of strip over poche. It replaces the figures under "Accepted limit".
- **Behavior:** A line that runs at a distance from a wall face ends on the miter with its neighbor. It never starts inside another wall of the junction, and it is never mitered where the face itself is cut square.
- **Public signature:**

```ts
// core/topology/wall-face-offsets.ts, exported from core/index.ts
/**
 * The corners of the two lines that run `distanceMm` out from the faces of every edge, in edge order.
 * At 0 they are the faces.
 */
export function wallFaceOffsets(
  graph: PlanarGraph,
  thicknessByEdge: number[],
  distanceMm: number,
): WallFootprint[]
```

- **Why not `wallFootprints(graph, thickness + 2 * distance)`:** its miter limit is 4 times the smaller half thickness (`sharedMiterPoint`), so the face and the line beside it can fall on two sides of the limit. For a 114 mm wall on a 500 mm wall at a right angle the inside corner of the faces is 256 mm from the junction, past the limit of 228, and falls back to the junction. The line 53 mm out is 322 mm away, inside its limit of 440, and miters. The strip between them would paint a wedge over the poche of the thick wall.
- **Test files:** new `core/topology/wall-face-offsets.test.ts` and `core/topology/wall-face-offsets-covered-ground.test.ts`; new `core/topology/wall-face-offsets-test-support.ts`.
- **RED cases** (a junction at the origin; distances 0 and 53):
  - At 0, with every corner inside the limit: the same corners as `wallFootprints`.
  - Two 114 mm walls along +x and +y: the inside corner is (57, 57) and (110, 110), the outside corner (-57, -57) and (-110, -110).
  - A 114 mm partition along +x from a 500 mm wall along y, as a tee: the lines of the partition start at (250, 57) and (303, 110), and mirrored below. The near lines of the thick wall end in the same points. Its far lines run straight past the junction at x = -250 and -303.
  - The same two walls as a corner, the thick one along -y: inside as at the tee. Outside, both lines of each wall are square at the junction: the partition at (0, 57) and (0, 110), the thick wall at (-250, 0) and (-303, 0).
  - Two 114 mm walls 20 degrees apart: inside, the lines start 323.3 and 623.8 mm along each wall; outside they are square.
  - A 500 mm and a 114 mm wall 150 degrees apart: the faces cross 401 mm along the thin wall, behind the square end of the thick wall. The poche of the thick wall ends at the junction, so the ground beside the thin wall is open before the crossing. The lines of the thin wall start on the line across the end of the thick wall, 32.9 and 63.5 mm along the thin wall, which is (57 + distance) \* tan 30 degrees. The thick wall stays square. The same with the thin wall along +x and the thick wall at 150 degrees, so that each wall of a wedge is cut once.
  - A 231 mm and a 114 mm wall 175 degrees apart: 5.0 and 9.6 mm.
  - A 500 mm and a 114 mm wall 108 degrees apart: the face of the thin wall starts on the end of the thick wall, at 175.4 mm. The lines 53 mm out cross 17 mm ahead of that end, so the line of the thin wall starts at their crossing, at 282.9 mm. The line across the end would give 338.5 mm, which is past the thick wall's own line and leaves a notch between the two strips.
  - A free end and two walls in line are square. An edge from a junction to itself does not throw.
  - A 114 mm partition at 45 degrees that tees into a 500 mm through wall on x, split at the junction: its lines start at 296.6 and 410.6 mm at distance 0, and at 318.5 and 538.5 mm at 53. At 135 degrees, mirrored.
  - A 500 mm and a 114 mm wall 45 degrees apart: the same four distances, on the outside of the corner as on the inside. The same with the thin wall at -45 degrees, mirrored.
  - A 500 mm and a 114 mm wall 80 degrees apart: the outside lines never enter the thick wall and are square. The inside lines start at 263.9 and 327.1 mm.
  - The 150 degree pair with a third wall, 114 mm thick, at 270 degrees, which leaves the ground past the end of the thick wall open: the line of the thin wall still starts at 32.9 and 63.5 mm.
  - Two 114 mm partitions at 45 and 135 degrees on the 500 mm through wall miter with each other inside it: their facing lines start at 296.6 mm, and at 318.5 mm at 53. With the second partition at 90 degrees, the line of the 45 degree one starts at the same two distances and the facing line of the 90 degree one at 250 and 303 mm.
  - The partitions at 45 and 135 degrees on a 114 mm through wall, which ends short of their miter: the facing lines keep it, 57 and 110 mm along.
- **Implementer may touch:** `core/topology/wall-face-offsets.ts`, `core/topology/wall-footprint.ts`, `core/index.ts`.
- **GREEN:** Resolve the same wedges with halves of `thickness / 2 + distance`, but decide at the faces, once for every distance. Inside the limit: the miter, at the crossing of the two lines at that distance, from which a line moves on to the last point, along its own wall, where it comes out of a third wall of the junction that covers its face. The two walls of the miter do not count. Such a third wall counts only if it runs toward the side of the line, or if one of its two corners at the junction, as `wallFootprints` cuts them, lies past the line of the face (both tests with a small tolerance). A wall that does neither ends inside the corner. A line without a miter starts at the last point, along its own wall, where it comes out of a wall of the junction that covers its face, and is square where none does. A wall covers a face when the face line crosses its side ahead of the junction on the line's own wall, and either the square end of the face or that crossing lies ahead of the junction on the covering wall. A line at a distance leaves that wall at its crossing with the line the same distance beside it, or, where it passes the end of that wall first, on the line through the junction across it. `wallFootprints` does not change, and neither does a caller of it.
- **Accepted limit:** the ring of Cycle 1b has one straight end. Where the face of a thin wall starts on the end of a thick wall and its outer line starts at the crossing (500 and 114 mm walls at 53 mm: from about 103 to 111 degrees), that end runs over a corner of the thick wall's poche. The sliver is under 1.5 px wide at every zoom from 0.01 to 2 px per mm. The exact outline has a reflex corner there, which a convex ring cannot hold. Ending the outer line on the end of the thick wall as well would leave a notch of up to 3.5 by 19 px without finish, and the strip would jump at the angle where the crossing passes the end. On the outside of an acute corner the one straight end costs more. The face is open from the junction until it enters the thick wall, and the strip starts only where the face comes out again, so that open part gets no finish. For 500 and 114 mm walls it is 57 mm at 45 degrees, 157 mm at 70, and 229 mm at 76. From about 77 degrees the face never enters the thick wall, the strip jumps back to the junction, and nothing is missing. A second limit is on mitered lines beside a third wall: the exit is still computed as if that wall had a square end at the junction, so a line can start a little late or early. The largest cases found at distance 0 in sweeps over 114, 231 and 500 mm walls (angles counterclockwise from +x, thicknesses in the same order):
  - Three walls in 15 degree steps: up to 72 mm of open face without finish (500, 114 and 231 mm at 0, 15 and 150 degrees).
  - Four walls in 30 degree steps, finish missing: up to 216 mm (231, 231, 114 and 114 mm at 0, 30, 300 and 330 degrees), where a corner passes the face line by only 0.75 mm.
  - Four walls in 30 degree steps, strip over poche: up to 69 mm more than with every third wall counted (500, 114, 114 and 231 mm at 0, 30, 150 and 210 degrees, right line of the 150 degree wall). The line starts 33 mm along and should start at 102 mm.
- **Commits:** `test: end a line beside a wall face at the open ground` / `feat: end a line beside a wall face at the open ground`

### Cycle 1b (built): The finish of a wall face is a strip that shows beside the ink

- **Behavior:** Each painted face is a filled ring on its own side, from the face line to 4.25 px out, mitered at junctions and cut square at the jambs of an opening. Nothing painted means no extra fill.
- **Public signatures:**

```ts
// editor/plan/wall-face-strips.ts
export interface StripWalls {
  readonly graph: PlanarGraph
  /** The authored walls, never the runs of `paintWallRuns`. */
  readonly walls: readonly WallSceneNode[]
  readonly thicknessByEdge: readonly number[]
  /** The clear spans of each edge, as `wallFaceGeometry` takes them. */
  readonly gapsByEdge: readonly (readonly WallFaceGap[])[]
}
/** Distances from the face of the wall, away from the wall, in plan millimeters. */
export interface StripReach {
  readonly fromMm: number
  readonly toMm: number
}
/** One side of a graph edge. */
export interface FacePlace {
  readonly wallId: string // raw id, no `wall:` prefix
  readonly side: 'left' | 'right'
  /** The middle of the edge, measured from the start of the authored wall. */
  readonly alongMm: number
}
export interface FaceStrip extends FacePlace {
  /** Three to six corners, convex. */
  readonly ring: readonly Point[]
}
/** One strip for each standing stretch of each wanted side. */
export function wallFaceStrips(
  walls: StripWalls,
  reach: StripReach,
  wanted: (place: FacePlace) => boolean,
): FaceStrip[]
```

`SurfacePaintLayer` keeps `walls`, `treatmentForFace`, `activeSurface`, `highlightedSurface`, and `viewport`. In place of `openings` it takes `stripWalls: StripWalls`. `DrawPlanOptions.surfacePaint` does not change, so tests go through `drawPlan` where they can.

- **Test files:** new `editor/plan/wall-face-strips.test.ts`; new `editor/plan/face-strip-test-support.ts` with `fillsOf(recorder, style): Point[][]`, which reads `paintedPaths` with `paint: 'fill'` back into plan millimeters.
- **RED cases:**
  - One 1000 mm wall, 114 mm thick, reach 0 to 50: a left ring between y = 57 and y = 107 and a right ring between y = -57 and y = -107, both over the whole length.
  - Reach 50 to 75 gives a ring that starts at 50 from the face.
  - Two walls at a right angle: outside, both rings end in the same outer corner (reach past the mitered face corner on both axes); inside, both end in the same inner corner. The same with walls 114 and 231 mm thick.
  - A tee: the strip on the far side of the through wall is two rings that meet at the junction with no gap; on the near side each ring ends on the inner miter with the stem.
  - A 114 mm partition that meets a 500 mm wall, as a tee and as a corner: no part of any strip lies in the poche of the other wall.
  - An opening: square ends at each jamb, and nothing across the clear span. The same for a wall with `openStretches` and no facet beside them, which only a test makes. A wall drawn from its end to its start gives the same rings.
  - A jamb nearer to an inside corner than the reach: the strip is the part of the mitered ring on the wall's side of the jamb. Two 114 mm walls along +x and +y, reach 0 to 53, a door clear from 107 to 900 in the first: its stub has the triangle (57, 57), (107, 57), (107, 107). With the door clear from 0 to 90 the ring starts with the corners (90, 57) and (90, 90) and has five. Nothing lies over the clear span in either.
  - `alongMm`: for a wall split by a tee, the middles of its two edges from the start of the wall, and from the other end when it is drawn the other way. For a wall that runs past both ends of an earlier wall on the same line, each of its two runs from the start of the whole wall.
  - A sloped wall: the ring is square to it. A zero-length wall gives none.
  - Four walls with center lines on a 600 by 600 mm square, a closet, with a reach of 425 mm: each inner ring has three corners, for the south wall (57, 57), (543, 57), (300, 300), and no ring crosses itself. With a door clear from 150 to 450 in the south wall, its two inner rings are the ends of that triangle, up to x = 150 and from x = 450. With a door clear from 0 to 200, the ring has the four corners (200, 57), (543, 57), (300, 300), (200, 200).
  - A face with no length left gives no strip: a 200 mm stub on a 500 mm wall.
  - `wanted` gets each edge side once, also when an opening splits the edge, and only the wanted sides come back.
  - Through `drawPlan` at scales 0.02, 0.08, and 0.5: the fill in the finish color reaches 4.25 px from the face line on the screen, and the face line is stroked after it.
  - With no painted face, `paintedPaths` has no strip.
- **Sweeps in the same RED commit** (strokes become fills; keep what each test says):
  - `editor/plan/draw-surface-paint.test.ts`: the band, tint, pattern, thickness, and opening cases read fills. The case "at three pixels" becomes the 3 px that show past the ink. The highlight cases read a fill of brass 4.25 to 7.25 px from the face and are still drawn for an unpainted face.
  - `draw-surface-paint-bays.test.ts`, `painted-wall-overlaps.test.ts`, `painted-wall-overlaps-at-a-bay.test.ts`, `wall-drawing-output.test.tsx` (the part on surface paint; its zero-length case too), `tests/cross-layer/covered-door-finish.test.ts`.
  - `draw-plan.test.ts`, "paints the poche beneath the surface-paint bands and the face lines above them": the band is now the second kind of fill.
  - `plan-view-active-wall-face.test.tsx`: the case selects a partition in place of `wall-0`. The partition joins `rectangleWalls()` through the `walls` option of `mountStory`, from the middle of the south wall to the middle of the north wall. Its target is the whole left side before and after #1408 and #1412, so it keeps its one 2 px centerline. `wall-0` is an outer wall: its target becomes the exterior region with #1408 and the story with #1412, and neither draws a centerline after Cycle 4. Correct the comment on the heavier band.
- **Implementer may touch:** new `editor/plan/wall-face-strips.ts`; `draw-surface-paint.ts`; `draw-plan.ts` (pass the graph data and the authored walls on, nothing more); `plan-ink.ts`; `core/geometry/wall-face.ts` (export the helper that gives the standing spans between gaps, nothing more); `core/index.ts` (that helper, and `WallFaceGap` or `PlanarGraph` if missing); `tests/performance/baseline-plan-draw.json` through the update command of `tests/performance/README.md`.
- **GREEN:** For each wanted side, build the ring of the whole edge side from `wallFaceOffsets` at `fromMm` and at `toMm`. Where the outer line runs against the edge, replace its two corners by the crossing of the ring's two ends. Where the inner line has no length or runs against the edge, there is no strip. Then clip the ring at the perpendicular of each standing span. Clip only at a jamb: at an end of the edge the ring keeps its miter, which can reach past the junction. Do not take the ring from `wallFaceGeometry`. It holds each line inside its own extent and drops a stretch with one pinched line, so the stub of the case above would get no strip and the closet with a door would get crooked cuts. Measure `alongMm` with `projectPointOntoWall` on the path of the authored wall. Compute the corners only once a side is wanted; the finish asks `treatmentForFace(...) !== undefined`. Overlapped walls keep today's rule: the edge belongs to its owner, and a covered wall paints nothing there. The centerline mark keeps `paintWallRuns`.
- **Commits:** `test: show the finish of a wall face beside its ink on the plan` / `feat: draw the finish of a wall face as a mitered strip on the plan`
- **Say in the pull request:** the recorded drawing-call counts change because a stroke is now a fill, and painted rooms look different on the plan.

### Cycle 2: An outdoor face shows its cladding

- **Behavior:** A strip along an outdoor face has the color of the first entry of its draw list. The rest of the side has the color of the whole side.
- **Public signatures:**

```ts
// editor/plan/wall-face-finish.ts
export interface StoryOutdoorFaces {
  readonly floorId: string
  readonly faces: readonly OutdoorFace[]
}
export type WallFaceFinish = (
  wallId: string,
  side: 'left' | 'right',
  alongMm?: number,
) => SurfaceTreatment | undefined
/** With no story faces, or no distance, the entry of the whole side. */
export function wallFaceFinish(
  paint: Project['paint'],
  outdoor: StoryOutdoorFaces | null,
): WallFaceFinish
```

`SurfacePaintLayer.treatmentForFace` becomes a `WallFaceFinish`. Existing functions of two arguments still fit. `drawSurfacePaint` calls it with the `alongMm` of the strip, both when it asks whether a side is wanted and when it reads the color.

- **Test files:** new `editor/plan/wall-face-finish.test.ts` (the lookup) and new `editor/plan/draw-cladding-on-the-plan.test.ts` (through `drawPlan`, with walls and `outdoorFaces` derived from real floors).
- **Form of the drawing test:** as `tests/cross-layer/covered-door-finish.test.ts`. Build a project with real floors, `const graph = deriveSceneGraph(project)`, `const faces = outdoorFaces(graph.planGeometry[0])`, and call `drawPlan(recordingContext().ctx, { walls: graph.walls, openings: toDrawableOpenings(graph.openings, new Set()), viewport, width, height, selectedIds: new Set(), surfacePaint: { activeSurface: null, treatmentForFace: wallFaceFinish(project.paint, { floorId, faces }) } })`. Read the strips with `fillsOf(recorder, style, viewport)` of `editor/plan/face-strip-test-support.ts`, where `style` is `surfaceTintHex(treatment)`. The bay comes from `houseFloor([southBay()])` of `core/bay/bay-house-test-support.ts` (`HOUSE_WALL_THICKNESS_MM` is 150).
- **RED cases, lookup:** own cladding over story over whole side, each removed in turn; a story entry of another floor is not used; the same side outside the face gives the whole side even with a story cladding; no distance gives the whole side; no outdoor faces (`null`, and an empty list) give the whole side; an outdoor face with no entry in its draw list gives undefined; an image and a pattern come back as stored.
- **RED cases, drawing:** a box of four walls with a story cladding: four outdoor strips in its color and none indoors. The same with room paint on the inner sides: both colors, each on its side. One wall with its own cladding differs from the other three. A wall that runs past the corner of its room: the outdoor stretch on the inner side is clad, the stretch along the room is not. A tee from a partition: the outdoor strip runs on past it in one color. A courtyard: clad on the side of the yard. A garden wall: clad on both sides. A partition and a stub inside a room: no strip. A bay from `houseFloor([southBay()])`: each facet has a strip on its right side, and the south wall has two, on the edges 0 to 2800 mm and 5200 to 8000 mm, each mitered with the facet beside it (the walls are 150 mm thick, so its outer face line ends at x = 2768.93 and starts again at x = 5231.07, the first and the last of `SAMPLE_BAY_OUTER_CORNERS`). Two walls on one line that overlap, the first from x = 3000 to 5000 and the later one drawn from 8000 to 0, with a house on one side and a neighbor room on the other along x = 0 to 3000: on the side of the neighbor, the run of the later wall from 8000 to 5000 has its cladding, its run from 3000 to 0 has the finish of its whole side, and the first wall has its own cladding. A pattern treatment shows its first color.
- **Sweeps:** none; literals of `treatmentForFace` with two parameters compile. `tests/performance/reference-plan-scene.ts` is one of them, so `baseline-plan-draw.json` does not move.
- **Implementer may touch:** new `editor/plan/wall-face-finish.ts`; `draw-surface-paint.ts` (85 counted lines now).
- **GREEN:** `outdoorFaceAt` finds the face, then `paint?.[surfaceKey(surfaceDrawnAs(paint, outdoorFaceDrawList(wallId, side, floorId)))]`. `surfaceDrawnAs` returns the first ref of the list when none is painted, and the map has no entry under it, so a bare face reads as undefined with no branch of its own. Pass on the `alongMm` of the strip and measure nothing here: an edge starts at a junction, and the walls of the layer can be runs (fact 7).
- **Commits:** `test: color an outdoor face on the plan by its cladding` / `feat: color an outdoor face on the plan by its cladding`

### Cycle 3: The plan view keeps the cladding current

- **Behavior:** The live plan shows a cladding after a dispatch, an undo, and a change of rooms, and builds no lookup on a pan or a hover.
- **Public signatures:**

```ts
// editor/plan/use-story-outdoor-faces.ts
/** The outdoor faces of the story of this geometry, kept while the geometry is the same object. */
export function useStoryOutdoorFaces(
  planGeometry: FloorPlanGeometry | undefined,
): StoryOutdoorFaces | null

// editor/plan/use-surface-paint-layer.ts
export function useSurfacePaintLayer(
  outdoor: StoryOutdoorFaces | null,
): NonNullable<DrawPlanOptions['surfacePaint']>
```

`usePlanLayers` in `plan-view.tsx` calls `useStoryOutdoorFaces(graph.planGeometry?.[0])` and keeps the value as `PlanLayers.outdoor`; `usePlanController` passes `layers.outdoor` to `useSurfacePaintLayer`. That graph is the scene graph narrowed to the active floor (`sceneGraphForFloor`), so it holds the geometry of that floor alone, or none. The walls and the faces then come from one graph, and Cycle 5 reads the same value for the pointer.

- **Test files:** new `editor/plan/plan-view-cladding.test.tsx`; new `editor/plan/use-surface-paint-layer.test.tsx` (both hooks); new `tests/cross-layer/cladding-on-plan-and-in-3d.test.ts`.
- **Form of the tests:**
  - The live test follows `editor/plan/plan-view-active-wall-face.test.tsx`: a `recordingContext()` behind a spy on `HTMLCanvasElement.prototype.getContext`, the plan from `mountStory` of `editor/plan/selection-turn-test-support.tsx` (it returns `session`, `selection`, `dispatched`, and `changeActiveFloor(floorId)`; `upperFloor: true` adds a second story), and the fills of the last drawing, which starts at the last `clearRect`. Paint goes in through `session.dispatch` and comes out with `session.undo()`.
  - The hook test uses `renderHook`. `useStoryOutdoorFaces` needs no provider. `useSurfacePaintLayer` needs a wrapper of `EditorSessionProvider` and `SurfaceSelectionProvider store={createSurfaceSelectionStore()}`, as `editor/plan/catch-distance-at-each-zoom.test.tsx` mounts a plan hook. The spy is `vi.mock('../../core', async (importOriginal) => { const actual = await importOriginal<typeof import('../../core')>(); return { ...actual, outdoorFaces: vi.fn(actual.outdoorFaces) } })`, the form of `plan-scene-wall-graph.test.ts`.
  - The cross-layer test reads the 3D side with `seen(cladWalls(floor, { paint }), look).material` of `engine/scene/outdoor-wall-faces-test-support.ts`, which is `materialNameOf(role, ref)` for the ref that the wall section draws.
- **RED cases:** assigning `story-exterior` draws the outdoor strips, and undo removes them. Giving a room the courtyard purpose puts the cladding on its walls. Switching the floor shows the cladding of the other story. A project whose active floor has no walls draws no strip and does not throw. `useStoryOutdoorFaces` returns the same value for the same geometry object over two renders and calls `outdoorFaces` once for it, gives the `floorId` of the geometry, gives a new value with a second call for a new geometry object, and returns null without a call for `undefined`. `useSurfacePaintLayer` returns the same object on a render where paint, faces, active surface, and highlight are the same; a new highlight gives a new object with the same `treatmentForFace`; a new paint map gives a new `treatmentForFace`. Cross-layer: for the clad box with one own-clad wall and a bay, the plan's color at the middle of each outdoor edge is that of the treatment the 3D wall sections name.
- **Sweeps:** `plan-view.tsx` line 506 is the only caller of `useSurfacePaintLayer`, and no test mocks it. `plan-scene-test-support.ts` builds the layer by hand and does not change.
- **Implementer may touch:** new `editor/plan/use-story-outdoor-faces.ts`; `use-surface-paint-layer.ts` (25 counted lines now); `plan-view.tsx` (the field `outdoor` of `PlanLayers`, the one call in `usePlanLayers`, and the argument of the call in `usePlanController`, which must not grow by a line: that function is at or near the 40-line limit).
- **GREEN:** One `useMemo` for `{ floorId, faces: outdoorFaces(geometry) }` on the geometry (`null` for none) in the first hook, and in the second one for the lookup on that value and `paint`. Active surface and highlight join in the last memo, so a hover does not make a new lookup. Import `outdoorFaces` from the index `'../../core'`, which is the module that the spy of the hook test replaces.
- **Speed:** `outdoorFaces` runs once for each change of the plan geometry. The scene graph keeps the geometry of a floor while the floor object and its room records are the same (`createPlanGeometryDeriver`), so a pan, a zoom, a hover, and a paint change do not run it. The lookup itself is a search in the faces of one story at each strip.
- **Commits:** `test: keep the cladding on the plan current with the paint and the rooms` / `feat: feed the plan the cladding of its outdoor faces`

### Cycle 4: Brass marks show where the next choice goes

- **Behavior:** An active exterior region marks the outdoor faces of its side, an active story marks every outdoor face of the story, and a highlighted face has a heavier mark. The finish stays in view.
- **Public signature:**

```ts
// editor/plan/marked-faces.ts
export type FaceMark = (place: FacePlace) => boolean
/** Null when the surface marks no strip. */
export function markOf(
  surface: SurfaceRef | null | undefined,
  outdoor: StoryOutdoorFaces | null,
  role: 'active' | 'highlighted',
): FaceMark | null
```

`SurfacePaintLayer` and `DrawPlanOptions.surfacePaint` gain `outdoor?: StoryOutdoorFaces | null`.

- **Test files:** new `editor/plan/marked-faces.test.ts`; `editor/plan/draw-cladding-on-the-plan.test.ts`; `editor/plan/plan-view-active-wall-face.test.tsx` (new cases; its first case stays on the partition of Cycle 1b).
- **Test support in RED:** the live cases set the active surface, and no mount gives a test the store today. `Probed` of `editor/plan/plan-pointer-test-support.ts` gains `surfaces?: SurfaceSelectionStore`, which `PlanProbe` reads with `useContext(SurfaceSelectionContext)` and leaves out where there is no provider, as it does for `tools`. `planPointer` gains `activateSurface(surface: SurfaceRef | null)`, which calls `select` or `clear` on that store inside `act`. `mountRoofTool` and `mountStory` already spread what `planPointer` returns.
- **RED cases, `markOf`:** the region marks only its wall and side and only outdoors, in both roles, and is null when `outdoor` is null; the active story marks both sides of a garden wall and nothing indoors, and is null when `outdoor` is null; the story ref of another floor marks nothing; an active whole side is null; a highlighted whole side marks the parts that are not outdoor, and the whole side when `outdoor` is null; a highlighted story is null, because the pointer and the inspector always name one face; a floor, a roof plane, and null are null.
- **RED cases, drawing:** the active mark is brass between 4.25 and 6.25 px, the highlight between 4.25 and 7.25 px and drawn last, and the finish strip beneath keeps its full 4.25 px; a bay facet region marks one facet; marks stop at jambs; an active whole side keeps its 2 px centerline and has no active strip; an active region has no centerline; with no `outdoor` in the layer, a region and a story draw no mark in either role, and a highlighted whole side marks the whole side as today. Live: the exterior region of the outer wall `wall-0`, set as the active surface, has the brass strip and no centerline; the story surface as the active one marks all outdoor faces; a roof plane as the active one marks none and draws no new plan (count the `clearRect` calls before and after).
- **Readable at every scale, and without color:** the marks are a fixed number of pixels, so they keep their width over the whole zoom range (`MIN_PLAN_SCALE` 0.002 to `MAX_PLAN_SCALE` 4 px per mm); the drawing cases run at scales 0.02, 0.08, and 0.5, as the strip cases of Cycle 1b do. The light mark and the heavy mark differ by width (2 px and 3 px) and by order, and both differ from a finish by their place, outside the finish strip, so a reader who cannot tell brass from a finish color still sees a second band. The plan canvas has no accessible name for a mark; the inspector states the target in words ("Applies to", the pressed option), which is where a screen reader gets it.
- **Sweeps:** `draw-surface-paint.test.ts` where a case uses a highlighted whole side with outdoor faces (none does without `outdoor`).
- **Implementer may touch:** new `editor/plan/marked-faces.ts`; `draw-surface-paint.ts`; `draw-plan.ts` (add `outdoor` to the `Pick` of `surfacePaint`, nothing more); `use-surface-paint-layer.ts` (`useActiveWallFace` lets `story-exterior` through and keeps reading other kinds as null; its name and comment follow; the layer it returns gains `outdoor`, the value it is given).
- **GREEN:** Two reaches, one call to `wallFaceStrips` for each mark in use, with the `FaceMark` as `wanted`. The centerline stays for a `wall-face` with no `region`. `draw-surface-paint.ts` must stay under 300 counted lines; `marked-faces.ts` holds the rule of which side a surface marks, and the drawing file only fills.
- **Commits:** `test: mark the outdoor faces that a cladding choice reaches` / `feat: mark the outdoor faces that a cladding choice reaches`

### Cycle 5: The pointer on the plan names the outdoor face

- **Behavior:** With one wall selected, moving over its outdoor face highlights the exterior region of that side and previews the Outside option. Elsewhere it is the whole side and its letter, as today. While the wall section shows Outside, it highlights the region of that side. When the pointer leaves the face or the plan, the highlight that was there before comes back.
- **Before RED:** read `use-wall-face-highlight.ts`, `wall-finish-section.tsx`, and `wall-face-options.ts` as cycles 7 and 9 of the cladding plan left them, and the table "Names from the other lanes". The signature of `useWallFaceHighlight` below is written against `useWallFaceHighlight(wallId, side)`, which the base has today.
- **Public signatures:** `WallFaceHit` gains `alongMm: number`. New in `editor/plan/wall-face-surface-at.ts`: `wallFaceSurfaceAt(hit: WallFaceHit, faces: readonly OutdoorFace[]): SurfaceRef`. `useWallFacePlanHighlight` takes `outdoorFaces: readonly OutdoorFace[]` in its deps, a required field. `useWallFaceHighlight` takes the surface it holds and the surface of each option value in place of a wall id and a side: `useWallFaceHighlight(shown: SurfaceRef, surfaceOf: (option: string) => SurfaceRef | undefined): (hovered: string | null) => void`.
- **Test files:** `hit-test-wall-face.test.ts`, new `wall-face-surface-at.test.ts`, new `use-wall-face-plan-highlight.test.tsx`, `wall-finish-section-outside.test.tsx` (from the cladding plan).
- **Form of the hook test:** `renderHook` with a wrapper of `SurfaceSelectionProvider store={createSurfaceSelectionStore()}`, a wall node, a viewport, and pointer events with `clientX`, `clientY`, and `buttons: 0` on a canvas with a stubbed bounding box, as `highlightedSide` in `editor/plan/catch-distance-at-each-zoom.test.tsx` does with its `pointerAt`. The test reads `store.getHighlightedSurface()`.
- **RED cases:** the distance at the start, middle, and end of a wall and on a sloped one; an outdoor hit gives the region, the same side past the face gives the whole side, both sides of a garden wall give their regions; a pointer move calls `highlight` with the region; with the story active and the region of a side highlighted by the section, a move over the face and off it, and a leave from the face, each end on that region and never on the story; two moves over the face and then a leave give the same; with nothing highlighted before, they end on nothing; with a bay selected, or with no hit since the last leave, a leave changes nothing; a highlight that something else sets while the pointer is over the face (another wall is selected, so another section highlights its own face) stays after the leave; the wall section previews Outside for a highlighted region of a side it does not show, Outside B on a garden wall that shows Outside A, and the letter for a whole side; no preview for the option that is already shown; the section with Outside shown highlights the region, hovering a letter highlights the whole side, and with the story active it still highlights the region of the side it holds.
- **Sweeps:** the eight `toEqual({ wallId, side })` in `hit-test-wall-face.test.ts` (seven) and `wall-picking-geometry.test.ts` (one) gain the distance, or match with `toMatchObject`. `editor/plan/catch-distance-at-each-zoom.test.tsx` calls `useWallFacePlanHighlight` and gains `outdoorFaces: []`. The case "The plan highlight is the whole side for Outside too" in `wall-finish-section-outside.test.tsx` now expects the region. Any other test or story of the cladding plan that calls `useWallFaceHighlight` or reads the highlight of the wall section follows; list them in the report of RED.
- **Readable and reachable:** the catch distance on the plan is 12 px (`CATCH_DISTANCE_PX`), more than the 7.25 px that the heavy mark reaches, so the pointer finds the mark it sees at every zoom. The pointer is one of two ways: each option of the wall section is a button that the keyboard reaches, and pressing it puts the heavy mark on its face (the case "the section with Outside shown highlights the region"). The preview of an option under the pointer is a mouse event of `Segmented` and has no keyboard form; that is as today and is not changed here.
- **Implementer may touch:** `hit-test-wall-face.ts`, new `wall-face-surface-at.ts`, `use-wall-face-plan-highlight.ts`, `plan-view.tsx` (the dep, from `PlanLayers.outdoor`), `wall-finish-section.tsx` and `wall-face-options.ts` (preview and highlight only), `use-wall-face-highlight.ts`.
- **GREEN:** `restoreActiveFace` goes, and with it the paragraph of the comment in `use-wall-face-plan-highlight.ts` that says the pointer math cannot be unit tested. The hook keeps two values in a ref: the surface it highlighted last, and the highlight it found before that. On a hit, when the current highlight is not its own, it keeps the current one as the one found. On a miss or a leave it puts the found one back, or clears when that was null, but only while the current highlight is still its own. Then it forgets both. A change of the selected wall needs no case of its own, because the section clears or replaces the highlight. `alongMm` is the fraction the hit test already has times the length. Take the faces from the value of `useStoryOutdoorFaces` that Cycle 3 computes in `usePlanLayers`, and one constant empty list when it is null, so that the handler keeps its identity. Each option of the switch already carries the ref it activates, so `surfaceOf` reads it. The highlighted surface must be the same object between renders, or the effect runs at each one.
- **Commits:** `test: point at an outdoor face from the plan` / `feat: point at an outdoor face from the plan`

---

## Part B: the bay inspector (#1789)

Part B starts when cycle 10 of the cladding plan is committed. Before cycle 6, compare the table "Names from the other lanes" with the code: read `editor/plan/outside-finish-controls.tsx`, `editor/plan/outdoor-wall.ts`, `editor/plan/story-cladding-actions.tsx`, and `editor/elements/wall/wall-inspector.tsx` as built, and write the name and the props of the Outside component into cycles 6 and 8 in one `docs:` commit. The cladding plan fixes the file of that component and the words on the screen, and leaves its name and its props to the implementer.

### Cycle 6: The Outside controls serve a wall and a facet

- **Behavior:** The controls under Outside say "This facet" where they stand for a facet of a bay.
- **Public signature:** the component of `editor/plan/outside-finish-controls.tsx` gains one optional prop, `part?: 'wall' | 'facet'`, with `'wall'` as the default. Its other props stay as built.
- **Test files:** new `editor/plan/outside-finish-controls.test.tsx`; new `editor/plan/outside-finish-controls.stories.tsx` (a facet that shows its story, a facet with its own cladding). The values of `outdoor` come from the builder `outdoorWall(overrides)` of `editor/plan/outdoor-wall-test-support.ts`.
- **RED cases:** with `part="facet"` and a facet wall id, "Applies to" offers "This story" and "This facet"; the line reads "This facet shows the cladding of its story."; "Use the story's cladding" clears the region of the facet and leaves the story entry; a color change on a facet that shows its story stores the story's pattern in that color on the facet alone; under "This story" the actions of the story are those of the wall section, with the same names. Without the prop the words are "This wall" and "This side shows the cladding of its story.". Each control is found by its role and name, and "Applies to" is a group with that name.
- **Sweeps:** none. The tests of the wall section must pass unchanged.
- **Implementer may touch:** `outside-finish-controls.tsx`; if the built component still reads the state of the wall section, `wall-finish-section.tsx` to hand that state down as props; `scripts/story-coverage/uncovered-components.ts` (take out the entry of `outside-finish-controls.tsx`: the story coverage guard fails for a listed component that has a story file).
- **GREEN:** A table by `part` with the label and the line. No branch elsewhere.
- **Commits:** `test: word the outside finish controls for a bay facet` / `feat: word the outside finish controls for a bay facet`

### Cycle 7: Which facet the section shows, and where a choice goes

- **Behavior:** Pure functions give the facets that can be clad, the one that is shown, and the surface that choosing a facet makes active.
- **Public signatures:**

```ts
// editor/elements/bay/bay-facet-finish.ts
export interface CladdableFacet {
  readonly index: number
  readonly name: string // from facetsFromTheLeft
  readonly wallId: string // facetWallId(bay.id, index)
  readonly sides: readonly ('left' | 'right')[] // left before right, at least one
}
/** From the left, only the facets with an outdoor face. */
export function claddableFacets(bay: Bay, faces: readonly OutdoorFace[]): CladdableFacet[]
export interface ShownFacet {
  readonly facet: CladdableFacet
  readonly side: 'left' | 'right'
}
export function shownFacet(
  facets: readonly CladdableFacet[],
  active: SurfaceRef | null,
  chosenIndex: number | undefined,
): ShownFacet | undefined
export function facetTarget(
  shown: ShownFacet,
  active: SurfaceRef | null,
  story: { floorId: string; hasCladding: boolean },
): SurfaceRef
```

- **Test file:** new `editor/elements/bay/bay-facet-finish.test.ts`.
- **RED cases, `claddableFacets`:** the south bay gives Left side, Front, Right side with side `right`; a bay on the other side of its wall reverses the order of the indexes and not the names; a five-facet bow gives Facet 1 to Facet 5; a facet buried in a neighbor room is left out and the others keep their names; a bay on a garden wall has both sides; a bay that is set aside gives none.
- **RED cases, `shownFacet`:** an active region of a facet wins over the chosen index, with its side; an active whole side of a facet wins too and shows an outdoor side, that same side when it is outdoor; a story ref or null keeps the chosen index; an active ref of another wall, another bay, or a facet with no outdoor face keeps the chosen index; with no choice, or a chosen index that is gone after a change of type, the lowest index wins (not the leftmost); no facets give undefined.
- **RED cases, `facetTarget`:**

| Active now                       | Story has cladding | Target                  |
| -------------------------------- | ------------------ | ----------------------- |
| the story                        | no                 | the story               |
| the story                        | yes                | the region of the facet |
| the region of another facet      | either             | the region of the facet |
| a whole side of a facet, or null | either             | the region of the facet |

- **Implementer may touch:** new `editor/elements/bay/bay-facet-finish.ts`. `facetWallId` and `MAX_BOW_SEGMENTS` are exported from `core/index.ts` already.
- **GREEN:** Read the facets once from `facetsFromTheLeft(bay)` of `editor/elements/bay/bay-facet-names.ts`, and the sides with `outdoorSidesOf(faces, facetWallId(bay.id, index))`. A bay id that starts with the id of another bay must not match; compare whole wall ids.
- **Commits:** `test: choose the bay facet that a cladding goes to` / `feat: choose the bay facet that a cladding goes to`

### Cycle 8: The bay inspector has a Finish section

- **Behavior:** A selected bay with an outdoor face has a Finish section that clads its story or one facet.
- **Public signature:** `BayFinishSection({ bay, floorId, project, graph, dispatch }: BayFinishSectionProps): ReactElement | null` in `editor/elements/bay/bay-finish-section.tsx`.
- **Test files:** new `editor/elements/bay/bay-finish-section.test.tsx` over a live session; `bay-inspector.test.tsx` (one case: the section is the last part of the inspector).
- **Test support in RED:** `renderElementInspector` (`editor/elements/element-editor-test-support.tsx`) returns `{ session, select }` today and makes its surface selection store inside. It also returns that store as `surfaceSelection`; no present caller reads the new field, so none changes. `renderBayInspector` of `bay-inspector-test-support.tsx` passes the store on. A "3D click" in the cases below is `act(() => surfaceSelection.select(ref))`. The cases that need the rule of the selection (a selected bay keeps the region of its facet) mount `useEntitySurfaceBridge` (`editor/paint/use-entity-surface-bridge.ts`) in a wrapper with a `SelectionProvider` that has the bay selected, as `editor/paint/use-entity-surface-bridge.test.tsx` does; that wrapper goes into `bay-inspector-test-support.tsx`.
- **Stories in RED:** `bay-finish-section.stories.tsx` with a canted bay on a bare story, a facet with its own cladding on a clad story, and a bow of nine facets, the most a bow can have (`MAX_BOW_SEGMENTS`), at the width of the inspector.
- **RED cases:**
  - The section has the label Finish, a group "Bay facet" with the outdoor facets from the left, and the group "Applies to" with "This story" and "This facet". Each option is a button that the keyboard reaches and presses.
  - Bare story: "This story" is on. Choose stucco, then clapboard: the story entry is clapboard, and no facet has an entry.
  - Bare story, "This facet", Front, clapboard: only the front facet has an entry. Then Left side: "This facet" stays on, and a choice clads the left side alone.
  - Clad story: the section starts on "This facet" and shows the story's cladding with its line. A choice stores one entry. "Use the story's cladding" removes it. One undo takes back one step each.
  - A 3D click on another facet (set the active region in the store) moves "Bay facet" to it.
  - A 3D click on the room side of a facet (whole side active): the section shows that facet with "This facet" on, also on a bare story, and the active surface stays the whole side. A cladding choice stores the region of the facet, and a second choice goes to the same place.
  - After that click on the room side of Right side, choose "This story": "Bay facet" still shows Right side.
  - A bow of nine facets has the nine options Facet 1 to Facet 9 in a group that wraps.
  - A change from canted to box, or a bow with fewer facets, leaves the section on a facet that exists.
  - A bay with no outdoor face, and a bay that is set aside, has no Finish section.
  - Each group is found by its role and its name ("Bay facet", "Applies to"), the option that is on has `aria-pressed` as `Segmented` gives it, and the line under "This facet" is text that a screen reader reads in order after the group.
- **Sweeps:** none of the existing bay inspector tests may need a change. If a label query becomes ambiguous (the window group has a select named "Facet"), that is why the group is "Bay facet"; stop and report rather than edit the test. The story pictures of the bay inspector (`canted-bay`, `box-bay`) gain the section; their baselines are refreshed after the cycles.
- **Implementer may touch:** new `bay-finish-section.tsx` and `use-shown-bay-facet.ts` beside it; `bay-inspector.tsx` (130 counted lines; mount the section in `BayInspector`, which has `graph` in its props, as a sibling after `BayInspectorBody` and keyed by the bay id, because the body is at the 40-line limit); `editor/plan/outdoor-wall.ts` and `editor/elements/wall/wall-inspector.tsx` for the move below.
- **GREEN:** The chosen index is React state. An active wall face of a facet in the list wins over it, and is copied into it whether it is a region or a whole side, so the facet stays when "This story" is chosen next. "Bay facet" is a `Segmented` with `wrap`, as "Applies to" is in `editor/elements/roof/roof-finish-section.tsx`, because nine options do not fit in one row. The surface that the controls write is the story ref while that is active, and otherwise the region of the shown facet. It never depends on whether the story is clad, so the first choice cannot move the second one. Take the faces from `outdoorFacesOfStory(graph, floorId)` in a `useMemo`, and `hasCladding` from `storyHasCladding(paint, storyExteriorOf(graph, floorId))`. Build the `OutdoorWall` value for the facet with the function that the wall inspector uses; if that code sits inside `wall-inspector.tsx`, move it to `editor/plan/outdoor-wall.ts` and leave the wall inspector calling it. The highlight comes with cycle 10.
- **Commits:** `test: clad a bay facet from the inspector` / `feat: clad a bay facet from the inspector`

### Cycle 9: "Apply finish to all facets"

- **Behavior:** With "This facet" on, one press gives every facet of the bay the state of the one shown, in one undo step.
- **Public signature:** in `bay-facet-finish.ts`, `matchingFacetEntries(shown: ShownFacet, bay: Bay, paint: Project['paint']): SurfaceEntryChange[]`, which returns only the facets that differ. The section dispatches `setSurfaceEntries(changes, description)` with them.
- **Test files:** `bay-facet-finish.test.ts`, `bay-finish-section.test.tsx`.
- **RED cases:** Front in shingles: the other two get equal copies, and one undo removes both. Front with no own cladding and Left side with one: Left side loses it. All equal: no entries, and the button is disabled. A facet with no outdoor face now is included, on the same side. The other side of a facet, its room side, the story, and another bay are left alone. A bow of nine facets is one command. The button is absent under "This story". Both buttons, "Apply to all facets" and "Apply finish to all facets", are found by exact name.
- **Implementer may touch:** `bay-facet-finish.ts`, `bay-finish-section.tsx`.
- **GREEN:** Compare treatments by value. Place the `Button` after "Use the story's cladding", in the look of the buttons there.
- **Commits:** `test: apply the finish of one facet to all of its bay` / `feat: apply the finish of one facet to all of its bay`

### Cycle 10: The plan points at the facet that the section shows

- **Behavior:** While the Finish section of a bay is open, the plan has the heavy mark on the facet shown, and on another facet while the pointer is over its option.
- **Public signature:** `useWallFaceHighlight(shown, surfaceOf)` of cycle 5, with the region of the shown facet and of each option of "Bay facet".
- **Test files:** `bay-finish-section.test.tsx`; `editor/plan/plan-view-cladding.test.tsx` (one case with a bay selected).
- **RED cases:** the highlight is the region of the shown facet; hovering Front highlights Front and leaving goes back; choosing "This story" keeps the shown facet highlighted, so the plan has the light mark round the story and the heavy one on the facet; closing the section or selecting something else clears the highlight; on the plan the brass strip lies on that one facet; live, with the story active: select the bay, move over the plan and leave it, and the heavy mark is still on the shown facet.
- **Implementer may touch:** `bay-finish-section.tsx`, `use-shown-bay-facet.ts`.
- **Commits:** `test: point at the shown bay facet on the plan` / `feat: point at the shown bay facet on the plan`

---

## Merges to watch

- **bay-facet-paint** (`fix/keep-paint-on-its-bay-facet`) and the group of porches, roofs and bays (`feat/complete-porches-roofs-and-bays`) both change `editor/elements/bay/bay-inspector.tsx`, and neither is in the base. The first gives `BayInspectorBody` the project in place of the units and keeps paint on its facet through a change of type. Cycle 8 mounts beside the body, so the overlap is the `BayInspector` function alone. Build cycle 8 on a base that has the first; without it a change of bay type can leave paint on a facet that is gone, and the case "a change from canted to box" would test that defect.
- **interior-wall-finishes** (#378, #1616) plans a room color on indoor faces of the plan and counts strokes in its tests. It must read fills, and it feeds its value through `wallFaceFinish`, which already asks by place along the side.
- **The wall cladding lane** (#1408, #1412) builds its cycles 6 to 10 on the base while cycles 2 to 4 here are built. It changes `use-wall-face-highlight.ts`, `wall-finish-section.tsx`, and `wall-face-options.ts`, which cycle 5 changes again; that is why cycle 5 waits. `core/index.ts` gains export lines there and none here.
- **The stone sills and lintels** draw in `draw-opening.ts` and `use-opening-layer.ts` and share no file with this plan.
- **The bay with a skewed front (#1725)** changes facet lengths. Nothing here reads them.

## After the cycles (coordinator)

1. **Story pictures.** New: a clad house on the plan in one story file, with a corner, a tee, a thin partition on a thick masonry wall, a door in the middle of a wall and one beside a corner, a bay, a courtyard, a garden wall, and room paint on the inside; the same with the story marked and one face highlighted; both in light and dark. Refreshed: the bay inspector (`canted-bay`, `box-bay`) for the new section, any wall section story whose markup moved, and the new stories of cycles 6 and 8. Baselines come from CI.
2. **Look at the pictures** for a hairline between the two strips at a tee and at each miter, which antialiasing can leave. If there is one, fill all rings of one color in one path. Check that a pale cladding on the vellum ground can be told from no cladding; if it cannot, report it before anything is added, because an outline would read as another wall line. Check a thin partition that meets a thick wall at a shallow angle: the strip must not reach far past the junction. Check the house at a far zoom (0.02 px per mm, a house of 10 m is 200 px wide), at the default zoom, and at the nearest one: the strip shows 3 px past the ink at each, so far away it reads as an edge of color round the house, and near a wall it stays a thin band beside the ink. Below about 0.01 px per mm a room under 1 m wide is narrower than its two strips and the marks; that is accepted (default 11).
3. **Journeys.** (a) Extend `clad-a-story-and-a-wall` of the cladding plan: after each choice the strip on the plan has the new color. Sample canvas pixels 3 px outside a face line for it. (b) Select a bay on a stucco house, clad its front in clapboard, apply the finish to all facets, undo, reload. Rows for both in `e2e/journey-coverage.json`. Run `edit-color`, `image-texture-finish`, `perceived-color-readout`, and `place-a-bay-window` again.
4. **Measured redraw.** `plan-redraw-timing` on the painted reference project before and after, on an idle machine only. A finish takes two passes over the junctions for each redraw, and each mark two more. If the cost shows, keep the rings per graph, scale, and reach.
5. **Documents.** Correct ADR-0315 and the spec if a cycle changed a decision. Update the user-facing note on finishes if one exists by then.
6. The full check chain, `pnpm rgb:audit`, and the green proofs over the range. The coordinator runs the green proofs; no cycle agent does.

## Defaults taken

Each of these is settled here. None needs a question to the owner.

1. **The faces of the active floor are computed once in the plan view and shared.** `useStoryOutdoorFaces` runs in `usePlanLayers`, and both the strips (cycle 3) and the pointer (cycle 5) read its value. The other way, one computation in each hook, would run `outdoorFaces` twice for each change of the plan.
2. **The faces come from the graph that the plan draws**, the scene graph narrowed to the active floor, and not from a second lookup by floor id. Walls and faces then cannot be of two different floors for one frame.
3. **With no outdoor faces in the layer, a region and a story mark nothing.** A caller that draws the plan without them (a performance scene, a test that builds the layer by hand) gets the drawing of today.
4. **No new export of `core/` in cycles 2 to 4.** The base has every name.
5. **A test sets the active surface through the plan probe** (`activateSurface` of `plan-pointer-test-support.ts`), as it sets the tool. No new mount option.
6. **The plan strip ignores the height of a wall.** A face that a roof cuts low in 3D has its strip along its whole length on the plan, because the plan is a cut through the story and the face is clad at that height.
7. **The bay section has the same story actions as the wall section.** "This story" means the same thing in both, so its actions are the same.
8. **Where a case says brick or wood, the claddings of the base serve** (`stucco`, `clapboard`, `shingle-siding`, `board-and-batten`, `coursed-stone`). No case here waits for the brick bonds.
9. **The preview of an option under the pointer stays a mouse behavior.** The keyboard reaches every option and pressing one puts the heavy mark on its face. A preview on keyboard focus would be a change of `Segmented` for every section and is not part of this plan.
10. **No performance baseline moves in cycles 2 to 4.** The measured redraw of step 4 above is taken once, after cycle 5.
11. **Strips and marks keep their width in pixels at every zoom.** The color of a house stays in view when the whole site is on the screen. At the farthest zooms, where a closet is a few pixels wide, the strips of its two sides meet; nobody reads a closet at that zoom, and a width in millimeters would make the color vanish from the overview.

## Left out

- A hatch or pattern on the plan, and finishes on the exported plan (ADR-0296, decision 11).
- Cladding regions that do not follow walls (#1790). A lookup by place along a side leaves room for them.
- Choosing one facet of a bay with a click or a hover on the plan. A click selects the bay.
- A control for the room side of a facet, and for the band of host wall over a bay.
