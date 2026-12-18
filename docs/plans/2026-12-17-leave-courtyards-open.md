# Leave Walled Courtyards Open Under "Cover this story" Implementation Plan (#1602)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Execution:** role-separated red, green, blue cycles run from the orchestrating session with `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads implementation source and the implementer never reads test source. Every cycle ends with a `refactor:` commit, empty when the review finds nothing. One pull request.

**Goal:** A room whose purpose is open to the sky (Courtyard, Light Well) stays open under "Cover this story": the story gets one hip body for each maximal rectangle of the ring and nothing over the court, while a closet or other inner room is still roofed over.

**Architecture:** The room-purpose registry gains two entries and an optional `openToSky` attribute. `maximalRectangles` gains optional holes, `storyCover` and `coverStoryRoofs` gain optional open areas that send the story to the rectangle path, and `floorStoryCover` reads each bound room's record purpose and passes the clear polygons of open-to-sky rooms as open areas. No schema, file-format, or command change.

**Tech Stack:** TypeScript, Vitest, `core/` only (no React, no Three.js).

**Spec:** `docs/specs/2026-12-04-roofs-and-porches.md`, the "Cover this story" paragraphs of the roof section (lines 522 to 540). Prior rulings: ADR-0267 (one hip body per maximal rectangle), ADR-0274 (the Roof tool and `floorStoryCover`), ADR-0006 and ADR-0038 (registry versions), ADR-0225 (green proof). Issue: #1602, part of #1034.

Branch: `fix/leave-courtyards-open-under-cover`, worktree `vernacular.wt/courtyard-cover`, based on `main` at e1bcf5654.

## Facts this plan rests on

Each was read or run on this branch at e1bcf5654.

- **The defect, reproduced.** Outer walls on the center lines of a square 0 to 12000 mm and free-standing court walls on a square 4000 to 8000 mm, all 200 mm thick, derive two rooms through `deriveRooms`:
  - the ring room: `outerPolygon` -100 to 12100, `holes` `[[4000..8000 square]]` (the court's centerline `polygon`, from `assignHoles` in `core/topology/room-holes.ts`);
  - the court room: `polygon` 4000 to 8000, `clearPolygon` 4100 to 7900, `outerPolygon` 3900 to 8100.

  `coverStoryRoofs` of their two outer polygons gives one roof on -100 to 12100.

- **The court as a sibling face.** The same walls plus two spoke walls, (4000,4000) to (4000,0) and (8000,8000) to (8000,12000), give two L-shaped ring rooms and the court room. Rooms that share a wall meet at its center line: the ring rooms' outer polygons stop at x or y = 4000 and 8000 along the court, and the court room's `outerPolygon` equals its centerline `polygon` (4000 to 8000). Its `clearPolygon` is still 4100 to 7900. The story again gets one roof on -100 to 12100.
- **How a derived room learns its record.** `deriveFloorPlanGeometry(floor, { records })` (`core/topology/floor-plan-geometry.ts`) binds records with `bindRoomRecords` and, for a bound room, sets `id` to `room:record:<recordId>` and `recordId` on the `PlanRoom` (`core/topology/wall-face-records.ts:29`), then applies `mergeOverride`, which copies only `name`, `ceilingHeight`, and `customPolygon`. The room inspector reads purpose the same way: `project.roomRecords?.find((candidate) => candidate.id === roomNode.recordId)` (`editor/elements/room/room-inspector.tsx:123`). `floorStoryCover` already derives its rooms with `records: project.roomRecords`, so each bound room carries `recordId`.
- **Binding a court record in a test.** A record whose `boundary` lists only the four court wall ids with no `side`, and that has no `anchor`, binds by exact wall set (`bindsByWallIdsOnly` and `exactWallSetScore` in `core/topology/room-records.ts`). Only the court room has exactly those walls, in both topologies above.
- **Purpose storage.** `RoomOverride.purpose?: RoomPurposeId` (`core/model/types.ts:219`), with `RoomPurposeId = string`. `RoomRecord extends RoomOverride`. No JSON schema or migration lists purpose ids (only `core/registries/room-purposes.ts` and an old plan name `sunroom`).
- **Registry version.** `ROOM_PURPOSE_REGISTRY_VERSION = 1`. Nothing writes a room-purpose entry into `meta.registryVersions` (`createProject` writes `{}`), and no `RegistryMigration` names room purposes, so a bump triggers no migration. Tests pin only `builtinRoomPurposes.version === ROOM_PURPOSE_REGISTRY_VERSION` (`core/registries/room-purposes.test.ts`) and `version > 0` (`core/index.test.ts:36`). ADR-0038 set the precedent of a version bump for a backward-compatible addition.
- **Picker surfaces.** `RoomPurposeEditor` (`editor/plan/room-purpose-editor.tsx`) lists `Object.values(builtinRoomPurposes.entries)` in registry order. Its test checks the first option and "Parlor" only. Its story baseline `e2e/stories/__screenshots__/editor-roompurposeeditor--default-linux.png` shows the closed select with "Parlor", so new options do not change it. No e2e test names a purpose.
- **Daylight.** `DaylightRoom.openToSky?: boolean` exists (`core/daylight/daylight-field.ts:67`), but nothing outside `core/daylight/` builds a `DaylightRoom` from a project. That adapter is open issue #1535 ("Build the daylight field's rooms from the floor plan"). Out of scope here.
- **Call sites.** `storyCover` and `coverStoryRoofs` are called only from `core/roof/floor-story-cover.ts` and tests. `maximalRectangles` is called only from `core/roof/cover-story.ts` and tests. `floorStoryCover` is called from `editor/elements/roof/roof-tool-options.tsx`. All three are re-exported from `core/index.ts`.
- **File sizes.** `core/geometry/maximal-rectangles.ts` 204 lines, `core/roof/cover-story.ts` 142, `core/roof/floor-story-cover.ts` 26, `core/registries/room-purposes.ts` 79. Test files: `core/roof/cover-story.test.ts` 333 (on the lint exception list), `core/roof/story-cover.test.ts` 182, `core/roof/floor-story-cover.test.ts` 184, `core/geometry/maximal-rectangles.test.ts` 160.
- ADR-0277 is pre-assigned to this lane.

## Global Constraints

- Red, green, blue in every cycle: one `test:` commit with the failing tests, one `fix:` or `feat:` commit that touches no test file, then one `refactor:` commit (empty when the review finds nothing). `docs:` commits stand outside the cycle.
- ESLint: functions at most 40 lines, files at most 300 lines, at most 3 parameters (use an options object beyond that), nesting at most 3, no nested ternary, no magic numbers except -1, 0, 1, 2, 100 (tests and registries are exempt).
- `core/` imports no React and no Three.js.
- No schema change, no migration, no new command. Purpose stays the stored `RoomOverride.purpose` id.
- Existing call sites and tests stay valid: every new parameter is optional and defaults to "no holes" or "no open areas".
- Test buildings are invented. Use the round figures of this plan.
- US English, no em dashes, no internal shorthand, no other product names. Commit subjects at most 100 characters, Conventional Commits, author `Dan Moore <9156191+drmrd@users.noreply.github.com>`, no trailers.
- Each GREEN brief ends with `pnpm vitest run core tests/architecture` (node v22 first on PATH).

## Decisions this plan makes

1. **Purpose carries the flag.** `RoomPurpose` gains `openToSky?: true`. `courtyard` ("Courtyard") and `light-well` ("Light Well") set it. They go in a new `// Open to the sky` group just before `// Catch-all`, so "Other" stays last in the picker.
2. **Registry version 2.** Additive and backward compatible (no saved project names the new ids), following ADR-0038. No migration.
3. **One reader of the flag.** `isOpenToSkyPurpose(purposeId: RoomPurposeId | undefined): boolean` in `core/registries/room-purposes.ts` answers from `builtinRoomPurposes`. An absent or unknown id is not open.
4. **The purpose reaches the cover through `recordId`,** not through `mergeOverride`. `floorStoryCover` looks up the record by `room.recordId` in `project.roomRecords`, the same lookup the inspector does. `Room` and `mergeOverride` do not change.
5. **The open area is the open room's `clearPolygon`** (the court-side faces of its walls). Every room's `outerPolygon` stays in the covered polygons, the open room's included. Evidence: in the sibling-face topology the ring rooms stop at the court walls' center line, and only the court room's own outer polygon covers the band from the center line to the court-side face. Dropping it would leave half of each court wall unroofed. With the clear polygon as the hole, the roof outline sits on a wall face on every side, as it does on the outside of the story.
6. **Holes in maximal rectangles.** `maximalRectangles(polygons, tolerance, holes = [])`: a grid cell is marked when its middle lies in some polygon and in no hole. Hole corners add grid lines. Hole sides join the right-angle check, so a slanted court gives `[]`. Only the polygons set the frame angle.
7. **Open areas force the rectangle path.** `storyCover(outerPolygons, values, openAreas = [])` first drops open areas that are degenerate faces within `OUTLINE_TOLERANCE_MM` (`isDegenerateFace`). If any remain, it skips the single-hull body and returns `rightAngleCover` with those areas as holes. `coverStoryRoofs` gains the same third parameter and passes it on, so the agreement property in `story-cover.test.ts` keeps holding.
8. **A sliver body refuses the story.** After the open areas are cut out, a rectangle narrower than `MINIMUM_COVER_STORY_SIDE_MM` (300 mm) that the wider rectangles do not cover makes the cover refuse with `short-side`. An open area on the edge of the story (a walled yard whose far wall is a garden wall) leaves a strip one wall thick, so it is refused. The rule also refuses a story without a court that has a room narrower than 300 mm which no wider rectangle covers (a narrow connector room). Two rooms offset along a shared wall still get one body for each rectangle. Limit: when the garden walls are 300 mm thick or more, an edge court still gets thin bodies over the walls (see Follow-ups and #1658).

## Review Focus

1. **A court on the edge of the story.** A user who tags a walled yard as Courtyard expects the house roofed and the yard open. The sliver rule gives a `short-side` refusal instead of a wrong roof. Pinned in Task 4, test 4. With garden walls 300 mm thick or more, thin bodies over the walls remain (#1658).
2. **A tiny or zero-area open room** (a light well drawn as a sliver). Expected: it changes nothing. Pinned in Task 3, test 3.
3. **A slanted court in a right-angle house.** Expected: `slanted-side` refusal, not a roof over the court. Pinned in Task 3, test 4.
4. **Untagged and non-open inner rooms.** Expected: today's single hip roof. Pinned in Task 4, test 3.
5. **A court bounded by the ring rooms' own walls** (no free-standing ring). Expected: the same four bodies as the free-standing case. Pinned in Task 4, test 2.

---

### Task 1: Courtyard and Light Well purposes, open to the sky

**Files:**

- Modify: `core/registries/room-purposes.ts`
- Test: `core/registries/room-purposes.test.ts`

**Interfaces:**

- Produces: `RoomPurpose.openToSky?: true`; entries `courtyard` and `light-well`; `ROOM_PURPOSE_REGISTRY_VERSION === 2`; `isOpenToSkyPurpose(purposeId: RoomPurposeId | undefined): boolean`, exported from `core/registries/room-purposes.ts` and re-exported from `core/index.ts` beside `builtinRoomPurposes`.

- [ ] **Step 1 (RED): write the failing tests** in `core/registries/room-purposes.test.ts`:
  - `it('includes the courtyard and light well purposes, both open to the sky')`: `getEntry(builtinRoomPurposes, 'courtyard')?.displayName['en-US']` is `'Courtyard'` and `?.openToSky` is `true`; the same for `'light-well'` and `'Light Well'`.
  - `it('leaves every other purpose without the open-to-sky attribute')`: the ids of entries with `openToSky` set equal `['courtyard', 'light-well']` (sorted).
  - `it('answers whether a purpose id is open to the sky')`: `isOpenToSkyPurpose('courtyard')` and `('light-well')` are `true`; `('closet')`, `('hallway')`, `(undefined)`, and `('no-such-purpose')` are `false`.
  - `it('counts the open-to-sky additions as registry version 2')`: `ROOM_PURPOSE_REGISTRY_VERSION` is `2`.
  - Keep `'includes the explicit other catch-all purpose'`, and add: the last entry of `Object.values(builtinRoomPurposes.entries)` has id `'other'`.
- [ ] **Step 2:** `pnpm vitest run core/registries/room-purposes.test.ts`. Expected: FAIL (no `isOpenToSkyPurpose` export, no entries).
- [ ] **Step 3: commit** `test: pin the courtyard and light well purposes as open to the sky`.
- [ ] **Step 4 (GREEN):** in `core/registries/room-purposes.ts` add `openToSky?: true` to `RoomPurpose` with a one-line doc ("A room of this purpose has no roof or ceiling: the sky is its ceiling."), extend the `purpose` helper with an optional third argument or add a sibling helper for open entries, add the two entries in an `// Open to the sky` group before `// Catch-all`, bump the version to 2, and add `isOpenToSkyPurpose`. Re-export it from `core/index.ts`. Allowed files: those two.
- [ ] **Step 5:** `pnpm vitest run core tests/architecture`. Expected: PASS (`core/index.test.ts` still passes with `version > 0`).
- [ ] **Step 6: commit** `feat: add courtyard and light well room purposes that are open to the sky`.
- [ ] **Step 7 (BLUE):** `/clean-code-review` (Sonnet, under 25 lines of product code), then `/refactor` or an empty marker `refactor: mark the open-to-sky purposes cycle blue`.

### Task 2: Maximal rectangles leave holes out

**Files:**

- Modify: `core/geometry/maximal-rectangles.ts`
- Test: `core/geometry/maximal-rectangles.test.ts`

**Interfaces:**

- Produces: `maximalRectangles(polygons: readonly (readonly Point[])[], tolerance: number, holes: readonly (readonly Point[])[] = []): Point[][]`. Same ordering and corner order as today.

- [ ] **Step 1 (RED):** in `core/geometry/maximal-rectangles.test.ts`, using the file's `box` helper and `TOLERANCE_MM`:
  - `it('finds four bars in a square with a square hole, none over the hole')`: polygons `[box([0, 0], [12000, 12000])]`, holes `[box([4000, 4000], [8000, 8000])]`. The result has length 4 and contains (`arrayContaining`) `box([0, 0], [12000, 4000])`, `box([0, 8000], [12000, 12000])`, `box([0, 0], [4000, 12000])`, `box([8000, 0], [12000, 12000])`.
  - `it('gives the same bars when the room around the hole and the hole room both count')`: polygons `[box([-100, -100], [12100, 12100]), box([3900, 3900], [8100, 8100])]`, holes `[box([4100, 4100], [7900, 7900])]`. Length 4, containing `box([-100, -100], [12100, 4100])`, `box([-100, 7900], [12100, 12100])`, `box([-100, -100], [4100, 12100])`, `box([7900, -100], [12100, 12100])`.
  - `it('ignores a hole outside every polygon')`: `maximalRectangles([box([0, 0], [10000, 6000])], TOLERANCE_MM, [box([20000, 0], [22000, 2000])])` equals `[box([0, 0], [10000, 6000])]`.
  - `it('gives no rectangles for a hole with a slanted side')`: polygons `[box([0, 0], [12000, 12000])]`, hole `[{x:4000,y:4000},{x:8000,y:4000},{x:8000,y:8000},{x:5000,y:8000}]` gives `[]`.
  - `it('gives the same four bars, rotated, for a rotated square with a hole')`: rotate the first case's polygon and hole by the angle the rotated-L test uses, and compare as that test does.
- [ ] **Step 2:** `pnpm vitest run core/geometry/maximal-rectangles.test.ts`. Expected: the first, second, fourth, and fifth fail (holes ignored today); the third passes, which is fine as a guard.
- [ ] **Step 3: commit** `test: pin maximal rectangles that leave a hole out`.
- [ ] **Step 4 (GREEN):** add the optional `holes` parameter. Rotate holes with the polygons, add their corners to the x and y grid lines, include their sides in `isRightAngled`, and have `markedCells` mark a cell only when its middle is in some polygon and in no hole. `longestSideAngle` reads polygons only. Keep each function under 40 lines and the file under 300 (pass `{ polygons, holes }` as one object to `markedCells` if it would take four parameters). Allowed file: `core/geometry/maximal-rectangles.ts`.
- [ ] **Step 5:** `pnpm vitest run core tests/architecture`. Expected: PASS.
- [ ] **Step 6: commit** `feat: leave holes out of the maximal rectangles of a set of polygons`.
- [ ] **Step 7 (BLUE):** `/clean-code-review` (Sonnet), then `/refactor` or an empty marker.

### Task 3: The story cover leaves open areas open

**Files:**

- Modify: `core/roof/cover-story.ts`
- Create: `core/roof/cover-story-open-areas.test.ts` (keeps `cover-story.test.ts`, already over 300 lines, from growing)

**Interfaces:**

- Consumes: `maximalRectangles(polygons, tolerance, holes)` from Task 2.
- Produces: `storyCover(outerPolygons, values, openAreas: readonly (readonly Point[])[] = []): StoryCover` and `coverStoryRoofs(outerPolygons, values, openAreas = []): Roof[]`.

Fixture for this file: `VALUES = { pitch: SAMPLE_PITCH, overhang: SAMPLE_OVERHANG_MM }` from `roof-samples-test-support.ts`; `RING_ROOM = rectangle(-100, -100 to 12100, 12100)`; `COURT_OUTER = rectangle(3900, 3900 to 8100, 8100)`; `COURT_CLEAR = rectangle(4100, 4100 to 7900, 7900)`; a local `shapeOf` that rotates corners to start at the lowest-left corner, as in `cover-story.test.ts`.

- [ ] **Step 1 (RED):** tests:
  1. `it('covers a ring room around a walled court with one hip body for each bar and none over the court')`: `storyCover([RING_ROOM, COURT_OUTER], VALUES, [COURT_CLEAR])` has `roofs` of length 4 whose corners contain the four bars `(-100,-100)-(12100,4100)`, `(-100,7900)-(12100,12100)`, `(-100,-100)-(4100,12100)`, `(7900,-100)-(12100,12100)`. Each roof: `roofFormOf(roof.outline)` is `'hip'`, every edge kind is `'eave'`, `checkedRoof(roof)` equals the roof. No roof corner lies strictly inside `COURT_CLEAR`.
  2. `it('gives the bodies of storyCover from coverStoryRoofs for the same open areas')`: shapes of `coverStoryRoofs([RING_ROOM, COURT_OUTER], VALUES, [COURT_CLEAR])` equal those of test 1.
  3. `it('covers the hull with one body when the only open area is a degenerate face')`: open area `rectangle(6000, 6000 to 6000 + OUTLINE_TOLERANCE_MM / 2, 9000)` gives the same single roof as `storyCover([RING_ROOM, COURT_OUTER], VALUES)` (compare shapes). Also `storyCover(..., [])` equals the two-argument call.
  4. `it('refuses a story whose open area has a slanted side as having a slanted side')`: open area with corners (4100,4100), (7900,4100), (7900,7900), (5000,7900) gives `{ refusal: 'slanted-side' }`.
  5. `it('refuses a court on the edge of the story as having a short side')`: rooms `rectangle(-100,-100 to 8100,6100)` (the house) and `rectangle(-100,5900 to 8100,10100)` (the yard's outer polygon), open area `rectangle(100,6100 to 7900,9900)` gives `{ refusal: 'short-side' }`.
- [ ] **Step 2:** `pnpm vitest run core/roof/cover-story-open-areas.test.ts`. Expected: 1, 2, 4, 5 fail (one hull roof today); 3 may pass.
- [ ] **Step 3: commit** `test: pin a story cover that leaves a walled court open`.
- [ ] **Step 4 (GREEN):** add `openAreas` to `storyCover` and `coverStoryRoofs`, and a third parameter `openAreas` to `rightAngleCover`, which passes it to `maximalRectangles` as holes. Drop degenerate open areas first (`isDegenerateFace(polygonArea(area), polygonPerimeter(area), OUTLINE_TOLERANCE_MM)`; take the absolute area if `polygonArea` is signed). When any remain, go straight to `rightAngleCover`. Update the doc comment of `storyCover` to say that an open area (a court open to the sky) is never roofed. In `rightAngleCover`, also refuse with `short-side` when a rectangle narrower than `MINIMUM_COVER_STORY_SIDE_MM` is not covered by the wider rectangles (the sliver rule of decision 8); an edge court is refused this way, and a garden wall 300 mm thick or more is the limit left to #1658. Allowed file: `core/roof/cover-story.ts`.
- [ ] **Step 5:** `pnpm vitest run core tests/architecture`. Expected: PASS, including the agreement property in `core/roof/story-cover.test.ts` (both functions default to no open areas).
- [ ] **Step 6: commit** `fix: leave open areas such as a walled court out of the story cover`.
- [ ] **Step 7 (BLUE):** `/clean-code-review` (Opus: more than 25 lines across geometry and cover), then `/refactor` or an empty marker.

### Task 4: "Cover this story" leaves a Courtyard or Light Well room open

**Files:**

- Modify: `core/roof/floor-story-cover.ts`
- Create: `core/roof/floor-story-cover-open-rooms.test.ts` (the existing test file is 184 lines; reuse its patterns, not its private helpers)

**Interfaces:**

- Consumes: `isOpenToSkyPurpose` (Task 1), `storyCover(outerPolygons, values, openAreas)` (Task 3), `PlanRoom.recordId`.
- Produces: no new export. `floorStoryCover(project, floorId)` keeps its signature.

Fixture: `projectWithRoofs()` and `GROUND_FLOOR_ID` from `core/commands/handlers/roof-commands-test-support.ts`. Ground floor walls: an outer ring `outer-0..3` on the center lines of the square 0 to 12000 and a court ring `court-0..3` on the square 4000 to 8000, all `createWall(..., { id, thickness: 200 })`, closed counterclockwise. A court record: `{ id: 'court-record', floorId: GROUND_FLOOR_ID, boundary: ['court-0', 'court-1', 'court-2', 'court-3'].map((wallId) => ({ wallId })), purpose }` (no `side`, no `anchor`: binds by exact wall set). The project period is the Victorian default of the existing test (pitch 0.75, overhang 400).

- [ ] **Step 1 (RED):** tests:
  1. `it('leaves a Courtyard room open and covers the ring with one hip body for each bar')` and the same with `'light-well'` (an `it.each` over both ids): `floorStoryCover` gives `roofs` of length 4 whose sorted corners are the four bars of Task 3 test 1; each has pitch 0.75 and overhang 400.
  2. `it('leaves open a Courtyard room bounded by the walls of the rooms around it')`: add spoke walls `spoke-south` (4000,4000) to (4000,0) and `spoke-north` (8000,8000) to (8000,12000). Same four bars.
  3. `it('roofs over a closet or an untagged room inside a larger room with one hip body')` (`it.each` over `'closet'` and no record): one roof whose sorted corners are (-100,-100), (-100,12100), (12100,-100), (12100,12100).
  4. `it('refuses a story whose Courtyard room is on its edge as having a short side')`: walls of a house 0 to 8000 by 0 to 6000 and a yard 0 to 8000 by 6000 to 10000 sharing the wall at y = 6000; a record of the yard's three own walls plus the shared wall, purpose `'courtyard'`. Gives `{ refusal: 'short-side' }`.
- [ ] **Step 2:** `pnpm vitest run core/roof/floor-story-cover-open-rooms.test.ts`. Expected: 1, 2, 4 fail (one hull roof today); 3 passes as a guard.
- [ ] **Step 3: commit** `test: pin Cover this story leaving a Courtyard or Light Well room open`.
- [ ] **Step 4 (GREEN):** in `floorStoryCover`, after deriving the rooms, pass every room's `outerPolygon` as today and, as the third argument, the `clearPolygon` of each room whose record (found by `room.recordId` in `project.roomRecords`) has a purpose for which `isOpenToSkyPurpose` is true. Extract the lookup into a small private function. Update the doc comment. Allowed file: `core/roof/floor-story-cover.ts`.
- [ ] **Step 5:** `pnpm vitest run core editor/elements/roof tests/architecture`. Expected: PASS.
- [ ] **Step 6: commit** `fix: leave Courtyard and Light Well rooms open under Cover this story`.
- [ ] **Step 7 (BLUE):** `/clean-code-review` (Sonnet, under 25 lines), then `/refactor` or an empty marker. The main thread runs `pnpm green:proof --commit HEAD` in the background for each GREEN commit (ADR-0225).

### Task 5: ADR-0277 and the spec note

**Files:**

- Create: `docs/knowledge/decisions/ADR-0277-a-room-purpose-can-mark-a-room-open-to-the-sky-and-cover-this-story-leaves-it-open.md`
- Modify: `docs/specs/2026-12-04-roofs-and-porches.md` (the "Cover this story" paragraph that ends "and no roof over the court.")
- Modify: `docs/knowledge/decisions/ADR-0274-...md` and `ADR-0267-...md`: one dated line under Status pointing to ADR-0277.

- [ ] **Step 1:** write ADR-0277 in the format of ADR-0274 (front matter with `slug`, `title`, `type: decision`, `tags: [roofs, rooms, registries, public-beta]`, `related` to ADR-0274, ADR-0267, ADR-0006, ADR-0038; `sourceFiles` listing this plan and the four changed source files; `status: current`; `updated: 2026-12-17`). Sections: Status (issue #1602), Context (a walled court derives as a room and its surrounding room's outer polygon fills the hull; a closet derives the same way, so holes alone cannot tell them apart), Decision (decisions 1 to 8 above, in prose), Consequences (no schema change; registry version 2 with no migration; the daylight field's `openToSky` should read the same attribute when #1535 builds its rooms; an edge court is refused; a room nested inside an open room is left open with it).
- [ ] **Step 2:** add one paragraph to the spec after "no roof over the court.": a room whose purpose is open to the sky (Courtyard, Light Well) is never roofed; its clear polygon is left out of the rectangles, so the story gets one body for each rectangle around it, and a room of any other purpose inside a larger room is roofed over with it. Cite ADR-0277.
- [ ] **Step 3:** run the `humanizer` skill over the new ADR prose and the spec paragraph, then `pnpm exec prettier --write` on the changed Markdown and `pnpm knowledge:index` to check the front matter.
- [ ] **Step 4: commit** `docs: record that a room purpose can leave a room open to the sky`.

## Follow-ups to file (not this plan's scope)

- Roof the house and leave a garden wall bare when an open-to-sky room sits on the edge of the story (today: `short-side` refusal). `1.0` unless the owner ranks it higher.
- A room inside an open room (a well house in a courtyard) is left open with the court. File only if a user hits it.
- Comment on #1535: when the daylight field builds its rooms from the floor plan, set `DaylightRoom.openToSky` from `isOpenToSkyPurpose` of the room's record purpose.
