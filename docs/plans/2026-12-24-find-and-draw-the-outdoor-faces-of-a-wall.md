# Find and Draw the Outdoor Faces of a Wall: Implementation Plan

Each cycle runs as red-green-blue: a failing test, the least code that passes it, then a review with `pnpm green:proof --commit HEAD` and a refactor commit (or an empty marker commit). The test author sees only the public signatures of this plan.

**Goal:** the core names the stretches of each wall side that stand in the weather (#1407), and the 3D view gives those faces an address of their own and draws their cladding: the wall's own, else the story's, else the paint of the whole side.

**Design:** ADR-0296 and the section "Exterior wall types and cladding finishes" of `docs/specs/2026-06-29-finishes-system.md`, steps 1 and 2 of its build order. Read "Outdoor faces", "Which surfaces take a cladding", and "The 3D view" first. This plan needs no decision record of its own.

**Architecture:** `outdoorFaces(geometry)` in `core/scene/` reads the plan geometry of a story. `outdoorFaceDrawList` in `core/paint/` names the refs a face draws, in order. A new engine module joins both to finished wall sections, so no geometry changes. A section keeps two refs: `ref` is what it draws, `pickRef` is what a click gives.

**Tech stack:** TypeScript, Vitest, Three.js (engine only), Playwright (one new scene picture, after the cycles).

## Global constraints

- `core/` imports no React and no Three.js; `engine/` is the only Three.js importer.
- No stored field, no new command, no new control, and no schema revision. The two new paint keys get their schema text and their controls in #1408. Until then only tests and the scene harness store them.
- No product path may store a new key before #1408. That is why cycle 8 comes before cycle 9.
- ESLint: 40-line functions, 300-line files (blank lines and comments not counted), 3 parameters, complexity 10, no magic numbers, no nested ternary.
- US spelling, no em-dashes, invented buildings only, no names of other planner products.
- `refactor:` commits never edit test bodies. No commit has a trailer. Never use `git stash`.

## Order with the other lane

The work on wall tops under roofs (#1342) changes the wall prism, the opening walls, the junction fills, and the bay head bands. It lands first.

- Cycles 1 to 4 touch none of its engine files, so they can go first.
- Cycle 4 edits `core/scene/porch-roof-node.ts`, which Tasks 2 and 3 of the wall top plan also change; Task 3 gives the porch roof the real walls of the floor. Keep the edit to `porchGableWall`. After the rebase run `core/scene/porch-roof-node.test.ts` again: a porch gable over a house wall must still have an empty `outsideFallbacks`.
- Rebase onto it before cycle 5. If it has not landed by then, cycles 5 to 10 still work on today's builders.
- The join of cycle 5 maps finished sections by their `ref`. It works for any number of sections on one side, so the extra step faces of a cut wall top need nothing from this work, as long as they carry the wall face ref.

## Facts this plan relies on

A throwaway prototype of cycles 1 to 9, now deleted, gave these.

1. The rule of the spec gives the table of cycles 2 and 3 for every case listed there. The cases with a room record ran in a second probe of the rule alone, on the real `deriveFloorPlanGeometry`, and give the table only when the record binds to its room (see the note under the table of cycle 2).
2. A wall face carries its texture coordinates only when `withWallFaceUvs` (`engine/scene/surface-uvs.ts`) finds a `wall-face` ref. It reads `section.ref`, which can now be a `story-exterior` ref. It must read the side from `section.pickRef ?? section.ref`, or a story cladding draws with no coordinates.
3. The fill of a tee on a straight wall touches the outer face at one point, for walls of equal and of unequal thickness. So no neutral side shows on the outdoor face.
4. `surfaceDrawnAs` looks only at the paint store. In the product every image comes from a paint entry (`paintAssignments`, `bridge/react/surface-images.ts`). Some tests pass `images` with no paint, and those images vanish from outdoor faces. Cycle 6 repairs these fixtures; the product rule stays.
5. An unpainted face draws the first ref of its list. The provider gives the same neutral look for any unpainted ref of a role, so scenes with no cladding do not change.
6. The perceived-color readout hides when the sampled surface differs from the active one. Cycle 8 must therefore turn back the surface it samples as well as the active surface.
7. With the whole prototype in place, 118 unit test files that touch these surfaces ran, and six failed: `core/paint/surface-drawn-as.test.ts`, `core/scene/roof-gable-walls.test.ts`, `engine/scene/roof-gable-builder.test.ts`, `engine/scene-view/story-band-finish.test.ts`, `engine/scene-view/story-band-pick.test.ts`, and `engine/scene-view/scene-view-moved-floor-finish.test.ts`. `core/scene/porch-roof-node.test.ts` still passed but asserts on a field that goes away. Each is assigned to a cycle below. The full suite was not run to its end.

## Review focus

1. No face toward a room ever draws the story cladding: partitions, stubs, a wall that stands free in a room, both faces of the band over a bay (cycles 3, 5).
2. A porch gable takes trim, never the story cladding (cycle 4).
3. A change of room purpose rebuilds the walls of the story; a rename does not (cycle 6).
4. A click never makes an exterior-region ref the active surface (cycles 8, 9).
5. A scene with no cladding entry looks as before (cycles 5 to 7).

---

## Cycle 1: a face draws the first painted surface of its list

**Test files:** `core/paint/surface-drawn-as.test.ts`, new `core/paint/outdoor-face-surfaces.test.ts`, `core/model/paint.test.ts`.

**Implementer may touch:** `core/model/paint.ts`, `core/paint/surface-drawn-as.ts`, new `core/paint/outdoor-face-surfaces.ts`, `core/index.ts`, `engine/scene/roof-builder.ts`, `engine/scene/roof-gable-builder.ts` (call sites only).

**Public signatures** (all from `core/index.ts`):

```ts
// SurfaceRef gains one member. Its key is `story-exterior:<floorId>`.
| { kind: 'story-exterior'; floorId: string }

export type SurfaceDrawList = readonly [SurfaceRef, ...SurfaceRef[]]
/** The first surface of the list with a paint entry, or the first of the list when none has one. */
export function surfaceDrawnAs(paint: Project['paint'], surfaces: SurfaceDrawList): SurfaceRef

/** The outdoor faces of one side of a wall: { kind: 'wall-face', wallId, side, region: 'exterior' }. */
export function exteriorRegionRef(wallId: string, side: 'left' | 'right'): SurfaceRef
/** The wall's own cladding, the story cladding, then the whole side. */
export function outdoorFaceDrawList(
  wallId: string,
  side: 'left' | 'right',
  floorId: string,
): SurfaceDrawList
```

**RED cases:**

- With entries for the first, second, and third surface of a list, each alone and all together, the first with an entry wins. An empty store, no store, and a one-item list give the first surface.
- `surfaceKey` of a story ref is `story-exterior:f1`; of an exterior region it is `wall-face:w1:left:exterior`.
- `surfaceKeyOwnerId` of the story key is `f1`, and of the region key of the facet `bay:bay-1:facet:0` it is that facet id.
- `outdoorFaceDrawList` gives the three refs in order.

**Fixtures in the same RED step:** the calls with a separate fallback in `surface-drawn-as.test.ts` become lists.

**GREEN:** `find` over the list with `Object.hasOwn`. The two engine callers pass `[surface, fallback]`; in the gable builder spread the fallback only when it is there, until cycle 4. `surfaceKeyParts` treats the new kind like `floor`.

**Commits:** `test: draw the first painted surface of a list, and name the surfaces of an outdoor face` / `feat: draw the first painted surface of a list, and name the surfaces of an outdoor face`

## Cycle 2: the outdoor faces of a wall beside a room

**Test files:** new `core/scene/outdoor-faces.test.ts`.

**Implementer may touch:** new `core/scene/outdoor-faces.ts`, `core/index.ts`.

**Public signatures:**

```ts
export interface OutdoorFace {
  /** As a `wall-face` ref takes it, with no `wall:` prefix. */
  wallId: string
  side: 'left' | 'right'
  /** Along the wall from its start, in millimeters. */
  fromMm: number
  toMm: number
}
export function outdoorFaces(geometry: FloorPlanGeometry): OutdoorFace[]
```

`FloorPlanGeometry` comes from `deriveFloorPlanGeometry(floor, { records })`.

**RED cases.** The house is a loop of walls 100 mm thick, 6000 by 4000 mm, drawn counterclockwise from the origin: `south`, `east`, `north`, `west`. Compare as a set, with distances to the nearest millimeter.

| Case                                                                                 | Outdoor faces                                                                           |
| ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| The house                                                                            | `right` of each wall, whole length                                                      |
| The same with `south` drawn the other way                                            | `south` has `left`; the rest as before                                                  |
| A partition from (3000, 0) to (3000, 4000)                                           | the same four; one face for `south`, 0 to 6000, though a junction cuts it; no partition |
| A neighbor room on the east wall, y 1000 to 3000, x 6000 to 8000                     | `east` right 0 to 1000 and 3000 to 4000; `right` of the three new walls                 |
| A yard of three walls north of the house, from (0, 4000) to (6000, 4000), no purpose | none on `north`; the outer side only of the yard walls                                  |
| That yard with a room record of purpose `courtyard`, then `light-well`               | `north` has its yard side, and the yard walls have both sides                           |
| A ring of walls from (2000, 1000) to (4000, 3000) in the house, no purpose           | the four house faces only                                                               |
| That ring with a record of purpose `courtyard`                                       | the four house faces, and the inner side of each ring wall                              |
| `houseFloor([southBay()])` from `core/bay/bay-house-test-support.ts`                 | `south` right 0 to 2800 and 5200 to 8000, nothing across the bay; `right` of each facet |
| The house with a record that stores a custom outline at the inner faces of its walls | the same as without the outline                                                         |
| A wall drawn on part of `south`, and a wall with no length                           | none for either                                                                         |

The form of a room record is in `core/scene/scene-graph-open-to-sky.test.ts`. A record of that form binds only when its `boundary` names every wall of the room and no other: the yard record lists `north` and the three yard walls, and a record of a room with a stub on one of its walls lists the stub too. Its `floorId` must be the id of the floor.

In each case with a record, also expect that a room of `geometry.rooms` has the `recordId` of that record, so that the case cannot pass with a record that did nothing. An empty `geometry.setAside.unboundRecordIds` is not enough: a record with another `floorId`, or with none, is left out and is not listed there.

**GREEN:** for each wall of `network.walls`, take its edges that are not loop edges, in order. The positive side is `left`. A side of an edge has the room of the face stretch (`network.faces`) that holds the middle of the edge. It is outdoors when that room is open to the sky, or when it has no room and the other side has one. Join edges that follow each other (`previous.to === next.from`) with the same outdoor side. An edge with no room on either side gives nothing in this cycle.

**Commits:** `test: find the outdoor faces of a wall beside a room` / `feat: find the outdoor faces of a wall beside a room`

## Cycle 3: the outdoor faces of a wall with no room beside it

**Test files:** new `core/scene/outdoor-faces-with-no-room-beside.test.ts`.

**Implementer may touch:** `core/scene/outdoor-faces.ts`.

**RED cases,** on the house of cycle 2 (its own four faces stay as they are in each):

| Case                                                                      | Outdoor faces of the added walls                     |
| ------------------------------------------------------------------------- | ---------------------------------------------------- |
| A garden wall at y = 9000                                                 | both sides, whole length                             |
| A wall from (6000, 2000) to the wall of a second house at x = 9000        | both sides                                           |
| A stub from (3000, 0) to (3000, 2000)                                     | none                                                 |
| A free-standing wall from (1000, 2000) to (3000, 2000)                    | none                                                 |
| A wall from (3000, 2000) out through `south` to (3000, -2000)             | both sides from 2000 to 4000 only                    |
| A wall on the line of `south` from (-3000, 0) to (9000, 0), drawn last    | both sides, 0 to 3000 and 9000 to 12000              |
| A ring in the room, a stub on its outer side, and a stub inside it        | none                                                 |
| A wall from `west` to that ring                                           | none                                                 |
| A wall that ends free inside a ring with the purpose `courtyard`          | both sides                                           |
| Three walls of the house with no fourth, so no room                       | both sides of each                                   |
| A stub in the house with a stored custom outline that leaves the stub out | none: the ring of the walls decides, not the outline |

Two cases need a room record: the wall in the `courtyard` ring and the stub under the custom outline. The rule of cycle 2 holds for both. The record lists the four walls of the room and the added wall that touches them, and the case also expects a room with its `recordId`. With only the four walls the record does not bind: the first case can then never pass, and the second passes even for code that reads the stored outline.

**GREEN:** for such an edge, and for no other, ask whether its middle lies in a roofed room: some room of `derivePlanRooms(network)` with `geometry.rooms[index].openToSky !== true` whose ring and holes hold the point (`pointInRegion`). The two lists have the same order. Do not read `geometry.rooms[].polygon`. Derive the rings once for a call, and only when an edge needs them.

**Commits:** `test: find the outdoor faces of a wall with no room beside it` / `feat: find the outdoor faces of a wall with no room beside it`

## Cycle 4: a gable over a clad story draws the story cladding

**Test files:** `core/scene/roof-gable-walls.test.ts`, `core/scene/porch-roof-node.test.ts`, `engine/scene/roof-gable-builder.test.ts`.

**Implementer may touch:** `core/scene/roof-gable-walls.ts`, `core/scene/porch-roof-node.ts`, `engine/scene/roof-gable-builder.ts`.

**Public signature:** `GableWallNode.outsideFallbacks: readonly SurfaceRef[]` replaces `outsideFallback?: SurfaceRef`. It holds the refs that follow the gable's own.

**RED cases:**

- With a wall under the edge: `outdoorFaceDrawList` of that wall, its exterior side, and the floor of the roof. Test it for a wall drawn each way.
- With no wall under the edge: the story cladding alone.
- A porch gable: an empty list, with and without a house wall under its edge.
- The gable builder draws the outside with the gable's own entry, else the region entry of the wall below, else the story entry, else the whole side entry. The inside never takes any of them.
- A click on the outside still gives the `gable-wall` ref.

**Fixtures in the same RED step:** lines that name `outsideFallback` in the three files (they are type errors too): 81, 118, 124, 144, and 145 of the first, 84 and 103 of the second, 201, 212, 297, and 325 of the third.

**GREEN:** build the list in `gableWallNode`. `porchGableWall` must set `outsideFallbacks: []`; without that line the spread of the roof node would clad a porch gable.

**Commits:** `test: draw the cladding of the story on a gable with no finish of its own` / `feat: draw the cladding of the story on a gable with no finish of its own`

## Cycle 5: a wall piece draws the cladding of its outdoor face

**Test files:** new `engine/scene/outdoor-wall-faces.test.ts`, `core/scene/outdoor-faces.test.ts` (the `outdoorFaceAt` cases only).

**Implementer may touch:** `core/scene/outdoor-faces.ts`, `core/index.ts`, new `engine/scene/outdoor-wall-sections.ts`, `engine/scene/wall-builder.ts`, `engine/scene/wall-prism.ts`, `engine/scene/surface-uvs.ts`. After the rebase also `engine/scene/wall-cut-top.ts` and `engine/scene/wall-opening-cut-top.ts`, for the call of the join only. The band over a bay is built with `wall-cut-top.ts` too, and it must not get the join.

**File size:** `wall-builder.ts` has 292 of its 300 counted lines (measured before the rebase), so the join and its helpers go in `outdoor-wall-sections.ts`, and `wall-builder.ts` gains only the input field and the calls. If it still passes 300, move `buildJunctionFills` and `fillHeight` to `engine/scene/junction-fill-builder.ts` in the refactor commit.

**Public signatures:**

```ts
// core
/** The outdoor face that holds a place on a side of a wall; both ends of a face count as on it. */
export function outdoorFaceAt(
  faces: readonly OutdoorFace[],
  place: { wallId: string; side: 'left' | 'right'; alongMm: number },
): OutdoorFace | undefined
// distanceAlongWall(wall: WallSceneNode, point: Point): number is now exported from core/index.ts

// engine/scene/outdoor-wall-sections.ts
export interface OutdoorWalls {
  readonly faces: readonly OutdoorFace[]
  readonly paint: Project['paint']
}

// engine/scene/wall-builder.ts: WallBuildInput and FloorWallsInput gain
outdoor?: OutdoorWalls
```

**RED cases,** through `buildFloorWalls({ walls, openings, materials, outdoor })` with nodes and `outdoorFaces` of one derived project, and `RecordingProvider` to read what each face group was asked for:

- `outdoorFaceAt`: in a face, at each end, between two faces of one side, on the other side, on another wall.
- An outdoor face draws the region entry, else the story entry, else the whole side entry. The other face of the wall draws the whole side and never the story entry.
- The story entry of another floor draws nothing here.
- The same for a wall with a window and a door: the pieces above and below the openings too. Reveals and tops keep the neutral look.
- A wall with a neighbor room along part of its side: the covered piece is not clad, the pieces beside it are.
- A partition stub and a free-standing wall in a room stay neutral.
- The band over a bay draws the whole side on both faces, with a story entry in the store.
- A story entry with a pattern gives the face texture coordinates, equal to those that the same pattern gives as a whole side entry (fact 2).
- A tee on a clad wall: no neutral triangle with an area lies in the plane of the outdoor face across the junction.
- `surfaceTableOf` still gives the whole side for every face. The address of a click changes in cycle 9.
- Without `outdoor`, the result is the same as today.

**Fixtures:** none expected. The builder gets no faces from the scene view until cycle 6.

**GREEN:** `outdoorFaceSection(section, floorId, paint)` returns the section with `ref: surfaceDrawnAs(paint, outdoorFaceDrawList(...))` and `pickRef: section.ref`. `withOutdoorFaces(sections, { host, path }, outdoor)` finds the middle of the edge, measures it along the host wall with `distanceAlongWall`, and maps each section whose `ref` is a wall face that `outdoorFaceAt` finds. Split `buildWallPrism` into the sections of a piece and the mesh of sections, so that `buildWalls` can put the join between them. `buildWallPrism` keeps its signature for the band over a bay. The floor id is `WallSceneNode.floorId`. Apply fact 2 in `withWallFaceUvs`. If the other lane builds the sections of a cut wall in `wall-cut-top.ts` or `wall-opening-cut-top.ts`, call the join where the finished sections meet `withWallFaceUvs`.

**Commits:** `test: draw the cladding of a wall on its outdoor faces only` / `feat: draw the cladding of a wall on its outdoor faces only`

## Cycle 6: the walls of a story follow a change of its outdoor faces

**Test files:** `engine/scene-view/wall-element-builder.test.ts`, new `engine/scene-view/scene-view-outdoor-faces.test.ts`.

**Implementer may touch:** `engine/scene-view/wall-element-builder.ts`, `core/scene/outdoor-faces.ts` and `core/index.ts` (a value comparison, if it goes there).

**Public signatures:** none new. `FloorBuildContext.planGeometry` and `FloorBuildContext.paint` exist.

**RED cases.** Derive every graph of one view with one `createSceneGraphDeriver`, which keeps the nodes that an edit does not touch; a fresh `deriveSceneGraph` makes new wall nodes and hides the case.

- In a scene view with a story entry in the paint, the outer walls draw it and the room side does not.
- After `setRoomPurpose` makes a yard beside the house a Courtyard, the house wall along it is clad; back again, it is not. No wall node changes in this edit, so only the comparison of the faces can catch it.
- Adding a room against the outside of a wall takes the cladding off the covered stretch.
- After `setRoomName`, the wall group is the same object as before.
- `wallBuilder.reconcile` with equal faces from a new geometry object returns the previous build. A different side, start, end, or wall id rebuilds.
- With `planGeometry` undefined the walls build as today.

**Fixtures in the same RED step:** tests that put an image on a wall with no paint entry (fact 4) get a paint entry for the same ref, a `tiledImageTreatment`. These are `engine/scene-view/story-band-finish.test.ts` ("the pattern on the band", and the image row of "the band in a view that is up to date") and `engine/scene-view/scene-view-moved-floor-finish.test.ts` ("still runs on over the band below the floor"). `inputOf` and `sceneOfHouse` already take `paint`.

**GREEN:** compute `outdoorFaces(planGeometry)` in `reconcile`, pass it with the paint to `buildFloorWalls`, keep it in the build record, and compare the four fields of each face. The identity of `materials` already changes with the paint.

**Commits:** `test: rebuild the walls of a story when its outdoor faces change` / `feat: rebuild the walls of a story when its outdoor faces change`

**Review of the cycle:** it found nothing to correct in the product code, so this cycle has no correction step and no further `feat:` or `fix:` commit. It found one more fixture of the kind of fact 4, which the list above leaves out because its test still passed: `engine/scene-view/scene-view-bay-facet-image.test.ts` gave an image with no paint entry, and the room face of the facet still drew it. The fixture now gives the paint entry, and the test looks at the outdoor face of the facet (`test: check the image on the outdoor face of a bay facet`). The fixtures of `engine/scene-view/scene-view.test.ts`, `engine/scene-view/scene-view-resources.test.ts`, and `bridge/react/framed-scene-reconciler-images.test.ts` also give an image with no paint entry. They stay as they are: the first two and the one-wall graph of the third have no plan geometry, so they have no outdoor faces, and the derived graph of the third is used only to tell which floors are built again.

## Cycle 7: the strip between two stories draws the cladding of the wall above it

**Test files:** `engine/scene-view/story-band-finish.test.ts`.

**Implementer may touch:** `engine/scene/room-slab-band.ts`, `engine/scene/room-builder.ts`, `engine/scene-view/room-element-builder.ts`, `engine/scene/outdoor-wall-sections.ts`.

**Public signature:** `buildRoomShell(node: RoomSceneNode, materials: MaterialProvider, paint?: Project['paint']): THREE.Group`.

**RED cases:**

- With a story entry on the upper floor, the strip under each outer wall looks like the wall face above it, and the pattern runs on (`expectTheSamePattern`). The same for the three facets of a bay (`houseWithOriel`).
- With a region entry on one of two walls in line, the strip under that wall takes it and the strip under the other takes the story entry.
- The story entry of the lower floor does not reach the strip of the upper floor.
- With only a whole side entry, the strip draws that, as today.
- A strip under no wall stays neutral.
- A change of the story entry alone, in a view that is up to date, changes the strip and the wall together, and back.

**Fixtures in the same RED step:** the test "is asked for with the role and surface of the wall face" expects `exteriorRegionRef` of the wall, the first ref of the list.

**GREEN:** pass the paint and `node.floorId` down to `bandSection`, and wrap its wall face section with `outdoorFaceSection`. Every face in `outerWallFaces` has no room on its other side, so all of them are outdoors.

**Commits:** `test: run the cladding of a wall down over the floor structure` / `feat: run the cladding of a wall down over the floor structure`

## Cycle 8: a click on an outdoor face makes the whole side active

**Test files:** `bridge/react/scene-selection-paint-target.test.ts`.

**Implementer may touch:** `bridge/react/scene-selection.tsx`.

**Public signature:** none new. `commitSelectionAt(event, deps)` takes `pick` in its deps, so the test gives it a stub that returns an exterior-region surface and a wall element.

**RED cases:**

- The active surface becomes `{ kind: 'wall-face', wallId, side }` with no `region`, on the first click and on a click on the wall that is already selected.
- `perceivedColor.requestSample` gets the same ref (fact 6).
- A `wall-face` ref with another region passes through unchanged, as today.

**GREEN:** one helper in this file maps an exterior-region ref to its whole side before both uses. `commitSelectionAt` is at the complexity limit, so the branch cannot go into it. `wholeSurfaceOf` does not change: its tests pin that a region stays. #1408 replaces the helper with its rule for the paint target.

**Commits:** `test: keep the whole side of a wall active after a click on its outdoor face` / `feat: keep the whole side of a wall active after a click on its outdoor face`

**Review of the cycle:** it found nothing to correct in the product code, so this cycle has no correction step and no further `feat:` or `fix:` commit. The active surface and the color sample both take the mapped ref, the other wall regions and the roof refs pass through as before, and nothing is stored or dispatched. `commitSelectionAt` is the only product path that turns a pick into an active surface, so review focus 4 holds with this one helper. After the refactor commit the tests of the cycle were made tighter, in `test: keep the side of the wall on a click on either outdoor face`: the two click cases run for the right side as well as the left, so a mapping that always answers with the left side fails, and they ask for a whole side with no `region` key. That commit passes on the code of the cycle as it stands, so no code follows it. It comes after the refactor commit of this cycle and before the first test commit of cycle 9, which is the order the commit audit accepts.

## Cycle 9: a click on an outdoor face picks the outdoor face

**Test files:** `engine/scene/outdoor-wall-faces.test.ts`, `engine/scene-view/story-band-pick.test.ts`.

**Implementer may touch:** `engine/scene/outdoor-wall-sections.ts`, `engine/scene/surface-uvs.ts` (only if a coordinate test fails).

**Public signatures:** none new. `pickScene(raycaster, root)` gives `{ element, surface }`.

**RED cases:**

- A pick on an outdoor face gives `exteriorRegionRef(wallId, side)`, whether or not anything is painted. The element is the wall, as before.
- A pick on the room side of the same wall gives the whole side.
- A pick on either face of the band over a bay, on a stub, and on a wall between two rooms gives the whole side.
- A pick on the strip gives what a pick on the wall above it gives.

**Fixtures in the same RED step:** in `story-band-pick.test.ts` the faces that `expectBandToPickTheWall` compares with become `exteriorRegionRef`. In `outdoor-wall-faces.test.ts` the case "still gives the whole side for every face" changes. The shared helper `faceOf` stays a whole side, because the finish tests use it. The other pick tests build graphs by hand with no plan geometry and did not change.

**GREEN:** `outdoorFaceSection` sets `pickRef: exteriorRegionRef(...)`.

**Commits:** `test: pick the outdoor face of a wall with a click on it` / `feat: pick the outdoor face of a wall with a click on it`

## Cycle 10: a two-story house in two claddings for the scene harness

**Test files:** `app/harness-paint-story-joint.test.ts`.

**Implementer may touch:** `app/harness-paint.ts`.

**Public signature:** `resolveHarnessPaint('story-cladding')`.

**RED case:** it gives `treatmentForPattern` of the built-in pattern `slate` under the story ref of `ground` and of `wood-shingles` under the story ref of `upper`, and nothing else.

**GREEN:** one more entry in `NAMED_PAINT_STORES`, and its name in the comment of `resolveHarnessPaint`. The two patterns exist today; the cladding registry of #1408 can replace them.

**Commits:** `test: give the story joint scene a cladding for each story` / `feat: give the story joint scene a cladding for each story`

---

## After the cycles

The coordinator does these.

1. **One new scene picture.** In `e2e/tests/scene-visual-regression.spec.ts`, in "The joint between two stories": `captureShell(page, '&scene=story-joint&paint=story-cladding', snapshotOfPieces('scene-story-joint-clad-webgl.png'))`. The front wall of the upper story has a tee where a partition meets it, so the picture shows a tee, a corner, and the strip on clad walls. Look for a neutral patch at the tee and a neutral line on the strip. Take the darwin file on the development Mac and the linux file from `refresh-scene-baselines.yml`, in one `test(e2e):` commit.
2. **No other picture moves.** No existing scene stores a cladding. `scene-story-joint-painted-webgl.png` is the one to watch, because it draws an image and a color on two outdoor faces through the new list. A picture that moves is a defect until it is explained.
3. **No browser journey.** No control stores a cladding yet. The journey belongs to #1408.
4. **Before the pull request:** the full check chain, `pnpm green:proof` over the range after the rebase, and `pnpm rgb:audit`. The body closes #1407 and the issue for the 3D view, once that one is filed.
5. **Timing.** This merges before #1408, which reads the ref of a click.

## Defaults taken

1. **The floor id comes from the wall node.** The spec puts it in `WallBuildInput`. Each `WallSceneNode` already names its floor, and a second copy could disagree.
2. **The type of the draw list holds at least one surface,** so `surfaceDrawnAs` always has an answer.
3. **`outdoor` is optional in the builder input.** Code that builds walls with no plan geometry keeps the whole sides.
4. **The outdoor faces are derived in each reconcile of the wall kind,** and compared by value. No cache is added; measure before adding one.
5. **A porch gable never takes the story cladding,** because porch trim takes a color only.
6. **The perceived color is sampled for the whole side** until #1408. The issue names only the active surface.
7. **The harness uses a roofing slate on a wall.** It is a stand-in to tell two stories apart, not a cladding that a control offers.

There is no open question for the owner.

## Left out

- The registry of claddings, the controls, and the rule for the paint target: #1408 and #1412.
- The band on the plan: #1409. Pictures of a clad building with the new motifs: #1411.
- The strip between stories toward a courtyard, and the strip of a room with a custom outline. Neither has an outer wall face today, so both stay neutral.
- The end face of a wall that stops free and the sides of a junction fill, which stay neutral.
- Corner boards, closers at brick corners, and relief.
- The near-wall fade toward a courtyard: #858.
