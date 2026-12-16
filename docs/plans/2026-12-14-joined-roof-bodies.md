# Joined roof bodies, valleys, and lower wings: implementation plan

> Execution: role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. One behavior per cycle.

**Goal:** several roof bodies combine into one roof. A gable body across a hip roof gives two
valleys and one gable-end wall, a one-story wing keeps a lower roof that runs under the main eave,
a porch roof and a house roof join where they cross, "Cover this story" covers a story whose
corners are right angles, and the plan of an upper floor shows the lower roofs.

**Spec:** `docs/specs/2026-12-04-roofs-and-porches.md`, sections 6.2 to 6.4, 6.6, 10, 12.1, 12.4,
14.3 (acceptance items 1 to 4 and the roof part of item 6), and 14.4, with ADR-0245, ADR-0246,
ADR-0255, ADR-0256, ADR-0259, and ADR-0260. Issue #1034. The chimney half of slice 3 has landed
and is not in this plan.

**Architecture:** pure TypeScript in `core/` for the derivation. Each body is a solid (section
6.2). A face of one body loses the parts that lie inside the solid of another body, and one new
primitive, "subtract a convex polygon from a convex polygon", does the cutting. The scene nodes
keep their shape: a roof plane already holds a list of convex pieces, and the 3D builders already
draw every piece and every gable wall piece with its own bottom.

**Tech stack:** TypeScript, Vitest, fast-check, Playwright for the one scene baseline.

Names and line numbers below are as of `main` at `4cd8f07fa`.

## What exists today (read before the first cycle)

- `core/roof/roof-body.ts`: `RoofBody`, `eavePlanes`, `eavePlaneHeightAt`, `roofFootprint`,
  `outsetHalfPlane`, `roofBodyHeightAt`. One body only.
- `core/roof/roof-faces.ts`: `roofFaces(body)`, one convex face for each eave edge.
- `core/roof/roof-lines.ts`: `roofLines(body, faces)`. It names eave, rake, abutment, ridge, and
  hip. `valley` is in `RoofLineKind` and is never produced.
- `core/roof/gable-end-walls.ts`: `gableEndWalls(body)`. Every piece has `bottomAtFrom` and
  `bottomAtTo`, both equal to the plate height today.
- `core/roof/roof-eaves.ts`: soffits, fascias, and eave ends of one body.
- `core/roof/roof-geometry.ts`: `deriveRoofGeometry(roof, floor)` assembles the above.
- `core/roof/roof-surface-height.ts`: `roofSurfaceHeightAt(project, point)` already reads every
  roof and every porch roof of every floor, in world heights. It does not change.
- `core/roof/cover-story.ts`: `coverStoryRoofs(outerPolygons, values)` returns one hip body for a
  convex story and `[]` for any other story. Nothing outside `core/` calls it yet, because the
  Roof tool is not built.
- `core/porch/porch-roof.ts`: `porchRoof(porch)` gives the porch roof as a `Roof` with the porch
  id.
- `core/scene/roof-scene-node.ts`, `roof-planes.ts`, `roof-gable-walls.ts`, `roof-kind.ts`,
  `roof-plan-primitives.ts`, `porch-roof-node.ts`, `porch-kind.ts`, `porch-plan-primitives.ts`:
  one node for each roof, derived from that roof and its floor alone. `roofPlanesOf` groups faces
  by edge id into `pieces`, so several faces with one edge id already become several pieces.
- `engine/scene/roof-builder.ts`, `roof-trim-builder.ts`, `roof-gable-builder.ts`: build from the
  node. They need no change in this plan.
- `bridge/react/roof-harness-fixtures.ts` and `e2e/tests/scene-visual-regression.spec.ts`: the
  hip, gable, chimney, and porch scenes and their baselines.

## The project schema does not change

`Floor.roofs` is already a list of bodies, `Floor.porches` holds each porch with its roof
parameters, and every piece this plan adds is derived. No stored field is added or changed,
`CURRENT_SCHEMA_REVISION` stays 5, `core/model/known-keys.json` and the generated validators are
not touched, and no migration is written. `pnpm schema:check` stays in the gate of both pull
requests to prove it. An agent that finds a reason to store a new field stops and reports.

## Open questions

Each point below is a place where the spec is silent or looks wrong. The plan follows the
recommendation until the owner rules. The spec is not edited by this plan. None of these blocks
cycle 1 or cycle 2, and work can proceed on every recommendation.

1. **Trim inside another body.** Section 6.2 hides roof planes only. A soffit, a fascia, or an
   eave end of one body can lie inside another body: the west soffit of a cross gable runs back
   into the main block at 2,300 mm, below the ceiling, and would show inside the rooms.
   Recommendation: the same solids hide trim. A soffit is a level surface and is cut as a plane
   is; a fascia is cut to the spans of its line that stay outside, with the two rulings of cycle 11
   for a board inside another body and for a shared eave line; an eave end is kept or dropped
   whole. Cycles 10 to 12.
2. **A surface that two bodies share.** Section 6.2 says "below". Two bodies often hold the same
   plane (the bodies of an L-shaped story share their outer planes) or the same soffit level (an
   inside corner of two eaves). Read strictly, both keep the shared part and the two meshes
   fight; read loosely, both lose it and a hole opens. Recommendation: the body that comes first
   in the pass order keeps a shared surface and the later body loses it. The pass order is the
   floor order, then the stored order of the roofs of a floor, then the porches of that floor.
   Cycle 5.
3. **Line kinds the spec does not name.** Section 6.3 defines a valley as a crease where the
   surface rises on both sides. Where a low-pitch porch roof meets a steeper house plane, the
   surface rises on one side and falls on the other. An edge can also be a step: a plane that
   stops against the wall, the fascia, or the soffit of another body. Recommendation: a crease is
   named by its shape, `valley` when it is concave and `ridge` or `hip` when it is convex, and a
   step is an `abutment`, because the roof stops against something taller. A crease between two
   bodies is listed once, by the body that comes first in the pass order. Cycle 8.
4. **The rule behind "Cover this story" for right-angle outlines.** Section 14.3 names the feature
   and gives no rule for the bodies. Recommendation: one hip body for each maximal rectangle of
   the story outline, every edge an eave, the largest first. A convex story keeps the one body it
   gets today. A story that is not convex and has a slanted side, such as a rectangle with a
   canted bay, still gets no body, and the bay roof is drawn by hand as a trapezoid. Acceptance
   item 3 is then met by an authored trapezoid body (cycle 6), not by "Cover this story". The
   rooms must form one outline, and every side of it must be at least 300 mm long; any other
   story gets no body. Cycles 19 and 20.
5. **Lower roofs on the floor above: layer, tint, and which floor.** Section 10 asks for solid
   lines and "a tint from its finish". The plan primitives have no ink that follows a finish
   (ADR-0261), and the porch deck uses the `surfaceFill` ink for the same wording. Recommendation:
   fill with `surfaceFill`, stroke with `outline`, no dash, in the `aboveWalls` layer, so the
   "Roof lines" toggle and the `roofLines` export option hide them with the other roof lines. The
   floor above is the floor with the lowest elevation above the host floor, and the first of them
   in the floor list when several share that elevation, as for chimney segments (ADR-0254).
   Cycles 17 and 18.
6. **Where the notice of section 12.4 is shown.** The roof inspector is being built in another
   lane (see "Other lanes"). Recommendation: this plan lands the pure function that finds the
   gable edges to flag (cycle 14), and the inspector row is a follow-up issue filed by the
   orchestrating session, to be built after that lane merges.

## What lands and what waits

Lands: the convex subtraction; the bodies of a project in world heights; the hidden parts of
section 6.2 for planes and trim; the visible faces; lines with valleys; gable-end walls that stop
at another roof; the joined geometry in the roof and porch scene nodes, so the 3D view and the
plan show it; lower roofs on the floor above in the plan and the SVG export; "Cover this story"
for right-angle stories as a pure function; one scene fixture of an invented house with a
baseline.

Waits: the Roof tool and its "Cover this story" button (no tool exists; the function is ready for
it); the inspector row for the notice; "Refit to walls" for several bodies; the other notices of
section 12.4.

| Acceptance line of section 14.3                         | Where                    |
| ------------------------------------------------------- | ------------------------ |
| 1. Two valleys, one gable-end wall, no plane inside     | cycles 3 to 9, 13, 15    |
| 2. A wing roof runs under the main eave to the wall     | cycles 4, 6, 15          |
| 3. A trapezoid over a canted bay gives three facets     | cycle 6                  |
| 4. A porch roof and a one-story roof join               | cycles 6, 8, 16          |
| 5. Chimney                                              | landed, not in this plan |
| 6. A fixture of the test building has a baseline (roof) | cycle 21                 |
| Contents: lower roofs drawn on the floor above          | cycles 17, 18            |
| Contents: "Cover this story" for right-angle corners    | cycles 19, 20            |
| Contents: the notice of a gable-end wall above a roof   | cycle 14 (function only) |

## Global constraints

- `core/` imports no React, no Three.js, and no DOM global. Cycles 1 to 20 change files in
  `core/` only, apart from one story in cycle 17. Cycle 21 changes `bridge/react/` and `e2e/`.
- The test author does not read implementation bodies, and the implementer does not read test
  files. Each cycle lists the files that may change. An agent that needs another file stops and
  reports.
- After each GREEN the orchestrating session runs `pnpm green:proof --commit HEAD` in the
  background with the sandbox off and Node 22 first on `PATH` (ADR-0225).
- Lint limits: 40-line functions, 300-line files, three parameters, nesting of three, complexity
  of 10, and no magic number other than -1, 0, 1, 2, and 100 in production source. Name every
  other number.
- Heights inside the joined pass are world heights (floor elevation plus the height above the
  floor). Every height in `RoofGeometry` and in a scene node stays relative to the host floor.
- Derived plan coordinates are snapped to `DERIVED_COORDINATE_GRID_MM`, and a piece that
  `isDegenerateFace` rejects is dropped.
- Property tests pin a seed and a run count as constants at the top of the test file and pass
  them as `{ numRuns: RUNS, seed: SEED }`, as `core/roof/roof-geometry-properties.test.ts` does.
  The seed is in the file, so a failure names it. Roof properties have known residual failures on
  other seeds (#1297); a property in this plan that fails on its first seed is a finding to
  report, not a reason to hunt for a passing seed.
- Run one test file with `pnpm exec vitest run --project unit <path>`.
- New public names are exported from `core/index.ts` in one new block placed after the last
  export from `./roof/`. Do not edit the existing `./roof/roof-body` export block.
- A roof that stands alone must derive exactly as today. Cycle 13 pins it, and the four existing
  scene baselines must not change.
- Commit subjects are Conventional Commits, at most 100 characters, plain English, with no
  milestone code, no cycle number, and no trailer. No agent runs `git stash`.
- Text in files: US English, no em-dash, no name of another product, and no real house. Every
  test building and fixture is invented.
- Local gate for each pull request: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`,
  `pnpm test`, `pnpm build`, `pnpm schema:check`, `pnpm rgb:audit --range origin/main..HEAD`.
  Then `/clean-code-review` and `/review`, and a merge commit after `ci-complete`.

## Other lanes

**Room records (#687, worktree `vernacular.wt/room-records`).** That lane changes room derivation
and room identity. It edits `core/topology/**`, `core/scene/scene-graph.ts`,
`core/scene/scene-graph-assembly.ts`, `core/scene/scene-graph-deriver.ts` and their tests,
`core/scene/scene-graph-parity-fixtures.ts`, `core/model/types.ts`, `core/model/known-keys.json`,
the generated validators, `core/commands/testing/**`, `core/export/svg/svg-plan-exporter.test.ts`,
`core/export/svg/svg-plan-exporter-test-fixtures.ts`, `core/export/svg/plan-preview.test.ts`, and
`core/index.ts`. This plan touches none of them except `core/index.ts`, where it only adds a new
block. `coverStoryRoofs` takes the outer polygons of the rooms as plain point lists and imports
nothing from `core/topology`, so the new room derivation does not reach it. The tool that will
read those polygons from the floor plan geometry is not in this plan and should be wired after
that lane merges. Scene graph and SVG tests in this plan go in new test files.

**Chimney and roof inspectors (worktree `vernacular.wt/chimney-roof-inspectors`).** That lane
edits `core/roof/roof-body.ts` and `core/roof/roof-body.test.ts` (it adds `roofPlateHeight` and
`roofPlateBelowWalls`), `core/commands/handlers/roof-*`, `core/model/require-rule.ts`,
`editor/elements/**`, `editor/plan/length-field*`, `tests/architecture/element-registrations.test.ts`,
and `core/index.ts` (inside the roof command block and the `./roof/roof-body` block). This plan
does not modify `core/roof/roof-body.ts` or its test: new code goes in new files and imports from
it. This plan creates nothing under `editor/elements/`. A merge conflict in `core/index.ts`, if
one appears, is resolved by keeping both sides.

## Decisions this plan makes

1. **A body is hidden by every other body, one pair at a time.** No global arrangement is built.
   For `n` bodies the cost is `n * (n - 1)` pair tests. `visibleRoofFaces` subtracts the hidden
   regions of every other body, with no bounding-box skip: `hiddenRegions` reads a surface as a
   whole plane, and every caller cuts the regions to its own face, soffit, or line, so a region
   outside the face removes nothing.
2. **`deriveRoofGeometry` keeps its meaning,** the geometry of one body alone. The joined
   geometry is a new function with the same result type, so every consumer of `RoofGeometry`
   reads the joined result without a change of shape. `faces` may then hold several faces with
   one edge id.
3. **A gable edge whose wall has no piece gives no wall.** The inner end of a cross gable is an
   authored gable edge, and "one gable-end wall" in acceptance item 1 counts walls with a piece.
4. **Collinear lines of one kind that share an end are one line,** so a line count does not
   depend on how a face was cut into pieces. An edge between two pieces of one plane, or between
   planes that coincide, is no line.
5. **A roof node is rebuilt only when the roof, its floor inputs, or a body that overlaps its
   footprint changes** (cycle 16). Section 6.6 asks for memoizing on every floor's roofs; this is
   the same rule, limited to the bodies that can change the result.
6. **A porch gable wall still ignores house walls** (ADR-0260), and its bottom is raised by other
   bodies as any gable wall's is.

## The sample buildings

Cycle 2's RED creates `core/roof/joined-roof-samples-test-support.ts`, built on
`core/roof/roof-samples-test-support.ts`, and later tests reuse it. Every body has pitch 0.5,
overhang 400, rake overhang 300, and plate height 2,700 unless it says otherwise.
`roofThickness()` is 200, so a soffit is at `2700 - 0.5 * 400 - 200 = 2300` and an eave line is at
`2500`. All of these buildings are invented.

```
main          the sample hip: (0, 0) (10000, 0) (10000, 6000) (0, 6000), id roof-sample
              ridge (3000, 3000) to (7000, 3000), length 4000, height 4200

crossGable    id roof-gable, same floor as main
              south (3000, -1000) -> east (7000, -1000) -> north (7000, 3000) -> west (3000, 3000)
              south and north are gable edges, east and west are eave edges
              own ridge on x = 5000 at height 2700 + 0.5 * 2000 = 3700

shortGable    crossGable with its north edge at y = 1000 in place of y = 3000

wing          id roof-wing, on the floor below main (see twoStory)
              south (3000, 6000) -> east (7000, 6000) -> north (7000, 10000) -> west (3000, 10000)
              south abutting, east and west eave, north gable
              ridge on x = 5000 from y = 6000 to y = 10300, length 4300, height 3700

bay           id roof-bay, on the floor below main, overhang 0
              west (0, 0) -> front (900, -900) -> east (2100, -900) -> wall (3000, 0)
              west, front, east are eave edges, wall is abutting

shallowBay    the bay with its front at y = -600, id roof-bay, overhang 0, on the floor below main
              west (0, 0) -> front (600, -600) -> east (2400, -600) -> wall (3000, 0)
              west, front, east are eave edges, wall is abutting

wingThroughWall
              the wing with its south edge at y = 5000 as a gable edge, so it runs through the
              wall of main and is cut at y = 6000
              south (3000, 5000) -> east (7000, 5000) -> north (7000, 10000) -> west (3000, 10000)
              south and north are gable edges, east and west are eave edges

legA, legB    the two bodies of an L-shaped story, same floor, every edge an eave
              legA (0, 0) to (10000, 6000), first in the pass order
              legB (0, 0) to (4000, 10000)

porch         a porch on the floor of main: outline (2000, -2000) (8000, -2000) (8000, 0) (2000, 0),
              the north edge attached, roof pitch 0.25, roof overhang 300, plateHeight 2150;
              no `roofEdge` is set, so the three free edges are eaves and the roof has hipped ends

twoStory      floors `ground` (elevation 0) and `upper` (elevation 3000), ceiling height 2700 on
              both; main on `upper`, wing and bay on `ground`
              world plate of main 5700, world soffit of main 5300
oneStory      one floor at elevation 0 that holds every body named in the test
```

Worked numbers used by several cycles, for `main` with `crossGable` on one floor:

- The gable's west plane is `2700 + 0.5 * (x - 3000)` and the main south plane is `2700 + 0.5 * y`.
  They meet on `y = x - 3000`. The west valley runs from the eave corner `(2600, -400)` at height
  2500 to `(5000, 2000)` at height 3700. Its plan length is `2400 * sqrt(2) = 3394.113` and its
  true length is `sqrt(2400^2 + 2400^2 + 1200^2) = 3600`. The east valley mirrors it, from
  `(7400, -400)` to `(5000, 2000)`.
- The gable ridge is visible from `(5000, -1300)` to `(5000, 2000)`, length 3300, height 3700. It
  dies into the main south plane, which is at 3700 where `y = 2000`.
- The main south face alone is the trapezoid `(-400, -400) (10400, -400) (7000, 3000) (3000, 3000)`,
  area 25,160,000 mm2. It loses the triangle `(2600, -400) (7400, -400) (5000, 2000)`, area
  5,760,000, and keeps 19,400,000.
- The gable's west face keeps the quad `(2600, -1300) (5000, -1300) (5000, 2000) (2600, -400)`,
  area `(900 + 3300) / 2 * 2400 = 5,040,000`. The east face mirrors it.

## Order

| Pull request | Branch                               | Cycles   | Depends on     |
| ------------ | ------------------------------------ | -------- | -------------- |
| 1            | `feat/join-roof-bodies-with-valleys` | 1 to 14  | nothing        |
| 2            | `feat/joined-roofs-in-the-views`     | 15 to 21 | pull request 1 |

Pull request 1 changes no view: the new functions are not called by a scene node yet. Pull
request 2 turns them on. The two may be batched into one when they are ready together.

---

## Pull request 1: the joined derivation

### Cycle 1: subtract a convex polygon from a convex polygon

**Files:** create `core/geometry/convex-subtract.ts`; modify `core/index.ts`. Test:
`core/geometry/convex-subtract.test.ts`.

**Interface:**

```ts
/** The convex pieces of `polygon` that lie outside `hole`. Both are convex and counterclockwise. */
export function subtractConvexPolygon(polygon: readonly Point[], hole: readonly Point[]): Point[][]
```

**RED** asserts, on the square `(0,0) (4000,0) (4000,4000) (0,4000)`:

- Minus the square `(1000,1000)` to `(3000,3000)`: four pieces, each convex and counterclockwise,
  with areas that sum to 12,000,000 and no piece point strictly inside the hole.
- Minus the triangle `(1000,0) (3000,0) (2000,1000)`: the pieces sum to 15,000,000.
- Minus a hole that does not overlap, `(5000,0)` to `(6000,1000)`: one piece, the square itself,
  with its four corners unchanged.
- Minus a hole that only touches along the edge `x = 4000`: the square itself.
- Minus a hole that holds the whole square: `[]`. Minus an empty hole: the square itself.
- The main south face minus `(2600,-400) (7400,-400) (5000,2000)`: areas sum to 19,400,000.
- A property with a pinned seed over two random convex polygons: the area of the polygon equals
  the area of the pieces plus the area of the polygon clipped to the hole, within a relative
  `1e-6`, and no two pieces overlap by more than a degenerate face.

**GREEN:** first clip the polygon to every inside half-plane of the hole; if nothing is left,
return the polygon unsplit. Otherwise walk the hole edges in turn: emit the part of the remainder
outside the edge (through `clipConvexPolygon` with the reversed half-plane) and keep the part
inside as the new remainder.

**Commits:** `test: pin the subtraction of a convex polygon from a convex polygon` /
`feat: subtract a convex polygon from a convex polygon` / `refactor: ...`.

### Cycle 2: every roof body of a project, in world heights

**Files:** create `core/roof/placed-roof-bodies.ts`; modify `core/index.ts`. Tests:
`core/roof/placed-roof-bodies.test.ts`, `core/roof/joined-roof-samples-test-support.ts`.

**Interface:**

```ts
/** A roof body with the world height of its host floor. */
export interface PlacedRoofBody {
  body: RoofBody
  /** World height of the host floor's finished floor, in millimeters. */
  elevation: number
  floorId: string
  /** The body's place in the pass. Where two bodies share a surface, the lower order keeps it. */
  order: number
}
export function placedRoofBodies(project: Pick<Project, 'floors'>): PlacedRoofBody[]
```

**RED** asserts: `twoStory` gives main with elevation 3000 and the wing and bay with elevation 0;
the order follows the floor list, then the roofs of a floor, then its porches; a porch with a roof
gives a body with the porch id and the porch `plateHeight` (2150 for the sample), and a porch with
no roof gives none; a roof the rules reject and a porch the rules reject are skipped; a clockwise
roof arrives counterclockwise; a roof with no `plateHeight` gets the floor's ceiling height.

**GREEN:** `acceptedRoof`, `acceptedPorch`, `porchRoof`, and `roofBody`. **BLUE** may make
`roofSurfaceHeightAt` read this list, with no change of behavior.

**Commits:** `test: pin the roof bodies of a project in world heights` /
`feat: list the roof bodies of a project in world heights` / `refactor: ...`.

### Cycle 3: the part of a plane hidden under another body's plate outline

**Files:** create `core/roof/roof-hidden-regions.ts`; modify `core/index.ts`. Test:
`core/roof/roof-hidden-regions.test.ts`.

**Interface:**

```ts
/** A world height over the plan: base + dot(point, gradient). A level surface has a zero gradient. */
export interface HeightPlane {
  base: number
  gradient: Point
}
/** A surface of one body: its plane over the whole plan, and the body's place in the pass. */
export interface OwnedSurface {
  plane: HeightPlane
  order: number
}
/** The world plane over one eave edge of a placed body. */
export function eaveHeightPlane(placed: PlacedRoofBody, plane: EavePlane): HeightPlane
/** The convex plan regions where the surface lies inside the solid of `other` (section 6.2). */
export function hiddenRegions(surface: OwnedSurface, other: PlacedRoofBody): Point[][]
```

**RED** (rule 1 only; every `other` in this cycle has overhang 0, so no eave band exists):

- Main south plane against `crossGable` with overhang 0: one region, the pentagon
  `(3000,-1000) (7000,-1000) (7000,0) (5000,2000) (3000,0)`, area 8,000,000.
- The gable's west plane against `main` with overhang 0: one region inside the main outline, the
  points with `y >= 0`, `y >= x - 3000`, and `y <= 9000 - x`.
- Main south plane on `upper` against the wing on `ground`: `[]`, because the wing is lower.
- A wing plane against main in `twoStory`, with the wing moved to overlap the main outline: the
  overlap is hidden, because the solid of the main body goes down to the ground.
- `crossGable` with overhang 0, moved 20,000 mm in x: the same pentagon moved with it,
  `(23000,-1000) (27000,-1000) (27000,0) (25000,2000) (23000,0)`, area 8,000,000. The surface is a
  whole plane; the far-away case is cycle 6's.

**GREEN:** start from the plate outline of `other` and clip by one half-plane for each of its
eave planes, "the surface is below this plane". The half-plane comes from the difference of the
two `HeightPlane`s. Two parallel planes give no line: the whole outline or nothing.

**Commits:** `test: pin the part of a roof plane under another body` /
`feat: find the part of a roof plane under another body` / `refactor: ...`.

### Cycle 4: the part of a plane hidden in another body's boxed eave

**Files:** modify `core/roof/roof-hidden-regions.ts`. Test:
`core/roof/roof-hidden-eave-band.test.ts`.

**RED** (rule 2). The surface is a whole plane (decision 1), so a region can lie outside the
surface's own face. Every test but the last pins the region count and the total area.

- Main south plane against `crossGable` (overhang 400): three regions, total 8,480,000. The
  pentagon of cycle 3, and one quad in each eave band of the gable:
  `(2600,-800) (3000,-800) (3000,0) (2600,-400)` and `(7000,-800) (7400,-800) (7400,-400) (7000,0)`,
  240,000 each. The side `y = -800` is where the plane meets the gable's soffit,
  `2700 + 0.5 * y = 2300`.
- The gable's west plane against `main`: three regions, total 27,480,000. The region of cycle 3,
  `(0,0) (3000,0) (6000,3000) (3000,6000) (0,6000)`, 27,000,000, and one quad in the south band and
  one in the north band of `main`: `(2200,-400) (2600,-400) (3000,0) (2200,0)` and
  `(2200,6000) (3000,6000) (2600,6400) (2200,6400)`, 240,000 each. The side `x = 2200` is where the
  plane meets the soffit of `main`, `2700 + 0.5 * (x - 3000) = 2300`. The part on the gable's own
  face is the triangle `(2600,-400) (3000,0) (2600,0)`, 80,000, which cycle 6 removes.
- The wing's east plane against `main` in `twoStory`: three regions, total 57,230,000. The region
  of rule 1, `(1000,0) (10000,0) (10000,6000) (1000,6000) (500,5500) (500,500)`, 56,750,000 (the
  solid of `main` goes down to the ground), and one quad in the south band and one in the north
  band of `main`: `(1400,-400) (1800,-400) (1800,0) (1000,0)` and
  `(1000,6000) (1800,6000) (1800,6400) (1400,6400)`, 240,000 each. The side `x = 1800` is where the
  plane meets the world soffit of `main`, `2700 + 0.5 * (7000 - x) = 5300`. No region holds
  `(6000,6200)`, a point of the wing's own face under the main eave, where the plane is at 3200:
  the wing passes under the eave.
- A gable edge and an abutting edge of `other` give no band. A level surface at 2400 against the
  wing at elevation 0: three regions, total 19,440,000, the plate outline (16,000,000) and the two
  eave bands, `(2600,6000)` to `(3000,10300)` and `(7000,6000)` to `(7400,10300)`, 1,720,000 each.
  No region holds `(5000,10150)`, under the rake overhang, and no region corner has `y < 6000`. A
  level surface at 2400 is used because it lies in the wedge of every eave band (soffit 2300, eave
  line 2500). The rake overhang sets the length of an eave band (4,300 here) and adds no band of
  its own.
- Guard, not RED: an eave edge with overhang 0 gives no band. Main south plane against
  `crossGable` with overhang 0 and rake overhang 300: one region, the pentagon, 8,000,000. This
  passes before GREEN. It stays in the same commit so that a band of no width is never returned as
  a region.

**GREEN:** for each eave edge of `other`: its footprint clipped to the outside of the edge's
plate line, then by "below every eave plane of `other`", then by "at or above the soffit of
`other`", a level `HeightPlane`.
A band with no area gives no region. Two eave bands that meet at a corner both hold the corner
square, so two regions can overlap there. Callers subtract regions, so an overlap changes nothing,
and no test sums areas where a corner square is hidden.

**Commits:** `test: pin the part of a roof plane inside another body's eave` /
`feat: hide a roof plane inside another body's boxed eave` / `refactor: ...`.

### Cycle 5: of two bodies that share a surface, the first keeps it

**Files:** modify `core/roof/roof-hidden-regions.ts`. Test:
`core/roof/roof-hidden-shared-surface.test.ts`.

**RED** (open question 2), with `legA` (order 0) and `legB` (order 1), whose west planes are the
same plane and whose south planes are the same plane:

- `hiddenRegions` of the west plane of `legA` against `legB` is `[]`. Before this cycle it holds
  `(1000, 3000)`.
- `hiddenRegions` of the west plane of `legB` against `legA` has one region inside the plate
  outline of `legA`, the triangle `(0,0) (3000,3000) (0,6000)`, area 9,000,000. It also has regions
  in the eave bands of `legA` (the quad `(-400,-400) (0,0) (0,6000) (-400,6400)`, 2,560,000, and
  two corner triangles of 80,000 that lie inside that quad), so the test finds the triangle by its
  corners and pins no region count and no total.
- With the orders swapped, the west plane of `legB` against `legA` is `[]`, and the west plane of
  `legA` against `legB` has one region inside the plate outline of `legB`, the quad
  `(0,0) (2000,2000) (2000,8000) (0,10000)`, area 16,000,000.
- A level surface at 2300 with order 1 against `legA` (order 0, soffit 2300) is hidden over the
  whole footprint of `legA`: the points `(5000,-200)`, `(-200,3000)`, `(5000,6200)`, and
  `(10200,3000)`, one in each eave band, are each in a region. No total is pinned, because the
  four corner squares are in two bands each.
- A level surface at 2300 with order 0 against `legB` (order 1) has exactly one region, the plate
  outline of `legB`, `(0,0) (4000,0) (4000,10000) (0,10000)`, area 40,000,000. Rule 1 hides any
  surface inside a plate outline; the tie applies only in the eave bands, and no region holds
  `(-200,8000)`, `(4200,8000)`, `(2000,10200)`, or `(2000,-200)`.

**GREEN:** when the surface and a plane (or the soffit) of `other` are parallel and within
`LENGTH_TOLERANCE_MM`, the surface counts as below when `other.order` is lower than
`surface.order`, and as not below otherwise.

**Commits:** `test: pin which body keeps a surface that two bodies share` /
`fix: give a shared roof surface to the first body` / `refactor: ...`.

### Cycle 6: the visible faces of a body among other bodies

**Files:** create `core/roof/visible-roof-faces.ts`; modify `core/index.ts`. Test:
`core/roof/visible-roof-faces.test.ts`.

**Interface:**

```ts
/** The faces of the body with the parts inside any other body removed, as convex faces. */
export function visibleRoofFaces(
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
): RoofFace[]
```

`others` never holds the body itself. A face cut into several pieces gives several `RoofFace`s
with one edge id, in the order of the faces of `roofFaces`.

**RED:**

- **Cross gable (acceptance 1).** Main: the south pieces sum to 19,400,000 and no south piece
  point lies strictly inside the triangle `(2600,-400) (7400,-400) (5000,2000)`; the west, north,
  and east faces equal those of `roofFaces`. Gable: the west pieces cover the quad
  `(2600,-1300) (5000,-1300) (5000,2000) (2600,-400)`, area 5,040,000; the east mirrors it; the
  corner `(5000, 2000)` has height 3700 and `(2600, -400)` has height 2500.
- **Wing (acceptance 2).** In `twoStory` the wing has two faces, each 2400 by 4300, area
  10,320,000, and each reaches `y = 6000`. The faces of main equal those of `roofFaces`.
  `hiddenRegions` of a wing plane against main is not empty (cycle 4), but every region lies at
  `x <= 1800`, at `x >= 8200`, or at `y <= 6000`, so none reaches a wing face.
- **Bay (acceptance 3).** In `twoStory` the bay has three faces. The crease between front and
  west is `x = (sqrt(2) - 1) * y + 900 * sqrt(2)`, so the front face is the trapezoid
  `(900,-900) (2100,-900) (1727.208,0) (1272.792,0)` and the west face is the triangle
  `(0,0) (900,-900) (1272.792,0)`. The two wall corners are at height 3150.
- **Porch and house roof (acceptance 4).** In `oneStory` with main and the porch, the main south
  face loses the trapezoid `(3400,-400) (6600,-400) (6200,-200) (3800,-200)`, area 560,000, and
  no visible piece of the porch's south face reaches `y > -200`. The porch south plane is
  `2650 + 0.25 * y` and meets `2700 + 0.5 * y` at `y = -200`, height 2600.
- **L-shaped story.** `legB` has no visible piece whose every corner is inside the outline of
  `legA` on the shared west plane, and the west pieces of `legA` equal its west face.
- **A body far away.** With `crossGable` moved 20,000 mm in x, the faces of main and of the moved
  gable equal those of `roofFaces`. `hiddenRegions` of the main south plane against that gable is
  not empty (cycle 3), so this pins that a region outside a face removes nothing.
- Every piece is convex, counterclockwise, on the derived grid, and not degenerate. Heights come
  from the face's own plane, except that a corner kept from `roofFaces` keeps its joined height,
  and are relative to the host floor.

**GREEN:** for each face of `roofFaces`, subtract every hidden region of every other body. A region
outside the face removes nothing.

**Commits:** `test: pin the visible faces of joined roof bodies` /
`feat: remove the parts of a roof face inside another body` / `refactor: ...`.

### Cycle 7: properties of the visible faces

**Files:** create `core/roof/joined-roof-arbitraries-test-support.ts`. Test:
`core/roof/visible-roof-faces-properties.test.ts`. Production: none of its own; the GREEN of
cycle 6 serves both test files.

Both properties are the ones section 14.4 asks for. Constants at the top of the file:
`RUNS = 100`, `POINT_CHECK_SEED = 2026121401`, `MOTION_SEED = 2026121402`. The arbitrary gives two
or three bodies from `roofArbitrary`, moved so their footprints overlap, each on a floor at
elevation 0 or 3000.

- **Point by point.** The test support holds a point test written straight from section 6.2:
  `insideSolid(point, height, body)`. For 50 random points in each face of each body, the point is
  in a visible piece of that face exactly when its plane height is in no other body's solid. A
  point is skipped when the answer of the point test changes within 1 mm of it, so boundaries and
  shared surfaces are left to the unit tests.
- **Rigid motion.** Translating every body by up to 50,000 mm, or rotating every body about the
  origin, moves every piece corner with it and changes no height, within the tolerances of
  `core/roof/roof-geometry-properties.test.ts`. The comparison is by piece area per edge id and by
  the point set, not by piece order.

A failure is reported with its counterexample. If it is a residual of #1297, the orchestrating
session narrows the arbitrary and says so in the test; it does not change the seed silently.

**Sequence and commits:** the test author writes this file before the GREEN of cycle 6, as a
second `test:` commit directly after cycle 6's RED, so both test files fail for lack of
`visibleRoofFaces`. The commit auditor accepts two RED commits before one GREEN. The GREEN of
cycle 6 must make both files pass. If a property still fails after that GREEN, this cycle gets its
own `fix:` and `refactor:` commits; otherwise it has no further commit.
`test: check the visible roof faces against the solids point by point`.

### Cycle 8: the lines of joined bodies, with valleys

**Files:** create `core/roof/joined-roof-lines.ts`; modify `core/index.ts`. Test:
`core/roof/joined-roof-lines.test.ts`.

**Interface:**

```ts
export const ROOF_LINE_SAMPLE_MM = 10 * LENGTH_TOLERANCE_MM
/** The lines of one body among the others, from its visible faces (section 6.3). */
export function joinedRoofLines(
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
  faces: readonly RoofFace[],
): RoofLine[]
```

**Rules** (open question 3, decision 4). Each edge of each visible piece is first split at every
corner of every visible piece, of this body and of the other bodies, that lies inside it, so that
each part has one kind along its length. A part that two pieces of one plane of the body share is
a cut and is no line. A cut leaves pieces whose corners fall inside a neighbor's edge, and one edge
can be no line over one part and a crease or a step over another. For each part:

1. On the body's own footprint boundary: `eave`, `rake`, or `abutment`, as `roofLines` names it.
2. Otherwise find the visible surface at the edge on each side. Take the point
   `ROOF_LINE_SAMPLE_MM` to that side of the middle of the edge. Every body, this one included,
   whose footprint holds the point offers its surface there, which is its lowest eave plane at the
   point. The surface counts when it holds the edge (its world height at each end of the edge is
   within twice `LENGTH_TOLERANCE_MM` of that end, because a shared surface ends where the gap is
   exactly one tolerance) and is visible at the point (the point is in no
   region of `hiddenRegions` of that plane against any other body). If several count, take the
   highest at the point. A roof far above or below the edge is not a side of it, and neither is a
   plane that is hidden there. If a surface counts on both sides and the two lie in one plane, or
   in planes that coincide, the edge is no line. Planes of one body coincide when their gradients
   differ by less than `ANGLE_TOLERANCE_RAD`; planes of two bodies when they differ by less than
   `SHARED_SURFACE_SLOPE_TOLERANCE`, as in `hiddenRegions`.
3. If a surface counts on both sides and the planes differ, the edge is a crease. With `n` the
   unit normal toward one side, the surface rises away from the edge by `dot(gradient, n)` on that
   side and by `dot(otherGradient, -n)` on the other. A positive sum is a `valley`. A negative sum
   is a `ridge` when the two ends are level within `LENGTH_TOLERANCE_MM` and a `hip` otherwise.
4. If no surface counts on one side, the edge is a step and is an `abutment`: the piece stops
   against the wall, the fascia, or the soffit of another body.
5. A crease between two bodies is one line of the two planes that make it. Its parts are the
   crease parts that the visible pieces of either body trace between those two planes, of one
   kind. Parts that overlap or meet within `LENGTH_TOLERANCE_MM` along the line where the planes
   cross form one line, from the outermost corner to the outermost corner. The body with the
   lower order lists the line and the other body lists nothing for that pair. The order decides
   who lists a crease and never how far it runs. A body does not list a crease whose two sides
   both belong to one other body.
6. Lines of one kind that share an end and are collinear in 3D are joined, so a rake or an
   abutment stays two segments where it bends at a ridge end.

**RED:**

- **Cross gable.** Main lists two valleys, `(2600,-400)` at 2500 to `(5000,2000)` at 3700 and its
  mirror, plan length 3394.113 each; one ridge, 4000 long at 4200; four hips; and its south eave
  as two lines, `(-400,-400)` to `(2600,-400)` and `(7400,-400)` to `(10400,-400)`, 3000 each. The
  gable lists one ridge from `(5000,-1300)` to `(5000,2000)`, length 3300 at 3700; two eaves of
  900, on `x = 2600` and `x = 7400` from `y = -1300` to `y = -400`; two rakes on
  `y = -1300`, each 2400, `(2600,-1300)` at 2500 to `(5000,-1300)` at 3700 and its mirror, which
  meet at the ridge end; no rake on `y = 3300`; and no valley. Both bodies together list exactly two
  valleys.
- **Wing in `twoStory`.** The wing lists two abutments on `y = 6000`, each 2400,
  `(2600,6000)` at 2500 to `(5000,6000)` at 3700 and its mirror, a ridge of 4300 at 3700, and no valley. The lines of main equal `roofLines` of main.
- **Bay.** Two hips, each from `(900,-900)` at 2700 to `(1272.792, 0)` at 3150 (and the mirror),
  plan length 974.153, and no ridge.
- **Porch and house roof.** The earlier body lists the concave crease from `(3800,-200)` to
  `(6200,-200)`, level at 2600 and 2400 long, as a `valley`, and the two creases from
  `(3400,-400)` at 2500 to `(3800,-200)` at 2600 (and the mirror), plan length 447.214,
  each a `valley`.
- **L-shaped story.** One valley from `(4400, 6400)` at 2500 to `(2000, 4000)` at 3700, plan
  length 3394.113; the ridge of `legA`, 4000 long at 4200; the visible ridge of `legB` from
  `(2000, 4000)` to `(2000, 8000)` at 3700; a hip of `legA` from `(3000, 3000)` to `(2000, 4000)`,
  plan length 1414.214; and no line on the shared west plane between `(2000, 4000)` and
  `(0, 6000)`.
- **An L-shaped story with a wall out of line.** The same story with the west wall of `legB`
  moved by `d` mm, so that the two west planes meet in a sliver. For `d` of 0.5, 2, and 20, `legA`
  lists exactly two lines that are not eaves with their middle in `x < 1100`, `4500 < y < 6500`: a
  `hip` from `(-400, 6400)` at 2500 to the crossing point, and a `valley` from the crossing point
  to the eave point at 2500. `legB` lists none there.

  | d   | crossing point (x, y, height)  | eave point (x, y) |
  | --- | ------------------------------ | ----------------- |
  | 0.5 | (1000.055, 4999.945, 3200.028) | (-399.860, 6400)  |
  | 2   | (1000.200, 4999.800, 3200.100) | (-399.440, 6400)  |
  | 20  | (1002.004, 4997.996, 3201.002) | (-394.403, 6400)  |

  Ends compare within 0.01 mm, not `VERTEX_TOLERANCE_MM`: at `d = 0.5` the two eave ends are 0.14
  mm apart. The plan length of each line is about 1980. Neither leg lists an `abutment`, at any
  `d`. `legA` lists 1 ridge, 5 hips, and 3 valleys; `legB` lists 0 ridges, 5 hips, and 0 valleys.
  The constant is pinned as `ROOF_LINE_SAMPLE_MM` equal to `10 * LENGTH_TOLERANCE_MM`.

- **A bay under the main eave.** `shallowBay` on the floor below main lists two hips,
  `(600,-600)` at 2700 to `(848.528, 0)` at 3000 and its mirror `(2400,-600)` at 2700 to
  `(2151.472, 0)` at 3000, plan length 649.435 each, and no ridge and no valley. The middle of
  each hip lies under the eave of main, inside its footprint. The lines of main equal `roofLines`
  of main.
- **A wing through the main wall.** `wingThroughWall` on the floor below main lists two abutments
  on `y = 6000`, `(2600,6000)` at 2500 to `(5000,6000)` at 3700 and its mirror from
  `(7400,6000)`, each 2400, a ridge from `(5000,6000)` to `(5000,10300)` at 3700, and no rake on
  `y = 4700`.
- **The porch under the house eave.** In `oneStory` with main and the porch, the porch lists
  exactly six abutments: `(7400,-400)` at 2300 to `(6600,-400)` at 2500 (800 long, against the
  fascia) and its mirror `(2600,-400)` to `(3400,-400)`; `(7400,-400)` to `(7400,0)`, level at
  2300 (400 long, against the soffit) and its mirror on `x = 2600`; and `(8300,0)` at 2075 to
  `(7400,0)` at 2300 and its mirror `(1700,0)` to `(2600,0)` on the attached edge. No line lies
  on `y = -400` between `x = 7400` and `x = 8300` or between `x = 1700` and `x = 2600`. The porch
  lists two hips, `(8300,-2300)` at 2075 to `(6200,-200)` at 2600 and its mirror from
  `(1700,-2300)` to `(3800,-200)`, and no valley.
- **Short gable.** Each of the two valleys runs from `(2600,-400)` at 2500 to `(4300,1300)` at
  3350 (and the mirror), plan length 2404.163, with main first and with the gable first. The part
  under the gable's rake overhang is traced by the gable's pieces only and is still listed by the
  earlier body.
- **Order of the bodies.** For the cross gable, the short gable, and the L-shaped story, the
  valleys of all bodies together are the same set when the floors and the roofs are given in
  reversed order, and no valley is listed twice.
- A body with no others gives the same line set as `roofLines`.

**Recorded limits.** These are known and accepted for this cycle.

- **(a) Shared surface band.** Where two planes nearly coincide (the out-of-line L story), the
  lower order keeps the band in which the two planes are within `LENGTH_TOLERANCE_MM` of each
  other (cycle 5), so a line that ends on that band ends on the side the order gives it. In
  reversed order the sliver valley and the hip end 28 mm (`d` of 0.5), 7 mm (`d` of 2), and 0.7
  mm (`d` of 20) short of the forward end. Both ends lie on both planes within the length
  tolerance, the valley is listed once in both orders, and the pinned samples fix the forward
  order. An end that does not depend on order needs a change to the shared-surface rule of cycle
  5, which is out of scope here. (tracking issue: #1584)
- **(b) Two rake overhangs.** Where a crease runs under the rake overhangs of both bodies at
  once, neither body's pieces have the edge and no line is listed. This follows from the
  hidden-region rule by reasoning and no test covers it. (tracking issue: #1585)
- **(c) Cost.** Each call derives the visible faces of every body once, and naming across calls
  stays quadratic in the number of bodies until a caller passes all bodies with their faces. The
  cost note of cycle 16 stays current.
- **(d) A hip split in one order.** On the L story, in one body order a hip splits at a body
  corner into two halves that two bodies list, because lines join only within one body's list.
  The covered span is the same in both orders and only the count differs.
  (tracking issue: #1586)

**Commits:** `test: pin the valleys and lines of joined roof bodies` /
`feat: name the lines of joined roof bodies, with valleys` / `refactor: ...`.

### Cycle 9: a gable-end wall stops at another roof

**Files:** create `core/roof/joined-gable-end-walls.ts`; modify `core/index.ts`. Test:
`core/roof/joined-gable-end-walls.test.ts`.

**Interface:**

```ts
/** The gable-end walls of the body, each bottom raised to any other body under it (section 6.4). */
export function joinedGableEndWalls(
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
): GableEndWall[]
```

`bottom(s)` is the larger of the plate height and the surface of any other body whose plate
outline holds the point, compared in world heights and returned relative to the host floor. A
piece exists where the top is above the bottom by more than `LENGTH_TOLERANCE_MM`. A wall with no
piece is left out (decision 3).

**RED:**

- **Cross gable.** One wall, on the south edge, with two pieces: 0 to 2000 with the top from 2700
  to 3700, and 2000 to 4000 with the top from 3700 to 2700, every bottom 2700. The north edge at
  `y = 3000` gives no wall, because the main surface there is 4200.
- **Short gable.** The north edge at `y = 1000` gives a wall with two pieces: 1000 to 2000 with
  the top from 3200 to 3700, and 2000 to 3000 with the top from 3700 to 3200, every bottom 3200.
  The main south plane is `2700 + 0.5 * 1000 = 3200` there.
- **Inner end past the ridge.** With the north edge at `y = 5000` the bottom is the main north
  plane, 3200, and the same triangle shows; at `y = 4000` the bottom is 3700 and there is no wall.
- **Wing.** The north wall of the wing is the triangle from 2700 to 3700, bottoms 2700.
- A bottom that breaks along the edge (the edge crosses a hip of the other body) starts a new
  piece at the break.
- A body with no others gives `gableEndWalls(body)`.

**Commits:** `test: pin a gable-end wall that stops at another roof` /
`feat: raise the bottom of a gable-end wall to the roof under it` / `refactor: ...`.

### Cycle 10: a soffit is cut where another body holds it

**Files:** create `core/roof/joined-roof-eaves.ts`; modify `core/index.ts`. Test:
`core/roof/joined-roof-soffits.test.ts`.

**Interface:**

```ts
/** The boxed eave of the body with the parts inside any other body removed (open question 1). */
export function joinedRoofEaves(
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
  eaves: RoofEaves,
): RoofEaves
```

This cycle cuts soffits and passes fascias and eave ends through.

**RED,** cross gable: no soffit point of main lies with `3000 < x < 7000` on the south eave; main
keeps the two squares `(2600,-400)` to `(3000,0)` and `(7000,-400)` to `(7400,0)` (shared level,
main is first); the gable's west soffit keeps only `y <= -400`, with its north side from
`(2600,-400)` to `(3000,-400)`, and no soffit point of the gable has `y > -400`; every soffit
keeps its height. In `twoStory` the soffits of the wing and of main are unchanged. A soffit cut in
two gives two `RoofSoffit`s with one edge id.
Cycles 10 to 12 assert on the result of `joinedRoofEaves`, never on `hiddenRegions`: the regions
of a level surface are whole plate outlines and whole eave bands. The wing's soffit level against
main gives the whole main plate outline, which the wing's soffits touch only along `y = 6000`.

**GREEN:** a soffit is a level `OwnedSurface`; subtract `hiddenRegions` as for a face.

**Commits:** `test: pin a soffit cut where another roof body holds it` /
`feat: cut a soffit where another roof body holds it` / `refactor: ...`.

### Cycle 11: a fascia is cut to the spans outside other bodies

**Files:** modify `core/roof/joined-roof-eaves.ts`. Test: `core/roof/joined-roof-fascias.test.ts`.

**RED,** cross gable: the south fascia of main becomes two, `x` from -400 to 2600 and from 7400
to 10400, 3000 each, bottom 2300 and top 2500 as before; the gable's west fascia runs on
`x = 2600` from `y = -1300` to `y = -400`, 900 long; the east mirrors it. In `twoStory` the
fascias of the wing run to `y = 6000` unchanged. A fascia wholly inside another body is dropped.

**GREEN:** the level line at the fascia's top height is the surface; cut the segment by each
hidden region and keep the spans longer than `LENGTH_TOLERANCE_MM`.

**Rulings.** Two rules were decided during this cycle.

- An interior board is dropped where another body holds the plan just outside it.
- On a shared eave line, the body with the lower order keeps the board only where the other
  body's own fascia overlaps the span in plan and in height. Height ranges that only touch count
  as no overlap.

**Commits:** `test: pin a fascia cut where another roof body holds it` /
`feat: cut a fascia where another roof body holds it` / `refactor: ...`.

### Cycle 12: an eave end inside another body is dropped

**Files:** modify `core/roof/joined-roof-eaves.ts`. Test:
`core/roof/joined-roof-eave-ends.test.ts`.

**RED,** cross gable: the gable alone has an `end` and a `return` at each of its four rake
corners; joined, it keeps the four at the two south corners and loses the four at the north
corners, which are inside main. The `twoStory` wing keeps its two north corners' ends and returns.

**GREEN:** an eave end is dropped when the middle of its quad lies in a hidden region of a level
surface at the quad's mid height.

**Commits:** `test: pin the eave ends that another roof body swallows` /
`feat: drop an eave end inside another roof body` / `refactor: ...`.

### Cycle 13: the joined geometry of one roof

**Files:** create `core/roof/joined-roof-geometry.ts`; modify `core/index.ts`. Test:
`core/roof/joined-roof-geometry.test.ts`.

**Interface:**

```ts
/** The geometry of one body among the others, in the shape of `deriveRoofGeometry`. */
export function deriveJoinedRoofGeometry(
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
): RoofGeometry
```

**RED:** for the cross gable pair, `faces`, `lines`, `gableEndWalls`, `soffits`, `fascias`, and
`eaveEnds` are those of cycles 6 and 8 to 12, `footprint` and `plateHeight` are the body's own, and
across both geometries there are two valleys and one gable-end wall (acceptance 1). With no
others, the result deep-equals `deriveRoofGeometry` for a hip, a gable, and a shed sample, and for
100 roofs of `roofArbitrary` with a pinned seed (`ALONE_SEED = 2026121403`). The same holds with
one other body that does not overlap: the cross gable moved 20,000 mm in x for the three samples,
and moved 200,000 mm in x for the random roofs. A roof of `roofArbitrary` can reach almost 90,000
mm from the origin in x (center offset 50,000, radius 20,000, and an overhang of 2,000 at a sharp
corner), so a body 20,000 mm away can overlap it.

**Commits:** `test: pin the joined geometry of a roof body` /
`feat: derive the geometry of a roof body among the others` / `refactor: ...`.

### Cycle 14: the gable edges that show above a roof they should die into

**Files:** create `core/roof/roof-notices.ts`; modify `core/index.ts`. Test:
`core/roof/roof-notices.test.ts`.

**Interface:**

```ts
/** The gable edges whose wall rises out of another roof (section 12.4), by edge id. */
export function gableEdgesAboveAnotherRoof(geometry: RoofGeometry): string[]
```

**RED:** an edge is flagged when its wall has a piece with a bottom above the plate height. The
cross gable gives `[]`; the short gable and the gable with its inner end at `y = 5000` give
`['north']`; a gable roof alone gives `[]`.

**Commits:** `test: pin the gable edges that show above another roof` /
`feat: find the gable edges that show above another roof` / `refactor: ...`.

---

## Pull request 2: joined roofs in the views

### Cycle 15: a roof node holds the joined geometry

**Files:** modify `core/scene/roof-scene-node.ts`, `core/scene/roof-kind.ts`. Test:
`core/scene/roof-node-joined.test.ts` (new; do not edit the scene graph deriver tests).

**Interface:** `roofSceneNode(roof, floor, joined?: { placed, others })` (the code takes the placed body and the
others together; ADR-0267 records why). The roof
kind's deriver calls `placedRoofBodies(project)` once for each project and passes each roof the
other bodies.

**RED,** through `deriveSceneGraph` on `oneStory` with main and the cross gable: the south plane
of the main node has pieces that sum to 19,400,000; the two nodes together hold two `valley`
lines; the gable node has one gable wall; `top` of the gable node is 3700. On `twoStory`, the wing
node's planes reach `y = 6000` and the main node equals the node of main alone. A project with one
roof gives a node that deep-equals today's node.

**Commits:** `test: pin the joined geometry in the roof scene node` /
`feat: join the roof bodies in the roof scene node` / `refactor: ...`.

### Cycle 16: a roof node is reused until a body that overlaps it changes

**Files:** modify `core/scene/roof-kind.ts`. Test: `core/scene/roof-node-joined-reuse.test.ts`.

**RED,** with one deriver from `roofKind.createNodeDeriver()` and three bodies, main, the cross
gable, and a far roof 30,000 mm away: changing the pitch of the far roof keeps the node objects of
main and the gable; changing the pitch of the gable gives new node objects for the gable and for
main and keeps the far roof's node; changing the elevation of a floor that hosts an overlapping
body gives new nodes; a project with nothing changed returns the same array.

**GREEN:** the cache key of a roof adds, for each body whose footprint bounding box overlaps its
own, the stored roof or porch object, the floor elevation, and the resolved plate height.

**Commits:** `test: pin when a joined roof node is reused` /
`feat: reuse a roof node until an overlapping body changes` / `refactor: ...`.

### Cycle 17: a lower roof is drawn solid on the floor above

**Files:** modify `core/scene/roof-scene-node.ts` (the field), `core/scene/roof-kind.ts` (sets
it), `core/scene/roof-plan-primitives.ts`, `editor/plan/draw-plan-primitives.stories.tsx` (one
story). Tests: `core/scene/roof-plan-lower-roof.test.ts`,
`core/export/svg/svg-plan-exporter-lower-roofs.test.ts` (new files).

**Interface:** `RoofSceneNode.floorAboveId?: string`, the floor with the lowest elevation above
the host floor, the first in the floor list on a tie, absent on the top floor (open question 5).
`PlanContext` does not change.

**RED:** in `twoStory`, with the context floor `upper`, the wing node gives one polygon for each
plane piece with `{ fill: 'surfaceFill' }` and one polyline for each line with
`{ stroke: 'outline' }` and no dash, all in `aboveWalls`; with the context floor `ground` it gives
the dashed lines of today and no polygon; the main node gives nothing on `ground`; a roof on the
top floor has no `floorAboveId`; with two floors at elevation 3000 the first in the floor list is
the floor above. The SVG export of `upper` holds the wing's lines without `stroke-dasharray`, and
with `roofLines: false` it holds none of them.

**Commits:** `test: pin a lower roof drawn on the floor above` /
`feat: draw a lower roof solid on the floor above` / `refactor: ...`. The story's baseline comes
from CI.

### Cycle 18: a porch roof joins the house roofs and shows on the floor above

**Files:** modify `core/scene/porch-roof-node.ts`, `core/scene/porch-scene-node.ts`,
`core/scene/porch-kind.ts`, `core/scene/porch-plan-primitives.ts`. Test:
`core/scene/porch-roof-joined.test.ts`.

**RED:** in `oneStory` with main and the porch, the porch node's roof has no south plane piece
with `y > -200`, and the main node's south plane loses 560,000 (acceptance 4); the porch node is
reused when a far roof changes and rebuilt when main changes; the porch roof keeps the porch id
and the `porch-roof` surface references; in a two-floor project the porch roof is drawn solid on
the floor above, and the deck, columns, and steps are not drawn there.

**GREEN:** `acceptedPorchRoofNode` takes the other bodies as `roofSceneNode` does, and
`PorchNodeContext` carries them and the floor above.

**Commits:** `test: pin a porch roof joined to the house roofs` /
`feat: join a porch roof to the house roofs` / `refactor: ...`.

### Cycle 19: the maximal rectangles of a right-angle outline

**Files:** create `core/geometry/maximal-rectangles.ts`; modify `core/index.ts`. Test:
`core/geometry/maximal-rectangles.test.ts`.

**Interface:**

```ts
/**
 * The maximal rectangles inside the union of the polygons, largest first, or `[]` when a side is
 * neither parallel nor square to the longest side within the tolerance.
 */
export function maximalRectangles(
  polygons: readonly (readonly Point[])[],
  tolerance: number,
): Point[][]
```

**RED:**

- The L `(0,0) (10000,0) (10000,6000) (4000,6000) (4000,10000) (0,10000)` gives two rectangles,
  `(0,0)` to `(10000,6000)` (60,000,000) and then `(0,0)` to `(4000,10000)` (40,000,000), each
  counterclockwise.
- A T gives two, a U three, and a plus two. A ring around a courtyard gives four bars.
- Two room polygons that overlap by a wall thickness, as in the cover-story tests, give the
  rectangles of their union, and coordinates within the tolerance of each other count as one.
- The L rotated by 30 degrees gives the same two rectangles rotated.
- One rectangle gives itself. A polygon with a slanted side gives `[]`. No polygon gives `[]`.
- Equal areas are ordered by the lowest corner, by `y` and then by `x`, in the rotated frame.

**GREEN:** rotate into the frame of the longest side, build the grid of the distinct `x` and `y`
values, mark the cells whose middle is in a polygon, and grow each maximal rectangle of marked
cells.

**Commits:** `test: pin the maximal rectangles of a right-angle outline` /
`feat: find the maximal rectangles of a right-angle outline` / `refactor: ...`.

### Cycle 20: "Cover this story" covers a right-angle story

**Files:** modify `core/roof/cover-story.ts`. Test: `core/roof/cover-story-right-angles.test.ts`.
The signature of `coverStoryRoofs` does not change.

**RED** (open question 4), with pitch 0.5 and overhang 400 on a floor with ceiling height 2700:

- Two rooms that form the L above give two roofs, the larger first, every edge an eave, no
  `plateHeight`, each accepted by the roof rules, with distinct roof ids.
- Joined through `deriveJoinedRoofGeometry`, the two give one valley from `(4400, 6400)` at 2500
  to `(2000, 4000)` at 3700, plan length 3394.113; the first roof's ridge, 4000 long at 4200; the
  second roof's visible ridge from `(2000, 4000)` to `(2000, 8000)` at 3700; and no line on the
  shared west plane.
- `roofSurfaceHeightAt` over the two is defined at every room corner and at 100 random points in
  the rooms (pinned seed `COVER_SEED = 2026121404`).
- A convex story gives the one roof it gives today. Every existing test in
  `core/roof/cover-story.test.ts` passes unchanged except the test of two rooms that form an L,
  which this cycle rewrites to expect two roofs, `(0,0)` to `(10000,3000)` first and then `(0,0)`
  to `(4000,6000)`.
- Rooms that do not form one outline give `[]`: a separate room beside the L, and two rooms that
  touch only at a corner. An outline with a side shorter than `MINIMUM_COVER_STORY_SIDE_MM` (300)
  gives `[]`: a wing set in 299 mm, a lobe 299 mm wide, a slot 299 mm wide. A wing set in exactly
  300 mm gives two roofs.
- A rectangle with a canted bay gives `[]`. A story beyond the supported extent gives `[]`.
- With the roof command registry, `addRoofs(floorId, coverStoryRoofs(...))` adds both bodies, and
  one undo removes both.

**GREEN:** keep the convex path first. When the hull is not covered, take
`maximalRectangles(outerPolygons, OUTLINE_TOLERANCE_MM)`. Return `[]` unless the rectangles form
one connected group (two are joined when they overlap with an area above zero) and every side of
the boundary of their union is at least `MINIMUM_COVER_STORY_SIDE_MM` long, less
`LENGTH_TOLERANCE_MM`. Then build one roof for each rectangle with `createRoof`, and return `[]`
unless the rules accept every one.

**Commits:** `test: pin the roofs that cover a right-angle story` /
`feat: cover a right-angle story with one hip body for each rectangle` / `refactor: ...`.

### Cycle 21: a scene fixture of a whole house, with a baseline

**Files:** modify `bridge/react/roof-harness-fixtures.ts`, `app/harness-environment.ts`,
`e2e/tests/scene-visual-regression.spec.ts`; add the baselines under
`e2e/tests/scene-visual-regression.spec.ts-snapshots/`. If the fixtures file would pass 300 lines,
the new scene goes in `bridge/react/joined-roof-harness-fixtures.ts`.

One scene, `joined-roofs`: an invented two-story test building made from the public core factories
and derived through the real pipeline. Its upper floor has a main hip roof joined by a cross gable,
and a one-story wing with a lower gable roof meets the main walls. The dimensions are the invented
ones of this plan, not those of any real building. The spec test captures it as
`scene-joined-roofs-webgl.png`. Follow the `vernacular-validation-and-qa` skill for the baselines
on each platform, and confirm that the four existing roof and porch baselines did not change.

This cycle is `test(e2e)` work and is exempt from the red, green, blue sequence:
`test(e2e): render a house with joined roofs in the scene harness`.

### Task: the records (no red, green, blue cycle)

One `docs:` commit in pull request 2. Run the `humanizer` skill over the new prose first.

1. A new ADR under `docs/knowledge/decisions/` that records decisions 1 to 6 and the rulings on
   the open questions. The orchestrating session assigns the number when the lane is dispatched
   and checks that it is still free on `main` before the commit.
2. The spec changes only after the owner rules on the open questions. Until then the ADR lists
   the sentences of sections 6.2, 6.3, 7.1, 10, and 14.3 that the recommendations would change.
   The new ADR also replaces the sentence in ADR-0255 that a story which is not convex gets
   nothing.
3. The orchestrating session files one issue for the inspector row of the notice (open
   question 6) and one for the "Cover this story" button of the Roof tool, and marks neither as
   blocking unless the owner says so.

## Dependencies and gates outside this plan

- No open question blocks cycle 1. Open question 2 is needed by cycle 5, question 1 by cycle 10,
  question 3 by cycle 8, question 4 by cycle 19, and question 5 by cycle 17; each cycle proceeds
  on the recommendation.
- If the chimney and roof inspectors lane merges first, rebase and keep both sides of
  `core/index.ts`. If the room records lane merges first, rebase; no file of this plan overlaps
  its files apart from `core/index.ts`.
- #1034 stays open after pull request 1. Its pull requests say "Part of #1034" and use no closing
  keyword. Check `closingIssuesReferences` before the merge.
