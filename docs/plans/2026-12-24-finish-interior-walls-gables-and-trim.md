# Finish Interior Walls, Gables, and Trim Implementation Plan

> **For agentic workers:** Steps use checkbox (`- [ ]`) syntax for tracking. Each cycle runs as red-green-blue: a failing test (`/test-first`, test-author), the least code that passes it (`/implement`, implementer), then a review (`/clean-code-review`) with a green proof of the commit, and a refactor commit or an empty marker commit (`/refactor`). The test author sees only the public signatures of this plan. The main thread runs the green proof of each `feat:` and `fix:` commit; the test author, the implementer, and the refactorer never run `pnpm green:proof` or Stryker.

**Goal:** A user papers a whole room in one choice from a list of interior coverings, whether the room or one of its walls is selected, and narrows the choice to one wall with one switch (issue #378, and the owner's answer of 2026-12-25). A selected roof gives each gable wall and its trim a finish from the inspector (issue #1616).

**Architecture:** One new pattern family. Two new paint addresses, `room-walls` and `story-walls`, built on the record rules of the room floor and ceiling. One core function names the room along each stretch of wall side and the surface that stretch draws; the 3D walls, the strip on the plan, and the two inspectors all read it. The gable and trim addresses exist and draw already, so that part is the paint target, the section, and one texture frame.

**Tech Stack:** TypeScript, Vitest, React, Three.js (engine only), Storybook, Playwright (pictures and journeys, after the cycles).

**Design:** `docs/knowledge/decisions/ADR-0314-a-room-gives-its-walls-one-finish-and-a-gable-wall-and-the-roof-trim-are-parts-of-the-roof-finish.md`, and "Interior wall finishes (#378)" in `docs/specs/2026-06-29-finishes-system.md`. Read both first; "decision N" below means the numbered decisions of the ADR.

## Global Constraints

- `core/` imports no React and no Three.js; `engine/` is the only Three.js importer; `editor/` does not import `engine/`; `bridge/` imports no `editor/`. Every change to the project is a command passed to `dispatch`. This plan adds no command: it uses `paint/assign`, `paint/clear`, and, in cycles 8 and 10, the `paint/set-entries` command of #1412 (`setSurfaceEntries`).
- The owner's rule of 2026-12-25: all walls of the room is the default target when a room or one of its walls is chosen, and one wall is one switch away. Where a case below seems to say otherwise, this rule wins; stop and report.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, complexity 10, no magic numbers. A component file exports components only.
- A new `.tsx` file under `editor/`, `bridge/`, or `app/` that exports a component needs a `<name>.stories.tsx` beside it in the RED commit, or an entry in `scripts/story-coverage/uncovered-components.ts` in the GREEN commit that names the story that shows it. The story coverage guard fails without one of the two.
- Reuse `SectionLabel`, `Segmented` (with `wrap`), `Button`, `ColorPicker`, `FinishPicker`, `PatternPicker`, `InstalledTexturePicker`, and the classes of `editor/plan/finish-section.css`. No new style rule.
- No em-dashes in new text; US spelling; no names of other planner products; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no milestone tags, no trailers. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand; never run `git stash`; node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`).
- `refactor:` commits never edit test bodies. A test fix from review lands as `test:`. Stories and test support files land in the RED commit.
- ADR number: only ADR-0314. If a second record seems needed, stop and report.
- If GREEN breaks a test that the cycle does not name, the implementer stops and reports.

## What must be merged first, and in which order

The code is built on `feat/finish-walls-by-room`. On 2026-12-28 its base holds:

- the pattern swatches (#1618, #1652), the room finishes (#1560, #1561), and the outdoor faces (#1407, #1788);
- all of the plan for exterior walls (#1408, #1412), with `outdoorFacesOfStory`, `PaintTargetScene`, `shownOutdoorTreatment`, `setSurfaceEntries`, "Applies to" with "This story" and "This wall", and `readScene`;
- cycles 1a to 4 of the plan for claddings on the plan (#1409, #1789, ADR-0315): `wallFaceFinish`, `markOf`, and the marks of the active and the highlighted face;
- the wall tops under a roof (#1342, ADR-0297) and the stone sills (#1651);
- cycles 1 to 6 of the brick bonds (#1410, #1411, #1697): the motif `bond`, the brick size, the six bonds, and the 3D view of them;
- cycles 1, 2, 2b, and 4 of the finish regions (#1790, ADR-0326): the record, its commands, the repair of a repeated floor id, and the cut of triangles by covers;
- the repair of a file that repeats a floor id, with its paint keys in `core/format/codec/painted-ids.ts`;
- schema version 19 at revision 11.

Still to come, each in a lane of its own:

1. Cycles 5 to 10 of the claddings on the plan. They edit `editor/plan/outside-finish-controls.tsx` and the finish section of a bay.
2. The brick bonds from cycle 7 on. They edit `editor/paint/cladding-values.tsx`, `app/harness-paint.ts`, and the finish of a chimney.
3. The finish regions from cycle 3 on. They need `indoorFaces` of cycle 4 with the open stretch of a bay as a face of its own, the place of a click of cycle 9, and the list of options of cycle 10. Nothing here waits for them.
4. The porch finishes (#1615), in the other group.

What each cycle needs, and the files it shares with a lane that could run at the same time (two lanes never edit one file at the same time):

- Cycle 1: nothing more. It shares rows of `core/index.ts`.
- Cycle 2: cycle 1, for the family. It holds cycle 3b.
- Cycle 3: cycle 2. It takes schema revision 12. It shares every schema file with any lane that publishes a revision, so two of them never run at the same time. No later cycle reads its result, so it can also run last.
- Cycle 4: cycle 2, because `drawnIndoorFaces` names the two new refs. It shares rows of `core/index.ts`, and the finish regions read its result.
- Cycle 5: cycles 2 and 4. It shares `engine/scene/wall-builder.ts` with the finish regions and `app/harness-paint.ts` with the brick bonds.
- Cycle 6: cycles 2 and 4. Cycles 5 to 10 of the claddings on the plan edit files beside it.
- Cycle 7: cycle 1. It shares `editor/paint/cladding-values.tsx` with cycle 7 of the brick bonds.
- Cycles 8 to 11: the cycles before them. They edit `editor/paint/entity-surface.ts`, `bridge/react/scene-selection.tsx`, `editor/plan/wall-finish-section.tsx` with the modules beside it, `editor/library/use-texture-apply.ts`, and `editor/paint/pattern-picker.tsx`, which the brick bonds, the claddings on the plan, and the finish regions edit too.
- Cycle 12: nothing. It shares no file with another cycle or lane.

Order: 1, then 2 with 3b. After that 3 and 4 can run side by side, and 12 can run beside any of them.

`feat/finish-a-porch-from-the-inspector` (#1615) is in the other group and edits `patternFamilyFor`, the legends of the pattern picker, `wholeSurfaceOf`, `paintTargetForSelection`, and `paintTargetFor` in `bridge/react/scene-selection.tsx`. All but the last are separate rows; the second of the two groups to merge keeps both. `paintTargetFor` is one function that the porch branch and cycles 9 and 11 of this plan all edit. Cycle 9 adds a rule for a wall. Cycle 11 needs a rule for a roof that the porch branch has too: a click on a plane of a selected roof keeps the plane only while the roof covering or a part of it is the target, or while nothing is. Cycle 11 states that rule in its own cases and builds it when it is not on the branch. The merge of the two groups keeps one copy of it.

**Check before each cycle.** Where a name here differs from the code on the branch, the code wins: correct this file in a `docs:` commit before the test author of that cycle starts.

## Facts this plan rests on (checked in the code, 2026-12-28)

- `patternParameters` (`engine/materials/surface-material-provider.ts`) finds a pattern of any family by id, and `withWallFaceUvs` gives a wall face coordinates for it. A pattern stored on a `wall-face` draws in 3D now. Only the family and the controls are missing.
- `drawFinishes` (`editor/plan/draw-surface-paint.ts`) fills a strip beside a painted side in `surfaceTintHex`, which is the first color of a pattern. It asks `treatmentForFace(wallId, side, alongMm)`, which `wallFaceFinish(paint, outdoor)` answers: the cladding list on an outdoor face, and the entry of the whole side anywhere else. A covering stored on a whole side has its strip now; the strip of a room finish does not exist. The marks come from `markOf(surface, outdoor, role)`.
- One wall is drawn as one mesh for each edge between junctions, so a side that passes two rooms is split where the partition meets it. No geometry has to be cut (#1788 rests on the same fact).
- `isOutdoors` of `core/scene/outdoor-faces.ts` already asks everything needed: the room along a side, the room behind it, and whether the middle of a piece lies in a roofed room. It is private there, with `wallPieces`, `roofedRoomTest`, and `joinedPieces`.
- `roofPaintTarget` (`editor/paint/entity-surface.ts`) keeps only a plane, the deck, or the lining. A click on a gable or on the trim is replaced by the whole roof. `wholeSurfaceOf` returns both refs unchanged.
- `isSurfaceOfSelection` in the same file gives false for every roof, so "apply texture" in the library is off for a gable. It takes the walls, the rooms, and the plan geometry of the graph.
- `useTextureApply` (`editor/library/use-texture-apply.ts`) reads the entry of the active surface itself, through `shownSurfaceKey` that of a room's story, and through `shownOutdoorTreatment` what an outdoor face shows. It knows nothing of the finish that a wall face takes from its room, nor of the list of a gable.
- `paintTargetFor` (`bridge/react/scene-selection.tsx`) keeps a clicked plane whenever its roof is selected, whatever the target was before. It lives in `bridge/`, which reads `core/` and `engine/` and not `editor/`, so every rule it needs is a function of `core/`.
- `floorImagesOf` (`engine/scene-view/floor-build.ts`) keeps images by owner id. A gable key is owned by the roof id, a `story-walls` key by the floor id, and a room key by the rest of the key after its kind (`surfaceKeyOwnerId`).
- `gableFrame` gives one frame for both faces. Its `uAxis` runs along the edge, which is to the right for a viewer outside and to the left for one inside. `wallFaceUv` always runs to the right of the viewer. So the inside is mirrored against the wall below it.
- The chimney part of #1616 is built (`editor/elements/chimney/chimney-finish-section.tsx`), and the brick bonds add its masonry in a cycle still to come.
- `room.id` of the plan geometry is the id of the room's scene node (`core/scene/room-nodes.ts`).
- `pickScene` (`engine/scene/pick-scene.ts`) returns `{ element, surface }` and no place. `surface` for a wall is the whole side, or its exterior region on an outdoor face, so a click cannot tell which of two rooms along one side was meant. `hit.point` is there and is not passed on; `worldToPlan` (`core/scene/plan-to-world.ts`) turns it into a plan point, and `distanceAlongWall(wall, point)` (`core/scene/wall-room-sides.ts`) into a distance along the wall.
- #1412 set the target of a wall with an outdoor face. A wall that is selected with no target of its own takes its outdoor face: the story while the story has no cladding, else the exterior region of that wall. A click on an outdoor face in the 3D view gives the same. A partition takes its whole left side. A click on a face toward a room passes the whole side through. Cycles 9 and 10 change only the last two; the owner asked for the room each time indoors, with no condition on what the room has.
- `Segmented` (`editor/design-system/segmented.tsx`) is a group of buttons with `aria-pressed`. Each option is a stop of the Tab key, and it has no arrow keys.
- The trim that a roof draws is its soffits, fascias, and eave ends (`engine/scene/roof-trim-builder.ts`, one ref `trimSurface` on the roof node). Rake boards, frieze boards, and corner boards are not modeled.

## Review Focus

1. A room finish never shows outdoors, in a courtyard, or in the next room (cycles 4 and 5).
2. The first name of a room creates its record and must not rebuild its walls. Compare the surfaces that the faces draw, not the record ids (cycle 5).
3. The band over a bay takes the finish of the room and never a cladding (cycles 4 and 5).
4. Every count, list, and switch over room surface kinds knows the third kind: `roomRecordHasFinish`, `ROOM_SURFACE_KINDS`, `storySurfaceOf`, the kept target of the next room (cycles 2 and 8).
5. The whole roof stays the target of a first click on a plane, also when a gable was the target before (cycle 11).
6. A porch gable keeps the porch trim on both faces (cycles 11 and 12).
7. "Reset them" and "Same as the room" never take the paint off the outside of the house (cycles 8 and 10).
8. Every place that offers a covering or a cladding also offers its second color and its size: a room, a story, a wall face, and both sides of a gable (cycles 8, 10, and 11).
9. A wall chosen in a room starts on all walls of that room: the room of the clicked stretch, never the room behind the wall or the next room along it. A wall with a finish of its own starts on itself. "This wall" is one switch away, and no choice is stored by the switch alone (cycles 9 and 10).
10. "Applies to" under a letter is a list of options, so that a third option can join at its end with no new control (cycle 10, for ADR-0326).

---

## Part A: the coverings and the addresses (core)

### Cycle 1: Interior walls list coverings of their own

- **Behavior:** decisions 1 and 2. A family of seven coverings, one of them drawn by the new motif kind `diamonds`. Wall faces toward a room, the walls of a room or a story, and the inside of a gable list it.
- **Kind:** red-green-blue. Hard (the motif).
- **Test files:** `core/patterns/diamonds-raster.test.ts` (new), `core/registries/interior-wall-coverings.test.ts` (new), `core/registries/surface-patterns.test.ts`, `core/paint/pattern-colors.test.ts`, `core/patterns/pattern-lines-of-each-registry-entry.test.ts`, `core/patterns/pattern-swatch-registries.test.ts`.
- **Public signatures** (exported from `core/index.ts`):

  ```ts
  // PatternMotif gains (the type DiamondsMotif of core/patterns/diamonds-raster.ts)
  | { kind: 'diamonds'; repeatWidth: number; repeatHeight: number; figureWidth: number; figureHeight: number }

  export type InteriorWallMaterial = 'plaster' | 'paper' | 'wood' | 'tile'
  export interface InteriorWallCovering extends SurfacePattern {
    material: InteriorWallMaterial
  }
  export const builtinInteriorWallCoverings: Registry<InteriorWallCovering>

  // exist
  // Square, row 0 at the bottom, each pixel read at its center. A side is the smallest power of two
  // from 256 to 2048 whose pixels are no wider than the narrowest line of the motif.
  rasterPattern(motif: PatternMotif, colors: readonly Color[]): PatternRaster
  patternShape(motif: PatternMotif): PatternShape // { cell, lineTest(leastLine), lineWidth, unitSize }
  motifUnitSize(motif: PatternMotif): number
  patternTiling(motif: PatternMotif, unitSize: number): PatternTiling
  patternFamilyFor(surface: SurfaceRef): Registry<SurfacePattern> | undefined
  shadowColor(color: Color): Color
  patternInColor(treatment: PatternFinish, color: Color): SurfaceTreatment // the pattern with a new first color
  ```

- **RED cases:**
  1. `diamonds` with a repeat of 2560 by 2560 and a figure of 400 by 800: the raster is 256 on a side (10 mm for each pixel). In row 128 the line columns are 108 to 147; in column 128 the line rows are 89 to 166; in row 0 the line columns are 0 to 19 and 236 to 255; row 64 has none.
  2. The cell is seamless: row 0 equals row 255, and column 0 equals column 255.
  3. A figure of 1 by 1 mm in that repeat gives a raster of 2048 on a side, and at least one of the four pixels around the center of the cell has the figure color.
  4. `motifUnitSize` gives `repeatHeight`. `patternTiling` with a unit of 200 for a repeat of 50 by 100 gives 100 by 200. `patternShape` gives the repeat as the cell and the smaller figure size as `lineWidth`.
  5. The ids in order: `plaster`, `striped-wallpaper`, `diamond-wallpaper`, `beadboard`, `horizontal-boards`, `subway-tile`, `square-wall-tile`. Names, materials, and motifs equal the table of the specification. Plaster has one color and every other entry two. Every roughness is above 0 and at most 1.
  6. In a `wood` entry the second color equals `shadowColor` of the first.
  7. `patternFamilyFor` gives the family for a `wall-face` with no region and for a `gable-wall` with side `inside`. It still gives claddings for the exterior region and for side `outside`, and no family for a `wall-face` with any other region. (Cycle 2 adds the rows of its two new kinds.)
  8. `patternInColor` gives beadboard and horizontal boards the shadow of the new color. A paper and a tile keep their second color, and plaster keeps one color. The id and the scale stay.
- **Sweeps and fixtures in the same step:**
  - `core/registries/surface-patterns.test.ts`: the case that finds a pattern of each family by id and the uniqueness case gain the fourth family. The rows "a whole wall side" and "the inside of a gable wall" leave the table of surfaces with no family; the rows "another region of a wall" and "a chimney" stay.
  - `core/patterns/pattern-swatch-registries.test.ts`: the table of families gains the coverings. The share case runs over `builtinSurfacePatterns` and so over the new entries with no edit: between 2 and 40 percent of the pixels of each entry with two colors are in the line color, and the table of the specification was chosen for that.
  - `core/patterns/pattern-lines-of-each-registry-entry.test.ts` runs over every entry of `builtinSurfacePatterns`. Its line sweep reads the rows and the columns at one quarter and at three quarters of the cell, where a cell of diamonds holds only the tips of its figures, so `linedPatterns` leaves out the kind `diamonds` beside `plain`; cases 1 to 3 above hold the figure in its place. The table `motifs` of the group on the line width of a shape gains a row for `diamonds`. Its sweep of raster sizes keeps the entry: the diamond paper has a raster of 256 on a side. The file has 170 of 300 lines.
  - `core/paint/pattern-colors.test.ts`: the sweep over `WOOD_CLADDINGS` stays, and the wood coverings get the same sweep.
  - No edit: `editor/paint/pattern-picker.test.tsx`. The picker renders nothing for a surface with no legend, so its row "a wall face" stays until cycle 10.
- **Implementer may touch:** `core/patterns/pattern-motif.ts`, `core/patterns/pattern-shape.ts`, `core/patterns/diamonds-raster.ts` (new), `core/registries/interior-wall-coverings.ts` (new), `core/registries/surface-pattern-builder.ts`, `core/registries/claddings.ts` (only to move the shadow step out), `core/registries/surface-patterns.ts`, `core/paint/pattern-colors.ts`, `core/index.ts`. `pattern-raster.ts`, `pattern-tiling.ts`, and `pattern-swatch.ts` read the shape and need no edit. `core/paint/brick-size.ts` and `core/paint/pattern-length-rules.ts` ask only whether the motif is a `bond`, so a covering needs no edit there either: a covering has no `brick`, and a change from a bond to a covering takes the covering at its own size. Do not reword the comment on `SurfaceTreatment` in `core/model/paint.ts` in this cycle or the next: the published schema is generated from it, and `tests/format/schema-drift.test.ts` fails until the revision rises. Cycle 3 rewords it.
- **GREEN approach:** `diamonds-raster.ts` exports `DiamondsMotif`, `diamondsCellSize(motif)`, and `diamondsLineTest(motif, leastLine)`, as the raster module of every other kind does. `patternShape` has one private function for each kind (`lapsShape`, `bondShape`): add `diamondsShape` and its case. The cell is the repeat, `lineWidth` is the smaller of `figureWidth` and `figureHeight`, and `unitSize` is `repeatHeight`. A point is on a figure when `|dx| / (width / 2) + |dy| / (height / 2) <= 1` for the center of the cell or for a corner. Fold the point into the cell first, so one distance to the nearest corner serves all four. For the width take the larger of `figureWidth` and twice `leastLine.width`, and for the height the larger of `figureHeight` and twice `leastLine.height`. The center of a cell falls between pixels, so a diamond one pixel wide holds no pixel center. For wood, `woodSiding` in `claddings.ts` derives the second color with `shadowColor`, is private, and returns a `CladdingPattern`: move the step that makes the two colors to `surface-pattern-builder.ts` beside `surfacePattern` and use it in both families. The brick bonds of `core/registries/brick-bonds.ts` end the list of the claddings and stay as they are. `builtinSurfacePatterns` nests `mergeRegistries` for the floor, the roofing, and the claddings; one more call adds the fourth family. `patternInColor` reads the material of the claddings only; let it read that of the coverings too. `PatternPicker` shows nothing for a surface with no legend, so no control changes before cycles 8, 10, and 11 add the legend.
- **Commits:** `test: list coverings for the inside of a wall`, `feat: add plaster, papers, boards, and tile for the inside of a wall`.
- [ ] RED, GREEN, BLUE

### Cycle 2: The walls of a room hold one finish

- **Behavior:** decision 3. Two addresses with their keys, their fallback, and the record rules of ADR-0298. A file that repeats a floor id keeps both (cycle 3b, which is built here).
- **Kind:** red-green-blue. Hard (stored data).
- **Test files:** `core/model/room-surface.test.ts`, `core/paint/room-finish.test.ts`, `core/paint/resolve-surface-paint.test.ts`, `core/commands/room-walls-finish-commands.test.ts` (new), `core/registries/surface-patterns.test.ts`, and the three files that cycle 3b names.
- **Public signatures:**

  ```ts
  export type RoomSurfaceKind =
    | 'room-floor'
    | 'room-ceiling'
    | 'room-walls'
    // SurfaceRef gains
    | { kind: 'story-walls'; floorId: string } // key story-walls:<floorId>
  // exist: roomSurfaceRef(kind, room), roomSurfaceKey(kind, recordId), storySurfaceOf(ref), shownSurfaceKey(paint, ref),
  // resolveSurfacePaint(project, ref), ownSurfacePaint(project, ref), roomRecordHasFinish(paint, recordId),
  // surfaceKeyOwnerId(key), assignSurfaceTreatment(ref, treatment), clearSurfacePaint(ref)
  ```

- **RED cases:**
  1. Keys: `room-walls:<record id>`, also with a colon and a bar in the record id, and `story-walls:g`. `surfaceKeyOwnerId` gives the whole record id and the floor id.
  2. `storySurfaceOf` of a room's walls is the `story-walls` ref of its floor. `resolveSurfacePaint` gives the room's own entry, else the story's, else nothing. Entries of the floor or the ceiling never show on the walls, and the reverse.
  3. On `twoRoomProject()` of `core/commands/testing/room-finish-fixtures.ts` (with `leftRoomSession`, `roomSurfaceAt`, `LEFT_POINT`, and `RIGHT_POINT`): a covering at a size above 0 on the walls of the left room makes its record and one entry in one undo step; the right room shows nothing; undo removes both.
  4. A record with a wall finish alone stays when its name is cleared. Clearing the wall finish drops a record that holds nothing else and keeps one that has a floor finish or a finish region.
  5. A partition that is removed and drawn again gives each room its wall finish back.
  6. `patternFamilyFor` gives the coverings for both kinds.
  7. `isRoomSurface` is true for a `room-walls` ref and false for a `story-walls` ref. A `room-walls` ref of a room with no record has a key to compare by and no entry of its own, as the floor of such a room has.
  8. The cases of cycle 3b.
- **Sweeps and fixtures in the same step:** `core/model/room-surface.test.ts`: its three `it.each` lists over the room kinds gain the third, the list of other surfaces gains a `story-walls` ref, and the group of the story surface gains the walls. `core/paint/room-finish.test.ts`: the group "whether a room record has a finish" gains a wall entry. `core/registries/surface-patterns.test.ts`: the two kinds join the rows of the coverings. The cases of a record that was set aside (`core/commands/room-finish-commands.test.ts`) run the same handler for every kind and need no copy. Grep `'room-ceiling'` in the tests of `core` before writing; the tests of `engine`, `bridge`, and `editor` that name it stay green, because nothing there changes before cycles 5 and 8. No new command, so no command sample.
- **Implementer may touch:** `core/model/paint.ts` (210 of 300 lines), `core/paint/room-finish.ts`, `core/registries/surface-patterns.ts`, `core/format/codec/painted-ids.ts` (one row in each of its two tables), `core/index.ts`.
- **GREEN approach:** add the two kinds and let the type checker show the places. `ROOM_SURFACE_KINDS` in `core/model/paint.ts` and the tables `FLOOR_PAINT_KEYS` and `ROOM_PAINT_KEYS` in `core/format/codec/painted-ids.ts` list every kind by type, so each needs its row before the code compiles. `storySurfaceOf` and `roomRecordHasFinish` are conditions on two kinds that still compile with a third and then answer wrong: let them read a table by kind. `surfaceKeyParts` needs no edit, because `isStorySurface` takes every ref with a `floorId` that is no room surface. The handlers of `paint/assign` and `paint/clear`, `ensureRoomRecord`, and `mayRemoveEmptyRoomRecord` need no edit. Adding and removing a story copies and removes the cladding entry alone; `story-walls` is left alone as `floor` and `ceiling` are. The editor still names two kinds (`targetKindForRoom`, the switch "Surface"), and that is right until cycle 8.
- **Commits:** `test: give the walls of one room a finish in one undo step`, `feat: store a finish for the walls of a room and of a story`.
- [ ] RED, GREEN, BLUE

### Cycle 3: The file format names the two wall keys

- **Behavior:** the description of `paint` names `room-walls:<room record id>` and `story-walls:<floor id>`, and a save and a reload keep them.
- **Kind:** red-green-blue. Hard (stored data).
- **The number:** 12. The branch is at 11 (the brick size), and no other lane before it takes one; read `CURRENT_SCHEMA_REVISION` first all the same. The number stands in one constant of the new test, in `tests/format/schema-drift.test.ts` (the title of the case and its `toBe`), in `core/model/factories.ts`, in `schema/README.md`, in one sentence of the format specification, and in the folder name. Nowhere else, this plan's other cycles included. A key that only the description of `paint` names takes a revision, as the room keys (7) and the cladding keys (9) did: an older build then says that a newer build wrote the file. Never edit a schema folder that exists.
- **Test files:** `core/format/codec/encode-document-room-walls.test.ts` (new), `tests/format/schema-drift.test.ts`, `core/format/best-effort-read.test.ts` and `storage/project-files/referenced-assets.test.ts` (one case each).
- **Public signatures:** none new. `encodeDocument`, `decodeDocument`, `CURRENT_SCHEMA_REVISION`, `publishedSchema(version, revision)`, and the helpers of `tests/format/schema-revision-test-support.ts`. Those helpers are `publishedSchema`, `paintDescriptionOf`, `withoutThePaintDescription`, `definitionsOf`, `writtenDocument`, `decodedProjectOf`, `failureKindOf`, `paintOf`, and `valueOf`. Models: `encode-document-room-finishes.test.ts` and, for a revision that rewords two descriptions, `encode-document-claddings.test.ts` with its `withoutTheDescriptionsOfCladdings`, both in `core/format/codec/`.
- **RED cases:**
  1. `CURRENT_SCHEMA_REVISION` is at least the new number. The description of `paint` in that schema contains `room-walls:<roomRecordId>` and `story-walls:<floorId>`, and still every key form that revision 11 names: the floor and the ceiling of a room, the exterior region of a wall side, the story cladding, the whole side, and `finish-region:<id>`. The description of `SurfaceTreatment` names the coverings of interior walls and what `scale` means for them, and still says what it says of `brick`. Nothing else differs from revision 11 but the number and the `$id`.
  2. A project with a covering on the walls of one room and one on the walls of its story comes back equal from an encode and a decode. An entry whose room record is missing is kept.
  3. A document that states the revision before, with both keys in it, opens with no repair and keeps them.
  4. A covering id that no registry holds opens, and a second write holds the same entry with its colors and its scale.
  5. An image under each of the two keys counts as a referenced asset, and a best-effort read keeps both entries. These two cases, and cases 2 and 4, can pass in the RED step, because cycle 2 stores the keys; case 1 and the drift test must fail.
- **Sweeps and fixtures in the same step:** the drift test names the number. The two one-case files take them in the groups "collectReferencedAssets for finishes" and "reading the textures of the finishes of a stored project".
- **Implementer may touch:** `core/model/factories.ts` (the constant and its comment), `core/model/types.ts` (the comment on `Project.paint`), `core/model/paint.ts` (the comment on `SurfaceTreatment`), `schema/19/revision-12/` (new, from `pnpm schema:generate`), the generated files of `core/format/generated/`, `schema/README.md` (a sentence in the paragraph on version 19). `core/model/known-keys.json` does not change, because no field is new.
- **GREEN approach:** reword the two comments, raise the constant, generate. The comment on `SurfaceTreatment` adds the coverings of interior walls to the registries it lists, and the repeat of a paper, the bead spacing, the board width, and the tile height to the units of `scale`. The comment on `Project.paint` keeps every key form it has. It names the two keys and the draw order of a stretch toward a room: the whole side, then the walls of its room, then the walls of its story. It says that an entry whose room record is missing is kept and shows nowhere.
- **Then one `docs:` commit** (after a pass with the `humanizer` skill): the `SurfaceTreatment` entry of section 4.1 of `docs/specs/2026-06-10-vernacular-floor-plan-format.md` names the two keys, the draw order, what a reader does with an entry whose room record or story is gone, and the revision, and cites ADR-0314. It replaces the sentence of that entry that says a face toward a room draws the whole-side entry only. The entry does not describe `brick` yet; that text belongs to the plan of the brick bonds. Subject: `docs: describe the two wall keys of a room in the file format`.
- **Commits:** `test: store and reload a finish for the walls of a room`, `feat: publish a schema revision with the walls of a room and of a story`.
- [ ] RED, GREEN, BLUE, format commit

### Cycle 3b: A file whose stories share an id keeps the wall coverings of each story (built inside cycle 2)

`core/format/codec/painted-ids.ts` lists the paint keys that follow a copied floor or a copied room record: `FLOOR_PAINT_KEYS` with `satisfies Record<FloorSurfaceKind, PaintKeyOf>` and `ROOM_PAINT_KEYS` with `satisfies Record<RoomSurfaceKind, PaintKeyOf>`. Cycle 2 does not compile without a row for `story-walls` in the first and one for `room-walls` in the second, and the two rows are all of the code of this cycle. So it has no commits of its own: its cases land in the RED commit of cycle 2, and its rows in the GREEN commit.

- **Behavior:** a file in which two floors have one id is read with an id of its own for each later floor (`withOwnFloorIds`, `core/format/codec/own-floor-ids.ts`). Each later story gets the finishes of the shared id, and each copy of a room record gets those of the record. The two wall keys follow the same rule.
- **Test files,** all in `core/format/codec/`: `decode-document-shared-floor-id-finishes.test.ts` (case 1), `decode-document-shared-floor-id-room-finishes.test.ts` (cases 2, 3, and 5), `decode-document-shared-floor-id-stale-ids.test.ts` (case 4). They have 66, 74, and 64 lines, so no new file is needed. `decode-document-shared-floor-id-room-walls.test.ts` is about the walls that bound a room; leave it.
- **Public signatures:** none new. `projectRead`, `roomOn`, and `withRoomWalls` of `core/format/codec/shared-floor-id-read-test-support.ts`; `SHARED_FLOOR_ID` (`floor-ground`), `groundStory`, `upperStory`, and `projectWithFloors` of `core/model/shared-floor-id-test-support.ts`; `surfaceKey` and `roomSurfaceKey`.
- **Cases:**
  1. Three stories of one id and a `story-walls` entry of that id: each later story has an equal entry under its own id, and the first keeps its own.
  2. Stories with the same walls and a record with a `room-walls` entry: each copy of the record has an equal entry under its own id, beside the copies of `room-floor` and `room-ceiling`.
  3. A record that moves to a later floor, with no copy, keeps its `room-walls` entry under its id.
  4. A floor id that only a `story-walls` key names counts as taken: with an entry `story-walls:floor-ground-2` and no such floor, the later story becomes `floor-ground-3`. This is a row of the table there, and its helper `finishOf` takes the kind.
  5. A record id that only a `room-walls` key names counts as taken: `room-walls` joins the `it.each` list of kinds in the group on the finish of a removed record.
- **No edit:** `own-floor-ids.ts`, `floor-ids-in-use.ts`, `room-records-on-each-floor.ts`, and `finish-regions-on-each-floor.ts`. The first two read the tables, and a finish region is copied by its scope and not by the kinds of paint. Run every test file of `core/format/codec/` whose name starts with `decode-document-shared-floor-id`.
- [ ] with cycle 2

### Cycle 4: Each stretch of a wall side knows its room and what it draws

- **Behavior:** decisions 4 and 5.
- **Kind:** red-green-blue. Hard (geometry).
- **Test files:** `core/scene/indoor-faces.test.ts` (new), `core/scene/drawn-indoor-faces.test.ts` (new).
- **Public signatures** (new, exported from `core/index.ts`):

  ```ts
  export interface IndoorFace {
    /** As a `wall-face` ref takes it, with no `wall:` prefix. */
    wallId: string
    side: 'left' | 'right'
    /**
     * Along the wall from its start, in millimeters, between junctions on the center line, as in
     * `OutdoorFace`. The visible face ends up to half a neighbor's thickness from there.
     */
    fromMm: number
    toMm: number
    room: { readonly id: string; readonly floorId: string; readonly recordId?: string }
  }
  export function indoorFaces(geometry: FloorPlanGeometry): IndoorFace[]

  export interface DrawnIndoorFace extends IndoorFace {
    /** The surface whose finish the stretch draws; the whole side when nothing is painted. */
    surface: SurfaceRef
  }
  export function drawnIndoorFaces(
    geometry: FloorPlanGeometry,
    paint: PaintMap | undefined,
  ): DrawnIndoorFace[]
  ```

- **Needs:** cycle 2, for the two refs that `drawnIndoorFaces` names.
- **RED cases for `indoorFaces`,** on the house of `core/scene/outdoor-faces-test-support.ts` (`HOUSE_WALLS`: 100 mm thick, 6000 by 4000 mm, drawn counterclockwise; with `wall`, `ringWalls`, `roomRecord`, `geometryWithRecord`, and `facesOfFloor`). Distances to the nearest millimeter. The faces come in the order of the walls in the geometry; within a wall the `left` faces come first and then the `right`, each from the start of the wall. A face of a bay facet has the wall id of the facet (`bay:<bay id>:facet:<index>`), as its outdoor face has, and `room.floorId` is `geometry.floorId`:

  | Case                                                                 | Indoor faces                                                                                       |
  | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
  | The house                                                            | `left` of each wall, whole length, the one room                                                    |
  | The same with `south` drawn the other way                            | `south` has `right`                                                                                |
  | A partition from (3000, 0) to (3000, 4000)                           | `south` left 0 to 3000 and 3000 to 6000 with two rooms; the partition has one room on each side    |
  | A stub from (3000, 0) to (3000, 2000)                                | both sides of the stub; `south` left stays one face of 0 to 6000                                   |
  | A free-standing wall in the room                                     | both sides                                                                                         |
  | A ring of walls from (2000, 1000) to (4000, 3000) in the house       | the outer side of each ring wall has the house room, the inner side the room of the ring           |
  | A free wall inside that ring                                         | both sides, the room of the ring                                                                   |
  | The ring with a record of purpose `courtyard`                        | nothing toward the courtyard; the outer sides keep the house room                                  |
  | A wall from (3000, 2000) out through `south` to (3000, -2000)        | both sides, 0 to 2000 only                                                                         |
  | A garden wall away from the house; three walls that close no room    | none                                                                                               |
  | `houseFloor([southBay()])` from `core/bay/bay-house-test-support.ts` | `south` left 0 to 2800 and 5200 to 8000, both sides of 2800 to 5200, and the inner side of a facet |
  | A bay whose room has a record of purpose `courtyard`                 | nothing on `south`                                                                                 |
  | A room bound to a record                                             | `room.recordId` is set and `room.id` is that of `geometry.rooms`                                   |
  | A room with a stored custom outline                                  | the same as without the outline                                                                    |

  The stretch of an open bay is always a face of its own. Then for every case: the outdoor and the indoor faces of a side do not overlap, and together they cover each edge of the wall.

- **RED cases for `drawnIndoorFaces`,** on the house with the partition: with an entry for the whole side, the room walls, and the story walls, each alone and all together, the first in that order wins. The room walls of the left room do not reach the right one. A room with no record draws the story walls. No paint gives the whole side. The entry of the exterior region or of the story cladding changes nothing.
- **Sweeps and fixtures in the same step:** none. `outdoor-faces.test.ts` and its neighbors stay green with no edit. A record binds only when its boundary names every wall of the room and no other. A support file `core/scene/indoor-faces-test-support.ts` with a line for each face (as `faceLines` gives for the outdoor faces, but without its sort, because the order is part of this contract) lands in the RED commit.
- **Implementer may touch:** `core/scene/indoor-faces.ts` (new), `core/scene/outdoor-faces.ts` (119 of 300 lines; only to move what both share: `WallPiece`, `wallPieces`, `roofedRoomTest`, `joinedPieces`), one new module beside them for the shared pieces, `core/index.ts`.
- **GREEN approach:** share `wallPieces` and the room test with the outdoor faces, so one rule decides both. Give each side of a piece a verdict: outdoors, or the roofed room it belongs to. `roofedRoomTest` answers true or false today; let the shared form return the room at the point, and let the outdoor faces ask whether there is one. It walks `derivePlanRooms(network)` by the index of `geometry.rooms`, so the room is there. Add one piece for each `openStretches` entry (`from` and `to`) of the network wall, with no room beside it, and give both of its sides the point test. Add these pieces for the indoor faces only: `outdoorFaces` must not change. `joinedPieces` joins by the junction alone, which is right outdoors; for a side toward rooms, join neighbors that meet and have the same room. The draw list is the whole side, the `room-walls` ref when the room has a record, and the `story-walls` ref, through `surfaceDrawnAs`.
- **Commits:** `test: name the room along each stretch of a wall side`, `feat: name the room along each stretch of a wall side and the finish it draws`.
- [ ] RED, GREEN, BLUE

## Part B: the views

### Cycle 5: The 3D view draws the finish of a room on its walls

- **Behavior:** decision 4 in 3D. A pick is unchanged.
- **Kind:** red-green-blue. Hard.
- **Test files:** `engine/scene/indoor-wall-faces.test.ts` (new), `engine/scene-view/scene-view-room-walls.test.ts` (new), `app/harness-paint-wall-covering.test.ts` (new).
- **Public signatures:**

  ```ts
  // engine/scene/wall-builder.ts: WallBuildInput and FloorWallsInput gain, and HeadBandInput of wall-head-band.ts too
  indoor?: readonly DrawnIndoorFace[]
  // exist: buildFloorWalls(input), sceneOnce(graph, { paint, images }), pickScene(raycaster, root), surfaceTableOf(mesh),
  // OutdoorWalls { faces, paint } as the field `outdoor` of the same inputs
  // app/harness-paint.ts: resolveHarnessPaint('wall-covering:<id>') gives one entry, story-walls:demo
  ```

- **RED cases for the builder,** with nodes and faces of one derived project and `RecordingProvider`. `engine/scene/outdoor-wall-faces-test-support.ts` has `paintOn`, `clicked`, `seen`, and the looks; its `cladWalls` passes no indoor faces, so a support file `engine/scene/indoor-wall-faces-test-support.ts` with a builder that passes `outdoor` and `indoor` of one geometry lands in the RED commit:
  1. In the house with the partition, the two parts of the inner side of `south` draw the finishes of their own rooms, and so do the two sides of the partition.
  2. A whole-side entry wins on its side for both rooms.
  3. A wall with a window and a door: the pieces over and under the openings draw the finish. Reveals, tops, ends, and junction fills stay neutral.
  4. The outer side draws its cladding list and never the finish of a room.
  5. The band over a bay draws the finish of the room on both faces, also with a story cladding stored.
  6. A covering with a pattern has the texture coordinates that the same pattern gives as a whole-side entry.
  7. A pick on a face toward a room gives the whole side of the wall, painted or not.
  8. With no `indoor` the result equals today's.
- **RED cases for the view.** Derive every graph of one view with one `createSceneGraphDeriver`:
  1. A paint change of `room-walls` recolors the walls of that room and no other.
  2. Removing the partition gives both parts of `south` the finish of the merged room.
  3. The first name of a room, which makes its record, keeps the wall group the same object.
  4. A `tiled-image` on `room-walls`, with its image ready, draws on the walls of that room.
- **RED cases for the harness:** `wall-covering:beadboard` gives `treatmentForPattern` of the entry; an unknown id, no id, and `slate` give `undefined`.
- **Sweeps and fixtures in the same step:** none expected. Tests that build walls with images and no paint pass no faces, and `wall-head-band.test.ts` and `wall-builder-bay-head.test.ts` pass no `indoor`.
- **Implementer may touch:** `engine/scene/indoor-wall-sections.ts` (new, beside `engine/scene/outdoor-wall-sections.ts`), `engine/scene/outdoor-wall-sections.ts` (only to export what both joins share), `engine/scene/wall-builder.ts` (one call, and `'indoor'` in the `Pick` of `FloorWallsInput`), `engine/scene/wall-head-band.ts`, `engine/scene-view/wall-element-builder.ts`, `app/harness-paint.ts` (212 of 300 lines: the store and its row in `PREFIXED_PAINT_STORES`). `buildWalls` runs the join after the tops are cut to a roof, so `engine/scene/wall-cut-top.ts` and `engine/scene/wall-opening-cut-top.ts` need no edit.
- **GREEN approach:** `withIndoorFaces(sections, { host, path }, indoor)` in the new module follows `withOutdoorFaces`: it finds the drawn indoor face at the middle of the piece. A section with a whole-side ref takes `ref: face.surface` and `pickRef: section.pickRef ?? section.ref`, so that the pick and the texture coordinates still read the whole side. `buildWalls` calls it after `withOutdoorFaces`; no stretch is in both lists. The band over a bay is built by `headBand` in `wall-head-band.ts` with `buildWallPrism`; it needs `wallPrismSections` and `buildWallSectionMesh` in its place, and takes the indoor join and not the outdoor one. A head that a roof cuts away whole has no band. `wallBuilder` passes `drawnIndoorFaces(planGeometry, paint)`, and `WallBuildRecord` keeps them: in the reuse check, beside `sameFaces` of the field `faces`, compare wall id, side, the two distances, and `surfaceKey(surface)`, never the room or the record id. `withWallFaceUvs` reads the side from `pickRef ?? ref` since #1788. The harness store follows `floorPatternPaintStore`.
- **Commits:** `test: draw the finish of a room on its walls in the 3D view`, `feat: draw the finish of a room on its walls in the 3D view`.
- [ ] RED, GREEN, BLUE

### Cycle 6: The plan shows the finish of a room as the strip along its walls

- **Behavior:** each stretch toward a room has a strip in the first color of what it draws. The active room or story walls are marked.
- **Kind:** red-green-blue.
- **Test files:** `editor/plan/use-surface-paint-layer-rooms.test.tsx` (new), `tests/cross-layer/room-finish-in-every-view.test.ts` (one case).
- **Public signatures (they exist):** `useSurfacePaintLayer(outdoor: StoryOutdoorFaces | null)`; `useStoryOutdoorFaces(planGeometry)` in `editor/plan/use-story-outdoor-faces.ts`, which `plan-view.tsx` calls for the layer; `drawPlan` with the option `surfacePaint`; `wallFaceFinish(paint, outdoor)` and `StoryOutdoorFaces` in `editor/plan/wall-face-finish.ts`; `markOf(surface, outdoor, role)` in `editor/plan/marked-faces.ts`; `fillsOf(recorder, style, viewport): Point[][]` in `editor/plan/face-strip-test-support.ts`, which gives the filled rings of one color in plan millimeters. Pass the layer of the hook on unopened. A finish strip reaches 4.25 px from the face, and the mark of the active surface is brass from 4.25 to 6.25 px. New here: `StoryOutdoorFaces` gains the optional field `indoor?: readonly DrawnIndoorFace[]`, so the two functions keep their parameters.
- **RED cases,** on a session with the partitioned house:
  1. A finish on the left room: strips along its four walls, on its side only, and along `south` only from 0 to 3000. Nothing on the right.
  2. A door in one of those walls cuts the strip at its jambs.
  3. A whole-side entry replaces the color of the room on its side. A pattern gives its first color, and an image its tint.
  4. The outer side keeps the strip of its cladding.
  5. With `room-walls` of the left room active, the mark runs along the stretches of that room, and the finish strip under it stays in view. With `story-walls` active it runs along every stretch toward a room, and none is marked for the walls of another story. Neither draws the centerline of a wall.
  6. A paint dispatch and its undo change the strips at once. A pan of the plan builds no new layer.
  7. Cross-layer: the hex of each strip equals the color of the same stretch in 3D for a plain color.
- **Sweeps and fixtures in the same step:** the cases of `editor/plan/marked-faces.test.ts` and `editor/plan/wall-face-finish.test.ts` that build a `StoryOutdoorFaces` stay as they are, because the new field is optional, and so do the literals of the layer in the tests and in `tests/performance/reference-plan-scene.ts`. The case of `use-surface-paint-layer.test.tsx` that counts the calls of `outdoorFaces` for each geometry stays; the new faces are built once for each pair of paint and geometry.
- **Implementer may touch:** `editor/plan/use-surface-paint-layer.ts`, `editor/plan/use-story-outdoor-faces.ts`, `editor/plan/plan-view.tsx` (the call of the hook only), `editor/plan/wall-face-finish.ts`, `editor/plan/marked-faces.ts`, `editor/plan/draw-surface-paint.ts`.
- **GREEN approach:** `wallFaceFinish` of #1409 already answers by the distance along a side. Off the outdoor faces it gives the whole-side entry; let it give the entry of the `indoor` stretch at that distance. `useActiveWallSurface`, a private function of `use-surface-paint-layer.ts`, lets the two new kinds through, and `markOf` marks the stretches of the room (by `room.id`) or of the story. `useStoryOutdoorFaces` has the plan geometry and `useSurfacePaintLayer` has the paint. Memoize `drawnIndoorFaces(planGeometry, paint)` on both where they meet, with the outdoor faces still built once for each geometry, and put it in the object that the layer gets as `outdoor`.
- **Commits:** `test: show the wall finish of a room in the plan`, `feat: draw the wall finish of a room along its walls in the plan`.
- [ ] RED, GREEN, BLUE

## Part C: the inspectors of a room and a wall

### Cycle 7: The values control knows the interior coverings

- **Behavior:** the control that sets the mortar and the size of a cladding does the same for a covering, under the names of the specification.
- **Kind:** red-green-blue.
- **Test files:** `editor/paint/cladding-values-coverings.test.tsx` (new), `editor/paint/cladding-values.stories.tsx`.
- **Public signature (exists):** `<CladdingValues surface treatment recent preferences dispatch />` in `editor/paint/cladding-values.tsx`. It keeps its name and its props. The size field needs an `EditorSessionProvider`; `editor/paint/cladding-values-test-support.tsx` and `cladding-values-size.test.tsx` show the setup.
- **RED cases,** with `treatmentForPattern` of each entry on a whole wall side:
  1. A paper has a group named "Pattern color" with a search field labeled "Search pattern colors". A tile has "Grout" with "Search grout colors". The chip of the stored second color is pressed. A click dispatches one `paint/assign` that changes `colors[1]` alone.
  2. Beadboard and horizontal boards have no color group.
  3. The size field is labeled Repeat for both papers, Bead spacing for beadboard, Board width for horizontal boards, and Tile height for both tiles. It shows `scale` in millimeters or in inches by the units of the project, and over a live session a typed value changes `scale` alone in one undo step. A value that the field refuses leaves the stored `scale`.
  4. Plaster renders nothing.
  5. Clapboard still reads Exposure, though it is wood with a `laps` motif as horizontal boards are. Coursed stone and a brick bond still read Mortar and Course height.
- **Sweeps and fixtures in the same step:** none; `cladding-values.test.tsx` and `cladding-values-size.test.tsx` stay green with no edit. New stories: `StripedWallpaper`, `SubwayTile`, `Beadboard`.
- **Implementer may touch:** `editor/paint/cladding-values.tsx`, and one new module beside it for the names if the component file may not hold them.
- **GREEN approach:** the control finds its entry in `builtinCladdingPatterns` alone today; look the id up there and then in the coverings. `wood` is a material of both families, so keep one table of names for each family: the group, the search field, and the size. In the table of the coverings wood parts Bead spacing (`seams`) from Board width (`laps`) by motif, as `sizeLabelFor` parts Board spacing from Exposure for the claddings. `SIZE_LABELS` and `MORTAR_MATERIALS` hold the masonry of the claddings; the controls for the size of a brick, still to come in the plan of the brick bonds, edit the same file. The color group of `MortarColor` takes its legend and its search label from the table.
- **Commits:** `test: set the pattern color, the grout, and the size of a wall covering`, `feat: set the pattern color, the grout, and the size of a wall covering`.
- [ ] RED, GREEN, BLUE

### Cycle 8: The room inspector finishes the walls of a room

- **Behavior:** decision 6, with the second color and the size of a covering.
- **Kind:** red-green-blue. Hard (many cases).
- **Test files:** `editor/plan/room-finish-section-walls.test.tsx` (new), `editor/elements/room/room-inspector-walls-finish.test.tsx` (new), `editor/paint/without-own-finish.test.ts` (new), `editor/paint/entity-surface-rooms.test.ts`, `editor/plan/room-finish-section.stories.tsx`.
- **Public signatures:**

  ```ts
  // editor/plan/room-finish-section.tsx: RoomFinishSectionProps holds room (id, floorId, recordId),
  // treatmentFor, ownTreatmentFor, recent, and dispatch. `room` also picks `openToSky`, and three props are new
  preferences: UnitPreferences
  /** The whole sides toward this room, or toward any room of the story, that have a finish of their own. */
  ownWallFaces: (scope: 'room' | 'story') => readonly SurfaceRef[]
  /** Takes the own finish off these sides. */
  resetWallFaces: (faces: readonly SurfaceRef[]) => void

  // editor/paint/without-own-finish.ts (new)
  export interface StoryWallPaint extends StoryExterior {
    readonly paint: Project['paint']
  }
  /** The changes that remove the entries of these whole sides and leave the look of the outdoor faces and gables that draw them. */
  export function withoutOwnFinish(
    sides: readonly { wallId: string; side: 'left' | 'right' }[],
    story: StoryWallPaint,
  ): SurfaceEntryChange[]

  // editor/paint/entity-surface.ts: the room also gives `openToSky`, and the result can be 'room-walls'
  export function targetKindForRoom(
    active: SurfaceRef | null,
    room: Pick<RoomSceneNode, 'floorId' | 'openToSky'>,
  ): RoomSurfaceKind

  // exist: renderInspectorOn(project) of editor/shell/inspector-test-support.tsx, twoRoomProject(),
  // setSurfaceEntries(changes: readonly SurfaceEntryChange[], description), isSurfaceOfStory(surface, floorId),
  // outdoorFacesOfStory(graph, floorId), exteriorRegionRef(wallId, side), useRoomFinishTarget(room)
  // paintTargetForSelection(selectedIds, active, scene: PaintTargetScene) // { graph, paint, selectedBefore? }
  // isSurfaceOfSelection(surface, selectedIds, graph: Pick<SceneGraph, 'walls' | 'rooms' | 'planGeometry'>)
  ```

- **RED cases:**
  1. "Surface" reads Floor, Walls, Ceiling. Walls with "This room" makes the room's `room-walls` ref active, and with "All rooms on this floor" the `story-walls` ref. Each switch keeps the choice of the other.
  2. A room that is open to the sky has Floor and Ceiling only. If its walls are the active surface, "Surface" shows Floor.
  3. Walls list the group "Wall covering" with every covering and "Plain color". The installed images show, and the sheen shows for a plain color only.
  4. The line of text for a room with its own wall finish: "This room has its own wall finish." The other two texts are those of the floor.
  5. With Walls chosen and faces with their own finish: "1 wall face keeps its own finish." or "3 wall faces keep their own finish.", and a button "Reset them". Neither shows for the floor, or with no such face.
  6. Over a session: striped wallpaper on the left room stores one `room-walls:` entry and one record, and "This room" and "Walls" stay chosen. "Same as all rooms" removes both.
  7. Over a session: two faces toward the left room and one toward the right have entries. "Reset them" in "This room" removes the two in one undo step and leaves the third; in "All rooms on this floor" it removes all three. A side with no stretch toward a room is never counted.
  8. `paintTargetForSelection`: with the walls of room A or of the story active, selecting room B of the same story gives B's walls. A room of another story, or one open to the sky, gives its floor. `targetKindForRoom` gives `'room-walls'` for those two active surfaces and a roofed room of that story, and `'room-floor'` for the same room when it is open to the sky. `isSurfaceOfStory` is true for the `story-walls` ref of the floor and false for that of another floor. `isSurfaceOfSelection` is true for B's walls and those of its story and false for A's. For a room open to the sky it is false for its `room-walls` ref and for the `story-walls` ref.
  9. Walls in striped wallpaper show Pattern color and Repeat, and in subway tile Grout and Tile height. A change writes the `room-walls` or `story-walls` entry with that one value changed. A room that shows the paper of its story writes a copy for the room and leaves the entry of the story. The floor and the ceiling show neither.
  10. Over a session with `houseFloor([southBay()])` and a color on the whole side `south` right, which is outdoors beside the bay and in the room over it: the line reads "1 wall face keeps its own finish." "Reset them" removes the whole-side entry and stores its treatment under `wall-face:south:right:exterior`. One undo brings the whole-side entry back alone.
  11. With Walls chosen, a line under the pickers reads "For one wall, select the wall and choose This wall." It does not show for the floor or the ceiling.
  12. "Reset them" and "Same as all rooms" take their own button away. After each, the focus is on the pressed option of "Applies to". The line with the count has `role="status"`, so a screen reader says the new count.
- **RED cases for `withoutOwnFinish`:** a side with no outdoor face gives one removal. A side with one that draws the whole-side entry gives the removal and the same treatment under its `exteriorRegionRef`. A side whose outdoor face draws its own or its story's cladding gives the removal only. A side with no entry gives nothing. A side with no outdoor face that a gable draws gives the removal and the same treatment under its `exteriorRegionRef`; a gable that draws its own finish, its wall's cladding, or its story's cladding gives the removal only.
- **Sweeps and fixtures in the same step:** the cases that list the buttons of "Surface" (grep `Ceiling` in `editor/plan/room-finish-section*.test.tsx` and `editor/elements/room/room-inspector-finish.test.tsx`); the render sites of `RoomFinishSection` get the three props: `editor/plan/room-finish-section-test-support.tsx`, `room-finish-section.stories.tsx`, and each of `room-finish-section.test.tsx`, `room-finish-section-scope.test.tsx`, `room-finish-section-clear.test.tsx`, and `room-finish-section-pattern-swatches.test.tsx` that renders the section itself. Those that show a paper or a tile stand in an `EditorSessionProvider`, because the size field needs one. The calls of `targetKindForRoom` in `entity-surface-rooms.test.ts` keep their results, because a room that does not say `openToSky` counts as roofed. `use-entity-surface-bridge-rooms.test.tsx` stays green with no edit. New stories: `WallsOfTheRoom`, `WallsWithFacesOfTheirOwn`.
- **Implementer may touch:** `editor/plan/room-finish-section.tsx`, new `editor/plan/own-wall-faces.tsx` (the line with the count and "Reset them") with one entry in `scripts/story-coverage/uncovered-components.ts` that names the story `WallsWithFacesOfTheirOwn`, `editor/plan/use-room-finish-target.ts`, `editor/elements/room/room-inspector.tsx`, `editor/paint/without-own-finish.ts` (new), `editor/paint/entity-surface.ts`, `editor/paint/pattern-picker.tsx` (the legend rows of `room-walls` and `story-walls`).
- **GREEN approach:** the inspector takes the plan geometry of the room's story from `useSceneGraph().planGeometry`, the entry with the `floorId` of the room, and derives the faces in a `useMemo` on it, as the wall inspector does for the outdoor faces. It takes the outdoor faces and the gable walls of `StoryWallPaint` from `storyExteriorOf(graph, floorId)`. A gable draws a whole side when `surfaceDrawnAs(paint, [gable.outside, ...gable.outsideFallbacks])` is that side. It reads the faces from `indoorFaces` and keeps the sides that have an own entry, each side once. It already has the unit preferences, from `preferencesForUnits(project.meta.units)`. `useRoomFinishTarget` gets the third kind from `targetKindForRoom`, and `isSurfaceOfStory` knows the `story-walls` ref, so the two switches need no state of their own. "Reset them" dispatches one `setSurfaceEntries(withoutOwnFinish(...), description)`. That command throws for the surface of a room, so it may only get `wall-face` refs. The section mounts `CladdingValues` with the finish it shows and the edited ref. A room can become a courtyard while its walls are the target. The section then shows Floor, so `isSurfaceOfSelection` must be false, or the library stores an image on walls that nothing shows. The kind of the active surface maps to the kind of the next room through one table: floor, walls, or ceiling. The focus of case 12 moves in the handler of the click, as `editor/elements/porch/porch-steps-list.tsx` moves it after a step is removed.
- **Commits:** `test: finish the walls of a room from its inspector`, `feat: finish the walls of one room or of every room on a floor from the inspector`.
- [ ] RED, GREEN, BLUE

### Cycle 9: A click on a wall in a room starts on the walls of that room

- **Behavior:** decision 7, for the click in the 3D view and for the selection.
- **Kind:** red-green-blue. Hard (the paint target).
- **Test files:** `engine/scene/pick-scene.test.ts`, `core/scene/indoor-face-at.test.ts` (new), `core/paint/indoor-face-surfaces.test.ts` (new), `bridge/react/scene-selection-room-walls.test.ts` (new), `editor/paint/entity-surface-walls.test.ts` (new).
- **Public signatures:**

  ```ts
  // engine/scene/pick-scene.ts: ScenePick gains
  /** Where the hit lies, in plan millimeters, or null when nothing was hit. */
  point: Point | null

  // core/scene/indoor-faces.ts
  /** The stretch toward a room that holds a place along a wall side, or the first stretch of the side with no place. */
  export function indoorFaceAt(
    faces: readonly IndoorFace[],
    place: { wallId: string; side: 'left' | 'right'; alongMm?: number },
  ): IndoorFace | undefined

  // core/paint/indoor-face-surfaces.ts (new)
  /** The surface a wall in a room starts on: its whole side when that has an entry, else the walls of the room. */
  export function indoorFaceStartSurface(face: IndoorFace, paint: PaintMap | undefined): SurfaceRef

  // exist: roomSurfaceRef(kind, room), worldToPlan(world), distanceAlongWall(wall, point),
  // commitSelectionAt(event, deps) with the optional dep readScene(): { graph, paint },
  // surfaceSelection.getActiveSurface(), pickIn(root) and centerClick() of bridge/react/scene-pick-test-support.ts,
  // paintTargetForSelection(selectedIds, active, scene: PaintTargetScene), isSurfaceOfSelection(surface, selectedIds, graph)
  ```

- **RED cases for the pick and the two functions:**
  1. `pickScene` gives the hit on a wall as a point in plan millimeters, on a story with an elevation too, and `null` with no hit.
  2. `indoorFaceAt` on the house with the partition: 1000 along `south` left gives the stretch of the first room and 4000 that of the second. A place on an outdoor stretch gives `undefined`. With no place it gives the stretch from 0.
  3. `indoorFaceStartSurface` gives the `room-walls` ref of the room, with the record id when the room has one and without it when it has none. With an entry under the whole side it gives the whole side. An entry of the room or of the story does not change the answer.
- **RED cases for the click,** with `commitSelectionAt`, a stub `pick` that gives the wall, the whole side that was hit, and the point of the hit, and a `readScene` over a session with `twoRoomProject()` (`core/commands/testing/room-finish-fixtures.ts`; `LEFT_POINT` and `RIGHT_POINT` lie in its two rooms):
  1. With nothing selected, a click on the long wall inside the left room selects the wall and makes the walls of the left room the paint target. The same wall clicked inside the right room gives the walls of the right room.
  2. A second click on the same wall in the same room, while the walls of that room are the target, gives the whole side of the wall. A third click keeps it.
  3. A click on another wall of the same room after that gives the walls of the room again.
  4. A wall with an entry on the clicked side gives that whole side at the first click.
  5. A click on an outdoor face follows the rule of #1412 with no change, and so does a click on a wall of a courtyard.
  6. A free-standing wall in a room gives the walls of the room from either side. The band over the head of a bay gives the walls of the room behind it.
  7. The perceived color of a first click is asked for with the whole side that was hit, and not with the walls of the room.
  8. A color picked right after case 1 stores one `room-walls:` entry and the record of the room in one undo step, and no `wall-face` entry.
  9. A wall that is one of several selected counts as not selected: a click on it gives the walls of the room, also when they are the target already.
  10. With no `readScene`, or with a point of `null`, the whole side passes through as it is.
- **RED cases for the selection:**
  1. While a wall stays selected, `paintTargetForSelection` keeps the walls of a room as the target when the wall has a stretch toward that room. For a newly selected wall it keeps them only when a stretch of the wall toward that room has that ref as its `indoorFaceStartSurface`, so a wall with a finish of its own on that side starts on itself (Review Focus 9). When the wall has stretches toward that room and none of them has it, the newly selected wall takes the `indoorFaceStartSurface` of the first of those stretches, also when it has an outdoor face: the target stays on its side toward the room in which the user works. A click in the 3D view sets the target by the same function, so its target is kept. In every other case, as when the wall has no stretch toward that room, case 3 answers.
  2. `isSurfaceOfSelection` is true for the `room-walls` ref of each room that the selected wall faces, and false for another room, for a room that is open to the sky, and for the `story-walls` ref.
  3. A wall selected with no surface of its own active, on the house with the partition of cycle 4. A wall with an outdoor face follows the rows of #1412 with no change: its story on a bare story, its exterior region on a clad one. A wall with no outdoor face and a stretch toward a room gives `indoorFaceStartSurface` of the first stretch of its left side, or of its right side when the left has none: the partition gives the walls of the room on its left, and its whole left side when that side has an entry. A wall with no outdoor face and no stretch toward a room, as in a graph with no plan geometry, gives the whole left side. A bay follows the rows of #1412 with no change. The story ref of #1412 that is active on a wall with no outdoor face gives the same surface as a wall with nothing active.
- **Sweeps and fixtures in the same step:** tests that compare a whole pick with `toEqual` gain the point or compare `element` and `surface`: in `engine/scene`, `pick-scene.test.ts`, `pick-through-faded-parts.test.ts`, `pick-through-faded-wall.test.ts`, `pick-wall-occlusion.test.ts`, and `room-slab-band-test-support.ts`; `engine/scene-view/story-band-pick.test.ts`. Each stub of `pick` gets a `point`: `bridge/react/scene-selection.test.ts`, and the stubs that #1412 put in `scene-selection-paint-target.test.ts`, `scene-selection-story.test.ts`, and `tests/cross-layer/cladding-paint-target.test.tsx` (grep `pick:` and `toEqual({ element` once more on the merged branch). The case of cycle 5 "a pick on a face toward a room gives the whole side of the wall" stays true for `surface` and gains the point. A whole side keeps passing through where a stub gives `point: null` or the test passes no `readScene`, so `scene-selection-wall.test.ts`, `scene-selection-component.test.tsx`, and `tests/cross-layer/story-band-paint-target.test.tsx` stay green. In a test of #1412 with a `readScene` and a point, a click on a whole side toward a room now gives the walls of the room. The rows of #1412 that select the whole left side of a partition, in `entity-surface-outdoors.test.ts`, `entity-surface-stories.test.ts`, and `use-entity-surface-bridge-outdoors.test.tsx`, expect the walls of the room on its left where the partition stands in a room; a wall of a graph with no plan geometry keeps the whole left side.
- **Implementer may touch:** `engine/scene/pick-scene.ts`, `core/scene/indoor-faces.ts`, `core/paint/indoor-face-surfaces.ts` (new), `core/index.ts`, `bridge/react/scene-selection.tsx`, new `bridge/react/room-walls-click-target.ts` (the rule of a click on a wall in a room, so that `scene-selection.tsx` stays under 300 lines), `editor/paint/entity-surface.ts`, `editor/paint/outdoor-paint-target.ts` (the row that gave the whole left side), new `editor/paint/indoor-paint-target.ts` (the rows of a wall in a room).
- **GREEN approach:** `pickScene` maps `hit.point` with `worldToPlan`. In `paintTargetFor`, a picked whole wall side with a point and a `readScene` asks `indoorFaceAt` over `indoorFaces` of the plan geometry of the wall's story (the entry of `graph.planGeometry` with the `floorId` of the wall node), with `distanceAlongWall` of the wall node and the point. With a stretch, the target is `indoorFaceStartSurface`, except when the wall is the one selected entity and the active surface is that start surface or the whole side that was hit: then it is the whole side. This is the rule of a roof and its planes (ADR-0271) for a room and its walls. With no stretch, no point, or no `readScene`, the rule of #1412 answers, and it passes a whole side through. `SceneSelection` already passes `readScene` since #1412. A wall owns the `room-walls` refs of the rooms along it in `paintTargetForSelection` and `isSurfaceOfSelection`. The rows of selection case 3 replace the row of #1412 that gives the whole left side; the hook `useEntitySurfaceBridge` needs no edit, because it already passes the graph and the paint.
- **Commits:** `test: start a click on a wall on the walls of its room`, `feat: start a click on a wall in a room on the walls of that room`.
- [ ] RED, GREEN, BLUE

### Cycle 10: The wall inspector starts on the walls of the room and narrows to one wall

- **Behavior:** decision 7, with the second color and the size of a covering.
- **Kind:** red-green-blue. Hard (many cases).
- **Test files:** `editor/plan/wall-applies-to.test.ts` (new), `editor/elements/wall/wall-inspector-coverings.test.tsx` (new), `editor/library/use-texture-apply-coverings.test.tsx` (new), `editor/paint/pattern-picker.test.tsx`, `editor/paint/pattern-picker-swatches.test.tsx`, `editor/plan/wall-finish-section.stories.tsx`.
- **Public signatures:**

  ```ts
  // editor/plan/wall-applies-to.ts (new)
  export interface AppliesToOption {
    id: string
    label: string
    /** The surface that the option makes active. */
    surface: SurfaceRef
  }
  /** The options of "Applies to" under a letter, in order. A later feature adds to the end. */
  export function indoorAppliesToOptions(face: IndoorFace): AppliesToOption[]

  // editor/plan/indoor-wall.ts (new)
  export interface IndoorWall {
    /** The stretches of this wall toward rooms and what each draws, in the order of `drawnIndoorFaces`. */
    readonly faces: readonly DrawnIndoorFace[]
    /** The paint, the outdoor faces, and the gable walls of the story of the wall, as `withoutOwnFinish` takes them. */
    readonly story: StoryWallPaint
    readonly preferences: UnitPreferences
  }

  // editor/plan/wall-finish-section.tsx: WallFinishSectionProps holds wallId, treatmentFor, recent,
  // dispatch, and outdoor?: OutdoorWall, and gains
  /** Absent for a wall with no stretch toward a room. */
  indoor?: IndoorWall | undefined

  // exist: renderInspectorOn(project), with the wall selected; treatmentForPattern(pattern);
  // useTextureApply(), which gives canApply, activeTexture, and apply(item);
  // outdoorWall(overrides) of editor/plan/outdoor-wall-test-support.ts
  ```

  Look at the screen and at `session.getProject().paint`, not at props.

- **RED cases for the options:** a face in a room gives "All walls of the room" with the `room-walls` ref and then "This wall" with the whole side, in that order and with stable ids.
- **RED cases for the inspector:**
  1. A partition shows A and B. Under each letter, "Applies to" is the first control and reads "All walls of the room" and "This wall". Both list the group "Wall covering" with every covering. The outside of an outer wall keeps "This story" and "This wall" and lists claddings and no paper; its letter lists papers and no brick. A letter whose side has no stretch toward a room, as on a section with no `indoor`, has no "Applies to", and its controls work on the whole side.
  2. With no active surface, or with a surface of another wall, the section shows its first option, as in #1412. When that is a letter, "All walls of the room" is pressed for the room along the first stretch of that side, the controls show and write the finish of that room, and nothing becomes active until a choice or a click on an option. A click on a letter makes `indoorFaceStartSurface` of the first stretch of that side active, or the whole side when the side has no stretch. In the app, the selection rule of cycle 9 has made that surface active before the section shows.
  3. A covering chosen there, over a session with `twoRoomProject()`, stores one `room-walls:` entry and the record of that room in one undo step. No `wall-face` entry is stored, the other room has nothing, and "All walls of the room" stays pressed.
  4. "This wall" makes the whole side active and stores nothing. A covering chosen then goes under the whole side in one undo step, and the entry of the room and the other face stay as they were.
  5. A side with an entry of its own starts on "This wall". The button "Same as the room" shows there and removes the entry, and "All walls of the room" is pressed after it.
  6. Under "This wall", a face with no finish of its own in a room with one shows the covering and the color of the room as chosen, with the line "This wall shows the finish of its room." A color pick stores a copy for the side with that color, and the line goes.
  7. Under "All walls of the room", a side with an entry of its own shows the line "This wall keeps its own finish." and the button "Same as the room".
  8. A side along two rooms: after a click inside one of them (cycle 9), "All walls of the room" stands for that room. From the plan it stands for the room along the first stretch. A line reads "This side runs along 2 rooms. Click the wall inside a room to choose that room." Under "This wall", with different finishes in the two rooms, nothing is shown as chosen, and the line reads "This wall runs along rooms with different finishes." With the same finish in both rooms it is shown as chosen, and the line reads "This wall shows the finish of its rooms."
  9. A face with no finish anywhere has no line and no button.
  10. A paper shows Pattern color and Repeat, and a tile Grout and Tile height, under both options. A change writes the entry of the option that is pressed, with that one value changed. A room that shows the paper of its story gets a copy, and the entry of the story stays.
  11. The button "Same as the room" shows for every side with an entry of its own. On `south` right of `houseFloor([southBay()])`, with a color on that whole side and no cladding, it removes the whole-side entry and stores its treatment under `wall-face:south:right:exterior`, in one undo step. With a cladding on the story only the whole-side entry goes.
  12. The picker for a whole wall side and for the walls of a room is a group named "Wall covering". For a ceiling it renders nothing.
  13. "Applies to" is a group with that name. Tab reaches its options right after those of "Wall face", Enter or Space presses the option in focus, and the pressed option says so with `aria-pressed`.
  14. "Under this light" shows for a click on the face under both options, because the readout stays on the whole side of the letter, as it stays on the exterior region under Outside (#1412). Its reference is the color that the option shows.
  15. A wall that stands free in a room has that room on both sides. With the walls of that room active, the letter that was chosen last is pressed, and A when none was chosen.
  16. "Same as the room" takes its own button away. After it, the focus is on the pressed option of "Applies to". The lines of cases 6, 7, and 8 have `role="status"`, so a screen reader says them when they appear.
- **RED cases for the library,** with `useTextureApply`:
  1. With the walls of a room active from a selected wall, `canApply` is true and `activeTexture` is the image of the room. Applying an image stores it under the `room-walls` key with the record in one undo step.
  2. Under "This wall", on a face that shows the image of its room, `activeTexture` is that image, and applying it again dispatches nothing. Over the color of a room, applying an image stores it on the side with that color as its tint.
  3. Under "This wall", on a side along two rooms with different finishes, `activeTexture` is `null`.
- **Sweeps and fixtures in the same step:** a render site of `WallFinishSection` that passes no `indoor` keeps the whole side under a letter, so the tests of #1408 and #1412 change only as follows. The cases that expect no pattern group under a letter (`wall-finish-section-outside.test.tsx`) now find "Wall covering". The case of `wall-finish-section-applies-to.test.tsx` in which "Applies to" is absent under a letter stays true for a letter with no stretch toward a room. In the inspector tests over a live session (`wall-inspector.test.tsx`, `wall-inspector-outside.test.tsx`, `wall-inspector-story.test.tsx`), a click on the letter of a wall in a room, and the story ref on a wall that has no outdoor face, give the walls of the room where they gave the whole side. `wall-finish-section.test.tsx`, `wall-finish-section-active-surface.test.tsx`, and `wall-finish-section-textures.test.tsx` render with no `indoor`: check each for a case that counts the groups under a letter. In `pattern-picker.test.tsx`, the row "a wall face" leaves the table "renders nothing for %s, which has no pattern family", which keeps the ceiling of one room. In `pattern-picker-swatches.test.tsx`, the whole wall side moves from the table of surfaces with no swatch to the table of surfaces with patterns, so the shared swatch cases run over the wall coverings, and the ceiling of a story stays in the first table. New stories: `WallThatStartsOnItsRoom`, `PaperedWall`, `WallThatFollowsItsRoom`.
- **Implementer may touch:** `editor/plan/wall-applies-to.ts` (new), `editor/plan/indoor-wall.ts` (new), `editor/plan/wall-finish-section.tsx`, `editor/plan/wall-face-options.ts`, `editor/plan/use-wall-face-option.ts`, `editor/plan/outside-finish-controls.tsx` (only for the list form of its options), new `editor/plan/inside-finish-controls.tsx` (the controls under a letter) with one entry in `scripts/story-coverage/uncovered-components.ts` that names the story `WallThatStartsOnItsRoom`, `editor/elements/wall/wall-inspector.tsx`, `editor/paint/shown-indoor-treatment.ts` (new), `editor/paint/pattern-picker.tsx` (the legend row of a `wall-face` with no region), `editor/library/use-texture-apply.ts`.
- **GREEN approach:** render "Applies to" under a letter from `indoorAppliesToOptions` with the `Segmented` that Outside uses, and give the Outside options the same list form if that costs no test of #1412. The wall inspector builds `indoor` beside `outdoor`, in a `useMemo` on the plan geometry and the paint: the faces of this wall from `drawnIndoorFaces`, the outdoor faces and the gable walls from `storyExteriorOf`, and the unit preferences. The face of a letter is the stretch of that side whose room the active `room-walls` ref names; else the stretch now at the middle of the one whose room walls were active last, when that one is on this wall and side; else the first stretch (`indoorFaceAt` with no place). `use-wall-face-option.ts` holds that last stretch and hands the shown stretch to the controls, so a visit to "This wall" keeps the room. The option that starts pressed is the one whose surface `indoorFaceStartSurface` gives. A click on a letter gives that same surface in `wall-face-options.ts`, where #1408 gave the whole side. Under "All walls of the room" the pickers get `roomSurfaceRef('room-walls', face.room)`, as the room section of cycle 8 gives it to them, so the record rule stays in the paint commands. Under "This wall" the shown finish is the own entry, else the one finish that every stretch of the side draws, compared by content with `sameContentAtEveryDepth` and not by surface key, else none. Put that in `shownIndoorTreatment`, beside `shownOutdoorTreatment` of #1408, and let the section and `useTextureApply` both ask it; the hook takes the faces from `drawnIndoorFaces` over `useSceneGraph()` and `useProjectPaint()`. "Same as the room" dispatches `setSurfaceEntries` with `withoutOwnFinish` of cycle 8 for the one side and `indoor.story`, and moves the focus in the handler of the click. The letter that was chosen last is state of `use-wall-face-option.ts`.
- **Commits:** `test: start the wall inspector on the walls of the room and narrow it to one wall`, `feat: finish all walls of a room or one wall from the wall inspector`.
- [ ] RED, GREEN, BLUE

## Part D: gable walls and trim

### Cycle 11: A roof finishes each gable wall and its trim

- **Behavior:** decisions 8, 9, and 10.
- **Kind:** red-green-blue. Hard (many cases).
- **Test files:** `editor/elements/roof/roof-finish-section-gables.test.tsx` (new), `editor/elements/roof/roof-finish-section-trim.test.tsx` (new), `editor/elements/roof/roof-inspector-gable-finish.test.tsx` (new), `editor/paint/entity-surface.test.ts`, `bridge/react/scene-selection-roof.test.ts`, `editor/library/use-texture-apply-gables.test.tsx` (new), `editor/elements/roof/roof-finish-section.stories.tsx`.
- **Public signatures:**

  ```ts
  // editor/elements/roof/roof-finish-options.ts (new)
  export interface RoofFinishParts {
    /** The gable walls of the roof's scene node. */
    readonly gableWalls: readonly GableWallNode[]
    /** Whether the roof draws a soffit, a fascia, or an eave end. */
    readonly hasTrim: boolean
    readonly northBearing: number | undefined
    readonly preferences: UnitPreferences
  }
  // editor/elements/roof/roof-finish-section.tsx: RoofFinishSectionProps holds roof, treatmentFor,
  // recent, and dispatch, and gains
  /** The gable walls and the trim that the roof draws. Absent, the section offers the roof alone. */
  parts?: RoofFinishParts | undefined
  // editor/paint/entity-surface.ts: the third argument of `isSurfaceOfSelection` is
  // Pick<SceneGraph, 'walls' | 'rooms' | 'planGeometry'> and gains the optional `elements`
  // exist: paintTargetForSelection(selectedIds, active, scene: PaintTargetScene), useTextureApply(),
  // commitSelectionAt(event, deps), surfaceSelection.getActiveSurface(), wholeSurfaceOf(ref),
  // namesBySide(parts: readonly PartOnSide[], 'gable') of editor/elements/compass-side-names.ts,
  // roofEdgeFacing(roof, edgeId, northBearing), sampleRoof and GABLE_KINDS of core/roof/roof-samples-test-support.ts,
  // RoofSceneNode.gableWalls, .soffits, .fascias, .eaveEnds, and .trimSurface
  ```

- **RED cases for the section:**
  1. With `parts`, "Applies to" ends with one button for each gable wall and then "Trim": "East gable" and "West gable" on the sample gable roof. Two gables on one side are "East gable 1" and "East gable 2". A north bearing of a quarter turn renames them. A gable wall with no height anywhere has no button, one whose edge the roof does not have has none, a hip roof has none, and `hasTrim` false removes "Trim". A section with no `parts` offers the roof alone, as today.
  2. A gable shows the second switch "Gable side" with Outside and Inside. It starts on Outside, follows the active surface, and keeps the side when another gable is chosen. No other choice shows it.
  3. Outside lists the claddings in the group "Cladding", Inside the wall coverings in the group "Wall covering". Both show the installed images, and the sheen for a plain color. Choosing dispatches one `paint/assign` on the exact `gable-wall` ref.
  4. The outside with no finish of its own shows the first of its `outsideFallbacks` that has one, and a color pick there stores a copy with the new color. With its own finish a button "Same as the wall below" clears it; the button reads "Same as the story" when no wall stands under the gable. The inside shows only its own finish, and its button reads "No finish".
  5. Trim takes a color and a sheen. It has no pattern group and no images. "No finish" clears it.
  6. An active gable whose side is now an eave shows "Whole roof". The controls of the whole roof, the planes, the deck, and the lining are as before, with no sheen.
  7. The outside in coursed stone shows Mortar and Course height, and the inside in a paper shows Pattern color and Repeat. Trim shows neither. A change on an outside that shows the cladding of its story stores a copy on the gable and leaves the entry of the story.
  8. The two switches are groups named "Applies to" and "Gable side". Every option is a button with `aria-pressed`, reached with the Tab key and pressed with Enter or Space. "Same as the wall below", "Same as the story", and "No finish" show only while the surface has a finish of its own. After a click on one of them the button is gone and the focus is on the pressed option of "Applies to".
- **RED cases for the target:**
  1. One selected roof keeps a gable side and the trim of its own id as the target, and replaces those of another roof, also when one id starts with the other.
  2. A first 3D click on a gable, and one on the trim, gives that ref, and it survives the selection change. A click on a gable or on the trim of the selected roof gives that ref too, whatever was active.
  3. A click on a plane of the selected roof, with `commitSelectionAt` and a surface store that holds a target before the click: with a gable side or the trim of that roof active, and with a surface of another element active, it gives the whole roof. With the whole roof, a plane, the deck, or the gutter lining of that roof active it gives the plane, and with nothing active it gives the plane, as today. So a click on a plane after a gable gives the whole roof, and a second click gives the plane.
  4. `isSurfaceOfSelection` is true for a gable side that the selected roof draws, and false for one it does not draw, for a gable side of another roof, for the trim, and for the planes. On a graph with no `elements` it is false for every surface of a roof.
- **RED cases for the library,** with `useTextureApply`: with the outside of a gable that shows the image of its story, `activeTexture` is that image. Over a color from its `outsideFallbacks`, applying an image stores it on the gable with that color as its tint. The inside reads its own entry only. With the trim active `canApply` is false.
- **RED cases for the inspector:** over a session with a gable roof on a clad story, the outside of the east gable shows the cladding of the story; shingles there store `gable-wall:<roof>:<edge>:outside` and nothing else; undo brings the story's cladding back.
- **Sweeps and fixtures in the same step:** no present case names a gable side or the trim as a target, so `entity-surface.test.ts` and the three cases of `bridge/react/scene-selection-roof.test.ts` stay green with no edit: their clicks start with nothing active. The prop `parts` is optional, so the present render sites of `RoofFinishSection` (the section tests, `renderSection` of `roof-finish-section-two-plane-test-support.ts`, and the stories) need no edit and stay green. The picture stories of the roof inspector gain buttons. New stories: `GableOutside`, `GableInside`, `Trim`.
- **Implementer may touch:** `editor/elements/roof/roof-finish-section.tsx`, `editor/elements/roof/roof-finish-options.ts` (new: options, labels, and fallbacks, because the section has no room for them), `editor/elements/roof/roof-inspector.tsx`, `editor/paint/entity-surface.ts`, new `editor/elements/roof/roof-gable-finish-controls.tsx` if the section passes its line limit (the switch "Gable side" with its pickers, with one entry in `scripts/story-coverage/uncovered-components.ts` that names the story `GableOutside`), `editor/paint/pattern-picker.tsx` (the legend of the inside of a gable, "Wall covering"; the outside has "Cladding" through `takesCladding`), `editor/library/use-texture-apply.ts`, `bridge/react/scene-selection.tsx` (the rule of target case 3 in `paintTargetFor`; when the porch finishes branch is on the branch already, the rule is there and the cases pass with no edit to this function).
- **GREEN approach:** the roof inspector has the scene node of the roof already (`hostedRoof`). It passes `parts` with the node's `gableWalls`, `hasTrim` as whether `soffits`, `fascias`, or `eaveEnds` holds a piece, `project.site?.northBearing`, and `preferencesForUnits(project.meta.units)`. `roofPaintTarget` keeps any ref that carries the roof's id. The gable list is the node's gable walls with at least one piece whose top is above its bottom, each edge once, and without an edge for which `roofEdgeFacing` gives no side, as in the notices. The buttons that clear a finish move the focus in the handler of the click, as `editor/elements/porch/porch-steps-list.tsx` does. The second color and the size are `CladdingValues`. What the outside shows is `surfaceDrawnAs` over the own ref and the `outsideFallbacks`; the section and `useTextureApply` ask one function for it. For a click on a selected element that the wall rules of #1412 and of cycle 9 do not take, `paintTargetFor` keeps the picked surface when nothing is active or when `wholeSurfaceOf` of the active surface has the key of `wholeSurfaceOf` of the picked one, and gives the whole surface otherwise. `wholeSurfaceOf` returns a gable side and the trim unchanged, so both rules of target cases 2 and 3 follow from it. The second argument of `isSurfaceOfSelection` already gives the roof; read its node from `graph.elements`, and take that field as optional so that callers with walls and rooms alone still compile.
- **Commits:** `test: finish a gable wall and the trim of a roof from its inspector`, `feat: finish a gable wall and the trim of a roof from its inspector`.
- [ ] RED, GREEN, BLUE

### Cycle 12: The inside of a gable reads from the inside

- **Behavior:** decision 11. A pattern or an image on either face of a gable wall runs on from the same finish on that side of the wall below, and it is not mirrored.
- **Kind:** red-green-blue. Hard (geometry).
- **Test files:** `core/scene/roof-gable-walls.test.ts` (251 of 300 lines), `core/scene/porch-roof-node.test.ts`, `engine/scene/roof-gable-face-frames.test.ts` (new, for case 2), `engine/scene/roof-gable-builder.test.ts` (267 lines; one case changes).
- **Public signatures:**

  ```ts
  export interface GableWallNode {
    /** The frame of the outside face. */
    frame: SurfaceFrame
    /** The frame of the inside face: the same origin and height, with `uAxis` the other way. */
    insideFrame: SurfaceFrame
    // the rest is unchanged
  }
  // exist: wallFaceUv(point: WallFacePoint, outwardNormal: Point, tiling: SurfaceTiling): Uv of core/scene/surface-uv.ts,
  // edgeLineFrameBase(start, end, height) and frameSurfaceUv(point, frame, tiling) of core/scene/surface-frame.ts,
  // porchRoofNode(porch, floor) of core/scene/porch-roof-node.ts, eastWallOnly(overrides) of
  // engine/scene/roof-node-test-support.ts, roofOfCorners of core/roof/joined-roof-samples-test-support.ts
  ```

- **RED cases:**
  1. The east gable on a story at an elevation: `frame` as today; `insideFrame` has the same origin and `vAxis` and the opposite `uAxis`. Write the expected axes as plain numbers, because `toEqual` tells 0 from -0.
  2. With one image on both faces, every texture coordinate of the outside group equals `wallFaceUv` of the same point with the normal that points out of the roof, and of the inside group with the normal that points in. The height is the height above the world datum. Do this for an edge along an axis and for an edge at an angle, and over every part of the wall: since ADR-0297 a gable wall is built of parts, and a part at a corner can run past the end of its edge. Both gables of `skewedGableRoof` lie along an axis, so take an angled edge from `roofOfCorners`.
  3. A gable wall of a porch roof (`porch-roof-node.test.ts`) has both frames, and both faces still name the trim of the porch.
- **Sweeps and fixtures in the same step:** in `roof-gable-builder.test.ts` only the case "writes texture coordinates on both faces from the frame of the gable wall" changes: the inside takes `insideFrame`. The two cases after it look at the outside alone and stay. No fixture gains the field, because every test derives its gable walls from a roof or spreads a derived one (`eastWallOnly`, and `wallOf` and `floorWith` of `core/scene/roof-gable-wall-parts-test-support.ts`).
- **Implementer may touch:** `core/scene/roof-gable-walls.ts`, `engine/scene/roof-gable-builder.ts`.
- **GREEN approach:** `gableFrame(wall, floor)`, private in `core/scene/roof-gable-walls.ts`, builds the frame from `edgeLineFrameBase(wall.from, wall.to, -floor.elevation)`. The same call with `to` and `from` changed over gives the inside frame, with its origin at the same foot of the plan origin. `partSections`, private in `engine/scene/roof-gable-builder.ts`, calls `withFrameUvs(section, wall, materials)` for both faces, and that reads `wall.frame`; give it the frame in place of the wall. `gableWallParts` and the cut of the wall tops do not read the frame. `porchGableWall` spreads the node and the merge of porch roofs joins the lists, so a porch gable keeps both frames with no edit.
- **Commits:** `test: read the finish inside a gable from the inside`, `fix: stop mirroring the finish on the inside of a gable wall`.
- [ ] RED, GREEN, BLUE

---

## After the cycles

The coordinator does this part.

**Scene pictures** (darwin and linux, in one `test(e2e):` commit):

- New: `scene-wall-covering-webgl`, with `&scene=image-textures-interior&paint=wall-covering:striped-wallpaper`. Look for stripes that stand plumb and meet the corners. If the paper cannot be told from a flat color at the usual tolerance, take the tolerance of the strip floor picture.
- Expected not to move: every other scene. A roof scene with a finish on the inside of a gable does not exist. A picture that moves is a defect until it is explained.

**Story pictures** (linux, from the refresh workflow): the new stories of cycles 7 to 11. Moved: the stories of the room section ("Surface" has a third button), of the wall section and the wall inspector ("Applies to" and a picker under each letter), of the pattern swatches (`EveryBuiltInPattern`), and of the roof section and the roof inspector with a gable or trim. Look at "Applies to" on the gable story at the least inspector width.

**Browser journeys,** each with a row in `e2e/journey-coverage.json`:

- `paper-a-room.spec.ts`: draw two rooms with one partition, select an outer wall of the first room on its inner letter, see "All walls of the room" pressed, and choose "Striped wallpaper"; the plan shows a strip along every wall of that room and none in the other. Select the partition, choose "This wall" under its letter toward the second room, and paint it; reload, and find both. "Same as the room" on that face brings the finish of its room back. Select the first room: "Surface" Walls shows the paper.
- `finish-a-gable.spec.ts`: a gable roof, "East gable", shingle siding, then "Trim" and a color; reload; both are there. In the split view a first click on a gable shows that gable as chosen. Follow the skip rule of the live view specs.

Run the present journeys `finish-a-roof`, `image-texture-finish`, `edit-color`, and `perceived-color-readout` too.

**By hand:** the wall section with a covering, a second color, and a size at the narrowest inspector width, in the dark theme.

**Documents:** a dated note in ADR-0298 and one in ADR-0308 that point to ADR-0314 (both are on this branch), and both in its `related` list. `core/scene/indoor-faces.ts` and `core/registries/interior-wall-coverings.ts` join its `sourceFiles`. Then `pnpm knowledge:index`.

**Checks:** the full chain, `pnpm schema:check`, `pnpm rgb:audit` over the range, and `pnpm green:proof` over the range after the last merge. The body closes #378 and #1616.

## Room for the areas of a wall (ADR-0326)

The owner's answer has three steps: all walls of a room, one wall, and then a part of a wall or a ceiling with its own finish. This plan builds the first two. The third is ADR-0326, and it must fit on top with no rework. Four things here are built for it:

- "Applies to" under a letter is a list of options (cycle 10). "An area" joins as its last option.
- A click passes its place on (cycle 9). The area that a click hits, and later the handles in the 3D view, need it.
- `indoorFaces` gives the stretches of each wall side in a room (cycle 4). A band around a room follows them and is measured from the visible ends of the face, which ADR-0326 takes from the footprints of the walls.
- The band of wall over a bay is a face toward the room on both sides (cycle 4), so a frieze can cross it.

Nothing in this plan stores a height or a part of a wall, and no key of this plan has to change when the areas come.

## Defaults taken

1. A room has one finish for its walls, and a story has a default for all rooms. #378 asks only for the family and the picker on a face.
2. The own entry of a face goes in front of the finish of the room, so old projects look the same. "Reset them" gives the faces to the room.
3. A wall chosen in a room starts on all walls of that room, and "This wall" is one switch away: the second option of "Applies to", or a second click on the wall in 3D. A wall with a finish of its own starts on itself. (The owner's answer of 2026-12-25. This replaces the first form of this default, in which a click on a wall face targeted that face.)
4. One side of a wall has one own entry, for all rooms it passes. "Reset them" removes it for the neighbor too. Where the outside of the house draws that entry, it moves to the own cladding of the wall, so the outside keeps its look.
5. The seven coverings, their sizes, and the colors. Only the bead spacing has a source.
6. A figured paper beyond stripes and diamonds is an installed image.
7. The inside of a gable and the trim have no fallback. The outside follows ADR-0296.
8. A gable is named by its compass side, as in the notices of the same inspector. The planes keep their numbers.
9. The first click on a gable or the trim targets it and not the whole roof.
10. The trim of a roof is one surface: soffits, fascias, and eave ends together. A box gutter keeps its lining apart.
11. A garden wall, a courtyard side, and every other outdoor face take a cladding only.
12. The strip on the plan is the first color of a covering, with no pattern.
13. A click on a wall of a room that already has a wall finish still starts on the room, and a wall with a finish of its own starts on itself. Outdoors a clad story sends the click to the wall (#1412); indoors the owner chose the room each time (the answer of 2026-12-25).
14. On the plan, a selected wall has no clicked stretch. A letter then stands for the room along the first stretch of its side.
15. "Applies to" under a letter has no option for all rooms of the story. That choice stays in the room inspector.
16. A wall with an outdoor face that is selected on the plan keeps the outdoor target of #1412. Its room side is one click away, on its letter.
17. A wall with no outdoor face that is selected on the plan starts on the walls of the room along the first stretch of its left side, or of its right side when the left has none. A wall with no room on either side keeps its whole left side. A bay keeps the rule of #1412.
18. A click on a letter gives the surface that the side starts on: the walls of its room, or the side itself when it has a finish of its own.
19. In 3D, a click on the selected wall gives the whole side while the walls of its room or that side are the target. A click on one of several selected walls counts as a first click.
20. A free-standing wall with one room on both sides shows the letter that was chosen last, and A before any choice.
21. The options of every switch are reached with the Tab key and pressed with Enter or Space. The switch has no arrow keys, here as in the rest of the inspector.
22. After a button that clears a finish and then leaves the inspector, the focus goes to the pressed option of "Applies to". The lines of the room and the wall inspector that report what a change did are status lines.
23. The two wall keys take a schema revision of their own (cycle 3, revision 12), also when another lane takes one near it.
24. A click on a gable or on the trim of a selected roof gives that part. A click on a plane after it gives the whole roof first and the plane on the next click.
25. No timing budget is added. The indoor faces of a story are computed when the paint or the plan changes and once for a click, as the outdoor faces are, and nothing in this plan runs for each frame.
26. When a file repeats a floor id, each later story gets the wall covering of the story and each copy of a room record the one of its room, as with the floor, the ceiling, and the cladding (cycle 3b).
27. A new story does not take the wall covering of the story below, and a removed story leaves its entry in the file, as with its floor and its ceiling. Only the cladding is copied and removed.

There is no open question for the owner in this plan.

## Left out

- A lower and an upper band on one face, a stripe, an accent panel, a diagonal, and a finish that runs on around a corner or onto the ceiling. These are the areas of ADR-0326 (#1790), planned in `docs/plans/2026-12-25-divide-finishes-on-walls-and-ceilings.md` . A covering runs the full height of its wall until they are built. The modeled wainscot with its paneling stays with #364.
- One finish for a side that differs from room to room apart from the room finishes themselves.
- A covering on window and door reveals, on the ends of free walls, and on chimney breasts. A stack keeps its one finish.
- Ceilings of beadboard or tile. `ceiling` has no family.
- Finishes for the trim inside a room (baseboards, casings), which are not modeled.
- A separate finish for the soffit and the fascia.
- Rake boards, frieze boards, and corner boards, which are not modeled.
- Gable finishes of a porch, which take the porch trim (ADR-0301).
- Patterns drawn on the plan or in the exported plan.
