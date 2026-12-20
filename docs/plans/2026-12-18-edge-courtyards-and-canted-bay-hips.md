# Plan: roof the house beside an edge courtyard, and draw a hip roof over a canted bay (#1658, #1659)

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads
> implementation source and the implementer never reads test source. One pull request, or two if
> the orchestrator splits it after cycle 3 (the #1658 cycles stand alone).

Branch `feat/roof-edge-courtyards-and-canted-bay-hips`, from `main` at e98dea8ab. Spec:
`docs/specs/2026-12-18-edge-courtyards-and-canted-bay-hips.md`, which amends sections 7.1 and 12.1
of `docs/specs/2026-12-04-roofs-and-porches.md`. Decision record: ADR-0286 (status proposed until
the owner answers its three open questions). Prior rulings: ADR-0277 (open rooms and the sliver
refusal), ADR-0274 (the Roof tool), ADR-0273 (tool feedback and keys), ADR-0269 (compass names),
ADR-0227 (an unavailable control gives its reason). Related: #1552 and #1592 (1.0, corner handles
and the kind of a selected edge), #1279 (mansard and gambrel, the parallel lane in core roof code).

## Goal

1. #1658: a story with a Courtyard or Light Well on its edge gets hip bodies over the house rooms
   only, and the yard and its garden walls stay open, whatever the garden wall thickness.
2. #1659: a user draws the roof of a canted bay with the tools (the Roof tool's new "Corners"
   shape, then the inspector's "Against a wall" checkbox) and gets a hip roof with three facets
   against the wall.

## What the code does today (read at e98dea8ab)

1. `storyCover(outerPolygons, values, openAreas = [])` in `core/roof/cover-story.ts` (174 lines)
   filters `openAreas` (clear polygons) with `isRealFace`. If any remain it runs `rightAngleCover`:
   `maximalRectangles(outerPolygons, OUTLINE_TOLERANCE_MM, openAreas)`, then `slanted-side` on an
   empty result, `separate-outlines` unless `isOneOverlappingGroup`, `short-side` on a short union
   side or `hasSliverBody`, then `acceptedRoofOn` for each rectangle (`roof-rule`). It cannot tell
   which outer polygons belong to open rooms.
2. `floorStoryCover(project, floorId)` in `core/roof/floor-story-cover.ts` (28 lines) passes every
   room's `outerPolygon` and the `clearPolygon` of each room with `openToSky === true`.
3. Rooms that share a wall meet at its center line, so the band of a shared court wall from the
   center line to the court face lies only in the court room's outer polygon (ADR-0277,
   decision 5).
4. The edge-court tests that pin today's behavior are in `core/roof/cover-story-open-areas.test.ts`
   (describe "with a court on the edge of the story, walled by strips of one width": strips of
   300 mm give bodies, 299 mm give `short-side`) and in
   `core/roof/floor-story-cover-open-rooms.test.ts` (a house 0..8000 by 0..6000 with a yard to
   y = 10000, record purpose `courtyard`, expects `{ refusal: 'short-side' }`). The issue names
   `core/roof/cover-story.test.ts`, which holds no edge-court test.
5. `acceptedRoofOn(corners, values)` in `core/roof/roof-on-corners.ts` builds a roof with every edge
   an eave and returns it wound counterclockwise, or undefined. It is not exported from
   `core/index.ts`. `checkedRoof` needs a strictly convex loop and at least one eave.
6. The Roof tool (`editor/elements/roof/`): `use-roof-tool.ts` (186 lines) places a rectangle on
   the second corner; `roof-corners.ts` holds the first corner; `use-roof-tool-keys.ts` handles
   Escape, Enter, and arrows; `roof-tool-options.tsx` holds "Cover this story";
   `roof-tool-messages.ts` holds the sentences. `ToolEntry` has `Options` and `usePointerHandlers`
   but no provider; shared tool state lives in providers in `editor/shell/shell-providers.tsx`
   (`OpeningToolProvider`, `FurniturePlacementProvider`).
7. `setRoofEdgeKinds(floorId, roofId, kinds)` exists and runs `checkedRoof`, so a roof with no eave
   is refused by the handler. `roofEdgeFacing(roof, edgeId, northBearing)` names a side.
8. `editor/elements/roof/every-roof-building-tools.test.tsx` builds the every-roof test building
   with the tools, but filters out the bay roof (`isBayRoof`) and dispatches the wing roof's
   abutting edge by hand.

## Global constraints

- Each cycle is one `test:` commit with the failing tests, one `feat:` commit that touches no test
  file, then one `refactor:` commit, or an empty `refactor:` marker when the review finds nothing.
  `test(e2e):` and `docs:` commits stand outside the cycle.
- ESLint: functions at most 40 lines, files at most 300 lines, at most 3 parameters, no magic
  numbers except -1, 0, 1, 2, 100 outside tests, stories, and registries.
- No schema change, no migration, no new command.
- A RED that changes a public signature retrofits every test that calls it in the same commit.
- Test buildings are invented. Walls 200 mm thick unless the cycle says otherwise. Victorian
  starting values: pitch 0.75, overhang 400.
- US English. No em-dashes. No internal shorthand. No other product names.
- Node 22 first on `PATH` (`/Users/dan/.nvm/versions/node/v22.22.3/bin`). Never `git stash`.
- Merge sequencing with the mansard lane (#1279): see "Roof files this plan touches".

## Decisions this plan makes

1. **Open rooms travel with both polygons.** `storyCover` takes covered outer polygons plus
   `OpenRoomArea` values, so it knows which part of the region roofs a covered room.
2. **Garden-wall rectangles are dropped, not narrowed.** A rectangle is dropped when its own part
   has no area inside the covered rooms; it is never trimmed. Inner courts are unchanged.
3. **Corners is a second shape of the same tool,** not a new tool, so the chip, cursor, keys, and
   feedback stay one tool's.
4. **Abutting is set in the inspector,** by an "Against a wall" checkbox for each side.
5. **No new scene baseline for #1659.** The `canted-bay-roof` and `every-roof-building` scenes
   already show the result; cycle 10 proves the tools build the same roof as those fixtures.

## Cycles

| #   | Issue | Layer        | Behavior (one sentence)                                                                                                         |
| --- | ----- | ------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| 1   | #1658 | core         | A story with an open room on its edge gets hip bodies over the covered rooms only, and its garden walls stay bare.              |
| 2   | #1658 | bridge, app  | The scene harness has an edge-courtyard house whose only roof is the cover of its house rooms.                                  |
| 3   | #1658 | e2e baseline | The edge-courtyard house is pinned to darwin and Linux scene baselines.                                                         |
| 4   | #1659 | core         | Convex corners in either winding give a hip roof with every edge an eave, with repeated and in-line corners dropped.            |
| 5   | #1659 | core         | Corners that are too few or turn inward are refused with their reason, and a roof the rules refuse is refused as `roof-rule`.   |
| 6   | #1659 | editor       | The Roof tool's options offer the shape "Rectangle" or "Corners", and the choice lasts while the session does.                  |
| 7   | #1659 | editor       | In Corners, presses set corners, and a press on the first or the last corner places a hip roof on the outline and selects it.   |
| 8   | #1659 | editor       | In Corners, Enter sets a corner, Enter again closes the outline, Backspace removes the last corner, and Escape clears them.     |
| 9   | #1659 | editor       | In Corners, an outline that is too short, turns inward, is hidden by roofs, or breaks a roof rule is refused with its notice.   |
| 10  | #1659 | editor       | The roof inspector's "Against a wall" checkboxes set a side abutting or back to eave, and the only eave left cannot be checked. |
| 11  | #1659 | stories      | Stories cover the Corners shape option and the "Against a wall" control, with their visual baselines.                           |
| 12  | #1659 | e2e journey  | A user draws a canted bay roof by its corners and sets its back side against the wall.                                          |

### Cycle 1: an edge courtyard leaves its garden walls bare (#1658, core)

**Behavior.** A story with an open room on its edge gets hip bodies over the covered rooms only,
and its garden walls stay bare, whatever their thickness.

**Test files.** `core/roof/cover-story-open-areas.test.ts` (retrofit and new cases) and
`core/roof/floor-story-cover-open-rooms.test.ts` (flip the edge test, add a thick-wall case). Both
change in the one `test:` commit: the floor test would pass on its own once the GREEN migrates the
caller, so it cannot be a later RED.

**Implementation files.** `core/roof/cover-story.ts`, new `core/roof/cover-story-open-rooms.ts`
(the drop rule, so `cover-story.ts` stays under 300 lines), `core/roof/floor-story-cover.ts`,
`core/index.ts`. The implementer may also add a helper to `core/geometry/` if polygon-area overlap
needs one (`subtractConvexPolygons` and `convexParts` already exist).

**Public signatures the tests use** (from `core/index.ts`):

```ts
export interface OpenRoomArea {
  readonly outerPolygon: readonly Point[]
  readonly clearPolygon: readonly Point[]
}
export function storyCover(
  coveredOuterPolygons: readonly (readonly Point[])[],
  values: RoofStartingValues,
  openRooms?: readonly OpenRoomArea[],
): StoryCover
export function coverStoryRoofs(
  coveredOuterPolygons: readonly (readonly Point[])[],
  values: RoofStartingValues,
  openRooms?: readonly OpenRoomArea[],
): Roof[]
export function floorStoryCover(
  project: Project,
  floorId: string,
): StoryCover<FloorStoryCoverRefusal>
```

**RED, retrofit.** Every call in `cover-story-open-areas.test.ts` that passes open areas moves the
open room's outer polygon out of the first argument and passes `{ outerPolygon, clearPolygon }`
instead. Example: `storyCover([RING_ROOM, COURT_OUTER], values, [COURT_CLEAR])` becomes
`storyCover([RING_ROOM], values, [{ outerPolygon: COURT_OUTER, clearPolygon: COURT_CLEAR }])`.
Every existing expectation outside the edge-court describe stays as it is.

**RED, cases that fail today.**

1. Edge court, with the file's existing fixtures: house (-100,-100)-(8100,6100) covered, yard
   outer (-100,5900)-(8100,10100) open, yard clear `courtWithStrips(w)` =
   (-100+w,6100)-(8100-w,10100-w). For w = 300 expect exactly one roof whose corners are the axis
   rectangle (-100,-100)-(8100,6100), every edge an eave. Today this gives thin bodies.
2. The same for w = 299 (today `short-side`) and w = 600 (today thin bodies): the same one roof.
3. A court held on three sides by wings of the house (a U-shaped house of three covered rectangles
   around a court open to the north, closed by one garden wall 200 mm thick): bodies over the
   three wings only. No roof point lies north of the wings' north faces, and no roof covers the
   garden wall strip.
4. Every room open: `storyCover([], values, [yard])` gives `{ refusal: 'no-rooms' }`.
5. Unchanged by the rule (keep as passing guards in the same file): the ring of four bars around
   an inner court, the narrow connector room refusal (`short-side`), and the offset rooms.
6. Floor level, in `floor-story-cover-open-rooms.test.ts`: the existing edge test (house walls
   `house-0..3`, yard walls `yard-west`, `yard-north`, `yard-east`, record purpose `courtyard` over
   `['yard-west', 'yard-north', 'yard-east', 'house-2']`) now expects one roof with corners
   (-100,-100), (8100,-100), (8100,6100), (-100,6100). Add a copy whose yard walls are 400 mm thick
   with the same expectation.

**GREEN notes for the implementer.** Rectangles over covered plus open outer polygons, with the
open clear polygons as holes. Drop, one at a time with the narrowest first, any rectangle whose
part not covered by the other kept rectangles has no area (above `OUTLINE_TOLERANCE_MM` squared
times its perimeter, or a similar tolerance) inside the union of the covered outer polygons. Then
the existing group, short-side, sliver, and roof-rule checks. Treat an open room whose clear
polygon is degenerate as covered. No covered polygon gives `no-rooms` before anything else.
`floorStoryCover` passes the rooms that are not open as covered and the open rooms as
`OpenRoomArea`. Do not change the hull path.

### Cycle 2: the scene harness has an edge-courtyard house (#1658, bridge and app)

**Behavior.** The scene harness has an edge-courtyard house whose only roof is the cover of its
house rooms.

**Test files.** New `bridge/react/edge-courtyard-harness-fixtures.test.ts`;
`app/harness-environment.test.ts` (the key list gains `edge-courtyard-roof`).

**Implementation files.** New `bridge/react/edge-courtyard-harness-fixtures.ts`,
`bridge/react/harness-fixtures.ts`, `app/harness-environment.ts` (key list and its doc comment).

**Public signatures the tests use.** `HARNESS_FIXTURES['edge-courtyard-roof']: SceneGraph` and
`HARNESS_GEOMETRY_SCENE_KEYS` (existing). The fixture file exports
`EDGE_COURTYARD_HARNESS_FIXTURES`, spread into `HARNESS_FIXTURES` as the canted bay one is.

**Fixture.** One-story invented house, floor `ground`, ceiling 2700, walls 200 mm on center lines:
house 0..8000 by 0..6000, yard behind it to y = 10000 with walls `yard-west`, `yard-north`,
`yard-east`, one room record with purpose `courtyard` over the yard, a site grade a little below the
floor. Its roofs are `floorStoryCover(project, 'ground')` with Victorian values, so the scene shows
the cover's real output. Expectations: one roof node; its outline corners are the axis rectangle
(-100,-100)-(8100,6100); no roof plane corner lies inside the yard's clear polygon; the yard room
node carries `openToSky`.

### Cycle 3: the edge-courtyard house is pinned to baselines (#1658, `test(e2e):`)

Outside the cycle. Same steps as cycle 3 of `docs/plans/2026-12-17-canted-bay-roof.md`.

1. Add to `e2e/tests/scene-visual-regression.spec.ts`:
   `test('renders a house roofed beside a walled yard whose garden walls stay bare to a stable canvas', ...)`
   calling `captureShell(page, '&scene=edge-courtyard-roof', 'scene-edge-courtyard-roof-webgl.png')`.
2. Render the darwin baseline with the sandbox off from a fresh build on its own port, look at
   it (hip roof over the house, eave on the yard side, bare garden walls), then run the whole spec
   once without `--update-snapshots`.
3. Commit `test(e2e): pin the edge courtyard house scene to a baseline`.
4. After the first push: `refresh-scene-baselines.yml` on the branch, commit only
   `scene-edge-courtyard-roof-webgl-scene-webgl-linux.png` after looking at it:
   `test(e2e): add the Linux baseline for the edge courtyard house scene`.

### Cycle 4: convex corners give a hip roof (#1659, core)

**Behavior.** Convex corners in either winding give a hip roof with every edge an eave, with
repeated and in-line corners dropped.

**Test file.** New `core/roof/outline-roof.test.ts`.

**Implementation files.** New `core/roof/outline-roof.ts`, `core/index.ts`.

**Public signatures the tests use:**

```ts
export type OutlineRoofRefusal = 'too-few-corners' | 'turns-inward' | 'roof-rule'
export type OutlineRoof = { readonly roof: Roof } | { readonly refusal: OutlineRoofRefusal }
export function outlineRoof(corners: readonly Point[], values: RoofStartingValues): OutlineRoof
```

**Cases.** The canted bay trapezoid of `bridge/react/canted-bay-harness-fixtures.ts` drawn on the
outer faces, (1800,-100), (2400,-700), (3600,-700), (4200,-100), counterclockwise and clockwise:
a roof with four edges, every one `eave`, pitch and overhang from the values, wound
counterclockwise. A triangle. The trapezoid with its first corner repeated at the end and with a
corner in the middle of its front side: the same four corners.

### Cycle 5: corners that are too few or turn inward are refused (#1659, core)

**Behavior.** Corners that are too few or turn inward are refused with their reason, and a roof
the rules refuse is refused as `roof-rule`.

**Test file.** `core/roof/outline-roof.test.ts` (new describe).

**Implementation files.** `core/roof/outline-roof.ts`.

**Signatures.** As cycle 4.

**Cases.** Two corners; three corners of which one repeats; four in-line corners: all
`too-few-corners`. An L of six corners and a bow tie of four: `turns-inward`. A rectangle 40 mm
deep (no roof face) and a rectangle beyond the supported extent: `roof-rule`.

### Cycle 6: the shape choice (#1659, editor)

**Behavior.** The Roof tool's options offer the shape "Rectangle" or "Corners", and the choice
lasts while the session does.

**Test file.** `editor/elements/roof/roof-tool-options.test.tsx`.

**Implementation files.** `editor/elements/roof/roof-tool-options.tsx`, new
`editor/elements/roof/roof-tool-shape.tsx` (context and provider),
`editor/shell/shell-providers.tsx` (one provider added). If the owner chooses a generic tool-settings store instead (ADR-0286, open
question 3), stop and replan this cycle.

**Public signatures and DOM the tests use.**

```ts
export type RoofToolShape = 'rectangle' | 'corners'
export function RoofToolShapeProvider(props: { children: ReactNode }): JSX.Element
export function useRoofToolShape(): {
  readonly shape: RoofToolShape
  setShape(shape: RoofToolShape): void
}
```

A radio group with the accessible name "Shape" and radios "Rectangle" (checked by default) and
"Corners". Cases: the default; choosing Corners checks it; switching to Select and back to the
Roof tool keeps Corners (through `mountRoofTool` and `armRoofTool` from
`roof-tool-test-support.tsx`, which mount the shell providers). The retrofit: if
`roof-tool-options.stories.tsx` or other stories render `RoofToolOptions` bare, they need the
provider (stories are not test files, but the test author owns them in cycle 11; the implementer
may give the hook a safe default outside a provider instead, with `rectangle`).

### Cycle 7: Corners by the pointer (#1659, editor)

**Behavior.** In Corners, presses set corners, and a press on the first or the last corner places
a hip roof on the outline and selects it.

**Test file.** New `editor/elements/roof/roof-tool-corners-pointer.test.tsx`.

**Implementation files.** `editor/elements/roof/use-roof-tool.ts`,
`editor/elements/roof/roof-corners.ts`, new `editor/elements/roof/roof-outline-corners.ts` (the
corner list, close test, and preview outline), new `editor/elements/roof/use-roof-outline-tool.ts`
if `use-roof-tool.ts` would pass 300 lines, `editor/elements/roof/roof-tool-messages.ts`.

**Public surface.** `mountRoofTool({ walls: cantedBayWalls() })`, `armRoofTool`, the `PlanProbe`
and `planPointer` helpers of `roof-tool-plan-test-support.ts`, `liveRegionText`, the session's
project, and the shape radio from cycle 6. Sentences: "Roof corner set", "Roof corner set on a wall
face", "Roof placed".

**Cases.** Snapping on, Corners chosen: four presses at the bay's outer corners show a preview
outline through them to the pointer; a fifth press on the first corner places one roof whose
corners are the four pressed points and every edge an eave; the roof is selected, "Roof placed" is
announced, and the tool stays armed with no corners. The same with the last press repeated instead
of the first. Snapping off: a press within the snap radius of the first corner still closes.
Choosing Rectangle while corners are set clears them. Rectangle mode still places on the second
press (existing tests keep passing unchanged).

### Cycle 8: Corners from the keyboard (#1659, editor)

**Behavior.** In Corners, Enter sets a corner, Enter again closes the outline, Backspace removes the
last corner, and Escape clears them.

**Test file.** New `editor/elements/roof/roof-tool-corners-keyboard.test.tsx`.

**Implementation files.** `editor/elements/roof/use-roof-tool-keys.ts`,
`editor/elements/roof/roof-outline-corners.ts`, `editor/elements/roof/use-roof-outline-tool.ts`
(or `use-roof-tool.ts`), `editor/elements/roof/roof-tool-messages.ts`.

**Public surface.** As cycle 7, plus `pressEscape`. New sentence: "Roof corner removed". Existing:
"Roof corner cleared", "Candidate at x, y".

**Cases.** Arrows and Enter set three corners of a triangle; Enter again without moving places the
roof. Backspace after two corners leaves one and announces "Roof corner removed"; Backspace with no
corners is not claimed (it reaches the shell). Escape with corners clears them and is claimed;
Escape with none is not claimed. Keys typed in a field are left alone (the `keyBelongsElsewhere`
guard).

### Cycle 9: Corners refusals (#1659, editor)

**Behavior.** In Corners, an outline that is too short, turns inward, is hidden by roofs, or breaks
a roof rule is refused with its notice, and the corners stay.

**Test file.** New `editor/elements/roof/roof-tool-corners-refusals.test.tsx`.

**Implementation files.** `editor/elements/roof/use-roof-tool.ts` or
`editor/elements/roof/use-roof-outline-tool.ts`, `editor/elements/roof/roof-tool-messages.ts`,
`editor/elements/roof/roof-covered-on-floor.ts` if it needs an outline form.

**Public surface.** `planNotice()` and the helpers above. Sentences: "A roof needs at least three
corners", "A roof outline cannot turn inward", "A roof already covers that outline", "No roof fits
that outline".

**Cases.** Two corners then a press on the first: first notice, no roof, two corners kept. An L of
six corners closed: second notice. A triangle inside an existing roof: third notice. A thin
triangle with no roof face: fourth notice. After each refusal, Escape clears and the next outline
places normally.

### Cycle 10: "Against a wall" in the inspector (#1659, editor)

**Behavior.** The roof inspector's "Against a wall" checkboxes set a side abutting or back to eave,
and the only eave left cannot be checked.

**Test files.** New `editor/elements/roof/roof-inspector-wall-sides.test.tsx`, and the retrofit of
`editor/elements/roof/every-roof-building-tools.test.tsx`: draw the bay roof with Corners
(its four outer-face corners from the fixture), check its back side, check the wing roof's west
side through the control instead of dispatching `setRoofEdgeKinds`, and drop the `isBayRoof`
filter, so "builds roofs on every floor equal to the fixture roofs" includes the bay.

**Implementation files.** New `editor/elements/roof/roof-wall-sides.tsx`,
`editor/elements/roof/roof-inspector.tsx` (one element added after `RoofShapeControls`; nothing
else, because the mansard lane adds form buttons in that file).

**Public surface.** The inspector mounted as in `roof-inspector.test.tsx`. A group with the
accessible name "Against a wall"; one checkbox per side, named "<Compass> side" from
`roofEdgeFacing` with `project.site?.northBearing ?? 0`, numbered "North side 1", "North side 2"
when two sides share a point. The unavailable checkbox has `aria-disabled="true"`, stays in the tab
order, and its description is "A roof needs at least one eave".

**Cases.** A selected bay roof with four eaves lists "North side", "Southwest side", "South side",
"Southeast side" (or the actual compass names of its sides) unchecked; checking "North side"
dispatches one command, makes that edge `abutting`, and one undo restores it; the form picker then
shows Hip. Unchecking returns `eave`. A shed roof with one eave and three abutting sides: the eave's
checkbox is unavailable with its reason, and pressing it dispatches nothing.

### Cycle 11: stories and their baselines (#1659, `test:`)

Outside the red, green, blue sequence, as `test:` commits like
`test: add a story for the roof gable-end wall notices`.

1. `editor/elements/roof/roof-tool-options.stories.tsx`: a story with Corners chosen.
2. New `editor/elements/roof/roof-wall-sides.stories.tsx`: the bay roof with its back side
   checked, and a shed roof whose only eave is unavailable.
3. Story visual baselines come from CI (the story baseline refresh), after the push; look at each
   before committing it. Update the story-coverage allowlist only if the gate asks.

### Cycle 12: the canted bay journey (#1659, `test(e2e):`)

Outside the cycle.

1. New journey in `e2e/tests/journeys/draw-a-roof.spec.ts` (or a sibling file
   `draw-a-canted-bay-roof.spec.ts` if the first passes 300 lines):
   `test('draws a hip roof over a canted bay by its corners and sets its back side against the wall', ...)`.
   Steps: open a project with a canted bay ground floor (build it with the wall tool or the e2e
   seed the roof journey uses), arm the Roof tool, choose Corners, press the four corners and the
   first again, check "Against a wall" for the back side in the inspector, and assert three eave
   planes in the roof's accessible proxy or its inspector form "Hip". Wait on conditions, never on
   time.
2. Add the journey to `e2e/journey-coverage.json` with id `draw-a-canted-bay-roof`, the same title,
   status `required`; run `pnpm integration:audit`.
3. Build fresh and run it on its own port before committing. CI runs all of `e2e/tests`.

## Roof files this plan touches (for sequencing with #1279)

| File                                                             | Cycles | Overlap risk with the mansard lane                      |
| ---------------------------------------------------------------- | ------ | ------------------------------------------------------- |
| `core/roof/cover-story.ts`                                       | 1      | low (cover makes hip bodies only)                       |
| `core/roof/cover-story-open-rooms.ts` (new)                      | 1      | none                                                    |
| `core/roof/floor-story-cover.ts`                                 | 1      | low                                                     |
| `core/roof/outline-roof.ts` (new)                                | 4, 5   | none                                                    |
| `core/index.ts`                                                  | 1, 4   | medium (export lines near the roof block; text merge)   |
| `core/roof/cover-story-open-areas.test.ts`                       | 1      | none                                                    |
| `core/roof/floor-story-cover-open-rooms.test.ts`                 | 1      | none                                                    |
| `core/roof/outline-roof.test.ts` (new)                           | 4, 5   | none                                                    |
| `editor/elements/roof/roof-inspector.tsx`                        | 10     | high (the mansard lane adds form buttons here)          |
| `editor/elements/roof/roof-wall-sides.tsx` (new)                 | 10     | none                                                    |
| `editor/elements/roof/every-roof-building-tools.test.tsx`        | 10     | medium if the mansard lane adds a mansard to that house |
| `editor/elements/roof/` tool files                               | 6 to 9 | none expected                                           |
| `editor/shell/shell-providers.tsx`                               | 6      | none expected                                           |
| `bridge/react/harness-fixtures.ts`, `app/harness-environment.ts` | 2      | medium if the mansard lane adds a scene (list merge)    |
| `e2e/tests/scene-visual-regression.spec.ts`                      | 3      | medium (same reason)                                    |

Not touched: `core/model/roof.ts`, `core/roof/roof-form.ts`, `roof-faces.ts`, `roof-body.ts`,
`roof-geometry.ts`, `roof-rules.ts`, `roof-on-corners.ts`, `core/commands/handlers/roof-*`,
schemas. Suggested order: cycles 1 to 5 can merge before or after the mansard lane; land cycle 10
after the mansard lane's inspector change, or rebase that one line.

## Review focus

1. **Coverage kept by the drop rule.** Every point of a covered room that a rectangle covered still
   has one after the drops. Pinned by the inner-court guards and the U-shaped house.
2. **The shared wall's yard half.** The house body must reach the yard face (y = 6100), not stop at
   the center line. Pinned in cycle 1 and cycle 2.
3. **A degenerate open room.** Treated as covered; the existing degenerate test in the open-areas
   file keeps passing.
4. **Winding.** `outlineRoof` returns counterclockwise for clockwise corners (cycle 4).
5. **Closing the outline with snapping off** (cycle 7), and Backspace not swallowed when there is
   nothing to remove (cycle 8).
6. **The last eave.** The handler already refuses a roof with no eave; the control must not even
   dispatch (cycle 10).

## Done when

| Issue | Statement                                                                        | Proved by                 |
| ----- | -------------------------------------------------------------------------------- | ------------------------- |
| #1658 | A story with a Courtyard room on its edge gets bodies over the house rooms only  | Cycle 1, scene cycles 2-3 |
| #1658 | A test pins the case that #1602 refused                                          | Cycle 1 (both test files) |
| #1659 | A user can draw a canted bay roof with the tools and gets three facets on a wall | Cycles 7, 10, 12          |

## Gate

```sh
pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build
pnpm rgb:audit && pnpm integration:audit
```

The orchestrating session runs `pnpm green:proof --commit HEAD` in the background after each GREEN
(ADR-0225). Before landing, `/clean-code-review` and `/review`. ADR-0286 moves from proposed to
current, with the owner's answers, in a `docs:` commit before the PR opens.

## Records

- Spec `docs/specs/2026-12-18-edge-courtyards-and-canted-bay-hips.md`; sections 7.1 and 12.1 of the
  roofs and porches spec; ADR-0286; dated notes in ADR-0274 and ADR-0277. All in this branch's
  first `docs:` commit.
- After cycle 10, refresh ADR-0286's `sourceFiles` with the real file names.

## Not in this plan

- Setting a side abutting by itself when it is drawn along a wall that rises above the roof
  (ADR-0286, open question 1). Recommend a follow-up issue in `1.0`.
- Lower garden walls (a height for each wall); section 16 of the roofs and porches spec.
- Corner and edge handles (#1552) and the kind of a selected edge (#1592).
