# Correct Porches, Bays, and Chimneys Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review`, then `/refactor` or an empty marker commit. The coordinator runs the proof of each `fix:` commit; the agents of a cycle never do.

**Goal:** Fourteen confirmed defects of porches, bays, chimneys, and roof edges are corrected at their cause, in 0.5.1 (issues #1298 and #1738, the notice of #1637, and eleven defects with no issue yet).

**Architecture:** Most corrections are pure functions in `core/`, reached through a command or a scene node. The arm tool and the bay inspector change a little in `editor/`. The mitered gable corner and the back of a gutter lining are in `engine/`. The plan file does not change and no schema revision is needed.

**Tech Stack:** TypeScript, Vitest, React and Testing Library (inspectors and tools), Three.js (engine only), Playwright (scene baselines), Storybook.

**Design:** `docs/knowledge/decisions/ADR-0323-how-porch-arms-bay-windows-chimney-stacks-and-eave-boxes-behave-at-their-limits.md`. Read it first; "decision N" below means its numbered decisions. The specs already say the new behavior.

## Global Constraints

- `core/` imports no React and no Three.js; `engine/` is the only Three.js importer. All mutations go through `dispatch(command)`; the command handlers judge the rules.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers.
- No em-dashes in new text; US spelling; no names of other planner products; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no trailers. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand. Never run `git stash`. Node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`). Heavy commands go through `heavy.sh`, one at a time.
- `refactor:` commits never edit test bodies. A test fix from review lands as `test:`.
- The test author sees the behavior, the public signatures, and the RED cases of a cycle, and not the GREEN approach.
- ADR number: only ADR-0323. If a second record seems needed, stop and report.

## What the drafts and issues got right

All eleven drafts and the three issues hold on `main` at 3ccbd79c9. None is left out. Throwaway tests (not committed) gave these numbers; the other defects were confirmed by reading.

| Defect             | Probe                                                                                                                                                                                                                                                                                        |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bow width          | Wall 316, bow 2400 x 450 with 5 facets, outer width 2493. Typed 750 stores 1650, which reads 1790. A scan of all legal bows shows that every such value is out of reach (best miss over 160 mm). Seen at walls 200, 316, 400; none at 114                                                    |
| Turned porch       | House and porch turned by 15 degrees: a rectangle on the plan axes gives `no-porch-fits` near and far; one in the porch's direction is accepted                                                                                                                                              |
| Shed porch         | See the table in Task 3                                                                                                                                                                                                                                                                      |
| Sharp corner       | A 610 x 610 stack goes into the other wall by 305 mm at 60 degrees and 158 mm at 75                                                                                                                                                                                                          |
| Truncated eave     | The example of #1298 gives one soffit (500,-500), (1000,0), (0,0) at height 2000, with no fascia and no ends                                                                                                                                                                                 |
| Eave rule (Task 7) | A prototype of the rule failed 4 of the 87 tests of the eave, trim, and gutter files: three only for the start corner of the same faces, and the sweep named in Task 7. An earlier form of it, run over `core/roof`, `core/scene`, `engine/scene`, and `core/porch`, failed in no other file |

## Overlap with other branches

Build on `main` as it is. Nothing here waits for another branch. These meet at the merge:

- **`fix/correct-the-3d-view` (ADR-0322, also 0.5.1).** It replaces `pieces` of a gable wall node with `parts` and rewrites `roof-gable-builder.ts`. Task 9 therefore puts its geometry in a new module and tests world positions, not `pieces`. After the merge the miter clips each part at the corner line. It also exports `leavesWallTo` and `holds` from `joined-gable-end-walls.ts` (Task 8) and changes `porch-levels.ts` (Task 8 only calls it).
- **`fix/correct-walls-and-openings` (ADR-0320, also 0.5.1).** It changes `core/chimney/wall-face-lines.ts` to leave out a footprint of one point, and has a test that calls `wallFaceLines(walls)`. After the merge that call passes a floor (Task 6).
- **`fix/cut-wall-tops-to-the-roof` (ADR-0297, 0.6.0).** It adds a field to the roof node and does not read eave ends.
- `core/index.ts` is shared by all of them: add exports beside their neighbors.

## Review Focus

1. Task 3 must not change a hip porch, a front-gable porch, or a kind that the user set.
2. Task 5 must still refuse a window that fits today and is made too wide.
3. Task 7 must not add a face on an eave line, on a hip inside the box, or twice at one place.
4. Task 9 must leave no gap at a corner where the two walls have different heights, nor at a shed corner, where a sloped top meets a level one.
5. Task 6: the snap cache follows the bays, not only the wall list.

---

### Task 1: A bay of an unknown type and a bay that lost facets can be selected

- **Behavior:** decisions 7 and 8. Today the editor stops when a bay without `glazing` and with an unregistered type is selected, or when the picked facet no longer exists after a change of the count or the type.
- **Test files:** `editor/elements/bay/bay-inspector-unknown-type.test.tsx` (new), `editor/elements/bay/bay-inspector-facet-picker.test.tsx` (new), `core/bay/bay-of-an-unregistered-type.test.ts` (extend).
- **Implementer may touch:** `core/bay/bay-default-glazing.ts`, `core/registries/bay-types.ts`, `editor/elements/bay/bay-inspector.tsx`, `editor/elements/bay/bay-facet-window-fields.tsx`, `editor/elements/bay/bay-facet-names.ts`, `editor/elements/bay/use-bay-side-lock.ts`, `editor/elements/bay/bay-size-fields.tsx`.
- **Public signatures:** unchanged. `defaultGlazing(bay: Bay): BayGlazing` and `defaultFacetWindow(bay: Bay): BayFacetWindow` never throw. `bayTypeNamed(id)` still throws.
- **RED cases:**
  1. `defaultGlazing` of a bay with type `type-from-another-plugin` and no `glazing` equals that of a canted bay.
  2. `renderBayInspector` of that bay shows the inspector. The "Type" select has the value and an option `type-from-another-plugin`, after the registered ones. The depth and the width show.
  3. The same bay with no `sideAngle`: the inspector opens, both side angle fields show 90 degrees (a side with no angle stands square to the wall), and no field shows NaN. A typed angle of 45 is stored.
  4. Choosing "Bow window" in that select stores a bow, in one undo step. The stored id is then gone from the options.
  5. Choosing "Window" on a facet of that bay stores the default canted window.
  6. A bow of 5 facets on each side of its wall: pick "Facet 5", set "Number of facets" to 3. The picker shows a facet of the list, its window fields show, and a typed height is stored on the facet that the picker names.
  7. Pick "Facet 1" on a bow that projects to the negative side (its index is the last one), then lower the count: the picker still shows "Facet 1".
  8. Pick "Facet 5", undo to a state with fewer facets, and change the type from bow to canted: the inspector stays.
- **Sweeps and fixtures:** `bay-facet-names` tests and the stories of the bay inspector stay as they are. Grep `bayTypeNamed(` for other reads during a render.
- **GREEN approach:** `defaultGlazing` falls back to the canted type when `getEntry` finds none. The type select adds the stored id when it is not registered. `angleOf` reads `sideAngles(bay)` and falls back to 90 degrees, the square side that the layout and `bayAtFace` use. The picker keeps the picked index as state and derives the shown one, `Math.min(picked, last)`; nothing is written back during a render.
- **Commits:** `test: expect a bay of an unknown type and a bay with fewer facets to stay selectable` / `fix: keep the bay inspector open for an unknown type and for a facet that is gone`
- [ ] RED, GREEN, BLUE

### Task 2: An arm can be added to a porch that stands at an angle

- **Behavior:** decisions 1 and 2.
- **Test files:** `editor/elements/porch/porch-arm-tool-turned.test.tsx` (new), `core/porch/porch-arm-turned.test.ts` (new).
- **Implementer may touch:** `core/porch/porch-arm.ts`, `core/geometry/right-angle-grid.ts` (export of the longest side's direction), `core/index.ts`, `editor/elements/porch/use-porch-arm-tool.ts`, `editor/elements/porch/porch-tool-messages.ts`, `editor/plan/use-rectangle-tool.ts`, `editor/plan/use-outline-corners.ts`, `editor/plan/outline-corners.ts`.
- **Public signatures:** `porchArmDirection(porch: Porch): Point` (a unit vector along the longest side; new, from `core`). `porchArmPlacement(project, target, corners)` is unchanged. `RectangleToolOptions` gains `along?: Point` (the fixed direction) and `outlines?: readonly (readonly Point[])[]` (more lines to snap to).
- **RED cases:** the front porch and the house of `porch-arm-tool-test-support.ts`, turned by 15 degrees counterclockwise about the origin.
  1. Core: a rectangle on the plan axes, 4000 mm away from the turned porch, is refused with `does-not-touch`. One that overlaps the porch on the plan axes is still `no-porch-fits`. A narrow arm in the porch's direction is `no-porch-fits`.
  2. Core: `porchArmDirection` of the turned porch is parallel to (cos 15, sin 15), for a stored outline in either winding.
  3. Pointer, snapping off: two presses at the turned `ARM_FIRST` and `ARM_SECOND` add the arm. The stored corners are the turned `JOINED_CORNERS`, within 1 mm.
  4. Keyboard: activate "Add arm", Enter at the start point, arrow keys to (+3000, -3000) mm from it, Enter. "Arm added", and the porch gains a bay of 2121 by 3674 mm.
  5. While the second corner moves, the plan shows the porch with the arm.
  6. Pointer, snapping on: a press within the snap radius of the far edge of the porch sets a corner on that edge, and the live region says "Arm corner set on an edge of the porch". With snapping off, a press on the edge says the same. A press in the middle of the deck, away from every side, says "Arm corner set".
  7. A press on a face of the house that is not parallel to the porch (a house with one wall at another angle) still gives a rectangle in the porch's direction.
  8. The unturned porch: `ARM_FIRST` and `ARM_SECOND` as today. The first corner of the Porch tool and of the Roof tool says and does what it did.
- **Sweeps and fixtures:** `porch-arm-tool*.test.tsx`: the start point of the keyboard lies on the porch, so a test that expects "Arm corner set" there now expects the new sentence. Grep `Arm corner set`. No change for `corner-tools-*.test.tsx`.
- **GREEN approach:** the direction option wins over the snapped faces in `rectangleFromCorners`. The snap reads the wall outlines and the porch outline together and takes the nearest. The sentence comes from the distance of the corner to the sides of the outline (`hitNearSegments` or `pointOnSegment` within `JOIN_DISTANCE_MM`), not from `hitNearPolygon`, which also takes the inside. So it holds with snapping off. In core, when the joined region has the fault `not-square`, compare the arm, grown by `JOIN_DISTANCE_MM`, with the porch: no overlap gives `does-not-touch`.
- **Commits:** `test: expect an arm on a porch that stands at an angle to the plan` / `fix: draw a porch arm in the direction of its porch`
- [ ] RED, GREEN, BLUE

### Task 3: An arm on a shed porch gets the roof edges of a shed

- **Behavior:** decision 3.
- **Test file:** `core/porch/porch-arm-shed-roof.test.ts` (new).
- **Implementer may touch:** `core/porch/porch-arm.ts`, `core/porch/starting-porch.ts` (or a new `core/porch/starting-roof-edges.ts` that both import), `core/porch/porch-attachment.ts`.
- **Public signatures:** unchanged: `porchArmPlacement(project, target, corners)`, `startingPorch(input)`.
- **RED cases:** house 8000 x 6000 on wall center lines from (0,0), walls 200 thick, period `contemporary`, porch from (-100,-2100) to (8100,-100). The comparison is `startingPorch` with the joined corners: same kind on each open edge.

  | Arm                                                | Today                                                                       | Expected                                      |
  | -------------------------------------------------- | --------------------------------------------------------------------------- | --------------------------------------------- |
  | East, to (10100, 4000)                             | outer edge from (10100,-2100) gable, end edge from (10100,4000) eave        | outer edge eave, end edge gable               |
  | East, starting at y = -1500                        | rest of the old end from (8100,-2100) gable, outer edge eave, end edge eave | old end eave, outer edge eave, end edge gable |
  | West, mirrored                                     | end edge from (-100,4000) eave, outer edge from (-2100,4000) gable          | end edge gable, outer edge eave               |
  | Front bay, 2000 wide and 1500 deep on the far edge | right already                                                               | the same                                      |
  | A longer front, in line with the porch             | right already                                                               | the same                                      |
  | Bay on an end, y = -1500 to -800, east and west    | refused, `no-porch-fits`                                                    | both rests of the end gable, bay sides eave   |

  Also: the east end was set to `eave` and the porch front to `gable` in one `setPorchOutline`, as the roof side buttons do, and an arm goes on the east: the front keeps `gable`, the outer edge of the arm is an eave, and the end of the arm and the west end are gables. With the same kinds, or with an eave on the front and the end, an arm that makes the front longer moves the end outward, and the end stays an eave. A front gable alone is refused (`roof/needs-eave`), because the front is the only eave of a starting shed, so every case that sets kinds first checks that the dispatch was applied. A hip porch and a porch whose only gable is the front give the outline that they give today, for the east arm. The result dispatched with `setPorchOutlineAndSteps` is one undo step.

- **Sweeps and fixtures:** `porch-stored-roof-edge-kinds-arms-folds.test.ts` and `porch-arm*.test.ts` use hip roofs; run them, and expect no edit.
- **GREEN approach:** share the private function that gives an outline its starting kinds. A porch reads as a shed when an open edge that meets an attached edge has the roof edge kind `gable`. Compute the starting kinds of the old outline and of the new one. An edge keeps its stored kind when it lies on the line of an old edge whose kind differs from the old starting kind, or when it is that old edge, moved outward with its id. Every other open edge takes the new starting kind. For the starting kinds of a shed, all open edges of one roof side (`openEdgesByRoofSide`) are gables when one of them ends an arm. A kept kind goes to every open edge of its roof side (`openEdgesByRoofSide` of the joined outline). If a roof body would have no eave after that, or one slope would have two kinds, the result is the joined outline when it has neither fault, else the starting kinds. The check goes body by body, as `checkedPorch` does: each piece of `porchRoofPieces` has an eave, and each side of `openEdgesByRoofSide` has one kind.
- **Commits:** `test: expect an arm on a shed porch to have the roof edges of a drawn one` / `fix: give an arm on a shed porch its eave and its gable end`
- [ ] RED, GREEN, BLUE

### Task 4: A bow length that cannot be built is refused

- **Behavior:** decision 4, for the width and the depth, at either face.
- **Test files:** `core/bay/bay-from-typed-measure.test.ts` (new), `editor/elements/bay/bay-inspector-bow-out-of-reach.test.tsx` (new).
- **Implementer may touch:** new `core/bay/bay-from-typed-measure.ts`, `core/bay/bay-messages.ts`, `core/bay/bay-rejection.ts`, `core/model/rejection.ts`, `core/index.ts`, `editor/elements/bay/bay-size-fields.tsx`.
- **Public signatures:** `bayFromTypedMeasure(bay: Bay, hostThickness: number, typed: TypedBayMeasure): { readonly bay: Bay } | { readonly rejection: Rejection }`. New message `BAY_MESSAGES.noBowOfThatSize`, 'No bow window on this wall can have that size', with the new rule name `bay/bow-size`. `bayFromFaceMeasure` stays as it is, with its tests.
- **RED cases:**
  1. Bow 2400 x 450 with 5 facets, wall 316, outer width 750: a rejection with the message and the rule.
  2. The three bow presets on walls 114, 200, 316, 400, both faces, widths from 600 to 4000 in steps of 50: each result reads the typed length back within 1 mm, or is a rejection. No rejection at wall 114 for the outer width.
  3. The same for depths from 150 to 1200.
  4. A canted bay and a box bay: the same bay as `bayFromFaceMeasure` for each measure.
  5. Inspector: type 750 mm in "Width" on a bow in a 316 mm wall. The field shows the message, the bay is unchanged, and undo has nothing to take back.
  6. A width that solves to a bow deeper than half its width still shows that rule's message (`bay-inspector-bow-measures.test.tsx` has it; leave it).
- **Sweeps and fixtures:** grep `Object.values(BAY_MESSAGES)` and `bay/bow-depth` for tests that list each message or each rule name, `core/commands/handlers/bay-rule-of-each-value.test.ts` among them. The new rule comes from no command, and `core/commands/rule-breaking-samples.test.ts` fails `pnpm typecheck` for a rule name without a sample. In the same RED step, add `'bay/bow-size'` to the `Exclude` list of `RuleWithoutSample` in that file, and extend its comment: the inspector refuses the length and no command breaks the rule. `core/model/rule-breaks-of-each-rule.test.ts` and `bay-rule-of-each-value.test.ts` need no edit: the first reads only the rules that have a sample, and the second lists its cases by hand.
- **GREEN approach:** the new function calls `bayFromFaceMeasure` and, for a bow, reads the measure back with `bayFaceMeasures`. A miss above 1 mm (a named constant), or a value that is not finite, gives `bayRejection`. The field returns `{ status: 'rejected', rejection }` as a refused command does.
- **Commits:** `test: expect a bow length that no bow can have to be refused` / `fix: refuse a bow length that no bow on the wall can have`
- [ ] RED, GREEN, BLUE

### Task 5: A window that no longer fits its facet can be edited, and its position is the drawn one

- **Behavior:** decisions 5 and 6 (#1738).
- **Test files:** `core/commands/handlers/set-bay-facet-windows-that-no-longer-fit.test.ts` (new), `editor/elements/bay/bay-inspector-narrowed-window.test.tsx` (new).
- **Implementer may touch:** `core/bay/bay-window-rules.ts` (split the shortfall rules into a new `core/bay/bay-window-fit.ts` if it passes 300 lines), `core/bay/bay-value-rules.ts`, `core/commands/handlers/bay-command-handlers.ts`, `core/index.ts`, `editor/elements/bay/bay-window-position.ts`, `editor/elements/bay/bay-facet-window-fields.tsx`.
- **Public signatures:** `checkFacetWindow` and `checkBayWindows` keep their form for a bay with no earlier state. `fittedWindow(window, clear)` is exported from `core`. `windowPosition(at, window): number | undefined`; `windowOffset(at, window, position): number | undefined`. Both are undefined when the facet draws no window.
- **RED cases, commands:** the sample canted bay (2400 x 600, 45 degrees, jamb 150). Set the front window to 900 wide, then the bay to 2100 wide. The front is 900 long and its clear width 600.
  1. A new height, sill, or type of that window is accepted and stored; width 900 stays.
  2. Width 800, then 700, then 600 is accepted at each step. Width 950 is refused with `windowTooWideForTheFacet`, and so is 610 after 600.
  3. A window 700 wide with an offset of 100, stored before the resize: a new height is accepted; an offset of 120 is refused with `windowOffTheFacet`; 50 and then 0 are accepted.
  4. A window that projects, or one with a height of 0, is refused as today, also on such a facet.
  5. A window that fits and is made too wide is refused as today. A window put on a facet that had none is judged as new.
  6. The same for a side of a box bay and for a facet of a bow whose count went from 3 to 6. On the bow, a change of the sash type of one facet that widens a shared post does not refuse the neighbor.
- **RED cases, inspector:** the same bay, both faces. 7. "Window position" reads 0.181 at the outer face (today 0.031). A stored offset gives the drawn place too. 8. The stored window is unchanged by reading, and a bay made 2400 wide again shows the position of the full window. 9. A narrowed window with room to move: window 500 wide with an offset of 200 on the 600 clear width is drawn at offset 50. A typed position between the ends of the clear width moves the drawn window to that place. Every accepted position reads back as typed. 10. The window at full clear width: another position is refused with the message of `windowOffTheFacet`, in the field. For cases 9 and 10, with a stored offset that no longer fits (700 wide at 100, and 500 wide at 200): a typed position past the clear width is refused in the field with that message, for example the positions of offset 30 and of offset 100. The stored window is unchanged and undo has nothing to take back. 11. A facet too short for a window: the position field is blank, and the other fields can be edited. A position typed in the blank field is refused in the same way and stores nothing.
- **Sweeps and fixtures:** `bay-inspector-bow-*.test.tsx` and `bay-window-rules*.test.ts` hold windows that fit and stay as they are. Two older files pinned what decisions 5 and 6 change, and a second `test:` commit corrects them before GREEN:
  - `bay-inspector-press-refusal.test.tsx` expected a refusal for a new type on a window that no longer fits. That press is now stored (case 1), and the file says so. Its refused press is a double-hung type on the middle facet of the sample bow, whose wider posts leave 422 mm for a window 450 wide that fitted the 472 mm (case 5).
  - `bay-inspector-side-window-position.test.tsx` held a window 200 wide on a side of the sample box bay, which has 150 mm between its jambs. The window is now 100 wide, so it fits and reads 0.1 and 0.25. A bay with a depth of 0 opens on a side of no length, which draws no window: its position is blank (case 11), and the front still reads a number.
- **GREEN approach:** write the window rules as a list of `{ message, shortfall(window, facet) }`, like `BAY_RULES`. A rule refuses a change when the new window falls short by the new jambs and either the old window kept the rule by its own jambs or the new shortfall is larger than that of the old window by the new jambs. The offset is judged against `max(0, slack)`. The position functions read `fittedWindow`. The command rule accepts any smaller shortfall (case 3 needs that), so it would store a typed position that the drawn window cannot take. The position field therefore judges the typed offset against the slack of the drawn window, within `LENGTH_TOLERANCE_MM`, before it dispatches, and returns `{ status: 'rejected', rejection: bayRejection(BAY_MESSAGES.windowOffTheFacet) }`. Export what it needs from `core`.
- **Commits:** `test: expect a bay window that no longer fits to stay editable` / `test: bring the older bay inspector tests in line with a window that no longer fits` / `fix: judge a bay window change by what it makes worse and show the drawn position`
- [ ] RED, GREEN, BLUE

### Task 6: A chimney stack snaps to the walls as drawn and fits into a sharp corner

- **Behavior:** decisions 9 and 10.
- **Test files:** `core/chimney/chimney-beside-a-bay.test.ts` (new), `core/chimney/chimney-wall-snap-sharp-corner.test.ts` (new), `editor/elements/chimney/chimney-tool-beside-a-bay.test.tsx` (new).
- **Implementer may touch:** `core/chimney/wall-face-lines.ts`, `core/chimney/chimney-turn.ts`, `core/chimney/chimney-wall-snap.ts` (move the corner pose to a new `core/chimney/chimney-corner-pose.ts` if needed), `core/index.ts`, `editor/elements/chimney/floor-walls.ts`, `use-chimney-pose.ts`, `use-chimney-turn.ts`, `chimney-selection-turn.ts`, `chimney-turn-rule.ts`.
- **Public signatures:** `wallFaceLines(floor: BayFloor): readonly WallFaceLine[]`, `chimneyTurnStops(floor: BayFloor, point: Point): number[]`, with `BayFloor` = `Pick<Floor, 'walls' | 'openings' | 'bays'>`, exported from `core`. `chimneyPoseAgainstWall(raw, { faces, toleranceMm })` is unchanged.
- **RED cases:**
  1. A room of 8000 x 6000 with 200 mm walls and a canted bay 2400 wide in the middle of the south wall. No face line crosses the open stretch: the inner faces of the south wall end at x = 2841 and 5159 (within 1 mm).
  2. A pointer on the line of the south wall in the middle of the opening, 150 mm from it: no pose from the south wall. A pointer beside a slanted facet gives a stack flush on that facet, turned with it.
  3. `chimneyTurnStops` for a point inside the bay has the diagonals of the bay. A floor without bays gives the stops of today.
  4. Two walls that meet at 60 degrees: a pointer near the inside corner gives a center 657.2 mm from the corner along the face and 305 mm out from it. No corner of the stack lies behind either face by more than 0.01 mm. The same for the pointer nearer the other wall, and with the figure turned by 37 degrees.
  5. At 75 degrees the distance is 468.4 mm. At 90 and 135 degrees it is 305 mm.
  6. A second wall too short to reach the far side of the stack: the stack moves only past its end.
  7. Editor: the ghost and a press beside a bay. Add the bay while the tool is armed, undo it, and the snap follows each time.
  8. Editor: R on a selected stack inside a bay turns it to the facet.
  9. A pointer outside the same 60 degree corner, where the open side is 300 degrees: the stack keeps the pose of today, with its center 305 mm along the outer face from the corner and 305 mm out. The same at 75 degrees.
- **Sweeps and fixtures (same RED step, by a small helper that puts walls on a floor):** `wall-face-lines.test.ts`, `chimney-wall-snap.test.ts`, `chimney-wall-snap-corner.test.ts`, `chimney-wall-snap-ambiguous.test.ts`, `chimney-turn.test.ts`, `chimney-turn-ties.test.ts`, `chimney-wall-test-support.ts`, `editor/elements/chimney/chimney-tool-test-support.ts`.
- **GREEN approach:** read `floorNetworkFor(floor)`, which is kept by floor. In a corner with an angle `a` below 90 degrees on the open side (not the unsigned angle between the two face lines, which is the same inside and outside), shift by `width / 2 + min(depth, L * sin a) / tan a`, with `L` the length of the other face; with several faces at the corner take the largest shift. The editor passes the floor and keeps its faces by floor, since a bay edit leaves the wall list as it is.
- **Commits:** `test: expect a chimney stack to follow bays and to fit into a sharp corner` / `fix: snap a chimney stack to the walls as drawn and clear of a sharp corner`
- [ ] RED, GREEN, BLUE

### Task 7: An eave box is closed wherever the roof stops

- **Behavior:** decision 11 (#1298, with the wing that ends flush with a house corner).
- **Test files:** `core/roof/roof-truncated-eave.test.ts` (new), `core/roof/roof-eave-ends-at-walls.test.ts` (new), `core/roof/roof-eave-box-closed.test.ts` (new, the property).
- **Implementer may touch:** `core/roof/roof-eaves.ts`; new `core/roof/roof-eave-ends.ts`; `core/roof/joined-roof-eaves.ts` only if an end at a shared line comes out twice.
- **Public signatures:** `roofEaves(body, faces?): RoofEaves`, with the fields of today. `RoofEaveEnd` keeps `kind: 'end' | 'return'` and its winding, counterclockwise seen from outside the box.
- **RED cases:**
  1. The roof of #1298: soffit (500,-500), (1000,0), (0,0) at 2000, no fascia, and one upright face on each of its two slanted sides, from the soffit to the roof surface, each named by the eave edge.
  2. A lean-to with an abutting edge and an eave that runs past the wall it ends against: the side on the abutting line has a face. A wing flush with the house corner, joined to the house roof: the overhang past the corner is closed at the back.
  3. The gable samples of `roof-eave-ends.test.ts`: the same ends and returns as today, in the same corner order. A flush rake has no return.
  4. A hip roof has no ends.
  5. Property, on random convex outlines of 3 to 7 edges with mixed kinds and overhangs: each side of each soffit is exactly one of these: on the eave line with a fascia, on the plate line within the edge, shared with the soffit of another eave, or closed by one face. No face has zero length, and every face faces away from the soffit.
- **Sweeps and fixtures:** `engine/scene/roof-gutter-builder-drawn-lines.test.ts` ("gutters that stop against a wall") reads every eave end as a rake. Its support, `roof-gutter-edge-lines-test-support.ts`, has to take only the ends that lie on the line of a gable edge. `joined-roof-eave-ends.test.ts` compares corner order. The full list to run: `core/roof`, `core/scene`, `engine/scene`, `core/porch`, `bridge/react/*fixtures.test.ts`.
- **GREEN approach:** walk the sides of the soffit polygon instead of the neighbors of the edge. A side on the outset line of any gable or abutting edge gives an `end`. A side on the plate line gives a `return` for each part outside the edge's own extent. The top of the face is the eave plane at its two corners. For a gable, start the corners where the present code does. Remove the "Known limit" comment.
- **Commits:** `test: expect every open side of an eave box to be closed` / `fix: close an eave box wherever the roof stops`
- [ ] RED, GREEN, BLUE

### Task 8: The roof and porch notices say only what is wrong, and how to correct it

- **Behavior:** decisions 14 and 15 (the notice of #1637). The two notices share no code. They are one cycle to keep the plan within its limit; both tests go into the one RED commit.
- **Test files:** `core/scene/roof-node-shared-gable-notice.test.ts` (new), `editor/elements/porch/porch-inspector-hidden-deck.test.tsx` (new).
- **Implementer may touch:** `core/roof/roof-notices.ts`, `core/roof/joined-gable-end-walls.ts`, `core/roof/gable-end-walls.ts` (an optional mark on a piece); `editor/elements/porch/porch-deck-fields.tsx`, `porch-steps-props.ts`, `porch-steps-list.tsx`, `porch-inspector.tsx`, and a new small component for the notice.
- **Public signatures:** `RoofSceneNode.edgesAboveAnotherRoof` keeps its form. `PorchDeckFieldsProps` gains `hiddenDeckNotice?: string`. `PorchStepsListProps` loses `noRisers`.
- **RED cases, gable:**
  1. Two gable bodies on one floor whose gables stand on one line and face one way, with plate heights 2700 and 3300 and one roof inside the span of the other: no edge is listed for either, in both orders of the floor's list.
  2. The same two with equal plates: none listed.
  3. A gable on that line whose wall also comes out of a third roof is listed.
  4. Two gables on one line that face opposite ways are judged as today. The cross gable cases of `roof-node-gable-notice.test.ts` stay.
- **RED cases, deck:** 5. A new project (ground level 0) with a porch and no steps: the notice "The deck is at or below the ground, so the ground hides it. Lower the ground level in the Site settings." is in the inspector once, as a status. 6. The same porch with steps: the text ends with "The steps have no risers.", once, and the steps list has no notice of its own. 7. Ground level at -600, set by its command in `site-commands.ts`: no notice. A deck exactly at the ground: the notice shows. Undo of the ground level brings it back. 8. A porch on an upper floor: no notice.
- **Sweeps and fixtures:** `porch-inspector-steps.test.tsx`: lines 187 to 193 expect no notice without steps. In the same RED step, change that test to expect the deck notice without the sentence on risers. Line 21 and lines 173 to 177 take the new text. Also `porch-steps-list.test.tsx`, `porch-steps-list.stories.tsx` (line 48; its story of the notice moves to `porch-deck-fields.stories.tsx`). `joined-gable-end-walls*.test.ts` compare whole pieces: with an optional mark, use the expected values without it only where no gable is shared.
- **GREEN approach:** when the bottom line of a piece comes from another body, note whether that body has a gable side on the line of the wall (`gableSides`, `shareLine`). The notice reads only pieces raised by a body without one. For the deck, compare `porchLevels(porch, { floor, gradeElevation }).deckTop` with the grade in the floor's own heights, in the function that computes `noRisers` today.
- **Commits:** `test: expect roof and porch notices only where something is wrong` / `fix: leave shared gable walls out of the roof notice and say when the ground hides a deck`
- [ ] RED, GREEN, BLUE

### Task 9: Two gable walls meet in a mitered corner

- **Behavior:** decision 12. On the high side of a shed, the last piece of two gable walls overlaps in a square of the wall thickness, and their faces and tops flicker.
- **Test file:** `engine/scene/roof-gable-corner.test.ts` (new).
- **Implementer may touch:** new `engine/scene/gable-wall-corner.ts`; `engine/scene/roof-gable-builder.ts`.
- **Public signatures:** `buildGableWalls(node: RoofSceneNode, materials: MaterialProvider, paint: Project['paint']): THREE.Group` is unchanged. Build nodes with the derivation (`roofSceneNode` or the samples of `roof-node-test-support.ts`), never by hand, and never read `pieces`.
- **RED cases:** `sampleRoof(SHED_KINDS)` (10000 x 6000, plate 2700, pitch 0.5) on walls 200 thick.
  1. At each of the two high corners, no two triangles of the gable walls lie in one plane and overlap with area. Today the tops and the outside faces do.
  2. The outside faces of the two walls end at the same upright line, and so do the inside faces. No upright face crosses the wall at that corner, except the closing parts named next. The two walls are closed at the corner: every edge of one wall on the miter plane is covered by the other wall or by a face on that plane. Check this at the inside and at the outside corner of the shed. There the level top of the north wall is at 5700, and the sloped top of the side wall is at 5650 where the inside faces cross and at 5750 where the outside faces cross.
  3. At the low end of each side gable, where the wall meets an eave, the end is as today.
  4. A corner of 60 degrees and one of 120 degrees, each with two gables of the same height at the corner: as cases 1 and 2.
  5. Walls of 200 and 114 mm that meet: the lines still cross in one place for each face.
  6. Two gables whose bottom differs at the corner because another roof raises one of them: each wall keeps its square end, so no gap opens.
  7. A plain gable roof: positions equal to today's.
- **Sweeps and fixtures:** `engine/scene/roof-gable-builder.test.ts`, `engine/scene-view/roof-element-builder.test.ts`; expect edits only for corners where two gables meet.
- **GREEN approach:** the new module gives, for each end of a wall, the outside and inside end points, or none for a square end. A neighbor counts when its near end is the same outline corner (`pointsCoincide`), it is not parallel, and the bottom and the top at the corner agree within `LENGTH_TOLERANCE_MM`. Then each face line ends where it crosses the neighbor's line of the same side. The top of a moved end follows the top line of its own wall, and the bottom follows its bottom line. Where the two tops differ at a crossing, the higher wall keeps the part of its end face above the other one (for bottoms that differ, the lower wall keeps the part below). Leave the whole end face out only where the tops and the bottoms agree at both crossings. Apply it to the first and the last piece only.
- **Commits:** `test: expect two gable walls to meet in a mitered corner` / `fix: miter the gable walls that meet at the corner of a shed roof`
- [ ] RED, GREEN, BLUE

### Task 10: The back of a gutter lining stands clear of the house wall

- **Behavior:** decision 13.
- **Test file:** `engine/scene/roof-gutter-builder-back.test.ts` (new).
- **Implementer may touch:** `engine/scene/roof-gutter-inset.ts`, `engine/scene/roof-gutter-drawn-lines.ts` only if a drawn line stays behind.
- **Public signatures:** `buildRoofGutters(node, materials)` and `insetGutterParts(parts)` are unchanged.
- **RED cases:**
  1. A gutter as wide as the overhang, and one wider than it: every vertex of the back lining stands 1 mm out from the plate line, inside the trough.
  2. A gutter narrower than the overhang: the back stands 1 mm inside its line too.
  3. The lining has no crack: floor, sides, and ends share their edges (the check of `roof-gutter-builder-edge-lines.test.ts`), for each of its cases.
  4. The drawn top line of the back lies on the lining.
- **Sweeps and fixtures (same RED step):** `engine/scene/roof-gutter-builder.test.ts`, "stands each front side inside its trough, each back side on its line, and each floor level": the back now stands clear of its line. Run `roof-gutter-builder-edge-lines.test.ts` and `roof-gutter-builder-drawn-lines.test.ts`.
- **GREEN approach:** `sideLine` gives both kinds `LINING_INSET_MM`. Update the comments on the constant and on `insetGutterParts`.
- **Commits:** `test: expect the back of a gutter lining to stand clear of the wall` / `fix: move the back of a gutter lining off the plane of the house wall`
- [ ] RED, GREEN, BLUE

---

## After the cycles (coordinator)

- **Whole chain:** typecheck, lint, format:check, the full test run with `--testTimeout=30000`, build, `pnpm rgb:audit`.
- **Scene pictures.** Refresh darwin and linux only for what moves, after looking at each difference. Expected, not run: scenes with an eave that stops at a wall (`porch-roof-join`, `porch-wrap-around`, `porch-mansard`, `porch-mansard-wrap-around`, `canted-bay-roof`, `joined-roofs`, `every-roof-building`, `every-roof-building-rear`, `edge-courtyard-roof`), and `box-gutter-house` for the back of the lining. No fixture has a truncated eave or a shed with two gables at a corner. One added picture is worth it: a shed roof seen from its high corner.
- **Story pictures (linux):** the notice story that moves from the steps list to the deck fields, and the bay inspector if its layout moves.
- **Journeys:** none is new. Run `scene-place-porch-steps.spec.ts` and `roof-lines-in-the-plan.spec.ts`, which touch porches and roofs.
- **Issues:** #1298 and #1738 close with this work. #1637 stays open for the part below.
- **Spec check:** the specs were edited with this plan. If a cycle changes a behavior in review, change the spec and ADR-0323 with it.

## Left out

- **Raise the ground floor of a new project** (the other half of #1637). On a flat site the levels of the building should change and the ground stay at 0. Nothing is drawn below a raised ground floor except the floor band of its rooms, so the house would float. That needs a foundation, which is a new element with its own design.
- **A stack placed just past the snap radius of a corner of 90 degrees or more** can still reach into the next wall. An existing test asks for it at 90 degrees. Below 90 degrees the stack moves along its wall until it is clear, also past the snap radius (decision 10).
- **Porches that already store wrong roof edges** from an earlier arm keep them. A stored kind may be the user's choice, and the inspector can change it.

## Open questions and their defaults

1. A bow length out of reach: refuse it, or store the nearest bow? Default: refuse, as every other bay field does.
2. The soffit of a truncated eave: at the usual height, or raised to the roof edge? Default: the usual height, so that it runs on level into the next eave.
3. The deck notice on a porch without steps: show it? Default: yes, since the deck does not show at all in a new project.
4. An arm on a shed porch: reset the edges that the user did not change? Default: yes.
