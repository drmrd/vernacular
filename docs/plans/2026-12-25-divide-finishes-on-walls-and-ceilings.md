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

1. `fix/cut-wall-tops-to-the-roof` (#1342), `fix/correct-walls-and-openings`, and `feat/show-pattern-swatches` (#1618, #1652): the wall builders with sloped tops (`wall-cut-top.ts`, `wall-opening-cut-top.ts`), the one outline of an opening (`wall-opening-outline.ts`), the buried ends of thin walls, and the swatches.
2. `feat/finish-one-room` (#1560), then `feat/give-a-room-its-own-finish` (#1561): `room-floor`, `room-ceiling`, the room record rules (`ensureRoomRecord`, `dropUnusedRoomRecord`, `mayRemoveEmptyRoomRecord`), and "Applies to" with "Surface" in the room section (ADR-0298, ADR-0308).
3. `feat/draw-the-outdoor-faces-of-a-wall` (#1407, #1788): `outdoorFaces`, `outdoorFaceDrawList`, `surfaceDrawnAs` over a list, `pickRef` on a section, `withOutdoorFaces`.
4. `feat/clad-an-exterior-wall` (#1408, #1412), `feat/draw-cladding-on-the-plan` (#1409), and `feat/add-brick-bonds` (#1410): `patternFamilyFor(surface)`, the claddings, `CladdingValues`, "Applies to" of the wall section, `PaintTargetScene`, `setSurfaceEntries`, and the strip on the plan with `wallFaceFinish` and `markOf` (ADR-0315).
5. `feat/finish-interior-walls` (#378): `room-walls`, `story-walls`, `indoorFaces`, `drawnIndoorFaces`, the interior coverings, the place of a click (`ScenePick.point`), and the wall inspector that starts on the walls of the room, with "Applies to" built as a list of options (cycles 9 and 10 of `docs/plans/2026-12-24-finish-interior-walls-gables-and-trim.md`).
6. This work.

What each group of cycles needs:

| Cycles              | Needs                                              |
| ------------------- | -------------------------------------------------- |
| 1, 2, 4             | step 2 only (the room record rules)                |
| 3, 3b, 10, 13       | steps 3 and 5 (`outdoorFaces`, `indoorFaces`)      |
| 5, 5b, 6, 14        | steps 1, 3, and 5, and cycles 3 and 4              |
| 7, 8, 8b, 9, 12, 15 | steps 2, 4, and 5                                  |
| 11                  | nothing but cycle 3 (it is a component with props) |

So cycles 1, 2, and 4 can start while steps 3 to 5 are in review.

Both this branch and `feat/finish-interior-walls` changed `docs/specs/2026-06-29-finishes-system.md`: the status lines, the line "Architecture decisions", and the interior section. At the merge the interior section keeps the text of `feat/finish-interior-walls`, because that work describes the interior walls in full, and it keeps the sentence of this branch that points to "Finish regions". The section "Finish regions" is on this branch only. Both records stay in the line of decisions.

**Check before the first cycle.** The names below follow the plans and the code of the branches above as they stood on 2026-12-25. Compare the signatures with the group branch and correct this file in a `docs:` commit before the test author starts.

## Facts this plan rests on (checked in the code, 2026-12-25)

- `SurfaceRef`, `surfaceKey`, and `surfaceKeyOwnerId` are in `core/model/paint.ts`. A key is its parts joined by `:`. Nothing parses a key on load, and `project.paint` is a map from any string, so an older build keeps an entry under a key it does not know.
- `floorImagesOf` (`engine/scene-view/floor-build.ts`) keeps the images of a floor by the owner id of each key. A region's key must have an owner that the floor build counts, or an image finish on a region is dropped.
- One wall is drawn as one mesh for each edge between junctions. A face of that mesh is a section of triangles: a quad from `wallPrismSections` (`engine/scene/wall-prism.ts`), or the triangles of `openingPieceSections` (`engine/scene/wall-builder.ts`), which are cut around the openings with `THREE.ShapeUtils.triangulateShape`. `EdgeFrame` is private to `wall-builder.ts`.
- `withOutdoorFaces` (`engine/scene/outdoor-wall-sections.ts`) sets `ref` to the surface a face draws and `pickRef` to the whole side. It decides for the middle of the piece. Reveals, caps, ends, and fills at junctions carry no ref.
- `withWallFaceUvs` (`engine/scene/surface-uvs.ts`) computes texture coordinates from world positions, after the sections are made. It reads the side of the wall from `section.pickRef ?? section.ref` and returns a section with any other ref unchanged. A section whose `ref` and `pickRef` are both a region would get no coordinates, and its pattern would not draw. Cycle 5 gives a section the wall face it lies on.
- The long faces of a wall mesh do not start and end at the junctions. `WallNetwork.footprints` holds the mitered corners of each edge, in edge order: `aPlus` and `bPlus` on the left of the edge, `aMinus` and `bMinus` on its right. At a right corner of two walls of 100 mm the inner face starts 50 mm after the junction and the outer face 50 mm before it. `outdoorFaces` and `indoorFaces` give distances between junctions, so they do not say what a person sees of a face.
- The band of host wall over a bay is one prism. Its sections are made from height 0 and raised by `headHeight` at once, before the finishes and the region cuts (`raisedSections` in `engine/scene/wall-head-band.ts`), so their positions are heights above the floor.
- `wallHeight` of a wall node is the default ceiling height of its story, whatever a room record says. `PlanRoom.ceilingHeight` is the override of a room, and it moves the ceiling cap only.
- The 3D view gets its data by name: `SceneViewInput` (`engine/scene-view/scene-view.ts`), `reconcile(graph, paint, models)`, the freshness check of a floor build, and `useFramedScene` with `useProjectPaint` in the bridge. A new field of the project that is not passed through all of them changes nothing on screen until the next change of the paint.
- `paint/assign` stores a treatment under any key. It does not ask whether the surface exists.
- The loader of a newer revision tolerates unknown keys. It does not tolerate an unknown value of a tag: a union member it does not know fails, and the file does not open (ADR-0178).
- `scripts/schema/build-known-keys.mjs` refuses an inline object in an array or a field, and an array of arrays. Every nested object of a stored record has a named, exported type.
- The keys Delete, Backspace, and Escape are bound on the window. `ownsKeystroke` (`editor/plan/keyboard-guard.ts`) leaves a button only the arrows, Home, and End, and leaves an SVG element nothing. Delete on a focused handle would delete the selected wall.
- The reuse check of the wall builder (`isReusable`, `engine/scene-view/wall-element-builder.ts`) compares the walls, the openings, the materials, and the outdoor faces of a floor. The builder then reuses the wall group of the floor or builds all of it again: it has no reuse for one wall.
- Ceilings are flat caps at the ceiling height, made by `regionCaps` in `engine/scene/room-builder.ts` with `withPlanUvs(..., 'down', placement)`. A room that is open to the sky has none.
- `core/geometry/` has what the cutting needs and no more: `convex-clip.ts` (`HalfPlane`, `halfPlaneLeftOf`, `signedDistance`), `convex-parts.ts` (`convexParts`), `convex-subtract.ts`, `region-difference.ts` (`PlanRegion`, `subtractFootprints`, `regionsArea`), `polygon.ts` (`polygonArea`, `pointInPolygon`), and `tolerance.ts`. There is no clipping library, and none is added.
- A `Wall` has no height of its own. A `Floor` has `elevation` and `defaultCeilingHeight`, and a room record can override `ceilingHeight`.
- No command removes a room record by name. A record goes when its last field or finish goes (`room-commands.ts`, `room-finish-record.ts`), by the one test `mayRemoveEmptyRoomRecord`. Removing a story leaves its records in the file.
- No transform command touches `roomRecords`, and a pasted wall has a new id and no paint (`pasteEntities`). No command splits or joins stored walls.
- `pick` returns `{ element, surface }`, where `surface` is `section.pickRef ?? section.ref` (`engine/scene/pick-scene.ts`, `bridge/react/scene-selection.tsx`). A cell of a region therefore needs the right `pickRef`, and its wall face apart from it for the texture.
- The plan asks `wallFaceFinish` (`editor/plan/wall-face-finish.ts`, #1409) for the finish at a distance along a side, and `markOf` (`editor/plan/marked-faces.ts`) for the stretches of the active surface. Neither has a height today.
- `CURRENT_SCHEMA_REVISION` is in `core/model/factories.ts`. Other branches raise it too, so the number is taken at the merge (see cycle 1).
- Only the plan is exported (`core/export/svg/`), and it draws no finish. No code computes the area of a finish.

## Risks

1. **Hairlines.** A cut adds vertices on edges that a neighbor does not have: a cap, a reveal, the face of the next wall at a corner. The pieces are collinear, so any gap is a rounding artifact of the rasterizer, but this project has seen such artifacts. Cycle 4 gives both triangles at an edge the same cut vertex. The scene pictures look at a corner and at a reveal from close by. If a line shows, cut the edge of the neighbor at the same points; do not move a surface.
2. **Fills at junctions have no ref.** A band that turns a corner may show a sliver in the neutral color where two walls meet. Look at the picture after cycle 5. If it shows, report it; the fix belongs to the piece that draws the fill and is not part of a cycle here.
3. **Two builders, one frame.** A quad from `wallPrismSections` and the triangles of `openingPieceSections` must give the same face coordinates as `distanceAlongWall` and the floor level. Cycle 5 tests both kinds of face.
4. **Cost.** The covers are derived once for a floor and memoized on the plan geometry, the regions, and the paint keys of the regions. Only faces with a cover are cut. Cycle 5 has a case for a plan with no region.
5. **The schema revision.** The room finishes, the porch materials, and the stone sills each name revision 7 today, and the claddings, the brick sizes, and the interior walls each take the next one. Follow the rule of cycle 1 and do not edit a schema folder that is on `main`.
6. **The paint target.** `paintTargetFor` is rewritten by #1412, by the porch branch, and by cycle 9 of the interior plan. Cycle 8 here adds one rule to the result of those. Read the merged function first.
7. **A split room.** A region follows its room record, and the record binds to one of two rooms after a partition is drawn. The other room starts bare. That is the rule of ADR-0203 for every room property, and the journey by hand checks that it reads sensibly.
8. **An older build.** The last release keeps the regions of a file. If its user clears the last field of a room there, that build removes the room record, because it knows nothing of regions, and the regions of that record name nothing from then on. They stay in the file and draw nothing. This is the same loss as for the finishes of a room (ADR-0298) and is accepted.
9. **The diagram.** Cycle 11 is the largest piece of new interface. It is a component with props and no session, so it can be built and reviewed alone, and groups A to C do not wait for it.

## Review Focus

1. No region is ever a second surface in front of a wall or a ceiling (cycles 5, 6, 14).
2. A plan with no region stores nothing new and builds the same meshes (cycles 1, 5, 14).
3. A region never shows on the far side of a wall, in the next room, indoors from outdoors, or outdoors from indoors (cycles 3, 13).
4. Nothing stored is deleted because a wall or a room is missing at the moment (cycles 2, 3).
5. Removing a region or its story leaves no paint entry behind, in one undo step, and no entry is ever stored for a region that is not there (cycle 2).
6. Every cut vertex lies on the edge it cuts, and both cells at an edge share it (cycles 4, 5). A band reaches the visible end of a face at every corner, with no strip left over (cycles 3, 6).
7. A pattern draws on a region, and it does not shift when its face is cut (cycles 5, 14).
8. "An area" is the last option, and the first two options behave as before (cycles 7, 8).
9. The first region of a room makes its record, and the faces of every other room draw what they drew before (cycles 2, 5b).
10. A change of a region alone, and its undo, reach the 3D view and the plan (cycles 5b, 9).
11. After an undo that takes a region away, no control and no library choice writes to it (cycles 2, 7).
12. A region offers interior coverings in a room and claddings outdoors, with the second color and the size (cycles 7, 8).

---

## Part A: the record, the covers, and the cut (core)

After Part A a plan with regions loads, saves, and is tested without a view.

### Cycle 1: A finish region is stored and has an address in the paint

- **Behavior:** decisions 1 to 3, and the file format of decision 10.
- **Kind:** red-green-blue. Standard (model and schema).
- **Test files:** `core/model/finish-regions.test.ts` (new), `core/model/paint.test.ts`, `core/format/codec/encode-document-finish-regions.test.ts` (new), `tests/format/finish-regions-field.test.ts` (new), `tests/format/schema-drift.test.ts`, and the tables of project parts in `core/commands/changes-between-parts.test.ts`, `core/commands/changes-between-equal-content.test.ts`, and `core/commands/change-set.test.ts`.
- **Public signatures** (new, exported from `core/index.ts`): the types of the block "What a finish region is" in the spec, with the same names, because the schema generator refuses an inline object, and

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
  2. `finishRegionsOfRoom` and `finishRegionsOfStoryExterior` give the regions of the scope in list order, and an empty list when the field is absent.
  3. The revision of this build is the next free one. Its published schema equals that of the revision before it in all but the revision number, the `$id`, the description of `paint`, and the new field `finishRegions` with its definitions.
  4. A document with one region of each part kind, with each anchor (`start`, `end`, `center`, `bottom`, `top`, and the center of a height), and a paint entry under its key survives a save and a reload. So does an anchor with `mm` below zero, such as a span from the center minus 600: the schema sets no lowest value on a distance. A region whose room record is missing is kept. A region with no paint entry is kept.
  5. A document of the revision before opens with no repair and has no `finishRegions` field after a save.
  6. An unknown key beside the known ones of a region, a part, a span, a corner, a line, or a point: with a higher revision number the document loads and a save keeps the key. A part of an unknown kind fails validation at every revision, as every union of the format does. The `tiled-image` finish set the precedent (ADR-0178, note of 2026-12-06): a later part kind raises the revision, and a build without it does not open a file that uses it.
  7. A build of the revision before keeps the list and the paint entries: with `finishRegions` taken out of the schema and the table of known keys, a load and a save give both back.
  8. Clearing `name` of a region and saving removes the key from the file (the table of known keys).
- **The number:** use one more than `CURRENT_SCHEMA_REVISION` on the group branch. If that revision is not yet on `main`, it is not published: extend its text and raise nothing, and case 3 compares with the last revision on `main`. The number stands in four places only: `CURRENT_SCHEMA_REVISION`, the reminder case of `tests/format/schema-drift.test.ts`, the new folder below `schema/19/`, and one sentence of `schema/README.md`. Never edit a folder that is on `main`.
- **Sweeps and fixtures in the same step:** every `switch` over `SurfaceRef['kind']` that the type checker reports; one probed region with a part of each kind in `core/commands/testing/extensions-fixture.ts`; the generated `core/model/known-keys.json` with its tests in `tests/format/known-keys*.test.ts`; the list of files in `tests/format/version-fixture-coverage.ts`, if it asks for one of the new revision; a row for `finishRegions` in each table over `ProjectPart`, because `ProjectPart` in `core/commands/change-set.ts` is every key of `Project` but `floors`, `stairs`, and `chimneys`, so the new field is a part with no change of product code and the two tables of type `Record<ProjectPart, ...>` do not compile without the row. The list is a part whose change is reported: `changesBetween` lists `finishRegions` when a region is added, removed, changed at any depth, or moved in the list, and lists nothing for an equal copy.
- **Implementer may touch:** `core/model/finish-regions.ts` (new), `core/model/types.ts`, `core/model/paint.ts`, `core/model/factories.ts`, `core/model/known-keys.json` and the other generated files (by the generator), the new schema folder, `schema/README.md`, `docs/specs/2026-06-10-vernacular-floor-plan-format.md` (a section for the record), `core/index.ts`.
- **GREEN approach:** follow the commit `feat: publish schema version 19 revision 7 with a room's own floor and ceiling finish` step by step, with `pnpm schema:generate`. `scope` of the ref is left out of the key the way `floorId` is left out of the key of a room surface. `patternFamilyFor` gives no family for the new ref yet: cycle 7 adds the row, because the interior coverings and the claddings come with steps 4 and 5.
- **Commits:** `test: store a finish region and reload it`, `test: list the finish regions among the changed parts of a project`, `feat: store finish regions and give each a paint address`.
- [ ] RED, GREEN, BLUE

### Cycle 2: Commands add, change, reorder, and remove a region

- **Behavior:** the commands of decision 10, with the record rule of decision 2 and the removals of decision 5.
- **Kind:** red-green-blue. Hard (record rules, storage).
- **Test files:** `core/commands/handlers/finish-region-commands.test.ts` (new), `core/commands/handlers/empty-room-record.test.ts` (new), `core/commands/handlers/paint-commands.test.ts`, `core/commands/project-command-map-finishes-and-site.test.ts`.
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
  5. `removeFinishRegion` removes the region and its paint entry in one step. When it was the only thing the room record held, the record goes too, as it does with the last finish of a room. A record with a name or another finish stays, and so does a record whose room would take the record of a room that merged into it.
  6. Clearing the name, or the last finish, of a room whose record has a region keeps the record. Removing one of two regions keeps it too.
  7. `reorderFinishRegion` moves a region among those of its scope and leaves the order of every other scope as it was.
  8. Removing a story removes its exterior regions, the regions of its room records, and their paint entries, and undo brings all back. Adding a story copies no region.
  9. `paint/assign` on the key of a region that does not exist changes nothing and leaves no history entry: assign after the undo of an add, and assign after a removal. `paint/assign` on any other key works as before, also on a wall that does not exist.
  10. Deleting a wall that a span names changes no region and no entry.
  11. `paint/assign` and `paint/clear` on the ref of a stored region work as on any surface. `paintableSurfaces` stays as it is: it takes one `Floor`, so it cannot see the regions of the project, it lists whole-face refs by contract, and nothing outside its own tests reads it.
  12. Each of the four commands has a sample and a row in the command map.
  13. A command of today that has nothing to do with regions keeps the list the same object, so the views do not build again.
- **Sweeps and fixtures in the same step:** the samples file; the list and the interface `Returned` in the command map test; `REMOVED_OBJECTS` in `core/commands/testing/command-removals.ts`, with the probed region and its nested objects for `finish-region/remove` and for the removal of the upper floor; tests of `removeFloorHandler` that list what a removed story takes with it.
- **Implementer may touch:** `core/commands/handlers/finish-region-commands.ts` (new), `core/commands/handlers/empty-room-record.ts`, `core/commands/handlers/paint-commands.ts`, `core/commands/handlers/project-command-handlers.ts` (the handler that removes a floor), `core/commands/handlers/register-all-project-commands.ts`, `core/commands/project-command-map.ts`, `core/index.ts`.
- **GREEN approach:** `addFinishRegion` builds its target with `roomTarget`, and the handler calls `ensureRoomRecord` as the first finish of a room does, then stores the region with the scope `{ kind: 'room', roomRecordId }`. `mayRemoveEmptyRoomRecord` gets the whole project already: let it also ask `finishRegionsOfRoom`, and leave `roomRecordHasFinish(paint, recordId)` as it is. Keep one helper that removes a set of regions with their paint keys (`remove-paint-keys.ts` has the second half), and call it from the two places that remove regions, `finish-region/remove` and the removal of a story. `removeFloorHandler` leaves room records in the file today. Take the regions of those whose `floorId` is the story, and leave the records. The cladding work edits the same handler for the entry of the story, so keep both.
- **Commits:** `test: add, change, reorder, and remove a finish region`, `feat: add commands for finish regions`.
- [ ] RED, GREEN, BLUE

### Cycle 2c: A file that repeats a region id gives the repeat its own id

- **Behavior:** the format specification says that region ids are unique in a project, but nothing makes them so. Two cases go wrong today. A file has a region `a` outside a story and a region `a` in a room: "Remove area" on one removes both, with their finish. Two floors each have a region `a`: removing one floor takes the finish of the other.
- **Kind:** red-green-blue. Hard (stored data).
- **Rule:** the first region in reading order keeps its id. Each repeat gets a free id when the file is read. Its finish goes with it, the order of the regions stays, and the same file gives the same ids on each read. A file without a repeat comes back unchanged.
- **Places:** `core/format/codec/` beside the repair of repeated floor ids, and `core/commands/handlers/finish-region-commands.ts`.
- **RED cases:** the two cases above, for the remove command and for removing a floor; three regions with one id; a new id that must not meet an id that a later region has; a region that repeats inside a floor whose own id repeats; a second read of the saved project changes nothing.
- **With it:** save the repaired project of a repeated floor id and read it again (`decode-document-shared-floor-id-finish-regions.test.ts`). Build `REGION_PAINT_KEYS` in `core/format/codec/painted-ids.ts` with `satisfies`, so that a new kind of region ref cannot be left out. In a `docs:` commit, ADR-0326 states this rule, and ADR-0190 names the one case where the look also changes for regions: all walls of the upper floor were redrawn under new ids, and a room record names only walls of the ground floor.

### Cycle 3: A band covers the faces of its scope

- **Behavior:** decisions 2 to 6, for the part kind `band`. A cover reaches as far as a person sees the face.
- **Kind:** red-green-blue. Hard (geometry).
- **Test files:** `core/scene/finish-region-covers.test.ts` (new), `core/scene/finish-region-anchors.test.ts` (new), `core/scene/finish-region-problems.test.ts` (new).
- **Public signatures** (new, exported from `core/index.ts`):

  ```ts
  /**
   * A polygon in face millimeters: x along the wall from its start, y above the floor level of the
   * story. At an outer corner x runs a little below 0 or past the length of the wall.
   */
  export type FacePolygon = readonly Point[]
  export interface FaceCover {
    /** The `finish-region` ref whose entry the cover draws. */
    surface: SurfaceRef
    /** Convex pieces, clipped to the visible stretches of the face in the scope. */
    pieces: readonly FacePolygon[]
  }
  export interface WallFaceCovers {
    wallId: string
    side: 'left' | 'right'
    /** Topmost first. Only regions that have a paint entry. */
    covers: readonly FaceCover[]
  }
  export interface FinishRegionInput {
    /** Its rooms name their record and, when they override it, their ceiling height. */
    geometry: FloorPlanGeometry
    /** The height of the walls of the story, before a roof cuts them. */
    wallTopMm: number
    regions: readonly FinishRegion[] | undefined
    paint: Project['paint']
  }
  export function wallFaceCovers(input: FinishRegionInput): WallFaceCovers[]
  /** The pieces of one region on each wall side, with a paint entry or without one. */
  export function finishRegionFaces(
    input: FinishRegionInput,
    regionId: string,
  ): { wallId: string; side: 'left' | 'right'; pieces: readonly FacePolygon[] }[]
  /** The visible extent of a wall side in a scope, or undefined when the side does not face it. */
  export function faceExtent(
    input: FinishRegionInput,
    scope: FinishRegionScope,
    face: WallFaceId,
  ): { fromMm: number; toMm: number; bottomMm: number; topMm: number } | undefined

  // core/scene/finish-region-problems.ts
  export interface FinishRegionProblem {
    regionId: string
    partIndex: number
    /** Cycles 10 and 13 add the problems of an outline and of a ceiling part. */
    problem: 'wall-not-in-scope'
  }
  export function finishRegionProblems(input: FinishRegionInput): FinishRegionProblem[]
  ```

- **RED cases,** on the house of `core/scene/outdoor-faces.test.ts` (walls 100 mm thick on center lines of 6000 by 4000 mm, drawn counterclockwise) with the partition from (3000, 0) to (3000, 4000) and a ceiling of 2400 mm. Write the expected numbers out. The rooms, the regions, and the paint come from a real project through `deriveSceneGraph`:
  1. The extents of `south`: on the left 50 to 2950 for the left room and 3050 to 5950 for the right one, and on the right -50 to 6050 for the outside. With `south` 300 mm thick, the extent of `west` toward its room, drawn from north to south, runs from 50 to 3850. With `south` drawn the other way, the same numbers count from its new start on side `right`.
  2. A band `all` from the bottom 0 to the bottom 900 in the left room, with a paint entry: one cover on every face toward the left room, each over the whole extent and from 0 to 900. No cover on a face toward the right room and none on an outdoor face.
  3. The same region with no paint entry gives no cover. `finishRegionFaces` gives the same pieces with the entry and without it.
  4. `except` with one face leaves that face out.
  5. A run `faces` with one span and no ends covers the whole extent of that side in the scope, and nothing of the stretch of the same side that faces the other room.
  6. A span from the center minus 600 to the center plus 600 is 1200 wide and centered in the visible extent. After the wall is made longer it is still centered.
  7. A span from the start to 450 from the start shows 450 mm of the face beside an inside corner, and the same beside an outer corner. A span to 600 from the end stays at the end when the start of the wall moves.
  8. A band from the top 450 to the top 0 runs from 1950 to 2400. In a room with a ceiling height of 2200 it runs from 1750 to 2200. With a room ceiling of 2700 it stays at 1950 to 2400, because the walls are 2400 high. The wainscot of case 2 stays at 0 to 900 in all three.
  9. A stripe from the center minus 150 to the center plus 150 in height runs from 1050 to 1350, and from 950 to 1250 with the ceiling at 2200.
  10. A band whose top is not above its bottom, and a span whose end is not after its start, give no cover. A height above the top is cut at the top.
  11. A span on a wall that does not exist, and a span on a side that does not face the scope, are skipped, and the other spans of the part still cover. `finishRegionProblems` gives one `wall-not-in-scope` for the part. An `except` that names a missing wall is no problem.
  12. A region whose room record binds to no room gives no cover. After the partition is removed, the merged room shows the regions of the record that holds it.
  13. Two regions that overlap on one face are both listed, the later one in the project first.
  14. A scope `story-exterior` with a band `all` from 0 to 900 covers every outdoor face of the story to its visible ends and no face toward a room. With a courtyard, the faces toward the courtyard are covered.
  15. A garden wall that joins the outer face of `south` at (3000, 0) splits that face: two pieces on `south` right, -50 to 2950 and 3050 to 6050, and one extent of -50 to 6050. A free end of a wall ends at its own end.
  16. On `houseFloor([southBay()])`, a band `all` in the room covers the inner side of each facet, `south` left beside the bay, and both sides of the open stretch from 2800 to 5200, where only the band of wall over the bay has a mesh. The extent of `south` left is one, from corner to corner.
- **Implementer may touch:** `core/scene/finish-region-covers.ts` (new), `core/scene/finish-region-anchors.ts` (new), `core/scene/finish-region-problems.ts` (new), one new module for the visible ends of a stretch, `core/index.ts`.
- **GREEN approach:** resolve each scope to its stretches once (`indoorFaces` whose room has the record id, or `outdoorFaces`). The visible ends of a stretch come from the footprints of the first and the last edge in it: the corners `aPlus` and `bPlus` for the left of the edge, `aMinus` and `bMinus` for its right, each as a distance along the wall. An edge can run against its wall, as `endCorners` of `engine/scene/wall-head-band.ts` shows. An open stretch has no edge, so its ends are its own distances. Where another wall meets this side, the two stretches beside it end at its two faces, so clip to each edge and not to the joined stretch. Take the extent as the hull of the stretches of a side, resolve the along and height refs against it, and clip the rectangle. The top is the lower of `PlanRoom.ceilingHeight` and `wallTopMm`; outdoors it is `wallTopMm`, which both callers read with `wallHeight` or `Floor.defaultCeilingHeight`. Keep the resolution of anchors apart from the clipping, because cycle 13 uses the first alone.
- **Commits:** `test: cover the faces of a room or a story with a band`, `feat: derive the covers of a wall face from its finish regions`.
- [ ] RED, GREEN, BLUE

### Cycle 3b: The faces of a scope come in order around it

- **Behavior:** the order that the shapes of one wall, the list "Chosen walls", and "Next wall" need. `indoorFaces` and `outdoorFaces` come in the order of the walls in the file.
- **Kind:** red-green-blue. Hard (geometry).
- **Test files:** `core/scene/scope-faces.test.ts` (new).
- **Public signatures** (new, exported from `core/index.ts`):

  ```ts
  /** One wall side of a scope, with the side that a person comes to next at each of its ends. */
  export interface ScopeFace {
    face: WallFaceId
    /** At the start of the wall. Absent at a free end, and where no face of the scope meets it. */
    atStart?: FaceNeighbor
    /** At the end of the wall. */
    atEnd?: FaceNeighbor
  }
  /** Not exported. */
  interface FaceNeighbor {
    face: WallFaceId
    /**
     * The end of the neighbor that meets this side. Absent when the neighbor is met between its
     * own ends, as where a stub or a garden wall joins it, or a bay opens from it.
     */
    end?: 'start' | 'end'
  }
  /** Each wall side of the scope once, in order around it. */
  export function scopeFaces(input: FinishRegionInput, scope: FinishRegionScope): ScopeFace[]
  ```

- **RED cases:**
  1. The left room of the partitioned house: `south`, the partition, `north`, `west`, in that order and starting with the first wall of the file, with each neighbor at the right end. The same with one wall drawn the other way: its two neighbors change places.
  2. A room in the shape of an L: six faces in order, with the neighbors at the inside corner of the outline as well.
  3. The outdoor faces of the house go around the other way for a person who stands outside, and `south` right has its neighbors `west` and `east`.
  4. A side that a partition splits is listed once, and its neighbors are those at the ends of its extent.
  5. A free-standing wall in the room: both sides after the walls around the room, with no neighbor. The same for a stub, which has one at the end that joins a wall. The walls of a ring inside the room come after the walls around it.
  6. On `houseFloor([southBay()])`: `south` left once, the facets between their neighbors, and the side of `south` toward the bay last, with no neighbor.
  7. A garden wall that joins the house: no face of another story, each face once.
  8. On `houseFloor([southBay()])` with a partition that meets `south` at one end of the bay: `south` left has the partition as its neighbor at that end, not the first facet. With a partition at each end, the bay is as wide as its room, and `south` left still stands between the two partitions, with both as neighbors.
  9. A neighbor that is met between its own ends (by a stub, a garden wall, or the first and last facet of a bay) is named with no `end`.
- **Implementer may touch:** `core/scene/scope-faces.ts` (new), `core/index.ts`.
- **GREEN approach:** at the junction where an extent ends, the neighbor is the face of the scope on the next edge around that junction, on the side toward which the face looks. Follow the neighbors from the first face of the file until the walk comes back, then start again from the first face not yet listed, and put faces with no neighbor last. The passages along a face are its own edges and those of the facets whose `NetworkWall.hostWallId` is this wall, on the same side; the first and the last of them give its two neighbors and its place in the list. A neighbor gets an `end` only when the passage that meets this side is the outermost one of its own face at that end.
- **Commits:** `test: list the wall faces of a room or a story in order around it`, `feat: list the wall faces of a room or a story in order around it`.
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
  7. A vertex made by a cut lies on the segment it cut, within `LENGTH_TOLERANCE_MM` of `core/geometry/tolerance.ts`, and the two cells at the cut have the same point, bit for bit. So do two input triangles that share the edge, when one of them lists it the other way round.
  8. Every result triangle turns the same way as the triangle it came from. The total area equals that of the input to one square millimeter for the whole face, and no cell is left out.
  9. A face with a door, given as the triangles around a hole from 1000 to 1900 and 0 to 2100, with the band of case 2: the area of the band's cells is 4000 times 900 less 900 times 900.
  10. A cover edge that runs along an edge of a triangle, or within the tolerance of it, adds no vertex and no triangle.
  11. A cover line that passes a vertex shared by two triangles within the tolerance: both take the vertex as on the line, and case 6 holds.
  12. A curved head: the triangles around a segmental and a pointed opening as `openingPieceSections` makes them, written out as literals with 24 points on the curve, with a band whose edge crosses the curve. Cases 6 to 8 hold, though some input triangles are thin.
  13. A face with a door and a window, a wainscot, a frieze, and a diagonal gives fewer than 200 triangles. This holds the cost.
- **Implementer may touch:** `core/geometry/cut-by-covers.ts` (new), `core/index.ts`.
- **GREEN approach:** collect the boundary lines of every cover piece once, and drop those that are the same line within the tolerance. For each line, give each vertex one of three places with `signedDistance` and the tolerance: left, right, or on it. The place depends on the vertex and the line alone, so two triangles that share an edge decide alike. Cut only an edge with one end left and the other right, and compute the cut from its two ends in a fixed order (by x, then by y), so both get the same number. Apply every line to every polygon, in one order, and turn the polygons into triangles only at the end. Because each line crosses the whole face, a cell has no vertex in the middle of a side, and a fan from its first corner is enough. Then test the center of each cell against the covers in order with `pointInPolygon`. Never drop a cell for being small: a cell left out is a hole.
- **Commits:** `test: cut the triangles of a face by the covers on it`, `feat: cut triangles by covers into cells that share their corners`.
- [ ] RED, GREEN, BLUE

---

## Part B: the 3D view

After Part B a file with a wainscot or a brick base draws it.

### Cycle 5: A wall in a room draws the regions on its faces

- **Behavior:** decisions 6, 8, and 9 for faces toward a room.
- **Kind:** red-green-blue. Hard (engine geometry).
- **Test files:** `engine/scene/region-wall-sections.test.ts` (new), `engine/scene/wall-builder-regions.test.ts` (new), `engine/scene/surface-uvs.test.ts`.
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

  // engine/scene/geometry-utils.ts: GeometrySection gains
  /** The side of the wall the section lies on, when neither `pickRef` nor `ref` names it. */
  face?: Extract<SurfaceRef, { kind: 'wall-face' }>
  ```

- **RED cases,** on the partitioned house with a wainscot of 900 mm in the left room over the walls of the room in a paper:
  1. The piece of `south` along the left room has two sections on its left face. One has the region's ref, and its triangles lie between 0 and 900 above the floor. The other has the ref the face drew before. The piece along the right room has one section, as before.
  2. The `pickRef` of the region's section is the region's ref, and its `face` is the whole side of the wall. The other section keeps its `pickRef` and has no `face`.
  3. The areas of the two sections add up to the area of the face before the cut.
  4. With a door in the wall, the band is cut at the sides of the door, and the sections of the reveal are the same as without a region.
  5. A face made by `wallPrismSections` and a face made by `openingPieceSections` both cut at 900 mm above the floor, on a story with an elevation of 3000 as well.
  6. With a pattern on the region, and again with an image, the texture coordinates of every vertex of the region's section equal `wallFaceUvs` of its position with the normal of its side. The same for the section beside it. A section of a region with no `face` has no coordinates, so this case fails without the field.
  7. With no region, `buildFloorWalls` gives the same positions and sections as before, and `withFinishRegions` returns the array it was given.
  8. A wall whose top slopes under a roof (`wall-cut-top.ts`), with and without a window: a band from the bottom 900 to the top 0 ends at the slope, and the areas add up as in case 3.
  9. At an outside corner and at an inside corner, the band reaches the last vertex of the face: no triangle of the other section lies below 900.
  10. A region over a wall with a finish of its own: the band draws the region and the rest draws the wall's own finish.
- **Sweeps and fixtures in the same step:** none. `regions` and `face` are optional.
- **Implementer may touch:** `engine/scene/region-wall-sections.ts` (new), `engine/scene/wall-builder.ts`, `engine/scene/wall-cut-top.ts` and `engine/scene/wall-opening-cut-top.ts` (the call of the join only), `engine/scene/outdoor-wall-sections.ts` and the indoor module that #378 made beside it, `engine/scene/surface-uvs.ts`, `engine/scene/geometry-utils.ts`.
- **GREEN approach:** run after the step that sets `ref` and `pickRef` for indoor and outdoor faces and before `withWallFaceUvs`. For a face section with covers: turn each vertex into face millimeters with `distanceAlongWall` and the height above the floor, call `cutTrianglesByCovers`, and map each result point back with the affine map of the face (its origin and its two axes in world space, read from three vertices of the section). Ask only the covers that reach the stretch of the piece, so a far window costs nothing. One section for each group; the group with no cover keeps `ref` and `pickRef`. `withWallFaceUvs` reads `section.face ?? section.pickRef ?? section.ref`. Do not set `face` on any other section, so that a plan with no region builds what it built.
- **Commits:** `test: draw a finish region on the wall faces of a room`, `feat: cut the wall faces of a room by its finish regions`.
- [ ] RED, GREEN, BLUE

### Cycle 5b: The 3D view builds again when a region changes

- **Behavior:** a change of a region reaches the view with no change of the paint, and builds again the walls of its story and nothing else.
- **Kind:** red-green-blue. Hard (reuse and freshness).
- **Test files:** `engine/scene-view/scene-view-finish-regions.test.ts` (new), `engine/scene-view/wall-element-builder.test.ts`, `engine/scene-view/floor-build-freshness.test.ts`, `engine/scene-view/floor-build.test.ts`, `bridge/react/use-framed-scene-finish-regions.test.tsx` (new), `app/harness-finish-regions.test.ts` (new).
- **Public signatures:**

  ```ts
  // engine/scene-view/scene-view.ts: SceneViewInput gains
  finishRegions?: Project['finishRegions']
  // engine/scene-view/framed-scene-reconciler.ts: FramedSceneReconciler gains, beside setSurfaceImages
  /** Sets the finish regions that later reconciles draw with. The reference counts. */
  setFinishRegions(regions: Project['finishRegions']): void
  // engine/scene-view/floor-build.ts: FloorRequest gains an optional `finishRegions`
  // engine/scene-view/element-builder.ts: the build context gains an optional `finishRegions`, beside `paint`

  // bridge/react/use-project-finish-regions.ts (new)
  /** The regions of the project, and the same empty list each time while it has none. */
  export function useProjectFinishRegions(): readonly FinishRegion[]

  // app/harness-finish-regions.ts (new): resolveHarnessFinishRegions(param) for `&regions=<name>`
  ```

- **RED cases for the view,** on one `SceneView` with graphs of a partitioned house of two stories from one `createSceneGraphDeriver`:
  1. An update with the same graph and the same paint object and a wainscot of 1000 in place of 900 moves the edge of the band.
  2. That update builds the wall group of the story again. The wall group of the other story, the rooms and the furniture of both stories, and the material providers stay the same objects.
  3. The covers are compared by value: a new list with equal regions keeps the wall group the same object. So does the name of a region.
  4. Giving the left room its first region with a finish, which also makes its record, draws the band on the faces toward the left room. The faces toward the right room have the sections that they had, by position and by ref.
  5. `floorImagesOf` keeps an image whose key is the region of a room of the floor, or of the outside of the floor, and drops the image of a region of another floor.
  6. An update with no `finishRegions` equals the scene of today.
- **RED case for the bridge,** over a session: `finish-region/update` gives another `framed`, `undo()` gives the first picture back, and a command that touches no region keeps the list the same object.
- **RED case for the harness:** each name gives regions for the invented building, with their paint, and an unknown name gives none.
- **Sweeps and fixtures in the same step:** none. `reconcile(graph, paint, models)` keeps its parameters, so none of its callers in the tests changes, and the new fields are optional.
- **Implementer may touch:** `engine/scene-view/scene-view.ts`, `engine/scene-view/framed-scene-reconciler.ts`, `engine/scene-view/floor-build.ts`, `engine/scene-view/element-builder.ts`, `engine/scene-view/wall-element-builder.ts`, `engine/testing/scene-once.ts`, `bridge/react/use-project-finish-regions.ts` (new), `bridge/react/use-framed-scene.ts`, `bridge/index.ts`, `app/harness-finish-regions.ts` (new) and the harness view that reads `paint`.
- **GREEN approach:** the regions reach the reconciler the way the images do. `setFinishRegions` keeps the list in the state of the reconciler, `updateScene` calls it beside `setSurfaceImages` and before `reconcile`, and the request of a floor build carries it. `isCachedBuildFresh` compares the list by reference, and `sharesMaterialLineage` does not look at it. So a build that is stale for the regions alone keeps its material provider and hands each builder its earlier build. The wall builder builds all walls of a floor as one group, and it reuses that group or builds it whole (`isReusable` in `wall-element-builder.ts`): add the covers of the floor to its record and compare them by value. A changed region then builds the wall group of its story again, as a moved wall does, and every other kind and every other story keeps its objects. A reuse for each wall alone would be a change of the wall builder that this plan does not need. Derive `wallFaceCovers` once for a floor build. The owner of a region's paint key is the region id, so `floorImagesOf` needs the ids of the regions whose story, or whose bound room, is on the floor.
- **Commits:** `test: build the walls again when a finish region changes`, `feat: draw a changed finish region in the 3D view`.
- [ ] RED, GREEN, BLUE

### Cycle 6: An outdoor face, a bay, and the edge between stories draw their regions

- **Behavior:** decisions 6 and 7 outdoors.
- **Kind:** red-green-blue. Standard (the cut exists).
- **Test files:** `engine/scene/region-wall-sections-outdoor.test.ts` (new), `engine/scene/room-slab-band.test.ts`, `engine/scene/wall-head-band.test.ts`, `engine/scene-view/scene-view-finish-regions.test.ts`.
- **RED cases:**
  1. A house with shingles on its story and a base region of brick to 900 mm: every outdoor face has a section with the region's ref below 900 and one with the story cladding above. A wall with a cladding of its own shows it above the base.
  2. Two regions that overlap on one face: the later one in the project draws the overlap.
  3. On a house of two stories, the edge of the floor structure under the upper story draws the region when the face above it draws the region at its lowest edge, and the story cladding when it does not.
  4. On `houseFloor([southBay()])`: the outer side of each facet is cut by the base. The band over the head of the bay draws the regions of the room on both sides, and never an exterior region. With a head at 2000 in a room of 2400, a frieze of 450 covers it whole. With a head at 1800, the frieze starts 150 above the head.
  5. A gable wall over a story with an upper band of shingles draws what it drew before.
  6. A base with the run `faces` on the front wall and 600 mm of each side wall: the front is covered over its length to both miters, each side wall for 600 mm from the visible corner, and the back not at all.
  7. At an outer corner and at a tee, no triangle of the story cladding lies below 900 mm on a face that the base covers.
  8. On one `SceneView`, an exterior region changes while the graph and the paint object stay the same: the edge of the floor structure follows the face above it.
- **Implementer may touch:** `engine/scene/region-wall-sections.ts`, `engine/scene/room-slab-band.ts`, `engine/scene/wall-head-band.ts`, `engine/scene/wall-builder.ts`, `engine/scene/room-builder.ts`, `engine/scene-view/room-element-builder.ts`, `engine/scene-view/wall-element-builder.ts`, `engine/scene-view/finish-region-covers.ts` (new).
- **GREEN approach:** the outdoor faces need no new cutting code, only the covers of the scope `story-exterior`. The edge between stories asks the covers of the face above it at height 0 and at the middle of its own piece. The head band is a piece of the host wall and goes through `withFinishRegions` with the face coordinates of the host. Its sections are raised by `headHeight` before the finishes and the cut, so the cut needs no offset for the height.
- **Covers in the view:** the room builder makes the edge between stories, and it has no `stamp`, so it keeps a room while its node and the materials are the same. A region change with the same paint object would move the band on the wall and leave the old edge below it. Find the covers once per build context and share them between the wall builder and the room builder, as `statesByContext` does in `engine/scene-view/opening-element-builder.ts`. Give the room builder a `stamp` of the exterior covers by value, so that a change of an indoor region still keeps the rooms (RED case 2 of cycle 5b).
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
    face?: WallFaceId
    /** From `scopeFaces` of cycle 3b. */
    faces: readonly ScopeFace[]
  }
  export function startingShapes(on: 'room-walls' | 'story-exterior'): StartingShape[]

  // editor/plan/finish-areas-section.tsx (new)
  export interface FinishAreasSectionProps {
    /** The areas with a part on the chosen surface, topmost first, each with its problems. */
    areas: readonly { region: FinishRegion; problems: readonly FinishRegionProblem[] }[]
    /** The walls of the scope in order, with the name each has on screen. */
    walls: readonly { face: WallFaceId; name: string }[]
    activeAreaId: string | undefined
    shapes: readonly StartingShape[]
    preferences: UnitPreferences
    words: { bottom: string; top: string } // "above the floor", "below the ceiling"
    onChoose: (id: string) => void
    onAdd: (shape: StartingShape) => void
    onUpdate: (id: string, changes: Partial<Pick<FinishRegion, 'name' | 'parts'>>) => void
    onMove: (id: string, by: 1 | -1) => void
    onRemove: (id: string) => void
    /** The pointer or the focus is on a wall of the list, or has left it. */
    onPointAtWall: (face: WallFaceId | null) => void
  }
  ```

- **RED cases for the shapes:** Wainscot is one band `all` from the bottom 0 to the bottom 900. Frieze is one band `all` from the top 450 to the top 0. Stripe is one band `all` from the bottom 900 to the bottom 1050. The sizes are named constants.
- **RED case for the family** (`core/registries/surface-patterns.test.ts`): `patternFamilyFor` gives the interior coverings for a `finish-region` ref with the scope `room`, and the claddings for `story-exterior`.
- **RED cases for the section and the inspector:**
  1. With a room selected and the surface Walls, "Applies to" reads This room, All rooms on this floor, An area, in that order. With Floor it has the first two only.
  2. "An area" with no area shows the line "An area is a part of the walls or the ceiling with its own finish, such as a wainscot, a stripe, or an accent." and the button "Add an area".
  3. "Add an area" opens a list of the shapes with their descriptions. Choosing Wainscot dispatches one `finish-region/add`. Over a session with `twoRoomProject()`, the room gets its record and the region in one undo step, the row "Wainscot" appears, is chosen, and has the focus, and it reads "no finish yet" with the line "Choose a color or a covering for this area."
  4. With the row chosen, the active surface is the region's ref. A color pick stores `finish-region:<id>`, and the group "Wall covering" lists the interior coverings. Pattern color and the size of a covering show as for a room and write the region's entry.
  5. "From" and "To" show 0 and 900 in the units of the project. Typing 1000 in "To" dispatches one `finish-region/update`. The choices beside each are "above the floor", "below the ceiling", and "from the middle", which takes a value below zero for a place under the middle. Switching "To" from "above the floor" to "below the ceiling" keeps the place: 900 above the floor in a room of 2400 becomes 1500 below the ceiling.
  6. "Walls" has "All walls" and "Chosen walls" and a checklist of the faces of the room in the order of `scopeFaces`. Each row has a name, "South wall", or "South wall 1" and "South wall 2" when two walls lie on one side of the room. A row that has the focus or the pointer lights up its stretch on the plan. Under "All walls", clearing a row stores it in `except`. Under "Chosen walls", the checked rows are stored as spans with no ends. A switch from one to the other keeps the walls that were covered, and clearing the last row is refused with the row still checked.
  7. A row can be renamed, moved up and down, and removed. Remove takes the region and its paint entry in one undo step. The first row has no "Move up" and the last no "Move down". Each button names its area, "Move Wainscot up". The focus stays on the moved row's button, or goes to its other button at an end of the list. After a removal it goes to the next row, else to the one before, else to "Add an area".
  8. Going back to "This room" makes the `room-walls` ref active and changes no region.
  9. `paintTargetForSelection`: with a region of room A active, selecting room B gives B's walls. `isSurfaceOfSelection` is true for a region of the selected room and false for a region of another room and for a region that is not in the project.
  10. Undo of the add while its row is chosen: the walls of the room are the active surface, "An area" shows its list with no row chosen and no picker, and a color pick stores nothing under the key of the region. Redo lists the row again. The same after the undo of an add on a story, and after a removal through a second view.
  11. A region whose record binds to no room is not listed for any room.
  12. Every control is reached with Tab in reading order, and the list of shapes works with the arrow keys, Enter, and Escape, which gives the focus back to "Add an area". Adding, moving, and removing an area is announced through the live region that the plan tools use. Delete on a row does not reach the plan: the selected room and its walls stay.
- **Sweeps and fixtures in the same step:** tests and stories that list the options of "Applies to" for a room; calls of `isSurfaceOfSelection` and literals of `PaintTargetScene`, if the new field is not optional; the row of the new components in `scripts/story-coverage/uncovered-components.ts`, where a story does not cover one. New stories: `NoAreaYet`, `WainscotAndFrieze`, `AreaWithChosenWalls`.
- **Implementer may touch:** `editor/paint/finish-area-shapes.ts` (new), `editor/plan/finish-areas-section.tsx` (new), `editor/plan/finish-area-fields.tsx` (new), `editor/plan/room-finish-section.tsx`, `editor/plan/use-room-finish-target.ts`, `editor/elements/room/room-inspector.tsx`, `editor/paint/entity-surface.ts`, `editor/paint/use-entity-surface-bridge.ts`, `editor/paint/pattern-picker.tsx` (the legend row of a `finish-region`), `core/registries/surface-patterns.ts` (one row).
- **GREEN approach:** the "Applies to" switch of the room section gets a third option. The section is plain props; the inspector reads the regions with `finishRegionsOfRoom` and dispatches the commands of cycle 2 with a new id from the id helper the other commands use. Converting an anchor needs the height of the scope from `faceExtent`. A wall's name is the side of the room it stands on, from `namesBySide(sides, 'wall')` (`editor/elements/compass-side-names.ts`), which names the steps of a porch today. A region ref names no room, so `isSurfaceOfSelection` and `paintTargetForSelection` find the region in the project: let `PaintTargetScene` and the third argument of `isSurfaceOfSelection` carry `finishRegions`. For case 10 follow the rule of the wall cladding plan, cycle 7, case 4: an active surface that is gone moves to the option it belonged to. The keys that the list answers stop there (`stopPropagation`), because Delete is bound on the window.
- **Commits:** `test: list the areas of a room and add a band`, `feat: add a wainscot, a frieze, or a stripe to a room as an area`.
- [ ] RED, GREEN, BLUE

### Cycle 8: A wall offers "An area", indoors and outdoors, and a click on an area targets it

- **Behavior:** decisions 12 and 13 for a selected wall, and the paint target.
- **Kind:** red-green-blue. Hard (the paint target).
- **Test files:** `editor/paint/finish-area-shapes-one-wall.test.ts` (new), `editor/elements/wall/wall-inspector-areas.test.tsx` (new), `editor/paint/entity-surface-areas.test.ts` (new), `bridge/react/scene-selection-areas.test.tsx` (new), `editor/library/use-texture-apply-areas.test.tsx` (new).
- **RED cases,** 1 to 3 for the shapes, 4 to 8 for the inspector, and 9 to 12 for the target:
  1. Accent panel on a face is one band with one span from the center minus 600 to the center plus 600, from the bottom 0 to the top 0.
  2. Wrap around the corners on a face is one band with the whole face and, for each neighbor in the room, a span of 600 measured from the end at which the neighbor meets the face. A face with no neighbor at an end, such as a free-standing wall, gets no span there. A neighbor with no `end` gets no span either: the face meets it between its own ends, so there is no end to measure from. The neighbors come from `scopeFaces`, so the first wall and the last wall of the file are neighbors too, and a wall drawn the other way round is measured from the end that meets the face.
  3. Base, Upper band, and Band below the top are bands `all` from the bottom 0 to the bottom 900, from the bottom 900 to the top 0, and from the top 300 to the top 0. Turn the corner is the wrap of case 2 on the outdoor faces of the story.
  4. A wall clicked on a face toward a room: "Applies to" reads All walls of the room, This wall, An area. "An area" lists the areas of the room of the clicked stretch, and the shapes are Wainscot, Frieze, Stripe, Accent panel, Wrap around the corners. A shape of one wall starts on the clicked face.
  5. A wall clicked on an outdoor face: "Applies to" reads This story, This wall, An area. The list holds the exterior areas of the story, the shapes are Base, Upper band, Band below the top, Turn the corner, and the pickers offer claddings with Mortar and the size. The words of the heights are "above the floor level" and "below the top of the wall".
  6. A span of a chosen wall shows "From" and "To" along the wall, each "from the left", "from the right", or "from the middle", as seen by a person who faces the wall. A person who faces the `left` side of a wall has its end on the left and its start on the right. So on a `left` side "from the left" is stored as `end`, and on a `right` side as `start`. Test both sides, and "from the middle" too: a value toward the viewer's left is stored with the other sign on a `left` side. Those words are the visible label of the field and its name for a screen reader, with the name of the wall in front: "South wall, from".
  7. With a room selected, a shape of one wall starts on the first face of the room, and a list "Wall" with the names of cycle 7 moves it to another wall. For the wraps the two neighbors move with it, each with its width. Editing the parts by hand breaks nothing: a wrap whose spans no longer fit that pattern shows the checklist of "Chosen walls" in place of "Wall". The same holds for the first area of a room that has no record yet: Accent panel and the wraps start on the first face of that room, which is found by the id of the room.
  8. A wall with nothing clicked, selected on the plan: "An area" lists the areas of the room along the first stretch of the shown side, as decision 7 of ADR-0314 rules for the walls of the room.
  9. `paintTargetFor` with a clicked `finish-region` surface gives that ref on the first click, and the inspector opens on "An area" with its row chosen. A click on the same wall above the wainscot gives the walls of the room, as cycle 9 of the interior plan rules. A second click on the same piece keeps the area.
  10. `isSurfaceOfSelection` is true for a region of a room that the selected wall faces and for an exterior region of its story, when the selected wall has an outdoor face. `paintTargetForSelection` keeps such a region when the selection changes to the same wall again, and drops it for a wall of another room.
  11. `useTextureApply` with a region active: `activeTexture` is the image of the region, and applying an image stores it under the region's key. After the undo of the add, `canApply` is false.
  12. The perceived color of a click on an area is asked for with the region's ref, the surface that was hit.
- **Sweeps and fixtures in the same step:** tests and stories that list the options of "Applies to" for a wall. New stories: `AreasOfTheRoomFromAWall`, `BaseUnderShingles`.
- **Implementer may touch:** `editor/paint/finish-area-shapes.ts`, `editor/plan/face-side-words.ts` (new, the one place that turns left and right into `start` and `end`), `editor/plan/wall-finish-section.tsx` and the modules beside it, `editor/elements/wall/wall-inspector.tsx`, `editor/paint/entity-surface.ts`, `bridge/react/scene-selection.tsx`, `editor/library/use-texture-apply.ts`.
- **GREEN approach:** pass `scopeFaces` of the room or of the story to the shapes. Add "An area" to the end of the option list that cycle 10 of the interior plan made, and mount `FinishAreasSection` of cycle 7 under it. In `paintTargetFor`, a clicked `finish-region` surface is returned before the rules for a whole wall are asked.
- **Commits:** `test: add an area from a wall and target an area by a click`, `feat: add areas from the wall inspector and target an area by a click`.
- [ ] RED, GREEN, BLUE

### Cycle 8b: An area can have several parts

- **Behavior:** the fields "Add a part" and "Remove this part", the choice of a part, and a line for a part that is not drawn. The owner's color that runs onto the next walls and the ceiling is one area with two parts.
- **Kind:** red-green-blue. Standard.
- **Test files:** `editor/plan/finish-area-parts.test.tsx` (new), `editor/elements/wall/wall-inspector-area-parts.test.tsx` (new).
- **Public signature:** `FinishAreasSection` keeps its props. The parts change through `onUpdate`.
- **RED cases:**
  1. An area with one part shows its fields, "Add a part", and no "Remove this part". With two parts it shows a group "Part" with "1" and "2", named "Part 1, band" by its kind, and the fields of the chosen one.
  2. "Add a part" offers the shapes of the list the area stands in. The new part joins the end of the list of parts, is chosen, and takes the wall of the first part when it is a shape of one wall. One undo takes it back, and the choice goes back to a part that exists.
  3. "Remove this part" removes one part in one undo step and keeps the finish. The part before it is chosen, and the focus goes to its button.
  4. A part with the problem `wall-not-in-scope` shows the line "This part names a wall that is not in this room, so it is not drawn there." For the outside it says "a wall that has no outside face on this story". The part keeps its fields, and choosing another wall in "Wall" or in the checklist removes the line.
  5. An area with no drawn part reads "not drawn" in its row, beside its name. A part with a problem is not drawn, with one exception: `wall-not-in-scope` is reported for a band on chosen walls when any one of its walls is lost, and the band still draws on the others. Such a band counts as not drawn only when none of its walls is in the scope.
- **Implementer may touch:** `editor/plan/finish-areas-section.tsx`, `editor/plan/finish-area-fields.tsx`, `editor/plan/finish-area-parts.tsx` (new), the two inspectors.
- **GREEN approach:** the chosen part is state of the section, kept by index and held inside the list. The kind of a part, not a stored shape id, decides its fields and its name.
- **Commits:** `test: give an area several parts and name those that are not drawn`, `feat: add and remove the parts of an area`.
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
  4. An area with no finish yet is marked as soon as it is chosen, and a change of its height with no change of the paint moves its strip.
  5. An exterior base of 900 does not change the strip of an outdoor face, and it is marked along every outdoor face of the story while it is active.
- **Implementer may touch:** `core/scene/finish-region-covers.ts`, `core/index.ts`, `editor/plan/wall-face-finish.ts`, `editor/plan/marked-faces.ts`, `editor/plan/draw-surface-paint.ts`, `editor/plan/use-surface-paint-layer.ts`, `editor/plan/use-active-wall-face.ts`.
- **GREEN approach:** `wallFaceFinish` asks `faceCoverAt` first and falls back to what it gave before. The strip is cut at the distances where the pieces of a cover cross that height. `markOf` marks the stretches under the pieces of `finishRegionFaces` for the active region, whatever their height, because `wallFaceCovers` leaves out a region with no finish. The layer hook reads the regions of the project and not only its paint. Memoize the covers on the plan geometry, the regions, and the paint, as cycle 6 of the interior plan does for the faces.
- **Commits:** `test: show an area on the plan at one height and mark the active area`, `feat: draw the finish at 1200 mm on the plan and mark the active area`.
- [ ] RED, GREEN, BLUE

---

## Part D: any straight outline on a wall

After Part D a user divides one wall along any straight lines, by typing or with the diagram.

### Cycle 10: An outline covers a polygon on one wall side

- **Behavior:** decisions 3 to 5 for the part kind `outline`.
- **Kind:** red-green-blue. Hard (geometry).
- **Test files:** `core/scene/finish-region-outline-covers.test.ts` (new), `core/scene/finish-region-problems.test.ts`.
- **Public signatures:** `FinishRegionProblem['problem']` of cycle 3 gains `'outline-crosses-itself'` and `'too-few-corners'`.

- **RED cases:**
  1. Corners at (start 0, bottom 0), (end 0, bottom 0), (start 0, top 0) cover the triangle under the diagonal, with half the area of the face.
  2. When the wall is made longer and the ceiling higher, the triangle still runs from corner to corner.
  3. An outline in the shape of an L gives convex pieces whose areas add up to the area of the L.
  4. Corners beyond the extent are clipped to the face. An outline on a side that passes two rooms covers only the stretch of its scope.
  5. An outline that crosses itself, that touches itself in a corner, or whose corners lie on one line gives no cover and the problem `outline-crosses-itself`. Two corners give no cover and the problem `too-few-corners`. A wall that does not face the scope gives `wall-not-in-scope`.
  6. Corners listed clockwise and counterclockwise give the same cover.
  7. `faceCoverAt` gives the region over the part of the wall where the outline holds the point at 1200 mm, and nothing beside it.
- **Implementer may touch:** `core/scene/finish-region-covers.ts`, `core/scene/finish-region-problems.ts`, `core/index.ts`.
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
  2. Each handle takes focus in one order, the corners around the shape and each edge after its first corner. A corner is a button that reads its place, such as "Corner 2 of 3, 1200 from the left, 900 above the floor", in the units of the project. The edge of a band is a slider with `aria-valuenow`, `aria-valuemin`, `aria-valuemax`, and `aria-valuetext` in the same units.
  3. An arrow key moves the focused handle by 10 mm and with Shift by 100 mm, and calls `onChange` once for each key. A handle does not leave the face, and an edge does not pass the opposite edge.
  4. A drag calls `onChange` once, on release, with the last place. Escape during a drag calls nothing.
  5. Enter on the handle of an edge adds a corner at the middle of that edge. Delete or Backspace on a corner removes it, and does nothing when three are left. The focus goes to the new corner after an Enter, and to the corner before after a Delete. Both are announced.
  6. `snappedPoint` moves a point to the head, the sill, or a side of an opening, to a corner of the face, or to an edge of another area, when it is within the reach, and leaves it otherwise. The nearest target wins.
  7. No key that the diagram answers reaches the window: with the real delete command and the plan keys mounted and a wall selected, Delete on a corner keeps the wall, an arrow key does not move it, and Escape during a drag keeps the selection. Escape with no drag does what it does today.
  8. The edge handles of a band move a whole edge; a corner handle of an outline moves one corner.
- **Implementer may touch:** `editor/plan/face-diagram.tsx` (new), `editor/plan/face-diagram-geometry.ts` (new), `editor/plan/face-diagram.css` (new).
- **GREEN approach:** an SVG with a view box in millimeters, the y axis turned so that the floor is at the bottom. Handles are `button` elements placed over the drawing, or SVG elements with `tabindex` and a role; take whichever the plan canvas tests already use for focusable marks. Stop the propagation of each key that is answered: the shortcuts listen on the window, and `ownsKeystroke` gives a button no Delete and an SVG element no key at all, so each of those would reach the shortcut. Pointer capture on press. The component knows nothing of regions or anchors: the fields of cycle 12 turn its millimeters back into anchors.
- **Commits:** `test: move the edges and corners of a part in a diagram of the face`, `feat: add a diagram of a wall face with handles for pointer and keyboard`.
- [ ] RED, GREEN, BLUE

### Cycle 12: Diagonal and Custom shape, with their fields and the diagram

- **Behavior:** decisions 13 and 14 for outlines.
- **Kind:** red-green-blue. Standard.
- **Test files:** `editor/paint/finish-area-shapes-outlines.test.ts` (new), `editor/plan/finish-area-fields-outline.test.tsx` (new), `editor/elements/wall/wall-inspector-area-diagram.test.tsx` (new).
- **RED cases:**
  1. Diagonal on a face is one outline with the corners of cycle 10 case 1. Custom shape is one outline with four corners: 600 from each end, from the bottom 600 to the top 600.
  2. Both join the shapes of a wall indoors and outdoors, and of a room.
  3. The fields of an outline are "Wall", with the names of cycle 7, and a table of corners with a distance (from the left, the right, or the middle) and a height (above the floor, below the ceiling, or from the middle). Choosing another wall keeps the corners as a person sees them: on a wall of the other side `start` and `end` change places. Each field of the table is named by its corner, "Corner 2, from the left", and the table has "Add a corner" and "Remove corner 2". A typed value dispatches one `finish-region/update`.
  4. "Mirror" swaps `start` and `end` in every corner. "Flip" swaps `bottom` and `top`. The four triangles of a diagonal are reached with the two.
  5. An outline with a problem shows the line "This shape crosses itself, so it is not drawn." and keeps its fields.
  6. The diagram shows under the fields for a band and for an outline, with the openings of the wall and the other areas of the face. A drag in it dispatches one `finish-region/update`, and one undo takes the part back.
  7. The diagram shows the face as a person sees it who faces the wall: on a `left` side the end of the wall is at the left of the drawing, and on a `right` side its start. Test an off-center window on both sides against its place in the 3D view. A corner moved in the diagram keeps the anchor it had: a corner measured from the right stays measured from the right.
  8. For a band on all walls, "Next wall" and "Previous wall" step through the faces of the room, and the handles of the heights work on each.
- **Implementer may touch:** `editor/paint/finish-area-shapes.ts`, `editor/plan/finish-area-fields.tsx`, `editor/plan/finish-areas-section.tsx`, `editor/plan/use-face-diagram.ts` (new), the two inspectors.
- **GREEN approach:** "Next wall" steps through `scopeFaces`. `use-face-diagram` reads `faceExtent`, the openings of the wall from the scene graph, and `wallFaceCovers`, and turns millimeters into anchors with one function that keeps `from` and changes `mm`.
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
  2. In a room in the shape of an L, the border is 450 deep along every wall and around both kinds of corner, with no notch and no square that stands out. The same in a room with a corner of 60 degrees and one of 120: at every corner two strips meet on the line that halves it.
  3. Without one wall (`except`), the strips of its two neighbors end square at the visible ends of those neighbors, and no piece runs along the wall that is left out.
  4. A room in the shape of a U whose two arms are 200 mm apart, with a depth of 900: the strip of a wall in one arm has no piece in the other arm.
  5. A `ceiling-band` with one span of a wall covers a strip of that length and depth along it. With a span from the center minus 600 to the center plus 600 the strip is 1200 long.
  6. A `ceiling-side` with one line between the middles of two opposite walls covers half the room. Swapping the ends covers the other half.
  7. Two lines give the part to the left of both: a stripe across the room.
  8. A `ceiling-outline` with four corners, each 600 along and 600 in from a corner of the room, covers a rectangle of W minus 1200 by D minus 1200. The corners are stored in the order around the panel, and a distance along a wall counts in the direction in which the wall is stored. So beside a wall that is drawn the other way, the corner measured from its end comes before the corner measured from its start. When a wall moves out by 500, the rectangle grows by 500. A corner with a distance below zero from its end lies past the end of its wall and is not cut there: the six corners of an L, each 600 from both of its walls, give the L 600 in from the walls.
  9. A point on a wall that does not exist, or that does not face the room, gives no cover for that part and the problem `wall-not-in-scope`.
  10. A room with a ring of walls inside it: no piece lies inside the ring.
  11. A room that is open to the sky has no cover. A region in the scope `story-exterior` with a ceiling part has none either, and `finishRegionProblems` gives `no-ceiling-outside`.
  12. On `houseFloor([southBay()])`, a border follows the facets into the bay, and no strip crosses the mouth of the bay.
  13. A region with a band on a wall and a `ceiling-band` on the same span gives a wall cover and a ceiling cover with the same `surface`.
  14. A closet drawn as walls against the middle of a wall, one of its sides at 120 degrees to that wall: a border follows the wall into the sides of the closet. At both corners the two strips meet on the line that halves it, with no overlap and no notch.
  15. A `ceiling-outline` that crosses itself, or whose corners lie on one line, gives no cover and the problem `outline-crosses-itself`. The panel of case 8 with two of its corners in each other's place is such an outline. Two corners give no cover and the problem `too-few-corners`. The other parts of the region keep their cover.
- **Implementer may touch:** `core/scene/finish-region-ceiling-covers.ts` (new), `core/scene/finish-region-covers.ts` (to export what the ceiling covers share with the wall covers, with no change of what it does), `core/scene/finish-region-anchors.ts`, `core/scene/finish-region-problems.ts`, `core/scene/scope-faces.ts`, `core/index.ts`.
- **GREEN approach:** a ceiling band is, for each stretch, the strip of the given depth on the room's side of the face line. Each end of a strip follows one rule. Where a visible stretch ends at a junction, look at the next visible passage around that junction in the walk of `scope-faces.ts`. If its face is in the run up to the same corner, both strips end on the line that halves the corner, whether or not `scopeFaces` gives that neighbor an `end`. That covers a bay, a closet drawn as walls, a stub, and a garden wall alike. At any other end the strip ends square, and that includes the free end of a wall, where the next passage is the other side of the same edge. `scopeFaces` lists whole faces, so export the step for one stretch from `scope-faces.ts`. Clip the strip to the room with the convex pieces of `clearPolygon`, and keep only the pieces that hang together with the stretch itself, so that a deep strip does not come out in another arm of the room. Skip an open stretch, because the ceiling runs on over the mouth of a bay. A ceiling side is the room clipped by `halfPlaneLeftOf` for each line. A point is the place along the face line, not cut at the ends of the extent, moved by `inMm` along the normal into the room. A ceiling outline is the ring of its points: test it as cycle 10 tests the ring of a wall outline (fewer than three corners, corners on one line, `crossesItself`) before `convexParts`, and give the same answer to `finishRegionProblems`.
- **Commits:** `test: cover a ceiling with a border, a side of a line, and an outline`, `test: cover a ceiling outline that bounds no polygon`, `feat: derive the covers of a ceiling from its finish regions`.
- [ ] RED, GREEN, BLUE

### Cycle 14: A ceiling draws its regions

- **Behavior:** decisions 6 and 9 for ceilings.
- **Kind:** red-green-blue. Standard (the cut exists).
- **Test files:** `engine/scene/room-builder-regions.test.ts` (new), `engine/scene/pick-ceiling-regions.test.ts` (new), `engine/scene-view/room-element-builder.test.ts`.
- **RED cases:**
  1. A room with a border region: the ceiling has a section with the region's ref and one with the ref it drew before. Their areas add up to the area of the ceiling.
  2. A pick on a cell of the region gives the room and the region's ref, and a pick beside it gives the ceiling ref of today. A ceiling mesh names one surface for the whole mesh today (`userData.surface`), so this needs the table of surfaces that a wall mesh has.
  3. Texture coordinates equal `planSurfaceUvs` of the positions.
  4. With no ceiling region the caps are the same as before, and the floor of the room is never cut.
  5. The room build is reused when the covers are equal by value, and rebuilt when the depth of a border changes with no change of the paint.
  6. With no ceiling region the mesh has one material and `userData.surface`, as before. The edge overlay draws no line along a cut.
- **Implementer may touch:** `engine/scene/room-builder.ts`, `engine/scene/region-ceiling-sections.ts` (new), `engine/scene/wall-surface-table.ts` (to share the table), `engine/scene-view/room-element-builder.ts`, `engine/scene-view/floor-build.ts` (the covers beside those of the walls).
- **GREEN approach:** the caps are triangles in a horizontal plane. Take x and z as plan millimeters through `worldToPlan`, cut with `cutTrianglesByCovers`, and set the height back. For case 5: the room builder is a `perNodeBuilder`, which compares the `stamp` of a room with `Object.is`. Make the stamp a text from the ceiling covers of the room, so that equal covers give an equal stamp.
- **Commits:** `test: draw finish regions on a ceiling`, `feat: cut the ceiling of a room by its finish regions`.
- [ ] RED, GREEN, BLUE

### Cycle 15: Ceiling shapes in the inspector, and their outline on the plan

- **Behavior:** decisions 11 to 14 for ceilings.
- **Kind:** red-green-blue. Hard (many cases).
- **Test files:** `editor/paint/finish-area-shapes-ceiling.test.ts` (new), `editor/elements/room/room-inspector-ceiling-areas.test.tsx` (new), `editor/elements/room/room-inspector-ceiling-area-fields.test.tsx` (new), `editor/elements/room/room-inspector-ceiling-area-lists.test.tsx` (new), `editor/elements/wall/wall-inspector-area-wrap-ceiling.test.tsx` (new), `editor/plan/draw-ceiling-area-outline.test.ts` (new), `editor/plan/ceiling-diagram.test.tsx` (new). A session changes the project that it is given, so the rooms of the test support are functions that make a new project for each test.
- **RED cases:**
  1. With a room selected and the surface Ceiling, "An area" offers Border, Divide the ceiling, and Panel. Border is a `ceiling-band` `all` of 450. Divide the ceiling is a `ceiling-side` from the middle of the first face of the room to the point straight across from it, on whichever wall is there, stored as a distance from the middle of that wall. In a room of five walls or of three that is not the middle. Panel is a `ceiling-outline` with one corner for each corner of the room, 600 in from both walls that meet there; in a room under 1800 mm across, a third of the way in. In an L it is an L.
  2. On a wall, "Wrap onto the ceiling" makes a band on the whole face and a `ceiling-band` of 600 on the same span. "Add a part" on an area of a wall offers it too, and the new part takes the span of the area's first part. An outline has no span, so after an outline the strip runs along the whole wall of the outline. The diagram of that outline works as before: a key still moves a corner.
  3. The fields, each with the name of its wall for a screen reader: Depth for a ceiling band; the two ends of a line with "Other side" for a ceiling side; a table of corners (wall, distance along, distance from the wall) for a ceiling outline. The walls of a ceiling band work as those of a band on walls: a wall that is unchecked under "All walls" is stored in `except`, and an end that is typed on a chosen wall is stored on its span. The wall of an end of a line or of a corner can be changed, and the point then stands on the new wall at the distances that its fields read. The distance along a wall can be measured from the left, from the right, or from the middle, and a change of that leaves the point where it is. Each of these changes is one undo step.
  4. The area takes interior coverings and colors, and a color pick stores `finish-region:<id>`.
  5. While a ceiling area is active, the plan draws its pieces as a dashed outline in the room. No other ceiling finish is drawn on the plan (ADR-0308).
  6. The diagram shows the room in plan with the walls, and handles on the ends of a line, on the inner edge of a band, and on the corners of an outline. Keys and drags work as in cycle 11.
  7. A room that is open to the sky offers no ceiling area.
  8. With the surface Ceiling, "An area" lists the areas with a part on the ceiling, and with Walls those with a part on a wall. The wrap of case 2 is in both lists. With that area chosen, a switch from Walls to Ceiling keeps it chosen. With an area that has no part there, the switch goes to "This room" and that room's ceiling. Up and Down move an area past the next area that the list shows, with one press and in one undo step, also when an area of the other surface is stored between the two. The row of a ceiling band on chosen walls follows case 5 of cycle 8b: it reads "not drawn" only when none of its walls is a wall of the room.
  9. A click in 3D on a cell of an area on the ceiling selects the room and makes the region the paint target. The inspector opens on Ceiling, "An area", with that row chosen and the ceiling part shown. A click on the ceiling beside it targets the ceiling of the room, as today.
  10. The whole example of the owner in one test: click a wall, add Wrap around the corners, pick a color, set both strips to 450, "Add a part" with Wrap onto the ceiling at 450. The project holds one region with two parts and one paint entry.
- **Implementer may touch:** `editor/paint/finish-area-shapes.ts`, `editor/plan/finish-area-fields.tsx`, `editor/plan/ceiling-diagram.tsx` (new), `editor/plan/use-room-finish-target.ts`, `editor/paint/entity-surface.ts`, `editor/plan/draw-surface-paint.ts`, `editor/plan/use-surface-paint-layer.ts`, `editor/plan/finish-areas-section.tsx`, `editor/elements/scope-areas.tsx`, the two inspectors.
- **GREEN approach:** the ceiling diagram shares the handle code of cycle 11 and differs in its drawing. Moving a corner changes `mm` and `inMm` of the same wall; it does not choose another wall. The corner of a Panel at an angle a lies `600 / tan(a / 2)` along the wall from its end, which is below zero at a corner that stands into the room. The kind of surface that an active region is listed under comes from its parts and not from its ref, so give `use-room-finish-target.ts` the region. A move in a list gives `reorderFinishRegion` the place that the next listed area holds among the areas of the room. A room keeps one order for all its areas, so an area that is on both surfaces moves in both lists.
- **Commits:** `test: add a border, a division, and a panel to a ceiling`, `test: change the walls and the points of a ceiling area and move it past a listed one`, `feat: divide a ceiling into areas from the inspector`.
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
- A wall with a door, a window, and a window with a curved head, crossed by a wainscot and a frieze, seen from close by at a reveal.
- A frieze over the mouth of a bay.
- A diagonal accent on one wall, and a color wrapped onto the next walls and the ceiling.
- A ceiling with a border.
- A house with a brick base under shingles, at an outer corner, where a strip of shingle beside the edge would show a face cut at the center line, and at a tee, and a two-story house at the edge between the stories.
- A base that turns one corner and stops.

Look at each picture at full size for a line along a cut. Risk 1 says what to do if one shows.

**Story pictures:** the stories of cycles 7, 8, 11, 12, and 15. Baselines come from CI.

**Browser journeys** (`e2e/tests/journeys`):

- `divide-a-wall.spec.ts`: select a room, add a wainscot, pick a color, change its height, undo twice, redo, save, reload, and find the area again. In the split view a change of the height moves the band in 3D.
- `clad-a-base.spec.ts`: clad a story, add a base from a wall, pick a brick, save, reload.
- Add both to the journey coverage list.

**By hand:**

- Draw a partition through a room with a wainscot, remove it again, and read what each room shows.
- Add a door under a frieze and a window in a wainscot.
- Open a plan with regions in the build of the last release and save it; open the result again in this build.
- Go through every control of an area with the keyboard only, with a wall selected, and check that Delete in the diagram never takes the wall.

**Cost:** `tests/performance/timing` gets one case, the reference house with a wainscot and a frieze in every room and a base outside: the time of the first build beside that of the same house without regions, and the time of one change of a height, which must build the walls of one story only. Run it on an idle machine. Each finish on a face is one more draw call for its wall. If the first build takes more than a tenth longer, look at the covers that are asked for each piece before anything else.

**Documents:** the user guide gets a page "Several finishes on one wall or ceiling" with the worked examples of the spec. `docs/specs/2026-06-10-vernacular-floor-plan-format.md` gets the record in cycle 1. The knowledge graph gets ADR-0326 as it stands, with a dated note for anything that the build changed.

**Checks:** `pnpm typecheck && pnpm lint && pnpm format:check`, the full test run, `pnpm build`, `pnpm rgb:audit`, and the journeys, as the lane brief says.

## Defaults taken

1. The interface word is "area". The record and the code say "finish region".
2. A new area has no finish. The inspector asks for one, and the first pick is its own undo step.
3. Sizes of the starting shapes: Wainscot 900, Frieze 450, Stripe 900 to 1050, Accent panel 1200 wide, wraps 600, Border 450, Panel 600 in, Base 900, Band below the top 300. All are named constants in `editor/paint/finish-area-shapes.ts`.
4. The plan shows the finish at 1200 mm above the floor.
5. An area with parts on walls and on the ceiling is listed under both surfaces.
6. A region is over a wall's own finish. `except` leaves a wall out of a band.
7. A click on a piece that an area draws targets the area at the first click.
8. A region belongs to one room or to the outside of one story. Regions for every room of a story, and across stories, wait.
9. An outline lies on one wall side. A shape that continues around a corner is a region with one part for each wall.
10. A room region offers the interior coverings on its ceiling parts too.
11. Regions do not reach into gable walls. The gable keeps its own entry.
12. The edge of a band may cut a course of a pattern. Starting a pattern at the edge of its area waits.
13. Cycles 1 to 15 go into 0.6.0, and Part F later.
14. In a room whose ceiling is higher than the walls of the story, the top of a band is the top of the walls, because nothing is drawn above it.
15. A height can be measured from the middle of the wall as well as from the floor and the ceiling, so a stripe stays in the middle when the ceiling moves.
16. Up and Down move an area in the list that is on screen. An area of the other surface that is stored between two listed areas is passed in the same press, because a press that changes nothing on screen reads as a fault.

## Open questions for the owner

Each has the default above, and the work goes on with it until a ruling differs.

1. The word in the interface: "Area" (default), "Region", or "Zone".
2. The starting shapes and their sizes as in default 3, or others.

Two earlier questions have a ruling of the owner of 2026-12-25, and both rulings are the defaults. A click on a wall of a room whose walls have a finish starts on all walls of the room, the next click goes to the one wall, and a wall or an area with a finish of its own starts on itself. Bands, diagonals, and ceilings all go into 0.6.0, so cycles 1 to 15 stay together.

## Left out

- Everything in Part F.
- Trim at the edge of a region (a dado rail, a picture rail, a water table, corner boards). These are modeled parts of #364 and #380. A region's edges will snap to them.
- A paneled wainscot. It is a wall feature of #364.
- Cleanup of spans and paint entries of deleted walls (#1323).
- A command that splits or joins stored walls. When it comes, it rewrites the spans in the same undo step (decision 5).
- Paste that carries finishes. When it comes, regions travel with the room record.
