# Join a Porch Roof to a One-Story Roof Implementation Plan (#1645)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Execution:** role-separated red, green, blue cycles run from the orchestrating session with `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads implementation source and the implementer never reads test source. Every cycle ends with a `refactor:` commit, empty when the review finds nothing. One pull request.

**Goal:** A porch roof whose surface stands above the eave of a one-story roof of its own floor no longer stops in midair at the wall line. It runs on into that roof as far as it stands above it, so the joined pass cuts it along valleys and hides the house plane under it (spec section 14.3, acceptance item 4). A porch roof under the eave keeps today's result.

**Architecture:** Three pure functions in `core/roof/`: one moves a roof edge out along the lines of its neighbors, one measures how far a body stands above another roof beyond one of its edges, and one decides the run-on of a body's single abutting edge against the roofs of its floor. `placedRoofBodies` places each porch roof through the third. Only the placed body changes: the deck, columns, beam, ceiling, the porch outline, and the stored porch stay as they are. The joined pass (ADR-0267) then finds the valleys with no change of its own. No schema, file-format, or command change.

**Tech Stack:** TypeScript, Vitest, `core/` only (no React, no Three.js) for Tasks 1 to 4; the scene harness (`bridge/`, `app/`) and Playwright for Task 6.

**Spec:** `docs/specs/2026-12-04-roofs-and-porches.md`, section 6.2 "Several bodies" (lines 391 to 434, the porch case at line 434), section 6.3 "Lines" (the one-sided valley at lines 445 and 446), and section 14.3 acceptance item 4 (line 939). Prior rulings: ADR-0267 (one joined pass), ADR-0259 and ADR-0260 (the porch roof is a roof body and the porch node carries it), ADR-0256 (a footprint is the intersection of the outset half-planes), ADR-0225 (green proof). Issue: #1645, split from #1556.

Branch: `feat/join-a-porch-roof-to-a-one-story-roof`, worktree `vernacular.wt/porch-roof-join`, based on `main` at e1bcf5654.

## Facts this plan rests on

Each was read or run on this branch at e1bcf5654.

- **The porch roof already takes part in the pass.** `placedRoofBodies` lists the porch bodies of each floor after its roofs (`core/roof/placed-roof-bodies.ts:42-65`), since commit 1d762de8c ("feat: join a porch roof to the house and draw it on the floor above"). The porch node passes `joined` from `roofSurroundingsOf` (`core/scene/porch-kind.ts:83`), and `roofSceneNode` uses `deriveJoinedRoofGeometry(joined.placed, joined.others)` whenever other bodies exist (`core/scene/roof-scene-node.ts:92-95`).
- **The porch roof body ends at its wall.** `porchRoof` turns an attached porch edge into an `abutting` roof edge (`core/porch/porch-roof.ts:4-10`), and an abutting edge has zero overhang (`outsetHalfPlane`, `core/roof/roof-body.ts:74`). A porch with no `plateHeight` takes the floor's `defaultCeilingHeight` (`roofPlateHeight`, `core/roof/roof-body.ts:29-31`), which is the wall height.
- **The gap, reproduced.** On one floor with ceiling 2700, `mainRoof()` (the sample hip, 0 to 10000 by 0 to 6000, pitch 0.5, overhang 400, plate 2700) and `joinedSamplePorch()` with its plate left at the default 2700 (porch (2000,-2000) to (8000,0), north edge attached, pitch 0.25, overhang 300): the porch faces end on y = 0 at up to 3200 mm while the house plane there is at 2700. That leaves an open slot about 500 mm high with no crease, and the house south plane shows again under nothing from y = 0 to about y = 1000.
- **Under the eave it already works.** At the sample plate 2150 (`JOINED_PORCH_PLATE_HEIGHT_MM`) the porch passes under the house soffit and stops at the wall. `core/scene/porch-roof-joined.test.ts:87-97` (no porch south piece beyond y = -200; 560,000 mm² taken from the main south plane) and `core/roof/joined-roof-lines-under-eave.test.ts` pin that case. This plan must leave it unchanged.
- **A run-on gives the right join through the existing pass.** A probe placed the same porch roof with its abutting north edge moved to y = 1500 as a plain floor roof after `mainRoof()`. `deriveJoinedRoofGeometry` and `visibleRoofFaces` then gave:
  - on the main roof, valleys (8300,-150,2625) to (5000,1500,3450) and (5000,1500,3450) to (1700,-150,2625), and abutments (1700,-400,2500) to (1700,-150,2625) and (8300,-150,2625) to (8300,-400,2500);
  - on the porch, eaves, hips from (1700,-2300,2625) and (8300,-2300,2625) to (5000,1000,3450), and a ridge (5000,1000,3450) to (5000,1500,3450), with no abutment and no valley;
  - no porch face corner beyond y = 1500, and no line of either body along y = 0;
  - 7,095,000 mm² taken from the main south plane: the pentagon (1700,-400), (8300,-400), (8300,-150), (5000,1500), (1700,-150).

  Moving the edge to y = 2500 gave the same lines, so any run-on at or past the crossing gives the same join. The nearest run-on (1500) keeps the body smallest.

- **Why 1500.** Beyond the wall line the house south plane is q = 2700 + 0.5y. The porch planes are south 2700 + 0.25(y + 2000), west 2700 + 0.25(x - 2000), and east 2700 + 0.25(8000 - x). The region where all three are at or above q is the triangle (2000,0), (8000,0), (5000,1500).
- **The tools exist.** `HalfPlane {normal, offset}`, `clipConvexPolygon`, `signedDistance`, `halfPlaneLeftOf` (`core/geometry/convex-clip.ts:7-51`); `subtractConvexPolygons` (`core/geometry/convex-subtract.ts:64`); `isDegeneratePolygon` and `pointInPolygon` (`core/geometry/polygon.ts:53,91`); `roofFootprint`, `outsetHalfPlane`, `eavePlanes`, `eavePlaneHeightAt`, `SUPPORTED_SQUARE` (`core/roof/roof-body.ts:66-110`); `acceptedRoof` (`core/roof/roof-rules.ts:108`); `LENGTH_TOLERANCE_MM` (`core/geometry/tolerance.ts:7`).
- **Consumers of the placed bodies.** `placedBodiesOfProject` (roof and porch nodes), `roofSurfaceHeightAt` (`core/roof/roof-surface-height.ts:11`, read by `core/chimney/roof-height-query.ts`), `editor/elements/roof/roof-covered-on-floor.ts`, and the joined test supports. `overlappingBodiesOf` reads `other.body.roof`, so the main node's cache key sees the run-on outline (`core/scene/overlapping-roof-bodies.ts:69-88`). The porch node rebuilds when the main roof changes, as `core/scene/porch-roof-joined.test.ts:139` pins.
- **Other porch roof builders stay alone.** `derivePorchGeometry` (`core/porch/porch-geometry.ts:88-94`) and `acceptedPorchRoofNode` (`core/scene/porch-roof-node.ts:36`) build the porch roof alone from `porchRoof`. `roofPlanesOf` takes the plane frames from that roof (`core/scene/roof-planes.ts:42-51`), and an abutting edge has no plane, so moving it changes no frame.
- **The harness.** `PORCH_HARNESS_FIXTURES` holds `porch` and `porch-stoop` on a 6000 by 4000 room with no roof (`bridge/react/porch-harness-fixtures.ts:71-141`). `HARNESS_FIXTURES` spreads it (`bridge/react/harness-fixtures.ts:328-333`, which is already over 300 lines), and `HARNESS_GEOMETRY_SCENE_KEYS` lists the scene keys (`app/harness-environment.ts:365-377`). `roofOver` in `bridge/react/roof-harness-fixtures.ts:55-66` builds the hip roof of that room on the wall center lines. The e2e captures sit in `e2e/tests/scene-visual-regression.spec.ts:101-127`. The joined-roofs scene landed as one `test(e2e):` commit with its darwin baseline (9e70354f4). `refresh-scene-baselines.yml` is `workflow_dispatch` only.
- **File sizes.** `core/roof/placed-roof-bodies.ts` 65 lines, its test 116; `core/scene/porch-roof-joined.test.ts` 211; `core/roof/roof-surface-height.test.ts` 214; `core/roof/joined-roof-valleys-order.test.ts` 160; `bridge/react/porch-harness-fixtures.ts` 141.
- **ADR number.** `ls docs/knowledge/decisions | grep 0279` prints nothing. ADR-0279 is pre-assigned to this lane.

## Global Constraints

- Red, green, blue in every cycle: one `test:` commit with the failing tests, one `feat:` commit that touches no test file, then one `refactor:` commit (empty when the review finds nothing). `docs:` and `test(e2e):` commits stand outside the cycle.
- ESLint: functions at most 40 lines, files at most 300 lines, at most 3 parameters (use an options object beyond that), nesting at most 3, no nested ternary, no magic numbers except -1, 0, 1, 2, 100 (tests are exempt).
- `core/` imports no React and no Three.js. `engine/` stays the only Three.js importer.
- No schema change, no migration, no new command. The stored porch and its outline never change. Only the placed body of a porch roof runs on.
- Tolerances come from `core/geometry/tolerance.ts`. Add no new epsilon.
- Test buildings are invented. Use the round figures of this plan.
- US English, no em dashes, no internal shorthand, no other product names. Commit subjects at most 100 characters, Conventional Commits, author `Dan Moore <9156191+drmrd@users.noreply.github.com>`, no trailers.
- Put node v22 first on PATH before every Vitest run: `export PATH="$HOME/.nvm/versions/node/v22.22.3/bin:$PATH"`. Each GREEN brief ends with `pnpm vitest run core tests/architecture`.

## Decisions this plan makes

1. **The porch roof runs on.** Of the three ways to close the slot, the porch roof's abutting edge moves out into the roof it stands above, and the pass cuts it along valleys. This is the one-sided valley that spec section 6.3 already names ("a low-pitch porch roof against a steeper house plane"). Rejected: keep stopping at the wall (the slot stays), lower the plate under the eave on the user's behalf (changes the porch the user drew), and close the slot with a vertical cheek wall (no real porch is built that way).
2. **How far.** For an abutting edge `e` of body `B` and a roof `H` of the same floor, let the band be the footprint of `B` with the limit of `e` left out, cut to the far side of the line of `e`, and clipped to the footprint of `H`. For each eave plane `q` of `H`, `R_q` is the band clipped by `p >= q` for every eave plane `p` of `B`. That is a half-plane, because `p - q` is linear in plan. Each non-degenerate `R_q` spans the distances from its nearest to its farthest corner from the line of `e`. The run-on distance is the nearest distance at which the body can end with no open face. Start at the farthest corner of the regions that begin within `LENGTH_TOLERANCE_MM` of the line, or at 0 when there is none. While a region begins more than `LENGTH_TOLERANCE_MM` short of that distance and ends beyond it, move to its far corner. A region that only touches the distance, as where a porch ridge meets the house ridge, does not carry it on. Since `H`'s surface is the lowest of its eave planes, the union of the `R_q` is exactly where `B` stands above `H`. Heights are relative to the floor, since both bodies are on it. For the sample the region above the north plane begins at 4500, so 1500 stands.
3. **When it runs on.** `runOnAbuttingEdge` keeps the body's roof unchanged unless all of these hold:
   - the roof has exactly one abutting edge;
   - some roof of the floor gives a run-on distance above `LENGTH_TOLERANCE_MM` (the largest one wins);
   - the distance stays short of the far side of that roof's footprint band by more than `LENGTH_TOLERANCE_MM`, because a body that reaches the far side does not die into the roof and would show an open end;
   - the band out to that distance lies inside the union of the outlines of the floor's roofs, with no piece left by `subtractConvexPolygons` that is not degenerate;
   - the moved roof is accepted.

   Under the eave every `R_q` is empty, so the 2150 mm case keeps today's body exactly.

4. **Moving an edge.** `roofWithEdgeMovedOut(roof, edgeId, distance)` moves the edge's line out by the distance and rebuilds two corners: the start of the edge, where the line meets the previous edge's line, and the start of the next edge, where it meets the next edge's line. Ids, kinds, pitch, overhangs, and plate stay. It returns undefined when a neighbor is parallel to the edge, when the moved edge turns around, or when `acceptedRoof` rejects the result.
5. **Porches only, own floor only.** The run-on applies to porch roofs (the issue's scope and acceptance item 4), against the roofs of the porch's own floor. A roof's own abutting edge, and a roof of another floor, are not run on (see Follow-ups). The functions take a `RoofBody`, so widening the rule later is a change of one call site.
6. **The footprint grows, the porch does not.** The placed body's footprint now reaches past the wall. The footprint feeds bounds and the cache of overlapping bodies only. The plan drawing comes from the joined lines, and the deck, columns, beam, and ceiling from the porch outline.

## Review Focus

1. **The under-the-eave porch is unchanged.** The 2150 mm sample must keep every existing test and the `scene-porch` baseline (that scene has no house roof at all). Pinned in Task 3 test 2 and Task 4 test 2.
2. **A porch whose sides pass under the eave while its middle stands above it.** Expected: a run-on (1300 for a plate of 2600), with the sides still under the soffit. Pinned in Task 2 test 4.
3. **A porch near the house corner or wider than the house.** Expected: no run-on when the band leaves the house outline. Pinned in Task 3 test 4. Worth a reviewer's look at hip corners, where the porch could rise above the hip plane: the union of the `R_q` takes every plane of `H` into account, so the distance covers it.
4. **A porch whose ridge stands above the house ridge, or meets it.** A porch whose ridge stands above the house ridge would run through it to the far eave. Expected: no run-on (it would show an open end), so it keeps today's slot. Pinned in Task 3 test 3 at pitch 0.6. A porch whose ridge meets the house ridge at the same height (the sample at pitch 0.5) runs on to the ridge, 3000, and its valleys meet there. Pinned in Task 2 and Task 3. Pitch alone does not decide this: a narrower porch as steep as the house stops below the ridge. See Follow-ups.
5. **A porch with two abutting edges** (in an inside corner). Expected: unchanged. Pinned in Task 3 test 5.
6. **The cache.** The porch node already rebuilds when the main roof changes. The main node sees the run-on outline through `overlappingBodiesOf`. No new key is needed, but the reviewer should confirm that a pitch change on the main roof gives a new porch node with the new run-on (Task 4 test 7).
7. **A porch with gable roof edges.** Its gable walls now run into the house solid. The pass raises their bottom as it does for any gable wall (ADR-0267 ruling 6). Not pinned. The reviewer should check that `joinedGableEndWalls` gives nothing above the house surface for that case, and file an issue if it does.

---

### Task 1: Move a roof edge out along its neighbors

**Files:**

- Create: `core/roof/roof-edge-moved-out.ts`
- Test: `core/roof/roof-edge-moved-out.test.ts`

**Interfaces:**

- Produces: `roofWithEdgeMovedOut(roof: Roof, edgeId: string, distance: number): Roof | undefined`. The input is an accepted (counterclockwise) roof. Out means away from the inside of the roof.

- [ ] **Step 1 (RED): write the failing tests** in `core/roof/roof-edge-moved-out.test.ts`. Build roofs with `createRoof` (pitch 0.25, overhang 300, rake overhang 300, plate 2700) or with `porchRoof(joinedSamplePorch())`.
  - `it('moves the north edge of a rectangle out and carries its two corners with it')`: the porch roof of the sample (south (2000,-2000) eave, east (8000,-2000) eave, north (8000,0) abutting, west (2000,0) eave) moved `'north'` by 1500 gives starts (2000,-2000), (8000,-2000), (8000,1500), (2000,1500), with the same ids, kinds, pitch, overhangs, and plate.
  - `it('follows the slanted sides of a trapezoid that widens toward the edge')`: south (3000,-1500), east (7000,-1500), north (8000,0) abutting, west (2000,0), moved `'north'` by 1500, gives north start (9000,1500) and west start (1000,1500), with the other two corners unchanged.
  - `it('follows the slanted sides of a trapezoid that narrows toward the edge')`: south (2000,-2000), east (8000,-2000), north (7000,0) abutting, west (3000,0), moved by 1000, gives north start (6500,1000) and west start (3500,1000).
  - `it('gives nothing when the edge would pass the point where its neighbors meet')`: the narrowing trapezoid moved by 5000 (its side lines meet at (5000,4000)) gives `undefined`.
  - `it('gives an equal roof for a distance of 0')`: `toEqual` the input.
- [ ] **Step 2:** `pnpm vitest run core/roof/roof-edge-moved-out.test.ts`. Expected: FAIL (no such module).
- [ ] **Step 3: commit** `test: pin moving a roof edge out along the lines of its neighbors`.
- [ ] **Step 4 (GREEN):** implement the function (Decision 4) with `halfPlaneLeftOf`, line intersection, and `acceptedRoof`. Allowed file: `core/roof/roof-edge-moved-out.ts`. If the repo has no line-intersection helper in `core/geometry/`, write a private one in this file.
- [ ] **Step 5:** `pnpm vitest run core tests/architecture`. Expected: PASS.
- [ ] **Step 6: commit** `feat: move a roof edge out along the lines of its neighbors`.
- [ ] **Step 7 (BLUE):** `/clean-code-review` (Opus if over 25 lines of product code, else Sonnet), then `/refactor` or an empty marker `refactor: mark the moved roof edge cycle blue`.

### Task 2: How far a body stands above a roof beyond one of its edges

**Files:**

- Create: `core/roof/run-on-distance.ts`
- Test: `core/roof/run-on-distance.test.ts`

**Interfaces:**

- Produces: `runOnDistance(body: RoofBody, edgeId: string, other: RoofBody): number`. Both bodies stand on one floor, and heights compare relative to it. The result is in millimeters, 0 when the body stands above no part of `other` beyond the edge (Decision 2).

- [ ] **Step 1 (RED):** in `core/roof/run-on-distance.test.ts`, build bodies with `roofBody(roof, sampleFloor('ground', 0))`. The house is `mainRoof()`. Each porch is `porchRoof(joinedSamplePorch(overrides))`. Each test checks to within `1e-6`.
  - `it('runs a porch roof at the wall height 1500 mm into the main roof')`: overrides `{ plateHeight: SAMPLE_CEILING_HEIGHT_MM }`; `runOnDistance(porch, 'north', house)` is 1500.
  - `it('gives 0 for a porch roof under the main eave')`: the default sample (plate 2150) gives 0.
  - `it('gives 0 for a roof far from the edge')`: the house moved to x from 30000 to 40000 (`roofOfCorners`) gives 0.
  - `it('runs on only as far as the middle of a porch stands above the eave')`: overrides `{ plateHeight: 2600 }` gives 1300. The band at the wall runs from x = 2400 to 7600, and the apex is at (5000,1300).
  - `it('runs a porch 4000 mm wide on a 6000 by 4000 hip 1000 mm into it')`: the house is an all-eave `roofOfCorners` rectangle (0,0) to (6000,4000). The porch is `createPorch` with edges south (1000,-2400), east (5000,-2400), north (5000,0) attached, west (1000,0), pitch 0.25, overhang 300, and no plate height (2700 from the floor). The result is 1000. These are the numbers of the Task 6 harness scene.
  - `it('measures a porch whose ridge passes above the house ridge out to the far side of the house footprint')`: overrides `{ plateHeight: SAMPLE_CEILING_HEIGHT_MM, roof: { pitch: 0.6, overhang: 300 } }` gives 6400 (spans [0,3600] and [2400,6400]). Its ridge at 4500 passes 300 above the house ridge, so the region above the south plane (out to 3600) overlaps the region above the north plane (from 2400).
  - `it('stops a porch as steep as the house where its ridge meets the house ridge')`: pitch 0.5 gives 3000 to 6 digits. Its ridge at 4200 meets the house ridge at the one point (5000,3000), where the region above the south plane ends and the region above the north plane begins.
  - `it('stops at the house ridge when the porch ridge is above it by less than the length tolerance')`: pitch 0.50000001 gives 3000 with `toBeCloseTo(3000, 3)`.
  - The run-on uses the body's own side limits and is pinned in `core/roof/run-on-distance-limits.test.ts`.
- [ ] **Step 2:** `pnpm vitest run core/roof/run-on-distance.test.ts`. Expected: FAIL (no such module).
- [ ] **Step 3: commit** `test: pin how far a porch roof stands above a roof beyond its wall`.
- [ ] **Step 4 (GREEN):** implement Decision 2 with `SUPPORTED_SQUARE`, `outsetHalfPlane` for every edge but `edgeId`, the reversed half-plane of `edgeId`'s line, `roofFootprint(other.roof)`, and one half-plane per pair of eave planes built from `eavePlaneHeightAt`. Keep each function under 40 lines. Allowed file: `core/roof/run-on-distance.ts`.
- [ ] **Step 5:** `pnpm vitest run core tests/architecture`. Expected: PASS.
- [ ] **Step 6: commit** `feat: measure how far a roof body stands above another roof beyond one of its edges`.
- [ ] **Step 7 (BLUE):** `/clean-code-review` (Opus), then `/refactor` or an empty marker.

### Task 3: Run an abutting edge on into the roof it stands above

**Files:**

- Create: `core/roof/abutting-edge-run-on.ts`
- Test: `core/roof/abutting-edge-run-on.test.ts`

**Interfaces:**

- Consumes: `roofWithEdgeMovedOut` (Task 1), `runOnDistance` (Task 2).
- Produces: `runOnAbuttingEdge(body: RoofBody, floorRoofs: readonly RoofBody[]): Roof`. It returns `body.roof` itself (same object) when nothing runs on (Decision 3).

- [ ] **Step 1 (RED):** in `core/roof/abutting-edge-run-on.test.ts`, with the bodies of Task 2:
  - `it('moves the abutting north edge of a porch at the wall height to y = 1500')`: corners (2000,-2000), (8000,-2000), (8000,1500), (2000,1500), with the edge ids and kinds unchanged.
  - `it('returns the same roof for a porch under the main eave')`: `toBe(body.roof)`.
  - `it('returns the same roof for a porch whose ridge stands above the house ridge')`: the pitch 0.6 porch of Task 2, `toBe(body.roof)`.
  - `it('moves the abutting north edge of a porch as steep as the house to the house ridge at y = 3000')`: the pitch 0.5 porch of Task 2 gives corners (2000,-2000), (8000,-2000), (8000,3000), (2000,3000).
  - `it('returns the same roof for a porch that reaches past the corner of the house')`: a porch from (-1000,-2000) to (3000,0), north attached, plate 2700, against `mainRoof()`, `toBe(body.roof)`.
  - `it('returns the same roof for a porch with two abutting edges')`: the 2700 sample with the east edge's `roofEdge` set to `'abutting'`, `toBe(body.roof)`.
  - `it('returns the same roof with no roof on the floor')`: `runOnAbuttingEdge(porch, [])` is `toBe(body.roof)`.
  - `it('runs on into the roof that it stands above when the floor has two')`: `[farRoof, house]`, where `farRoof` is the far rectangle of Task 2, gives the corners of the first test.
- [ ] **Step 2:** `pnpm vitest run core/roof/abutting-edge-run-on.test.ts`. Expected: FAIL (no such module).
- [ ] **Step 3: commit** `test: pin when a porch roof runs on past its wall`.
- [ ] **Step 4 (GREEN):** implement Decision 3. The band check uses `subtractConvexPolygons(band, floorRoofs.map((roof) => roof.roof.outline points))` and `isDegeneratePolygon` on each piece. Allowed file: `core/roof/abutting-edge-run-on.ts`.
- [ ] **Step 5:** `pnpm vitest run core tests/architecture`. Expected: PASS.
- [ ] **Step 6: commit** `feat: run an abutting edge on into a roof that the body stands above`.
- [ ] **Step 7 (BLUE):** `/clean-code-review` (Opus), then `/refactor` or an empty marker.

### Task 4: A porch roof joins the one-story roof of its floor

**Files:**

- Modify: `core/roof/placed-roof-bodies.ts`
- Test: `core/roof/placed-roof-bodies.test.ts`, `core/roof/joined-porch-run-on.test.ts` (new), `core/scene/porch-roof-run-on.test.ts` (new), `core/roof/roof-surface-height.test.ts`, `core/roof/joined-roof-valleys-order.test.ts`

**Interfaces:**

- Consumes: `runOnAbuttingEdge` (Task 3).
- Produces: no new export. `placedRoofBodies` places each porch roof through `runOnAbuttingEdge`, given the bodies of the accepted roofs of the same floor. The order and the `source` are unchanged.

The "wall-height porch" below is `joinedSamplePorch()` with `plateHeight` deleted, so it takes the floor's 2700. The project is `oneStory([mainRoof()], [porch])`.

- [ ] **Step 1 (RED):** write the failing tests.
  - In `core/roof/placed-roof-bodies.test.ts`, a new `describe('the porch roof body against a roof of its floor')`:
    1. `it('runs the wall-height porch roof 1500 mm on past its wall')`: the porch body's outline starts are (2000,-2000), (8000,-2000), (8000,1500), (2000,1500), and its `source` is the stored porch.
    2. `it('keeps the porch roof under the eave at its wall')`: the 2150 sample keeps (8000,0) and (2000,0).
    3. `it('keeps the porch roof at its wall when the only roof is on another floor')`: the porch on `ground` (elevation 0), `mainRoof()` on `upper` (`UPPER_FLOOR_ELEVATION_MM`).
  - In `core/roof/joined-porch-run-on.test.ts`, using `placedOf`, `deriveJoinedRoofGeometry`, `visibleRoofFaces`, and `totalArea`, with points matched within `VERTEX_TOLERANCE_MM` in either direction: 4. `it('meets the main roof along two valleys')`: the lines of both bodies include valleys (8300,-150,2625) to (5000,1500,3450) and (1700,-150,2625) to (5000,1500,3450). 5. `it('gives the porch roof a short ridge and no abutment')`: the porch lines include a ridge (5000,1000,3450) to (5000,1500,3450) and no line of kind `abutment`. No line of either body lies on y = 0 between x = 2000 and 8000. 6. `it('takes 7,095,000 square millimeters from the main south plane and shows no porch beyond the valleys')`: the main south visible area alone minus joined is 7,095,000 within 1 mm². No visible porch face corner has y above 1500 + `VERTEX_TOLERANCE_MM`.
  - In `core/scene/porch-roof-run-on.test.ts`, deriving with `createSceneGraphDeriver(createElementKindRegistry([roofKind, porchKind]))`, as `porch-roof-joined.test.ts` does: 7. `it('draws the porch roof planes out to the valleys and rebuilds them when the main pitch changes')`: the largest y over the porch node's roof plane pieces is 1500 within 1 mm. After the main roof's pitch becomes 0.9, the porch node is a new object, and its largest y is no longer 1500.
  - In `core/roof/roof-surface-height.test.ts`: 8. `it('reads the porch roof where it runs above the house roof')`: `roofSurfaceHeightAt(project, { x: 5000, y: 500 })` is 3325. Today it reads the house, 2950.
  - In `core/roof/joined-roof-valleys-order.test.ts`, add `{ name: 'wall-height porch run on into the main roof', project }` to `ORDERED_SAMPLES`. It passes before GREEN, because there are no valleys either way. It stays as a guard.
- [ ] **Step 2:** `pnpm vitest run core/roof core/scene`. Expected: tests 1 and 4 to 8 FAIL (the body stops at y = 0, so there are no valleys and the slot is open). Tests 2, 3, and the guard pass.
- [ ] **Step 3: commit** `test: pin a porch roof that joins a one-story roof along valleys`.
- [ ] **Step 4 (GREEN):** in `placedRoofBodies`, compute the bodies of the floor's accepted roofs first. Then place each accepted porch roof as `runOnAbuttingEdge(roofBody(roof, floor), floorRoofBodies)`. Keep the order (roofs, then porches) and every function under 40 lines. Allowed file: `core/roof/placed-roof-bodies.ts`.
- [ ] **Step 5:** `pnpm vitest run core tests/architecture`. Expected: PASS, including every existing porch-join test at plate 2150 unchanged. Then run `pnpm typecheck && pnpm lint`.
- [ ] **Step 6: commit** `feat: join a porch roof that stands above the eave to the roof of its floor`.
- [ ] **Step 7 (BLUE):** `/clean-code-review` (Sonnet; under 25 lines of product code). While it runs, the main thread runs `pnpm green:proof --commit HEAD` in the background with the sandbox off. Then `/refactor` or an empty marker.

### Task 5: ADR-0279 and the spec note

**Files:**

- Create: `docs/knowledge/decisions/ADR-0279-a-porch-roof-above-the-eave-runs-on-into-the-roof-of-its-floor.md`
- Modify: `docs/specs/2026-12-04-roofs-and-porches.md`, section 6.2 (the "Porch roof." bullet, line 434) and section 17.1 (one ruling line).
- Modify: `docs/knowledge/decisions/ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle.md`: one dated line under Status pointing to ADR-0279.

- [ ] **Step 1:** write ADR-0279 in the format of ADR-0267. Front matter: `slug`, `title`, `type: decision`, `tags: [roofs, porches, derived-geometry, public-beta]`, `related` to ADR-0267, ADR-0259, ADR-0260, ADR-0256; `sourceFiles` listing this plan and the four changed source files; `status: current`; `updated: 2026-12-17`. Sections:
  - Status (issue #1645);
  - Context (the slot, with the sample numbers);
  - Decision (Decisions 1 to 6 in prose);
  - Alternatives considered (stop at the wall, lower the plate, a cheek wall, run every abutting edge on);
  - Consequences: only the placed body changes; a porch under the eave is unchanged; a porch as steep as the house, one past the house corner, and one with two abutting edges keep the slot; the porch footprint box now reaches past the wall.
- [ ] **Step 2:** in the spec, extend the "Porch roof." bullet of 6.2: where a porch roof stands above the eave of a roof of its own floor, its abutting edge runs on into that roof as far as it stands above it, so it dies into the roof along valleys; under the eave it runs to the wall as a wing roof does (ADR-0279). Add one 17.1 line that records the ruling and points to ADR-0279.
- [ ] **Step 3:** run the `humanizer` skill over the new ADR prose and the spec text, then `pnpm exec prettier --write` on the changed Markdown, and `pnpm knowledge:index` to check the front matter.
- [ ] **Step 4: commit** `docs: record that a porch roof above the eave runs on into the roof of its floor`.

### Task 6: The scene harness fixture and its baseline

**Files:**

- Modify: `bridge/react/porch-harness-fixtures.ts` (new scene `porch-roof-join`)
- Modify: `bridge/react/roof-harness-fixtures.ts` (export the room's hip roof builder, if the porch module reuses it)
- Modify: `app/harness-environment.ts` (`HARNESS_GEOMETRY_SCENE_KEYS` and its doc comment)
- Modify: `e2e/tests/scene-visual-regression.spec.ts`
- Create: `e2e/tests/scene-visual-regression.spec.ts-snapshots/scene-porch-roof-join-webgl-scene-webgl-darwin.png`

- [ ] **Step 1:** in `porch-harness-fixtures.ts`, let `projectWith` take optional roofs. Add `'porch-roof-join'` (with the scene-id `eslint-disable-next-line` comment the other ids carry). It is the 6000 by 4000 room under its all-eave hip roof: pitch 0.5, overhang 400, rake 300, no plate height, outline on the wall center lines as in `roofOver`. On the south wall stands a porch 4000 wide and 2400 deep, x from 1000 to 5000, built with `southWallEdges(1000, 4000, 2400)`. It has round columns on piers as in `widePorch`, one flight at the middle of the south edge, and a roof of pitch 0.25 and overhang 300 with no plate height. Task 2 test 5 pins its run-on of 1000: valleys from (700,-150,2625) and (5300,-150,2625) to (3000,1000,3200). Add the key to `HARNESS_GEOMETRY_SCENE_KEYS` and one sentence to its doc comment.
- [ ] **Step 2:** in the e2e spec, after the stoop test, add `test('renders a porch roof joined to a one-story hip roof to a stable canvas', ...)` with `captureShell(page, '&scene=porch-roof-join', 'scene-porch-roof-join-webgl.png')`, under a short comment saying that the porch roof stands above the eave and dies into the hip roof along valleys.
- [ ] **Step 3:** `pnpm vitest run bridge app && pnpm typecheck && pnpm lint && pnpm build`. Then `pnpm exec playwright test e2e/tests/scene-visual-regression.spec.ts --project=scene-webgl -g "porch roof joined" --update-snapshots=all` on its own port with a fresh build. Open the new darwin PNG and check by eye: valleys on the house plane, no slot at the wall, and no porch roof above the house beyond the valleys. Run the whole scene spec again without updating. The `scene-porch`, `scene-porch-stoop`, `scene-hip-roof`, and `scene-joined-roofs` baselines must pass unchanged.
- [ ] **Step 4: commit** `test(e2e): render a porch roof joined to a one-story hip roof in the scene harness`. This commit holds the fixture, the key, the spec, and the darwin PNG only.
- [ ] **Step 5 (after the push):** the Linux baseline comes from the `refresh-scene-baselines.yml` workflow. Run `gh workflow run refresh-scene-baselines.yml --ref feat/join-a-porch-roof-to-a-one-story-roof --repo drmrd/vernacular` with the sandbox off. Download the `scene-baselines` artifact. Check that every other `-linux` PNG in it matches the committed one. Commit only `scene-porch-roof-join-webgl-scene-webgl-linux.png` as `test(e2e): add the Linux baseline for the porch roof join scene`.

## Follow-ups to file (not this plan's scope)

- Run a roof's own abutting edge on the same way (a hand-drawn wing roof with an abutting edge on the main eave line of the same floor has the same slot). `1.0` unless the owner ranks it higher.
- A porch roof whose ridge stands above the house ridge still stops at its wall. It needs a cross-gable treatment. File only if a user hits it.
- A porch in an inside corner with two abutting edges keeps the slot when it stands above the eave. File as `1.0`.
- A porch roof against a roof of another floor at the same height (a split level) is not run on. File only if a user hits it.
