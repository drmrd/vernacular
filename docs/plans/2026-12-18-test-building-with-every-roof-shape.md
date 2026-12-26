# Test Building with Every Roof Shape Implementation Plan (#1570)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Execution:** role-separated red, green, blue cycles run from the orchestrating session with `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads implementation source and the implementer never reads test source. Every cycle ends with a `refactor:` commit, empty when the review finds nothing. One pull request.

**Goal:** One invented building holds every case of spec section 1.1 together: a main hip roof, a cross gable on its front, a one-story wing whose lower roof runs under the main eave to the wall, a canted bay roof, a porch whose roof joins a one-story roof, and a walled courtyard left open. A test drives the real Roof tool, Cover this story, and the commands behind the roof inspector and the room purpose editor to build its roofs, and checks that they equal the fixture's roofs. The scene harness renders the fixture, and its darwin and Linux baselines are committed (spec section 14.3, acceptance item 6).

**Architecture:** A new fixture module `bridge/react/every-roof-harness-fixtures.ts` builds the project from public core factories and exports it, plus a scene key `every-roof-building` that `HARNESS_FIXTURES` spreads. A jsdom test in `editor/elements/roof/` mounts the tool rail and the plan over that project with its tool-built roofs removed, builds them again through the tools, and compares. No core, schema, command, or user-facing change.

**Tech Stack:** TypeScript, Vitest (node and jsdom), the scene harness (`bridge/`, `app/`), Playwright `scene-webgl`.

**Spec:** `docs/specs/2026-12-04-roofs-and-porches.md`, section 1.1 (the cases), section 3 (five bodies: main hip, cross gable, wing roof, bay roof, porch roof), section 12.1 (the tools), section 14.3 acceptance items 1, 2, 4, and 6. Issue: #1570.

Branch: `feat/test-building-with-every-roof-shape`, worktree `vernacular.wt/every-roof-building`, based on 2ce1ca014 (holds #1551, #1556, #1602, #1626, and #1645).

## Facts this plan rests on

Each was read on this branch at 2ce1ca014.

- **Roof tool.** `placeRoof` in `editor/elements/roof/use-roof-tool.ts` takes the period preset (`roofPresetFor(resolvePeriod(project, floorId))`), builds `rectangleRoof(rectangle, { pitch, overhang })` (an all-eave hip, `core/roof/rectangle-roof.ts`), refuses with "No roof fits that rectangle" or "A roof already covers that rectangle" (`isRoofCoveredOnFloor`, `editor/elements/roof/roof-covered-on-floor.ts`), else dispatches `addRoofs(floorId, [roof])`. Corners snap to the rooms' `outerPolygon` (outer wall faces). Ids come from `crypto.randomUUID()` and `rakeOverhang` defaults to `overhang` (`core/roof/create-roof.ts`).
- **Cover this story.** `roof-tool-options.tsx` calls `floorStoryCover(project, floorId)` and dispatches `addRoofs(floorId, cover.roofs)`. `floorStoryCover` refuses with `has-roofs` once the floor has any roof, covers every derived room's `outerPolygon` with the period preset, and leaves rooms whose purpose is open to the sky (Courtyard, Light Well) open (`core/roof/floor-story-cover.ts`). One convex outline gives one hip.
- **Inspector.** The Form buttons dispatch `setRoofEdgeKinds(floorId, roof.id, edgeKindsForForm(...))` and Turn ridge dispatches `setRoofEdgeKinds(... edgeKindsWithRidgeTurned(...))` (`editor/elements/roof/roof-inspector.tsx`, `core/roof/roof-form.ts`). Gable puts the gables on the shorter pair of sides, so the ridge runs the long way. Abutting edges keep their kind. No control sets one edge to `abutting`: that is #1659.
- **Room purpose.** `editor/plan/room-purpose-editor.tsx` dispatches `setRoomPurpose(target, purpose)` (`core/commands/handlers/room-commands.ts:132`); `room-purpose-editor.test.tsx` pins the wiring.
- **No Porch tool, no bay roof tool.** `addPorch` has no editor caller (#1515). The Roof tool draws rectangles only and Cover refuses slanted sides, so a canted bay roof comes from data (#1659).
- **Test support.** `mountRoofTool({ walls, activeFloorId, upperFloor, strictMode })` in `editor/elements/roof/roof-tool-test-support.tsx` (220 lines) mounts `ToolRail` and `PlanView` over `createEditorSession(victorianProject(...))` with floor ids `ground` and `upper` and wall thickness 200. It returns `session`, `roofs()` (ground floor only), `dispatched()`, and the `planPointer` helpers: `pressAt`, `dragFromTo`, `changeActiveFloor`, `turnSnappingOff`, `snapRadiusMm`. `armRoofTool()` and `coverStory()` click the real controls. It has no option to start from a given project.
- **Existing e2e journeys.** `e2e/tests/journeys/draw-a-roof.spec.ts` covers Cover this story, a pointer rectangle, and a keyboard rectangle. `edit-a-roof-and-a-chimney-in-the-inspector.spec.ts` covers Form Gable and pitch. No journey sets Courtyard.
- **Harness.** `HARNESS_FIXTURES` (`bridge/react/harness-fixtures.ts`, 335 lines) spreads `ROOF_`, `PORCH_`, and `CANTED_BAY_HARNESS_FIXTURES`. `HARNESS_GEOMETRY_SCENE_KEYS` and its doc comment sit at `app/harness-environment.ts:367`; `app/harness-environment.test.ts:322` checks every key. `bridge/react/roof-harness-fixtures.ts` is 261 lines, so the new building gets its own module. The `joined-roofs` scene there is the precedent for a cross gable that projects 1000 mm past an upper front wall with no wall below. `porch-harness-fixtures.ts` builds `joinedPorch()` from private helpers such as `southWallEdges(left, width, depth)` (a porch on the wall face y = 0).
- **Baselines.** The scene spec calls `captureShell(page, '&scene=<key>', 'scene-<key>-webgl.png')`; PNGs land in `e2e/tests/scene-visual-regression.spec.ts-snapshots/scene-<key>-webgl-scene-webgl-{darwin,linux}.png`. `refresh-scene-baselines.yml` is `workflow_dispatch` only. At this base `scene-porch-roof-join-webgl-scene-webgl-linux.png` is missing (only the darwin PNG exists).

## Decisions

1. **The invented building.** Victorian period (preset pitch 0.75, overhang 400). Floors `ground` (elevation 0) and `upper` (elevation 3000), ceilings 2700, walls 200 thick with center lines 100 inside the outer faces below, so every outer face sits on a round number. Plan y grows to the back; the front is y = 0.
   - Main block, both floors: outer faces x 0 to 10000, y 0 to 7000. The upper story is a plain rectangle.
   - Canted bay, ground floor, on the front: back x 400 to 2800 on y = 0, front x 1000 to 2200 on y = -600.
   - Wing, one story, east: outer faces x 10000 to 14000, y 0 to 5000.
   - Courtyard, ground floor, behind the wing: x 10000 to 14000, y 5000 to 9000, walled on the east and north by garden walls and on the west by the main block and a garden wall from y 7000 to 9000. Purpose Courtyard. No roof covers it.
   - Porch, ground floor, on the wing's front: x 10500 to 13500, y -2000 to 0, the back edge attached, one 1200 flight on the front edge, roof pitch 0.25 and overhang 300 with no plate height, the column, pier, and railing values of `joinedPorch()`.
   - Roofs (ids fixed in the fixture): `main-hip` on `upper`, the cover of the upper story; `cross-gable` on `upper`, x 3000 to 7000, y -1000 to 3500, Form Gable (gables front and back, as in `joined-roofs`); `wing-roof` on `ground`, the wing rectangle with its west edge `abutting` and the rest eaves; `bay-roof` on `ground`, the trapezoid with three eaves and an abutting back, pitch 0.5, overhang 300. The porch roof comes from the porch.
2. **Proof through the tools, in jsdom.** The cheapest proof that still runs the real tool path is a jsdom test over `mountRoofTool`: the real `ToolRail`, `PlanView`, Roof tool hook, snapping, period preset, covered refusal, and the Cover this story button. An e2e journey would add a browser and a build for the same dispatches, and the UI wiring of the inspector buttons and the purpose editor is already pinned by their component tests and the two journeys above. A command-only replay would skip the snap and the refusals. So the test clicks Cover this story and draws rectangles through the plan, and dispatches `setRoofEdgeKinds` with `edgeKindsForForm` and `setRoomPurpose` the way those controls do.
3. **What comes from data.** The canted bay roof and the porch, and the wing roof's `abutting` west edge, which the test sets with `setRoofEdgeKinds` directly because no control does (#1659, #1515). The test names these steps in a comment so the gap stays visible.
4. **Order of the build.** Cover this story first on `upper` (it refuses once any roof exists there), then the cross gable rectangle on `upper` (it projects past the main eave, so the covered check accepts it), then Form Gable on it. On `ground`, set Courtyard on the court, then draw the wing rectangle and set its west edge abutting. Cover this story is not used on `ground`: it would also roof the ground rooms under the upper story (follow-up below). The courtyard stays open because no roof is drawn over it.
5. **Comparison.** For each floor, the tool-built roofs equal the fixture's roofs in pitch, overhang, rake overhang, plate height, and edges as a cyclic list of `(start, kind)` rotated to start at the corner with the smallest x then y, ignoring every id. Points within 1 mm.
6. Red, green, blue in Task 1: one `test:` commit with the failing tests, one `feat:` commit that touches no test file, then one `refactor:` commit (empty when the review finds nothing). `test(e2e):` commits stand outside the cycle.

## Task 1: The fixture and the proof that the tools build it

**Files:**

- Create: `bridge/react/every-roof-harness-fixtures.ts`, `bridge/react/every-roof-harness-fixtures.test.ts`, `editor/elements/roof/every-roof-building-tools.test.tsx`.
- Modify: `editor/elements/roof/roof-tool-test-support.tsx` (RED only), `bridge/react/harness-fixtures.ts`, `app/harness-environment.ts`, and `bridge/react/porch-harness-fixtures.ts` if the GREEN exports a porch helper.

**Interfaces:**

- `export function everyRoofProject(): Project`: the whole building, floor ids `ground` and `upper`, roof ids as in Decision 1.
- `export const EVERY_ROOF_HARNESS_FIXTURES: { 'every-roof-building': SceneGraph }`, built with `deriveSceneGraph(everyRoofProject(), BUILTIN_ELEMENT_KINDS)`.
- `MountRoofToolOptions.project?: Project`: when given, the session starts from it and `walls` and `upperFloor` are ignored. Add `roofsOn(floorId: string): readonly Roof[]` to the returned object.

- [ ] **Step 1 (RED):** `/test-first` with the Interfaces above and Decisions 1 to 5. Two test files and the test-support change. If `roof-tool-test-support.tsx` would pass 300 lines, put the new option in a sibling `*-test-support.tsx`.

  `bridge/react/every-roof-harness-fixtures.test.ts` (node), after the pattern of `canted-bay-harness-fixtures.test.ts`:
  - `it('holds a roof node for the main hip, the cross gable, the wing, and the bay, and a porch node with a roof')`
  - `it('puts two valleys on the main hip where the cross gable meets its front')` (acceptance item 1)
  - `it('runs the wing roof under the main eave to the main wall with no face past the wall line')` (acceptance item 2)
  - `it('joins the porch roof to the wing roof with valleys on the wing roof')` (acceptance item 4)
  - `it('leaves the courtyard open: no roof footprint covers the court and its room purpose is Courtyard')`

  `editor/elements/roof/every-roof-building-tools.test.tsx` (jsdom), starting from `everyRoofProject()` with `main-hip`, `cross-gable`, and `wing-roof` removed and the court's purpose cleared:
  - `it('covers the upper story with one hip equal to the main hip')`: `changeActiveFloor('upper')`, `armRoofTool()`, `coverStory()`.
  - `it('draws the cross gable with the Roof tool and gables it like the fixture')`: the rectangle gesture of `roof-tool-pointer.test.tsx` from (3000, -1000) to (7000, 3500), then `setRoofEdgeKinds` with `edgeKindsForForm(roof, 'gable')`.
  - `it('draws the wing roof with the Roof tool and abuts its west edge like the fixture')`: back on `ground`, the rectangle from (10000, 0) to (14000, 5000), then `setRoofEdgeKinds` with the west edge `abutting` (no control yet, #1659).
  - `it('builds roofs on every floor equal to the fixture roofs and refuses nothing')`: all steps in Decision 4 order, then the Decision 5 comparison for both floors, and `planNotice()` is null.

- [ ] **Step 2:** `pnpm vitest run bridge/react/every-roof-harness-fixtures.test.ts editor/elements/roof/every-roof-building-tools.test.tsx`. Expected: FAIL, the module `every-roof-harness-fixtures` does not exist.
- [ ] **Step 3: commit** `test: pin an invented building with every roof shape and its build through the roof tools`.
- [ ] **Step 4 (GREEN):** `/implement`. Build `everyRoofProject()` per Decision 1 from public core factories (`createWall` with `thickness: 200`, `createFloor`, `createRoof`, the porch factories `joinedPorch()` uses, and a room record with purpose Courtyard for the court). Keep each function under 40 lines and the file under 300. Spread `EVERY_ROOF_HARNESS_FIXTURES` into `HARNESS_FIXTURES`, add `'every-roof-building'` to `HARNESS_GEOMETRY_SCENE_KEYS`, and describe the scene in its doc comment. If the tool test reports a snapped corner that differs from Decision 1 (for example the wing's west edge on the inner face of the main wall), make the fixture match what the tool builds and say so in the commit body. Allowed files: the four in Modify (not the test support) and the new fixture module.
- [ ] **Step 5:** `pnpm vitest run bridge app editor/elements/roof && pnpm typecheck && pnpm lint`. Expected: PASS.
- [ ] **Step 6: commit** `feat: add an invented test building with every roof shape to the scene harness`.
- [ ] **Step 7 (BLUE):** `/clean-code-review` on Sonnet (fixture data and one spread line; Opus if the GREEN passes 25 lines of logic outside data), with `pnpm green:proof --commit HEAD` in the background from the main thread. Then `/refactor`, or an empty `refactor:` marker when nothing is actionable.

## Task 2: Render the building in the scene harness (darwin)

**Files:** Modify `e2e/tests/scene-visual-regression.spec.ts`; create `e2e/tests/scene-visual-regression.spec.ts-snapshots/scene-every-roof-building-webgl-scene-webgl-darwin.png`.

- [ ] **Step 1:** add, after the `porch-roof-join` test, `test('every roof shape in one building', ...)` calling `captureShell(page, '&scene=every-roof-building', 'scene-every-roof-building-webgl.png')`. Widen the camera framing only through the harness's existing options if the building does not fit.
- [ ] **Step 2:** `pnpm build`, then with node 22 first on PATH and the sandbox off, `pnpm exec playwright test e2e/tests/scene-visual-regression.spec.ts --project=scene-webgl -g "every roof shape" --update-snapshots=all` on its own port. Open the darwin PNG and check by eye: two valleys at the cross gable, the wing roof meeting the main wall under the eave, the bay roof, the porch roof running into the wing roof, and the court open. Run the whole scene spec again without updating; every other baseline passes unchanged.
- [ ] **Step 3: commit** `test(e2e): render the invented building with every roof shape in the scene harness`. This commit holds the spec change and the darwin PNG only.

## Task 3: The Linux baseline

- [ ] **Step 1 (after the push):** window the commit dates first under the off-hours rule, then push. Run `gh workflow run refresh-scene-baselines.yml --ref feat/test-building-with-every-roof-shape --repo drmrd/vernacular` with the sandbox off. Download the `scene-baselines` artifact. Check that every other `-linux` PNG in it matches the committed one.
- [ ] **Step 2: commit** `test(e2e): add the Linux baseline for the every roof shape scene`, holding only `scene-every-roof-building-webgl-scene-webgl-linux.png`. If the branch still lacks `scene-porch-roof-join-webgl-scene-webgl-linux.png` and the porch join lane has not landed it, add it in a separate `test(e2e): add the Linux baseline for the porch roof join scene` commit.

## Follow-ups to file

- **New:** "Leave the rooms under the story above out of Cover this story." Cover this story roofs every room of a floor, so on the ground floor of a two-story block with a one-story wing and court it also roofs the rooms under the upper story. Today the wing must be drawn rectangle by rectangle. Once Cover skips those rooms, the proof can cover the ground floor in one press and see the Courtyard left open by Cover itself.
- **Already filed, referenced, not filed again:** #1659 (a control that sets an edge to abutting, and a bay roof drawn with the Roof tool), #1515 (Porch tool), #1603 (Gable on a covered wing body also gables its joined end; this building avoids it by drawing the cross gable as its own rectangle), #1657 (the later combined-building sub-issue, which can extend this fixture).
- **Base gap:** the porch roof join scene has no Linux baseline at 2ce1ca014 (Task 3, Step 2).

## Later change: porches, chimneys, bay windows, and gutters (#1657)

The building now also holds the porch, chimney, bay window, and gutter cases, and nothing in it comes from data that the tools cannot make. Where this section differs from the text above, this section is right.

- **Main block:** a gambrel roof with gables east and west and box gutters on both eaves in place of the hip, still with the cross gable on its front and the covered roof under it. The front has a canted bay with a roof, a garden window, and a mansard porch. The back has a bow window with a roof. The west wall of the upper story has an oriel with a roof.
- **Wing:** the same roof against the main wall, now with a porch drawn by the Porch tool whose hip roof joins the wing roof along two valleys.
- **North-west corner:** a porch that wraps the corner, with an arm on its north side whose roof joins along two valleys.
- **Chimneys:** one stack through both stories of the main block and its roof, and one through the wing roof. Each stands flush against a wall, so its breast is cut from the room.
- **Ceilings:** 2438, the height the editor gives a new floor. No control changes the ceiling height of a floor.

`editor/shell/build-the-test-building.test.tsx` renders the whole editor over an empty project and builds the house with the rail, the plan, and the inspector. It sends no command itself. It fails on any refusal that shows along the way. It then compares the whole project with `everyRoofProject()`, to the last stored digit, apart from ids, names, and the order of the elements. It starts as a new project does, with no period, and picks Victorian in the inspector. The build steps, in order, are the functions of `editor/shell/test-building-steps-test-support.ts`. `every-roof-building-tools.test.tsx` still covers the Roof tool alone.

The covered roof can be drawn with the Roof tool if it is drawn before the main roof, because the tool refuses only a new roof that another one covers.

The scene harness renders the front (`every-roof-building`) and the back (`every-roof-building-rear`), each from its own camera pose.
