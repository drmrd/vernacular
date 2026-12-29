# Correct Junctions and Room Areas Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review`, then `/refactor` or an empty marker commit. The coordinator proves each `fix:` commit.

**Goal:** Walls of different thickness meet without notches, points, or holes; the area and outline of a room match its drawn walls; a door beside a junction stays open on the plan and in 3D; and an exported plan shows the same walls as the plan.

**Architecture:** One new core function, `wallJunctions`, resolves every junction once and returns the footprints and the fills together. The wall network, the plan cut, and the 3D walls read it. The room walk reads the footprints, so outlines follow the drawn walls. The export fills the rings of `cutWalls`. Nothing new is stored, so the schema revision does not change.

**Tech Stack:** TypeScript, Vitest, Three.js (engine only).

**Design:** `docs/knowledge/decisions/ADR-0331-a-thinner-wall-leaves-the-corner-of-thicker-walls-whole.md`. Read it first, then rules 8 and 9 of ADR-0320. "Decision N" below means a numbered decision of ADR-0331.

## Global Constraints

- `core/` imports no React and no Three.js; `engine/` is the only Three.js importer.
- Do not edit product code in `core/roof/`. The only test file there that this plan changes is `core/roof/gable-wall-miter.test.ts`, in the sweep of Task 3. The branch `fix/cut-wall-tops-to-the-roof` changes wall tops at the same time. It has changed `engine/scene/wall-prism.ts` and will change `engine/scene/junction-fill-builder.ts`, `engine/scene/wall-head-band.ts`, and `engine/scene/wall-builder.ts`. Keep changes in those files to call sites, and put new code into new modules.
- ESLint limits: 40-line functions, 300-line files (blank lines and comments not counted), 3 parameters, complexity 10, no magic numbers, no nested ternary. `core/topology/wall-footprint.ts`, `core/export/svg/svg-plan-exporter.ts`, and `engine/scene/wall-builder.ts` are at the limit: they only shrink or delegate.
- Wall geometry runs on every pointer move. The counts in `tests/performance/*.json` stay as they are or go down. A junction whose walls are all of one thickness, or that has fewer than three walls, takes the present path with one comparison of thicknesses in front of it.
- No em-dashes in new text; US spelling; no names of other products; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no trailers. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`. Commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and commitlint by hand. Never `git stash`. Node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`). Heavy commands go through the `heavy.sh` of the lane brief.
- `refactor:` commits never edit test bodies. A test fix from review lands as `test:`.
- Decision record number: only ADR-0331. If a second record seems needed, stop and report.

## Terms and test helpers

- "Junction [450 @ 0, 114 @ 45]" means walls that start at one point and leave it at that angle in degrees, counterclockwise from +x, 3000 mm long. Build them with `createWall(start, end, { id, thickness })`, and the graph with `buildWallGraph(walls)`.
- Corners at the junction are given as (counterclockwise face, clockwise face), seen from the junction along the wall. For a wall that starts at the junction that is (`aPlus`, `aMinus`). Compare within 0.1 mm.
- `core/topology/wall-cover-test-support.ts` has `uncoveredArea(walls, rings, clear?)`, `areaOutsideWalls(walls, rings)`, `coveredAreaOf({ wall, from, to }, rings)`, and `bodyOf(wall, span?)`. Areas are in mm²; 100 mm² is 1 cm².

## Prototype results this plan relies on (2026-12-26)

A throwaway prototype of decisions 1 to 3 (not committed) was measured on random junctions with at least 25 degrees between neighbors and thicknesses from 90 to 610 mm. "Lost" means more than 12 cm² of a wall's body that no ring covers and that no pair of the walls loses alone.

| 400 junctions each               | Lost before | Lost with the rule | Largest loss with the rule |
| -------------------------------- | ----------- | ------------------ | -------------------------- |
| three walls, mixed thickness     | 166         | 7                  | 325 cm²                    |
| three walls, steps of 45 degrees | 106         | 8                  | 37 cm²                     |
| four walls, mixed thickness      | 206         | 11                 | 167 cm²                    |
| four walls, steps of 45 degrees  | 112         | 8                  | 25 cm²                     |
| three walls, equal thickness     | 0           | 0                  | 2 cm²                      |

Before the change the largest loss was between 710 and 1066 cm² in the four mixed rows.

Two equal thick walls (200 to 610 mm, 60 to 150 degrees apart) with a partition of 90 to 150 mm at any angle at least 8 degrees from both: nothing lost in 1500 junctions.

For Task 3 the outline rule was compared with the free floor between the drawn walls in 180 random rooms: the largest error went from 0.062 to 0.035 m², which is the size of the sample grid.

## Order

Worst first: the wrong area (Task 1), the shapes of the walls (2 and 3), the doors (4 and 5), the export (6), then the small ones. Task 3 needs the footprints of Task 2. Task 5 needs the core module of Task 4. Task 8 needs the module of Task 7. Task 9 needs Tasks 2 and 3.

## Review Focus

1. Junctions of one thickness and junctions of two walls keep today's corners and fills exactly, except the slight bend of Task 3 (Tasks 2, 3).
2. `holes` keeps its meaning (centerline, with `polygon`). Every reader that pairs holes with `clearPolygon` or `outerPolygon` moves to `clearHoles ?? holes` (Task 1). One missed reader shows as a slab under the inner wall drawn twice.
3. A junction fill keeps its `edgeIndexes`: all incident edges, also the buried ones and the ones that end on a face. The fade group of the 3D view reads them (Task 2).
4. The thick wall stays whole beside a door that starts inside it, on a wall that ends there. A door on a wall that runs on through the junction is clear over the full depth of its wall, also where a partition ends. `wall-cut.test.ts` pins both, and Task 4 keeps both.
5. A mouth in a face line opens only where the end of the other wall is standing, not where a door takes that end away (Task 8).
6. `outerWallFacesOf` stays in step with `outerPolygon`, or the band of the slab loses its wall finish (Task 3).
7. The rings of `clearHoles` can overlap each other, pass the outline, or hold it whole. No triangulation, area, or interior point may read them as plain holes (Task 1).

---

### Task 1: The area of a room around another room ends at the faces of the inner walls

- **Defect:** `core/topology/room-holes.ts:48` and `:57` use the centerline of the inner room as the hole. Decision 7.
- **Behavior:** A room that contains another free-standing room gets a second set of rings, `clearHoles`: the `outerPolygon` of each contained room, in the order of `holes`. `area` is the clear polygon less these rings. The floor slab, the ceiling, the slab sides, the anchor of a room record, the label, the room below, and a cut room use them. These rings can overlap each other or pass the outline of the outer room, which centerlines never do. The floor is then what is left of the outline outside all of them, in one piece, in several, or in none. `holes`, the fill of the plan, the click test, the chimney turn, and the sides of a wall keep the centerline.
- **Test files:** new `core/geometry/regions-outside-rings.test.ts`; new `core/topology/room-around-a-room.test.ts`; new `core/scene/room-around-a-room-in-the-scene.test.ts`; new `engine/scene/room-builder-around-a-room.test.ts`.
- **Implementer may touch:** new `core/geometry/regions-outside-rings.ts`; `core/index.ts`; `core/topology/room-holes.ts`, `core/topology/rooms.ts`, `core/topology/room-records.ts`, `core/topology/wall-face-records.ts` (the `PlanRoom` type only), `core/scene/scene-graph.ts` (the field only), `core/scene/room-nodes.ts`, `core/scene/room-cut.ts`, `core/scene/room-label-anchor.ts`, `core/scene/room-outline-stretches.ts`, `engine/scene/room-builder.ts`, `engine/scene-view/room-scene-node-equal.ts`.
- **Public signatures:** new optional field `clearHoles?: Point[][]` beside `holes` on `Room` and `RoomSceneNode` (readonly where `holes` is): "outer faces of the walls of each room inside this one; the voids of `clearPolygon` and `outerPolygon`". Absent where `holes` is absent. A node made by hand with `holes` only falls back to `holes`. New `regionsOutsideRings(outline: readonly Point[], rings: readonly (readonly Point[])[]): readonly PlanRegion[]`, exported from `core/index.ts`: "the parts of the outline outside every ring; the outline with the rings as its holes, unchanged, where the rings lie apart inside it". Unchanged: `deriveRooms(walls)`, `deriveSceneGraph(project)`, `roomFloor(node)`, `roomLabelAnchor(node)`, `cutRoomNode(node, shapes)`, `roomAnchor(room)`, `buildRoom` of `engine/scene/room-builder.ts` (read its name and arguments there), `roomSceneNodeEqual(a, b)`.
- **RED cases** (outer walls 114 mm on the centerlines of a rectangle from (0,0); areas within 1 mm²):
  1. outer 8000 by 7000; inner walls 610 mm from (2500,2500) to (5500,4500): area 44,880,896 mm², which is 7886 · 6886 less 3610 · 2610. With inner walls of 114 mm: 54,302,996 less 3114 · 2114. With 330 mm: less 3330 · 2330;
  2. the same area through commands: add the eight walls, read the area of the larger room, then set the thickness of the inner walls to 610 and read it again;
  3. an inner loop split by a partition at half its length gives two rings, and the area is that of case 1;
  4. a ring in a ring: the outermost room loses only the middle one, and the middle one loses the innermost;
  5. an inner loop whose wall face passes the clear outline of the outer room (outer 5000 by 4000, inner walls 610 mm with their centerline 200 mm from the outer one): the area is the free floor that is left, not a lower number, and never negative;
  6. outer 5000 by 4000, inner from (1100,1100) to (3900,2900), all 114: `roomLabelAnchor` lies in the clear outline and outside `clearHoles`; the same with the inner walls at 610;
  7. `holes` still has the centerline corners, and a click at a point inside the outer half of an inner wall still finds the outer room;
  8. a chimney stack in the ring: the `clear`, `outer`, and `ceiling` regions of the cut end at the inner faces, `plan` at the centerline, and `area` is the sum of the `clear` regions;
  9. engine: the top cap area of the outer slab plus that of the inner slab equals the outer outline once, so no strip under the inner walls is drawn twice; the ceiling cap of the outer room ends at the inner faces;
  10. two nodes that differ only in `clearHoles` are not equal;
  11. rings that meet. (a) Outer 5000 by 4000, inner 610 mm walls from (200,1200) to (3000,2800): 11,808,916 mm² of floor and 13,608,976 of slab. (b) Outer 8000 by 7000, two inner rooms of 300 mm walls from (2000,2500) to (3500,4500) and from (3700,2500) to (5500,4500), so their centerlines are 200 mm apart: 45,562,996 and 48,982,996. In both, `area`, the regions of `roomFloor`, and the triangles of the ceiling cap have the first area and the triangles of the top slab cap the second; `roomLabelAnchor` and `roomAnchor` lie in the clear outline and in no ring of `clearHoles`. A plain swap of the rings gives a cap of 18,986,996 in (a), so the slab lies under the inner room;
  12. the inner room of (a) from (200,200) to (4800,3800), whose wall faces lie outside the clear outline on all four sides: `area` is 0, there is no slab mesh and no ceiling mesh, `roomAnchor` is undefined [a plain swap gives (-24,2000), outside the room], and `roomLabelAnchor` keeps the centroid, as a cut room with no floor left does today;
  13. a stack of 600 by 600 from (3800,1700) in (a): `area` is 11,448,916, and the `clear`, `outer`, and `ceiling` regions have the areas of case 11 less 360,000. A stack that stands only in the outer half of an inner wall still gives the outer room a `cut`;
  14. `regionsOutsideRings`: rings that lie apart come back as they are, in one region; an L-shaped ring across the outline; two rings that touch along a side; a ring inside another one counts once.
- **Sweeps and fixtures in the same RED step:** expected areas of container rooms in `core/topology/rooms-holes.test.ts`, `core/topology/wall-network.test.ts`, `core/scene/scene-graph-holes.test.ts`, and any `core/scene/scene-graph-room-cut*.test.ts` or `core/export/svg/svg-plan-exporter-room-cut.test.ts` case with a void. Grep `holes` in the tests of `core`, `engine`, `editor`, and `bridge`; change an expectation only where the rule asks for it.
- **GREEN approach:** `assignHoles` collects `inner.outerPolygon` beside `inner.polygon`. The area is `regionsArea(subtractFootprints({ outline: clearPolygon, holes: [] }, clearHoles))` from `core/geometry/region-difference.ts`, which also handles case 5. Rooms with no hole keep their object. One small helper `clearHolesOf(room)` gives `clearHoles ?? holes ?? []`, and the readers fall into two groups:
  - Readers that need the shape of the floor take `regionsOutsideRings(outline, clearHolesOf(room))`: `area`, `roomFloor`, `roomAnchor` (the largest region, as `roomLabelAnchor` does), `cutRoomNode` for its `clear`, `outer`, and `ceiling` regions, `slabCaps`, and `ceilingCaps`. The function subtracts the rings with `subtractFootprints`. If that gives one region with as many holes as there were rings, no ring met another ring or the outline, and it returns `{ outline, holes: rings }` as given, so a plain ring keeps its triangulation. A test for crossing sides alone is not enough: in case 12 no side crosses, and the ring holds the whole outline.
  - Readers that ask only whether a point lies in a ring, or that split lines at the rings, take the rings as they are: `room-outline-stretches.ts` and the sides of the slab that are dropped along a void.
  - The test in `cutRoomNode` for which shapes overlap the room keeps the outer outline less the centerline `holes`, as today. An uncut slab still has sides along its outlines only.
- [ ] RED: `test: expect the area of a room around another room to end at the faces of the inner walls`
- [ ] GREEN: `fix: end the area and the floor of a room around another room at the faces of the inner walls`
- [ ] BLUE

### Task 2: A thinner wall ends on the face of a thicker one and leaves the corner whole

- **Defects:** the notch where a thin wall goes on past the corner of two thick ones; the point past a sharp corner where a partition also ends; the missing corner of finding 4 in the wall acceptance. One cause: every wall at a junction takes part in the corner, and the two-wall rules only run for exactly two. Decisions 1, 2, and 3.
- **Behavior:** As in the decisions. Among the walls that make the corner, the present rules hold, with their number (buried ends not counted) in place of the number of walls at the junction.
- **Test files:** new `core/topology/thin-wall-beside-a-thick-corner.test.ts`; new `core/topology/walls-stay-whole-at-mixed-junctions.test.ts` (the property); one case in `engine/scene/wall-builder.test.ts`; new `engine/scene/gable-walls-over-a-corner-with-a-partition.test.ts`.
- **Implementer may touch:** new `core/topology/wall-junctions.ts` and further new modules beside it; `core/topology/wall-footprint.ts`, `core/topology/junction-fill.ts`, `core/topology/wall-cut.ts`, `core/topology/wall-network.ts`, `core/index.ts`; `engine/scene/wall-builder.ts` (lines 73 and 119 to 131: one call in place of two).
- **Public signatures:** new `wallJunctions(graph: PlanarGraph, thicknessByEdge: number[], options?: { fans?: JunctionFans }): { footprints: WallFootprint[]; fills: JunctionFill[] }`, exported from `core/index.ts`. `wallFootprints(graph, thicknessByEdge, options?)` and `junctionFills(graph, thicknessByEdge, options?)` stay and give the same two lists. `isPointFootprint`, `MITER_LIMIT`, `endReachesPastThinnerWall`, and `turnsSlightly` stay exported from `wall-footprint.ts`, because `core/roof/gable-wall-miter.ts` imports them.
- **RED cases** (corners at the junction, then coverage; "whole" means `uncoveredArea` below 1 mm² over all footprints and fills):
  1. [300 @ 0, 300 @ 90, 114 @ 180]: the 300 walls have the corners (150,150) and (-150,-150), the thin wall ends at (-150,-57) and (-150,57), there is no fill, and all walls are whole. The same shape for 200/114, 300/150, and 450/114, for the mirrored corner [.. @ 270], and for the whole figure turned by 17 degrees;
  2. [300 @ 0, 300 @ 90, 114 @ 160]: the thin wall ends at (-150,-6.1) and (-150,115.3); whole;
  3. [330 @ 0, 330 @ 90, 114 @ 180]: the point (-100,-100) lies inside the walls;
  4. [450 @ 0, 114 @ 45, 114 @ 20], the partition from inside: the thick wall ends square at (0,±225); the wall at 45 ends at (144.4,225) and (305.6,225); the one at 20 at (451.5,225) and (784.8,225); no ring reaches past x = -1. The same with 70 and 35 degrees: (21.2,225), (142.6,225) and (222.0,225), (420.7,225);
  5. [450 @ 0, 114 @ 45, 114 @ 180], a partition outside: the thick wall ends square, the wall at 45 as in case 4, the one at 180 at (0,-57) and (0,57). With the partition at 270 instead: the thick wall and it share the corners (-57,225) and (57,-225), and the wall at 45 is as in case 4;
  6. [450 @ 0, 114 @ 45] and a 50 mm wall, 40 mm long, at 20 degrees that is buried in the two: the same corners as with two walls only, and the buried wall has a footprint of one point;
  7. [450 @ 0, 114 @ 40, 114 @ 60], two partitions whose ends overlap on one face: they share the point (211.0,251.5), a fill has the corners (356.8,225), (211.0,251.5), (64.1,225), and nothing is covered twice;
  8. [450 @ 0, 450 @ 90, 114 @ 225], across the outer corner point: the 450 walls keep the corners (225,225) and (-225,-225), the partition ends at (-144.4,-225) and (-225,-144.4); whole;
  9. unchanged: the plain T [300 @ 0, 300 @ 180, 114 @ 90] keeps the corners (±57,150) and its fill (57,150), (-57,150), (0,-150); three walls of one thickness at 0, 100, and 220 keep today's numbers; a partition with a free end 100 mm long in case 4 keeps the rule for short ends;
  10. the property: two walls of one thickness from 200 to 610, 60 to 150 degrees apart, with a third wall of 90 to 150 mm at least 8 degrees from both: whole. Use fast-check as `wall-junction-arbitraries-test-support.ts` does, with a fixed seed and at most 200 runs;
  11. `edgeIndexes` of each fill lists every edge at its junction, in the order of the fan;
  12. the footprints and fills of `wallJunctions`, of the two wrappers, and of `deriveWallNetwork` are equal for the shapes of cases 1, 4, 7, and 9;
  13. engine: the three walls of case 1 built with `buildFloorWalls` have no fill mesh, and a ray straight down at (0,-100) hits a wall top;
  14. engine, with no edit in `core/roof`: a house with walls of 450 mm from (0,0) to (6000,0), of 114 mm from (6000,0) to (6000,6000), and of 114 mm from (6000,6000) to (0,0), and a roof drawn by hand with corners at (-305.6,-225), (6057,-225), and (6057,6137.6), a gable over each of the two walls that meet at (0,0). With each of these at (0,0): a partition of 114 mm, 2000 long, at 20 degrees; one at 20 degrees that goes on to the east wall; one outside at 180 degrees; a buried wall of 50 mm, 40 long, at 20 degrees. The ends of the two gable walls lie over the ends of the two walls below within 1 mm: (0,±225), and (144.4,225) and (305.6,225) [today the gable walls end there and the walls below do not];
  15. the same house under the roof of `floorStoryCover`, its two long sides at that corner set to gables, with each partition of case 14 but the one that goes on to the east wall: the outline of the roof is the one without a partition, and the gable wall over the thick wall ends over it at (0,±225). Assert nothing about the thin gable wall there; "Left out" says why. If case 14 or 15 needs a change in `core/roof`, stop and report.
- **Sweeps and fixtures in the same RED step** (these nine failed in the prototype run):
  - `junction-fill-beside-short-wall.test.ts`: "joins the two wall corners where neither end cap reaches the other" and "runs from corner to corner where neither corner lies square to the other cap" now have no fill. Take shapes of equal thickness for them, so the two paths of the fill stay covered, or expect no fill.
  - `thick-and-thin-wall-square-ends.test.ts`: "goes on to the corner of the partition where a thicker wall continues it": the 450 wall ends square at (0,±225). "ends a 610 mm partition on the face of the 100 mm wall and leaves the 114 mm wall square": the 610 wall has the corners (±152.5,±264.1), and the 100 wall ends on its face. "ends square beside a partition as thick as itself": shared corners at (±543.2,±225).
  - `thin-wall-on-thick-wall-at-a-sharp-corner.test.ts`: "shares the inner corner where a third wall leaves the corner" and "shares the corners where a short wall is buried in the thick wall at the corner": now the thick wall ends square and the thin one on its near face.
  - `wall-cut.test.ts`: "are one for each wall and one for the junction, also where the junction has a hollow side" gives three rings, and "leave the junction in one ring where every opening lies clear of it" gives five.
  - Outside `core/topology` nothing failed in the 39 test files that read walls, junctions, or fills with thicknesses of 300 mm and more, or that belong to `gable-wall-miter`, `wall-builder`, `draw-plan`, and `junction-fade`. The browser tests, the stories, and `tests/performance` were not run with the prototype: run `tests/performance` in this cycle.
- **GREEN approach:**
  1. Per junction, order the standing walls from thick to thin. The corner starts with the thickest. Take each next wall `p`: follow both its face lines from the far end toward the junction and find the first hit on the outline of its two angular neighbors in the corner (long face, the step between the two corner points, long face; the neighbor corners come from the present wedge rules run on the corner as it stands). If both hits lie strictly inside one long face of a neighbor thicker than `p`, `p` ends there. If they lie one on each neighbor, the two neighbors share that corner point, both are thicker than `p`, and the point lies farther out along `p` than both hits, `p` ends there too (case 8). Otherwise `p` joins the corner.
  2. Exceptions, checked in the same place: a wall no thicker than `p` goes on from `p` in line; the two neighbors are in line at equal thickness; they are in line at unequal thickness and the hit face is that of the thinner one; `p` has a free end that does not reach past both hits.
  3. After the pass, test each wall that ends on a face against the final corner again. If one no longer does, it joins the corner; repeat until nothing changes.
  4. Run the present wedge code on the corner walls only, with their number as the incidence. The fill ring runs over the corner walls only and needs three of them.
  5. For two neighbors that both end on one face and overlap there, cross their facing face lines, use the point for both, and add the small triangle as a fill.
  6. Compare thicknesses first: fewer than three standing walls or one thickness takes the present path.
- [ ] RED: `test: expect a thinner wall to end on a thicker one and leave the corner of thick walls whole`
- [ ] GREEN: `fix: end a thinner wall on the face of a thicker one and leave the corner whole`
- [ ] BLUE

### Task 3: The outline of a room follows the drawn walls at a step

- **Defect:** at a slight bend between a thick and a thin wall, `cornersAtVertex` in `core/geometry/polygon.ts` runs diagonally from face to face, and it cannot know that a third wall changes a corner. Decisions 4 and 6.
- **Behavior:** At a slight bend of two walls whose shared corner lies beyond the limit, the thick wall ends square and the thin wall ends on the line of that end. The clear outline and the outer outline of a room go through the corners that the walls draw: one point where two walls share a corner, two points where they step.
- **Test files:** new `core/topology/room-outline-at-a-wall-step.test.ts`; new `core/scene/outer-wall-faces-at-a-wall-step.test.ts`.
- **Implementer may touch:** `core/topology/room-walk.ts`, new `core/topology/room-outline.ts`, `core/topology/rooms.ts`, `core/topology/wall-network.ts`, `core/topology/wall-junctions.ts` and its neighbors from Task 2, `core/topology/wall-footprint.ts` (only to shrink), `core/scene/room-outline-stretches.ts`. Do not change `core/geometry/polygon.ts`: porches use it.
- **Public signatures:** `roomsOfGraph(graph, thicknessByWallId, { fans, footprints })` (the third argument is `fans` today). `OutlineWall` gains optional `outerSide?: PlanEdge`: "the side of `outerPolygon` that runs along the outward face of this wall; absent on a side between two rooms". Unchanged: `deriveRooms(walls)`, `deriveWallNetwork(walls)`, `derivePlanRooms(network)`, `outerWallFacesOf(room)`.
- **RED cases:**
  1. [610 @ 180, 114 @ 15]: the thick wall ends square at (0,±305); the thin wall ends at (0,59.0) and (0,-59.0), which is 57 / cos 15°; no ground is covered twice. The same with 114 @ 345, and at 40 degrees; at 50 degrees the two walls share corners as today;
  2. a room of the walls 610 from (0,0) to (3000,0), then 114 to (5897.8,776.5), (5897.8,4000), (0,4000), and back: the clear outline has the points (3000,305) and (3000,59.0) in a row, and the area is 20,659,006 mm² within 10 mm²;
  3. the same room mirrored in y, and drawn with every wall reversed: the same area;
  4. the outer outline of that room steps from (3000,-305) to (3000,-59.0), and `outerWallFacesOf` gives the side of each wall along its own face;
  5. an L-shaped corner of two 330 mm walls with a 114 mm partition that goes on in line with one of them, so there is a room on each side of the partition: the outline of the room outside the corner goes around the whole 330 corner, and the areas of all rooms, plus the area of the wall rings, equal the area inside the outside outline within 100 mm²;
  6. a sharp corner [450, 114 at 45] in a room: the outline goes around the square end of the thick wall as today (the point set of the test in `thin-wall-on-thick-wall-at-a-sharp-corner.test.ts`);
  7. a room with walls of one thickness, a rectangle with a partition stub, and a room with a bay: outlines equal to today's, point for point;
  8. a room beside a buried partition end, and one whose outline has a wall piece with a one-point footprint: the outline has no spike and no repeated point;
  9. commands: draw the walls of case 2 and read the area of the room node from `deriveSceneGraph`.
- **Sweeps and fixtures in the same RED step:** the cases of `thick-and-thin-wall-junctions.test.ts` that keep square ends at 165 and 160 degrees (the thin wall now ends on the line of the thick end; the thick wall does not change); every call of `roomsOfGraph`; `core/topology/rooms.test.ts`, `rooms-shared-edge.test.ts`, `derivation-property-checks-test-support.ts`, and `engine/scene/room-builder-slab-band-outline.test.ts` only if an expected point moves by the rule. In `core/roof/gable-wall-miter.test.ts`, "ends where the plan wall ends" compares the far corner of the plan wall with the end of the gable wall over it. Five of its shapes have the thin wall arriving at a slight bend past the miter limit: 136, 150, and 165 degrees at 114 to 610 mm, and 170 degrees at 114 to 200 mm and at 114 to 610 mm. Give them a case of their own: the gable wall still ends square at the corner point (6000), and the plan wall below reaches past it by half its thickness times the tangent of the bend (55.0, 32.9, 15.3, and 10.1 mm). The other 50 shapes stay as they are. "Left out" says why the gable wall does not follow.
- **GREEN approach:** For each side of an outline take the drawn face of its graph edge on the room's side, in the direction of the walk (`a` end first or `b` end first), and at each corner compare the face that arrives with the face that leaves:
  - the crossing of the two face lines lies on both drawn faces within the length tolerance: one point, the crossing;
  - else each of the two face ends lies on a face of another wall at the corner. Look that face up for each end on its own, because the two need not belong to one wall. If both lie on the same face of one wall: the end of the arriving face, then the start of the leaving face, whatever the turn. If they lie on two different faces (of one wall or of two): the end of the arriving face, the corner-side end of the face it lies on, the corner-side end of the face under the leaving start (one point where the two coincide), then the start of the leaving face. Test this before the 90 degree case; without it the outline runs through solid wall;
  - else only one of the two face ends lies on a face of another wall at the corner, and the drawn face that holds the other end (the off face) crosses the square end of that same wall: the line through its corner-side end of that face (`nearEnd`), square to that face, between `nearEnd` and the corner-side end of its other face (`farCorner`). Take the crossing of the off face with that line, between `nearEnd` and `farCorner`. If it lies on the drawn off face, it is the third point. Else, where the off face's own end lies on the face line of another wall at the corner, cross that face line with the square end: if that point lies between `nearEnd` and `farCorner`, the outline steps there, from `nearEnd` to the step point and then to the off face's own end, as where a thick wall goes on in line as a wall of another thickness. Else take the crossing on the line of the off face before its face begins: across from a partition the thin wall can start a little beyond the square end, with a fill in the gap. This has no limit at the far end of the off face. The corner is the end of the arriving face, `nearEnd`, then the third point or the two points of the step; or the same points in reverse order, then the start of the leaving face, where the leaving face is the one on the wall. The crossing replaces the off face's own end, which lies inside the wall where a thin wall leaves the square end at a slant, or beyond the square end where the thin wall starts there; the step keeps that end. A face parallel to the square end has no crossing: there the test is whether its end lies on the square end, across the thickness of the wall (a fourth wall on the far side moves the other corner point along its face, so the segment between the two corner points can slant), and the corner is the end of the arriving face, the corner-side end of the face on the wall, then the start of the leaving face. This too comes before the 90 degree case; without it the outline cuts off a corner of solid wall, as where a thin wall goes on in line from a thick one and a partition leaves at a slant;
  - else the outline turns back by 90 degrees or more: the corners of `insetPolygon` or `outsetPolygon` for that corner, as today;
  - else: the end of the arriving face, then the start of the leaving face.

  Use today's corners also where the two pieces do not follow each other in the fan (a stub between them was removed), where one footprint is one point, and where a face has no length. Leave pieces of one point out of the fan before this test, so that a wall end that draws nothing does not close a corner; where the arriving or the leaving piece is itself of one point, keep it in the fan, or take the wall that goes on from it. For the outer outline apply the rule only between two sides that both have an outset; a side between two rooms stays on the centerline as ADR-0129 says. Set `outerSide` from the same pass, and let `outerWallFacesOf` read it and fall back to `outsetEdges`.

- [ ] RED: `test: expect the outline of a room to follow the drawn walls at a step`
- [ ] GREEN: `fix: let the outline of a room follow the drawn walls at a step`
- [ ] BLUE

### Task 4: The plan leaves a door beside a sharp junction open

- **Defect:** `core/topology/wall-cut.ts:88-97` filters the openings by `runsOn`, so a door on a wall that ends at the junction is painted over by the core. Decision 8.
- **Behavior:** An opening of a wall that runs on through the junction clears the core over the full depth of its wall, as today (`runsOn`). An opening of a wall that ends at the junction clears it too, except where the ground lies in the body of another standing wall there.
- **Test file:** new `core/topology/openings-beside-a-sharp-junction.test.ts`.
- **Implementer may touch:** `core/topology/wall-cut.ts`; new `core/topology/junction-openings.ts`; `core/index.ts`.
- **Public signatures:** `cutWalls({ graph, thicknessByEdge, gapsByEdge }): { stretches, solid }` (unchanged; `gapsByEdge[i]` holds `{ from, to }` in millimeters from the `a` end of edge `i`). New, for Task 5: `openingGroundAt(input: JunctionOpeningInput): OpeningGround[]` in `junction-openings.ts`, exported from `core/index.ts`, with `JunctionOpeningInput = { graph; thicknessByEdge; footprints; gapsByEdge; fill: JunctionFill }` and `OpeningGround = { edgeIndex: number; gapIndex: number; parts: readonly Point[][] }`: the convex pieces of ground of each gap that must stay clear of the fill.
- **RED cases** (door 813 wide, `from` measured from the junction; "in the way" is the area of the opening that `solid` covers and that lies in no other wall's `bodyOf`; today's number in brackets):
  1. [450 @ 0, 450 @ 45, 450 @ 90], door on the middle wall from 160, 240, and 320: 0 in the way [51,076 mm²], from 500: 0 [17,952];
  2. [450 @ 0, 450 @ 30, 450 @ 60], the same places: 0 [87,820];
  3. [450 @ 0, 450 @ 70, 450 @ 105], from 160: 0 [38,844];
  4. three walls at 0, 120, and 240, from 0: 0 [9,764];
  5. the right-angled T [450 @ 180, 450 @ 90, 450 @ 0], door on the stem from 100 and 160: 0, and the through wall stays whole: `uncoveredArea` of the walls, less the clear span, is below 1 mm²;
  6. the same T with the door on an arm, from 0: clear across the arm as today;
  7. in cases 1 to 5 the other two walls stay whole: no point of their bodies is uncovered;
  8. two doors on two walls of case 1, and a door 200 wide that lies wholly inside the core: 0 in the way. On the through wall of a T, 114 on 600 and 450 on 450, a door from the junction on and one across it: `coveredAreaOf(opening, solid)` is 0, with no allowance for the stem. This holds today; a rule that keeps the stem whole there would paint 12,825 and 25,650 mm² of the first T and 37,969 and 75,938 mm² of the second;
  9. a mixed junction of Task 2, case 4, with a door on the thick wall from 100: 0 in the way;
  10. no opening near a junction: `solid` is the same list of rings as without openings.
- **Sweeps and fixtures:** every opening test of `wall-cut.test.ts` stays unchanged. "keeps the thick wall whole beside a door that starts inside it" is the limit of the rule for a wall that ends at the junction; "leaves an opening clear that lies ..." and "leaves an opening clear across a junction that the first wall is drawn away from" are the rule for a wall that runs on.
- **GREEN approach:** For each gap that reaches the fill, take its rectangle at the thickness of its wall. If the wall runs on (`runsOn`), take the whole rectangle. If it does not, subtract the bodies of the other standing walls at the junction (`subtractConvexPolygons`); a body starts at the junction and is as wide as the wall. Subtract the result from the convex parts of the core. `runsOn` no longer filters the openings; it only decides whether the other bodies count.
- [ ] RED: `test: expect a door beside a sharp junction to stay open on the plan`
- [ ] GREEN: `fix: keep a door beside a sharp junction open on the plan`
- [ ] BLUE

### Task 5: The 3D view leaves the same door open

- **Defect:** `buildJunctionFill` makes a solid prism from the floor to the top of the walls, whatever opening stands there. Decision 8.
- **Behavior:** Over the ground of `openingGroundAt` the fill stands only below the sill and above the head of the opening. The head follows a curved void. The rest of the fill is as before.
- **Test file:** new `engine/scene/junction-fill-beside-an-opening.test.ts`.
- **Implementer may touch:** new `engine/scene/junction-fill-openings.ts`; `engine/scene/junction-fill-builder.ts` (small: one optional argument, or none if the new module builds the pieces); `engine/scene/wall-builder.ts` (the call in `buildJunctionFills` only); `engine/scene/wall-opening-outline.ts` (export of the void loop only).
- **Public signatures (unchanged):** `buildFloorWalls({ walls, openings, materials }): THREE.Group`, `buildJunctionFill(fill, height, materials): THREE.Mesh`. One mesh per fill, with `userData.junctionKey` as today and the roles `top`, `base`, `junction`.
- **RED cases** (walls 2438 high, three of 450 mm at 0, 45, and 90; helpers in `engine/scene/wall-test-support.ts`):
  1. door 813 by 2032 on the middle wall from 160: a horizontal ray across the opening, at 1000 mm height and on ground outside the other two wall bodies, hits no `junction` face inside the clear ground; the same ray at 2200 hits the fill;
  2. the volume of the fill mesh (sum of signed tetrahedra) is that of the solid prism less the clear ground times 2032, within 0.1 percent, so the mesh is closed and faces outward;
  3. window with sill 900 and height 1200: fill below 900 and above 2100 only;
  4. a door as high as the wall: no fill over the clear ground, and no face above 2438;
  5. a round-headed window: no point of the fill lies inside the void, and the volume over the clear ground above the springing line is that of the wall less the void, within 1 percent;
  6. a T with a door on the stem that starts inside the through wall: the fill is unchanged;
  7. a fill with no opening near it has the same position array as before;
  8. one mesh per junction and the same `junctionKey` with and without the door;
  9. a T of 114 on 600 with a door 900 by 2032 on the through wall, once across the junction and once from the junction on: no `junction` or `top` face of the fill inside the opening below the head, and the fill stands above the head up to 2438. The door across the junction is a gap on two graph edges, and the parts of both are clear. For the door from the junction on, the half of the fill beside the door stands from the floor.
- **Sweeps and fixtures:** `junction-fill-builder.test.ts`, `wall-builder.test.ts`, and `near-wall-transparency-conditional-fill.test.ts` keep their expectations.
- **GREEN approach:** Split the fill polygon into the ground outside all openings and the convex `parts` of each. Outside: a prism as today. Each part: one prism from 0 to the sill if the sill is above 0, and one from the head to the top. For a curved head split the part at the corners of the void loop along the wall, so each strip has a straight underside with a height per corner. Drop the shared side faces between two pieces of one height, or keep both; they are inside the solid and do not show. All sections go into one geometry. The wall-top branch will change the top of the fill later. A piece with a height function for its top and its underside lets that branch add its cut at one place.
- [ ] RED: `test: expect the 3D fill of a junction to leave a door beside it open`
- [ ] GREEN: `fix: leave a door beside a junction open in the 3D fill`
- [ ] BLUE

### Task 6: An exported plan draws the walls that the plan shows

- **Defect:** the export strokes each centerline with round caps and discs, so a partition behind a thick wall shows a bump on the outside, and corners of unequal walls are round. Issue #1477, its export part only. Decision 9.
- **Behavior:** The walls layer holds one filled `path` per drawn floor that has walls: the rings of `cutWalls`, with `fill-rule="nonzero"`, the wall ink, no stroke, and `data-floor-id`. The frame holds those rings. Openings, jamb caps, rooms, and all other layers do not change. The preview of a project uses the same code.
- **Test files:** new `core/export/svg/svg-plan-exporter-wall-shapes.test.ts`; new `core/export/svg/wall-ink-test-support.ts` with `wallInkAt(svg: Document, point: Point): boolean`, which maps a plan point and tests it against the rings by winding number.
- **Implementer may touch:** new `core/scene/wall-cut-of-floor.ts`; new `core/export/svg/svg-wall-shapes.ts`; `core/export/svg/svg-plan-exporter.ts` (`renderWalls` only), `core/export/svg/svg-view.ts` (`wallBounds` goes), `core/export/svg/svg-room-shape.ts` (to share `closedSubpath`), `core/export/svg/svg-wall-gaps.ts` (keeps `openingJambPoints`); `editor/plan/opening-spans.ts`, `editor/plan/draw-plan.ts`, and `editor/plan/draw-surface-paint.ts` (import from core); `core/index.ts`. `git rm core/export/svg/svg-wall-strokes.ts` as its own command.
- **Public signatures:** `new SvgPlanExporter().export(project, options?)` and `createPlanPreview(project)` unchanged. New in core: `cutWallsOfFloor(walls: readonly WallSceneNode[], openings: readonly OpeningSceneNode[]): WallCut` ("the cut of the walls of one floor, with thickness from the construction profile, open stretches of bays, and overlapping walls as on the plan"). `openingSpansAlong(run, openings): WallFaceGap[]` moves from `editor/plan/opening-spans.ts` to core with the same arguments and result.
- **RED cases:**
  1. a 300 mm wall from (0,0) to (6000,0) and a 114 mm partition from (3000,3000) to (3000,-150): no ink more than 0.5 mm below y = -150, at x = 2900, 3000, and 3100;
  2. a free wall end is square: no ink 1 mm past the end;
  3. a corner of 300 and 114 mm: ink in the outer corner (sample 5 mm inside each corner point), none 5 mm outside it;
  4. Task 2, case 1 exported: ink at (-100,-100);
  5. a door and a window: no ink on the clear span, ink 1 mm past each jamb; a door beside a sharp junction as in Task 4: no ink in the way;
  6. the opening of a wall whose line another wall or a bay side shares is clear, from either wall;
  7. a wall with a construction profile is drawn at the thickness of its layers;
  8. a bay: the open stretch of the host wall is clear, and the facets are inked from corner to corner;
  9. two floors: two paths with their floor ids, in floor order; a floor with no walls has none; an empty layer group stays;
  10. the numbers of the exported rings equal `cutWallsOfFloor(...).solid` after projection;
  11. the frame: walls of 305 mm around 4000 by 3000 give a view 4305 by 3305 plus margins as today; a slanted free wall fits its corners exactly; a sharp corner whose miter passes half a thickness is inside the view;
  12. equal projects give equal text, and the plan canvas draws the same poche as before the move of `openingSpansAlong`.
- **Sweeps and fixtures in the same RED step:** these read `line` or `circle` elements with a wall id and move to `wallInkAt` or to the path: in `core/export/svg/`, `plan-preview.test.ts` (add `path`, `d`, `fill-rule`, and `data-floor-id` to the allowed names), `svg-plan-exporter.test.ts`, and the `svg-plan-exporter-` files `corners`, `wall-output`, `bays`, `bay-sides-on-one-line`, `chimneys`, `garden-window`, `frame`, `room-cut`, `names`, `options`, `line-widths`, `bay-head-lines`, and `room-label`, and `svg-plan-labels.test.ts`. Keep each claim; change only how it is read. Cases about discs and round caps become cases about square ends. `openingSpansAlong` has no test of its own; add one beside its new place. Run `editor/plan/draw-plan*.test.ts`. In detail:
  - `names`: keep the claim about forbidden characters, with the id of the floor on the walls path and the id of an opening or a dimension.
  - `options`: read `data-floor-id` of the walls paths in the three tests that compare wall ids, and add `path` to the selector of "draws no shape for an empty list". `plan-preview.test.ts` has two such selectors (`line, polygon` and `line, polygon, text`).
  - `line-widths`: `kindsDrawn` no longer lists `wall`. Check for the walls path in its place, in the export and in the preview. The path has no `stroke` attribute, so `linesWithoutAWidth` does not list it.
  - `room-label`, `svg-plan-labels`, and `bay-head-lines` take the plan origin from the ends of a wall `line`. Take it from the box of the walls path and half the thickness of the walls. `bay-head-lines` does not go red without this: a missing line gives `NaN` in both lists, and `toEqual` accepts that. Assert there that the origin is a finite number.
- **GREEN approach:** Build the graph with `buildWallGraph` from the nodes as `editor/plan/plan-wall-graph.ts` does (id without prefix, start, end, thickness, open stretches), take gaps with `openingSpansAlong`, call `cutWalls`. Compute each floor's cut once per export and give it to the frame and to the layer.
- [ ] RED: `test: expect an exported plan to draw the walls that the plan shows`
- [ ] GREEN: `fix: draw the walls of an exported plan from the cut that the plan shows`
- [ ] BLUE

### Task 7: The face lines of a floor are found without testing every end against every face

- **Defect:** `core/chimney/wall-face-lines.ts:68` runs an exact test for every face with every wall end: 21 ms at 100 walls.
- **Behavior:** `wallFaceLines(floor)` gives the same list, in the same order. The exact test runs only for ends near a face.
- **Test file:** new `core/chimney/wall-face-lines-work.test.ts`.
- **Implementer may touch:** `core/chimney/wall-face-lines.ts`; new `core/topology/face-mouths.ts`.
- **Public signatures:** `wallFaceLines(floor: BayFloor): readonly WallFaceLine[]` (unchanged). New: `withoutMouths(face: readonly [Point, Point], ends: readonly WallEnd[]): readonly (readonly [Point, Point])[]` with `WallEnd = readonly [Point, Point]`: "the parts of a face line beside the wall ends that stand on it, from its start to its end".
- **RED cases:**
  1. count the calls of `pointOnSegment` through `vi.mock('../geometry/segment', ...)` that wraps the real module: for a building of 100 walls at most 12 calls for each face of the network [today at least one for every pair of a face and a wall end]. First derive the network once and reset the counter, so only this function is counted;
  2. twice the walls give at most 2.5 times the calls;
  3. the lines equal the result of a plain reference in the test file (each face against each end), for that building, for the sharp corner of 450 and 114 mm, for two thin walls on one face, and for 50 random plans from `plan-arbitraries-test-support.ts`;
  4. an end within the length tolerance beside the face counts, and one that shares only a corner point does not.
- **Sweeps and fixtures:** none; `wall-face-lines.test.ts` stays as it is.
- **GREEN approach:** Give each end its box. For each face grow its box by the length tolerance and skip the ends whose box does not meet it (`planBoundsOverlap`). For a slanted face a box is not enough: also compare the distance of one corner from the face line before the exact test. Sorting by x is not needed at this size; the plain numbers of a box test cost under 1 ms for 100 walls.
- [ ] RED: `test: expect the wall face lines of a floor to test only the wall ends near a face`
- [ ] GREEN: `fix: test only the wall ends near a face when finding the wall face lines of a floor`
- [ ] BLUE

### Task 8: The plan strokes no line across the mouth of a wall that ends on another

- **Defect:** `drawWallFaces` in `editor/plan/draw-plan.ts:444` strokes each face of a wall from corner to corner. Where a thin wall ends on a face, a line runs across its mouth. Since 0.5.1 this shows at a sharp corner of two walls, and after Task 2 it would show at more junctions. Decision 10.
- **Behavior:** `cutWalls` also gives the lines to stroke. A face line stops at the two corners of a wall end that stands on it and goes on past them. An end that a door or an open stretch has taken away opens no mouth.
- **Test files:** new `core/topology/wall-cut-face-lines.test.ts`; new `editor/plan/draw-plan-wall-mouths.test.ts`.
- **Implementer may touch:** `core/topology/wall-cut.ts`, `core/topology/face-mouths.ts`, `editor/plan/draw-plan.ts` (`DrawableWallEdge`, `drawableWalls`, `drawWallFaces`).
- **Public signatures:** `WallCut` gains `faceLines: readonly (readonly (readonly [Point, Point])[])[]`: "for each edge of the graph, the face lines to stroke, in the order of its stretches, the plus face first". `drawPlan(ctx, options)` unchanged; `recordingContext()` of `editor/plan/draw-plan-test-fixtures.ts` records `moveTo` and `lineTo`.
- **RED cases:**
  1. [450 @ 0, 114 @ 45]: the plus face of the thick wall is two lines, from its far end to (305.6,225) and from (144.4,225) to (0,225); the minus face is one line;
  2. [300 @ 0, 300 @ 90, 114 @ 180]: the face at x = -150 is open between y = -57 and y = 57;
  3. case 1 with a door on the thin wall that starts at 0: the thick face is one whole line;
  4. a corner and a T of one thickness: the lines equal the standing faces of the stretches as today;
  5. a window in the thick wall beside the mouth: four parts, none inside the window;
  6. `drawPlan` for case 1: no recorded segment passes through (225,225); with the thick wall selected the same lines are in the selection ink;
  7. the two overlapping partitions of Task 2, case 7: no line inside the fill triangle, and no line across either mouth. The end of such a wall reaches the face with one corner only; count the triangle's side on the face as its mouth.
- **Sweeps and fixtures:** `tests/performance/baseline-plan-draw.json` must not go up. If the reference project has a mouth, the count of `stroke` rises by one for it; say so in the commit and take the smaller of the two ways to draw it (one path with several segments). `draw-plan.test.ts` cases that count face lines at corners of unequal walls.
- **GREEN approach:** At each junction collect the ends of the stretches that still reach it, and the sides of the small fills that lie on a face. Run `withoutMouths` only for the faces and ends of one junction.
- [ ] RED: `test: expect no wall line across the mouth of a wall that ends on another wall`
- [ ] GREEN: `fix: stroke no wall line across the mouth of a wall that ends on another wall`
- [ ] BLUE

### Task 9: No face of a short wall piece runs backward

- **Defect:** a piece between two junctions that is shorter than what the walls at its ends take from it has an outline that crosses itself. The chimney snap and the 3D wall read the backward face as a real one. Decision 5.
  A piece with a free end has the same fault: a 114 mm stub 30 mm long at a right angle to the end of a 114 mm wall has a face from (57,57) to (57,30) today. Task 3 adds more of them, because the corner of a thin wall that leaves a thick end lies along the wall: 48 mm for 114 mm at 40 degrees.
- **Behavior:** After the junctions are resolved, a footprint with one backward face has both corners of that face at the crossing of its two ends. A footprint with two backward faces becomes one point. The fills do not change: they are read from the corners before this step.
  A piece that this step turns into one point is not a buried end. Three readers tell a buried end by its one-point footprint: the room walk (`drawsNothing` in `room-outline.ts`), the ground of an opening beside a junction (`standingEdges` in `junction-openings.ts`, for the plan cut and for the 3D fill), and the face lines of the cut (`standingFansByEdge` in `wall-cut.ts`). All three read the corners from before this step. So the outline and the areas of a room stay as they are today, and a doorway beside such a piece is as clear in 3D as on the plan (decision 8). What is drawn reads the corners after the step: the pieces of the cut, the wall prisms, the chimney snap. The head bands read the corners from before it: a band takes its end corners from the host piece it meets, and the corners of a piece that is cut back would pull the far end of the band in as well. The chimney snap gets no face line of which only one point is left: such a line has no direction, so the pose against it is not a number. `wallFaceLines` drops a line whose ends coincide as its last step, after the cuts at the wall ends, because such a cut can leave one as well.
- **Test files:** new `core/topology/short-wall-piece-between-junctions.test.ts`; new `core/topology/room-outline-beside-a-short-wall-piece.test.ts` (the room keeps its areas; it passes before this cycle and must pass after it); new `engine/scene/junction-fill-beside-a-short-wall-piece.test.ts` (the doorway beside a piece that draws nothing).
- **Implementer may touch:** `core/topology/wall-junctions.ts`; new `core/topology/short-wall-pieces.ts`; `core/topology/wall-footprint.ts` (`wallFootprints` only: it delegates to the new module); `core/topology/wall-cut.ts` (which footprints the cores and `standingFansByEdge` read); `core/topology/wall-network.ts` (the call of `wallJunctions` and the argument of `roomsOfGraph`); `engine/scene/wall-builder.ts` (the call of `wallJunctions` and the arguments of `buildJunctionFills` and `addHeadBands`, with no new line); `core/chimney/wall-face-lines.ts` (the last step, which drops a line whose ends coincide).
- **Public signatures:** `wallJunctions` returns one more field, `endFootprints`: the footprints as the junctions alone leave them, before this step. Its `footprints` are the ones after the step. Unchanged: `wallFootprints`, `junctionFills`, `isPointFootprint`, `wallFaceLines(floor)`, `buildFloorWalls(...)`. A face is backward when (`bPlus` - `aPlus`) or (`bMinus` - `aMinus`) points against the edge from `a` to `b`.
- **RED cases:**
  1. a 114 mm wall from (0,-3000) to (0,3000), a 300 mm wall from (-3000,0) to (150,0), and a 450 mm wall that starts at (0,400) and leaves at 30 degrees to the first: the piece between y = 0 and y = 400 has no backward face [today it runs from (57,150) to (57,-149)], and all walls stay as covered as before;
  2. a 300 mm wall from (-3000,0) to (3000,0), a 114 mm partition from (0,3000) to (0,-50), and one from (20,-3000) to (20,50): the 20 mm piece draws nothing, and `uncoveredArea` is 0;
  3. the same two partitions 60 mm apart: no backward face, whole;
  4. property over `plan-arbitraries-test-support.ts` plans (fixed seed, at most 200 runs): no footprint has a backward face, no footprint crosses itself, and no more than 100 mm² of ground is lost against the rings before the step (compute those from the pieces of `cutWalls`, which cuts crossed rings into simple loops, or accept `uncoveredArea` with the limit of 100 cm² and keep the two examples exact);
  5. `wallFaceLines` of case 1 has no line that runs against its wall, and `buildFloorWalls` with a window on the long wall of case 2 builds and has no vertex outside the wall bodies;
  6. the fills of case 1 are the same as today;
  7. an edge clear of its ends keeps the same corners;
  8. pieces with a free end: a 114 mm stub 30 mm long at the end of a 114 mm wall at 90 degrees; a 300 mm stub 100 mm long that leaves the end of a 610 mm wall at a bend of 40 degrees (today one face runs 196 mm backward); a 114 mm stub 30 mm long that leaves the same end at 40 degrees (18 mm backward after Task 3, none today). No backward face, and no ground lost against the footprints before the pass. The random plans of case 4 hold no such piece (none in 600), so they do not cover this.
- **Sweeps and fixtures:** tests that count standing pieces with `isPointFootprint`; `derivation-property-checks-test-support.ts` if it allows crossed footprints today. Three older tests pinned a corner of a short end past its free end, which is the fault of case 8: two in `thick-and-thin-wall-square-ends.test.ts` (a 150 mm end 50 mm long on a 200 mm wall; a 610 mm stub 100 mm long beside a 450 mm partition at 112.5 degrees) and one in `thin-wall-on-thick-wall-at-a-sharp-corner.test.ts` (a 200 mm wall 200 mm long at 45 degrees to a 300 mm wall). A `test:` commit after the RED commit corrects them: the other wall keeps the shared corner, and the short end has both corners of that face where its free end crosses the joint, at (-37.5, 50), (-100, -140.08), and (186.73, 96.11).
  `wall-junctions.test.ts` compared the whole result of `wallJunctions` with its footprints and fills, so the new field `endFootprints` alone made it fail. A `test:` commit before GREEN compares those two fields and nothing else; it passes before and after the cycle.
  The plain reference in `wall-face-lines-work.test.ts` kept the lines whose ends coincide: 36 of its 42 lines for three walls without thickness among its random plans. A `test:` commit before GREEN drops them from the reference. It also adds to `wall-face-lines.test.ts` a 450 mm stub from (225,305) to (225,105) inside a 610 mm wall from (0,0) to (3000,0). The cut at the end of the stub leaves the line from (0,305) to (0,305), and the position of a chimney for the pointer at (-60,305) is not a number; a filter before the cuts would keep that line.
- **GREEN approach:** A last pass over every standing edge, also one with a free end. The crossing of the segments `aPlus aMinus` and `bPlus bMinus` exists when just one face is backward. A piece that becomes a point here is not "buried": the fills must not read it as such, so this pass comes after them.
  `wallJunctions` returns the footprints of both states. `deriveWallNetwork` gives `endFootprints` to `roomsOfGraph` and keeps `footprints` in the network. `cutWalls` gives `endFootprints` to `clearOfOpenings` and to the buried test of `standingFansByEdge`. `buildWalls` gives `endFootprints` to `buildJunctionFills` and to the head bands, and keeps `footprints` for the prisms.
- **Measured on 2026-12-28, with the step applied to every reader:** a room with corners (0,0), (4000,0), (0,3000) and walls of 114, 450, and 114 mm, its first wall drawn over from 50 to 93 percent, lost its corner at the 280 mm piece: the clear area fell from 4,572,774 to 2,676,232 mm². `derivation-properties.test.ts` (rooms of a closed loop, overdrawn along any wall) failed the same way on a random plan. With the partitions of case 2 and a door 900 mm wide that ends 30 mm before the first partition, the plan left the doorway clear and the 3D fill stood in it, 27 mm by 150 mm up to the head (8,229,600 mm³). With the three readers on the corners before the step, the rooms, that property, and the doorway are right.
- [ ] RED: `test: expect no face of a short wall piece to run backward`
- [ ] GREEN: `fix: let no face of a short wall piece run backward`
- [ ] BLUE

### Task 10: Dismissing a notification that is gone changes nothing

- **Defect:** `editor/design-system/notifications/notification-store.ts:17-19` returns a new state for an id that is not in the list, so every reader draws again.
- **Behavior:** The reducer returns the same state object. A dismiss of a present id is as before.
- **Test file:** `editor/design-system/notifications/notification-store.test.ts`.
- **Implementer may touch:** `editor/design-system/notifications/notification-store.ts`.
- **Public signatures (unchanged):** `notificationReducer(state: NotificationState, action: StoreAction): NotificationState`; `emptyNotificationState`.
- **RED cases:** 1. dismiss of an unknown id on a state with two notices gives the same object (`toBe`); 2. the same on `emptyNotificationState`; 3. dismiss the same id twice: the second result is the object of the first; 4. dismiss of a present id gives a new state without it and leaves the old state as it was.
- **Sweeps and fixtures:** none.
- **GREEN approach:** Filter, and return `state` when the length did not change.
- [ ] RED: `test: expect a dismiss of a notification that is gone to keep the state`
- [ ] GREEN: `fix: keep the state when a dismissed notification is already gone`
- [ ] BLUE

---

## After the cycles (coordinator)

**Browser test that reads the export.** `e2e/tests/export-plan-svg.spec.ts:93-155` counts `line` elements with the id `wall:south` and facet ids in the walls layer. After Task 6 they are gone. Read the ink instead: put the exported file into an `svg` element and use `isPointInFill` of the walls path at a point in the open stretch, one beside it, and one on each facet. Land it as `test(e2e):` before the pull request opens.

**Scene pictures.** Run the scene-webgl project once and look at each difference before a refresh.

- Expected to move: scenes where walls of different thickness meet in a junction of three or more, or at a slight bend.
- Not expected to move: `junctions` and every scene with walls of one thickness. A difference there is a defect.
- darwin: `pnpm build && pnpm e2e --project=scene-webgl --update-snapshots=all`; linux: `refresh-scene-baselines.yml`. If the wall-top branch lands first, take the pictures once after both are in.

**Story and plan pictures.** Plan stories with thick and thin walls may lose the line across a mouth. Refresh through `refresh-story-baselines.yml`.

**Browser journey.** One house with 450 mm outside walls and 114 mm partitions:

1. Draw a partition from inside to a sharp outside corner. No point shows past the corner on the plan or in 3D.
2. Draw a room inside a room. The area in the inspector equals the free floor, and changing the thickness of the inner walls changes it.
3. Put a door 160 mm from a junction of three thick walls, on the middle wall if the junction is sharp. It is open on the plan, in 3D, and in the exported file. On an outer wall of a sharp junction the wall of the door still has a slanted jamb in 3D; "Left out" says why.

**Documents.** In `docs/specs/2026-11-18-geometric-kernel-and-first-arc-wall.md`, step 5.3 names the export among the readers that build their own walls. After Task 6 it reads `cutWalls`; add one sentence with a pointer to ADR-0331 in a `docs:` commit.

**Merge with `fix/cut-wall-tops-to-the-roof`.** Its task for junction fills changes `junction-fill-builder.ts` and the call in `wall-builder.ts`. Task 5 here splits the fill into pieces; the cut of the top goes over every piece that reaches the top. The later branch merges by hand and adds one test with a door beside a junction under a roof.

**Issue #1477** stays open for its other parts (hit test, snapping, and the wall graph that the plan builds on its own). Say so in the pull request, without a closing keyword.

## Left out

- Two thin walls that both leave the end of a thick wall at about 135 degrees, three thick walls within 25 degrees, and a partition on a thick run that bends by about 10 degrees. They still lose more than 12 cm² in 7 of 400 random junctions, against 166 before.
- A change in `core/roof/gable-wall-miter.ts`. A gable wall follows the corner of two walls, and Task 2 brings back that corner where a partition also ends there, so the gable wall and the wall below agree again (Task 2, case 14). At a slight bend (Task 3) the gable wall keeps its square end; the wall-top branch owns that file. On the outside of the bend the thin plan wall then reaches past the gable wall over it by up to half its thickness: 55 mm for 114 mm at a bend of 44 degrees, a triangle of 16 cm². Before Task 3 the plan wall had the same notch over its full height, so nothing gets worse. `gable-wall-miter.test.ts` pins the difference. The correction is to cut the thin gable wall on the line of the thick end, and it needs an issue of its own.
- The thin gable wall at a sharp corner under a roof made by "Cover this story". The roof gets a short side across the thick end, from (0,80.6) to (0,-225) for 450 and 114 mm at 45 degrees. The gable over the thin wall runs on to that side, 204 mm past the end of the wall below on one face and 318 mm on the other. It does so today without a partition as well, and a correction belongs in `core/roof`. The issue draft asks for this under "Done when", so it needs an issue of its own.
- "Cover this story" refuses a story ("slanted-side") where a slanted partition that divides two rooms ends at an outside corner. It does so for a rectangle and for walls of one thickness too, and Task 2 does not change it.
- A partition stub that stands in the outer room against an inner room is not taken out of the area, as in every room.
- The jamb of an opening in the 3D mesh of its own wall, beside a corner that is not square. Where a miter cuts one face of the wall back past the start of the opening, `mappedAlong` in `engine/scene/wall-builder.ts` moves the jamb on that face to the corner. The jamb then slants, and a wedge of the wall stands in the opening, outside the body of every other wall. Measured on this branch on 2026-12-28 at 1000 mm height, for a door 813 mm wide that starts 240 mm from the junction of 450 mm walls: 312 cm² at a corner of two walls 30 degrees apart, 145 cm² at 60 degrees, about 220 cm² on either outer wall of [0, 45, 90], and nothing on its middle wall or at a right angle. The plan leaves all of these doorways clear. Where the opening starts inside the other wall (100 mm from a right-angled corner), the same slant leaves 68 cm² of that wall open. This code is older than the branch and no task here changes it; `main` draws the same jambs. Task 5 made the wedge visible, because the fill no longer stands in front of it. The correction is a jamb square to the wall up to the body of the other wall, with the sill, the head, and the top to match. It changes how a wall with openings is drawn, which `fix/cut-wall-tops-to-the-roof` rewrites and partly moves to `engine/scene/wall-opening-cut-top.ts`, so it is not a call site and would be built twice. It needs an issue of its own, after both branches are merged. The review of the second correction of Task 5 found it and nothing else, so the third correction had nothing to build. An opening on a triangle piece (Task 4, the short pieces) also puts the crossing on the face line in 3D, (57,150) in place of (-5.06,150) in case 1, so the 3D piece overlaps the fill while the plan is right; it belongs to the same later issue.
- The other parts of #1477.

## Open questions and their defaults

1. A door on a wall that ends at a junction and that starts inside the body of another wall there: the other wall stays whole. A door on a wall that runs on through the junction is clear over its full depth, as today. Default: keep it so (a test pins it). The issue draft asked for no paint at all in the opening; that would cut a hole in the other wall.
2. The exported walls are one shape per floor and lose their wall ids. Default: accept, because separate shapes show a hairline between them.
3. The fill of the plan between a room and the room inside it still meets on the centerline of the inner walls. Default: keep, so a doorway there is filled from both sides.
4. A thin wall at a slight bend ends on the end of the thick wall and leaves a plain step. Default: no transition piece.
