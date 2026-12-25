# Divide Finishes on Walls and Ceilings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review` with `pnpm green:proof --commit HEAD` in the background, then `/refactor` or an empty marker commit.

**Goal:** A user gives a part of a wall or a ceiling its own finish: a wainscot or a frieze around a room, a stripe, an accent panel, a color carried onto the next wall or the ceiling, a diagonal, a border on a ceiling, a brick base under shingles (issue #1790, and the third step of the owner's answer on #378).

**Architecture:** One new record, the finish region, with a scope (a room record, or the outside of a story), anchored parts, and one paint entry under a new ref. One core function derives the covers of each wall face and ceiling from the regions. One pure core function cuts triangles by covers. The wall builder and the room builder cut the faces they already make and add no plane. The inspectors gain "An area" as the last option of "Applies to".

**Tech Stack:** TypeScript, Vitest, React, Three.js (engine only), Storybook, Playwright (pictures and journeys, after the cycles).

**Design:** `docs/knowledge/decisions/ADR-0326-a-finish-region-is-a-record-with-anchored-parts-that-lies-over-the-finishes-of-a-room-or-of-the-outside-of-a-story.md`, and "Finish regions: several finishes on one wall or ceiling (#1790)" in `docs/specs/2026-06-29-finishes-system.md`. Read both first; "decision N" below means the numbered decisions of the ADR, and "the spec" means that section.

## Global Constraints

- `core/` imports no React and no Three.js; `engine/` is the only Three.js importer; `editor/` does not import `engine/`. Every change to the project is a command passed to `dispatch`.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, complexity 10, no magic numbers. A component file exports components only.
- Reuse `SectionLabel`, `Segmented` (with `wrap`), `Button`, `ColorPicker`, `FinishPicker`, `PatternPicker`, `InstalledTexturePicker`, the length field that the size of a covering uses, and the classes of `editor/plan/finish-section.css`. The face diagram of cycle 11 is the one new piece of interface with styles of its own.
- No em-dashes in new text; US spelling; no names of other planner products; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no milestone tags, no trailers. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand; never run `git stash`; node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`).
- `refactor:` commits never edit test bodies. A test fix from review lands as `test:`. Stories and test support files land in the RED commit.
- A new registered command needs its sample in `core/commands/testing/project-command-samples.ts` and its row in `project-command-map-structure.test.ts` in the RED step.
- ADR number: only ADR-0326. If a second record seems needed, stop and report.
- If GREEN breaks a test that the cycle does not name, the implementer stops and reports.
- A region is never a mesh in front of a surface. A cycle that would add one is wrong; stop and report.

## What must be merged first, and in which order

This branch holds documents only and starts from `main`. The code is built on the group branch of the finishes work, after these:

1. `feat/finish-one-room` (#1560), then `feat/give-a-room-its-own-finish` (#1561): `room-floor`, `room-ceiling`, the room record rules (`newRoomRecord`, `roomRecordHasFinish`), and "Applies to" with "Surface" in the room section (ADR-0298, ADR-0308).
2. `feat/draw-the-outdoor-faces-of-a-wall` (#1407, #1788): `outdoorFaces`, `outdoorFaceDrawList`, `surfaceDrawnAs` over a list, `pickRef` on a section, `withOutdoorFaces`.
3. `feat/clad-an-exterior-wall` (#1408, #1412) and `feat/draw-cladding-on-the-plan` (#1409): `patternFamilyFor(surface)`, the claddings, `CladdingValues`, "Applies to" of the wall section, `PaintTargetScene`, and the strip on the plan with `wallFaceFinish` (ADR-0315).
4. `feat/finish-interior-walls` (#378): `room-walls`, `story-walls`, `indoorFaces`, `drawnIndoorFaces`, the interior coverings, and the wall inspector that starts on the walls of the room, with "Applies to" built as a list of options (cycles 9 and 10 of `docs/plans/2026-12-24-finish-interior-walls-gables-and-trim.md`).
5. This work.

What each group of cycles needs:

| Cycles         | Needs                                              |
| -------------- | -------------------------------------------------- |
| 1, 2, 4        | step 1 only (the room record rules)                |
| 3, 10, 13      | steps 2 and 4 (`outdoorFaces`, `indoorFaces`)      |
| 5, 6, 14       | steps 2 and 4, and cycles 3 and 4                  |
| 7 to 9, 12, 15 | steps 1, 3, and 4                                  |
| 11             | nothing but cycle 3 (it is a component with props) |

So cycles 1, 2, and 4 can start while steps 2 to 4 are in review.

**Check before the first cycle.** The names below follow the plans and the code of the branches above as they stood on 2026-12-25. Compare the signatures with the group branch and correct this file in a `docs:` commit before the test author starts.

## Facts this plan rests on (checked in the code, 2026-12-25)

- `SurfaceRef`, `surfaceKey`, and `surfaceKeyOwnerId` are in `core/model/paint.ts`. A key is its parts joined by `:`. Nothing parses a key on load, and `project.paint` is a map from any string, so an older build keeps an entry under a key it does not know.
- `floorImagesOf` (`engine/scene-view/floor-build.ts`) keeps the images of a floor by the owner id of each key. A region's key must have an owner that the floor build counts, or an image finish on a region is dropped.
- One wall is drawn as one mesh for each edge between junctions. A face of that mesh is a section of triangles: a quad from `wallPrismSections` (`engine/scene/wall-prism.ts`), or the triangles of `openingPieceSections` (`engine/scene/wall-builder.ts`), which are cut around the openings with `THREE.ShapeUtils.triangulateShape`. `EdgeFrame` is private to `wall-builder.ts`.
- `withOutdoorFaces` (`engine/scene/outdoor-wall-sections.ts`) sets `ref` to the surface a face draws and `pickRef` to the whole side. It decides for the middle of the piece. Reveals, caps, ends, and fills at junctions carry no ref.
- `withWallFaceUvs` (`engine/scene/surface-uvs.ts`) computes texture coordinates from world positions, after the sections are made. A vertex added by a cut gets the coordinates of its place with no extra code.
- The reuse check of the wall builder (`isReusable`, `engine/scene-view/wall-element-builder.ts`) compares the walls, the openings, the materials, and the outdoor faces.
- Ceilings are flat caps at the ceiling height, made by `regionCaps` in `engine/scene/room-builder.ts` with `withPlanUvs(..., 'down', placement)`. A room that is open to the sky has none.
- `core/geometry/` has what the cutting needs and no more: `convex-clip.ts` (`HalfPlane`, `halfPlaneLeftOf`, `signedDistance`), `convex-parts.ts` (`convexParts`), `convex-subtract.ts`, `region-difference.ts` (`PlanRegion`, `subtractFootprints`, `regionsArea`), `polygon.ts` (`polygonArea`, `pointInPolygon`), and `tolerance.ts`. There is no clipping library, and none is added.
- A `Wall` has no height of its own. A `Floor` has `elevation` and `defaultCeilingHeight`, and a room record can override `ceilingHeight`.
- No transform command touches `roomRecords`, and a pasted wall has a new id and no paint (`pasteEntities`). No command splits or joins stored walls.
- `pick` returns `{ element, surface }`, where `surface` is `section.pickRef ?? section.ref` (`engine/scene/pick-scene.ts`, `bridge/react/scene-selection.tsx`). A cell of a region therefore only needs the right `pickRef`.
- The plan asks `wallFaceFinish` (`editor/plan/wall-face-finish.ts`, #1409) for the finish at a distance along a side, and `markOf` (`editor/plan/marked-faces.ts`) for the stretches of the active surface. Neither has a height today.
- `CURRENT_SCHEMA_REVISION` is in `core/model/factories.ts`. Other branches raise it too, so the number is taken at the merge (see cycle 1).
- Only the plan is exported (`core/export/svg/`), and it draws no finish. No code computes the area of a finish.

## Risks

1. **Hairlines.** A cut adds vertices on edges that a neighbor does not have: a cap, a reveal, the face of the next wall at a corner. The pieces are collinear, so any gap is a rounding artifact of the rasterizer, but this project has seen such artifacts. Cycle 4 puts every cut vertex exactly on the original edge. The scene pictures look at a corner and at a reveal from close by. If a line shows, cut the edge of the neighbor at the same points; do not move a surface.
2. **Fills at junctions have no ref.** A band that turns a corner may show a sliver in the neutral color where two walls meet. Look at the picture after cycle 5. If it shows, report it; the fix belongs to the piece that draws the fill and is not part of a cycle here.
3. **Two builders, one frame.** A quad from `wallPrismSections` and the triangles of `openingPieceSections` must give the same face coordinates as `distanceAlongWall` and the floor level. Cycle 5 tests both kinds of face.
4. **Cost.** The covers are derived once for a floor and memoized on the plan geometry, the regions, and the paint keys of the regions. Only faces with a cover are cut. Cycle 5 has a case for a plan with no region.
5. **The schema revision.** Three other branches raise it. Follow the rule of cycle 1 and do not edit a schema folder that is on `main`.
6. **The paint target.** `paintTargetFor` is rewritten by #1412, by the porch branch, and by cycle 9 of the interior plan. Cycle 8 here adds one rule to the result of those. Read the merged function first.
7. **A split room.** A region follows its room record, and the record binds to one of two rooms after a partition is drawn. The other room starts bare. That is the rule of ADR-0203 for every room property, and the journey by hand checks that it reads sensibly.
8. **The diagram.** Cycle 11 is the largest piece of new interface. It is a component with props and no session, so it can be built and reviewed alone, and groups A to C do not wait for it.

## Review Focus

1. No region is ever a second surface in front of a wall or a ceiling (cycles 5, 6, 14).
2. A plan with no region stores nothing new and builds the same meshes (cycles 1, 5, 14).
3. A region never shows on the far side of a wall, in the next room, indoors from outdoors, or outdoors from indoors (cycles 3, 13).
4. Nothing stored is deleted because a wall or a room is missing at the moment (cycles 2, 3).
5. Removing a region, its room record, or its story leaves no paint entry behind, in one undo step (cycle 2).
6. Every cut vertex lies on the edge it cuts, and both cells at an edge share it (cycles 4, 5).
7. A pattern does not shift when its face is cut (cycles 5, 14).
8. "An area" is the last option, and the first two options behave as before (cycles 7, 8).
9. The first region of a room makes its record and must not rebuild the walls of the room for that reason alone (cycles 2, 5).
10. A region offers interior coverings in a room and claddings outdoors, with the second color and the size (cycles 7, 8).

---

## Part A: the record, the covers, and the cut (core)

After Part A a plan with regions loads, saves, and is tested without a view.

### Cycle 1: A finish region is stored and has an address in the paint

- **Behavior:** decisions 1 to 3, and the file format of decision 10.
- **Kind:** red-green-blue. Standard (model and schema).
- **Test files:** `core/model/finish-regions.test.ts` (new), `core/model/paint.test.ts`, `core/registries/surface-patterns.test.ts`, `core/format/finish-regions-format.test.ts` (new), `core/format/schema-drift.test.ts`.
- **Public signatures** (new, exported from `core/index.ts`): the types of the block "What a finish region is" in the spec, word for word, and

  ```ts
  // Project gains
  finishRegions?: FinishRegion[]

  // SurfaceRef gains
  | { kind: 'finish-region'; regionId: string; scope: 'room' | 'story-exterior' }

  /** The paint address of a region. */
  export function finishRegionRef(region: Pick<FinishRegion, 'id' | 'scope'>): SurfaceRef
  export function finishRegionsOfRoom(project: Pick<Project, 'finishRegions'>, roomRecordId: string): FinishRegion[]
  export function finishRegionsOfStoryExterior(project: Pick<Project, 'finishRegions'>, floorId: string): FinishRegion[]
  ```

- **RED cases:**
  1. `surfaceKey(finishRegionRef(region))` is `finish-region:<id>` for both scopes. `surfaceKeyOwnerId` of that key is the region id.
  2. `patternFamilyFor` gives the interior coverings for a `finish-region` ref with the scope `room`, and the claddings for `story-exterior`.
  3. `finishRegionsOfRoom` and `finishRegionsOfStoryExterior` give the regions of the scope in list order, and an empty list when the field is absent.
  4. The revision of this build is the next free one. Its published schema equals that of the revision before it in all but the revision number, the `$id`, the description of `paint`, and the new field `finishRegions` with its definitions.
  5. A document with one region of each part kind and a paint entry under its key survives a save and a reload. A region whose room record is missing is kept. A region with no paint entry is kept.
  6. A document of the revision before opens with no repair and has no `finishRegions` field after a save.
  7. A document of this revision with a part of an unknown kind fails validation, and the same document marked with a higher revision loads and keeps the part (ADR-0178).
- **The number:** use one more than `CURRENT_SCHEMA_REVISION` on the group branch. If that revision is not yet on `main`, it is not published: extend its text and raise nothing, and case 4 compares with the last revision on `main`. The number stands in four places only: `CURRENT_SCHEMA_REVISION`, the reminder case of `schema-drift.test.ts`, the new folder below `schema/19/`, and one sentence of `schema/README.md`. Never edit a folder that is on `main`.
- **Sweeps and fixtures in the same step:** every `switch` over `SurfaceRef['kind']` that the type checker reports; the list of surfaces with no family in `surface-patterns.test.ts`.
- **Implementer may touch:** `core/model/finish-regions.ts` (new), `core/model/types.ts`, `core/model/paint.ts`, `core/model/factories.ts`, `core/registries/surface-patterns.ts`, `core/format/generated/*` (by the generator), the new schema folder, `schema/README.md`, `docs/specs/2026-06-10-vernacular-floor-plan-format.md` (a section for the record), `core/index.ts`.
- **GREEN approach:** follow the commit `feat: publish schema version 19 revision 7 with a room's own floor and ceiling finish` step by step, with `pnpm schema:generate`. `scope` of the ref is left out of the key the way `floorId` is left out of the key of a room surface.
- **Commits:** `test: store a finish region and reload it`, `feat: store finish regions and give each a paint address`.
- [ ] RED, GREEN, BLUE

### Cycle 2: Commands add, change, reorder, and remove a region

- **Behavior:** the commands of decision 10, with the record rule of decision 2 and the removals of decision 5.
- **Kind:** red-green-blue. Hard (record rules, storage).
- **Test files:** `core/commands/handlers/finish-region-commands.test.ts` (new), `core/commands/handlers/room-finish-record.test.ts`, `core/paint/paintable-surfaces.test.ts`, `core/commands/project-command-map-structure.test.ts`.
- **Public signatures** (new, exported from `core/index.ts`):

  ```ts
  export interface NewFinishRegion {
    id: string
    name?: string
    parts: readonly FinishRegionPart[]
    /** A room as `roomSurfaceRef` takes it, or the outside of a story. */
    target:
      | { kind: 'room'; room: { id: string; floorId: string; recordId?: string } }
      | { kind: 'story-exterior'; floorId: string }
  }
  export function addFinishRegion(
    region: NewFinishRegion,
    treatment?: SurfaceTreatment,
  ): ProjectCommand
  export function updateFinishRegion(
    regionId: string,
    changes: Partial<Pick<FinishRegion, 'name' | 'parts'>>,
  ): ProjectCommand
  export function removeFinishRegion(regionId: string): ProjectCommand
  /** Moves a region so that it stands at `index` among the regions of its scope. */
  export function reorderFinishRegion(regionId: string, index: number): ProjectCommand
  ```

- **RED cases:**
  1. On `twoRoomProject()`, adding a wainscot to the left room, which has no record, stores the record and the region in one undo step. Undo removes both. The right room has nothing.
  2. Adding with a treatment stores the paint entry in the same step. Adding without one stores no entry.
  3. Adding to a room that has a record uses it and makes no second one.
  4. `updateFinishRegion` replaces the parts and keeps the id, the scope, and the paint entry. An unknown id changes nothing.
  5. `removeFinishRegion` removes the region and its paint entry in one step. When it was the only thing the room record held, the record goes too, as it does with the last finish of a room. A record with a name or another finish stays.
  6. `roomRecordHasFinish` is true for a record whose only content is a region.
  7. `reorderFinishRegion` moves a region among those of its scope and leaves the order of every other scope as it was.
  8. Removing a story removes its exterior regions, the regions of its room records, and their paint entries, and undo brings all back. Adding a story copies no region.
  9. Removing a room record through the command that clears a room removes its regions and their entries.
  10. Deleting a wall that a span names changes no region and no entry.
  11. `paintableSurfaces` lists the ref of every stored region and of no other id. `paint/assign` and `paint/clear` on the ref work as on any surface.
  12. Each of the four commands has a sample and a row in the command map.
- **Sweeps and fixtures in the same step:** the samples file and the structure test; tests of `removeFloorHandler` that list what a removed story takes with it.
- **Implementer may touch:** `core/commands/handlers/finish-region-commands.ts` (new), `core/commands/handlers/room-finish-record.ts`, `core/commands/handlers/room-commands.ts`, the handler that removes a floor, `core/commands/handlers/project-command-handlers.ts`, `core/commands/testing/project-command-samples.ts`, `core/paint/paintable-surfaces.ts`, `core/index.ts`.
- **GREEN approach:** `addFinishRegion` resolves the room target with `newRoomRecord` exactly as the first finish of a room does, then stores the region with the scope `{ kind: 'room', roomRecordId }`. Keep one helper that removes a set of regions with their paint keys, and call it from the three places that remove regions.
- **Commits:** `test: add, change, reorder, and remove a finish region`, `feat: add commands for finish regions`.
- [ ] RED, GREEN, BLUE

### Cycle 3: A band covers the faces of its scope

- **Behavior:** decisions 2 to 6, for the part kind `band`.
- **Kind:** red-green-blue. Hard (geometry).
- **Test files:** `core/scene/finish-region-covers.test.ts` (new), `core/scene/finish-region-anchors.test.ts` (new).
- **Public signatures** (new, exported from `core/index.ts`):

  ```ts
  /** A polygon in face millimeters: x along the wall from its start, y above the floor level of the story. */
  export type FacePolygon = readonly Point[]
  export interface FaceCover {
    /** The `finish-region` ref whose entry the cover draws. */
    surface: SurfaceRef
    /** Convex pieces, clipped to the stretches of the face in the scope. */
    pieces: readonly FacePolygon[]
  }
  export interface WallFaceCovers {
    wallId: string
    side: 'left' | 'right'
    /** Topmost first. Only regions that have a paint entry. */
    covers: readonly FaceCover[]
  }
  export interface FinishRegionInput {
    geometry: FloorPlanGeometry
    floor: Pick<Floor, 'id' | 'elevation' | 'defaultCeilingHeight'>
    project: Pick<Project, 'finishRegions' | 'paint' | 'roomRecords'>
  }
  export function wallFaceCovers(input: FinishRegionInput): WallFaceCovers[]
  /** The extent of a wall side in a scope, or undefined when the side does not face it. */
  export function faceExtent(
    input: FinishRegionInput,
    scope: FinishRegionScope,
    face: { wallId: string; side: 'left' | 'right' },
  ): { fromMm: number; toMm: number; bottomMm: number; topMm: number } | undefined
  ```

- **RED cases,** on the house of `core/scene/outdoor-faces.test.ts` with the partition from (3000, 0) to (3000, 4000) and a ceiling of 2400 mm. Read the extents from `indoorFaces` and `outdoorFaces` in the test, so that no case depends on the thickness of a wall:
  1. A band `all` from the bottom 0 to the bottom 900 in the left room, with a paint entry: one cover on every face toward the left room, each from the start to the end of its extent and from 0 to 900. No cover on a face toward the right room and none on an outdoor face.
  2. The same region with no paint entry gives no cover.
  3. `except` with one face leaves that face out.
  4. A run `faces` with one span and no ends covers the whole extent of that side in the scope, and nothing of the stretch of the same side that faces the other room.
  5. A span from the center minus 600 to the center plus 600 is 1200 wide and centered in the extent. After the wall is made longer it is still centered.
  6. A span to 600 from the end stays at the end when the start of the wall moves.
  7. A band from the top 450 to the top 0 runs from 1950 to 2400. With a room ceiling of 2700 it runs from 2250 to 2700, and the wainscot of case 1 stays at 0 to 900.
  8. A band whose top is not above its bottom, and a span whose end is not after its start, give no cover. A height above the ceiling is cut at the ceiling.
  9. A span on a wall that does not exist, and a span on a side that does not face the scope, are skipped, and the other spans of the part still cover.
  10. A region whose room record binds to no room gives no cover. After the partition is removed, the merged room shows the regions of the record that holds it.
  11. Two regions that overlap on one face are both listed, the later one in the project first.
  12. A scope `story-exterior` with a band `all` from 0 to 900 covers every outdoor face of the story and no face toward a room. With a courtyard, the faces toward the courtyard are covered.
  13. On `houseFloor([southBay()])`, a band `all` in the room covers the inner side of each facet and both stretches of `south` beside the bay. The extent of `south` runs from its first to its last stretch, and no piece lies in the part behind the bay.
  14. An older region with a part of a kind this build does not know gives no cover for that part and covers for its other parts.
- **Implementer may touch:** `core/scene/finish-region-covers.ts` (new), `core/scene/finish-region-anchors.ts` (new), `core/index.ts`.
- **GREEN approach:** resolve each scope to its stretches once (`indoorFaces` whose room has the record id, or `outdoorFaces`), take the extent as the hull of the stretches of a side, resolve the along and height refs against it, and clip the rectangle to each stretch. The room's top is its record's `ceilingHeight`, else the story's default. Outdoors the top is the wall height that the wall builder uses for the story; export that one number from where it lives and do not copy it.
- **Commits:** `test: cover the faces of a room or a story with a band`, `feat: derive the covers of a wall face from its finish regions`.
- [ ] RED, GREEN, BLUE

### Cycle 4: Triangles are cut by covers into cells that meet corner to corner

- **Behavior:** decision 9, the pure part.
- **Kind:** red-green-blue. Hard (geometry, tolerances).
- **Test files:** `core/geometry/cut-by-covers.test.ts` (new).
- **Public signatures** (new, exported from `core/index.ts`):

  ```ts
  export type Triangle = readonly [Point, Point, Point]
  export interface CoverCells {
    /** The index of the cover in the input, or undefined for what no cover holds. */
    cover: number | undefined
    triangles: readonly Triangle[]
  }
  /**
   * The triangles cut along the boundary lines of the covers. `covers` are topmost first,
   * each a list of convex polygons. A cell belongs to the first cover that holds its center.
   */
  export function cutTrianglesByCovers(
    triangles: readonly Triangle[],
    covers: readonly (readonly (readonly Point[])[])[],
  ): CoverCells[]
  ```

- **RED cases:**
  1. With no cover the result is one group with the input triangles, unchanged and in order.
  2. A rectangle of 4000 by 2400 as two triangles, with a cover from 0 to 900 over its width: the area of the cover's cells is 4000 times 900, the rest 4000 times 1500, and the two add up to the rectangle.
  3. A triangle cover from the lower left to the upper right gives two halves.
  4. Two covers that overlap: the overlap belongs to the first.
  5. A cover that misses the triangles leaves them unchanged. A cover that holds them all gives one group with the same triangles.
  6. For the rectangle with a band and a diagonal together: every vertex of the result that lies on an edge of another result triangle is a vertex of that triangle. This is the test for a face with no T-joint.
  7. A vertex made by a cut lies on the segment it cut, within the tolerance of `core/geometry/tolerance.ts`, and the two cells at the cut have the same point, bit for bit.
  8. Every result triangle turns the same way as the triangle it came from. No result triangle has an area under one square millimeter, and the total area changes by less than that for each input triangle.
  9. A face with a door, given as the triangles around a hole from 1000 to 1900 and 0 to 2100, with the band of case 2: the area of the band's cells is 4000 times 900 less 900 times 900.
  10. A cover edge that runs along an edge of a triangle makes no sliver.
- **Implementer may touch:** `core/geometry/cut-by-covers.ts` (new), `core/index.ts`.
- **GREEN approach:** collect the boundary lines of every cover piece once. Split each triangle by each line that crosses it with `signedDistance`, and fan the polygons that result. Compute a cut point from the two end points of the original edge in a fixed order (the lower end first), so both neighbors get the same number. Then test the center of each cell against the covers in order with `pointInPolygon`. Lines that only touch a triangle within the tolerance do not cut it.
- **Commits:** `test: cut the triangles of a face by the covers on it`, `feat: cut triangles by covers into cells that share their corners`.
- [ ] RED, GREEN, BLUE

---

## Part B: the 3D view

After Part B a file with a wainscot or a brick base draws it.

### Cycle 5: A wall in a room draws the regions on its faces

- **Behavior:** decisions 6, 8, and 9 for faces toward a room.
- **Kind:** red-green-blue. Hard (engine geometry).
- **Test files:** `engine/scene/region-wall-sections.test.ts` (new), `engine/scene/wall-builder-regions.test.ts` (new), `engine/scene-view/wall-element-builder.test.ts`, `engine/scene-view/floor-build.test.ts`.
- **Public signatures:**

  ```ts
  // engine/scene/region-wall-sections.ts (new)
  /** The sections of a piece of wall, with each long face cut by the covers on it. */
  export function withFinishRegions(
    sections: GeometrySection[],
    piece: { host: WallSceneNode; path: WallSceneNode['path'] },
    covers: readonly WallFaceCovers[],
  ): GeometrySection[]

  // buildFloorWalls input gains
  regions?: readonly WallFaceCovers[]
  // the build context of an element builder gains what `wallFaceCovers` needs, beside `paint` and `planGeometry`
  ```

- **RED cases,** on the partitioned house with a wainscot of 900 mm in the left room over the walls of the room in a paper:
  1. The piece of `south` along the left room has two sections on its left face. One has the region's ref, and its triangles lie between 0 and 900 above the floor. The other has the ref the face drew before. The piece along the right room has one section, as before.
  2. The `pickRef` of the region's section is the region's ref. The other section keeps its `pickRef`.
  3. The areas of the two sections add up to the area of the face before the cut.
  4. With a door in the wall, the band is cut at the sides of the door, and the sections of the reveal are the same as without a region.
  5. A face made by `wallPrismSections` and a face made by `openingPieceSections` both cut at 900 mm above the floor, on a story with an elevation of 3000 as well.
  6. With an image finish on the wall, the texture coordinates of every vertex equal `wallFaceUvs` of its position. A vertex of the cut has the coordinates the uncut face has at that place.
  7. With no region, `buildFloorWalls` gives the same positions and sections as before, and `withFinishRegions` returns the array it was given.
  8. The wall build is reused when the covers are equal by value, and rebuilt when the height of the band changes. Giving the left room its first region, which creates its record, changes no face of the right room.
  9. `floorImagesOf` keeps an image whose key is the region of a room of the floor, or of the outside of the floor.
  10. A region over a wall with a finish of its own: the band draws the region and the rest draws the wall's own finish.
- **Sweeps and fixtures in the same step:** call sites of `buildFloorWalls` and of the builder context in tests; the reuse cases of `wall-element-builder.test.ts`.
- **Implementer may touch:** `engine/scene/region-wall-sections.ts` (new), `engine/scene/wall-builder.ts`, `engine/scene/outdoor-wall-sections.ts` and the indoor module that #378 made beside it, `engine/scene-view/wall-element-builder.ts`, `engine/scene-view/floor-build.ts`, the type of the builder context.
- **GREEN approach:** run after the step that sets `ref` and `pickRef` for indoor and outdoor faces and before `withWallFaceUvs`. For a face section with covers: turn each vertex into face millimeters with `distanceAlongWall` and the height above the floor, call `cutTrianglesByCovers`, and map each result point back with the affine map of the face (its origin and its two axes in world space, read from three vertices of the section). One section for each group; the group with no cover keeps `ref` and `pickRef`. Add the covers to `isReusable` with a comparison by value. Memoize `wallFaceCovers` for a floor.
- **Commits:** `test: draw a finish region on the wall faces of a room`, `feat: cut the wall faces of a room by its finish regions`.
- [ ] RED, GREEN, BLUE

### Cycle 6: An outdoor face, a bay, and the edge between stories draw their regions

- **Behavior:** decisions 6 and 7 outdoors.
- **Kind:** red-green-blue. Standard (the cut exists).
- **Test files:** `engine/scene/region-wall-sections-outdoor.test.ts` (new), `engine/scene/room-slab-band.test.ts`, `engine/scene/wall-head-band.test.ts`.
- **RED cases:**
  1. A house with shingles on its story and a base region of brick to 900 mm: every outdoor face has a section with the region's ref below 900 and one with the story cladding above. A wall with a cladding of its own shows it above the base.
  2. Two regions that overlap on one face: the later one in the project draws the overlap.
  3. On a house of two stories, the edge of the floor structure under the upper story draws the region when the face above it draws the region at its lowest edge, and the story cladding when it does not.
  4. On `houseFloor([southBay()])`: the outer side of each facet is cut by the base. The band over the head of the bay, toward the room, is cut by a frieze of the room and never by an exterior region.
  5. A gable wall over a story with an upper band of shingles draws what it drew before.
  6. A base with the run `faces` on the front wall and 600 mm of each side wall: the front is covered over its length, each side wall for 600 mm from the shared corner, and the back not at all.
- **Implementer may touch:** `engine/scene/region-wall-sections.ts`, `engine/scene/room-slab-band.ts`, `engine/scene/wall-head-band.ts`, `engine/scene/wall-builder.ts`.
- **GREEN approach:** the outdoor faces need no new cutting code, only the covers of the scope `story-exterior`. The edge between stories asks the covers of the face above it at height 0 and at the middle of its own piece. The head band is a piece of the host wall's side and goes through `withFinishRegions` with the face coordinates of the host.
- **Commits:** `test: draw finish regions on outdoor faces, on a bay, and between stories`, `feat: cut outdoor wall faces by the finish regions of their story`.
- [ ] RED, GREEN, BLUE

---

## Part C: making bands by hand

After Part C a user makes a wainscot, a frieze, a stripe, an accent panel, a wrap around the corners, a base, and an upper band, and sees the result in 3D and on the plan.

### Cycle 7: A room lists its areas and adds a band

- **Behavior:** decisions 12 and 13 for a selected room with the surface Walls.
- **Kind:** red-green-blue. Hard (many cases).
- **Test files:** `editor/paint/finish-area-shapes.test.ts` (new), `editor/plan/finish-areas-section.test.tsx` (new), `editor/elements/room/room-inspector-areas.test.tsx` (new), `editor/paint/entity-surface-rooms.test.ts`, `editor/plan/finish-areas-section.stories.tsx` (new).
- **Public signatures:**

  ```ts
  // editor/paint/finish-area-shapes.ts (new)
  export type StartingShapeId =
    | 'wainscot'
    | 'frieze'
    | 'stripe'
    | 'accent-panel'
    | 'wrap-corners'
    | 'base'
    | 'upper-band'
    | 'band-below-top'
    | 'turn-corner'
  export interface StartingShape {
    id: StartingShapeId
    label: string
    description: string
    /** The parts of a new area. `face` is the wall the shape starts on, for a shape of one wall. */
    parts: (context: ShapeContext) => FinishRegionPart[]
  }
  export interface ShapeContext {
    face?: { wallId: string; side: 'left' | 'right' }
    /** The faces of the scope in order around it, with the end at which each meets the next. */
    faces: readonly ScopeFace[]
  }
  export function startingShapes(on: 'room-walls' | 'story-exterior'): StartingShape[]

  // editor/plan/finish-areas-section.tsx (new)
  export interface FinishAreasSectionProps {
    areas: readonly FinishRegion[] // of the scope, topmost first
    activeAreaId: string | undefined
    shapes: readonly StartingShape[]
    preferences: UnitPreferences
    words: { bottom: string; top: string } // "above the floor", "below the ceiling"
    onChoose: (id: string) => void
    onAdd: (shape: StartingShape) => void
    onUpdate: (id: string, changes: Partial<Pick<FinishRegion, 'name' | 'parts'>>) => void
    onMove: (id: string, by: 1 | -1) => void
    onRemove: (id: string) => void
  }
  ```

- **RED cases for the shapes:** Wainscot is one band `all` from the bottom 0 to the bottom 900. Frieze is one band `all` from the top 450 to the top 0. Stripe is one band `all` from the bottom 900 to the bottom 1050. The sizes are named constants.
- **RED cases for the section and the inspector:**
  1. With a room selected and the surface Walls, "Applies to" reads This room, All rooms on this floor, An area, in that order. With Floor it has the first two only.
  2. "An area" with no area shows the line "An area is a part of the walls or the ceiling with its own finish, such as a wainscot, a stripe, or an accent." and the button "Add an area".
  3. "Add an area" opens a list of the shapes with their descriptions. Choosing Wainscot dispatches one `finish-region/add`. Over a session with `twoRoomProject()`, the room gets its record and the region in one undo step, the row "Wainscot" appears and is chosen, and it reads "no finish yet" with the line "Choose a color or a covering for this area."
  4. With the row chosen, the active surface is the region's ref. A color pick stores `finish-region:<id>`, and the group "Wall covering" lists the interior coverings. Pattern color and the size of a covering show as for a room and write the region's entry.
  5. "From" and "To" show 0 and 900 in the units of the project. Typing 1000 in "To" dispatches one `finish-region/update`. Switching "To" from "above the floor" to "below the ceiling" keeps the place: 900 above the floor in a room of 2400 becomes 1500 below the ceiling.
  6. "Walls" has the switch "All walls" and a checklist of the faces of the room in order. With the switch on, clearing a row stores it in `except`. With the switch off, the checked rows are stored as spans with no ends.
  7. A row can be renamed, moved up and down, and removed. Remove takes the region and its paint entry in one undo step. The first row has no "Move up" and the last no "Move down".
  8. Going back to "This room" makes the `room-walls` ref active and changes no region.
  9. `paintTargetForSelection`: with a region of room A active, selecting room B gives B's walls. `isSurfaceOfSelection` is true for a region of the selected room and false for a region of another room.
  10. Every control is reached with Tab in reading order, and the list of shapes works with the arrow keys and Enter.
- **Sweeps and fixtures in the same step:** tests and stories that list the options of "Applies to" for a room. New stories: `NoAreaYet`, `WainscotAndFrieze`, `AreaWithChosenWalls`.
- **Implementer may touch:** `editor/paint/finish-area-shapes.ts` (new), `editor/plan/finish-areas-section.tsx` (new), `editor/plan/finish-area-fields.tsx` (new), `editor/plan/room-finish-section.tsx`, `editor/plan/use-room-finish-target.ts`, `editor/elements/room/room-inspector.tsx`, `editor/paint/entity-surface.ts`, `editor/paint/pattern-picker.tsx` (the legend row of a `finish-region`).
- **GREEN approach:** the "Applies to" switch of the room section gets a third option. The section is plain props; the inspector reads the regions with `finishRegionsOfRoom` and dispatches the commands of cycle 2 with a new id from the id helper the other commands use. Converting an anchor needs the height of the scope from `faceExtent`.
- **Commits:** `test: list the areas of a room and add a band`, `feat: add a wainscot, a frieze, or a stripe to a room as an area`.
- [ ] RED, GREEN, BLUE

### Cycle 8: A wall offers "An area", indoors and outdoors, and a click on an area targets it

- **Behavior:** decisions 12 and 13 for a selected wall, and the paint target.
- **Kind:** red-green-blue. Hard (the paint target).
- **Test files:** `editor/paint/finish-area-shapes-one-wall.test.ts` (new), `editor/elements/wall/wall-inspector-areas.test.tsx` (new), `editor/paint/entity-surface-areas.test.ts` (new), `bridge/react/scene-selection-areas.test.tsx` (new), `editor/library/use-texture-apply-areas.test.tsx` (new).
- **RED cases for the shapes:**
  1. Accent panel on a face is one band with one span from the center minus 600 to the center plus 600, from the bottom 0 to the top 0.
  2. Wrap around the corners on a face is one band with the whole face and, for each neighbor in the room, a span of 600 measured from the end at which the neighbor meets the face. A face with no neighbor at an end, such as a free-standing wall, gets no span there.
  3. Base, Upper band, and Band below the top are bands `all` from the bottom 0 to the bottom 900, from the bottom 900 to the top 0, and from the top 300 to the top 0. Turn the corner is the wrap of case 2 on the outdoor faces of the story.
- **RED cases for the inspector:** 4. A wall clicked on a face toward a room: "Applies to" reads All walls of the room, This wall, An area. "An area" lists the areas of the room of the clicked stretch, and the shapes are Wainscot, Frieze, Stripe, Accent panel, Wrap around the corners. A shape of one wall starts on the clicked face. 5. A wall clicked on an outdoor face: "Applies to" reads This story, This wall, An area. The list holds the exterior areas of the story, the shapes are Base, Upper band, Band below the top, Turn the corner, and the pickers offer claddings with Mortar and the size. The words of the heights are "above the floor level" and "below the top of the wall". 6. A span of a chosen wall shows "From" and "To" along the wall, each "from the left", "from the right", or "from the middle", as seen by a person who faces the wall. On a `right` side, "from the left" is stored as `end`. 7. With a room selected, a shape of one wall starts on the first face of the room, and the checklist of "Walls" moves it.
- **RED cases for the target:** 8. `paintTargetFor` with a clicked `finish-region` surface gives that ref on the first click, and the inspector opens on "An area" with its row chosen. A click on the same wall above the wainscot gives the walls of the room, as cycle 9 of the interior plan rules. 9. `isSurfaceOfSelection` is true for a region of a room that the selected wall faces and for an exterior region of its story. `paintTargetForSelection` keeps such a region when the selection changes to the same wall again, and drops it for a wall of another room. 10. `useTextureApply` with a region active: `activeTexture` is the image of the region, and applying an image stores it under the region's key.
- **Sweeps and fixtures in the same step:** tests and stories that list the options of "Applies to" for a wall. New stories: `AreasOfTheRoomFromAWall`, `BaseUnderShingles`.
- **Implementer may touch:** `editor/paint/finish-area-shapes.ts`, `editor/plan/wall-finish-section.tsx` and the modules beside it, `editor/elements/wall/wall-inspector.tsx`, `editor/paint/entity-surface.ts`, `bridge/react/scene-selection.tsx`, `editor/library/use-texture-apply.ts`.
- **GREEN approach:** the neighbors of a face come from the walk of the room in `indoorFaces` order, and outdoors from the outdoor faces of the story that share an end point. Add "An area" to the end of the option list that cycle 10 of the interior plan made, and mount `FinishAreasSection` of cycle 7 under it. In `paintTargetFor`, a clicked `finish-region` surface is returned before the rules for a whole wall are asked.
- **Commits:** `test: add an area from a wall and target an area by a click`, `feat: add areas from the wall inspector and target an area by a click`.
- [ ] RED, GREEN, BLUE

### Cycle 9: The plan shows the finish at one height and marks the active area

- **Behavior:** decision 11 for walls.
- **Kind:** red-green-blue. Standard.
- **Test files:** `core/scene/face-cover-at.test.ts` (new), `editor/plan/wall-face-finish-areas.test.ts` (new), `editor/plan/use-surface-paint-layer-areas.test.tsx` (new).
- **Public signatures:**

  ```ts
  // core/scene/finish-region-covers.ts
  /** The height above the floor at which the plan shows the finish of a wall face. */
  export const PLAN_FINISH_HEIGHT_MM = 1200
  /** The topmost cover that holds a place on a wall side, or undefined. */
  export function faceCoverAt(
    covers: readonly WallFaceCovers[],
    place: { wallId: string; side: 'left' | 'right'; alongMm: number; heightMm: number },
  ): FaceCover | undefined
  // `wallFaceFinish` (`editor/plan/wall-face-finish.ts`, #1409) answers with that cover's finish at PLAN_FINISH_HEIGHT_MM
  ```

- **RED cases:**
  1. An accent panel 1200 wide shows as a strip of its color over its width, with the finish of the room on both sides of it.
  2. A wainscot of 900 and a frieze do not change the strip. A band from 0 to 1500 does.
  3. With the wainscot active, the brass mark runs along every face of the room. With the accent panel active it runs along the panel only.
  4. An exterior base of 900 does not change the strip of an outdoor face, and it is marked along every outdoor face of the story while it is active.
- **Implementer may touch:** `core/scene/finish-region-covers.ts`, `core/index.ts`, `editor/plan/wall-face-finish.ts`, `editor/plan/marked-faces.ts`, `editor/plan/draw-surface-paint.ts`, `editor/plan/use-surface-paint-layer.ts`, `editor/plan/use-active-wall-face.ts`.
- **GREEN approach:** `wallFaceFinish` asks `faceCoverAt` first and falls back to what it gave before. The strip is cut at the distances where the pieces of a cover cross that height. `markOf` marks the stretches under the covers of the active region, whatever their height. Memoize the covers on the plan geometry, the regions, and the paint, as cycle 6 of the interior plan does for the faces.
- **Commits:** `test: show an area on the plan at one height and mark the active area`, `feat: draw the finish at 1200 mm on the plan and mark the active area`.
- [ ] RED, GREEN, BLUE

---

## Part D: any straight outline on a wall

After Part D a user divides one wall along any straight lines, by typing or with the diagram.

### Cycle 10: An outline covers a polygon on one wall side

- **Behavior:** decisions 3 to 5 for the part kind `outline`.
- **Kind:** red-green-blue. Hard (geometry).
- **Test files:** `core/scene/finish-region-outline-covers.test.ts` (new), `core/scene/finish-region-problems.test.ts` (new).
- **Public signatures** (new, exported from `core/index.ts`):

  ```ts
  export interface FinishRegionProblem {
    regionId: string
    partIndex: number
    problem: 'outline-crosses-itself' | 'too-few-corners' | 'wall-not-in-scope' | 'unknown-part'
  }
  export function finishRegionProblems(input: FinishRegionInput): FinishRegionProblem[]
  ```

- **RED cases:**
  1. Corners at (start 0, bottom 0), (end 0, bottom 0), (start 0, top 0) cover the triangle under the diagonal, with half the area of the face.
  2. When the wall is made longer and the ceiling higher, the triangle still runs from corner to corner.
  3. An outline in the shape of an L gives convex pieces whose areas add up to the area of the L.
  4. Corners beyond the extent are clipped to the face. An outline on a side that passes two rooms covers only the stretch of its scope.
  5. An outline that crosses itself gives no cover and one problem. Two corners give no cover and the problem `too-few-corners`. A wall that does not face the scope gives `wall-not-in-scope`.
  6. Corners listed clockwise and counterclockwise give the same cover.
  7. `faceCoverAt` gives the region over the part of the wall where the outline holds the point at 1200 mm, and nothing beside it.
- **Implementer may touch:** `core/scene/finish-region-covers.ts`, `core/scene/finish-region-problems.ts` (new), `core/index.ts`.
- **GREEN approach:** resolve the corners with the anchors of cycle 3, test for crossing edges, make the polygon counterclockwise, split it with `convexParts`, and clip each piece to the stretches. The cut of cycle 4 and the builders of Part B need no change.
- **Commits:** `test: cover any straight outline on one wall side`, `feat: cover a wall face with the outline of a finish region`.
- [ ] RED, GREEN, BLUE

### Cycle 11: A diagram of the face moves the edges and corners of a part

- **Behavior:** decision 14.
- **Kind:** red-green-blue. Hard (pointer and keyboard).
- **Test files:** `editor/plan/face-diagram.test.tsx` (new), `editor/plan/face-diagram-geometry.test.ts` (new), `editor/plan/face-diagram.stories.tsx` (new).
- **Public signatures:**

  ```ts
  // editor/plan/face-diagram.tsx (new)
  export interface FaceDiagramProps {
    /** The extent of the face, in millimeters. */
    face: { widthMm: number; heightMm: number }
    /** Doors and windows, as rectangles in face millimeters. */
    openings: readonly { fromMm: number; toMm: number; bottomMm: number; topMm: number }[]
    /** The other areas on the face, drawn faintly. */
    others: readonly FacePolygon[]
    /** The edited part, resolved to face millimeters. */
    shape:
      | { kind: 'band'; bottomMm: number; topMm: number; fromMm: number; toMm: number }
      | { kind: 'outline'; corners: readonly Point[] }
    /** Called once at the end of a drag and once for each key step. */
    onChange: (shape: FaceDiagramProps['shape']) => void
    preferences: UnitPreferences
  }
  // editor/plan/face-diagram-geometry.ts (new)
  export function snappedPoint(point: Point, targets: SnapTargets, reachMm: number): Point
  ```

- **RED cases:**
  1. A band shows four handles, one on each edge. An outline shows one handle for each corner and one in the middle of each edge.
  2. Each handle takes focus and has a label that reads its place, such as "Corner 2 of 3, 1200 from the left, 900 above the floor".
  3. An arrow key moves the focused handle by 10 mm and with Shift by 100 mm, and calls `onChange` once for each key. A handle does not leave the face.
  4. A drag calls `onChange` once, on release, with the last place. Escape during a drag calls nothing.
  5. Enter on the handle of an edge adds a corner at the middle of that edge. Delete on a corner removes it, and does nothing when three are left.
  6. `snappedPoint` moves a point to the head, the sill, or a side of an opening, to a corner of the face, or to an edge of another area, when it is within the reach, and leaves it otherwise. The nearest target wins.
  7. The edge handles of a band move a whole edge; a corner handle of an outline moves one corner.
- **Implementer may touch:** `editor/plan/face-diagram.tsx` (new), `editor/plan/face-diagram-geometry.ts` (new), `editor/plan/face-diagram.css` (new).
- **GREEN approach:** an SVG with a view box in millimeters, the y axis turned so that the floor is at the bottom. Handles are `button` elements placed over the drawing, or SVG elements with `tabindex` and a role; take whichever the plan canvas tests already use for focusable marks. Pointer capture on press. The component knows nothing of regions or anchors: the fields of cycle 12 turn its millimeters back into anchors.
- **Commits:** `test: move the edges and corners of a part in a diagram of the face`, `feat: add a diagram of a wall face with handles for pointer and keyboard`.
- [ ] RED, GREEN, BLUE

### Cycle 12: Diagonal and Custom shape, with their fields and the diagram

- **Behavior:** decisions 13 and 14 for outlines.
- **Kind:** red-green-blue. Standard.
- **Test files:** `editor/paint/finish-area-shapes-outlines.test.ts` (new), `editor/plan/finish-area-fields-outline.test.tsx` (new), `editor/elements/wall/wall-inspector-area-diagram.test.tsx` (new).
- **RED cases:**
  1. Diagonal on a face is one outline with the corners of cycle 10 case 1. Custom shape is one outline with four corners: 600 from each end, from the bottom 600 to the top 600.
  2. Both join the shapes of a wall indoors and outdoors, and of a room.
  3. The fields of an outline are a table of corners with a distance (from the left, the right, or the middle) and a height (above the floor or below the ceiling). A typed value dispatches one `finish-region/update`.
  4. "Mirror" swaps `start` and `end` in every corner. "Flip" swaps `bottom` and `top`. The four triangles of a diagonal are reached with the two.
  5. An outline with a problem shows the line "This shape crosses itself, so it is not drawn." and keeps its fields.
  6. The diagram shows under the fields for a band and for an outline, with the openings of the wall and the other areas of the face. A drag in it dispatches one `finish-region/update`, and one undo takes the part back.
  7. A corner moved in the diagram keeps the anchor it had: a corner measured from the right stays measured from the right.
  8. For a band on all walls, "Next wall" and "Previous wall" step through the faces of the room, and the handles of the heights work on each.
- **Implementer may touch:** `editor/paint/finish-area-shapes.ts`, `editor/plan/finish-area-fields.tsx`, `editor/plan/finish-areas-section.tsx`, `editor/plan/use-face-diagram.ts` (new), the two inspectors.
- **GREEN approach:** `use-face-diagram` reads `faceExtent`, the openings of the wall from the scene graph, and `wallFaceCovers`, and turns millimeters into anchors with one function that keeps `from` and changes `mm`.
- **Commits:** `test: add a diagonal and a custom shape and edit them in the diagram`, `feat: divide a wall along any straight outline from the inspector`.
- [ ] RED, GREEN, BLUE

---

## Part E: ceilings

After Part E a user puts two finishes on one ceiling and carries a wall color onto it.

### Cycle 13: The parts of a ceiling cover it in plan

- **Behavior:** decisions 3 to 5 for `ceiling-band`, `ceiling-side`, and `ceiling-outline`.
- **Kind:** red-green-blue. Hard (geometry).
- **Test files:** `core/scene/finish-region-ceiling-covers.test.ts` (new).
- **Public signatures** (new, exported from `core/index.ts`):

  ```ts
  export interface CeilingCovers {
    /** The id of the room in the plan geometry. */
    roomId: string
    /** Topmost first. Convex pieces in plan millimeters, clipped to the room. */
    covers: readonly { surface: SurfaceRef; pieces: readonly (readonly Point[])[] }[]
  }
  export function ceilingCovers(input: FinishRegionInput): CeilingCovers[]
  ```

- **RED cases,** on the house with one room, whose inside is W by D as `indoorFaces` gives it:
  1. A `ceiling-band` with the run `all` and a depth of 450 covers the room less a rectangle of W minus 900 by D minus 900.
  2. In a room in the shape of an L, the border is 450 deep along every wall and around the inside corner, with no notch.
  3. A `ceiling-band` with one span of a wall covers a strip of that length and depth along it. With a span from the center minus 600 to the center plus 600 the strip is 1200 long.
  4. A `ceiling-side` with one line between the middles of two opposite walls covers half the room. Swapping the ends covers the other half.
  5. Two lines give the part to the left of both: a stripe across the room.
  6. A `ceiling-outline` with four corners, each 600 along and 600 in from a corner of the room, covers a rectangle of W minus 1200 by D minus 1200. When a wall moves out by 500, the rectangle grows by 500.
  7. A point on a wall that does not exist, or that does not face the room, gives no cover for that part.
  8. A room with a ring of walls inside it: no piece lies inside the ring.
  9. A room that is open to the sky has no cover. A region in the scope `story-exterior` with a ceiling part has none either, and `finishRegionProblems` names it.
  10. A region with a band on a wall and a `ceiling-band` on the same span gives a wall cover and a ceiling cover with the same `surface`.
- **Implementer may touch:** `core/scene/finish-region-ceiling-covers.ts` (new), `core/scene/finish-region-anchors.ts`, `core/scene/finish-region-problems.ts`, `core/index.ts`.
- **GREEN approach:** a ceiling band is, for each stretch, the rectangle of the given depth on the room's side of the face line, made longer by the depth at an end that meets an inside corner, then clipped to the room with the convex pieces of its outline. A ceiling side is the room clipped by `halfPlaneLeftOf` for each line. A point is the place along the face line, moved by `inMm` along the normal into the room.
- **Commits:** `test: cover a ceiling with a border, a side of a line, and an outline`, `feat: derive the covers of a ceiling from its finish regions`.
- [ ] RED, GREEN, BLUE

### Cycle 14: A ceiling draws its regions

- **Behavior:** decisions 6 and 9 for ceilings.
- **Kind:** red-green-blue. Standard (the cut exists).
- **Test files:** `engine/scene/room-builder-regions.test.ts` (new), `engine/scene-view/room-element-builder.test.ts`.
- **RED cases:**
  1. A room with a border region: the ceiling has a section with the region's ref and one with the ref it drew before. Their areas add up to the area of the ceiling.
  2. The `pickRef` of the region's section is the region's ref.
  3. Texture coordinates equal `planSurfaceUvs` of the positions.
  4. With no ceiling region the caps are the same as before, and the floor of the room is never cut.
  5. The room build is reused when the covers are equal by value.
- **Implementer may touch:** `engine/scene/room-builder.ts`, `engine/scene/region-ceiling-sections.ts` (new), `engine/scene-view/room-element-builder.ts`.
- **GREEN approach:** the caps are triangles in a horizontal plane. Take x and z as plan millimeters through `worldToPlan`, cut with `cutTrianglesByCovers`, and set the height back.
- **Commits:** `test: draw finish regions on a ceiling`, `feat: cut the ceiling of a room by its finish regions`.
- [ ] RED, GREEN, BLUE

### Cycle 15: Ceiling shapes in the inspector, and their outline on the plan

- **Behavior:** decisions 11 to 14 for ceilings.
- **Kind:** red-green-blue. Hard (many cases).
- **Test files:** `editor/paint/finish-area-shapes-ceiling.test.ts` (new), `editor/elements/room/room-inspector-ceiling-areas.test.tsx` (new), `editor/plan/draw-ceiling-area-outline.test.ts` (new), `editor/plan/ceiling-diagram.test.tsx` (new).
- **RED cases:**
  1. With a room selected and the surface Ceiling, "An area" offers Border, Divide the ceiling, and Panel. Border is a `ceiling-band` `all` of 450. Divide the ceiling is a `ceiling-side` between the middles of the first face of the room and the face opposite it. Panel is a `ceiling-outline` with corners 600 along and 600 in from the corners of the rectangle around the room.
  2. On a wall, "Wrap onto the ceiling" makes a band on the whole face and a `ceiling-band` of 600 on the same span. "Add a part" on an area of a wall offers it too, and the new part takes the span of the area's first part.
  3. The fields: Depth for a ceiling band; the two ends of a line with "Other side" for a ceiling side; a table of corners (wall, distance along, distance from the wall) for a ceiling outline.
  4. The area takes interior coverings and colors, and a color pick stores `finish-region:<id>`.
  5. While a ceiling area is active, the plan draws its pieces as a dashed outline in the room. No other ceiling finish is drawn on the plan (ADR-0308).
  6. The diagram shows the room in plan with the walls, and handles on the ends of a line, on the inner edge of a band, and on the corners of an outline. Keys and drags work as in cycle 11.
  7. A room that is open to the sky offers no ceiling area.
- **Implementer may touch:** `editor/paint/finish-area-shapes.ts`, `editor/plan/finish-area-fields.tsx`, `editor/plan/ceiling-diagram.tsx` (new), `editor/plan/draw-surface-paint.ts`, `editor/plan/use-surface-paint-layer.ts`, the two inspectors.
- **GREEN approach:** the ceiling diagram shares the handle code of cycle 11 and differs in its drawing. Moving a corner changes `mm` and `inMm` of the same wall; it does not choose another wall.
- **Commits:** `test: add a border, a division, and a panel to a ceiling`, `feat: divide a ceiling into areas from the inspector`.
- [ ] RED, GREEN, BLUE

---

## Part F: later additions

Each of these adds to a complete feature and gets a plan of its own. They are listed so that nothing in Parts A to E closes a door on them.

| Addition                                      | What it needs from Parts A to E                                                                          |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| The area of each finish, and the readout      | `wallFaceCovers`, `ceilingCovers`, and the face with its openings in `core/` (it is in the engine today) |
| A pattern that starts at the edge of its area | a field on the region and one more input to the texture coordinates                                      |
| Handles in the 3D view                        | the hit point of a click and a mark of the active surface in the engine, which do not exist              |
| Handles on the plan strip                     | cycle 9                                                                                                  |
| Regions on the exported plan                  | "finishes on the exported plan" for every finish first                                                   |
| Copy an area to another room                  | `addFinishRegion` with a treatment                                                                       |
| Arcs, freehand, gables, roofs, floors, coves  | a new part kind or scope, cut into convex pieces before cycle 4's function                               |

---

## Which cycles go into 0.6.0

| Cycles          | Release         | Reason                                                                                                                                                                                         |
| --------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 to 9 (A to C) | 0.6.0           | They meet "Done when" of #1790 and most of the owner's examples: bands, stripes, an accent panel, a wrap onto the next wall, brick below shingles, a cladding that turns a corner or does not. |
| 10 to 12 (D)    | 0.6.0           | The owner named a diagonal. Without the diagram a diagonal is made by typing corners, which is not "as easy as feasible".                                                                      |
| 13 to 15 (E)    | 0.6.0           | The owner named ceilings twice: two materials on a ceiling, and a color carried onto it.                                                                                                       |
| Part F          | a later release | Each is an addition. Handles in 3D and on the plan are tool work, and the tools are reworked after the interface overhaul.                                                                     |

If the release has to be cut shorter, cut after cycle 9, or after cycle 12. Each cut leaves a complete feature and needs no rework, because the file format of cycle 1 already holds every part kind.

## After the cycles

**Scene pictures** (`e2e/tests/scene-webgl`, with an invented building):

- A room with a wainscot, a frieze, and a papered field, seen into a corner.
- A wall with a door and a window crossed by a wainscot, seen from close by at the reveal.
- A diagonal accent on one wall, and a color wrapped onto the next walls and the ceiling.
- A ceiling with a border.
- A house with a brick base under shingles, at a corner and at a tee, and a two-story house at the edge between the stories.
- A base that turns one corner and stops.

Look at each picture at full size for a line along a cut. Risk 1 says what to do if one shows.

**Story pictures:** the stories of cycles 7, 8, 11, 12, and 15. Baselines come from CI.

**Browser journeys** (`e2e/tests/journeys`):

- `divide-a-wall.spec.ts`: select a room, add a wainscot, pick a color, change its height, undo twice, redo, save, reload, and find the area again.
- `clad-a-base.spec.ts`: clad a story, add a base from a wall, pick a brick, save, reload.
- Add both to the journey coverage list.

**By hand:**

- Draw a partition through a room with a wainscot, remove it again, and read what each room shows.
- Add a door under a frieze and a window in a wainscot.
- Open a plan with regions in the build of the last release and save it; open the result again in this build.
- Go through every control of an area with the keyboard only.

**Documents:** the user guide gets a page "Several finishes on one wall or ceiling" with the worked examples of the spec. `docs/specs/2026-06-10-vernacular-floor-plan-format.md` gets the record in cycle 1. The knowledge graph gets ADR-0326 as it stands, with a dated note for anything that the build changed.

**Checks:** `pnpm typecheck && pnpm lint && pnpm format:check`, the full test run, `pnpm build`, `pnpm rgb:audit`, and the journeys, as the lane brief says.

## Defaults taken

1. The interface word is "area". The record and the code say "finish region".
2. A new area has no finish. The inspector asks for one, and the first pick is its own undo step.
3. Sizes of the starting shapes: Wainscot 900, Frieze 450, Stripe 900 to 1050, Accent panel 1200 wide, wraps 600, Border 450, Panel 600 in, Base 900, Band below the top 300. All are named constants in `editor/paint/finish-area-shapes.ts`.
4. The plan shows the finish at 1200 mm above the floor.
5. A region is over a wall's own finish. `except` leaves a wall out of a band.
6. A click on a piece that an area draws targets the area at the first click.
7. A region belongs to one room or to the outside of one story. Regions for every room of a story, and across stories, wait.
8. An outline lies on one wall side. A shape that continues around a corner is a region with one part for each wall.
9. A room region offers the interior coverings on its ceiling parts too.
10. Regions do not reach into gable walls. The gable keeps its own entry.
11. The edge of a band may cut a course of a pattern. Starting a pattern at the edge of its area waits.
12. Cycles 1 to 15 go into 0.6.0, and Part F later.

## Open questions for the owner

Each has the default above, and the work goes on with it until a ruling differs.

1. The word in the interface: "Area" (default), "Region", or "Zone".
2. After a room has a wall finish, a click on one of its walls still starts on all walls of the room (default), and a wall or an area with a finish of its own starts on itself.
3. Cycles 10 to 15 (the diagonal with its diagram, and ceilings) in 0.6.0 (default), or after it.
4. The starting shapes and their sizes as in default 3, or others.

## Left out

- Everything in Part F.
- Trim at the edge of a region (a dado rail, a picture rail, a water table, corner boards). These are modeled parts of #364 and #380. A region's edges will snap to them.
- A paneled wainscot. It is a wall feature of #364.
- Cleanup of spans and paint entries of deleted walls (#1323).
- A command that splits or joins stored walls. When it comes, it rewrites the spans in the same undo step (decision 5).
- Paste that carries finishes. When it comes, regions travel with the room record.
