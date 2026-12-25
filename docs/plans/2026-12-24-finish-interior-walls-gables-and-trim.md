# Finish Interior Walls, Gables, and Trim Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review` with `pnpm green:proof --commit HEAD` in the background, then `/refactor` or an empty marker commit.

**Goal:** A user papers a whole room in one choice from a list of interior coverings, whether the room or one of its walls is selected, and narrows the choice to one wall with one switch (issue #378, and the owner's answer of 2026-12-25). A selected roof gives each gable wall and its trim a finish from the inspector (issue #1616).

**Architecture:** One new pattern family. Two new paint addresses, `room-walls` and `story-walls`, built on the record rules of the room floor and ceiling. One core function names the room along each stretch of wall side and the surface that stretch draws; the 3D walls, the strip on the plan, and the two inspectors all read it. The gable and trim addresses exist and draw already, so that part is the paint target, the section, and one texture frame.

**Tech Stack:** TypeScript, Vitest, React, Three.js (engine only), Storybook, Playwright (pictures and journeys, after the cycles).

**Design:** `docs/knowledge/decisions/ADR-0314-a-room-gives-its-walls-one-finish-and-a-gable-wall-and-the-roof-trim-are-parts-of-the-roof-finish.md`, and "Interior wall finishes (#378)" in `docs/specs/2026-06-29-finishes-system.md`. Read both first; "decision N" below means the numbered decisions of the ADR.

## Global Constraints

- `core/` imports no React and no Three.js; `engine/` is the only Three.js importer; `editor/` does not import `engine/`. Every change to the project is a command passed to `dispatch`. No new command.
- The owner's rule of 2026-12-25: all walls of the room is the default target when a room or one of its walls is chosen, and one wall is one switch away. Where a case below seems to say otherwise, this rule wins; stop and report.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, complexity 10, no magic numbers. A component file exports components only.
- Reuse `SectionLabel`, `Segmented` (with `wrap`), `Button`, `ColorPicker`, `FinishPicker`, `PatternPicker`, `InstalledTexturePicker`, and the classes of `editor/plan/finish-section.css`. No new style rule.
- No em-dashes in new text; US spelling; no names of other planner products; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no milestone tags, no trailers. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand; never run `git stash`; node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`).
- `refactor:` commits never edit test bodies. A test fix from review lands as `test:`. Stories and test support files land in the RED commit.
- ADR number: only ADR-0314. If a second record seems needed, stop and report.
- If GREEN breaks a test that the cycle does not name, the implementer stops and reports.

## What must be merged first, and in which order

This branch holds documents only and starts from `main`. The code is built on `feat/clad-and-finish-surfaces`, after these, in this order:

1. `fix/cut-wall-tops-to-the-roof` (#1342): the wall builders.
2. `feat/show-pattern-swatches` (#1618, #1652): `lineTest` in `pattern-shape.ts`, the swatches, and `PatternPicker` with the prop `treatment`.
3. `feat/finish-one-room` (#1560), then `feat/give-a-room-its-own-finish` (#1561): `room-floor`, `room-ceiling`, `shownSurfaceKey`, the room record rules, the two switches of the room section, and `sameElementAfterChange`.
4. `feat/draw-the-outdoor-faces-of-a-wall` (#1407, #1788): `outdoorFaces`, `surfaceDrawnAs` over a list, `pickRef`, `GableWallNode.outsideFallbacks`.
5. `feat/clad-an-exterior-wall` (#1408 and #1412): `patternFamilyFor(surface)`, the motifs `plain` and `laps`, the claddings, `shadowColor`, "Plain color", `patternInColor`, `CladdingValues` (Mortar and the size), the letters and Outside of the wall section, `outdoorFacesOfStory`, `setSurfaceEntries`, and `PaintTargetScene`. The strip on the plan along outdoor faces (`feat/draw-cladding-on-the-plan`, #1409) merges with it.
6. #1410 (`feat/add-brick-bonds`): the brick bonds and their sizes. It has a plan and changes `CladdingValues`, the shape of a stored pattern, and the schema revision, so cycles 3 and 7 read its merged form first.
7. This work. Cycles 9 and 10 need steps 3 to 5. Cycle 11 needs steps 4 and 5 and cycles 1 and 7. Cycle 12 needs only step 4.
8. `feat/divide-finishes-on-walls-and-ceilings` (#1790, ADR-0326) builds on this work. It needs `indoorFaces` of cycle 4 with the open stretch of a bay as a face of its own, the hit point of cycle 9, and the list of options of cycle 10. Nothing here waits for it.

Both branches changed `docs/specs/2026-06-29-finishes-system.md`: the status lines, the line "Architecture decisions", and the interior section. At the merge the interior section keeps the text of this branch, with the sentence of the other branch that points to its section "Finish regions" in place of the bare number of the record. The line of decisions names both records.

`feat/finish-a-porch-from-the-inspector` (#1615) is in the other group and edits `patternFamilyFor`, the legends of the pattern picker, `wholeSurfaceOf`, `paintTargetForSelection`, and `paintTargetFor` in `bridge/react/scene-selection.tsx`. All but the last are separate rows; the second of the two groups to merge keeps both. `paintTargetFor` is one function that the porch branch and #1412 both rewrite, and cycle 11 rests on the rule of the porch branch: a click on a plane of a selected roof keeps the plane only while the roof covering is the target. The merge must keep that rule. Cycle 9 adds a rule for a wall to the same function.

**Check before the first cycle.** #1408 and #1412 have a plan, `docs/plans/2026-12-24-clad-an-exterior-wall.md` on `feat/clad-an-exterior-wall` (93600b58d), and the names here follow it. #1409 has a plan and ADR-0315 on `feat/draw-cladding-on-the-plan`, with its first code (the facing lines of the footprints); cycle 6 follows that plan. #1410 has a plan on `feat/add-brick-bonds`. The outdoor faces (#1407, #1788) are built on `feat/draw-the-outdoor-faces-of-a-wall`. #1408, #1412, and #1410 have no code yet (2026-12-25). Compare the signatures with the group branch and correct this file in a `docs:` commit before the test author starts.

## Facts this plan rests on (checked in the code, 2026-12-24)

- `patternParameters` (`engine/materials/surface-material-provider.ts`) finds a pattern of any family by id, and `withWallFaceUvs` gives a wall face coordinates for it. A pattern stored on a `wall-face` draws in 3D now. Only the family and the controls are missing.
- `drawWallBands` (`editor/plan/draw-surface-paint.ts`) strokes a painted side in `surfaceTintHex`, which is the first color of a pattern. A covering stored on a whole side has its band now, and #1409 turns that stroke into a filled strip. The band of a room finish does not exist.
- One wall is drawn as one mesh for each edge between junctions, so a side that passes two rooms is split where the partition meets it. No geometry has to be cut (#1788 rests on the same fact).
- `isOutdoors` of `core/scene/outdoor-faces.ts` (lane of #1407) already asks everything needed: the room along a side, the room behind it, and whether the middle of a piece lies in a roofed room.
- `roofPaintTarget` (`editor/paint/entity-surface.ts`) keeps only a plane, the deck, or the lining. A click on a gable or on the trim is replaced by the whole roof. `wholeSurfaceOf` returns both refs unchanged.
- `isSurfaceOfSelection` in the same file gives false for every roof, so "apply texture" in the library is off for a gable.
- `useTextureApply` (`editor/library/use-texture-apply.ts`) reads the entry of the active surface itself, and through `shownSurfaceKey` that of a room's story once #1561 is in. It knows nothing of the finish that a wall face takes from its room, nor of the list of a gable.
- `paintTargetFor` (`bridge/react/scene-selection.tsx`) on `main` keeps a clicked plane whenever its roof is selected, whatever the target was before.
- `floorImagesOf` (`engine/scene-view/floor-build.ts`) keeps images by owner id. A gable key is owned by the roof id, and a `story-walls` key by the floor id. #1561 adds the room record ids.
- `gableFrame` gives one frame for both faces. Its `uAxis` runs along the edge, which is to the right for a viewer outside and to the left for one inside. `wallFaceUv` always runs to the right of the viewer. So the inside is mirrored against the wall below it.
- The chimney part of #1616 is built (`editor/elements/chimney/chimney-finish-section.tsx`), and #1697 adds its masonry.
- `room.id` of the plan geometry is the id of the room's scene node (`core/scene/room-nodes.ts`).
- `pickScene` (`engine/scene/pick-scene.ts`) returns `{ element, surface }` and no place. `surface` for a wall is the whole side, so a click cannot tell which of two rooms along one side was meant. `hit.point` is there and is not passed on.
- On a clad story, #1412 sends a click on an outdoor face to the wall and not to the story. Indoors the owner asked for the room each time, so cycle 9 does not copy that rule.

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
- **Test files:** `core/patterns/diamonds-raster.test.ts` (new), `core/registries/interior-wall-coverings.test.ts` (new), `core/registries/surface-patterns.test.ts`, `core/paint/pattern-colors.test.ts`.
- **Public signatures** (exported from `core/index.ts`):

  ```ts
  // PatternMotif gains
  | { kind: 'diamonds'; repeatWidth: number; repeatHeight: number; figureWidth: number; figureHeight: number }

  export type InteriorWallMaterial = 'plaster' | 'paper' | 'wood' | 'tile'
  export interface InteriorWallCovering extends SurfacePattern {
    material: InteriorWallMaterial
  }
  export const builtinInteriorWallCoverings: Registry<InteriorWallCovering>

  // exist
  rasterPattern(motif: PatternMotif, colors: readonly Color[]): PatternRaster // 256 square, row 0 at the bottom
  motifUnitSize(motif: PatternMotif): number
  patternTiling(motif: PatternMotif, unitSize: number): PatternTiling
  patternFamilyFor(surface: SurfaceRef): Registry<SurfacePattern> | undefined
  shadowColor(color: Color): Color
  patternInColor(treatment: PatternFinish, color: Color): SurfaceTreatment // the pattern with a new first color
  ```

- **RED cases:**
  1. `diamonds` with a repeat of 2560 by 2560 and a figure of 400 by 800 (10 mm for each pixel): in row 128 the line columns are 108 to 147; in column 128 the line rows are 89 to 166; in row 0 the line columns are 0 to 19 and 236 to 255; row 64 has none.
  2. The cell is seamless: row 0 equals row 255, and column 0 equals column 255.
  3. A figure of 1 by 1 mm in that repeat still colors at least one pixel at the center.
  4. `motifUnitSize` gives `repeatHeight`. `patternTiling` with a unit of 200 for a repeat of 50 by 100 gives 100 by 200.
  5. The ids in order: `plaster`, `striped-wallpaper`, `diamond-wallpaper`, `beadboard`, `horizontal-boards`, `subway-tile`, `square-wall-tile`. Names, materials, and motifs equal the table of the specification. Plaster has one color and every other entry two. Every roughness is above 0 and at most 1.
  6. In a `wood` entry the second color equals `shadowColor` of the first.
  7. `patternFamilyFor` gives the family for a `wall-face` with no region and for a `gable-wall` with side `inside`. It still gives claddings for the exterior region and for side `outside`. (Cycle 2 adds the rows of its two new kinds.)
  8. `patternInColor` gives beadboard and horizontal boards the shadow of the new color. A paper and a tile keep their second color, and plaster keeps one color. The id and the scale stay.
- **Sweeps and fixtures in the same step:** `surface-patterns.test.ts`: the uniqueness test counts a fourth family, and `wall-face` and the inside of a gable leave the list of surfaces with no family. The family sweeps of `core/patterns/pattern-swatch-registries.test.ts` gain the family; between 2 and 40 percent of the pixels of each entry are in the line color, and the table was chosen for that.
- **Implementer may touch:** `core/patterns/pattern-motif.ts`, `core/patterns/pattern-shape.ts`, `core/patterns/diamonds-raster.ts` (new), `core/registries/interior-wall-coverings.ts` (new), `core/registries/surface-patterns.ts`, `core/paint/pattern-colors.ts`, `core/index.ts`.
- **GREEN approach:** a point is on a figure when `|dx| / (width / 2) + |dy| / (height / 2) <= 1` for the center of the cell or for a corner. Fold the point into the cell first, so one distance to the nearest corner serves all four. Take the larger of each figure size and twice the least line. The center of a cell falls between pixels, so a diamond one pixel wide holds no pixel center. For wood use `shadowColor` and the builder that #1408 made for claddings. `patternInColor` reads the material of the claddings only; let it read that of the coverings too.
- **Commits:** `test: list coverings for the inside of a wall`, `feat: add plaster, papers, boards, and tile for the inside of a wall`.
- [ ] RED, GREEN, BLUE

### Cycle 2: The walls of a room hold one finish

- **Behavior:** decision 3. Two addresses with their keys, their fallback, and the record rules of ADR-0298.
- **Kind:** red-green-blue. Hard (stored data).
- **Test files:** `core/model/room-surface.test.ts`, `core/paint/room-finish.test.ts`, `core/paint/resolve-surface-paint.test.ts`, `core/commands/room-walls-finish-commands.test.ts` (new), `core/registries/surface-patterns.test.ts`.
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
  3. On `twoRoomProject()`: a covering on the walls of the left room makes its record and one entry in one undo step; the right room shows nothing; undo removes both.
  4. A record with a wall finish alone stays when its name is cleared. Clearing the wall finish drops a record that holds nothing else and keeps one that has a floor finish.
  5. A partition that is removed and drawn again gives each room its wall finish back.
  6. `patternFamilyFor` gives the coverings for both kinds.
- **Sweeps and fixtures in the same step:** any case that lists every room surface kind; grep `'room-ceiling'` in `core`, `engine`, `bridge`, and `editor` before writing. No new command, so no command sample.
- **Implementer may touch:** `core/model/paint.ts`, `core/paint/room-finish.ts`, `core/registries/surface-patterns.ts`, `core/index.ts`.
- **GREEN approach:** add the kind to the union and let the `satisfies Record<RoomSurfaceKind, true>` table and the type checker show the places. `storySurfaceOf` and `roomRecordHasFinish` read a table by kind in place of a condition on two kinds.
- **Commits:** `test: give the walls of one room a finish in one undo step`, `feat: store a finish for the walls of a room and of a story`.
- [ ] RED, GREEN, BLUE

### Cycle 3: The file format names the two wall keys

- **Behavior:** the description of `paint` names `room-walls:<room record id>` and `story-walls:<floor id>`, and a save and a reload keep them.
- **Kind:** red-green-blue. Hard (stored data).
- **Test files:** `tests/format/schema-drift.test.ts`, `core/format/codec/encode-document-room-finishes.test.ts`, `core/format/best-effort-read.test.ts`.
- **Public signatures (exist):** `CURRENT_SCHEMA_REVISION`, `SCHEMA_VERSION`, `schemaPath(version, revision)`, and the encode and decode functions that `encode-document-room-finishes.test.ts` uses.
- **RED cases:**
  1. The revision of this build is the next free one, and its published schema equals that of the revision before it in all but the revision number, the `$id`, and the description of `paint`. The new description holds both key forms.
  2. A document with a covering under each key survives a save and a reload. An entry whose room record is missing is kept.
  3. A document of the revision before opens with no repair, and its walls look as before.
- **The number:** use one more than `CURRENT_SCHEMA_REVISION` on the group branch. If that revision is not yet on `main`, it is not published: extend its text and raise nothing, and case 1 compares with the last revision on `main`. The number stands in four places only: `CURRENT_SCHEMA_REVISION`, the reminder case of `schema-drift.test.ts`, the new folder below `schema/19/`, and one sentence of `schema/README.md`. Never edit a folder that is on `main`.
- **Implementer may touch:** `core/model/types.ts` (the comment on `Project.paint`), `core/model/factories.ts`, `core/format/generated/*` (by the generator), the new schema folder, `schema/README.md`, `docs/specs/2026-06-10-vernacular-floor-plan-format.md` (the `SurfaceTreatment` entry of section 4.1).
- **GREEN approach:** follow the commit `feat: publish schema version 19 revision 7 with a room's own floor and ceiling finish` step by step, with `pnpm schema:generate`.
- **Commits:** `test: store and reload a finish for the walls of a room`, `feat: publish the paint keys of the walls of a room and of a story`.
- [ ] RED, GREEN, BLUE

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

- **RED cases for `indoorFaces`,** on the house of `core/scene/outdoor-faces.test.ts` (walls 100 mm thick, 6000 by 4000 mm, drawn counterclockwise). Distances to the nearest millimeter:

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
- **Sweeps and fixtures in the same step:** none. `outdoor-faces.test.ts` and its neighbors stay green with no edit. A record binds only when its boundary names every wall of the room and no other.
- **Implementer may touch:** `core/scene/indoor-faces.ts` (new), `core/scene/outdoor-faces.ts` (move what both share), one new module beside them for the shared pieces, `core/index.ts`.
- **GREEN approach:** share `wallPieces` and the room test with the outdoor faces, so one rule decides both. Give each side of a piece a verdict: outdoors, or the roofed room it belongs to. The point test returns the room and not only true. Add one piece for each `openStretches` entry of the network wall, with no room beside it, and give both of its sides the point test. Join neighbors that meet and have the same room. The draw list is the whole side, the `room-walls` ref when the room has a record, and the `story-walls` ref, through `surfaceDrawnAs`.
- **Commits:** `test: name the room along each stretch of a wall side`, `feat: name the room along each stretch of a wall side and the finish it draws`.
- [ ] RED, GREEN, BLUE

## Part B: the views

### Cycle 5: The 3D view draws the finish of a room on its walls

- **Behavior:** decision 4 in 3D. A pick is unchanged.
- **Kind:** red-green-blue. Hard.
- **Test files:** `engine/scene/indoor-wall-faces.test.ts` (new), `engine/scene-view/scene-view-room-walls.test.ts` (new), `app/harness-paint-wall-covering.test.ts` (new).
- **Public signatures:**

  ```ts
  // engine/scene/wall-builder.ts: WallBuildInput and FloorWallsInput gain
  indoor?: readonly DrawnIndoorFace[]
  // exist: buildFloorWalls(input), sceneOnce(graph, { paint, images }), pickScene(raycaster, root), surfaceTableOf(mesh)
  // app/harness-paint.ts: resolveHarnessPaint('wall-covering:<id>') gives one entry, story-walls:demo
  ```

- **RED cases for the builder,** with nodes and faces of one derived project and `RecordingProvider`:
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
- **Sweeps and fixtures in the same step:** none expected. Tests that build walls with images and no paint pass no faces.
- **Implementer may touch:** `engine/scene/outdoor-wall-sections.ts` (rename it if both joins live there), `engine/scene/wall-builder.ts`, `engine/scene/wall-head-band.ts`, `engine/scene/wall-cut-top.ts` and `engine/scene/wall-opening-cut-top.ts` (the call of the join only), `engine/scene-view/wall-element-builder.ts`, `app/harness-paint.ts` (one row in its table of prefixes).
- **GREEN approach:** extend the join that finds the outdoor face at the middle of an edge. A section with a whole-side ref takes `ref: face.surface` and `pickRef: section.pickRef ?? section.ref`, so that the pick and the texture coordinates still read the whole side. The band over a bay takes the indoor join and not the outdoor one. In the reuse check compare wall id, side, the two distances, and `surfaceKey(surface)`, never the room or the record id. `withWallFaceUvs` reads the side from `pickRef ?? ref` since #1788.
- **Commits:** `test: draw the finish of a room on its walls in the 3D view`, `feat: draw the finish of a room on its walls in the 3D view`.
- [ ] RED, GREEN, BLUE

### Cycle 6: The plan shows the finish of a room as the strip along its walls

- **Behavior:** each stretch toward a room has a strip in the first color of what it draws. The active room or story walls are marked.
- **Kind:** red-green-blue.
- **Test files:** `editor/plan/use-surface-paint-layer-rooms.test.tsx` (new), `tests/cross-layer/room-finish-in-every-view.test.ts` (one case).
- **Public signatures (from #1409; compare them first):** `useSurfacePaintLayer(planGeometry)`; `drawPlan` with the option `surfacePaint`; `fillsOf(recorder, style): Point[][]` in `editor/plan/face-strip-test-support.ts`, which gives the filled rings of one color in plan millimeters. Pass the layer of the hook on unopened. A finish strip reaches 4.25 px from the face, and the mark of the active surface is brass from 4.25 to 6.25 px.
- **RED cases,** on a session with the partitioned house:
  1. A finish on the left room: strips along its four walls, on its side only, and along `south` only from 0 to 3000. Nothing on the right.
  2. A door in one of those walls cuts the strip at its jambs.
  3. A whole-side entry replaces the color of the room on its side. A pattern gives its first color, and an image its tint.
  4. The outer side keeps the strip of its cladding.
  5. With `room-walls` of the left room active, the mark runs along the stretches of that room, and the finish strip under it stays in view. With `story-walls` active it runs along every stretch toward a room, and none is marked for the walls of another story.
  6. A paint dispatch and its undo change the strips at once. A pan of the plan builds no new layer.
  7. Cross-layer: the hex of each strip equals the color of the same stretch in 3D for a plain color.
- **Sweeps and fixtures in the same step:** tests that call `wallFaceFinish` or `markOf` with their arguments spelled out, if those grow a field. Keep the new field optional, and the literals of the layer in the tests and in `tests/performance/reference-plan-scene.ts` need no edit.
- **Implementer may touch:** `editor/plan/use-surface-paint-layer.ts`, `editor/plan/wall-face-finish.ts`, `editor/plan/marked-faces.ts`, `editor/plan/draw-surface-paint.ts`.
- **GREEN approach:** `wallFaceFinish` of #1409 already answers by the distance along a side. Off the outdoor faces it gives the whole-side entry; let it give the entry of the `drawnIndoorFaces` stretch at that distance. `useActiveWallFace` lets the two new kinds through, and `markOf` marks the stretches of the room or of the story. Memoize the faces on the paint and the plan geometry.
- **Commits:** `test: show the wall finish of a room in the plan`, `feat: draw the wall finish of a room along its walls in the plan`.
- [ ] RED, GREEN, BLUE

## Part C: the inspectors of a room and a wall

### Cycle 7: The values control knows the interior coverings

- **Behavior:** the control that sets the mortar and the size of a cladding does the same for a covering, under the names of the specification.
- **Kind:** red-green-blue.
- **Test files:** `editor/paint/cladding-values-coverings.test.tsx` (new), `editor/paint/cladding-values.stories.tsx`.
- **Public signature (exists):** `<CladdingValues surface treatment recent preferences dispatch />` in `editor/paint/cladding-values.tsx`. It keeps its name and its props. The size field needs an `EditorSessionProvider`.
- **RED cases,** with `treatmentForPattern` of each entry on a whole wall side:
  1. A paper has a group named "Pattern color" with a search field labeled "Search pattern colors". A tile has "Grout" with "Search grout colors". The chip of the stored second color is pressed. A click dispatches one `paint/assign` that changes `colors[1]` alone.
  2. Beadboard and horizontal boards have no color group.
  3. The size field is labeled Repeat for both papers, Bead spacing for beadboard, Board width for horizontal boards, and Tile height for both tiles. It shows `scale` in the units of the project, and over a live session a typed value changes `scale` alone in one undo step.
  4. Plaster renders nothing.
  5. Clapboard still reads Exposure, though it is wood with a `laps` motif as horizontal boards are. Coursed stone still reads Mortar and Course height.
- **Sweeps and fixtures in the same step:** none; `cladding-values.test.tsx` stays green with no edit. New stories: `StripedWallpaper`, `SubwayTile`, `Beadboard`.
- **Implementer may touch:** `editor/paint/cladding-values.tsx`, and one new module beside it for the names if the component file may not hold them.
- **GREEN approach:** look the id up in the claddings and then in the coverings. `wood` is a material of both families, so keep one table of names for each family: the group, the search field, and the size. In the table of the coverings wood parts Bead spacing (`seams`) from Board width (`laps`) by motif, as the claddings part Board spacing from Exposure.
- **Commits:** `test: set the pattern color, the grout, and the size of a wall covering`, `feat: set the pattern color, the grout, and the size of a wall covering`.
- [ ] RED, GREEN, BLUE

### Cycle 8: The room inspector finishes the walls of a room

- **Behavior:** decision 6, with the second color and the size of a covering.
- **Kind:** red-green-blue. Hard (many cases).
- **Test files:** `editor/plan/room-finish-section-walls.test.tsx` (new), `editor/elements/room/room-inspector-walls-finish.test.tsx` (new), `editor/paint/without-own-finish.test.ts` (new), `editor/paint/entity-surface-rooms.test.ts`, `editor/plan/room-finish-section.stories.tsx`.
- **Public signatures:**

  ```ts
  // RoomFinishSectionProps: `room` also picks `openToSky`, and three props are new
  preferences: UnitPreferences
  /** The whole sides toward this room, or toward any room of the story, that have a finish of their own. */
  ownWallFaces: (scope: 'room' | 'story') => readonly SurfaceRef[]
  /** Takes the own finish off these sides. */
  resetWallFaces: (faces: readonly SurfaceRef[]) => void

  // editor/paint/without-own-finish.ts (new)
  export interface StoryWallPaint {
    readonly paint: Project['paint']
    readonly floorId: string
    readonly outdoorFaces: readonly OutdoorFace[]
  }
  /** The changes that remove the entries of these whole sides and leave the look of their outdoor faces. */
  export function withoutOwnFinish(
    sides: readonly { wallId: string; side: 'left' | 'right' }[],
    story: StoryWallPaint,
  ): SurfaceEntryChange[]

  // exist: renderInspectorOn(project), twoRoomProject(), setSurfaceEntries(changes, description),
  // outdoorFacesOfStory(graph, floorId), exteriorRegionRef(wallId, side)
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
  8. `paintTargetForSelection`: with the walls of room A or of the story active, selecting room B of the same story gives B's walls. A room of another story, or one open to the sky, gives its floor. `isSurfaceOfSelection` is true for B's walls and those of its story and false for A's. For a room open to the sky it is false for its `room-walls` ref and for the `story-walls` ref.
  9. Walls in striped wallpaper show Pattern color and Repeat, and in subway tile Grout and Tile height. A change writes the `room-walls` or `story-walls` entry with that one value changed. A room that shows the paper of its story writes a copy for the room and leaves the entry of the story. The floor and the ceiling show neither.
  10. Over a session with `houseFloor([southBay()])` and a color on the whole side `south` right, which is outdoors beside the bay and in the room over it: the line reads "1 wall face keeps its own finish." "Reset them" removes the whole-side entry and stores its treatment under `wall-face:south:right:exterior`. One undo brings the whole-side entry back alone.
  11. With Walls chosen, a line under the pickers reads "For one wall, select the wall and choose This wall." It does not show for the floor or the ceiling.
- **RED cases for `withoutOwnFinish`:** a side with no outdoor face gives one removal. A side with one that draws the whole-side entry gives the removal and the same treatment under its `exteriorRegionRef`. A side whose outdoor face draws its own or its story's cladding gives the removal only. A side with no entry gives nothing.
- **Sweeps and fixtures in the same step:** room section tests that list the buttons of "Surface"; render sites of `RoomFinishSection` in tests and stories get the new props, and those that show a paper or a tile stand in an `EditorSessionProvider`, because the size field needs one. New stories: `WallsOfTheRoom`, `WallsWithFacesOfTheirOwn`.
- **Implementer may touch:** `editor/plan/room-finish-section.tsx`, `editor/plan/use-room-finish-target.ts`, `editor/elements/room/room-inspector.tsx`, `editor/paint/without-own-finish.ts` (new), `editor/paint/entity-surface.ts`, `editor/paint/pattern-picker.tsx` (the legend rows of `room-walls` and `story-walls`).
- **GREEN approach:** the inspector reads the faces from `indoorFaces` of the room's story and keeps the sides that have an own entry, each side once. "Reset them" dispatches one `setSurfaceEntries(withoutOwnFinish(...), description)`. That command throws for the surface of a room, so it may only get `wall-face` refs. The section mounts `CladdingValues` with the finish it shows and the edited ref. A room can become a courtyard while its walls are the target. The section then shows Floor, so `isSurfaceOfSelection` must be false, or the library stores an image on walls that nothing shows. The kind of the active surface maps to the kind of the next room through one table: floor, walls, or ceiling.
- **Commits:** `test: finish the walls of a room from its inspector`, `feat: finish the walls of one room or of every room on a floor from the inspector`.
- [ ] RED, GREEN, BLUE

### Cycle 9: A click on a wall in a room starts on the walls of that room

- **Behavior:** decision 7, for the click in the 3D view and for the selection.
- **Kind:** red-green-blue. Hard (the paint target).
- **Test files:** `engine/scene/pick-scene.test.ts`, `core/scene/indoor-face-at.test.ts` (new), `core/paint/indoor-face-surfaces.test.ts` (new), `bridge/react/scene-selection-walls.test.ts` (new), `editor/paint/entity-surface-walls.test.ts` (new).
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

  // exist: roomSurfaceRef(kind, room), distanceAlongWall, commitSelectionAt(event, deps),
  // paintTargetForSelection(selectedIds, active, scene: PaintTargetScene), isSurfaceOfSelection(surface, selectedIds, graph)
  ```

- **RED cases for the pick and the two functions:**
  1. `pickScene` gives the hit on a wall as a point in plan millimeters, on a story with an elevation too, and `null` with no hit.
  2. `indoorFaceAt` on the house with the partition: 1000 along `south` left gives the stretch of the first room and 4000 that of the second. A place on an outdoor stretch gives `undefined`. With no place it gives the stretch from 0.
  3. `indoorFaceStartSurface` gives the `room-walls` ref of the room, with the record id when the room has one and without it when it has none. With an entry under the whole side it gives the whole side. An entry of the room or of the story does not change the answer.
- **RED cases for the click,** over a session with `twoRoomProject()` and its 3D view:
  1. With nothing selected, a click on the long wall inside the left room selects the wall and makes the walls of the left room the paint target. The same wall clicked inside the right room gives the walls of the right room.
  2. A second click on the same wall in the same room, while the walls of that room are the target, gives the whole side of the wall. A third click keeps it.
  3. A click on another wall of the same room after that gives the walls of the room again.
  4. A wall with an entry on the clicked side gives that whole side at the first click.
  5. A click on an outdoor face follows the rule of #1412 with no change, and so does a click on a wall of a courtyard.
  6. A free-standing wall in a room gives the walls of the room from either side. The band over the head of a bay gives the walls of the room behind it.
  7. The perceived color of a first click is asked for with the whole side that was hit, and not with the walls of the room.
  8. A color picked right after case 1 stores one `room-walls:` entry and the record of the room in one undo step, and no `wall-face` entry.
- **RED cases for the selection:**
  1. `paintTargetForSelection` keeps the walls of a room as the target when the selected wall has a stretch toward that room, and drops them for a wall that has none.
  2. `isSurfaceOfSelection` is true for the `room-walls` ref of each room that the selected wall faces, and false for another room, for a room that is open to the sky, and for the `story-walls` ref.
  3. A wall selected on the plan with nothing active makes nothing active, as in #1412. Cycle 10 says what the section shows.
- **Sweeps and fixtures in the same step:** tests that build a `ScenePick` literal or a `pick` stub get `point`, and those that compare a whole pick with `toEqual` either gain it or compare `element` and `surface`: in `engine/scene`, `pick-scene`, `pick-wall-face`, `pick-wall-occlusion`, `pick-through-faded-wall`, `pick-through-faded-parts`, and `room-slab-band-test-support.ts`; `engine/scene-view/story-band-pick.test.ts`; in `bridge/react`, `scene-pick-test-support.ts`, `scene-selection.test.ts`, and `scene-selection-component.test.tsx`; the cross-layer tests that pick (grep `pickScene` and `pick(` once more on the merged branch); the case of cycle 5 "a pick on a face toward a room gives the whole side of the wall" stays true for `surface` and gains the point. Tests of `scene-selection` that expect the whole side after a first click on a wall in a room: they now expect the walls of the room.
- **Implementer may touch:** `engine/scene/pick-scene.ts`, `core/scene/indoor-faces.ts`, `core/paint/indoor-face-surfaces.ts` (new), `core/index.ts`, `bridge/react/scene-selection.tsx`, `editor/paint/entity-surface.ts`.
- **GREEN approach:** `pickScene` maps `hit.point` with the function that turns a world position into a plan point. In `paintTargetFor`, a picked whole wall side asks `indoorFaceAt` with `distanceAlongWall` of the point. With a stretch, the target is `indoorFaceStartSurface`, except when the wall is selected already and that surface is the active one: then it is the whole side. This is the rule of a roof and its planes (ADR-0271) for a room and its walls. With no stretch, the rule of #1412 answers. A wall owns the `room-walls` refs of the rooms along it in `paintTargetForSelection` and `isSurfaceOfSelection`.
- **Commits:** `test: start a click on a wall on the walls of its room`, `feat: start a click on a wall in a room on the walls of that room`.
- [ ] RED, GREEN, BLUE

### Cycle 10: The wall inspector starts on the walls of the room and narrows to one wall

- **Behavior:** decision 7, with the second color and the size of a covering.
- **Kind:** red-green-blue. Hard (many cases).
- **Test files:** `editor/plan/wall-applies-to.test.ts` (new), `editor/elements/wall/wall-inspector-coverings.test.tsx` (new), `editor/library/use-texture-apply-coverings.test.tsx` (new), `editor/paint/pattern-picker.test.tsx`, `editor/plan/wall-finish-section.stories.tsx`.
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

  // exist: renderInspectorOn(project), with the wall selected; treatmentForPattern(pattern);
  // useTextureApply(), which gives canApply, activeTexture, and apply(item)
  ```

  Look at the screen and at `session.getProject().paint`, not at props.

- **RED cases for the options:** a face in a room gives "All walls of the room" with the `room-walls` ref and then "This wall" with the whole side, in that order and with stable ids.
- **RED cases for the inspector:**
  1. A partition shows A and B. Under each letter, "Applies to" is the first control and reads "All walls of the room" and "This wall". Both list the group "Wall covering" with every covering. The outside of an outer wall keeps "This story" and "This wall" and lists claddings and no paper; its letter lists papers and no brick.
  2. A wall selected on the plan, with nothing active: the letter shows "All walls of the room" as pressed, for the room along the first stretch of that side, and the controls show the finish of that room. Nothing becomes active until a choice or a click on an option.
  3. A covering chosen there, over a session with `twoRoomProject()`, stores one `room-walls:` entry and the record of that room in one undo step. No `wall-face` entry is stored, the other room has nothing, and "All walls of the room" stays pressed.
  4. "This wall" makes the whole side active and stores nothing. A covering chosen then goes under the whole side in one undo step, and the entry of the room and the other face stay as they were.
  5. A side with an entry of its own starts on "This wall". The button "Same as the room" shows there and removes the entry, and "All walls of the room" is pressed after it.
  6. Under "This wall", a face with no finish of its own in a room with one shows the covering and the color of the room as chosen, with the line "This wall shows the finish of its room." A color pick stores a copy for the side with that color, and the line goes.
  7. Under "All walls of the room", a side with an entry of its own shows the line "This wall keeps its own finish." and the button "Same as the room".
  8. A side along two rooms: after a click inside one of them (cycle 9), "All walls of the room" stands for that room. From the plan it stands for the room along the first stretch. A line reads "This side runs along 2 rooms. Click the wall inside a room to choose that room." Under "This wall", with different finishes in the two rooms, nothing is shown as chosen, and the line reads "This wall runs along rooms with different finishes."
  9. A face with no finish anywhere has no line and no button.
  10. A paper shows Pattern color and Repeat, and a tile Grout and Tile height, under both options. A change writes the entry of the option that is pressed, with that one value changed. A room that shows the paper of its story gets a copy, and the entry of the story stays.
  11. The button "Same as the room" shows for every side with an entry of its own. On `south` right of `houseFloor([southBay()])`, with a color on that whole side and no cladding, it removes the whole-side entry and stores its treatment under `wall-face:south:right:exterior`, in one undo step. With a cladding on the story only the whole-side entry goes.
  12. The picker for a whole wall side and for the walls of a room is a group named "Wall covering". For a ceiling it renders nothing.
  13. "Applies to" is reached with Tab right after "Wall face", and the arrow keys move between its options.
  14. "Under this light" shows for a click on the face under both options, because the readout stays on the whole side of the letter, as it stays on the exterior region under Outside (#1412). Its reference is the color that the option shows.
- **RED cases for the library,** with `useTextureApply`:
  1. With the walls of a room active from a selected wall, `canApply` is true and `activeTexture` is the image of the room. Applying an image stores it under the `room-walls` key with the record in one undo step.
  2. Under "This wall", on a face that shows the image of its room, `activeTexture` is that image, and applying it again dispatches nothing. Over the color of a room, applying an image stores it on the side with that color as its tint.
  3. Under "This wall", on a side along two rooms with different finishes, `activeTexture` is `null`.
- **Sweeps and fixtures in the same step:** tests of the wall section that expect no pattern group under a letter, and those that expect the whole side as the surface of a letter with nothing active. In `pattern-picker.test.tsx`, the case "renders nothing for a surface kind that has no pattern family" and the case of #1408 in which the whole side renders nothing both use a whole wall side: they take a `ceiling` ref. New stories: `WallThatStartsOnItsRoom`, `PaperedWall`, `WallThatFollowsItsRoom`.
- **Implementer may touch:** `editor/plan/wall-applies-to.ts` (new), `editor/plan/wall-finish-section.tsx` and the modules that #1408 and #1412 made beside it, `editor/elements/wall/wall-inspector.tsx`, `editor/paint/shown-indoor-treatment.ts` (new), `editor/paint/pattern-picker.tsx` (the legend row of a `wall-face` with no region), `editor/library/use-texture-apply.ts`.
- **GREEN approach:** render "Applies to" under a letter from `indoorAppliesToOptions` with the `Segmented` that Outside uses, and give the Outside options the same list form if that costs no test of #1412. The face of a letter is `indoorFaceAt` for the active `room-walls` ref when there is one, else the first stretch. The option that starts pressed is the one whose surface `indoorFaceStartSurface` gives. Under "All walls of the room" the section reads and writes as the room section of cycle 8 does, through the same hook, so the record rule lives in one place. Under "This wall" the shown finish is the own entry, else the one surface that `drawnIndoorFaces` gives for every stretch of the side, else none. Put that in `shownIndoorTreatment`, beside `shownOutdoorTreatment` of #1408, and let the section and `useTextureApply` both ask it. "Same as the room" dispatches `setSurfaceEntries` with `withoutOwnFinish` of cycle 8 for the one side. The prop `outdoor` of the section is absent for a partition, so the unit preferences and the faces toward rooms come in props of their own.
- **Commits:** `test: start the wall inspector on the walls of the room and narrow it to one wall`, `feat: finish all walls of a room or one wall from the wall inspector`.
- [ ] RED, GREEN, BLUE

## Part D: gable walls and trim

### Cycle 11: A roof finishes each gable wall and its trim

- **Behavior:** decisions 8, 9, and 10.
- **Kind:** red-green-blue. Hard (many cases).
- **Test files:** `editor/elements/roof/roof-finish-section-gables.test.tsx` (new), `editor/elements/roof/roof-finish-section-trim.test.tsx` (new), `editor/elements/roof/roof-inspector-gable-finish.test.tsx` (new), `editor/paint/entity-surface.test.ts`, `bridge/react/scene-selection-roof.test.ts`, `editor/library/use-texture-apply-gables.test.tsx` (new), `editor/elements/roof/roof-finish-section.stories.tsx`.
- **Public signatures:**

  ```ts
  // RoofFinishSectionProps gains
  /** The gable walls of the roof's scene node. */
  gableWalls?: readonly GableWallNode[]
  /** Whether the roof draws a soffit, a fascia, or an eave end. */
  hasTrim?: boolean
  northBearing?: number | undefined
  preferences: UnitPreferences
  // `isSurfaceOfSelection` takes Pick<SceneGraph, 'walls' | 'rooms' | 'planGeometry'> and gains the optional `elements`
  // exist: paintTargetForSelection(selectedIds, active, scene: PaintTargetScene), useTextureApply(),
  // commitSelectionAt(event, deps), namesBySide(sides, 'gable')
  ```

- **RED cases for the section:**
  1. "Applies to" ends with one button for each gable wall and then "Trim": "East gable" and "West gable" on the sample gable roof. Two gables on one side are "East gable 1" and "East gable 2". A north bearing of a quarter turn renames them. A gable wall with no height anywhere has no button, a hip roof has none, and `hasTrim` false removes "Trim".
  2. A gable shows the second switch "Gable side" with Outside and Inside. It starts on Outside, follows the active surface, and keeps the side when another gable is chosen. No other choice shows it.
  3. Outside lists the claddings, Inside the wall coverings. Both show the installed images, and the sheen for a plain color. Choosing dispatches one `paint/assign` on the exact `gable-wall` ref.
  4. The outside with no finish of its own shows the first of its `outsideFallbacks` that has one, and a color pick there stores a copy with the new color. With its own finish a button "Same as the wall below" clears it; the button reads "Same as the story" when no wall stands under the gable. The inside shows only its own finish, and its button reads "No finish".
  5. Trim takes a color and a sheen. It has no pattern group and no images. "No finish" clears it.
  6. An active gable whose side is now an eave shows "Whole roof". The controls of the whole roof, the planes, the deck, and the lining are as before, with no sheen.
  7. The outside in coursed stone shows Mortar and Course height, and the inside in a paper shows Pattern color and Repeat. Trim shows neither. A change on an outside that shows the cladding of its story stores a copy on the gable and leaves the entry of the story.
- **RED cases for the target:**
  1. One selected roof keeps a gable side and the trim of its own id as the target, and replaces those of another roof, also when one id starts with the other.
  2. A first 3D click on a gable, and one on the trim, gives that ref and it survives the selection change. A click on a plane after it, with the roof still selected, gives the whole roof, and a second click on the plane gives the plane.
  3. `isSurfaceOfSelection` is true for a gable side that the selected roof draws, and false for one it does not draw, for the trim, and for the planes.
- **RED cases for the library,** with `useTextureApply`: with the outside of a gable that shows the image of its story, `activeTexture` is that image. Over a color from its `outsideFallbacks`, applying an image stores it on the gable with that color as its tint. The inside reads its own entry only. With the trim active `canApply` is false.
- **RED cases for the inspector:** over a session with a gable roof on a clad story, the outside of the east gable shows the cladding of the story; shingles there store `gable-wall:<roof>:<edge>:outside` and nothing else; undo brings the story's cladding back.
- **Sweeps and fixtures in the same step:** the case of `entity-surface.test.ts` that has a gable or trim target replaced by the whole roof, if there is one; render sites of `RoofFinishSection` get `preferences`; the picture stories of the roof inspector gain buttons. New stories: `GableOutside`, `GableInside`, `Trim`.
- **Implementer may touch:** `editor/elements/roof/roof-finish-section.tsx`, `editor/elements/roof/roof-finish-options.ts` (new: options, labels, and fallbacks, because the section has no room for them), `editor/elements/roof/roof-inspector.tsx`, `editor/paint/entity-surface.ts`, `editor/paint/pattern-picker.tsx` (legend rows, if they are not there by kind and side), `editor/library/use-texture-apply.ts`, `bridge/react/scene-selection.tsx`: on a selected roof, a click on a plane keeps that plane only when the active surface is already the roof covering or a part of it, or when nothing is active, else the whole roof. The porch finishes branch has this rule (835db710c); if it is merged, no edit is needed.
- **GREEN approach:** `roofPaintTarget` keeps any ref that carries the roof's id. The gable list is the node's gable walls with at least one piece whose top is above its bottom, each edge once. The second color and the size are `CladdingValues`. What the outside shows is `surfaceDrawnAs` over the own ref and the `outsideFallbacks`; the section and `useTextureApply` ask one function for it. `paintTargetFor` compares `wholeSurfaceOf` of the active surface with that of the picked one. The second argument of `isSurfaceOfSelection` already gives the roof; read its node from `graph.elements`, and take that field as optional so that callers with walls and rooms alone still compile.
- **Commits:** `test: finish a gable wall and the trim of a roof from its inspector`, `feat: finish a gable wall and the trim of a roof from its inspector`.
- [ ] RED, GREEN, BLUE

### Cycle 12: The inside of a gable reads from the inside

- **Behavior:** decision 11. A pattern or an image on either face of a gable wall runs on from the same finish on that side of the wall below, and it is not mirrored.
- **Kind:** red-green-blue. Hard (geometry).
- **Test files:** `core/scene/roof-gable-walls.test.ts`, `engine/scene/roof-gable-builder.test.ts`.
- **Public signatures:**

  ```ts
  export interface GableWallNode {
    /** The frame of the outside face. */
    frame: SurfaceFrame
    /** The frame of the inside face: the same origin and height, with `uAxis` the other way. */
    insideFrame: SurfaceFrame
    // the rest is unchanged
  }
  // exists: wallFaceUv(point: { plan: Point; height: number }, outwardNormal: Point, tiling: SurfaceTiling): Uv
  ```

- **RED cases:**
  1. The east gable on a story at an elevation: `frame` as today; `insideFrame` has the same origin and `vAxis` and the opposite `uAxis`.
  2. With one image on both faces, every texture coordinate of the outside group equals `wallFaceUv` of the same point with the normal that points out of the roof, and of the inside group with the normal that points in. The height is the height above the world datum. Do this for an edge along an axis and for an edge at an angle.
  3. A porch gable has both frames and still draws its trim on both faces.
- **Sweeps and fixtures in the same step:** the case "writes texture coordinates on both faces from the frame of the gable wall" and the two after it in `roof-gable-builder.test.ts`; hand-built `GableWallNode` literals. Grep `gableWalls` and `GableWallNode` in `core`, `engine`, and `bridge`.
- **Implementer may touch:** `core/scene/roof-gable-walls.ts`, `engine/scene/roof-gable-builder.ts`.
- **GREEN approach:** `edgeLineFrameBase(to, from, height)` gives the inside frame. `withFrameUvs` takes the frame of the face.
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

**Documents:** a dated note in ADR-0298 and one in ADR-0308 that point to ADR-0314 (neither is on this branch), and both in its `related` list. `core/scene/indoor-faces.ts` and `core/registries/interior-wall-coverings.ts` join its `sourceFiles`. Then `pnpm knowledge:index`.

**Checks:** the full chain, `pnpm schema:check`, `pnpm rgb:audit` over the range, and `pnpm green:proof` over the range after the last merge. The body closes #378 and #1616.

## Room for the areas of a wall (ADR-0326)

The owner's answer has three steps: all walls of a room, one wall, and then a part of a wall or a ceiling with its own finish. This plan builds the first two. The third is ADR-0326, and it must fit on top with no rework. Three things here are built for it:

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
13. A click on a wall of a room that already has a wall finish still starts on the room. Outdoors a clad story sends the click to the wall (#1412); indoors the owner asked for the room as the default with no such condition.
14. On the plan, a selected wall has no clicked stretch. A letter then stands for the room along the first stretch of its side.
15. "Applies to" under a letter has no option for all rooms of the story. That choice stays in the room inspector.

There is no open question for the owner in this plan. Default 13 is asked together with the questions of `docs/plans/2026-12-25-divide-finishes-on-walls-and-ceilings.md`.

## Left out

- A lower and an upper band on one face, a stripe, an accent panel, a diagonal, and a finish that runs on around a corner or onto the ceiling. These are the areas of ADR-0326 (#1790), planned in `docs/plans/2026-12-25-divide-finishes-on-walls-and-ceilings.md` on `feat/divide-finishes-on-walls-and-ceilings`. A covering runs the full height of its wall until they are built. The modeled wainscot with its paneling stays with #364.
- One finish for a side that differs from room to room apart from the room finishes themselves.
- A covering on window and door reveals, on the ends of free walls, and on chimney breasts. A stack keeps its one finish.
- Ceilings of beadboard or tile. `ceiling` has no family.
- Finishes for the trim inside a room (baseboards, casings), which are not modeled.
- A separate finish for the soffit and the fascia.
- Gable finishes of a porch, which take the porch trim (ADR-0301).
- Patterns drawn on the plan or in the exported plan.
