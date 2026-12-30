# Work Out Ceiling Areas Once for Each Story Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: test author, implementer, review with the green proof beside it, then a refactor commit.

**Goal:** Removing a story takes every finish that is stored under the story itself, and undo brings them back. The covers of the ceilings walk the walls of a story once for each plan geometry and not once for each region.

**Architecture:** One predicate, `isFloorPaintKey`, reads the typed list of the paint keys of a floor that the file codec already uses. The handler of `removeFloor` drops the keys it matches. In `core/scene/scope-faces.ts` the visible passages of a whole story are found once for each `FloorPlanGeometry`, grouped by the roofed room they face, and each scope takes its group.

**Tech Stack:** TypeScript, Vitest. Core only.

**Design:** ADR-0314 (Consequences) and `docs/specs/2026-06-29-finishes-system.md` (what happens to the entries when the building changes) state the rule for a removed story. The file format specification is corrected in a commit of its own, before the cycles. No new decision record and no schema revision.

## Global Constraints

- `core/` imports no React and no Three.js. Files at most 300 lines, functions at most 40, 3 parameters, no magic numbers.
- Never change a stored map or list in place.
- Another lane works on this branch's editor controls and changes `core/model/paint.ts` and `core/model/finish-regions.ts`. Do not touch those two files.
- US spelling, no em-dashes, no names of other planner products, invented test buildings only.
- Commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and commitlint by hand. No trailers. Never run `git stash`. Node v22 first on PATH.
- `refactor:` commits never edit test bodies.

## What the code does now

- `removeFloorHandler` (`core/commands/handlers/project-command-handlers.ts:91-102`) drops `story-exterior:<floorId>`, the finish regions of the story, and their entries. `story-walls:<floorId>`, `floor:<floorId>`, and `ceiling:<floorId>` stay. These four are all the kinds of surface that belong to a whole floor: `FLOOR_PAINT_KEYS` (`core/format/codec/painted-ids.ts:22`) lists them with a type that refuses a missing kind.
- Room records stay when their story goes, and so do `room-floor`, `room-ceiling`, and `room-walls` entries (ADR-0298). That is the design and does not change. Nor do the entries of walls and roofs.
- `piecesOnCeiling` (`core/scene/finish-region-ceiling-covers.ts:262`) calls `stretchesInWalk` for each region with a ceiling part. That runs `passagesOfScope` (`core/scene/scope-faces.ts:81`), which looks at both sides of every wall of the story and keeps those of one room.
- The rooms are not derived again each time. `derivePlanRooms` (`core/topology/wall-network.ts:76`) returns the list that the network was built with, and `roofedRoomFinder` only pairs that list with the bound rooms. The cost is in the pieces and the visible stretches of all walls.
- A drag of a wall end sends its whole move to the session at each pointer move (`editor/plan/use-transaction-drag.ts`), and the session tells its views each time. With the 3D view open, each move that changes the wall gives the story a new geometry and derives its covers again.

## Review Focus

1. The new predicate compares whole keys. A story whose id begins with the id of the removed one keeps its finishes.
2. The stored walk is keyed by the geometry object and by the room object in it, never by a floor id or a record id: two geometries of one floor must not share it.
3. The second refactoring gives the same pieces in the same order as before.

---

### Cycle 1: Scopes on one plan geometry do not mix (pin)

- **Behavior:** the covers of the ceilings and the lists of faces are right when several rooms, the outside, and several regions of one room are asked of one geometry object, in any order. This holds now. It guards the refactoring in cycle 2.
- **Kind:** pin, one `test:` commit that passes at once.
- **Test file:** `core/scene/finish-region-scopes-on-one-geometry.test.ts` (new).
- **Public signatures,** all from `core/index.ts`:

  ```ts
  export function ceilingCovers(input: FinishRegionInput): CeilingCovers[]
  export function scopeFaces(input: FinishRegionInput, scope: FinishRegionScope): ScopeFace[]
  ```

  Helpers: `houseInput`, `houseWallsBetween`, `LEFT`, `RIGHT`, `OUTSIDE` (`finish-region-covers-test-support.ts`); `border`, `ceilingPieces`, `expectFilled`, `less`, `rect`, `together` (`finish-region-ceiling-covers-test-support.ts`); `wall` (`outdoor-faces-test-support.ts`); `faceLines`, `AROUND_LEFT_ROOM` (`scope-faces-test-support.ts`). The house is 6000 by 4000 mm with walls of 100 mm and a partition at x = 3000.

- **Cases:**
  1. A border of 450 mm in the left room and one in the right room, on one input. The pieces fill both borders: x from 50 to 2950 less 500 to 2500, and x from 3050 to 5950 less 3500 to 5500, both with y from 50 to 3950 less 500 to 3500.
  2. Two regions of the left room on one input, a border of 450 mm and one of 200 mm. Each cover, found by its surface, fills its own border.
  3. `faceLines` of the left room, the outside, and the left room again on one input. The first and the last are `AROUND_LEFT_ROOM`, and the outside equals the lines from an input of its own. The same with the outside asked first.
  4. The covers of a house with the partition at x = 3000, then those of a second input with the partition at x = 3500 and the same ids for the floor, the walls, and the records, then the first again. Each has the border of its own rooms.
- **Show that each can fail:** keep the passages under the floor id for case 4, and one list for all scopes for cases 1 to 3, in a throwaway edit that is not committed.
- **Commit:** `test: ask one plan geometry for the areas of several rooms and of the outside`
- [ ] Pin

### Cycle 2: A removed story takes its own finishes with it

- **Behavior:** `removeFloor` drops the finishes stored under `floor:<id>`, `ceiling:<id>`, `story-walls:<id>`, and `story-exterior:<id>` in the same undo step. Every other entry stays, but for those of the story's finish regions, which it removes already.
- **Kind:** red-green-blue. Stored data.
- **Test file:** `core/commands/handlers/remove-floor-with-its-finishes.test.ts` (new).
- **Public signatures:** `removeFloor(floorId: string)` from `core/commands/handlers/project-commands.ts`; `surfaceKey(ref: SurfaceRef): string` and `roomSurfaceKey(kind, roomRecordId)` from `core/model/paint.ts`; `dispatcherFor(project)`, `twoLoopsWithOneRecord()`, `GROUND_FLOOR_ID`, `UPPER_FLOOR_ID` from `core/commands/testing/room-record-fixtures.ts`. The predicate that the fix adds is not tested by name.
- **RED cases:**
  1. For each of the four kinds, a project with that entry on both stories. Removing one story leaves the entry of the other alone. The case of `story-exterior` passes already.
  2. All four entries on the removed story. They leave with one history entry. Undo gives back the paint map and the floors as they were, and redo removes the four again.
  3. These stay when the story goes: `room-floor`, `room-ceiling`, and `room-walls` of a room record of the story, the whole side and the exterior region of one of its walls, an entry of a roof and one of a chimney, and all four entries of a third story whose id begins with the removed id (`g` and `g2`). This passes already and must keep passing.
  4. When the four were the only entries, `project.paint` is undefined afterward.
  5. A story with no finish of its own is removed, and `project.paint` is the same object as before. This passes already.
- **Fixtures and tests that must change in the same RED step.** Two existing tests expect the entries to stay:
  - `core/commands/handlers/finish-regions-beside-other-commands.test.ts`: `paintOf` adds `floor:<ground>` as an entry that has nothing to do with regions, and the first case removes the ground story. Use an entry that no story owns, such as `chimney:stack`.
  - `core/commands/room-finish-binding.test.ts`, "removing the story of finished rooms": it expects the whole paint map to stay. Expect the same record ids and the same map without `floor:<ground>` and `ceiling:<ground>`. The rest of the case, with the decode and the undo, stays.

  With the change in place, the tests of `core/commands`, `core/format/codec`, and `core/paint` were run, with the two others that remove a story: these two are the only ones that fail.

- **Implementer may touch:** new `core/paint/floor-paint-keys.ts`; `core/commands/handlers/project-command-handlers.ts`.
- **GREEN approach:** the new module follows `roof-paint-keys.ts` and `porch-paint-keys.ts`. For now it reads the list where it is:

  ```ts
  import { FLOOR_PAINT_KEYS } from '../format/codec/painted-ids'

  /** Whether a paint key belongs to a surface of this whole floor, and not to a room or a wall on it. */
  export function isFloorPaintKey(key: string, floorId: string): boolean {
    return FLOOR_PAINT_KEYS.some((keyOf) => keyOf(floorId) === key)
  }
  ```

  In the handler, `removePaintKeys(state, (key) => isFloorPaintKey(key, params.floorId))` takes the place of the line that drops the one cladding key, and the imports that are no longer used go. The refusal for a chimney stays before it. `removePaintKeys` keeps the same map when nothing matches.

- **BLUE.** The review lists these two refactorings as items, with this text, beside what it finds itself. They move lines that the RED cases do not run, so they are not part of the fix.
  1. **The list of the floor's keys moves beside its predicate.** `FLOOR_PAINT_KEYS` and `FloorSurfaceKind` move from `core/format/codec/painted-ids.ts` to `core/paint/floor-paint-keys.ts`, with the comment that each list has every kind of its owner by type. The list is typed `readonly ((floorId: string) => string)[]`. `own-floor-ids.ts` and `floor-ids-in-use.ts` import it from there. A command then no longer imports from the codec, and the read of a repeated floor id and the removal of a story still share one list. `storyExteriorKey` in `core/paint/story-paint.ts` loses its `export`, because only that file still calls it. ADR-0190 names `painted-ids.ts`, which stays with the other two lists.
  2. **The passages of a story are found once.** In `core/scene/scope-faces.ts`, `passagesOfScope` becomes:

     ```ts
     /** The visible passages by the roofed room they face, in wall order. Those outdoors have none. */
     type StoryPassages = ReadonlyMap<PlanRoom | undefined, readonly VisiblePassage[]>

     const passagesByGeometry = new WeakMap<FloorPlanGeometry, StoryPassages>()

     /**
      * The visible passages of the scope in wall order, those of one face in the order of the walk.
      * The walk over the walls is kept for each plan geometry, because each ceiling region reads it.
      */
     function passagesOfScope(
       geometry: FloorPlanGeometry,
       scope: FinishRegionScope,
     ): readonly VisiblePassage[] {
       const ofStory = getOrCreate(passagesByGeometry, geometry, () => passagesOfStory(geometry))
       return ofStory.get(roomOfScope(geometry, scope)) ?? []
     }
     ```

     `passagesOfStory(geometry)` is the present body without the filter: for each wall, its pieces on the left and then its pieces on the right in reverse, each with `side` and `room: roofedRoomBeside(piece, side, roofedRoomAt)`, then `visibleStretches` over all of them, then a `Map` filled by `room` in that order. `getOrCreate` is in `core/topology/get-or-create.ts`. Do not use `Map.groupBy`, which the library setting of the project (ES2022) does not have. No function changes its callers or its export, and `finish-region-ceiling-covers.ts` needs no edit. `scopeFaces` gains from it too. A prototype of this gave the same pieces for a story of 200 walls with 1, 10, and 45 ceiling borders, and passed the tests named below.
  - **Tests to run for the second one:** `core/scene/scope-faces*.test.ts`, `core/scene/finish-region*.test.ts`, `engine/scene-view/scene-view-finish-regions.test.ts`, `engine/scene/room-builder-regions.test.ts`, `app/harness-finish-regions.test.ts`.
  - **Tests to run for the first one:** `core/commands/handlers/`, `core/commands/room-finish-binding.test.ts`, `core/format/codec/decode-document-*.test.ts`, `core/paint/`.

- **Commits:**
  - `test: expect a removed story to take the finishes of its rooms, floors, and ceilings with it`
  - `fix: remove every finish that is stored under a story together with the story`
  - `refactor: walk a story once for its ceiling areas and keep its paint keys in one place`
- [ ] RED, GREEN, BLUE

## Defaults taken

1. All four keys of a floor go, `floor` and `ceiling` included, which stayed before this work too. A key that names a removed story can never be shown again, because a new story gets a new id, and an image in it would be saved with the project for as long as the file lives.
2. Files that already hold such a leftover are not cleaned when they open. The entries draw nothing, and a read that drops stored data is a repair that the user has to choose (ADR-0190).
3. The room finder gets no store of its own. The stored walk builds it once for each geometry on the path of the ceilings, and one build costs next to nothing, because the rooms are kept with the network.
4. The walk around one room is not stored for each scope. It passes only the few faces of that room, once the passages of the story are known.
5. No control of the app removes a story yet. Only the command and its undo change.

## After the cycles

1. The coordinator measures the covers and one step of a drag again on the finished branch, and puts the times beside the earlier ones in the result of the lane.
2. No picture and no browser journey changes, because no cover changes and no control is added. A moved picture is a defect of this work.
