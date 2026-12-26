# Correct Walls and Openings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review`, then `/refactor` or an empty marker commit. The coordinator proves each `feat:` and `fix:` commit.

**Goal:** Doors, windows, and bays keep their place when their wall changes; no two of them are drawn or placed on one spot without a word; and a wall is solid, clickable, and passable exactly where it is drawn, whatever its thickness.

**Architecture:** Place rules live in `core/commands`, `core/topology`, and `core/model`; every check reads the place where an opening is drawn, through one core function. Body rules live in `core/topology/wall-footprint.ts`, `core/scene/wall-hit.ts`, and `core/scene/walk-collision.ts`; the plan and the 3D view read them. The engine only cuts the wall face. Nothing new is stored, so the schema revision stays at 6 and no schema folder changes.

**Tech Stack:** TypeScript, Vitest, Three.js (engine only), React (one field notice).

**Design:** `docs/knowledge/decisions/ADR-0320-an-opening-keeps-its-place-and-a-wall-is-solid-where-it-is-drawn.md`. Read it first; "rule N" below means its numbered rules.

## Global Constraints

- `core/` imports no React and no Three.js; `engine/` is the only Three.js importer; every change of the project goes through `dispatch(command)`.
- ESLint limits: 40-line functions, 300-line files (blank lines and comments not counted), 3 parameters, complexity 10, no magic numbers, no nested ternary. `engine/scene/wall-builder.ts` has 292 counted lines: new engine code goes into new modules, and that file only shrinks or delegates.
- No em-dashes in new text; US spelling; no names of other planner products; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no trailers. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`. Commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and commitlint by hand. Never `git stash`. Node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`). Heavy commands go through the `heavy.sh` of the lane brief.
- `refactor:` commits never edit test bodies. A test fix from review lands as `test:`.
- Decision record number: only ADR-0320. If a second record seems needed, stop and report.
- RED reproduces the defect with a command, a drag, a click, or a walk, or with the public derivation that a view calls. It never reads a private function.

## Order and base

This plan is built on `main` at 3ccbd79c9 and ships in version 0.5.1, before the 0.6.0 work. No cycle waits for another branch. "Today" in the cases means that commit. Nothing named here exists only on a 0.6.0 branch; what those branches have to do later is in "For the 0.6.0 branches" near the end.

Build the tasks in their order. Three orders matter: Task 2 before 7 (it makes room in `wall-builder.ts`), Task 3 before 10 (case 5 there needs the stored comparison), and Task 6 before 7 (both change the fan).

`docs/plans/2026-12-24-correct-the-3d-view.md` is built at the same time in another worktree, and both end in one pull request.

- The only source file that both change is `core/index.ts`. Here it is Tasks 3, 4, 7, and 8; there it is Tasks 2, 3, 4, and 6. Put each new export beside the other exports of its module, so the lines stay apart.
- Both change what the scene pictures show. Take the pictures in `e2e/tests/scene-visual-regression.spec.ts-snapshots/` once, after both are in the joint branch.
- Task 9 here goes into the joint branch before Task 6 there. That task puts the near plane of a walk inside the 250 mm that the walker keeps, and only Task 9 makes 250 mm certain at every jamb. No other cycle of one plan waits for the other. If in doubt, merge this plan first.

Other corrections of 0.5.1 meet this plan in the editor and the commands. The later one merges by hand:

- `editor/plan/use-opening-resizing.ts`: Task 3, and the press on the plan that applies a typed entry first (`2026-12-24-read-typed-values-as-meant.md`). Both start a jamb drag from the opening kept on its wall. One such line is enough.
- `editor/plan/opening-inspector.tsx` and `editor/elements/opening/opening-inspector.tsx`: Task 4, and the fields that keep their focus (same plan).
- `editor/plan/use-opening-editing.ts`: Task 3, and the press that takes hold of the element on top (`2026-12-24-correct-selection-and-drawing-tools.md`).
- `core/commands/handlers/transform-commands.ts`: Task 10, and the turn of every selected wall (same plan).

## Review Focus

1. A wall end that does not move leaves every opening and bay object reference-equal (Task 1); a drag out and back stays `unchanged`.
2. The place rules compare drawn with drawn. One missed reader of `floor.openings` brings the defect back in one gesture only (Task 3).
3. Walls whose openings lie apart and below the top keep today's triangles, vertex for vertex (Task 2). Walls of one thickness keep today's footprints (Tasks 6 and 7).
4. A junction fill keeps the key of its fade group: `edgeIndexes` lists all incident edges, also the buried ones (Task 7).
5. `bounds` of a wall does not change (Task 8). Fit, marquee containment, the overlay, and the move ghost read it.
6. The walker cannot enter the wall beside a door, and cannot pass a doorway narrower than 500 mm, at any frame rate and from any angle (Task 9).
7. No face line, prism, or picker divides by the length of a footprint of one point (Task 7).

---

### Task 1: Doors, windows, and bays stay in place when either end of their wall moves

- **Defect:** `start-handle-moves-openings.md`. Rules 1 and 2.
- **Behavior:** Moving the start of a wall adds `newLength - oldLength` to `position` of each opening and each bay on that wall, on that floor. Moving the end changes no position. All other openings, bays, and walls stay reference-equal. The command is one undo step.
- **Test file:** new `core/commands/handlers/move-a-wall-end-with-openings.test.ts`.
- **Implementer may touch:** `core/commands/handlers/wall-commands.ts`; new `core/commands/handlers/hosted-positions.ts` if it helps.
- **Public signatures (unchanged):** `moveWallEndpoint(floorId: string, wallId: string, end: 'start' | 'end', to: Point)`; `Opening.position` and `Bay.position` in millimeters from the start of the wall to the center; `deriveOpeningGeometry(opening, hostWall)` gives the plan place.
- **RED cases** (6000 mm wall from (0,0) to (6000,0), door 813 at 3000, window 900 at 4800; compare positions with `toBeCloseTo`):
  1. start to (-1000,0): positions 4000 and 5800, plan centers still x = 3000 and x = 4800;
  2. start to (1000,0): positions 2000 and 3800, plan centers unchanged;
  3. end to (7000,0): positions unchanged and the openings array elements are the same objects;
  4. a wall that turns: start to (0,-4500), new length 7500, positions 4500 and 6300, so the distances to the end stay 3000 and 1200;
  5. a wall drawn the other way, from (6000,0) to (0,0): dragging the visible left end keeps the plan centers as well;
  6. start dragged inward past the door, to (4000,0): the door's position is -1000; dragged back to (0,0) as a second command, it is 3000 again;
  7. a bay 2400 wide at 3000 on the wall keeps its plan center for a start drag in line;
  8. openings and bays on other walls and on another floor with the same wall id do not change;
  9. undo restores the wall and all positions in one step, and redo repeats them;
  10. a drag as one transaction, three `replace` steps, ends in the same state as one command, and out and back gives `unchanged`.
- **Sweeps and fixtures in the same RED step:** `core/commands/handlers/wall-commands.test.ts` and `core/commands/dispatcher-transaction-out-and-back.test.ts` hold for the end and need no change; read `core/commands/room-record-edit-table.test.ts`, `core/daylight/room-validation.test.ts`, and `core/daylight/cells-under-walls-order.test.ts` for a start move on a wall with openings, and change an expected position only where the rule asks for it.
- **GREEN approach:** In the handler, take the old and the new wall, `requireWallLength(moved)`, and the change of `pathLength(wallPath(...))`. If the end is `start` and the change is not 0, map `floor.openings` and `floor.bays` of that floor. Leave an absent `bays` absent. No clamp here: derivation clamps.
- [ ] RED: `test: expect doors, windows, and bays to stay in place when the start of their wall moves`
- [ ] GREEN: `fix: keep doors, windows, and bays in place when the start of their wall moves`
- [ ] BLUE

### Task 2: The wall face is cut wherever its openings overlap or pass the wall top

- **Defects:** `windows-clamped-onto-each-other.md` (3D part) and `opening-head-above-wall-top.md` (3D part). One cause: `triangulateShape` gets holes that overlap or leave the outline, which it cannot cut. Rules 4 and 5.
- **Behavior:** The long faces of a wall cover the wall rectangle minus the union of its voids. The top cap covers only the stretches where the wall is solid up to its top, also under a void that ends exactly at the top. Reveals line the inner edges only: none on the outline and none inside a union. Nothing of the wall lies above its height.
- **Test file:** new `engine/scene/wall-openings-that-overlap-or-pass-the-top.test.ts`.
- **Implementer may touch:** new `engine/scene/wall-opening-outline.ts` (move `triangulatedWallOutline`, `voidHoleLoop`, `outlineRectangle` and the top cap there); `engine/scene/wall-builder.ts` (delegation, must not grow); `engine/scene/wall-aperture-union.ts`.
- **Public signatures:** `buildFloorWalls({ walls, openings, materials }): THREE.Group`; test helpers `roleArea(mesh, role)`, `meshesOf(group)`, `maxAxisOfRole(mesh, role, axis)` in `engine/scene/wall-test-support.ts`; roles `interiorFace`, `exteriorFace`, `top`, `base`, `reveal` (read the exact names from `wall-prism.ts`); `deriveSceneGraph(project)` gives the nodes for the command cases.
- **RED cases** (thickness 114 unless named):
  1. wall 4000 by 2000 high, door 813 by 2032 at 2000: each long face has an area of 6,374,000 mm²; the top cap has an area of (4000 - 813) · 114; no vertex lies above 2000;
  2. the same door 2000 high in the same wall (it touches the top): the same areas;
  3. window 900 by 1500, sill 1200, in a wall 2438 high: cut to the wall top, sill reveal present, two jamb reveals of 1238;
  4. a round-top window whose crown passes the top: face area equals the wall minus the part of the void below the top, and there is no reveal on the top line;
  5. command to mesh: 5000 wall, two 900 windows at 3000 and 4300, `moveWallEndpoint` to a length of 2500, derive, build: one 900 wide hole at 2050 through both faces;
  6. two windows of one wall that overlap in part (stored centers 1000 and 1500, width 900): one hole 1400 wide and no reveal inside it;
  7. two windows that share a jamb exactly: a hole 1800 wide with no reveal between them;
  8. pin inside the same RED commit: one window clear of all edges gives the same position array as before (compare with the areas and triangle count that `wall-builder.test.ts` already fixes).
- **Sweeps and fixtures:** `wall-builder.test.ts`, `wall-builder-bays.test.ts`, `wall-builder-bay-head.test.ts`, `wall-face-uvs.test.ts`, `wall-face-winding-shapes.test.ts`, `wall-direction-output.test.ts`: change an expected cap or reveal area only where an opening reaches the top or touches another one.
- **GREEN approach:** Use `wallOutsideApertures(outline, holes)` when any two holes intersect, whatever wall hosts them, or when a hole reaches `frame.height` within `WALL_BOUNDARY_MATCH_MM`; keep `triangulateShape` for all other walls. `wallOutsideApertures` works with winding numbers, so holes past the outline and holes that coincide are cut correctly. Build the top cap from the `u` intervals that no hole covers at the top line.
- [ ] RED: `test: expect a wall face cut where its openings overlap or pass the wall top`
- [ ] GREEN: `fix: cut the wall face where its openings overlap or pass the wall top`
- [ ] BLUE

### Task 2b: The leaf, the sash, and the glass end at the top of the wall

- **Defect:** `opening-head-above-wall-top.md`, the part that Task 2 leaves: `openingFill` builds each part up to `sillHeight + height`, and the engine places it with no limit. A window with its head at 2700 in a wall of 2438 leaves 262 mm of frame and glass above the wall. Rule 5.
- **Behavior:** No part of an opening stands above the top of its wall. A part that crosses the top is cut there, and a part that lies above it is not built. The parts below keep their places, so the head rail of a cut window is gone and no part gets smaller to fit. The lower sash of a hung window rises only as far as the top of the wall.
- **Test files:** new `core/scene/opening-parts-below-the-wall-top.test.ts`; new `engine/scene/opening-parts-below-the-wall-top.test.ts`.
- **Implementer may touch:** `core/scene/scene-graph.ts`, `core/scene/scene-graph-deriver.ts`, `core/scene/opening-fill.ts`, `core/scene/opening-motion.ts`.
- **Public signatures:** new optional field `hostHeight?: number` of `OpeningSceneNode`, beside `hostThickness`: "height of the wall that hosts the opening, in millimeters above the floor; nodes from `deriveOpeningNode` always carry it, and a hand-built node without it has no limit". `deriveOpeningNode(floor: FloorFields<'id' | 'defaultCeilingHeight'>, opening, hostWall)`. Unchanged: `openingFill(node, elementTypes?)`, `openingPartMotion(type, opening, part)`, `buildOpeningFill(node, materials)`, `applyOpeningMotion(group, motion, openness)`.
- **RED cases:**
  1. a 2032 door on a floor of 2438, one warm `createSceneGraphDeriver`, then `setFloorCeilingHeight` to 2000 and derive again: `buildOpeningFill` of the new node has no vertex above 2000, and undo gives the full leaf again;
  2. a window with its head at 2700 under 2438, of a whole-sash type and of a hung type: no vertex above 2438, no part with `up.min >= up.max`, and the parts below the top have the same extents as in a wall of 3000;
  3. a window whose sill is at or above the wall top gives no part;
  4. a head at the wall top, and one below it: the parts of today;
  5. a hung window with its head above the top, `applyOpeningMotion` of the lower sash at openness 1: no vertex above the wall top; with its head below the top, the travel of today;
  6. a window on a facet of a bay has the same limit;
  7. a hand-built node with no `hostHeight` gives the parts of today.
- **Sweeps and fixtures in the same RED step:** `core/scene/scene-graph-deriver-floor-fields.test.ts`: an opening node now reads the ceiling height, so `opening` moves from `KINDS_THAT_READ_ONLY_THE_ID` to `KINDS_THAT_READ_THE_CEILING_HEIGHT`. `core/scene/scene-graph-openings.test.ts`, "projects each opening into a node with the host-wall geometry and passthrough fields", compares a whole node: add `hostHeight`. Read `scene-graph-deriver.test.ts` near line 412, `scene-graph-deriver-parity.test.ts`, `bay-node-cache.test.ts`, `scene-graph-bays.test.ts`, `harness-fixtures.test.ts`, and the opening tests of `opening-fill`, `opening-motion`, and `opening-motion-sashes`.
- **Two more sweeps, found in GREEN and corrected in a `test:` commit before it:** `session/editor-session/editor-session-scene-cache.test.ts` pinned that a ceiling height command keeps the opening nodes of the floor. It now expects them derived again, as the room nodes are, with the furniture nodes kept and the opening nodes of the other floor kept. `tests/performance/baseline-scene-rebuild.json`, edit `set-ceiling-height`: `opening.rebuilt` goes from 0 to 11, the openings of the one floor whose wall top moves. `drag-step-counts`, `scene-rebuild-counts`, and `transaction-step-counts` read that entry.
- **GREEN approach:** Set the field in `deriveOpeningNode` and add `defaultCeilingHeight` to `OPENING_FLOOR_FIELDS`, or the cached node keeps the old height. In `openingFill`, pass the finished list of parts through one function that drops a part with `up.min` at or above the limit and lowers `up.max` to it. In `lowerSashRise`, limit the travel to `hostHeight - sillHeight - meetingRailTopMm(height)`, not below 0. `upperSashLowering` keeps its travel, which goes down.
- [ ] RED: `test: expect the parts of an opening to end at the top of its wall`
- [ ] GREEN: `fix: end the leaf, sash, and glass of an opening at the top of its wall`
- [ ] BLUE

**Correction after review.** Two places still used the uncut rectangle of an opening.

- **Behavior:** An awning window hinges at `min(sillHeight + height, hostHeight)`, so the open sash hangs from the top of the wall, with half its thickness above that line, as an uncut awning has at its head. The walk aim ends the shut frame (center and extent) and the `topMm` of its band at `max(0, min(height, hostHeight - sillHeight))`, and an opening with nothing below the top gives no hit. The swung frame turns about the same pivot, so it is cut too. The meeting rail still comes from the full height. A node with no `hostHeight` keeps the pivot and the bands of today.
- **Test files:** the two of this cycle, and new `core/scene/opening-reach-below-the-wall-top.test.ts`.
- **Implementer may touch also:** `core/scene/opening-reach.ts`. `core/scene/opening-aim-outline.ts` draws the band it is given and needs no change.
- **Public signatures:** unchanged: `openingPartMotion(type, opening, part)`, `openingUnderReach(eye, direction, openings, options)`, `openingAimOutline(node, band)`.
- **RED cases:**
  1. an awning window 600 high on a sill of 1500: the pivot is 2000 up in a wall of 2000, and 2100 up under 2438 and with no `hostHeight`;
  2. the built sash of that window in the wall of 2000 at openness 1 is centered on 2000;
  3. a double-hung window 1800 high on a sill of 900 in a wall of 1500: a look at 2600 gives no hit, and a look at 1200 gives `lower` with `topMm` 600;
  4. the same window under 2438: the upper band is 930 to 1538, and its outline ends at 2438;
  5. a door under a top of 1800 has a band that ends at 1800; a window with its sill at or above the top gives no hit; a head below the top, and a node with no `hostHeight`, give the bands of today;
  6. the open awning sash of case 1 is found 450 mm out from the wall with a band that ends at 500, and not 550 mm out.
- [ ] RED: `test: expect the awning hinge and the walk aim to end at the top of the wall`
- [ ] GREEN (awning hinge first, then the walk aim): `fix: end the awning hinge and the walk aim at the top of the wall`
- [ ] BLUE

### Task 3: An opening is refused where another one is drawn, and the project check reports the pair

- **Defects:** `opening-on-drawn-opening.md` and the last point of `windows-clamped-onto-each-other.md`. Rule 3.
- **Behavior:** Every check of an opening against its neighbors compares the opening as drawn with openings and bays as drawn. The project check reports two openings that are drawn in one place.
- **Test files:** new `core/commands/handlers/opening-on-a-drawn-opening.test.ts`; new `core/model/openings-drawn-in-one-place.test.ts`; new `editor/plan/opening-edits-on-a-shortened-wall.test.tsx`; cases in `core/topology/opening-room.test.ts` and `editor/plan/place-opening.test.ts`.
- **Implementer may touch:** `core/topology/openings.ts`, `core/topology/require-clear-wall.ts`, `core/topology/opening-room.ts`, `core/bay/bay-placement.ts` (`drawnOpenings` may call the new function), `core/model/hosted-rule-breaks.ts`, `core/index.ts`, `editor/plan/opening-inspector-context.ts`, `editor/plan/place-opening.ts`, `editor/plan/use-opening-editing.ts`, `editor/plan/use-opening-resizing.ts`, `editor/plan/opening-width-limits.ts`.
- **Public signatures:** new `openingsAsDrawn(openings: readonly Opening[], walls: readonly Wall[]): Opening[]` in `core/topology/openings.ts`, exported from `core/index.ts`; each opening kept on its host wall by `keptOnHostWall`, in order; an opening with no wall stays as it is. Unchanged: `requireClearWall(opening, floor)`, `roomOfOpening(opening, surroundings)`, `positionForWidth(opening, width, surroundings)`, `floorOpenings(project, floorId)` (now gives the drawn openings), `ruleBreaksOf(project)`; commands `placeOpening(floorId, opening)`, `moveOpening(floorId, openingId, position)`, `resizeOpening(floorId, openingId, dimensions)`, `resizeOpeningEdge(floorId, openingId, width, position)`.
- **RED cases** (6000 wall, window 900 at 5000, end dragged to a length of 3000, so the window is drawn from 2100 to 3000):
  1. `placeOpening` of an 813 door at 2550: `rejected`, rule `opening/no-overlap`, detail names the window, project unchanged;
  2. a door at 1000 moved to 2400 by command: rejected; to 1690 (right jamb 2096.5): applied;
  3. a door at 1500 made 1400 wide by `resizeOpening`, and one whose end jamb `resizeOpeningEdge` sets at 2200: rejected with the same rule (both stay within the wall);
  4. a door drag toward the window stops with its jamb at 2100; a jamb drag stops at 2100; the typed width notice gives the room up to 2100;
  5. the Door tool shows the refusal at 2550 (`placementOverlap` gives `opening-overlap`);
  6. two windows piled up on a wall shortened to 2500: one can be dragged to a clear stretch, either can be deleted, and a height typed for either is applied;
  7. a wall lengthened again to 6000: the window is drawn at 5000 and a door at 2550 is accepted;
  8. `ruleBreaksOf`: windows at 3000 and 4300 on a wall of 2500 give one `opening/no-overlap` that names both, and two `opening/within-wall`;
  9. on walls long enough for all, results equal today's.
- **Sweeps and fixtures:** `core/model/stored-other-breaks-test-support.ts`: the entry "an opening past the end of its wall" at 5000 is now also drawn on the main bay and would give two breaks; store it before the start of the wall at -500, where it is drawn clear of the main door. `core/commands/handlers/opening-overlap-rule.test.ts`, `editor/plan/opening-kept-on-its-wall.test.tsx`, `editor/elements/opening/widest-opening-width.test.tsx`, and `core/bay/bays-stored-where-they-are-not-drawn.test.ts`: read for stored places past a wall end.
- **GREEN approach:** `requireClearWall` calls `openingOverlapRejection(keptOnHostWall(opening, walls), openingsAsDrawn(openings, walls), drawnBays(floor))`. The callers already ask `opening/within-wall` first; keep that order, so an opening past the wall end gets that message. `roomOfOpening` maps its neighbors with the same function. The editor takes neighbors from `floorOpenings`. The model that a jamb drag starts from is the drawn one.
- [ ] RED: `test: expect an opening to be refused where another one is drawn`
- [ ] GREEN: `fix: refuse an opening where another one is drawn, and report openings drawn in one place`
- [ ] BLUE

### Task 4: An opening whose head is above the wall top says so

- **Defect:** `opening-head-above-wall-top.md`. Rule 5.
- **Behavior:** The project check reports `opening/head-below-wall-top` for an opening with `sillHeight + height` above the story's wall height by more than `LENGTH_TOLERANCE_MM`. The Height field of the opening inspector shows a notice in the same case. No command refuses it.
- **Test files:** new `core/model/opening-head-above-the-wall.test.ts`; new `editor/plan/opening-inspector-head-above-the-wall.test.tsx`; one case in `editor/elements/opening/opening-inspector.test.tsx` for the wiring.
- **Implementer may touch:** `core/model/rejection.ts`, `core/model/opening-length-rules.ts`, `core/model/hosted-rule-breaks.ts`, `core/index.ts`, `editor/plan/opening-inspector.tsx`, `editor/plan/opening-inspector-context.ts`, `editor/elements/opening/opening-inspector.tsx`.
- **Public signatures:** new rule name `opening/head-below-wall-top` in `RuleNameWithoutDetail`; new `openingHeadIsAboveWall(opening: Pick<Opening, 'height' | 'sillHeight'>, wallHeightMm: number): boolean`, exported from `core/index.ts`; new optional prop `wallHeightMm?: number` of the `OpeningInspector` in `editor/plan/opening-inspector.tsx` (absent: no notice). The wall height is the floor's `defaultCeilingHeight`.
- **Texts:** project check message "The head of the opening is above the top of the wall". Notice under Height: "The head is above the top of the wall, so the opening is cut off there."
- **RED cases:** 2032 door on a floor with walls of 2000: one break that names the door, and the notice; head exactly at the wall top: neither; head 1 mm above: both; sill 1200 and height 1500 under 2438: both; `setFloorCeilingHeight(floorId, height)` to a height below a door's head is still applied, and the notice is there afterward; typing a height above the wall is applied and gives the notice; a refused fraction chip shows its refusal in place of the notice; the width notice is unchanged; the notice is the described-by hint of the Height input, as the width notice is of its input.
- **Sweeps and fixtures in the same RED step:** an entry in `stored-other-breaks-test-support.ts` (an added opening 3000 high at 500, one break); `core/commands/rule-breaking-samples.test.ts`: add the name to the `Exclude` list of `RuleWithoutSample` and to its comment, because no command refuses it; `core/model/rule-breaks-of-each-rule.test.ts` needs no excuse, since the rule can be stored. Grep test projects that go through `ruleBreaksOf` or a document handle for openings above 2438 mm or with a lowered story.
- **GREEN approach:** `requireOpeningHeadWithinWall(opening, wallHeightMm)` beside `requireOpeningHeights`, called in `openingBreaks` with `floor.defaultCeilingHeight`. `DimensionFields` gets a `heightNotice` next to `widthNotice`. Same field, same hint style.
- [ ] RED: `test: expect a note on an opening whose head is above the top of its wall`
- [ ] GREEN: `fix: note an opening whose head is above the top of its wall`
- [ ] BLUE

### Task 5: A curved head never starts below the sill

- **Defect:** `low-curved-head-window.md`. Rule 6.
- **Behavior:** The rise of a curved head is at most the height of the opening. Size and sill stay. The plan symbol and the void use the same arcs.
- **Test files:** new `core/scene/low-curved-opening-heads.test.ts`; cases in `core/scene/opening-head.test.ts`, `core/scene/opening-void.test.ts`, `editor/plan/draw-opening.test.ts`.
- **Implementer may touch:** `core/scene/opening-head.ts`, `core/scene/opening-void.ts`, `editor/plan/draw-opening.ts`.
- **Public signatures:** `openingHeadArcs(shape: VoidContourKind | undefined, width: number, highestRise?: number): OpeningHeadArc[]` (`highestRise` defaults to `Infinity`); `openingVoidContour(node, elementTypes?): Contour`; `OpeningHeadArc { center, from, to, crown }`; `setOpeningType(floorId, openingId, type)`; `resizeOpening(...)`.
- **Geometry:** with half width `h` and rise `r`: a round or segmental head with `r` below its normal rise is the arc through both springing points and `(0, r)`. A lancet with `h <= r < √3·h` is two arcs with centers at `(±c, 0)`, `c = (r² - h²) / (2h)`, each through its springing point and the apex `(0, r)`. A lancet with `r < h` is the segmental arc of that rise; both forms are the same semicircle at `r = h`. With `r >= √3·h` nothing changes.
- **RED cases:**
  1. awning window 900 by 600, sill 1500, `setOpeningType` to `lancet-window`, derive: no contour point below 1500 or above 2100, the apex is at 2100, the loop does not cross itself (sample the arcs), width 900 at the sill;
  2. transom 900 by 400 to `round-top-window`: springing at the sill, crown at sill + 400;
  3. arched window 900 wide and 150 high: rise 150;
  4. width typed from 900 to 1600 on a lancet 1000 high: rise at most 1000;
  5. property: for heights of 50 to 3000, widths of 50 to 3000, and the three shapes, all points lie within the rectangle of the opening and the highest one is on its top edge;
  6. `openingHeadArcs(shape, width)` with no third value gives today's arcs, and a tall window's contour is unchanged;
  7. a contour with the springing at the sill has no line segment of zero length;
  8. the plan symbol of the window of case 1 has the arcs of the limited head;
  9. engine: `buildFloorWalls` with the window of case 1 gives a face area equal to the wall minus the area inside the contour, within 0.5 percent.
- **Sweeps and fixtures:** none expected; grep test windows of the round-top, arched, and lancet types that are lower than their rise.
- **GREEN approach:** Pass `node.height` in `curvedVoidContour` and in `drawHead`. Drop jamb segments whose two ends are equal within the point tolerance that `opening-void.ts` already uses.
- [ ] RED: `test: expect the curved head of a low opening to start at or above the sill`
- [ ] GREEN: `fix: flatten the curved head of an opening that is too low for it`
- [ ] BLUE

### Task 6: A thick and a thin wall join at a corner and at a T

- **Defect:** `thick-and-thin-wall-corner.md`. Rule 8.
- **Behavior:** Two neighbors at a junction share their corner point when it lies within `MITER_LIMIT` times the larger of their half thicknesses. The smaller one still counts where the two walls turn by less than 45 degrees and neither of them goes on in a straight line past the junction. There a thick and a thin wall keep the plain step of today.
- **Test files:** new `core/topology/thick-and-thin-wall-junctions.test.ts`; case 7 in new `engine/scene/thick-and-thin-wall-corner.test.ts`.
- **Implementer may touch:** `core/topology/wall-footprint.ts`.
- **Public signatures (unchanged):** `buildWallGraph([{ id, start, end, thickness }])`, `wallFootprints(graph, thicknessByEdge): WallFootprint[]`, `junctionFills(graph, thicknessByEdge)`, `deriveRooms` for `clearPolygon` and `outerPolygon`.
- **RED cases:**
  1. right-angle corner of 610 and 114: both walls share the inner corner, 305 from one centerline and 57 from the other, and the outer corner opposite to it, with no gap or overlap: the summed area of the two footprints equals the area of the drawn L;
  2. the outer and inner corner equal the corners of the room outline (`outerPolygon`, `clearPolygon`) of a room with one 610 wall and three 114 walls;
  3. a 114 partition with a T on a 610 wall: the partition's corners lie on the near face of the thick wall, the fill closes the core, and the areas add up;
  4. a 610 wall with a T on a 114 wall: same;
  5. 45 degrees with 450 and 100: joined; 5 degrees with 450 and 100: square fallback, as today;
     5b. a slight bend: 610 and 114 at 165 and at 160 degrees, and 450 and 100 at 165 degrees, have both ends square at the junction, as today; 610 and 114 at 135 degrees join; 200 and 150 at 165 degrees join, as today (that corner lies within the smaller limit);
     5c. a slanted T: a 114 partition that leaves a straight 610 wall at 30 degrees has its two corners on the near face of the wall, 414 and 642 from the junction along the wall, and the footprints and the fill leave no gap between that face and the partition. The same for a 610 wall that leaves a straight 114 wall at 30 degrees;
  6. order of the walls and their direction do not change the outline;
  7. `buildFloorWalls` of case 1: the bounding box of the group reaches the outer corner of the L in both axes.
- **Sweeps and fixtures:** `wall-footprint.test.ts`, `junction-fill.test.ts`, `derivation-properties.test.ts` with `wall-junction-arbitraries-test-support.ts`: tests with unequal thickness may name the old limit; correct only those.
- **GREEN approach:** In `sharedMiterPoint` use the larger half thickness, except where the walls turn by less than 45 degrees and neither goes on; there keep the smaller one. A wall goes on when another spoke of the same fan leaves in the opposite direction, so give `Wedge` a field `fan` with the spokes of its junction, and leave the limit inside `sharedMiterPoint`. The turn alone is not enough: at a T of 30 degrees one side of the partition turns by 30, and a square end there leaves a gap of about 480 cm² beside the partition. Compare the 45 degrees with the angle tolerance, so that a turn of exactly 45 joins (the side of a canted bay turns by that much). Correct the comments on `MITER_LIMIT` and `sharedMiterPoint`.
- [ ] RED: `test: expect a thick and a thin wall to join at a corner and at a T`
- [ ] GREEN: `fix: join a thick and a thin wall at a corner and at a T`
- [ ] BLUE

### Task 6b: A thin wall ends on the near face of a thick one at a sharp corner

Added on 2026-12-26, after the review of the finished branch. It replaces "45 degrees with 450 and 100: joined" in case 5 of Task 6.

- **Defect:** With the limit of Task 6, two walls of 450 and 114 share their corner below 75 degrees too. At 20 degrees that corner lies 814 out along the thin wall and takes 376 cm² off the thick wall. Rule 8, last paragraph.
- **Behavior:** At a junction of two walls that would share a corner point, where `thick.half * cos(angle between the walls) > thin.half`, the thicker wall ends square and the thinner wall has its two corners on the near face of the thicker one, as a partition at a T. Equal thicknesses, corners past the limit, a wall with a free end that is too short to reach the shared corner, and junctions of three or more wall edges (a buried piece counts) do not change. The room outline (`cornersAtVertex`) puts two corners at the outer side of such a vertex: the far corner of the thick wall's end, and the point where the outer face of the thin wall crosses the line of that end. A gable wall follows `gableWallMiter`: the thicker one is cut square where the walls below join, the thinner one on the near face of the thicker. The wall faces that a chimney stack snaps to (`wallFaceLines`) stop where the end of another wall stands on them, so the inner corner of the two walls stays a corner for the stack.
- **Test files:** `core/topology/thick-and-thin-wall-junctions.test.ts` and new `core/topology/thin-wall-on-thick-wall-at-a-sharp-corner.test.ts`; new `core/geometry/polygon-around-a-thicker-wall-end.test.ts`; `core/roof/gable-wall-miter.test.ts`; `core/topology/derivation-properties.test.ts`; `core/chimney/wall-face-lines.test.ts`.
- **Implementer may touch:** `core/topology/wall-footprint.ts`, `core/geometry/polygon.ts`, `core/roof/gable-wall-miter.ts`, `core/chimney/wall-face-lines.ts`.
- **RED cases:**
  1. 450 and 114 at 20, 45, and 60 degrees: the thick wall has its two square corners, the thin wall has its corners where its faces cross the near face of the thick wall, and the two footprints do not overlap;
  2. the same for 300 and 114, 300 and 200, and 610 and 90 below their angles (68, 48, and 82 degrees);
  3. 450 and 114 at 76 and 90 degrees, and 450 and 100 at 80 degrees, still share both corners; two walls of 300 share them at 30, 45, and 60 degrees;
  4. order, direction, and a mirrored corner give the same outline;
  5. the outer polygon of a room with such a corner has the two corners named above there, and its clear polygon keeps the inner corner;
  6. the gable walls over 610 and 114 at 30 degrees: the thick one ends square at the join below, the thin one ends on the near face;
  7. the wall faces for a chimney stack at 610 and 114 at 35 degrees: the near face of the thick wall has two pieces, one from its square end to the outer face of the thin wall and one from the inner face of the thin wall onward, for either drawing direction of the thin wall and for a mirrored corner. `chimney-wall-snap-thick-and-thin-corner.test.ts` then holds as it is.
- **Sweeps and fixtures:** the rows of 35 degrees with 200 and 114 in `gable-wall-miter.test.ts` named a shared corner; they move to 60 degrees. The row "450 and 100 at 45 degrees share their corners" in `thick-and-thin-wall-junctions.test.ts` moves to 80 degrees. The property "give two walls of close thicknesses the same corners where they meet" in `derivation-properties.test.ts` starts at 49 degrees, not at 45: two walls in a ratio of 1.5 share their corners from 48.2 degrees.
- [ ] RED: `test: expect a thin wall to end on the near face of a thick one at a sharp corner`
- [ ] GREEN: `fix: end a thin wall on the near face of a thick one at a sharp corner`
- [ ] BLUE

### Task 7: A partition that ends inside a wall leaves the far face of the wall whole

- **Defect:** `partition-end-past-centerline.md`. Rule 9.
- **Behavior:** An edge with a free end is buried at its other junction when the free end's cap lies inside or on the bodies of the other wall pieces there, and at least two of those remain. A buried edge gets a footprint of one point, the junction where it is buried (as an edge from a junction to itself has), takes no part in the fan, and is not drawn in the plan or in 3D. A short edge whose far end is not free, but where one other edge goes on in the same line, is tested in the same way. If it is buried, the edge that goes on takes its place in the fan and gets its corners on the face of the wall. The other walls and the fill are built as if it were not there.
- **Test files:** new `core/topology/partition-ends-inside-a-wall.test.ts`; new `editor/plan/partition-end-in-plan.test.ts`; new `engine/scene/partition-end-inside-a-wall.test.ts`; cases in `core/chimney/wall-face-lines.test.ts` and `core/chimney/chimney-wall-snap.test.ts`.
- **Implementer may touch:** new `core/topology/buried-wall-ends.ts`; `core/topology/wall-footprint.ts`, `core/topology/junction-fill.ts`, `core/topology/wall-network.ts`; `core/index.ts`; `core/chimney/wall-face-lines.ts` (leaves out a footprint of one point); `engine/scene/wall-builder.ts` (the choice between the two mesh paths); `editor/plan/draw-plan.ts` only if it fails on a footprint of one point.
- **Public signatures:** `wallFootprints(graph, thicknessByEdge, options?)` and `junctionFills(graph, thicknessByEdge, options?)` keep their form; `JunctionFill.edgeIndexes` keeps all incident edges, in ascending order. New `isPointFootprint(footprint: WallFootprint): boolean` in `core/topology/wall-footprint.ts`, exported from `core/index.ts`, true when the four corners are one point.
- **RED cases** (300 wall from (-4000,0) to (4000,0), 114 partition from (0,-3000)):
  1. partition end at (0,0): footprints as today (a pin);
  2. at (0,100), at (0,20), and at (0,150), the last on the far face: the far face runs from -4000 to 4000 with no break, the near face is broken only by the partition, the fill has the same polygon as in case 1, the end piece has no area;
  3. at (0,170): the partition stands out 20 mm on the far side and still cuts the face; at (0,600): as today;
  4. short of the centerline, at (0,-100): unchanged;
  5. a slanted partition at 45 degrees that ends 60 mm past the centerline: buried; one whose cap straddles the far face: no footprint edge crosses another, no gap in the far face outside the partition's own width, and no corner lies past the free end;
  6. a corner where both walls run 40 mm past each other, 114 thick: the outline is the plain corner, with neither end piece drawn;
  7. two partitions at x = -1000 and x = 1000, one from each side, both ending 50 mm past the centerline of the 300 wall: both faces whole except for the partitions;
     7b. two partitions in line at x = 0, from (0,-3000) to (0,50) and from (0,3000) to (0,-50): the outline of a plain cross. Each partition has its two corners on its own face of the wall, at y = -150 and y = 150; no footprint is turned inside out; no side line of a partition runs inside the wall; the fill is the rectangle from (-57,-150) to (57,150); the two pieces of 50 mm have no area. The outline and the fill are the same with either partition drawn the other way, with the walls in another order, and with the whole figure turned by 37 degrees. With the upper partition 200 thick, its corners lie at x = -100 and x = 100 on y = 150, and those of the lower one stay at -57 and 57;
     7c. one partition drawn as two walls that meet inside the 300 wall, from (0,0) to (0,100) and from (0,100) to (0,3000): the same outline and fill as one partition from (0,0) to (0,3000): corners at (-57,150) and (57,150), and the fill (57,150), (-57,150), (0,-150). The same for three walls that meet at (0,60) and (0,120);
  8. a wall of two pieces with a bend and one free end: nothing is buried;
  9. a short free wall of 100 mm that alone meets a corner from the outside and reaches past the faces: not buried;
  10. plan: `drawPlan` onto the recording context strokes the far face without a gap and with no short ticks;
  11. 3D: `buildFloorWalls` gives no mesh with area for the end piece, the far face area is 8000 by the height, and the fill mesh carries the key that `junctionFadeGroups` gives for that junction. In case 7b with a door 813 wide in the lower partition, drawn up to its end at (0,50), neither of the two short pieces gives a mesh with area;
  12. command: `moveWallEndpoint` of the partition from (0,0) to (0,100) leaves `outerPolygon` and `clearPolygon` of the rooms as they were;
  13. a door in the 300 wall across the junction is cut as before;
  14. `wallFaceLines` of the walls of case 2 has no line of zero length, and `chimneyPoseAgainstWall` with the pointer at (0,20) and a tolerance of 150 gives a finite pose, flush on the far face of the 300 wall. The junction lies 20 mm from that pointer and the nearest real face 130, so a line of one point would win and give NaN.
- **Prototype:** a throwaway script with the rule below, on the wall graph of 3ccbd79c9, gave the numbers of cases 1 to 9 (with case 7b also turned and with the walls in another order) with no gap between the pieces and no overlap, on a grid of 7.3 mm. Only case 4 overlaps, as today. It did not cover the plan, the meshes, the rooms, or the snap (cases 10 to 14).
- **Sweeps and fixtures:** `derivation-properties.test.ts` (its shared-corner property has to leave out buried ends; the generator can make them), `wall-network.test.ts`, `floor-plan-geometry.test.ts`, `near-wall-transparency-conditional-fill.test.ts`, `core/chimney/wall-face-lines.test.ts`. Read `core/roof/sides-against-walls.ts`: it leaves out loop edges but not buried ones. A buried edge gives it a stretch of no length, which adds nothing to the length that a wall covers, so it needs no change. A fade group with no fill has to stay harmless: two walls that both run past each other form a junction of four edges with two left, so there is no fill.
- **GREEN approach:** Work in two passes: find every buried edge of the floor first, then write the corners. Otherwise the fan at the far end of a buried edge squares the corners of the edge that goes on again. A fan with fewer than two edges left writes nothing, as today. For each junction, take as candidates the edges whose length is at most `MITER_LIMIT` times the largest half thickness of the others and whose far vertex has one incident edge, or has two of which the other goes on in the same line. Then judge each candidate on its own. The pieces that stand for it are the edges that are not candidates and the candidates that are longer or thicker than it, so the two halves of a short thick wall can bury a partition end. If fewer than two stand, that candidate is not buried. Otherwise resolve the fan of the standing pieces, form their bodies (the footprint quads and the core ring), and test both cap corners and the middle of the cap of the candidate with the plan tolerance. If they pass, it is buried. Where an edge goes on past a buried one, put that edge into the fan in its place, with its own half thickness and the same direction, and write the corners to the end of it that touches the buried edge; the fill reads the cap from there too. If the edge that goes on is itself a candidate, follow the line to the next one. `wallFaceLines` skips a footprint for which `isPointFootprint` is true, which also covers an edge from a junction to itself. `buildWalls` takes the solid path for such a footprint, also when an opening reaches the edge: `buildOpeningWallMesh` reads the thickness of the wall and would draw a slab inside the other wall. For a candidate that is not buried, a shared corner that lies past its free end is replaced by the point where the line of its end cap meets the neighbor's face. `junctionFills` counts and crosses the edges that are not buried, and reports all of them. `deriveWallNetwork` already derives footprints once and hands them on; keep it so.
- [ ] RED: `test: expect a wall face to stay whole where a partition ends inside the wall`
- [ ] GREEN: `fix: keep a wall face whole where a partition ends inside the wall`
- [ ] BLUE

### Task 8: A click anywhere on the body of a wall hits it

- **Defect:** `thick-wall-click.md`, and the same fault in `hitTestWalls`, `hitTestWallFace`, and the selection rectangle. Rule 10.
- **Behavior:** Between its faces and its two ends, a wall is hit at distance 0. Up to half a thickness past each end, it is hit at the distance past that end, so a wall whose own body holds the point wins over the added end of another. Anywhere else, a point within `tolerance` of the centerline is hit at its distance to the body, without the added ends. Nothing else hits. Of two walls hit at the same distance, the one whose nearer end is farther from the point wins, so a partition keeps the clicks where a thick wall ends on its centerline. If that is equal too, the later one wins, as today.
- **Test files:** `core/scene/wall-hit.test.ts`, `editor/plan/hit-test.test.ts`, `editor/plan/hit-test-wall-face.test.ts`; new `editor/plan/click-on-a-thick-wall.test.ts`.
- **Implementer may touch:** `core/scene/wall-hit.ts`, `core/elements/element-hit.ts`, `core/index.ts`, `editor/plan/plan-hit-test.ts`, `editor/plan/hit-test.ts`, `editor/plan/hit-test-wall-face.ts`.
- **Public signatures:** new `distanceToWallBody(node: WallSceneNode, point: Point, tolerance: number): number | null` in `core/scene/wall-hit.ts`, exported from `core/index.ts`; new optional field of `ElementHitFields`: `hitBounds?(node: Node): PlanBounds`, "the box around every point that `hitTest` can hit, without the tolerance; absent when that is `bounds`"; new optional field `distancePastEnd?(node: Node, point: Point): number`, the tie rule of two hits at the same distance, which `wallHit` fills with the new `distancePastWallEnd(node, point): number`, exported from `core/index.ts`. Unchanged: `planClickTarget(selectables, world)`, `hitTestWalls(walls, point, tolerance): string | null`, `hitTestWallFace(walls, point, tolerance): WallFaceHit | null`, `placeOpeningTarget(scene, world, tolerance)`, `DEFAULT_HIT_TOLERANCE_MM = 150`.
- **RED cases:**
  1. 600 wall along x from (0,0) to (4000,0): `planClickTarget` at (2000, 290) and at (2000, -290) gives the wall and not the room; at (2000, 310) the room;
  2. a masonry construction profile thicker than 300: the outer band by `effectiveWallThickness`, not by the stored thickness;
  3. 114 partition: 140 mm from the centerline hits, 160 mm misses, as today;
  4. an outside corner of two 600 walls, clicked at (-250, -250): one of them;
  5. a free end of the 600 wall: 290 past the end hits, 310 misses;
  6. a door in a thick wall still wins over the wall on its whole footprint;
  7. `placeOpeningTarget` at (2000, 290) gives position 2000, so the Door and Window tools place on the outer band;
  8. `hitTestWallFace` at (2000, 10) and (2000, -10) on the 600 wall gives `left` and `right`; beyond a face, the band of `tolerance` stays;
  9. a crossing selection rectangle over the outer band only, y from 200 to 280: the wall is selected; a rectangle beside the body is not; a slanted wall whose box alone overlaps is not;
  10. `bounds(node)` is unchanged, and `hitBounds(node)` contains every point that `hitTest` hits at tolerance 0;
  11. a wall of no length has no body: it is hit within `tolerance` of its point, at the distance to that point, as today, and gives no NaN; `hitTestWallFace` finds no face on it, and a rectangle around its point still selects it.
- **Sweeps and fixtures in the same RED step:** in `wall-hit.test.ts` the cases "hits at the distance to the centerline", "hits at the tolerance", "misses beyond the tolerance", and "measures from the path end past either end" use a wall 200 thick with a tolerance of 50: state the new distances. Its case "hits a wall of no length near its single point and not far from it" keeps its distance of 20. `core/elements/element-kind-test-support.ts` (`expectKindToCarry`) also compares `hitBounds`; `wallKind` spreads `wallHit`, so it carries the field. `wall-picking-geometry.test.ts`: in "measures the distance to a slanted wall at right angles to it" the miss at 60 mm from the centerline of a wall 200 thick now lies inside the body, so move the miss past the face, to 110 mm. "does not hit the wall line far before the start", "finds no face beyond either end", "finds no face on a zero-length wall", and the two zero-length marquee cases stay true.
- **GREEN approach:** Work in the frame of the wall: `along` past the ends and `across` from the centerline. The area that hits without the tolerance is a rectangle of `length + thickness` by `thickness`; the distance is measured to the body of `length` by `thickness`. A wall of no length has no direction: keep the path of today for it (the distance to the point, and the point against the rectangle). `planHitTest` builds its index from `kind.hitBounds?.(node) ?? kind.bounds(node)`. `crossesRect` uses `polygonCrossesBounds` with the body, without the added ends, so a rectangle beside a free end selects nothing. `hitTestWalls` calls `distanceToWallBody`.
- [ ] RED: `test: expect a click anywhere on the body of a wall to hit it`
- [ ] GREEN: `fix: hit a wall anywhere on its body`
- [ ] BLUE

### Task 9: The walker passes an open door in a thick wall

- **Defect:** `walk-through-thick-wall-door.md`. Rule 11.
- **Behavior:** A wall piece that ends at a passable door or at the open stretch of a bay ends flat at the jamb. The walker keeps its radius from the flat end and from the jamb corners. Both ends of the wall itself keep the round cap. A doorway narrower than the walker (500 mm) stops the walker, as it does in a thick wall today. Furniture is unchanged.
- **Test files:** new `core/scene/walk-through-a-thick-wall-door.test.ts`; cases in `core/scene/walk-collision-bays.test.ts`.
- **Implementer may touch:** `core/scene/walk-collision.ts`; new `core/scene/walk-solid-end.ts` if the file gets long.
- **Public signatures:** `WallSegment` gains optional `squareStart?: boolean` and `squareEnd?: boolean` ("the wall is cut flat at this end"); `wallSegmentsForWalk(walls, openings, passableOpeningIds?)`, `resolveWalkCollision(position, segments, radius)`, `sweepWalkCollision(from, to, { segments, radius })`, and `advanceWalk(state, input, dtSeconds, collision?)` keep their form. Walker radius 250, speed 3000 mm/s.
- **RED cases** (wall along x, door in the middle, the walker starts 2000 before the wall):
  1. `advanceWalk` forward for 2 s at 30, 60, and 120 frames per second passes doors of 610, 813, and 864 in walls of 450 and 600, on the centerline of the door, and ends past the wall;
  2. the same with a stone and a brick construction profile;
  3. aimed 50 mm beside the center of the 813 door: passes, x moves by no more than the correction needs;
  4. aimed at the wall beside the door: stopped at 250 from the face; aimed at the jamb corner: slides or stops, and is never nearer than 250 to the solid piece;
  5. from inside the doorway, walking sideways: stopped at 250 from the jamb;
  6. a shut door blocks, at 250 from the face;
  7. no path of 200 seeded random moves ends inside a solid piece;
  8. a 200 mm partition: a 610 door passes there as well;
  9. the open stretch of a bay between 600 walls passes with the same clearance;
  10. two doors with a pier of 300 between them in a 600 wall: both pass and the pier blocks;
  11. the free end of a wall with no door is rounded, as today;
  12. doors of 400, 457, and 480 in walls of 114, 450, and 600 stop the walker at 20, 30, 60, and 120 frames per second, aimed at the center and 50 mm beside it; a door of 500 lets the walker through;
  13. a walker who already stands in the middle of a doorway of 480 (a door made narrower, or walk mode entered there) can walk out of it.
- **Sweeps and fixtures:** `walk-collision.test.ts` and `walk-collision-bays.test.ts` compare `start` and `end` of the segments of a wall only and need no change. `core/scene/wall-end-reads-output.test.ts` compares whole segments with `toStrictEqual`: in the same RED step add the flags to the expected segments of "cuts the exact solid stretches around gaps" (at the start: `squareStart`; at the end: `squareEnd`; overlapping: `squareEnd` on the first and `squareStart` on the second). A flag that is not set must be absent, not `false` or `undefined`. A wall of no length keeps its one segment with no flag.
- **GREEN approach:** `solidSubsegments` sets the flag at each cut end. In `pushOutOfSegment`, a point whose projection lies past a square end is measured to the rectangle of the piece (half the thickness across): the nearest point of the rectangle, with a clearance of `radius` alone. A point beside the piece, or past an end without the flag, takes today's path. A point inside the rectangle is pushed out across the wall. Check the change from one region to the other at the jamb line: both give `radius` from the face there. Pieces are resolved one after the other, so in a narrow doorway the last push can leave the walker too near the first piece, and the next steps then carry him through. So in `sweepWalkCollision`, after each sub-step: if the point is nearer than `radius` to the rectangle of a piece with a flat end, by more than `WALK_CONTACT_MM`, the walker keeps the point from before the sub-step, unless that point was too near as well. Without the last condition a walker who starts in a narrow doorway can never leave it.
- [ ] RED: `test: expect the walker to pass an open door in a thick wall`
- [ ] GREEN: `fix: let the walker pass an open door in a thick wall`
- [ ] BLUE

### Task 10: A wall whose bay was set aside can be copied, cut, and pasted

- **Defect:** `paste-wall-with-set-aside-bay.md`. Rule 7.
- **Behavior:** Pasted openings are checked against the openings and the drawn bays that were on the floor before the paste, at their drawn places, and against the other pasted openings by their stored stretches. Pasted bays block no pasted opening.
- **Test files:** new `core/commands/handlers/paste-a-wall-with-a-set-aside-bay.test.ts`; the table in `core/commands/handlers/transform-commands.test.ts`.
- **Implementer may touch:** `core/commands/handlers/transform-commands.ts`; `core/topology/require-clear-wall.ts` only for a second named check of stored stretches.
- **Public signatures (unchanged):** `pasteEntities(floorId, { walls, openings, dimensions, bays, ids })`; the copy and cut functions that `core/clipboard/clipboard-bays.test.ts` uses; `expandBays(floor).setAsideBayIds` and `drawnBays(floor)`.
- **RED cases:**
  1. 6000 wall, door 813 at 1500, canted bay 2400 wide at 3500, end dragged to 3800 (the bay is set aside), copy, paste 3000 mm lower: `applied`, the new wall has the door and a stored bay, and that bay is set aside too;
  2. the same with a window 900 in place of the door;
  3. cut, then paste: wall, door, and bay are back, one undo step each;
  4. the pasted wall lengthened to 6000 again: its bay is drawn;
  5. two 900 windows at 3000 and 4300 on a wall shortened to 2500, copy and paste: applied (needs the stored comparison after Task 3);
  6. two pasted openings that overlap in the clipboard's stored places: still `opening/no-overlap`, and nothing changes;
  7. a pasted opening over one that stands on the floor, and one over a bay that is drawn on the floor: still refused;
  8. a wall with a drawn bay beside a door pastes as before.
- **Sweeps and fixtures in the same RED step:** the row "a pasted opening inside a pasted bay" leaves the refusal table of `transform-commands.test.ts`; its paste is now applied and the bay is set aside. The other two rows stay.
- **GREEN approach:** Check every pasted opening with `requireClearWall(opening, floor)` where `floor` has the pasted walls but neither the pasted openings nor the pasted bays. Then check each pair of pasted openings with `openingOverlapRejection(one, [other], [])` on stored values. Build the floor once, with no `reduce` that checks as it goes.
- [ ] RED: `test: expect a wall whose bay was set aside to be copied and pasted`
- [ ] GREEN: `fix: paste a wall whose bay was set aside for a door or a window`
- [ ] BLUE

---

### Note of 2026-12-26: the plan shows a wedge where walls meet

Task 6 lets a thin wall share its corners with a thick one, so a thin wall that ends on a thick one stops at the near face, and the core of the junction stays open. The 3D walls close it with `junctionFills`; the plan did not. A partition of 114 mm on a wall of 600 mm left 34,200 mm² open. Walls of like thickness had the wedge before: 6,498 mm² for 114 mm on 114 mm.

`cutWalls` (`core/topology/wall-cut.ts`) now gives the plan the pieces and the cores together, clear of openings across the junction, and the plan fills them as one path. `wallFaceGeometry` also keeps the triangle between a jamb and a miter. ADR-0160 states the rules in its update of this date.

Left as they are: a thick wall that ends at a slant on a thinner one is cut at the far face of the thinner wall, in the plan and in 3D; the fill of the 3D walls does not stop at an opening that lies across the junction.

---

## After the cycles (coordinator)

**Scene baselines.** Run the scene-webgl project once and look at each difference before a refresh.

- Expected to move: scenes with an opening whose head is at or above the wall top (the strip of wall top over it goes, and any leaf, frame, or glass above the wall); scenes with two openings that share a jamb; scenes where walls of clearly different thickness meet; the bay and thick masonry scenes if a wall there ends inside another one.
- Not expected to move: scenes with walls of one thickness and openings clear of each other and of the top. A difference there is a defect.
- Refresh darwin with `pnpm build && pnpm e2e --project=scene-webgl --update-snapshots=all`, and linux through `refresh-scene-baselines.yml`.

**Rebuild counts.** Task 2b raises one count in `tests/performance/baseline-scene-rebuild.json`: a ceiling height change now builds the openings of that floor again, because each one ends at the top of its wall. Say so in the description of the pull request, as `tests/performance/README.md` asks.

**Plan and story baselines.** Plan pictures of thick and thin junctions and of partitions that run past a centerline may move. Add an opening inspector story with a head above the wall top (story file `editor/elements/opening/opening-inspector.stories.tsx`) and take its baseline through `refresh-story-baselines.yml` before the pull request opens.

**Browser journeys.** One spec, one house with 600 mm outside walls and 114 mm partitions, imperial units:

1. Drag the start handle of a wall with a door. The door stays; one undo restores both.
2. Click the outer band of the outside wall. The wall is selected. With the Door tool, place a door there.
3. Shorten the wall past a window and try to place a door on the window. The refusal shows.
4. Type a height above the wall. The note shows under Height.
5. Open the door in the 600 mm wall and walk through it.
6. Shorten a wall until its bay is set aside, cut it, and paste it.

**Documents.** ADR-0320, the dated notes in ADR-0077, 0080, 0122, 0125, 0135, and 0280, and the row in section 5.3 of the bay specification are committed with this plan. If a cycle changes a rule, change ADR-0320 in the same pull request.

**Whole check chain** once at the end: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build`.

## For the 0.6.0 branches

They are rebased onto this work later. Read from their commits of 2026-12-25. Each rebase takes these files with care and then runs the new tests of this plan.

- `core/topology/wall-footprint.ts`, branch `feat/draw-cladding-on-the-plan`. It rewrites `resolveVertex` into `wedgesAt`, also gives `Wedge` the field `fan`, and adds `wallFaceOffsets`. The new limit stays in `sharedMiterPoint`, so both functions get it. `wallFaceOffsets` builds its own fans and square ends: it has to leave out buried edges and put the wall that goes on in their place, or the strip of a finish follows a piece that is not drawn. Its cases with a thick and a thin wall (`wall-face-offsets.test.ts`, `wall-face-offsets-covered-ground.test.ts`) were written for the old limit, so a corner that was square there can now be mitered.
- `core/scene/wall-top-cut.ts`, branch `fix/cut-wall-tops-to-the-roof` (planned there as Task 4, not written yet). The plan and decision 8 of its record lengthen the region of a wall by `MITER_LIMIT` times half its own thickness. After Task 6 a thin wall reaches further beside a thick one. Use half the thickest wall of the floor, passed in by the caller; the region only has to contain the footprint. Add the case: the region of the 114 wall in an L with a 610 wall covers its footprint up to 305 along the wall.
- Task 6b, both files above. `wallFaceOffsets` has to end the strip of the thinner wall on the near face of the thicker one at a sharp corner, and the strip of the thicker wall square, as `wedgeCorners` does; `endReachesPastThinnerWall` in `wall-footprint.ts` is the shared test. The region of `wall-top-cut.ts` needs nothing new: both walls get shorter at such a corner, not longer.
- `engine/scene/wall-opening-outline.ts` and the planned `engine/scene/wall-opening-cut-top.ts`, same branch. The path for a cut top has to follow the rule of Task 2: cut the union of the voids, and close the top only where the wall is solid up to its top line.
- `engine/scene/wall-builder.ts`, branches `feat/draw-the-outdoor-faces-of-a-wall` and `fix/cut-wall-tops-to-the-roof`. The first one turns `buildOpeningWallMesh` into `openingPieceSections` and picks `wallPrismSections` or that function in `buildWalls`; keep the test for a footprint of one point in that choice. `triangulatedWallOutline`, `voidHoleLoop`, `outlineRectangle`, and the top cap now live in `wall-opening-outline.ts`. The long faces keep their `wall-face` references, which `withOutdoorFaces` reads. The second one may move `buildJunctionFills` and `fillHeight` to `junction-fill-builder.ts`; `edgeIndexes` keeps the buried edges.
- `core/scene/scene-graph.ts` and `core/scene/scene-graph-deriver.ts`, branch `fix/cut-wall-tops-to-the-roof` (Tasks 4, 9, and 10 there). Keep `hostHeight` and the ceiling height in `OPENING_FLOOR_FIELDS` beside the new cut. `hostHeight` is the flat height. Whether the leaf and the glass also follow a cut top is for that branch to decide; its record speaks of the void only.
- `core/model/opening-length-rules.ts`, `core/model/hosted-rule-breaks.ts`, and `core/model/stored-other-breaks-test-support.ts`, branch `feat/add-stone-sills-and-lintels`. Both sides add a rule to `openingBreaks` and entries to the table: keep both. A stone lintel over a head above the wall top would stand above the wall; its builder can read `hostHeight`.
- `core/scene/outdoor-faces.ts`, branch `feat/draw-the-outdoor-faces-of-a-wall`. It reads the edges and the rooms beside them and not the footprints. A buried piece keeps its edge and draws nothing, so nothing changes there. Its mesh tests run on the new corners.
- Pictures of a 0.6.0 branch are taken again after the rebase. None from before it can be kept for a scene that this plan moves.

## Drafts checked against the code

All ten drafts are right about the code and about the wanted behavior; none is left out. Three points differ from their wording:

- `partition-end-past-centerline.md` names the export. The SVG export strokes centerlines and shows no gap, so no export code changes.
- `opening-head-above-wall-top.md` and `windows-clamped-onto-each-other.md` share one cause in the 3D wall face, so Task 2 corrects both; their messages are in Tasks 4 and 3. The parts of an opening that stand above the wall have a cause of their own, in Task 2b.
- `thick-wall-click.md` names the click only. The placing tools, the face picker, and the crossing rectangle have the same fault and are part of Task 8.

## Open questions and their defaults

1. Does a bay follow the same rule as a door when the start of its wall moves? Default: yes, and the bay specification says so now.
2. What do doors and windows do when the wall turns while its start is dragged? Default: they keep their distance from the fixed end, as they do for the other end.
3. What does a wall show that is too short for its openings? Default: all openings, each at its nearest place, cut as one hole where they overlap, and reported by the project check. No mark in the plan during the drag.
4. Is a head above the wall refused? Default: no; it is cut off at the top, noted at the Height field, and reported by the project check.
5. What becomes of a lancet that is too low? Default: a flatter pointed arch, and below half its width a segmental arch. The size stays.
6. Which wall is selected where two bodies overlap at a corner or a T? Default: the one whose nearer end is farther from the click, and on a tie the one drawn later. A shorter wall wholly inside a longer one and clear of its ends therefore loses the clicks inside both bodies; a selection rectangle drawn around it still selects it.
7. How far past a free end does a wall catch a click? Default: half its thickness, so that outside corners work.
8. How do a thick and a thin wall meet where they bend by less than 45 degrees? Default: with a plain step at the junction, as today. A shared corner would make a diagonal up to 1.9 m long out of the step.
9. Can the walker pass a doorway narrower than 500 mm? Default: no, whatever the thickness of the wall.

## Left out

- A catch distance in screen pixels in place of 150 mm.
- The corner notch in the SVG export, and the round line cap there that can pass the far face of a wall by a few millimeters. Both belong to the export drafts.
- The rounded end of a thick wall that stands beside a doorway of another wall and narrows it for the walker.
- A bevel for very acute corners.
- The room outline at a slight bend between a thick and a thin wall. `cornersAtVertex` in `core/geometry/polygon.ts` runs diagonally from one face to the other there, as today, while the walls show a step.
- The parts of an opening under a roof that lies lower than the story's wall height. On `main` the wall itself stands above such a roof (#1342). Task 2b limits the parts to the wall height only.
- Two partitions that reach into one wall from opposite sides, not in line but less than half their thickness apart. Their end pieces still overlap inside the wall, as today: the wall piece between the two junctions is too short to hold them. In the prototype this showed at 20 mm apart and was gone at 60.
- A typed length for a wall in the inspector.
