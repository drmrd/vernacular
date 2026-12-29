# Keep Porch Steps Out of a Bay Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review`, then `/refactor` or an empty marker commit. The coordinator runs the green proofs.

**Goal:** A flight of porch steps that a person adds or changes never ends up inside a bay window, a wall of the house, or a chimney stack. It moves along its porch edge to the nearest free position, or the app refuses it and names what is in the way.

**Architecture:** One core function lists the solids of the house with their heights, and `PorchContext` carries them. One core rule says which solid a flight meets and where on its edge it is free. The two step commands, the functions that offer a place for a new flight, and the inspector all ask that rule. Scene derivation does not.

**Tech Stack:** TypeScript, Vitest, React (editor). No engine change, no schema change, no new dependency.

**Design:** `docs/knowledge/decisions/ADR-0333-steps-of-a-porch-that-a-person-places-keep-clear-of-the-house.md`. Read it first; "decision N" below means its numbered decisions. Sections 3.4, 8, and 9.4 of `docs/specs/2026-12-11-porch-views.md` already describe the result.

## Global Constraints

- `core/` imports no React and no Three.js. All mutations go through `dispatch(command)`.
- The house rule never goes into `checkedPorch`, `acceptedPorch`, or `porchRuleBreaks`. They run when the scene is derived, and a stored porch would lose its drawing.
- Do not memoize on the `Project` object: the dispatcher changes it in place. `floorNetworkFor(floor)`, `expandBays(floor)`, and `wallBodyOutlines(network)` are kept already.
- No file format change and no new distance constant. Use `JOIN_DISTANCE_MM` (1) and `LENGTH_TOLERANCE_MM` (0.001) from `core/geometry/tolerance.ts`.
- New parameters of existing functions are optional and come last, so existing callers and their tests stay valid.
- ESLint: 40-line functions, 300-line files, 3 parameters (`// eslint-disable-next-line max-params -- <reason>` has precedents), no magic numbers.
- No em-dashes in new text; US spelling; no names of other planner products; invented test buildings only.
- Commit as the lane brief says: by hand after eslint, `prettier --check`, typecheck, and commitlint; no trailers; never `git stash`. `refactor:` commits never edit test bodies.
- Only ADR-0333. If a second record seems needed, stop and report.

## Which arrangements collide (measured 2026-12-28)

A throwaway test, not committed, built each arrangement from the house of `core/bay/bay-house-test-support.ts` (8000 by 6000, walls 150, south outer face at y = -75) with a porch at x 0 to 2000 and y -2075 to -75. Its flight is on the east edge, 1200 wide, centered at 1400, so it is flush with the wall and runs along it. Treads are 280 deep, the deck is 50 below the floor, and the grade is -900 unless given: 5 risers, 4 treads, a run of 1120. "Shared" is the volume that the flight and its cheek walls share with the walls, floor slab, and stack as the 3D view builds them. "Rule" is what a prototype of decisions 1 to 4 gave.

| Arrangement                                                               | Shared, liters              | Verdict                             | Rule: center of the flight |
| ------------------------------------------------------------------------- | --------------------------- | ----------------------------------- | -------------------------- |
| Canted bay (2400 wide, 600 deep, at 4000), stands on the ground           | 0, no foundation drawn      | Collides at the foundation          | 1400 to 1049.93            |
| Box bay 1800 by 450 at 3600                                               | 0, no foundation drawn      | Collides at the foundation          | 1400 to 950                |
| Bow bay                                                                   | 0, no foundation drawn      | Collides at the foundation          | 1400 to 1179.40            |
| Grade -500 (run 560), canted bay at 3500                                  | 0, no foundation drawn      | Collides at the foundation          | 1400 to 1109.93            |
| Porch 1500 deep, box bay 900 deep, flight at 900                          | 0, no foundation drawn      | Collides, no free place             | refused                    |
| Cellar floor below, bay on the ground                                     | 0, no foundation drawn      | Collides at the foundation          | 1400 to 1049.93            |
| Front steps, box bay 1500 deep that comes through the front edge, at 3000 | 10.1 (slab)                 | Collides                            | moves to 1425              |
| Front steps, bay 3000 wide and 2600 deep                                  | 10.1 (slab)                 | Collides                            | moves to 825               |
| Stone flight, level cheek walls 300 high, canted bay                      | 10.0 (slab)                 | Collides                            | 1400 to 1049.93            |
| Bay on brackets, deck drop 100, grade -1500, level cheek walls 300 high   | 32.7 (slab)                 | Collides, by the cheek walls alone  | must count the cheek walls |
| Porch of the upper floor (run 5600), ground-floor bay at 5000             | 359.9 (walls), 279.3 (slab) | Collides                            | 1400 to 800                |
| Chimney stack 610 wide on the wall at x 2800                              | 105.8 (stack)               | Collides                            | 1400 to 790                |
| L-shaped house, wall of the wing 925 in front of the edge                 | 0, no foundation drawn      | Collides, no free place             | refused                    |
| The same wing, porch edge that reaches past it                            | 0, no foundation drawn      | Collides at the foundation          | 5000 to 1325               |
| Bay at 4600, steps end short of it                                        | 0                           | Clear                               | stays                      |
| Grade -300 (run 280), steps end short                                     | 0                           | Clear                               | stays                      |
| Bay on brackets, deck drop 50 or 300, no cheek walls                      | 0                           | Awkward: the floor hangs above them | stays                      |
| Bay whose floor stands over a raised cellar story                         | 0                           | Awkward: the bay hangs as drawn     | stays                      |
| Bay of the upper floor over the steps, with or without brackets           | 0                           | Awkward at most                     | stays                      |
| Porch of the upper floor, bay of the upper floor beside its steps         | 0                           | Awkward: the steps pass under it    | stays                      |
| Front steps beside a bay                                                  | 0                           | Clear                               | stays                      |
| Grade at floor level, no treads                                           | 0                           | Clear                               | stays                      |

The inputs of the rows that differ from the plain setup, for the test author. All bays are on the south wall with `side: 'negative'`; `rect` is west, east, south, north.

- Box bays: `sampleBoxBay`, position 3600 beside the porch and 4000 for the front steps. Bow bay: `sampleBowBay` at its own position.
- Shallow porch: `rect(0, 2000, -1575, -75)`, flight on the east edge at 900.
- Front steps in the way: `rect(1000, 7000, -1275, -75)`, flight on the south edge at 3000. Front steps beside a bay: the plain porch, south edge at 1400.
- Cellar: a floor at -2688 with ceiling 2438 and the same walls under new ids. The raised cellar is the same with the grade at -1700.
- Upper floor: elevation 3000, `upperWalls()`; its porch has the same outline.
- L-shaped house: corners (0, 0), (4000, 0), (4000, -4000), (8000, -4000), (8000, 6000), (0, 6000). Wing in front: porch `rect(0, 3000, -2075, -75)`, east edge at 1000. Edge past the wing: porch `rect(0, 3000, -6000, -75)`, east edge at 5000.
- Chimney: position (2800, -380), 610 by 610, rotation 0. Cheek walls: `{ top: 'level', height: 300, thickness: 200 }` on a stone flight.

Collisions are real, so the work goes on. Steps down to a porch at another level are the case of the upper porch: a flight always runs to the grade, and another porch is not a solid (decision 1).

The rows marked "no foundation drawn" rest on decision 2. The 3D view draws nothing under a raised ground floor but its slab, so there the steps pass below a floating bay. The project stores that the bay stands on the ground.

## Decisions and their defaults

| Question                                                       | Default taken                                                                                                                                     |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Is a ground-floor bay solid below its floor?                   | Yes, down to the grade, unless it stands on brackets or over a story (decision 2). Open question for the owner.                                   |
| A bay, wall, stack, grade, or porch outline that changes later | Accepted, the steps stay, and the inspector of the porch says so (decision 6).                                                                    |
| Drag of a porch handle                                         | The same as any outline change. `stepsFittedTo` stays as it is. The porch is selected during the drag, so the notice shows at once.               |
| A stored flight in the way whose edge has no free place        | A person can still slide it, narrow it, or give it another finish (decision 5).                                                                   |
| Two solids in the way                                          | The sentence names one: a bay before a chimney, a chimney before a wall.                                                                          |
| A value typed digit by digit                                   | Each value of a field starts from the place the flight had when the edit began, so a "1600" on the way to "1200" leaves nothing behind (Cycle 6). |
| Headroom under a bay that hangs                                | Not checked: awkward, not impossible.                                                                                                             |

## Facts checked against the code

- `core/porch/porch-rules.ts` compares a flight only with its edge and the other flights. No issue on GitHub covers a bay. #1678 (two flights at an inside corner) is another matter and stays open.
- `PorchContext` is `{ floor, gradeElevation, overStory? }`. In the editor `usePorchContext` (`use-porch-steps-candidate.ts`) is the one place that makes it for the armed tool. `porchStepsListProps` and `hiddenDeckNotice` make their own.
- Bay side: `Bay.support` absent means "On the ground or a bay below" in the inspector. `chimneyExtent` runs a stack from the lowest floor down to a lower grade.
- `floorStructureDepthOverFloorBelow(floors, floor)` is undefined for the lowest floor. `DEFAULT_FLOOR_SLAB_THICKNESS_MM` (250) is the value then.
- Positions are measured along the outline wound counterclockwise. `woundStoredPorch` gives that frame, and `porchWithSteps` winds the stored porch first.
- A prototype of the refusal in the two handlers, run over `core/commands`, `core/model`, `editor/elements/porch`, `app`, and `session`, broke the fixtures named in Cycle 3. Cycles 4 and 5 were not prototyped: if a test there loses its place because its porch lies on the center line of a wall, move the fixture, not the rule.
- The stored flights of the harness projects `widePorchProject`, `everyRoofProject`, `shedRoofPorchProject`, and `storyJointProject` are all clear. No geometry changes, so no baseline should move.

## Review Focus

1. The rule and what a view draws must agree on heights: treads from `porchFlights`, cheek walls from their real top line (Cycle 2).
2. A flush flight is free. A porch that touches the house wall must keep its whole edge (Cycles 2 and 4).
3. The ghost shows the place the command stores, to the length tolerance (Cycle 4).
4. No path but the two step commands moves or refuses (Cycle 7).
5. No memo survives a change of a bay, a wall, a chimney, or the grade (Cycles 1 and 5).

---

### Cycle 1: The house gives its solids, with their heights (tdd, hard)

- **Behavior:** `houseSolids` lists what a flight can run into (decisions 1 and 2). `porchContextOf` builds the whole context of a floor.
- **Test files:** new `core/porch/house-solids.test.ts`, new `core/porch/porch-context-of.test.ts`. Use `core/bay/bay-house-test-support.ts`.
- **Implementer may touch:** new `core/porch/house-solids.ts`, new `core/porch/porch-context-of.ts`, `core/porch/porch-levels.ts` (the field), `core/index.ts`.
- **Public signatures:**

  ```ts
  // core/porch/house-solids.ts
  export type HouseSolidKind = 'bay' | 'wall' | 'chimney'
  export interface HouseSolid {
    readonly kind: HouseSolidKind
    /** Id of the bay, the wall, or the chimney. */
    readonly id: string
    /** Convex, counterclockwise, in plan millimeters. */
    readonly footprint: readonly Point[]
    /** World heights in millimeters. */
    readonly bottom: number
    readonly top: number
  }
  export function houseSolids(
    project: Pick<Project, 'floors' | 'site' | 'chimneys'>,
  ): readonly HouseSolid[]

  // core/porch/porch-levels.ts
  export interface PorchContext {
    // the fields of today
    /** What stands around the porch. Left out: nothing does. */
    solids?: readonly HouseSolid[]
  }

  // core/porch/porch-context-of.ts
  export function porchContextOf(
    project: Pick<Project, 'floors' | 'site' | 'chimneys'>,
    floor: Floor,
  ): PorchContext
  ```

- **RED cases** (grade -900, ceiling 2700, one floor at 0 unless said):
  - the plain house gives four `wall` solids; each has bottom -900 and top 2700; the south one covers y -75 to 75;
  - an opening in a wall changes nothing in the list;
  - the sample canted bay adds one `bay` solid whose footprint has the corners `SAMPLE_BAY_OUTER_CORNERS` among it and contains the point (4000, -300) inside the facets; bottom -900;
  - `it.each` bottom of a bay: `support: 'bracket'` gives -250; a grade of -100 gives -250 for both (the underside of the floor is lower); no `site` gives -250;
  - an upper floor at 3000 over the house: its walls and its bay start at 3000 less `floorStructureDepthOverFloorBelow`, with and without brackets;
  - a cellar floor far below the grade does not count as a story: the ground-floor bay still reaches the grade;
  - a chimney gives its `chimneyFootprintCorners` and the `bottomWorld` and `topWorld` of `chimneyExtent` with `NO_ROOF_OVER`;
  - a chimney whose base floor is not in the project gives no solid, the walls and the other chimneys still give theirs, and `houseSolids` and `porchContextOf` do not throw;
  - a bay that `expandBays` sets aside gives no solid;
  - every footprint is counterclockwise (`polygonArea` above 0) for a house drawn clockwise too;
  - `porchContextOf` gives the floor, `resolveGradeElevation(project.site)`, `overStory` as `standsOverStory` says, and solids equal to `houseSolids(project)`; after the project gets a bay in place, a new call has it.
- **Sweeps and fixtures in the same RED step:** none.
- **GREEN approach:** for each floor, `wallBodyOutlines(floorNetworkFor(floor))` gives the outlines of walls and bay facets. It is a new sibling of `wallGrounds` in `core/topology/wall-ground.ts`, kept per network in the same way: the convex outline of the mitered pieces and the open stretches of a wall, without the junction fills. `wallGrounds` adds the whole fill to every wall at a junction, as the roof cut needs, so where walls of different thickness meet it reaches past the faces of the thinner one, and a flight flush with that wall would meet it. The fills lie between the walls, so leaving them out opens no way through. Where walls lie on each other, a piece counts only for the wall that it is drawn for (`wallId`, not `covers`): it has the thickness of that wall, so it would tilt the outline of a thinner wall that lies partly under it. The solid of that wall fills the shared stretch, and a wall that lies wholly under another gives no solid. `wallGrounds` keeps `covers`. A wall is its outline. A bay is `convexHull` of the outlines of its facets (`expandBays(floor).walls` by `bayId`) and of the ends of their center lines. A facet that lies under a drawn wall has an empty outline, and without those ends the bay would lose the space inside it. So a bay that is placed always gives a solid. Skip a footprint of fewer than three corners. Skip a stack whose `baseFloorId` names no floor, as `deriveChimneyNodes` does: `chimneyExtent` throws for it, and a stored project can hold one.
- **Commit subjects:**
  - `test: pin the solids of a house and how far down each one reaches`
  - `feat: list the bays, walls, and chimneys of a house as solids`
- [ ] RED, GREEN, BLUE

### Cycle 2: A flight knows what it meets and its nearest free place (tdd, hard)

- **Behavior:** decisions 3 and 4, as pure functions.
- **Test files:** new `core/porch/flight-beside-house.test.ts` and, if the file passes 300 lines, `core/porch/flight-beside-house-cheek-walls.test.ts`; new `core/porch/flight-beside-house-test-support.ts` with the porch of the table above.
- **Implementer may touch:** new `core/porch/flight-beside-house.ts` (and one helper module beside it, for example `flight-strips.ts`), `core/porch/porch-cheek-walls.ts` (export of the top line only), `core/index.ts`.
- **Public signatures:**

  ```ts
  /**
   * The solid of the context that the flight meets, a bay before a chimney before a wall.
   * `flight.position` is in the frame of the wound outline. The flight need not be in the porch.
   */
  export function solidMetByFlight(
    porch: Porch,
    flight: PorchSteps,
    context: PorchContext,
  ): HouseSolid | undefined

  export interface SettledFlight {
    /** The same object when it was free, a moved copy otherwise, undefined with no free place. */
    readonly flight: PorchSteps | undefined
    /** What was in the way at the place asked for. Absent for a free flight. */
    readonly met?: HouseSolid
  }
  /** Keeps clear of the solids and of the flights of the porch that have another id. */
  export function settledFlight(
    porch: Porch,
    flight: PorchSteps,
    context: PorchContext,
  ): SettledFlight
  ```

- **Contract:** in the frame of the edge, a solid blocks an interval of positions. Cut the solid to the strip of depth where the flight stands above the bottom of the solid by more than 1 mm, with the strip drawn in by 1 mm at both ends; the interval is the reach of what is left along the edge, plus half the width on each side. A position is blocked when it lies more than 1 mm inside. The free place is the exact end of an interval, so a moved flight is flush.
- **RED cases:**
  - `it.each` over the table: canted 1049.93, box 950, bow 1179.40, grade -500 1109.93, upper porch 800, chimney 790, edge past the wing 1325 (to 0.01), each with the kind of solid it met; the other fields of the flight are unchanged;
  - the shallow porch and the wing in front give `flight: undefined` and `met`;
  - every "Clear" and "Awkward" row gives the same object and no `met`;
  - cheek walls: the row "Bay on brackets, deck drop 100, grade -1500" meets the bay with level walls 300 high in stone or masonry, and is free with no walls, with walls on a wood flight, and with the default sloped walls if their top line stays below -250;
  - tolerance: a box bay that reaches 1 mm into the width of the flight is free and 1.1 mm is not; the same for the end of the run, and for the bottom of a solid against the top of the highest tread;
  - a solid whose top is at or below the grade is not met;
  - two other flights: the nearest end of the interval is taken by one, so the flight goes to the next free place, flush with that flight; a tie goes to the smaller position;
  - a flight with no treads meets nothing;
  - a context without `solids` always gives the same object;
  - a porch stored clockwise gives the same place in plan;
  - property, over seeded random bays: a returned flight meets nothing, lies within its edge, overlaps no other flight, and no free position on a 5 mm grid is nearer by more than 1 mm.
- **Sweeps and fixtures in the same RED step:** none.
- **GREEN approach:** `porchFlights({ ...porch, steps: [flight] }, porchLevels(porch, context))` gives the treads and walls; add `context.floor.elevation` for world heights. The parts of a flight are the treads between the walls and the two walls, each with its reach along the edge and its depth. `clipToHalfPlanes` with `insideHalfPlanes` cuts the footprint. The candidates for the free place are the ends of all intervals (solids and flights) and the two ends of the edge.
- **Commit subjects:**
  - `test: pin what a flight of porch steps meets and the nearest place where it is free`
  - `feat: find the nearest place on a porch edge where steps keep clear of the house`
- [ ] RED, GREEN, BLUE

### Cycle 3: Adding and setting steps moves them or refuses (tdd, hard)

- **Behavior:** decisions 4 and 5 in `floor/add-porch-steps` and `floor/set-porch-steps`.
- **Test files:** new `core/commands/handlers/porch-steps-beside-house.test.ts`; new `core/porch/steps-in-the-way-sentences.test.ts`; the sweeps below.
- **Implementer may touch:** `core/commands/handlers/porch-command-handlers.ts`, new `core/porch/steps-set-beside-house.ts`, new `core/porch/steps-in-the-way-sentences.ts`, `core/model/rejection.ts`, `core/index.ts`.
- **Public signatures:**

  ```ts
  // core/model/rejection.ts: RuleName gains
  | 'porch/steps-in-the-way'

  // core/porch/steps-in-the-way-sentences.ts
  /** 'a bay window' | 'a wall of the house' | 'a chimney' */
  export const HOUSE_SOLID_NAMES: Readonly<Record<HouseSolidKind, string>>
  /** "The steps would run into a bay window, and this edge has no other place for them" */
  export function stepsInTheWaySentence(kind: HouseSolidKind): string
  ```

  The outcome of the refused command is `{ status: 'rejected', rejection: { rule: 'porch/steps-in-the-way', message } }` with that sentence as the message.

- **RED cases:**
  - add: a free flight is stored as sent; the canted bay stores 1049.93; the shallow porch is rejected with the bay sentence and leaves the project as it was; `it.each` the sentences for a wall and a chimney;
  - set: a new position, a new width, and a deeper tread that bring the flight into the bay each store the nearest free place; the other flights keep theirs;
  - set: cheek walls that bring a free flight into a hanging bay move it;
  - set on a stored flight that is in the way: a new material and new cheek walls leave it; a new position moves it to the free place nearest that position; removing another flight leaves it;
  - set on a stored flight in the way with no free place: narrower and moved is stored as sent; wider, a deeper tread, and another edge are rejected;
  - a list with one changed flight does not touch a second flight that is in the way;
  - two changed flights do not end on top of each other;
  - the first flight of the list is changed, and its nearest free place beside the bay is taken by an unchanged flight later in the list: it goes to the next free place, and the later flight keeps its own. On the east edge beside the canted bay: the first flight is 600 wide and goes from 400 to 1700, the second is 300 wide at 1200. The first is stored at 750, flush with the second, and not at 1349.93;
  - a position outside the edge, and an overlap with another flight, are still refused by the rules of today, with their messages;
  - one command is one history entry, and one undo gives back the flight and the place of before.
- **Sweeps and fixtures in the same RED step:**
  - `core/commands/testing/floor-command-samples.ts`: `flightOnMainPorch` stands on `wall-main` (measured). Put the samples of `SET_PORCH_STEPS` and `ADD_PORCH_STEPS` on the spare porch (`ids.sparePorch`), edge `porch-edge-east`, position 750, which is clear at widths 1000 and 1400. Every edge of the main porch is in the way. This keeps `command-sent-twice`, `commands-are-repeatable`, `commands-keep-schema`, `entrance-every-command`, `extensions-survive`, `history-entry-is-data`, `redo-restores-the-same-document`, and `unchanged-means-equal-content` green (all in `core/commands/`), which broke in the prototype.
  - `core/commands/testing/porch-rule-samples.ts`: `entry('porch/steps-in-the-way', () => addPorchSteps(FLOOR, PORCH, flightOnMainPorch()))`. The other samples keep the main porch, because the rules of today judge first.
  - `core/model/rule-breaks-of-each-rule.test.ts`: `CANNOT_BE_STORED` gains `['porch/steps-in-the-way', 'judges the steps that a command places or changes; a stored project opens as it is']`.
  - Nothing else: in the run of the prototype these eight files were the only failures of 668. `REMOVED_OBJECTS` in `core/commands/testing/command-removals.ts` names no steps and stays.
- **GREEN approach:** `porchWithSteps` checks the list as sent. Then each flight that differs from the wound stored one is settled in list order against the whole list as sent, with the flights settled so far put in place of their sent versions. So a flight also keeps clear of the unchanged flights that come later in the list. The final list goes through `checkedPorch` again. For each flight, in order: only the material or cheek walls differ and it was in the way before: keep; `settledFlight` gives a flight: take it; it was in the way before, on the same edge, and neither width nor tread depth grew: keep as sent; otherwise reject with `requireRule`. Get the context from `porchContextOf(state, floor)`.
- **Commit subjects:**
  - `test: pin that added or changed porch steps move clear of the house or are refused`
  - `feat: move porch steps clear of a bay, a wall, or a chimney, or refuse them`
- [ ] RED, GREEN, BLUE

### Cycle 4: A new flight is offered only where it can stand (tdd, hard)

- **Behavior:** decision 7 in core: places, marks, starting place, and candidate.
- **Test files:** new `core/porch/new-flight-beside-house.test.ts`, new `core/porch/flight-candidate-beside-house.test.ts`.
- **Implementer may touch:** `core/porch/new-porch-steps.ts`, `open-edge-at.ts`, `new-flight-preview.ts`, `flight-candidate.ts`, `flight-beside-house.ts`, `core/index.ts`; a new module if `new-porch-steps.ts` would pass 300 lines.
- **Public signatures:**

  ```ts
  export function withNewPorchSteps(
    porch: Porch,
    at: NewFlightPlace,
    context?: PorchContext,
  ): PorchSteps[] | undefined
  export function hasRoomForNewFlight(
    wound: Porch,
    edge: PorchEdge,
    context?: PorchContext,
  ): boolean
  export function startingFlightPlace(
    porch: Porch,
    context?: PorchContext,
  ): NewFlightPlace | undefined
  export function startingFlightPoint(porch: Porch, context?: PorchContext): Point | undefined
  export function openEdgeAt(
    porch: Porch,
    point: Point,
    toleranceMm: number,
    context?: PorchContext,
  ): NewFlightPlace | undefined
  export function freeOpenEdgeSegments(porch: Porch, context?: PorchContext): [Point, Point][]
  // newFlightPreview and flightCandidate keep their signatures and use context.solids.

  export type FlightCandidate =
    | {
        readonly kind: 'snapped'
        readonly place: NewFlightPlace
        readonly preview: NewFlightPreview
      }
    | ({
        readonly kind: 'floating'
        /** What of the house keeps a flight off the edge within reach, which has room otherwise. */
        readonly blockedBy?: HouseSolid
      } & DrawnFlight)

  /** What of the house takes the last room for a new flight. Undefined when an edge has room, or none would without the house. */
  export function solidInTheWayOfNewSteps(
    porch: Porch,
    context: PorchContext,
  ): HouseSolid | undefined
  ```

- **RED cases:**
  - on the east edge beside the canted bay a place at 1400 gives a flight at 1049.93, and a place at 700 stays;
  - parity, `it.each` over the table and both windings: the position of the snapped preview is within `LENGTH_TOLERANCE_MM` of what `floor/add-porch-steps` stores for that flight;
  - the shallow east edge has no room: it is not marked, `startingFlightPlace` picks another edge, and an aim at it floats with `blockedBy` the bay; an aim out of reach of every edge floats with no `blockedBy`; so does an aim at an edge that other flights fill;
  - `startingFlightPlace` is the middle of the longest run of free positions, and so is `startingFlightPoint` in plan; with solids that touch no edge, both and the marks equal the ones without solids;
  - a marked segment is the whole edge, as today, also when only part of it is free: a pointer over the blocked part still snaps to that edge (decision 7);
  - when the house blocks every open edge: no candidate, no marks, no starting place, and `solidInTheWayOfNewSteps` names the solid; it is undefined when one edge has room and when flights fill the porch;
  - with no `context`, every function gives what it gives today (the existing tests).
- **Sweeps and fixtures in the same RED step:** none; the existing tests of these functions pass no solids.
- **GREEN approach:** turn the gaps between flights into ranges of positions, cut them by the blocked intervals of the flight that would be added (its width and tread depth, and the material of the deck), and choose among what is left as today. Lengths of runs are compared as the position range plus the width, so an edge without solids keeps its order. Share the intervals with `settledFlight`; do not write a second search.
- **Commit subjects:**
  - `test: pin that a new flight of steps is offered only where the house leaves room`
  - `feat: offer new porch steps only where they stand clear of the house`
- [ ] RED, GREEN, BLUE

### Cycle 5: The armed tool, the keyboard, and "Add steps" name what is in the way (tdd)

- **Behavior:** the editor hands the house to every question about a new flight and says why an edge takes none.
- **Test files:** new `editor/elements/porch/porch-steps-beside-house.test.tsx`; `editor/elements/porch/porch-steps-props.test.ts` and `porch-steps-list.test.tsx` (new cases); `porch-steps-ghost-test-support.ts` (the context of its readers becomes `porchContextOf(project, floor)`).
- **Implementer may touch:** `use-porch-steps-candidate.ts`, `use-place-porch-steps.ts`, `use-keyboard-ghost-feedback.ts`, `use-armed-steps-feedback.ts`, `use-steps-placement.ts`, `porch-steps-props.ts`, `porch-steps-list.tsx`, `porch-tool-messages.ts`, `porch-inspector.tsx`, all in `editor/elements/porch/`; `use-porch-steps-session.ts` only if a type asks for it.
- **Public signatures:**

  ```ts
  // porch-steps-props.ts: PorchStepsWiring gains, in place of `site`-made levels for the room question,
  context: PorchContext
  // porch-steps-list.tsx: PorchStepsListProps gains
  /** Why no open edge has room, when the house is the reason. Read only when `canAdd` is false. */
  noRoomReason?: string | undefined
  // use-steps-placement.ts
  export function useStepsPlacement(porch: Porch, context: PorchContext): StepsPlacement
  // porch-tool-messages.ts
  /** "No open edge has room for steps beside a bay window" */
  export function noRoomBesideHouseSentence(kind: HouseSolidKind): string
  /** The sentence for a candidate that cannot be placed, when the house is the reason. Else undefined. */
  export function houseRefusalSentence(
    candidate: FlightCandidate | undefined,
    porch: Porch,
    context: PorchContext,
  ): string | undefined
  ```

- **RED cases** (`mountPorchWithGround` over `rectangleWalls()` with a bay on the front wall; `MountSelectedPorchOptions` gains `bays?: Bay[]`):
  - with the pointer over the blocked part of the edge the ghost shows at the free place, and a press adds the flight there and returns to Select;
  - a press at an edge with no free place adds nothing, shows `stepsInTheWaySentence('bay')` as the notice, and leaves the tool armed; a press far from every edge still shows "Place steps on an open edge of the selected porch";
  - an arrow key that brings the candidate to that edge announces the same sentence, and "No open edge within reach" elsewhere;
  - the blocked edge has no mark;
  - Enter on "Add steps" starts at a free place;
  - with every open edge blocked by a bay, "Add steps" is unavailable with "No open edge has room for steps beside a bay window"; with every edge filled by flights the reason stays "No open edge has room for steps";
  - a bay that arrives, or an undo of a chimney, while the tool is armed redraws the marks and the ghost in silence;
  - with the tool armed, a bay arrives that blocks the last free edge: the ghost and the marks go. A press and an arrow key then both say "No open edge has room for steps beside a bay window", and the tool stays armed. With every edge filled by flights, both keep the sentences of today;
  - the 3D aim (`flightAimFromScene` path) at the blocked part gives the ghost of the plan.
- **Sweeps and fixtures in the same RED step:** the props builders of `porch-steps-props.test.ts` and `porch-steps-list.stories.tsx` for the new props.
- **GREEN approach:** `usePorchContext` returns `porchContextOf(session.getProject(), floor)`. Add the `floors` and `chimneys` arrays of the project to the dependencies of the effect in `useArmedStepsFeedback`; both are replaced on every change. `useFlightPlacement` and `useKeyboardGhostFeedback` ask `houseRefusalSentence` first and fall back to their sentences of today. It reads `candidate.blockedBy` of a floating candidate, which gives `stepsInTheWaySentence`. With no candidate at all it reads `solidInTheWayOfNewSteps(porch, context)`, which gives `noRoomBesideHouseSentence`: the tool then knows no edge that the press was meant for, so the sentence must not say "this edge".
- **Commit subjects:**
  - `test: pin that the steps tool keeps clear of the house and names what is in the way`
  - `feat: keep the ghost of new porch steps clear of the house and name what blocks an edge`
- [ ] RED, GREEN, BLUE

### Cycle 6: The inspector says when steps moved or stand in the way (tdd)

- **Behavior:** decisions 6 and 8 in each flight group, and no drift while a value is typed.
- **Test files:** new `editor/elements/porch/porch-flight-notice.test.ts`, new `editor/elements/porch/porch-inspector-steps-beside-house.test.tsx`; `porch-inspector-test-support.tsx` (`PorchProjectOptions` gains `walls?: Wall[]` and `bays?: Bay[]`).
- **Implementer may touch:** new `editor/elements/porch/porch-flight-notice.ts`, `porch-steps-list.tsx`, `porch-steps-props.ts`, `porch-inspector.tsx`; a new `porch-flight-group.tsx` if a file or function limit asks for it.
- **Public signatures:**

  ```ts
  // porch-flight-notice.ts
  /**
   * "These steps run into a bay window. Move or remove them." for a flight in the way; else
   * "Moved to the nearest place clear of a bay window." while the flight stands where the command
   * put `asked`, the flight a field asked for last; else undefined.
   */
  export function porchFlightNotice(
    flight: { readonly stored: PorchSteps; readonly asked?: PorchSteps | undefined },
    porch: Porch,
    context: PorchContext,
  ): string | undefined
  // porch-steps-list.tsx: PorchStepsListProps gains
  context: PorchContext
  ```

- **RED cases:**
  - the notice function: free and nothing asked gives undefined; in the way gives the first sentence for each kind; asked at 1400 and stored at 1049.93 gives the second; the same `asked` after an undo to another position, or after the bay is gone, gives undefined; asked equal to stored gives undefined;
  - inspector: a position typed into the bay stores 1049.93, the field reads that place after Enter, and the group has one `role="status"` with the "Moved" sentence;
  - `it.each` over width, tread depth, and cheek wall height: a first value that moves the flight and then, with no blur, a value that fits at the old place ends at the old place (the values are below);
  - the same for the width with a refused value between the two: 1600, then 1700, then 1200 ends at 900;
  - a position typed as 1400 and then, with no blur, as 700 ends at 700;
  - after a blur the next width starts from the moved place; a width edit that follows a cheek wall edit with no blur keeps the cheek wall value;
  - a refused width shows the refusal in its field, as today, and stores nothing;
  - a stored flight in the way shows the first sentence on selection, with no command sent; it goes when the flight is moved or the bay is removed, and comes back on undo;
  - one typed edit is one undo step;
  - a flight that is clear has no status in its group.
- **Values for the typed fields,** worked out by hand from the setup of the table (canted bay, east edge 2000 long). The width of 1700 is refused because the bay leaves 1649.93 of the edge.

  | Field             | Setup                                                                                                                                     | First value, place | Second value, place |
  | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ------------------- |
  | Width             | 1000 wide at 900                                                                                                                          | 1600, 849.93       | 1200, 900           |
  | Tread depth       | 1200 wide at 1400, treads 180 deep                                                                                                        | 300, 969.93        | 190, 1400           |
  | Cheek wall height | 1200 wide at 1400, stone, level walls 10 high and 200 thick; bay on brackets (stored, not added by a command), deck drop 100, grade -1500 | 300, 800           | 20, 1400            |

  The second cheek wall height must be 26 or less. The risers are 175, so a level wall 30 high ends at -245, which is still 5 above the underside of the bay.

- **Sweeps and fixtures in the same RED step:** every renderer of `PorchStepsList` gets `context` (`porch-steps-list.test.tsx`, `porch-steps-list.stories.tsx`); the tests that read the single `status` of the inspector (`porch-inspector-hidden-deck.test.tsx`) have no walls and stay.
- **GREEN approach:** the flight group keeps `{ apply, asked }` for the last value of a field that was not refused. A refused value leaves the last accepted one in the open edit, so it must leave this memory alone too. Tell the fields apart by the `apply` function they send, which `useLiveEdit` keeps the same for the life of a field. While the same field sends another value and the flight still stands where `asked` was settled, the command starts from `asked.position`. Only a sent flight that has the position of the shown flight is changed in this way, because the Position field sends a position of its own. The end of the live edit ends that memory for the next command (ADR-0294, decision 3): Enter, a blur, or a press on the unit picker keeps `asked`, so the sentence stays, and Escape gives back the `asked` from before the edit. `LiveLengthField` reports the end through an optional `onEditEnd`, which the length fields and the cheek wall fields pass on. A refused Enter leaves the edit open, so it keeps the memory. A press in the group (the material, the cheek walls, or their top) ends the edit too. When it moves the flight, the pressed flight becomes `asked`, so the sentence shows; when it moves nothing or a rule refuses it, `asked` stays. Whether the flight stands there is `settledFlight(porch, asked, context)`, so nothing is remembered about the outcome. Do not read the committed project: a second field with no blur of the first (ADR-0294) would lose the first edit. The sentence is a plain `<p role="status">` after the length fields, like the one in `porch-deck-fields.tsx`.
- **Commit subjects:**
  - `test: pin the sentence for porch steps that moved or that stand in the way`
  - `feat: say in the porch inspector when steps moved clear of the house or run into it`
- [ ] RED, GREEN, BLUE

### Cycle 7: Every other edit leaves stored steps where they are (pin)

- **Behavior:** decision 6. One `test:` commit that passes at once. No product code. If a case fails, stop: an earlier cycle put the rule in the wrong place.
- **Test file:** new `core/commands/stored-steps-beside-house.test.ts`.
- **Cases:** a porch with a flight that is clear. `it.each` over the command that brings the house and the flight together: add a bay, widen it, move it, change its support from brackets to the ground, move a wall end, add a chimney, move it, lower the grade (a longer run), a larger deck drop (`setPorchParameters`), a new porch outline, an outline with fitted steps (`setPorchOutlineAndSteps`), and `addPorch` with a flight in the way. Each is accepted, the flight has the same edge, position, width, and tread depth (the fitted ones for the outline), `solidMetByFlight` finds the solid, and one undo gives back the project. Then: a project with a flight in the way passes `encodeDocument` and `decodeDocument` unchanged, `ruleBreaksOf` gives nothing for it, and its scene graph draws the porch with the flight.
- **Commit subject:** `test: pin that a later change of the house leaves porch steps where they are`
- [ ] PIN

## After the cycles

The coordinator does these.

- A browser journey, new `e2e/tests/journeys/keep-porch-steps-clear-of-a-bay.spec.ts`: draw a house wall with a bay and a porch beside it, arm "Add steps", point at the blocked part, and see the flight land beside the bay; type a position into the bay and read the sentence. Add it to `e2e/JOURNEYS.md` and `e2e/journey-coverage.json`. Reuse `porch-steps-support.ts`.
- Optional: a story of the flight group with the notice, in `porch-steps-list.stories.tsx`, with its baseline from CI.
- Run the scene baselines once. None should move. A difference is a defect.
- Compare the spec sections 3.4, 8, and 9.4 with the result and fix the words if a review changed a sentence.
- #1678 stays open.

## Open questions and their defaults

1. Does a ground-floor bay without brackets block the ground under it, although the 3D view draws no foundation? Default: yes. If the owner says no, only `houseSolids` changes: the bottom of a bay or a wall becomes the underside of its floor. Confirmed by the project owner.
2. Should adding a bay beside stored steps say something at once, and not only in the inspector of the porch? Default: no. Ruled on 2026-12-29: yes. See `docs/plans/2026-12-24-show-unknown-choices-alike-and-name-steps-under-a-bay.md`.

## Left out

- Headroom under a bay or a slab, and windows that steps block.
- Steps that run onto another porch, into a roof, or into another arm or flight of their own porch (#1678).
- Moving stored steps when a project opens or when the house changes.
