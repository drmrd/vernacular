# Plan: roof the house beside an edge courtyard, and draw a hip roof over a canted bay (#1658, #1659)

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads
> implementation source and the implementer never reads test source. One pull request, or two when
> it is split after cycle 3 (the #1658 cycles stand alone).

Branch `feat/roof-edge-courtyards-and-canted-bay-hips`, from `main` at e98dea8ab. Spec:
`docs/specs/2026-12-18-edge-courtyards-and-canted-bay-hips.md`, which amends sections 7.1 and 12.1
of `docs/specs/2026-12-04-roofs-and-porches.md`. Decision record: ADR-0286 (current; the owner
ruled on 2026-12-18: automatic abutting in this plan, checkboxes, a roof tool provider). Prior rulings: ADR-0277 (open rooms and the sliver
refusal), ADR-0274 (the Roof tool), ADR-0273 (tool feedback and keys), ADR-0269 (compass names),
ADR-0227 (an unavailable control gives its reason). Related: #1552 and #1592 (1.0, corner handles
and the kind of a selected edge), #1279 (mansard and gambrel roofs, which change the same core roof code).

## Goal

1. #1658: a story with a Courtyard or Light Well on its edge gets hip bodies over the house rooms
   only, and the yard and its garden walls stay open, whatever the garden wall thickness.
2. #1659: a user draws the roof of a canted bay with the Roof tool's new "Corners" shape and gets
   a hip roof with three facets whose back side goes against the wall by itself, because the wall
   rises above the roof. The inspector's "Against a wall" checkboxes override the kinds.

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
   the second corner; `editor/plan/outline-corners.ts` holds the corners; `editor/plan/use-corner-tool-keys.ts` handles
   Escape, Enter, and arrows; `roof-tool-options.tsx` holds "Cover this story";
   `roof-tool-messages.ts` holds the sentences. `ToolEntry` has `Options` and `usePointerHandlers`
   but no provider; shared tool state lives in providers in `editor/shell/shell-providers.tsx`
   (`OpeningToolProvider`, `FurniturePlacementProvider`).
7. `setRoofEdgeKinds(floorId, roofId, kinds)` exists and runs `checkedRoof`, so a roof with no eave
   is refused by the handler. `roofEdgeFacing(roof, edgeId, northBearing)` names a side.
8. `editor/elements/roof/every-roof-building-tools.test.tsx` builds the every-roof test building
   with the tools, but filters out the bay roof (`isBayRoof`) and dispatches the wing roof's
   abutting edge by hand.
9. Walls carry no height of their own: `wallHeight(node)` in `core/scene/wall-height.ts` reads the
   scene node, whose height is the host floor's `defaultCeilingHeight`. A roof's `plateHeight` is
   measured from its host floor and defaults to the same ceiling height. `Floor.elevation` places
   a floor. The test support's upper floor (`mountRoofTool({ upperFloor: true })`) has no walls,
   so the existing Roof tool tests see no wall above a roof.
10. Placement points: `placeRoof` in `use-roof-tool.ts` (line 164, `addRoofs(targetFloorId,
[roof])`) and `coverStory` in `roof-tool-options.tsx` (line 22, `addRoofs(floorId,
cover.roofs)`). `ROOF_PLACED_SENTENCE` is in `roof-tool-messages.ts`.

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
- Merge sequencing with the mansard and gambrel work (#1279): see "Roof files this plan touches".

## Decisions this plan makes

1. **Open rooms travel with both polygons.** `storyCover` takes covered outer polygons plus
   `OpenRoomArea` values, so it knows which part of the region roofs a covered room.
2. **Garden-wall rectangles are dropped, not narrowed.** A rectangle is dropped when its own part
   has no area inside the covered rooms; it is never trimmed. Inner courts are unchanged.
3. **Corners is a second shape of the same tool,** not a new tool, so the chip, cursor, keys, and
   feedback stay one tool's.
4. **Abutting is set by the tool at placement, and the inspector overrides it.** A core query
   finds the sides that run along a wall rising above the roof; every placement (Rectangle,
   Corners, Cover this story) applies it inside the one `addRoofs` command. The rule runs at
   placement only (no stored flag, no schema change). The "Against a wall" checkboxes change any
   side afterward.
5. **No new scene baseline for #1659.** The `canted-bay-roof` and `every-roof-building` scenes
   already show the result; cycle 12 proves the tools build the same roofs as those fixtures with
   no side set by hand.

## Cycles

| #   | Issue | Layer        | Behavior (one sentence)                                                                                                       |
| --- | ----- | ------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| 1   | #1658 | core         | A story with an open room on its edge gets hip bodies over the covered rooms only, and its garden walls stay bare.            |
| 2   | #1658 | bridge, app  | The scene harness has an edge-courtyard house whose only roof is the cover of its house rooms.                                |
| 3   | #1658 | e2e baseline | The edge-courtyard house is pinned to darwin and Linux scene baselines.                                                       |
| 4   | #1659 | core         | Convex corners in either winding give a hip roof with every edge an eave, with repeated and in-line corners dropped.          |
| 5   | #1659 | core         | Corners that are too few or turn inward are refused with their reason, and a roof the rules refuse is refused as `roof-rule`. |
| 6   | #1659 | editor       | The Roof tool's options offer the shape "Rectangle" or "Corners", and the choice lasts while the session does.                |
| 7   | #1659 | editor       | In Corners, presses set corners, and a press on the first or the last corner places a hip roof on the outline and selects it. |
| 8   | #1659 | editor       | In Corners, Enter sets a corner, Enter again closes the outline, Backspace removes the last corner, and Escape clears them.   |
| 9   | #1659 | editor       | In Corners, an outline that is too short, turns inward, is hidden by roofs, or breaks a roof rule is refused with its notice. |
| 10  | #1659 | core         | The sides of a roof that run along the face of a wall rising above the roof are found, from corner to corner.                 |
| 11  | #1659 | core         | Those sides become abutting, unless that would leave no eave or the roof rules refuse the roof.                               |
| 12  | #1659 | editor       | Every way of placing a roof sets the sides along a taller wall against it, in one undo step, and says how many.               |
| 13  | #1659 | editor       | The roof inspector's "Against a wall" checkboxes override a side's kind, and the only eave left cannot be checked.            |
| 14  | #1659 | stories      | Stories cover the Corners shape option and the "Against a wall" control, with their visual baselines.                         |
| 15  | #1659 | e2e journey  | A user draws a canted bay roof by its corners, its back side goes against the wall by itself, and the checkbox can undo that. |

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

Two more cases, from the cycle 4 review. An outline that doubles back, such as the trapezoid
with a corner drawn past the front side and clicked back, (1800,-100), (2400,-700), (3600,-700),
(3000,-700), (4200,-100), is `turns-inward`. The in-line filter of cycle 4 drops a corner that
lies on the infinite line through its neighbors, so it would silently drop the doubled-back
corner and return a lopsided roof. Fix the filter in this cycle: drop an in-line corner only
when it lies between its neighbors, that is `dot(corner minus before, after minus corner) > 0`;
a corner that is not between them must stay so the convexity check refuses it. A zero-area
outline (three or more corners on one line, or a list that repeats a single point) is also
refused; this kills the surviving mutant `polygonArea(corners) <= 0` at
`core/roof/outline-roof.ts:32`.

### Cycle 6: the shape choice (#1659, editor)

**Behavior.** The Roof tool's options offer the shape "Rectangle" or "Corners", and the choice
lasts while the session does.

**Test file.** `editor/elements/roof/roof-tool-options.test.tsx`.

**Implementation files.** `editor/elements/roof/roof-tool-options.tsx`, new
`editor/elements/roof/roof-tool-shape-provider.tsx` (context and provider),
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
`editor/plan/outline-corners.ts`, new `editor/elements/roof/roof-outline-corners.ts` (the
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
of the first. Snapping off: a press within the snap radius of the first corner still closes. A press
within the radius of both the first and the last corner closes on the nearer one.
Choosing Rectangle while corners are set clears them. Rectangle mode still places on the second
press (existing tests keep passing unchanged).

### Cycle 8: Corners from the keyboard (#1659, editor)

**Behavior.** In Corners, Enter sets a corner, Enter again closes the outline, Backspace removes the
last corner, and Escape clears them.

**Test file.** New `editor/elements/roof/roof-tool-corners-keyboard.test.tsx`.

**Implementation files.** `editor/plan/use-corner-tool-keys.ts`,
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

### Cycle 10: the sides along a taller wall (#1659, core)

**Behavior.** The sides of a roof that run along the face of a wall rising above the roof are
found, from corner to corner.

**Test file.** New `core/roof/sides-against-walls.test.ts`.

**Implementation files.** New `core/roof/sides-against-walls.ts`, `core/index.ts`. The implementer
may read wall faces from `core/topology/` and heights from `core/scene/wall-height.ts` or the
floor, but must not change either.

**Public signature the tests use** (from `core/index.ts`):

```ts
/** The ids of the roof's edges that run along a wall rising above the roof, in outline order. */
export function sidesAgainstWalls(project: Project, floorId: string, roof: Roof): string[]
```

**The rule (spec 4.1).** A side passes when walls of the host floor, or of the floors at the lowest
elevation above it that has a wall reaching above the plate line, each with its top (floor
elevation plus wall height) above the plate line (host elevation plus
`roof.plateHeight ?? defaultCeilingHeight`), have a face parallel to the side and
within `OUTLINE_TOLERANCE_MM` of it, stand outside the outline beyond the side, and together run
the side from corner to corner within that tolerance.

**Cases** (invented buildings, walls 200 mm, stories 3000 mm with ceilings 2700 mm):

1. A two-story block 0..8000 by 0..6000 on center lines 100 mm inside the outer faces, the same
   walls on both floors, and a ground-floor roof over a bay in front: corners (400,0), (1000,-600),
   (2200,-600), (2800,0). Only the back edge (along y = 0) passes.
2. The same bay roof on a one-story block: nothing passes (the ground wall's top equals the plate).
3. The same with the roof's `plateHeight` lowered to 2000: the back edge passes (the host floor's
   wall stands above it).
4. A roof over the whole block on the ground floor under the upper story: nothing passes (the
   walls stand over the outline, not beyond it).
5. A wing roof east of the block, corners (8000,0), (12000,0), (12000,4000), (8000,4000): the west
   edge passes; a wing roof (8000,0)-(12000,7000) that runs past the block's north face: nothing
   passes (the wall covers part of the side).
6. Two upper walls end to end along one side (the east face split at y = 3000): the side passes.
7. The bay's back corners at y = 1 pass; at y = 2 nothing passes.
8. A wall on a floor below the host floor never counts.
9. A wall on a floor above the lowest one that has a wall above the plate line never counts: when
   the floor above is set back and only the floor above that has a wall beside the roof, nothing
   passes; when the floor above has a wall along part of a side and the floor above that the rest,
   nothing passes. The walls of every floor at the lowest such elevation count, end to end.
10. The result follows outline order for a roof whose every side passes (a small roof in a court
    ringed by upper walls): all four ids.

### Cycle 11: set those sides against the wall (#1659, core)

**Behavior.** Those sides become abutting, unless that would leave no eave or the roof rules
refuse the roof.

**Test file.** `core/roof/sides-against-walls.test.ts` (new describe).

**Implementation files.** `core/roof/sides-against-walls.ts`, `core/index.ts`.

**Public signature:**

```ts
/** The roof with every side along a taller wall set to `abutting`, or the roof as it was. */
export function withSidesAgainstWalls(project: Project, floorId: string, roof: Roof): Roof
```

**Cases.** Case 1's bay roof comes back with the back edge `abutting`, the other three `eave`, the
same ids, corners, pitch, and overhangs, and `roofFormOf` gives hip. Case 2's roof comes back
equal (`toBe` or deep equal). Case 9's roof comes back with every side an eave. A roof the rules
refuse once a side is set (pick a thin roof whose only face would vanish; the test author finds
one through the public `checkedRoof` or `acceptedRoof` refusal, or drops this case if no public
surface yields one) comes back with every side an eave.

### Cycle 12: the Roof tool sets sides against walls on placement (#1659, editor)

**Behavior.** Every way of placing a roof sets the sides along a taller wall against it, in one
undo step, and says how many.

**Test files.** New `editor/elements/roof/roof-tool-sides-against-walls.test.tsx`, and the
retrofit of `editor/elements/roof/every-roof-building-tools.test.tsx`: draw the bay roof with
Corners at its four outer-face corners, draw the wing roof with Rectangle as today, delete the
hand dispatch of `setRoofEdgeKinds` for the wing's west edge, and drop the `isBayRoof` filter, so
"builds roofs on every floor equal to the fixture roofs" includes the bay. The test author also
greps the other roof tool tests and `e2e/tests/journeys/draw-a-roof.spec.ts` for a roof drawn
beside walls of an upper floor and fixes any expectation of an eave there (the support's upper
floor has no walls, so none is expected).

**Implementation files.** `editor/elements/roof/use-roof-tool.ts` (and
`use-roof-outline-tool.ts` if cycle 7 made it), `editor/elements/roof/roof-tool-options.tsx`,
`editor/elements/roof/roof-tool-messages.ts`.

**Public surface.** `mountRoofTool({ project })` with a two-story project (the test builds it
with `createFloor` and `createWall`, as the support's `victorianProject` does), `armRoofTool`,
`coverStory`, the plan helpers, `liveRegionText`, the session's project and undo. Sentences:
"Roof placed with 1 side against a wall", "Roof placed with 2 sides against a wall"; "Roof placed"
when none; Cover keeps "Story covered with N roofs".

**Cases.** A Rectangle drawn east of a two-story block against its upper east wall: the west edge
is `abutting`, the announcement names 1 side, and one undo removes the roof. The bay by Corners:
the back edge is `abutting`. A rectangle away from every wall: all eaves and "Roof placed". "Cover
this story" on a two-story project whose ground floor holds only a wing room with outer faces
8000..12000 by 0..4000, and whose upper floor holds a block with its east outer face on x = 8000
(center line x = 7900): the cover body's west edge is `abutting`, the sentence stays "Story covered
with 1 roof", and one undo removes it.

### Cycle 13: "Against a wall" in the inspector (#1659, editor)

**Behavior.** The roof inspector's "Against a wall" checkboxes override a side's kind, and the
only eave left cannot be checked.

**Test file.** New `editor/elements/roof/roof-inspector-wall-sides.test.tsx`.

**Implementation files.** New `editor/elements/roof/roof-wall-sides.tsx`,
`editor/elements/roof/roof-inspector.tsx` (one element added after `RoofShapeControls`; nothing
else, because the mansard and gambrel work adds form buttons in that file).

**Public surface.** The inspector mounted as in `roof-inspector.test.tsx`. A group with the
accessible name "Against a wall"; one checkbox per side, named "<Compass> side" from
`roofEdgeFacing` with `project.site?.northBearing ?? 0`, numbered "North side 1", "North side 2"
when two sides share a point. The unavailable checkbox has `aria-disabled="true"`, stays in the tab
order, and its description is "A roof needs at least one eave".

**Cases.** A selected bay roof whose back side the tool set abutting shows "North side" checked
and the other three unchecked; unchecking it dispatches one command, makes that edge `eave`, and
one undo restores `abutting`. Checking a front side makes it `abutting`; the form picker still
shows Hip for three eaves and one abutting side. A shed roof with one eave and three abutting
sides: the eave's checkbox is unavailable with its reason, and pressing it dispatches nothing.

### Cycle 14: stories and their baselines (#1659, `test:`)

Outside the red, green, blue sequence, as `test:` commits like
`test: add a story for the roof gable-end wall notices`.

1. `editor/elements/roof/roof-tool-options.stories.tsx`: a story with Corners chosen.
2. New `editor/elements/roof/roof-wall-sides.stories.tsx`: the bay roof with its back side
   checked, and a shed roof whose only eave is unavailable.
3. Story visual baselines come from CI (the story baseline refresh), after the push; look at each
   before committing it. Update the story-coverage allowlist only if the gate asks.

### Cycle 15: the canted bay journey (#1659, `test(e2e):`)

Outside the cycle.

1. New journey in `e2e/tests/journeys/draw-a-roof.spec.ts` (or a sibling file
   `draw-a-canted-bay-roof.spec.ts` if the first passes 300 lines):
   `test('draws a hip roof over a canted bay by its corners, against the wall that rises above it', ...)`.
   Steps: open a two-story project whose ground floor has a canted bay (build it with the wall
   tool or the e2e seed the roof journey uses), arm the Roof tool, choose Corners, press the four
   corners and the first again, read "Roof placed with 1 side against a wall", see the back side
   checked under "Against a wall" in the inspector, uncheck it and see it unchecked, undo and see
   it checked again. Wait on conditions, never on time.
2. Add the journey to `e2e/journey-coverage.json` with id `draw-a-canted-bay-roof`, the same title,
   status `required`; run `pnpm integration:audit`.
3. Build fresh and run it on its own port before committing. CI runs all of `e2e/tests`.

## Roof files this plan touches (for sequencing with #1279)

| File                                                             | Cycles       | Overlap risk with the mansard and gambrel work                      |
| ---------------------------------------------------------------- | ------------ | ------------------------------------------------------------------- |
| `core/roof/cover-story.ts`                                       | 1            | low (cover makes hip bodies only)                                   |
| `core/roof/cover-story-open-rooms.ts` (new)                      | 1            | none                                                                |
| `core/roof/floor-story-cover.ts`                                 | 1            | low                                                                 |
| `core/roof/outline-roof.ts` (new)                                | 4, 5         | none                                                                |
| `core/index.ts`                                                  | 1, 4, 10, 11 | medium (export lines near the roof block; text merge)               |
| `core/roof/cover-story-open-areas.test.ts`                       | 1            | none                                                                |
| `core/roof/floor-story-cover-open-rooms.test.ts`                 | 1            | none                                                                |
| `core/roof/outline-roof.test.ts` (new)                           | 4, 5         | none                                                                |
| `core/roof/sides-against-walls.ts` (new)                         | 10, 11       | none                                                                |
| `core/roof/sides-against-walls.test.ts` (new)                    | 10, 11       | none                                                                |
| `editor/elements/roof/roof-inspector.tsx`                        | 13           | high (the mansard and gambrel work adds form buttons here)          |
| `editor/elements/roof/roof-wall-sides.tsx` (new)                 | 13           | none                                                                |
| `editor/elements/roof/every-roof-building-tools.test.tsx`        | 12           | medium if the mansard and gambrel work adds a mansard to that house |
| `editor/elements/roof/` tool files                               | 6 to 9, 12   | none expected                                                       |
| `editor/shell/shell-providers.tsx`                               | 6            | none expected                                                       |
| `bridge/react/harness-fixtures.ts`, `app/harness-environment.ts` | 2            | medium if the mansard and gambrel work adds a scene (list merge)    |
| `e2e/tests/scene-visual-regression.spec.ts`                      | 3            | medium (same reason)                                                |

Not touched: `core/model/roof.ts`, `core/roof/roof-form.ts`, `roof-faces.ts`, `roof-body.ts`,
`roof-geometry.ts`, `roof-rules.ts`, `roof-on-corners.ts`, `core/commands/handlers/roof-*`,
schemas. Suggested order: cycles 1 to 12 can merge before or after the mansard and gambrel work; land cycle 13
after the inspector change of the mansard and gambrel work, or rebase that one line.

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
6. **The last eave.** The handler already refuses a roof with no eave; the rule leaves every side
   an eave when all pass (cycle 11), and the control must not even dispatch (cycle 13).
7. **Which walls count.** Only walls beyond the side, on the host floor or on the lowest floor
   above it that has a wall taller than the plate line, along the whole side (cycle 10). A wall over the outline must never count, or every
   ground roof under an upper story would lose its eaves.
8. **One undo step.** The kinds are set on the roof before `addRoofs`, never by a second command
   (cycle 12).

## Done when

| Issue | Statement                                                                        | Proved by                 |
| ----- | -------------------------------------------------------------------------------- | ------------------------- |
| #1658 | A story with a Courtyard room on its edge gets bodies over the house rooms only  | Cycle 1, scene cycles 2-3 |
| #1658 | A test pins the case that #1602 refused                                          | Cycle 1 (both test files) |
| #1659 | A user can draw a canted bay roof with the tools and gets three facets on a wall | Cycles 7, 12, 13, 15      |

## Gate

```sh
pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build
pnpm rgb:audit && pnpm integration:audit
```

The orchestrating session runs `pnpm green:proof --commit HEAD` in the background after each GREEN
(ADR-0225). Before landing, `/clean-code-review` and `/review`. ADR-0286 is already current, with
the owner's rulings.

## Records

- Spec `docs/specs/2026-12-18-edge-courtyards-and-canted-bay-hips.md`; sections 7.1 and 12.1 of the
  roofs and porches spec; ADR-0286; dated notes in ADR-0274 and ADR-0277. All in this branch's
  first `docs:` commit.
- After cycle 13, refresh ADR-0286's `sourceFiles` with the real file names.

## Not in this plan

- Rerunning the abutting rule when walls change after placement (ADR-0286, decision 5).
- Lower garden walls (a height for each wall); section 16 of the roofs and porches spec.
- Corner and edge handles (#1552) and the kind of a selected edge (#1592).
