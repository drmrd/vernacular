# Correct Doors, Chimneys, and Gables Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review`, then `/refactor` or an empty marker commit. The coordinator runs `green:proof`.

**Goal:** Nine confirmed defects of doors, chimneys, gables, porches, bays, room names, and exports are corrected at their cause, in version 0.6.0.

**Architecture:** Nine cycles, one for each defect. Eight are in `core/`: pure functions reached through a command, a scene node, or an exporter. One is in `engine/` (the band of wall above a bay). The search for the place of a room label moves from `editor/` to `core/`, so that the plan and the exports share it. The plan file does not change, and there is no schema step.

**Tech Stack:** TypeScript, Vitest, Three.js (engine only), Playwright (after the cycles).

**Design:** `docs/knowledge/decisions/ADR-0329-where-doors-open-stacks-end-and-names-follow-their-walls.md`. Read it first; "decision N" below is one of its numbered decisions. ADR-0128, ADR-0203, ADR-0254, ADR-0324, `docs/specs/2026-12-04-roofs-and-porches.md` (sections 4.3, 6.4, 8.1, 8.2), and the format specification (Chimney) say the new behavior already.

## Global Constraints

- `core/` imports no React and no Three.js; `engine/` is the only Three.js importer. All changes of the project go through `dispatch(command)`.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers. Tolerances come from `core/geometry/tolerance.ts`.
- A RED test uses the steps of a user or a command where the cycle says so, and then reads the scene graph, the document, or the exported text.
- `Current` lists existing tests that must stay green with the same expectations. Only the tests named under "Sweeps and fixtures" change.
- `green:proof` counts only the test files that the RED commits of a cycle change (ADR-0225). Each line that GREEN adds or rewrites must be run by a test in one of those files. A test that comes out of the review of a cycle goes before the `fix:` commit of that cycle, not after its `refactor:`.
- US spelling, no em-dashes, no names of other products, invented buildings only.
- Conventional Commits, subject at most 100 characters, no trailers. Commit with `git commit --no-verify` after eslint, prettier, typecheck, and commitlint by hand; never `git stash`. Node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`). Heavy commands go through `heavy.sh` with the sandbox off.
- `refactor:` commits do not edit test bodies.
- Record number: only ADR-0329.

## Facts found in the code

A throwaway test on this branch gave the numbers. All nine drafts are right about their defect; none is left out.

| Defect            | What the code does today                                                                                                                                                                                                        |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Door side         | `jambHinge` gives the same sign for both hinges. The end hinge is right and the start hinge is wrong, for each facing. Awning and hopper windows (`horizontalHinge`) are right                                                  |
| Turned house      | A 610 mm stack against the gable end, rake overhang 0: the top is 4962 at 188 whole degrees and 3614 (no roof found) at the other 172. With a rake overhang of 300 it is 4962 at all 360                                        |
| New basement      | Grade -600, one floor at 0: the stack starts at -600, and at 0 after `addFloor(planBasement)`. The new basement has no walls                                                                                                    |
| Pasted room       | Paste at (300, 300), then move the original: no room has the name. Paste at (300, 0), then move the original: the copy has the name. Moving the copy works today                                                                |
| Box bay           | `wallUnderEdge` reads `floor.walls` only. The facets of a bay are not in that list                                                                                                                                              |
| Porch and bay     | The porch ceiling is one piece at 2700 over the bay, and the ceiling of the room is at 2700. The deck of the Victorian preset lies 50 mm lower and is hidden                                                                    |
| Image above a bay | `headBand` builds the band from height 0, writes the texture coordinates, and then moves the mesh up by the head height                                                                                                         |
| Dimensions        | `dimensionLabel` uses `formatLength` with the general options; the plan uses `formatAdaptiveLength`                                                                                                                             |
| Room label        | `roomLabels` in the export uses the anchor alone. An L-shaped room of 6000 by 6000 mm with arms of 1200 mm has its label at (600, 3543), where the area is wider than the arm. At (3000, 600), in the other arm, both lines fit |

1. A trial correction of the door sign, the edge test, the gable walls, and the anchor was run together against the tests of `core/roof`, `core/scene`, `core/daylight`, `core/porch`, `core/commands`, `core/topology`, `core/geometry`, `core/chimney`, and `engine/scene` (about 11,000). Three door tests that state the wrong side failed there, and one in `bridge/react` in a wider run (cycle 1 names all four). One more failed, "skips a room reference and moves the others" in `element-translate-command.test.ts`: its two records name one face each, on a wall that the test moves, so the trial moved both anchors. With the limit of two faces (cycle 4) it passes unchanged. With the trial the stack beside the turned gable was right at all 360 degrees, and each paste case kept the name on the original after one move. In a second trial the original or the copy went 6000 mm in equal steps, one command each. The copy took the name in many of these runs until a record with a carried anchor kept its stored faces; then the original kept it in every run where the rooms end apart, and all tests of `core/commands` and `core/topology` passed. The trials are not on the branch. Cycles 3, 6, 7, and 9 had no trial.
2. `pointInPolygon` has callers in roofs, rooms, daylight, the walk mode, and the wall apertures. Its own comment says that a point on an edge is inside, and only a house drawn square to the axes got that. An allowance of `LENGTH_TOLERANCE_MM` is too wide: four cases of `core/geometry/region-difference-tolerance.test.ts` then lose the cut of a stack 0.0011 or 0.0015 mm off a wall.
3. The faces of a record leave out the facets of bays (`boundaryOf` in `room-records-rebind.ts`), so the share of faces that move is a share of drawn walls.
4. A handler never moves an anchor. `withRoomRecordBinding` is the one place where the walls before and after a command are both at hand.
5. `expandBays(floor)` is memoized on the walls and the bays, so to ask for the facets again costs nothing.

## Work in other lanes

- `feat/cut-wall-tops-to-the-roof` (worktree `wall-tops-under-roofs`) changes `core/roof/`, `core/scene/roof-kind.ts` (`floorKeyOf`), `core/scene/porch-kind.ts`, `engine/scene/wall-prism.ts`, and `engine/scene/wall-head-band.ts`. Keep cycles 5, 6, and 7 small in these files and merge by hand. Its head band must also be built at its real height: whichever lane lands second keeps the test of cycle 7.
- `cladding-faces` changes `core/scene/roof-gable-walls.ts` and `engine/scene/wall-prism.ts`. It reads the wall under a gable for its outside finish. With cycle 5 that wall can be a facet of a bay.
- The porch material and stone step lanes change `core/porch/porch-deck.ts` and `engine/scene/porch-deck-builder.ts`. Cycle 6 changes only how `parts` is made.
- `finish-one-room` edits ADR-0203. Its records keep the anchor rule of cycle 4 with no change.
- `core/index.ts` is shared by all of them: add exports beside their neighbors.
- Do not touch `core/roof/` or `core/topology/wall-footprint.ts`.

## Review Focus

1. Cycle 1: compare with the side that the plan draws, not with a sign.
2. Cycle 2: the allowance is for rounding only. It must stay far below `LENGTH_TOLERANCE_MM` (fact 2), and no roof, room, or aperture test changes its numbers.
3. Cycle 3: the cached chimney nodes notice a wall edit that puts a stack in or out of the house, and still keep their array for every other wall edit.
4. Cycle 4: the anchor moves only when at least two faces of the record, and more than half of all its faces, make the same motion. A stretched or a split wall gives no motion. A record whose anchor moved keeps its stored faces in that command, and still takes part in the binding of the others.
5. Cycle 6: `outline` and `edge` of the deck and `outline` of the ceiling stay, because the plan and the click test read them.
6. Cycle 9: the numbers in the plan's own label tests stay the same. The search moves; the plan still measures in pixels.

---

## The cycles

### Cycle 1: A door opens to the side that the plan shows

- **Behavior:** in the 3D view and in the walk mode, an open leaf stands on the side that its facing names, whichever jamb it hinges on (decision 1).
- **Kind:** red-green-blue. Hard: geometry.
- **Test files:** `editor/plan/a-door-opens-as-drawn.test.ts` (new), `core/scene/opening-motion.test.ts`, `core/scene/opening-reach-open-leaf.test.ts`, `core/scene/opening-reach.test.ts`, `bridge/react/walk-interaction.test.ts`.
- **Public signatures** (all exist):

  ```ts
  openingMotion(type: string, opening: OpeningSceneNode): OpeningMotion
  // HingeMotion: { kind: 'hinge'; pivot: Vector3; axis: Vector3; openAngle: number; ... }, a right-handed turn about axis
  swingLeafGeometry(node, options?: { leaf?: 'primary' | 'secondary'; double?: boolean }): { hinge: Point; leafEnd: Point; closed: Point; counterclockwise: boolean }
  planToWorld(point: Point, height: number): Vector3   // (x, height, -y)
  openingUnderReach(eye, direction, openings, { openness: ReadonlyMap<string, { primary: number }>; reachMm })
  ```

- **RED cases:**
  1. In `a-door-opens-as-drawn`: for each hinge (`start`, `end`), each facing (`positive`, `negative`), and walls that run along +x, -x, +y, and at 30 and 200 degrees: turn the world point of `closed` about `pivot` and `axis` by `openAngle`. It lands on the world point of `leafEnd` of the plan, within 0.001 mm. Use a `single-swing-door` made by commands or as a derived opening of a one-wall project, not a hand-made normal.
  2. The free edge of the leaf lies at `center + normal * width` in plan for facing `positive`, and at `center - normal * width` for `negative` (measured from the hinge jamb), for the types `single-swing-door`, `dutch-door`, `bifold-door`, `pivot-door`, and `casement-window`. Take the ids from the registry.
  3. A double door turns both leaves as one part today: its hinge jamb and side follow the same rule.
  4. Reach: `doorAtZ2000` open: a look ray along the wall, on the side that the facing names and beside the hinge jamb, reaches the leaf. The same ray on the other side of the wall reaches nothing.
  5. `awning-window` and `hopper-window` keep the angles that they have.
- **Sweeps and fixtures in the same step:** `core/scene/opening-motion.test.ts`, "resolves a swing door to a jamb hinge on its oriented start side": the angle becomes `+QUARTER_TURN`, and its comment goes. `core/scene/opening-reach.test.ts`, "tests a hinge door at its swung-open position when openness is set" and "picks a swung door leaf over a shut opening farther along the same ray": both aim at a leaf on the wrong side. The eye goes to z = -2450, and the shut door of the second test to `center: { x: 1000, y: 2450 }`. `bridge/react/walk-interaction.test.ts`, "closes an already-open leaf the walker looks at when openness is threaded": its comment says that the leaf of a door with facing `positive` stands at world z from -2000 to -1100, which is the wrong side. The leaf stands from -2900 to -2000, so the walker stands at z = -2450; write the comment new. Grep `openAngle` in `core/`, `engine/`, and `bridge/`. `Current`: the other tests of the three folders.
- **Implementer may touch:** `core/scene/opening-motion.ts`.
- **GREEN approach:** in `jambHinge` the angle is a quarter turn times the facing sign, and the end hinge reverses it. Write the comment new: with the hinge at the start jamb the shut leaf points along the wall, and a positive turn about world +Y brings it to the positive normal; at the end jamb the leaf points the other way.
- **Commits:** `test: expect an open leaf on the side that the plan shows for either hinge`, `fix: open a door hinged at the start of its opening to the side that the plan shows`.
- [ ] RED, GREEN, BLUE

### Cycle 2: A point on an edge of a turned polygon is inside it

- **Behavior:** a chimney that touches the gable end of a house follows the roof at every angle of the house (decision 2).
- **Kind:** red-green-blue. Hard: geometry with many callers.
- **Test files:** `core/geometry/polygon.test.ts`, `core/scene/chimney-beside-a-turned-gable.test.ts` (new).
- **Public signatures** (all exist): `pointInPolygon(point: Point, polygon: readonly Point[]): boolean`; `DERIVED_COORDINATE_GRID_MM` (0.000001); `rotatePoint(point, pivot, radians)`; `sampleRoof(GABLE_KINDS, { rakeOverhang: 0 })` (10000 by 6000 mm, ridge at 4200, gables east and west); `createChimney({ id, position, rotation, baseFloorId })`; `nodesOf(deriveSceneGraph(project), chimneyKind)`.
- **RED cases:**
  1. The house: walls 114 mm thick with their outer faces on the roof outline, a stack of 610 by 610 mm centered at (10305, 3000), so that its west side touches the gable end. Turn walls, roof, and stack about the origin by each whole degree from 0 to 359. The top of the last segment is 4962 (within 1 mm) and `roofOver` is true at all of them.
  2. `pointInPolygon` for a rectangle turned by 7, 30, 45, and 123 degrees: each corner, the middle of each edge, and a point a third along each edge are inside.
  3. The same points after `snapPointToDerivedGrid`, with the polygon rounded or not, and with the house 100 m from the origin. The same for an L-shaped polygon at its inside corner, and for both windings.
  4. A point 0.00001 mm outside an edge is outside, beside the edge and beyond a corner.
  5. A point far from the polygon but on the line of an edge is outside.
- **Sweeps and fixtures in the same step:** none expected. `Current`: every test of `core/geometry`, `core/roof`, `core/topology`, `core/chimney`, `core/scene`, `engine/scene`.
- **Implementer may touch:** `core/geometry/polygon.ts`, `core/geometry/tolerance.ts`.
- **GREEN approach:** `pointOnEdge` becomes `pointOnSegment(point, a, b, <limit>)` from `./segment`, or goes and the call stands in its place. The limit is a named constant in `tolerance.ts`, two steps of `DERIVED_COORDINATE_GRID_MM`, with the reason beside it. State it in the doc comment of `pointInPolygon` too. Do not add a second point test beside this one, and do not widen the limit for the chimney: a stack that touches a wall is off by rounding only.
- **Commits:** `test: find the roof beside a gable end at every angle of the house`, `fix: count a point on an edge as inside a polygon at every angle`.
- [ ] RED, GREEN, BLUE

### Cycle 3: A chimney outside the house keeps its foot on the ground over a basement

- **Behavior:** a stack that stands at least in part outside the house goes down to grade when only basements lie under its base floor, in either order of drawing (decisions 3 to 5).
- **Kind:** red-green-blue. Hard: many cases and a cache.
- **Test files:** `core/chimney/chimney-extent.test.ts`, `core/scene/chimney-over-a-basement.test.ts` (new, through commands and `createSceneGraphDeriver()`).
- **Public signatures:**

  ```ts
  // core/chimney/chimney-extent.ts
  /** The outer outline and the holes of each room with a roof over it, by floor id. */
  export type HouseOutlines = ReadonlyMap<string, readonly PlanRegion[]>
  export interface ChimneyExtentContext {
    floors: readonly Floor[]
    gradeElevation: number
    roofHeightAt: RoofHeightQuery
    /** Left out means not known: only a stack on the lowest floor then goes to grade. */
    houseOutlines?: HouseOutlines
  }
  // core/scene/chimney-scene-node.ts
  export function deriveChimneyNodes(
    project: Project,
    roofHeightAt: RoofHeightQuery,
    houseOutlines?: HouseOutlines,
  ): ChimneySceneNode[]
  // exist: addFloor(name, options), planBasement(floors), setSiteGradeElevation, addWall, translateElements
  ```

- **RED cases.** House of 10000 by 6000 mm on a floor at 0, grade -600, stack of 610 mm:
  1. Stack at (10305, 3000), then `const { name, ...options } = planBasement(floors)` and `addFloor(name, options)`: the first segment starts at -600 on its base floor. Undo and redo keep it there.
  2. Basement first, stack second: -600.
  3. Two basements: -600.
  4. A stack inside the house, at (3000, 3000): 0 after the basement is added, and no node on the basement.
  5. A stack whose base floor is the basement: it starts at the basement floor, as today.
  6. A stack that straddles the outer wall: -600. A stack inside with its side on the inner wall face: 0. A stack outside with its side on the outer wall face, in a house turned by 30 degrees: -600.
  7. The basement has walls and rooms and reaches out under a stack that stands beside the ground floor: 0.
  8. A stack based on a second story over a ground floor at 0 with grade 0, outside the walls: it stays at its floor. The same with a basement under the ground floor.
  9. A split level: the lower half at -1200 with grade -1200, the upper half at 0, a stack outside with the upper half as its base: -1200.
  10. Two courtyards (a record whose purpose is open to the sky): one enclosed by a single ring-shaped room (its walls touch no outer wall), and one with rooms on all sides that share its walls: -600 in both. A stack in a closed room that stands in the hole of a ring-shaped room: 0.
  11. One deriver, one stack over a basement: `translateElements` moves the house over the stack, and the stack then starts at 0. A wall edit that leaves the stack outside gives the same chimney array.
  12. `chimneyExtent` with `houseOutlines` left out: as today for each case of the file.
- **Sweeps and fixtures in the same step:** none expected. `Current`: `chimney-scene-nodes.test.ts`, `chimney-roof-height.test.ts` ("gives the same chimney array after a wall edit"), `chimney-kind.test.ts`, `chimney-placement.test.ts`, the chimney tests of the SVG export.
- **Implementer may touch:** `core/chimney/chimney-extent.ts`, `core/chimney/chimney-ground.ts` (new, if the file grows), `core/model/story-below.ts`, `core/scene/chimney-scene-node.ts`, `core/scene/chimney-node-cache.ts`, `core/index.ts`. Do not edit a comment in `core/model/types.ts`: it is part of the published schema. The rule stands in the doc comment of `chimneyBottom` and in the format specification.
- **GREEN approach:** the lowest floor keeps its rule. Otherwise a stack goes to the lower of base and grade when no floor lies under the base floor that starts at or above grade, and a corner or the center of the footprint is outside every region of the base floor and of the floors below it. "Lies under" is the private `liesUnder` of `story-below.ts`; export a function from there that answers the first half. The node cache takes the rooms from `context.planGeometry`: build the regions from `room.outerPolygon` and `room.holes ?? []`, without rooms with `openToSky`; a point is inside when `pointInRegion` holds for one of them. A closed room that stands in a hole covers itself with its own outline. It adds to its key which stacks go to grade by the second rule, as text, so an unrelated wall edit keeps the array. Compute that only when the project has stacks and more than one floor. A floor with no entry in `planGeometry` is not known, so leave `houseOutlines` out then.
- **Commits:** `test: keep the foot of an outside chimney on the ground over a new basement`, `fix: take a chimney outside the house down to the ground when a basement lies under it`.
- [ ] RED, GREEN, BLUE

### Cycle 4: A room name moves with the walls of its room

- **Behavior:** a room that is moved or turned away from its pasted copy keeps its name, and the copy has none (decisions 6 and 7).
- **Kind:** red-green-blue. Hard: stored data.
- **Test files:** `core/commands/room-name-after-a-paste.test.ts` (new), `core/topology/carried-anchor.test.ts` (new).
- **Public signatures:**

  ```ts
  // core/topology/carried-anchor.ts (new)
  /**
   * Where the anchor of a record goes when at least two of its faces, and more than half of them,
   * are on walls that made one and the same rigid motion from `before` to `after`. Undefined when
   * they did not.
   */
  export function carriedAnchor(
    record: RoomRecord,
    before: readonly Wall[],
    after: readonly Wall[],
  ): Point | undefined
  // core/topology/room-records-rebind.ts
  export function rebindRoomRecords(
    project: Project,
    floorIds: readonly string[],
    /** The records whose anchor the command carried: they bind as before and keep their faces. Left out means none. */
    carriedRecordIds?: ReadonlySet<string>,
  ): Project
  // exist: buildClipboardSnapshot(floor, ids), instantiateClipboard(snapshot, offset, mintId), pasteEntities(floorId, entities),
  // translateElements(refs, delta), rotateEntities(ids, pivot, radians), dispatcherFor(project), recordOfLoopRoom(floor), loopFloor(id)
  ```

- **RED cases.** A room of 4000 by 3000 mm with the name "Parlor" and anchor in its middle, through the dispatcher; read the rooms with `deriveFloorPlanGeometry(floor, { records })`:
  1. Paste a copy at (300, 300), move the original by (-5000, 0): the original is "Parlor", the copy has no name, no record is unbound, and the anchor is inside the original.
  2. The same with the copy moved by (9000, 0).
  3. Paste at (300, 0), where three walls overlap: move the original, then in another run the copy. "Parlor" stays with the original in both.
  4. Paste at (2500, 2000): both runs.
  5. Paste at (300, 300), then turn the original a quarter turn about a point 8000 mm away; then by 30 degrees.
  6. Each of these with one undo after the last step: the document is as it was before that step. Redo gives the same document again.
  7. The room has a bay on its south wall, and the bay is copied with it: case 1.
  8. Move one wall of a room outward by 500 mm: the anchor stays at its coordinates.
  9. Paste at (300, 300) and at (300, 0). Move the original in steps of 100 mm and of 1000 mm, one command each, to the right, up, and diagonally, until it is 6000 mm away. Parlor is on the original at the end. The same with the copy moved in steps.
  10. After case 9 with the original moved, a command that carries no anchor (a new wall away from both rooms) writes the faces of the original into the record, and none of the copy.
  11. `carriedAnchor`: all four walls moved, three of four moved (moves), two of four (undefined), four walls with two different motions of two walls each (undefined), a wall that got longer counts as not moved, a wall that is gone counts as not moved, no wall moved (undefined), a record with no anchor (undefined), a record with a single face whose wall moved (undefined), a record with two faces whose walls moved together (moves).
- **Sweeps and fixtures in the same step:** none. `Current`: `core/commands/handlers/element-translate-command.test.ts`, `core/topology/room-records*.test.ts`, `core/commands/room-record-*.test.ts` (one network build for each changed floor, and records that stay the same objects), `tests/format/room-records-binding.test.ts`.
- **Implementer may touch:** `core/topology/carried-anchor.ts`, `core/commands/room-record-binding.ts`, `core/topology/room-records-rebind.ts`.
- **GREEN approach:** between the anchoring step and `rebindRoomRecords`, and under the same condition (the handler left `roomRecords` alone), replace the anchor of each record of a changed floor that `carriedAnchor` moves: at least two of its faces, and more than half of them, made one motion. One wall is not a room, so a record with one face stays. A record whose anchor was carried is left out of the rebind of that command: its room moved whole, so its faces stay as they are stored. Without this, a room that is moved across its copy in several steps takes the faces of the copy and loses its name. The next command that does not carry it rebinds it as today. Leave it out of the rewriting only: it still takes part in `bindRoomRecords`, so no other record gets its room. The image of the anchor under a wall's motion comes from the unit vectors along the wall before and after, and its two starts. Lengths are equal within `LENGTH_TOLERANCE_MM`, and images match with `pointsCoincide`. Keep the record object when its anchor stays, and the `roomRecords` array itself when no anchor moves (`element-translate-command.test.ts` compares it by identity). Split `apply` into named steps to stay under 40 lines. Do not touch the binding rule in `room-records.ts`.
- **Commits:** `test: keep the name of a room that is moved away from its pasted copy`, `fix: move the anchor of a room name with the walls of its room`.
- [ ] RED, GREEN, BLUE

### Cycle 5: A gable over a box bay stands on the front of the bay

- **Behavior:** the gable-end wall over a box bay is as thick as the front of the bay, stands in its plane, and shows its outside finish (decision 8).
- **Kind:** red-green-blue. Hard: geometry.
- **Test files:** `core/scene/roof-gable-over-a-box-bay.test.ts` (new).
- **Public signatures:**

  ```ts
  // core/bay/bay-expansion.ts
  /** The drawn walls of a floor and the facets of its bays; `floor.walls` itself when it has no bay. */
  export function wallsWithFacets(floor: BayFloor): readonly Wall[]
  // exist: houseFloor(bays, { roofs }), houseProject(...floors), southBay(overrides), nodesOf(graph, roofKind), RoofSceneNode.gableWalls
  ```

  `southBay({ type: 'box-bay' })` with no side angle has its front on the center line y = -600 from x = 2800 to 5200. Its outer face is y = -675 from 2725 to 5275. The house walls are 150 mm thick.

- **RED cases.** A gable roof on the outline (2725, -675), (5275, -675), (5275, 3000), (2725, 3000), with a gable on the south edge:
  1. The south gable wall has `thickness` 150 and `centerOffset` 75, and `outsideFallback` is `{ kind: 'wall-face', wallId: 'bay:bay-1:facet:1', side }` with the side that looks south.
  2. House walls of 300 mm: 300 and 150. A bay with its own `wallThickness` of 100: 100 and 50, with the outline moved to its outer face.
  3. The gable edge on the center line of the front: `centerOffset` 0.
  4. Its ends stand where the center lines of the side facets meet the front, as they do over drawn walls (compare the `parts` with those of the same roof over three drawn walls at the places of the facets).
  5. One deriver: a new `wallThickness` of the bay through a command gives a new roof node with the new thickness, and so does removing the bay (default thickness, no fallback). An edit of the window of a facet keeps the node.
  6. A gable over a drawn wall that also has a canted bay below it: as today.
- **Sweeps and fixtures in the same step:** none expected. `Current`: `roof-gable-walls.test.ts`, `roof-kind.test.ts`, `roof-kind-wall-ends.test.ts`, the porch roof tests (a porch gable passes `walls: []` and stays without a wall under it).
- **Implementer may touch:** `core/bay/bay-expansion.ts`, `core/scene/roof-gable-walls.ts` (`standOnFloor`), `core/scene/roof-kind.ts` (`floorKeyOf`).
- **GREEN approach:** both places ask `wallUnderEdge` and `endsOfWallsUnder` with `wallsWithFacets(floor)`. The drawn walls come first in the list, so a tie keeps its answer.
- **Commits:** `test: stand the gable over a box bay on the front of the bay`, `fix: give the gable over a box bay the thickness, place, and finish of the bay front`.
- [ ] RED, GREEN, BLUE

### Cycle 6: A porch ceiling and a porch deck stop at a bay

- **Behavior:** no part of a porch ceiling lies inside a bay window, and a deck level with the floor stops at the bay too (decision 9).
- **Kind:** red-green-blue. Hard: geometry and a cache.
- **Test files:** `core/bay/bay-ground.test.ts` (new), `core/scene/porch-around-a-bay.test.ts` (new, through `addPorch` and the bay commands).
- **Public signatures:**

  ```ts
  // core/bay/bay-ground.ts (new)
  /** The ground of each drawn bay: convex, counterclockwise, from the inner face of its host wall to the outer faces of its facets. */
  export function bayGrounds(floor: BayFloor): readonly (readonly Point[])[]
  // core/porch/porch-levels.ts
  export interface PorchContext {
    /* as today */ bayGrounds?: readonly (readonly Point[])[]
  } // left out means none
  // core/scene/porch-scene-node.ts: PorchNodeContext gets the same optional field
  // exist: startingPorch({ id, corners, walls, period }), addPorch(floorId, porch), PorchSceneNode.ceiling?.parts, .deck?.parts
  ```

- **RED cases.** `houseFloor([southBay()])` and a porch with corners (0, -75), (0, -2400), (8000, -2400), (8000, -75), Victorian (deck drop 50, plate 2700):
  1. The parts of the ceiling are convex and counterclockwise, do not overlap, and have an area of 17,482,721 mm² (within 10): the outline of 18,600,000 less the bay. No point on a grid of 50 mm that lies more than 1 mm inside the `outerPolygon` of the room is inside a part, and each other grid point inside the porch outline is.
  2. `ceiling.outline`, `deck.outline`, `deck.edge`, and `area` are as without the bay.
  3. The deck keeps its one part at a deck drop of 50. At a deck drop of 0 it leaves out the bay too.
  4. A plate height of 2600: the ceiling leaves out the bay. A plate height of 2800, above the tops of the walls: it does not.
  5. A box bay and a bow of 9 facets: case 1 without the number. A host wall with a construction profile, and a bay with its own `wallThickness`: the same.
  6. The porch covers half of the bay: only that half goes. Two bays under one porch. A bay beside the porch, and a bay on another floor: one part, as today.
  7. A bay that has no place on its wall and is set aside takes nothing out.
  8. One deriver: moving the bay along its wall gives a new porch node; a new window in a facet, and a new bay away from the porch, keep the node.
  9. `bayGrounds`: the corners outside the house are `SAMPLE_BAY_OUTER_CORNERS`.
- **Sweeps and fixtures in the same step:** none expected. `Current`: `porch-deck.test.ts`, `porch-deck-parts.test.ts`, `porch-beam-ceiling.test.ts`, `porch-roof-node-cache.test.ts`, `porch-deck-builder.test.ts`.
- **Implementer may touch:** `core/bay/bay-ground.ts`, `core/porch/porch-beam-ceiling.ts` (`porchCeiling`), `core/porch/porch-deck.ts` (`porchDeck`), `core/porch/porch-geometry.ts`, `core/porch/porch-levels.ts`, `core/scene/porch-scene-node.ts`, `core/scene/porch-kind.ts`, `core/index.ts`.
- **GREEN approach:** the outer face of each facet is its center line moved out by half its thickness, from `start` to `end` of `facetFaceSpans(bay, hostThickness, 'outer')`, with `effectiveWallThickness(hostWall)`. Add the two outer host corners moved square to the wall to its inner face, and take `convexHull`. `subtractConvexPolygons(part, grounds)` cuts each part. The ceiling cuts when `plateHeight` is at or below `floor.defaultCeilingHeight`, the deck when `deckTop` is at or above 0, both with `LENGTH_TOLERANCE_MM`. `porch-kind.ts` passes only the grounds whose box meets the box of the porch, and compares them by value in `isCurrent`.
- **Commits:** `test: end a porch ceiling and a level deck at the outside of a bay window`, `fix: leave the ground of a bay window out of the porch ceiling and a level deck`.
- [ ] RED, GREEN, BLUE

### Cycle 7: An image finish runs on without a step above a bay window

- **Behavior:** the courses of an image or a pattern on the wall above a bay line up with those of the wall beside it (ADR-0250: the image counts from world height zero).
- **Kind:** red-green-blue.
- **Test files:** `engine/scene/wall-head-band-uvs.test.ts` (new).
- **Public signatures:**

  ```ts
  // engine/scene/wall-prism.ts
  /** As buildWallPrism, for a wall that stands `bottom` millimeters above the floor. */
  export function buildRaisedWallPrism(
    node: WallSceneNode,
    ground: { footprint: WallFootprint; bottom: number },
    materials: MaterialProvider,
  ): THREE.Mesh
  // exist: buildFloorWalls({ walls, openings, materials }), wallFaceUv({ plan, height }, outwardNormal, placement), surfaceTableOf(mesh), isOverOpenStretch(mesh)
  ```

  The provider with an image on named sides is in `wall-face-uvs.test.ts` (`FaceImageProvider`); move it to `surface-uvs-test-support.ts` or write a small one.

- **RED cases.** `southBay({ headHeight })` on the house of the bay tests, tile 600 by 600 mm:
  1. Each vertex of both long faces of the band has the coordinates that `wallFaceUv` gives for its world place, for head heights 2200, 2050, and 2100, with floor elevations 0 and 3000.
  2. A vertex of the band and a vertex of the wall piece beside it at one place on the shared line have the same `v`, on the inside and on the outside, and also with a rotated tile (45 degrees) and a tile of 610 by 203 mm.
  3. The bounds of the band are as before: from the head height to the top of the wall.
  4. The band over a box bay and over a bow.
- **Sweeps and fixtures in the same step:** none. `Current`: `wall-head-band.test.ts`, `wall-builder-bay-head.test.ts`, `wall-face-uvs.test.ts`, `wall-prism*.test.ts`.
- **Implementer may touch:** `engine/scene/wall-head-band.ts`, `engine/scene/wall-prism.ts`.
- **GREEN approach:** `prismSections`, `faceQuad`, and `capSections` take a bottom and a top. `buildWallPrism` keeps its signature and calls the new function with bottom 0. `headBand` drops `translate`. No other builder moves a mesh after its coordinates are written.
- **Commits:** `test: line up an image finish above a bay window with the wall beside it`, `fix: measure an image finish above a bay window from the floor and not from the band`.
- [ ] RED, GREEN, BLUE

### Cycle 8: An export writes a short metric dimension as the plan does

- **Behavior:** a dimension under a meter is in centimeters or millimeters in the SVG, PNG, and PDF exports, as in the plan (decision 10).
- **Kind:** red-green-blue.
- **Test files:** `core/export/svg/svg-plan-short-dimensions.test.ts` (new), `core/export/svg/svg-plan-labels.test.ts`, `core/export/svg/svg-plan-exporter.test.ts`, `core/export/svg/svg-plan-exporter-units.test.ts`.
- **Public signatures** (exist): `new SvgPlanExporter().export(project, options?).content`, `svgPlanLabels(graph, preferences)`, `createDimension({ start, end, offset })`.
- **RED cases:**

  | Length (mm) | Text, metric |
  | ----------- | ------------ |
  | 4           | `4 mm`       |
  | 85          | `85 mm`      |
  | 114         | `11.4 cm`    |
  | 900         | `90.0 cm`    |
  | 1000        | `1.00 m`     |
  | 4250        | `4.25 m`     |

  And 114 mm and 2032 mm in imperial read as they do today (state the literal texts). Each text is read from the exported document.

- **Sweeps and fixtures in the same step:** three tests build the expected text with `formatLength`: `svg-plan-labels.test.ts` ("lists the name and area of a room, then the dimension texts"), `svg-plan-exporter.test.ts` ("labels the dimension with its formatted length at the line midpoint"), and `svg-plan-exporter-units.test.ts`. They state the literal text. Drop imports that nothing uses.
- **Implementer may touch:** `core/export/svg/svg-plan-labels.ts` (`dimensionLabel`).
- **GREEN approach:** `formatAdaptiveLength(dimension.length, preferences)`. The bounds of the drawing follow, because they come from the same labels.
- **Commits:** `test: expect a dimension under a meter in centimeters or millimeters in an export`, `fix: write the dimensions of an export in the units that the plan shows`.
- [ ] RED, GREEN, BLUE

### Cycle 9: An export puts a room label where it fits

- **Behavior:** the name and the area of a room stand on its floor in an export when the floor has a place for them, and both are always written (decision 11).
- **Kind:** red-green-blue. Hard: geometry, and a search that the plan uses too.
- **Test files:** `core/scene/room-label-place.test.ts` (new), `core/export/svg/svg-plan-exporter-room-label.test.ts`, `editor/plan/room-label-place.test.ts`.
- **Public signatures:**

  ```ts
  // core/scene/room-label-place.ts (new)
  /** Whether the box lies wholly on one piece of a floor, clear of its holes. */
  export function boxOnFloor(box: PlanBounds, floor: readonly PlanRegion[]): boolean
  export interface RoomLabelLines {
    /** The number of lines of the whole label. */
    readonly count: number
    /** How many of them show when the label stands at this place of the plan. */
    readonly shownAt: (place: Point) => number
  }
  /**
   * The label anchor of the room, or the first other place on its floor that shows more lines. Shows
   * none, at the anchor, when no place holds a line.
   */
  export function placeRoomLabel(
    room: RoomSceneNode,
    lines: RoomLabelLines,
  ): { place: Point; shown: number }
  // exist: roomLabels(room, preferences), svgPlanLabelBounds(label), roomLabelAnchor(room), roomFloor(room), roomLabelPlacement(room, viewport, options)
  ```

- **RED cases.** Rooms from `wallsAround('room', outline)` (114 mm walls), named "Parlor", metric:
  1. Two square rooms of 3000 mm joined by a passage: (0, 0), (3000, 0), (3000, 3000), (2100, 3000), (2100, 6000), (3000, 6000), (3000, 9000), (0, 9000), (0, 6000), (900, 6000), (900, 3000), (0, 3000). The anchor (1500, 4500) is in the passage, where the name does not fit. The export writes the name at (1500, 1500) and the area 320 mm below it.
  2. The L-shaped room of the existing test: the name, and in the unnamed room the area, stand at (3000, 600).
  3. In both, the `svgPlanLabelBounds` box of each line is on the floor.
  4. A closet of 1200 by 3000 mm has no place for the name: both lines are written, at the anchor (600, 1500).
  5. A room of 5000 by 4000 mm: the label is at its anchor (2500, 2000). With a stack of 610 mm in the middle it is at (1126, 2000), as today.
  6. When no place holds both lines, a place that holds the name wins over the anchor. Two shallow rooms joined by a narrow passage: (0, 0), (3000, 0), (3000, 800), (1900, 800), (1900, 6000), (3000, 6000), (3000, 6800), (0, 6800), (0, 6000), (1100, 6000), (1100, 800), (0, 800). The name stands at (1500, 400), and the area is written 320 mm below it even so.
  7. `placeRoomLabel`: it stops at the first place that shows all lines; it prefers the anchor on a tie; with nothing shown it gives the anchor and 0.
  8. In the plan (`editor/plan/room-label-place.test.ts`): the room of case 1 at scale 0.03 shows both lines at the screen place of (1500, 1500), and at 0.004 it is hidden. At 0.03 the passage is about 33 px wide and the name about 40 px. From 0.037 up the name fits in the passage, so the label stays at its anchor (1500, 4500). These two tests pass before GREEN: they pin the search of the plan while it moves.
- **Sweeps and fixtures in the same step:** `svg-plan-exporter-room-label.test.ts`: the label is "inside an arm, not in the notch", at (3000, 600) in place of (600, 3543). Two texts in `svg-plan-labels.test.ts` stay at `roomLabelAnchor(room)`, because their rooms have space. `Current`: every `room-label*.test.ts`, `label-layout.test.ts`, and `draw-plan*.test.ts` of `editor/plan/`.
- **Implementer may touch:** `core/scene/room-label-place.ts`, `core/export/svg/svg-plan-labels.ts`, `editor/plan/room-label.ts`, `core/index.ts`.
- **GREEN approach:** move `labelPlaces`, `fullestPlacement`, and the test of `lineOnFloor` out of `editor/plan/room-label.ts` into the new file. The plan passes a `shownAt` that projects the place and measures in pixels as today (`placementAtAnchor` at that place), so none of its numbers change. The export passes one that builds the lines at the place and tests each `svgPlanLabelBounds` box: 2 when both fit, 1 when the first line fits, else 0. `roomLabels` then writes all lines at the place.
- **Commits:** `test: put the room label of an export where both of its lines fit`, `fix: look for the place of a room label in an export as the plan does`.
- [ ] RED, GREEN, BLUE

---

## After the cycles (coordinator)

- **Whole chain:** typecheck, lint, format:check, the full test run with `--testTimeout=30000`, build, `pnpm rgb:audit`.
- **Scene pictures.** Refresh darwin and linux only for what moves, after looking at each difference. `scene-bay-and-bow` has a bay with a head height: it moves only if the wall has an image or a pattern. No fixture is known to have a porch over a bay, a gable over a box bay, a basement under an outside stack, or a turned house with a stack. One new picture is worth its cost: a house turned by 30 degrees with a stack at the gable end over a basement, a box bay with its own gable, and a porch around a canted bay, with a brick image on the walls.
- **Journeys.** One new journey: draw a room, name it, copy and paste it, move the original, and read the name in the inspector and in the export. Run `close-doors-and-windows.spec.ts` and `walk-follows-the-active-floor.spec.ts`, which watch a door swing: a view that relied on the wrong side needs another pose. Run also `export-plan-svg.spec.ts`, `paste-on-active-floor.spec.ts`, `place-chimney-stack.spec.ts`, `place-a-bay-window.spec.ts`, and `draw-a-porch.spec.ts`.
- **By eye:** open a start-hinged and an end-hinged door in the walk mode beside the plan.
- **Spec check:** the specs were edited with this plan. If a cycle changes a behavior in review, change the specs and ADR-0329 with it.
- **Issues:** none exists for these nine defects. The pull request text describes each one.

## Left out

- **The own motion of folding, pivot, and double doors.** They still turn as one leaf (ADR-0128). Cycle 1 only puts that leaf on the right side.
- **A stack drawn on an upper story outside the walls** stays there (decision 5).
- **A porch ceiling that crosses a room which is not a bay,** for example after a wall was moved over a porch. The porch and the house then lie on each other, and the user has to redraw one of them.

## Open questions and their defaults

1. A stack that stands half in an exterior wall, over a basement: down to the ground, or on its base floor? Default: down to the ground.
2. A stack inside the house, after a basement is added: carried down to the basement, or left on its floor? Default: left on its floor; the user can set its base floor.
3. A sideways paste where original and copy share walls: who keeps the name? Default: the room that had it before the paste.
4. A room label that fits nowhere in an export: drop the area as the plan does, or write both lines? Default: write both.
5. A deck lower than the floor, under a bay: cut it, or let it pass? Default: it passes, because the bay may hang over it.
