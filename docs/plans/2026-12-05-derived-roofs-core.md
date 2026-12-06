# Derived roofs, core model and geometry: implementation plan

> Execution: role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. One behavior per cycle.

**Goal:** the document can hold hip, gable, and shed roofs over one story, and `core/` derives
their planes, lines, gable-end walls, and boxed eaves. No view draws a roof yet.

**Spec:** `docs/specs/2026-12-04-roofs-and-porches.md` (sections 4.1, 4.4, 5, 6.1, 6.3 to 6.6,
9.1, 12.2, 12.3, 13, 14.1, 14.4), with ADR-0245 and ADR-0246. Issue #1034, slice 1 of the design.

**Architecture:** pure TypeScript in `core/` only. A roof is a stored convex outline whose edges
have kinds. Its surface is the lowest of the planes that rise from its eave edges, and every
derived piece comes from one new primitive, "clip a convex polygon by a half-plane".

**Tech stack:** TypeScript, Vitest, fast-check 4.10.2, the generated JSON schema and validators
(`pnpm schema:generate`).

Line numbers below are as of `main` at `171e23c73`.

## Open decisions

Only the owner can rule on these. Each has a recommendation, and the plan follows it until a
ruling says otherwise.

1. **Which schema revision does this lane take?** The design gives slice 1 revision 1 of
   version 18 and says the owner assigns revisions as the lanes are dispatched. `main` is at
   revision 0 today. Recommendation: this lane takes revision 1. The ruling is needed before
   cycle 10 starts. If another lane lands a revision first, cycle 10 takes the next free number,
   and only the folder name and one constant in its test change. Resolved on 2026-12-06: the
   `fit` field and the `tiled-image` finish took revisions 1 and 2 on `main`, so this lane takes
   revision 3. The cycle 10 text below names revision 3.
2. **Does the schema revision ship before any view can show a roof?** A published revision is
   fixed once it is released, so a flaw in the roof shape that the view work finds later costs
   another revision. Recommendation: ship it now, as the "core now" ruling and ADR-0246 say. The
   shape was accepted in ADR-0245, and no control in the app can add a roof until the tool lands.
   The other choice is to hold pull request 2 open until the first view pull request is ready.
3. **Does the scene graph gain roofs now, or with the element kind descriptors (#688)?** The
   design lists "the scene nodes" in the first pull request of slice 1. A `roofs` field on the
   scene graph is the hand wiring that #688 replaces, and every hand-built scene graph in the
   other layers would need it. Recommendation: wait. This plan ships `deriveRoofGeometry`, a pure
   function with the content of the roof node, and leaves `SceneGraph` and `assembleSceneGraph`
   untouched. ADR-0255 (drafted in the last task) records the choice. If the owner rules "now",
   one cycle is added after cycle 16.
4. **Preset values** (question 11 of the design). No ruling is needed to start. The table of
   section 13 ships as written and every value stays editable.

## What lands and what waits

Lands: the `Roof` type and `Floor.roofs`; schema revision 3; the five roof commands with their
rules, undo, and coalescing; the paint key cleanup on removal; the derivation of one body
(footprint, faces, lines, gable-end walls, soffit, fascia); `roofSurfaceHeightAt`; the form
helpers behind the hip, gable, shed, and "Turn ridge" buttons; the period presets; and the pure
function behind "Cover this story" for a convex story.

Waits for the view wiring (#688, #689) or a later slice: the scene graph field, the 3D builder,
the plan lines and the SVG export, the Roof tool and inspector, "Show roof", texture frames and
UVs, the roofing material registry, the paint fallbacks of section 9.1, the thickness of a
gable-end wall (it needs the wall under the edge), the closing piece of a boxed eave at a rake,
the refit notice, several bodies and valleys, porches, and chimneys.

| Acceptance line of section 14.1                       | Where                                   |
| ----------------------------------------------------- | --------------------------------------- |
| 1. "Cover this story" adds a hip roof, one undo step  | cycles 11, 19, 20                       |
| 2. Form buttons and "Turn ridge"                      | cycles 14, 17 (the buttons wait)        |
| 3. Parameters change the roof; a scrub is one step    | cycles 4 to 8, 15 (the fields wait)     |
| 4. A gable roof has two gable-end walls               | cycle 7                                 |
| 5. Finishes on planes and gable-end walls             | cycle 12 holds the keys; the rest waits |
| 6, 8, 9. Plan lines, shadow and "Show roof", keyboard | wait for the view wiring                |
| 7. Saves at the new revision and reopens unchanged    | cycle 10                                |

## Global constraints

- `core/` imports no React, no Three.js, and no DOM global. Every file in this plan is in
  `core/`, `tests/format/`, `schema/`, or `docs/`.
- The test author does not read implementation bodies, and the implementer does not read test
  files. Each cycle lists the files that may change. An agent that needs another file stops and
  reports.
- A RED that changes a shared fixture or adds a registered command greps every test that
  enumerates commands or types (`core/commands/extensions-survive.test.ts`,
  `core/commands/commands-keep-schema.test.ts`, `core/commands/entrance-every-command.test.ts`,
  `tests/format/known-keys.test.ts`), updates the fixtures under `core/commands/testing/`, and
  runs `pnpm typecheck`.
- After each GREEN, the orchestrating session runs `pnpm green:proof --commit HEAD` in the
  background with the sandbox off (ADR-0225). GREEN adds no line that its RED does not execute,
  so a branch with no test is not written.
- Lint limits: 40-line functions, 300-line files, three parameters, nesting of three, no nested
  ternary, complexity of 10, and no magic number other than -1, 0, 1, 2, and 100 in production
  source. Name every other number.
- Handlers reassign `state.floors` and `state.paint` whole, because the inverse capture records
  only the root keys. A handler throws an `Error` that names the broken rule (ADR-0179).
- Heights are millimeters above the host floor's finished floor unless a name says "world".
  Derived plan coordinates are snapped to `DERIVED_COORDINATE_GRID_MM`, and a piece that
  `isDegenerateFace` rejects is dropped.
- Roof property tests pin a seed and a run count in each test file, as `{ numRuns: RUNS, seed:
CONVEX_SEED }` or `{ numRuns: runs, seed: BENT_EAVE_SEED }`, with the constants declared at the
  top of the file (see `core/roof/roof-faces-properties.test.ts`). Roof properties have known
  residual failures on other seeds (#1297), so an unseeded run would fail unpredictably on the
  roof code a change did not touch. A fixed seed keeps the run repeatable. A failure still prints
  its counterexample, and a new property uses a new seed and a count that fits the time budget.
- Run one test file with `pnpm exec vitest run --project unit <path>`.
- New public names are exported from `core/index.ts`, grouped as the stair exports are.
- Commit subjects are Conventional Commits, at most 100 characters, plain English, with no
  milestone code or cycle number and no trailer. No agent runs `git stash`.
- Text in files: US English, no em-dash, no name of another product, and no real house.
- Local gate for each pull request: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`,
  `pnpm test`, `pnpm build`, `pnpm schema:check`, `pnpm rgb:audit --range origin/main..HEAD`.
  Then `/clean-code-review` and `/review`, and a merge commit after `ci-complete`.

## Decisions this plan makes

1. **Types sit in `core/model/roof.ts`,** imported by `core/model/types.ts`, as `site.ts` and
   `paint.ts` are. The factory sits in `core/roof/create-roof.ts`, because
   `core/model/factories.ts` is near the file limit.
2. **The schema checks shape only.** The ranges of section 4.4 live in the handlers, as the
   entrance rule does. The roof types carry no range annotation.
3. **Convex means strictly convex.** Every corner turns left and the loop goes around once. Two
   consecutive edges on one line are refused, because two eave edges on one line give two equal
   planes and their faces would overlap.
4. **More handler rules than section 4.4 lists:** every number is finite, edge ids are unique
   within a roof, and a roof id is unique across all floors (paint keys name a roof by id alone).
   A command that names a floor, roof, or edge that does not exist throws.
5. **`floor/set-roof-parameters` holds all four values.** A `plateHeight` that is absent in the
   command removes the key, so no command passes `null`.
6. **Only removal cleans paint keys.** An outline or kind edit leaves the keys of an edge that is
   gone or changed kind, as deleting a wall leaves its wall-face keys today.
7. **Removing the last roof removes the `roofs` key** of the floor.
8. **Rake overhang starts equal to the eave overhang** in the factory and in "Cover this story".
9. **`roofThickness()` returns 200 mm,** a placeholder as the floor slab thickness is.
10. **The gable form needs four edges.** Eaves go on the longer opposite pair, so the ridge runs
    the long way. The shed form puts its one eave on the first of the longest edges. "Turn ridge"
    gives each edge the kind of the edge before it.
11. **"Cover this story" covers a convex story or nothing.** The story outline is the convex hull
    of the rooms' outer polygons. When part of the hull is not covered by a room edge, the story
    is not convex and the function returns no body. Slice 3 replaces that case.
12. **The footprint is the intersection of the outset half-planes.** Each outline edge gives the
    half-plane to the left of its line, moved outward by `overhang` at an eave edge,
    `rakeOverhang` at a gable edge, and 0 at an abutting edge. `roofFootprint` returns the convex
    polygon they share, counterclockwise. It does not use `outsetPolygon`, which turns a segment
    backwards when an overhang passes the point where the neighbor lines meet, and bevels a
    near-straight corner between two different overhangs; neither result is convex. An overhang
    therefore never passes a neighbor's outset line, an outline edge can have a shorter footprint
    edge or none, and footprint corners do not match outline corners by index. Every footprint
    edge lies on the outset line of exactly one outline edge and takes that edge's kind; it is
    found as the outline edge whose outset line is nearest to the footprint edge's midpoint.
13. **A crease is `ridge` when its two ends are level** within `LENGTH_TOLERANCE_MM`, and `hip`
    otherwise. One body has no valley; the sampling of section 6.3 arrives with slice 3.
14. **A gable-end wall piece carries a bottom at each end** although both equal the plate height
    here, so slice 3 can raise it without a change of shape.

## Review focus

Inputs the design implies and its worked examples do not pin. Each has a test in the named cycle.

- A star-shaped loop whose corners all turn left is refused (cycle 3).
- A square outline gives a pyramid: four faces, four hips, no ridge of zero length (cycles 5, 6).
- An overhang of 0 gives a footprint equal to the outline, no soffit, and no fascia (cycles 4, 8).
- Removing roof `r1` keeps the paint keys of roof `r10` (cycle 12).
- Clearing the plate height writes no `plateHeight` key, and the roof follows the wall height
  again (cycle 15).
- `NaN` or `Infinity` in a pitch, overhang, or corner is refused (cycle 3).

## The sample roof

Cycle 2's RED creates `core/roof/roof-samples-test-support.ts`, and later tests reuse it.

```
Outline, counterclockwise, edge ids named for their sides:
  south (0, 0) -> east (10000, 0) -> north (10000, 6000) -> west (0, 6000)
pitch 0.5, overhang 400, rakeOverhang 300, plateHeight 2700
hip:   every edge eave
gable: south and north eave, east and west gable
shed:  south eave, the other three gable
```

It exports `sampleRoof(kinds?: Partial<Record<'south' | 'east' | 'north' | 'west', RoofEdgeKind>>,
overrides?: Partial<Roof>): Roof` with id `roof-sample`, the constants above, and helpers that
compare point lists and line lists without regard to order or direction, within
`LENGTH_TOLERANCE_MM`.

## Order

| Pull request | Branch                       | Cycles   | Depends on     |
| ------------ | ---------------------------- | -------- | -------------- |
| 1            | `feat/roof-geometry-core`    | 1 to 9   | nothing        |
| 2            | `feat/roofs-in-the-document` | 10 to 16 | pull request 1 |
| 3            | `feat/roof-starting-points`  | 17 to 20 | pull request 2 |

Pull request 1 changes no document and no schema. Pull requests 2 and 3 may be batched into one
when they are ready together.

---

## Pull request 1: roof geometry

### Cycle 1: clip a convex polygon by a half-plane

**Files:** create `core/geometry/convex-clip.ts`; modify `core/index.ts`. Test:
`core/geometry/convex-clip.test.ts`.

**Interface:**

```ts
/** The plan points where `dot(point, normal) >= offset`. The normal need not be a unit vector. */
export interface HalfPlane {
  normal: Point
  offset: number
}
/** The side to the left of the direction `from -> to`. */
export function halfPlaneLeftOf(from: Point, to: Point): HalfPlane
export function clipConvexPolygon(polygon: readonly Point[], halfPlane: HalfPlane): Point[]
```

**RED** asserts, on the square `(0,0) (4000,0) (4000,4000) (0,4000)`:

- `x >= 1000` gives `(1000,0) (4000,0) (4000,4000) (1000,4000)`, still counterclockwise.
- The normal `(2, 0)` with offset `2000` gives the same result as `(1, 0)` with `1000`.
- `x + y >= 4000` gives the triangle `(4000,0) (4000,4000) (0,4000)`.
- A half-plane that holds the whole square returns its four corners, and one that holds none
  returns `[]`.
- `x >= 4000`, which touches along one edge, returns `[]`.
- `x >= 0.0004` returns the four corners unchanged: a corner within `LENGTH_TOLERANCE_MM` of the
  line counts as on it, and no new corner is made beside it.
- A clockwise square stays clockwise.
- The triangle `(0,0) (3000,0) (0,1000)` clipped by `x >= 1000` has a corner at
  `(1000, 666.666667)`, a multiple of `DERIVED_COORDINATE_GRID_MM`.
- `halfPlaneLeftOf((0,0), (4000,0))` holds `(1, 1)` and not `(1, -1)`.

**GREEN:** one pass over the edges. Distances are divided by the length of the normal before the
tolerance test. New corners are snapped. A result with fewer than three corners, or one that
`isDegenerateFace` rejects, is `[]`.

**Commits:** `test: pin the clip of a convex polygon by a half-plane` /
`feat: clip a convex polygon by a half-plane` / `refactor: ...`.

### Cycle 2: the roof type and its factory

**Files:** create `core/model/roof.ts`, `core/roof/create-roof.ts`; modify `core/index.ts`.
Tests: `core/roof/create-roof.test.ts`, `core/roof/roof-samples-test-support.ts`.

**Interface:** `core/model/roof.ts` holds `RoofEdgeKind`, `RoofEdge`, and `Roof` exactly as
section 4.1 of the design writes them, with its comments. `Floor` does not refer to them yet, so
the generated schema does not change.

```ts
export interface NewRoofEdge {
  start: Point
  kind?: RoofEdgeKind
  id?: string
}
export interface NewRoofOptions {
  edges: NewRoofEdge[]
  pitch: number
  overhang: number
  rakeOverhang?: number
  plateHeight?: number
  name?: string
  id?: string
}
export function createRoof(options: NewRoofOptions): Roof
```

**RED** asserts: an edge with no kind is `eave`; ids given are kept; ids not given are unique
strings; `rakeOverhang` defaults to `overhang`; a roof made with no `name` and no `plateHeight`
has neither key (`'name' in roof` is false); the factory keeps the corner order it is given and
checks nothing. `pnpm schema:check` still passes.

**GREEN:** ids come from `globalThis.crypto.randomUUID()`, as in `core/model/factories.ts`.

**Commits:** `test: pin the roof factory and its defaults` /
`feat: add the roof type and its factory` / `refactor: ...`.

### Cycle 3: the rules of a roof

**Files:** create `core/roof/roof-rules.ts`; modify `core/index.ts`. Test:
`core/roof/roof-rules.test.ts`.

**Interface:**

```ts
export const MINIMUM_ROOF_EDGES = 3
export const MINIMUM_ROOF_EDGE_LENGTH_MM = 1
export const MAXIMUM_ROOF_PITCH = 5
export const MAXIMUM_ROOF_OVERHANG_MM = 2000
/** The roof with its outline wound counterclockwise. Throws an Error that names the broken rule. */
export function checkedRoof(roof: Roof): Roof
```

**RED** asserts:

- The three sample roofs return equal to their input.
- The sample wound clockwise comes back counterclockwise. Each edge keeps its id and kind and
  spans the same two corners as before: for the input `south (0,0)`, `west (0,6000)`,
  `north (10000,6000)`, `east (10000,0)` the result is `east (0,0)`, `north (10000,0)`,
  `west (10000,6000)`, `south (0,6000)`.
- Each of these throws, with a message that matches the pattern given: two edges
  (`/three edges/`); an edge 0.5 mm long (`/1 mm/`); an L-shaped loop of six corners
  (`/convex/`); a rectangle with a fifth corner at the middle of one side (`/convex/`); a
  five-pointed star whose corners all turn left (`/convex/`); no eave edge (`/eave/`); pitch `0`,
  `5.01`, and `NaN` (`/pitch/`); overhang `-1`, `2001`, and `Infinity` (`/overhang/`); the same
  three for `rakeOverhang` (`/rake overhang/`); plate height `0` (`/plate height/`); a corner
  with `x: NaN` (`/corner/`); two edges with one id (`/edge id/`).
- Pitch `5`, overhang `0`, and overhang `2000` pass.

**GREEN:** to reverse a loop, reverse the edge order and give each edge the start of the edge
that followed it. "Goes around once" can be checked by the sum of the turning angles.

**Commits:** `test: pin the rules of a roof outline and its parameters` /
`feat: check a roof against its rules and normalize its winding` / `refactor: ...`.

### Cycle 4: the body, its footprint, and its surface height

**Files:** create `core/roof/roof-body.ts`; modify `core/index.ts`. Test:
`core/roof/roof-body.test.ts`.

**Interface.** Every function from here to cycle 9 takes a roof that `checkedRoof` has passed.

```ts
/** A plan point with its height in millimeters above the host floor's finished floor. */
export interface RoofPoint {
  x: number
  y: number
  height: number
}
/** A roof with its plate height resolved. */
export interface RoofBody {
  roof: Roof
  plateHeight: number
}
/** The plane over one eave edge: plateHeight + pitch * dot(point - origin, inward). */
export interface EavePlane {
  edgeId: string
  origin: Point
  inward: Point
}

export function roofBody(roof: Roof, floor: Pick<Floor, 'defaultCeilingHeight'>): RoofBody
export function roofFootprint(roof: Roof): Point[]
export function eavePlanes(roof: Roof): EavePlane[]
export function eavePlaneHeightAt(body: RoofBody, plane: EavePlane, point: Point): number
/** The lowest eave plane over the point, or undefined outside the footprint. */
export function roofBodyHeightAt(body: RoofBody, point: Point): number | undefined
```

**RED** asserts:

- `roofBody` uses `plateHeight` 2700 when stored, and the floor's `defaultCeilingHeight` (2438)
  when the roof has none.
- Footprints: hip `(-400,-400) (10400,-400) (10400,6400) (-400,6400)`; gable
  `(-300,-400) (10300,-400) (10300,6400) (-300,6400)`; shed with `north` set to `abutting`
  `(-300,-400) (10300,-400) (10300,6000) (-300,6000)`; hip with overhang 0 equals the outline.
- `eavePlanes` of the gable sample has two planes, `south` with inward `(0, 1)` and `north` with
  inward `(0, -1)`.
- Hip heights: `(5000,3000)` is 4200; `(5000,0)` is 2700; `(5000,-400)` is 2500; `(1000,3000)`
  is 3200; `(5000,-401)` is undefined.
- Gable height at `(-300,3000)`, over the rake overhang, is 4200. Shed height at `(5000,6000)`
  is 5700.

**GREEN:** the footprint is a square of `SUPPORTED_EXTENT_MM` clipped with `clipConvexPolygon` by
each edge's `halfPlaneLeftOf`, moved outward by that edge's overhang (decision 12). The inward
normal of an edge is `leftNormal(a, b)`.

**Commits:** `test: pin the footprint and the surface height of one roof body` /
`feat: derive the footprint and the surface height of a roof body` / `refactor: ...`.

### Cycle 5: the faces

**Files:** create `core/roof/roof-faces.ts`; modify `core/index.ts`. Tests:
`core/roof/roof-faces.test.ts`, `core/roof/roof-faces-properties.test.ts`,
`core/roof/roof-arbitraries-test-support.ts`.

**Interface:**

```ts
export interface RoofFace {
  roofId: string
  edgeId: string
  corners: RoofPoint[]
}
/** One face for each eave edge, in outline order, counterclockwise; an empty face is left out. */
export function roofFaces(body: RoofBody): RoofFace[]
```

**RED**, worked numbers:

- Hip: four faces, `south`, `east`, `north`, `west`. `south` is
  `(-400,-400,2500) (10400,-400,2500) (7000,3000,4200) (3000,3000,4200)` with plan area
  25,160,000. `east` is `(10400,-400,2500) (10400,6400,2500) (7000,3000,4200)` with plan area
  11,560,000. The four areas sum to 73,440,000.
- Gable: two faces. `south` is `(-300,-400,2500) (10300,-400,2500) (10300,3000,4200)
(-300,3000,4200)`.
- Shed: one face, the whole footprint, at 2500 along `y = -400` and 5850 along `y = 6300`.
- A square outline of 6000 by 6000, all eaves: four triangles that meet at `(3000,3000,4200)`.

**RED**, properties over random roofs. The support file builds an outline from 3 to 8 points on
a circle (radius 2,000 to 20,000, center within 50,000 of the origin, at least 25 degrees
between neighbors), random kinds with the first edge an eave, pitch 0.05 to 5, both overhangs
whole numbers from 0 to 2,000, and plate height 2,000 to 4,000.

- The plan areas of the faces sum to the area of the footprint, within one part in a million.
- The height of every face corner equals the lowest `eavePlaneHeightAt` over that corner, within
  0.05 mm. Faces that share a corner therefore agree there.

**GREEN:** the face of plane `i` is the footprint clipped, for each other plane `j`, by the
half-plane where plane `i` is at most plane `j`. That half-plane has the normal
`inward_j - inward_i` and the offset `dot(origin_j, inward_j) - dot(origin_i, inward_i)`.

**Commits:** `test: pin the faces of one roof body` /
`feat: derive the faces of a roof body` / `refactor: ...`.

### Cycle 6: the lines

**Files:** create `core/roof/roof-lines.ts`; modify `core/index.ts`. Test:
`core/roof/roof-lines.test.ts`.

**Interface:**

```ts
export type RoofLineKind = 'eave' | 'rake' | 'abutment' | 'ridge' | 'hip' | 'valley'
export interface RoofLine {
  kind: RoofLineKind
  from: RoofPoint
  to: RoofPoint
}
export function roofLines(body: RoofBody): RoofLine[]
```

**RED** asserts, comparing without regard to order or direction:

- Hip: nine lines. Four `eave`, one `ridge` from `(3000,3000,4200)` to `(7000,3000,4200)`
  (4,000 long, which is the length minus the width), and four `hip`, one of them from
  `(-400,-400,2500)` to `(3000,3000,4200)`.
- Gable: seven lines. Two `eave`, one `ridge` 10,600 long at 4200, and four `rake`, one of them
  from `(10300,-400,2500)` to `(10300,3000,4200)`.
- Shed with `north` set to `abutting`: one `eave`, two `rake`, one `abutment`, no crease.
- The square: four `eave`, four `hip`, no `ridge`.
- No sample gives a `valley`.

**GREEN:** walk the edges of each face. An edge where another eave plane has the same height at
the midpoint is a crease, listed once for its two faces, and named by decision 13. Any other
edge is on the footprint and is named by decision 12 (`eave` for an eave edge, `rake` for a
gable edge, `abutment` for an abutting edge).

**Commits:** `test: pin the eave, rake, ridge, and hip lines of one roof body` /
`feat: derive the lines of a roof body` / `refactor: ...`.

### Cycle 7: the gable-end walls

**Files:** create `core/roof/gable-end-walls.ts`; modify `core/index.ts`. Test:
`core/roof/gable-end-walls.test.ts`.

**Interface:**

```ts
/** One trapezoid of a gable-end wall, between two distances along the edge from its start. */
export interface GableWallPiece {
  fromMm: number
  toMm: number
  topAtFrom: number
  topAtTo: number
  bottomAtFrom: number
  bottomAtTo: number
}
export interface GableEndWall {
  roofId: string
  edgeId: string
  from: Point
  to: Point
  pieces: GableWallPiece[]
}
/** One wall for each gable edge, in outline order. */
export function gableEndWalls(body: RoofBody): GableEndWall[]
```

**RED** asserts:

- Gable: two walls, `east` and `west`. `east` runs from `(10000,0)` to `(10000,6000)` with the
  pieces `0 to 3000, top 2700 to 4200` and `3000 to 6000, top 4200 to 2700`. Every bottom is 2700.
- Shed: three walls. `east` is one piece, `0 to 6000, top 2700 to 5700`. `north` is one piece,
  `0 to 10000, top 5700 to 5700`. `west` is one piece, `0 to 6000, top 5700 to 2700`.
- Hip: no wall. An `abutting` edge has no wall.
- A roof with no stored plate height on a floor 2438 high has bottoms of 2438.

**GREEN:** the top is the lowest eave plane along the edge. A piece ends where the lowest plane
changes.

**Commits:** `test: pin the gable-end walls of one roof body` /
`feat: derive the gable-end walls of a roof body` / `refactor: ...`.

### Cycle 8: the boxed eave

**Files:** create `core/roof/roof-thickness.ts`, `core/roof/roof-eaves.ts`; modify
`core/index.ts`. Test: `core/roof/roof-eaves.test.ts`.

**Interface:**

```ts
export const DEFAULT_ROOF_THICKNESS_MM = 200
/** A placeholder until a layered roof assembly replaces it (ADR-0237). */
export function roofThickness(): number

export interface RoofSoffit {
  roofId: string
  edgeId: string
  height: number
  corners: Point[]
}
export interface RoofFascia {
  roofId: string
  edgeId: string
  from: Point
  to: Point
  bottom: number
  top: number
}
export interface RoofEaves {
  soffits: RoofSoffit[]
  fascias: RoofFascia[]
}
export function roofEaves(body: RoofBody): RoofEaves
```

**RED** asserts:

- `roofThickness()` is 200.
- Hip: four soffits and four fascias. The `south` soffit is
  `(-400,-400) (10400,-400) (10000,0) (0,0)` at height 2300, which is
  `2700 - 0.5 * 400 - 200`. The `south` fascia runs from `(-400,-400)` to `(10400,-400)` with
  bottom 2300 and top 2500.
- Gable: two soffits and two fascias. The `south` soffit is
  `(-300,-400) (10300,-400) (10300,0) (-300,0)`.
- Overhang 0: no soffit and no fascia.

**GREEN:** the soffit of an eave edge is its face clipped to the outer side of the edge's plate
line (`halfPlaneLeftOf(b, a)` for an edge from `a` to `b`). A fascia stands on each `eave` line
of that face. An eave edge with no `eave` line on its
face (its neighbors' outset lines meet first) gets a level soffit and no fascia.

**Commits:** `test: pin the soffit and the fascia of a boxed eave` /
`feat: derive the soffit and the fascia of a roof body` / `refactor: ...`.

### Cycle 9: one roof, all of its geometry

**Files:** create `core/roof/roof-geometry.ts`; modify `core/index.ts`. Tests:
`core/roof/roof-geometry.test.ts`, `core/roof/roof-geometry-properties.test.ts`.

**Interface:**

```ts
export interface RoofGeometry {
  roofId: string
  plateHeight: number
  footprint: Point[]
  faces: RoofFace[]
  lines: RoofLine[]
  gableEndWalls: GableEndWall[]
  soffits: RoofSoffit[]
  fascias: RoofFascia[]
}
export function deriveRoofGeometry(
  roof: Roof,
  floor: Pick<Floor, 'defaultCeilingHeight'>,
): RoofGeometry
```

**RED** asserts: for the gable sample, each field equals the result of its own function from
cycles 4 to 8; with no stored plate height, `plateHeight` is the floor's 2438. Properties, with
the arbitraries of cycle 5:

- Moving every corner by a whole-millimeter vector moves every derived plan point by that vector
  and changes no height, no count, and no kind.
- Rotating every corner about the origin rotates every derived plan point by the same angle,
  within `LENGTH_TOLERANCE_MM`, and changes no height (within 0.05 mm), count, or kind.

**GREEN:** composition only. This is the function the scene wiring calls later.

**Commits:** `test: pin the full geometry of one roof and its invariance` /
`feat: derive the full geometry of one roof` / `refactor: ...`.

---

## Pull request 2: roofs in the document

### Cycle 10: `Floor.roofs` as the next schema revision

**Files (GREEN):** `core/model/types.ts`, `core/model/factories.ts:47-52`, and the output of
`pnpm schema:generate`: `schema/18/revision-3/vernacular.schema.json`,
`core/model/known-keys.json`, `core/format/generated/*`. **Files (RED):**
`tests/format/floor-roofs-field.test.ts` (new), `tests/format/schema-revision-test-support.ts`,
`tests/format/schema-drift.test.ts:60`,
`core/migrations/schema/exact-junctions-migration.test.ts:38-42`,
`tests/format/known-keys.test.ts:122`, `core/commands/testing/extensions-fixture.ts`.

**RED**, modeled on `tests/format/opening-light-schema.test.ts`:

- `schemaAt` gains a version parameter that defaults to 17, so the new test can read version 18.
- A project whose ground floor holds the gable sample, with a `name`, a `plateHeight`, and an
  `extensions` value, survives `encodeDocument` then `decodeDocument` unchanged, and the written
  bytes name `schemaRevision` 3.
- `CURRENT_SCHEMA_VERSION` is 18 and `CURRENT_SCHEMA_REVISION` is 3.
- A version 18 document at revision 2 with no `roofs` loads with `migratedFrom` undefined, and
  its floors have no `roofs` key. A project with no roof writes no `roofs` key.
- A roof with the edge kind `valley`, a roof with no `pitch`, and an edge with no `id` are each
  refused with the failure kind `format-rules`.
- The schema at revision 3 differs from revision 2 of version 18 only by the optional
  `Floor.roofs`, the new definitions `Roof`, `RoofEdge`, and `RoofEdgeKind`, and the `$id`.
- The reminder case of `schema-drift.test.ts` expects revision 3.
- `Roof` joins the types that carry `extensions` in `known-keys.test.ts`. The extensions fixture
  gains `FIXTURE_IDS.mainRoof` (`roof-main`) and `FIXTURE_IDS.spareRoof` (`roof-spare`), both
  probed and both on the ground floor, built with `createRoof`.

**GREEN:** add `roofs?: Roof[]` to `Floor`, set `CURRENT_SCHEMA_REVISION = 3` and correct its
comment, run `pnpm schema:generate`, and commit what it writes. If RED shows an existing handler
that drops `roofs` or its probe when it rebuilds a floor, that handler joins the file list; stop
and report it first.

**Gate:** `pnpm schema:check` passes. The version fixtures need no change, because each is
checked against revision 0 of its version.

**Then, a `docs:` commit** edits `docs/specs/2026-06-10-vernacular-floor-plan-format.md`: the
row for `roof` leaves the reserved table of section 6.5, and the paragraph that lists a floor's
collections gains `roofs` with its fields and "(schema version 18, revision 3; ADR-0245)".
ADR-0245 already states this change, as `CLAUDE.md` requires for a specification edit.

**Commits:** `test: pin the roofs of a floor as the next schema revision` /
`feat: store the roofs of a floor as schema revision 3 of version 18` / `refactor: ...` /
`docs: define the roofs of a floor in the format specification`.

### Cycle 11: `floor/add-roofs`

**Files:** create `core/commands/handlers/roof-commands.ts` (names, parameters, creators) and
`core/commands/handlers/roof-command-handlers.ts` (handlers and `registerRoofCommands`); modify
`core/commands/handlers/register-all-project-commands.ts`, `core/index.ts`. Tests:
`core/commands/handlers/add-roofs.test.ts`,
`core/commands/handlers/roof-commands-test-support.ts`,
`core/commands/testing/floor-command-samples.ts`. Cycles 12 to 15 use the same two source files.

**Interface:**

```ts
export const ADD_ROOFS = 'floor/add-roofs'
export interface AddRoofsParams {
  floorId: string
  roofs: Roof[]
}
export function addRoofs(floorId: string, roofs: Roof[]): Command<AddRoofsParams>
export function registerRoofCommands(registry: CommandRegistry<Project>): CommandRegistry<Project>
```

**RED** asserts, through a dispatcher built as `stair-commands.test.ts` builds its own:

- The roofs join `floor.roofs` of the named floor, after any that are there, in order. A floor
  with no `roofs` key gains one.
- Each roof is stored as `checkedRoof` returns it: a clockwise roof is stored counterclockwise.
- Two roofs added by one command leave with one undo, and redo brings both back. After the undo
  the floor has no `roofs` key again.
- The description is `Add roof` for one roof and `Add roofs` for more.
- Each of these throws and leaves the document unchanged: a floor id that does not exist; an
  empty list; a roof with pitch 0; a roof whose id is already on any floor; one id twice in the
  command.
- The sample for `ADD_ROOFS` in `floor-command-samples.ts` adds a roof with a new id.
- The supported extent: `checkedRoof` (`core/roof/roof-rules.ts`) refuses a roof whose footprint,
  taken before the square of `SUPPORTED_EXTENT_MM` cuts it, does not lie inside or on that square,
  with a rule name in the error. Each edge moves out by its own overhang, so an abutting edge may
  lie on the square, and an acute corner counts by its miter point, `overhang / sin(angle / 2)`
  from the corner. Tests add a roof just inside the extent, which is accepted, and one just
  outside, which throws and leaves the document unchanged. Without this rule such a roof is cut
  at the square or derives to nothing.

**Commits:** `test: pin the command that adds roofs to a floor` /
`feat: add roofs to a floor in one command` / `refactor: ...`.

### Cycle 12: `floor/remove-roof` and the roof paint keys

**Files:** the two roof command files; `core/model/paint.ts`; create
`core/paint/roof-paint-keys.ts`; modify `core/index.ts`. Tests:
`core/commands/handlers/remove-roof.test.ts`, `core/paint/roof-paint-keys.test.ts`,
`core/commands/testing/floor-command-samples.ts`, `core/commands/testing/command-removals.ts`.

**Interface:**

```ts
// added to the SurfaceRef union
| { kind: 'roof-plane'; roofId: string; edgeId?: string }
| { kind: 'gable-wall'; roofId: string; edgeId: string; side: 'outside' | 'inside' }
| { kind: 'roof-trim'; roofId: string }

/** Whether a paint key belongs to a surface of this roof. */
export function isRoofPaintKey(key: string, roofId: string): boolean

export const REMOVE_ROOF = 'floor/remove-roof'
export interface RemoveRoofParams { floorId: string; roofId: string }
export function removeRoof(floorId: string, roofId: string): Command<RemoveRoofParams>
```

**RED** asserts:

- `surfaceKey` gives `roof-plane:r1`, `roof-plane:r1:south`, `gable-wall:r1:east:outside`, and
  `roof-trim:r1`.
- `isRoofPaintKey` is true for those four keys with `r1`, and false for `roof-plane:r10`,
  `roof-trim:r10`, `gable-wall:r10:east:inside`, and `wall-face:r1:left`.
- Removal takes the roof off the floor and removes its paint keys. A wall-face key and the keys
  of roof `r10` stay.
- One undo restores the roof and its paint keys together.
- Removing the last roof removes the `roofs` key. Removing a roof with no paint leaves
  `state.paint` as the same object.
- A floor or roof id that does not exist throws.
- `command-removals.ts` names `Roof#roof-spare` for `REMOVE_ROOF`, and the sample removes it.

**GREEN:** run `pnpm typecheck` across all layers after widening `SurfaceRef`. `surfaceKey` is
the only exhaustive switch on its kind today.

**Commits:** `test: pin the removal of a roof and its paint keys` /
`feat: remove a roof and its paint keys in one command` / `refactor: ...`.

### Cycle 13: `floor/set-roof-outline`

**Tests:** `core/commands/handlers/set-roof-outline.test.ts`, `floor-command-samples.ts`.

```ts
export const SET_ROOF_OUTLINE = 'floor/set-roof-outline'
export interface SetRoofOutlineParams {
  floorId: string
  roofId: string
  outline: RoofEdge[]
}
export function setRoofOutline(
  floorId: string,
  roofId: string,
  outline: RoofEdge[],
): Command<SetRoofOutlineParams>
```

**RED** asserts: the outline is replaced and every other field stays; a clockwise outline is
stored counterclockwise; three commands in a row for one roof undo in one step back to the
first outline; a command for another roof, or another command type in between, starts a new
step; an outline that is not convex throws and changes nothing; an unknown floor or roof throws;
a paint key of an edge that left the outline stays.

The supported-extent rule of cycle 11 applies through `checkedRoof`: an outline whose footprint
leaves the square of `SUPPORTED_EXTENT_MM` throws and changes nothing, and a test pins it.

**Commits:** `test: pin the outline edit of a roof and its coalescing` /
`feat: set the outline of a roof, one undo step for a drag` / `refactor: ...`.

### Cycle 14: `floor/set-roof-edge-kind`

**Tests:** `core/commands/handlers/set-roof-edge-kind.test.ts`, `floor-command-samples.ts`.

```ts
export const SET_ROOF_EDGE_KIND = 'floor/set-roof-edge-kind'
export interface SetRoofEdgeKindParams {
  floorId: string
  roofId: string
  /** The new kind of each named edge, by edge id. */
  kinds: Record<string, RoofEdgeKind>
}
export function setRoofEdgeKinds(
  floorId: string,
  roofId: string,
  kinds: Record<string, RoofEdgeKind>,
): Command<SetRoofEdgeKindParams>
```

**RED** asserts: `{ east: 'gable', west: 'gable' }` on the hip sample gives the gable sample in
one undo step; an edge that is not named keeps its kind; two of these commands in a row are two
undo steps; an edge id that is not in the outline, an empty `kinds`, and a result with no eave
each throw and change nothing.

**Commits:** `test: pin the edge kind edit of a roof` /
`feat: set the kinds of roof edges in one command` / `refactor: ...`.

### Cycle 15: `floor/set-roof-parameters`

**Tests:** `core/commands/handlers/set-roof-parameters.test.ts`, `floor-command-samples.ts`.

```ts
export const SET_ROOF_PARAMETERS = 'floor/set-roof-parameters'
export type RoofParameters = Pick<Roof, 'pitch' | 'overhang' | 'rakeOverhang' | 'plateHeight'>
export interface SetRoofParametersParams {
  floorId: string
  roofId: string
  parameters: RoofParameters
}
export function setRoofParameters(
  floorId: string,
  roofId: string,
  parameters: RoofParameters,
): Command<SetRoofParametersParams>
```

**RED** asserts: the four values are replaced and the outline, name, and extensions stay;
parameters with no `plateHeight` leave a roof with no `plateHeight` key, and `roofBody` then
gives the floor's wall height; a scrub of five commands for one roof is one undo step; pitch
5.01 and overhang 2001 throw and change nothing; an overhang that carries the footprint out of
the supported extent throws and changes nothing (the rule of cycle 11, through `checkedRoof`); an
unknown floor or roof throws.

**Commits:** `test: pin the parameter edit of a roof and its coalescing` /
`feat: set the parameters of a roof, one undo step for a scrub` / `refactor: ...`.

### Cycle 16: `roofSurfaceHeightAt`

**Files:** create `core/roof/roof-surface-height.ts`; modify `core/index.ts`. Test:
`core/roof/roof-surface-height.test.ts`.

```ts
/** The world height of the highest roof surface over a plan point, or undefined with no roof there. */
export function roofSurfaceHeightAt(
  project: Pick<Project, 'floors'>,
  point: Point,
): number | undefined
```

**RED** asserts: the hip sample on a floor at elevation 0 gives 4200 at `(5000,3000)`; on a
floor at elevation 3000 it gives 7200; with a second roof of the same outline at plate height
3500 on the floor at elevation 0, the answer at `(5000,3000)` is 5000; a point outside every footprint, a project with no roof,
and a floor with no `roofs` key give undefined.

**Commits:** `test: pin the roof height over a plan point` /
`feat: answer the roof height over a plan point` / `refactor: ...`.

---

## Pull request 3: starting points

### Cycle 17: the forms and "Turn ridge"

**Files:** create `core/roof/roof-form.ts`; modify `core/index.ts`. Test:
`core/roof/roof-form.test.ts`.

```ts
export type RoofForm = 'hip' | 'gable' | 'shed'
/** The form the edge kinds spell, or 'mixed' when they spell none. */
export function roofFormOf(outline: readonly RoofEdge[]): RoofForm | 'mixed'
/** The forms this outline can take. */
export function roofFormsFor(outline: readonly RoofEdge[]): RoofForm[]
export function edgeKindsForForm(
  outline: readonly RoofEdge[],
  form: RoofForm,
): Record<string, RoofEdgeKind>
export function edgeKindsWithRidgeTurned(outline: readonly RoofEdge[]): Record<string, RoofEdgeKind>
```

The two `edgeKinds...` results are the `kinds` of `setRoofEdgeKinds`, and name every edge.

**RED** asserts:

- `roofFormOf`: the three samples read `hip`, `gable`, `shed`; the gable with the other pair as
  eaves reads `gable`; three eaves and one abutting edge read `mixed`; a triangle of eaves reads
  `hip`.
- `roofFormsFor`: four edges give `['hip', 'gable', 'shed']`; a triangle gives
  `['hip', 'shed']`.
- `edgeKindsForForm` on the sample outline: `hip` gives four eaves; `gable` gives `south` and
  `north` eave, `east` and `west` gable; on a 6000 by 10000 rectangle the eaves are on the other
  pair; on a square they are on the first and third edges; `shed` gives `south` eave and the rest
  gable; `gable` on a triangle throws.
- `edgeKindsWithRidgeTurned`: on the gable sample `east` and `west` become eaves and `south` and
  `north` gables, and a second turn restores the sample; on the shed sample the eave moves to
  `east`; on the hip sample nothing changes.
- Dispatching `setRoofEdgeKinds` with the `gable` kinds turns the hip sample into a roof that
  reads `gable`, and `gableEndWalls` then gives two walls.

**Commits:** `test: pin the hip, gable, and shed forms and the ridge turn` /
`feat: read and set the form of a roof from its edge kinds` / `refactor: ...`.

### Cycle 18: the period presets

**Files:** create `core/registries/roof-presets.ts`; modify `core/index.ts`. Test:
`core/registries/roof-presets.test.ts`.

```ts
export interface RoofPreset extends RegistryEntry {
  pitch: number
  overhang: number
}
export const ROOF_PRESET_REGISTRY_VERSION = 1
/** The starting pitch and eave overhang for a period; an unknown id takes the `unknown` entry. */
export function roofPresetFor(period: PeriodId): RoofPreset
```

The registry itself is built with `createRegistry` and named as `floor-patterns.ts` names its
own. Entry ids are period ids.

**RED** asserts the table of section 13: `colonial` and `early-republic` 0.75 and 150;
`antebellum` 0.5 and 300; `victorian` and `edwardian` 0.75 and 400; `interwar` 0.4 and 600;
`postwar` 0.33 and 500; `contemporary` and `unknown` 0.5 and 300. Every id of the period
registry has an entry. An id that is in no registry gets the values of `unknown`. Every preset
passes the pitch and overhang rules of cycle 3.

**Commits:** `test: pin the starting pitch and overhang of each period` /
`feat: add the roof presets of each period` / `refactor: ...`.

### Cycle 19: the convex hull

**Files:** create `core/geometry/convex-hull.ts`; modify `core/index.ts`. Test:
`core/geometry/convex-hull.test.ts`.

```ts
/** The corners of the convex hull, counterclockwise, with no corner on a line between its neighbors. */
export function convexHull(points: readonly Point[]): Point[]
```

**RED** asserts: the corners of a rectangle in any order, with an inner point and the midpoint
of one side added, give the four corners counterclockwise; two points that coincide count once;
the six corners of an L give five; two points, or five points on one line, give `[]`; a point
within `LENGTH_TOLERANCE_MM` of a side is left out.

**Commits:** `test: pin the convex hull of plan points` /
`feat: compute the convex hull of plan points` / `refactor: ...`.

### Cycle 20: "Cover this story"

**Files:** create `core/roof/cover-story.ts`; modify `core/index.ts`. Test:
`core/roof/cover-story.test.ts`.

```ts
export interface RoofStartingValues {
  pitch: number
  overhang: number
}
/** The roof bodies that cover a story, from the outer polygons of its rooms. */
export function coverStoryRoofs(
  outerPolygons: readonly (readonly Point[])[],
  values: RoofStartingValues,
): Roof[]
```

**RED** asserts:

- One room whose outer polygon is the sample rectangle gives one roof: four eave edges on those
  corners, counterclockwise, the given pitch and overhang, a rake overhang equal to the
  overhang, and no `plateHeight`. `checkedRoof` returns it unchanged, and `roofFormOf` reads
  `hip`.
- Two rooms side by side, whose outer polygons `(0,0)-(5057,6000)` and `(4943,0)-(10000,6000)`
  overlap by the wall between them, give the same single roof.
- A clockwise polygon, and a polygon with an extra corner on one side, give the same roof.
- Two rooms that form an L give `[]`. No room gives `[]`.
- Two calls give different roof ids, and the edge ids of one roof are unique.
- With the roof command registry: `addRoofs(floorId, coverStoryRoofs(...))` adds the roof, and
  one undo removes it.

**GREEN:** take `convexHull` of every corner. Return `[]` unless each hull edge is covered from
end to end by room polygon edges that lie on it within `OUTLINE_TOLERANCE_MM`. Build the roof
with `createRoof`.

**Commits:** `test: pin the roof that covers a convex story` /
`feat: compute the hip roof that covers a convex story` / `refactor: ...`.

### Task: the records (no red, green, blue cycle)

One `docs:` commit in pull request 3, `docs: record how the roof core lands ahead of the views`.
Run the `humanizer` skill over the new prose first, then `pnpm knowledge:index`.

1. Create `docs/knowledge/decisions/ADR-0255-the-roof-core-lands-as-pure-functions-ahead-of-the-views.md`
   from the draft below. Check that ADR-0255 is still free on `main` before the commit.
2. In ADR-0245, replace "No code has landed." with one sentence that says the core of slice 1
   has landed and points to ADR-0255. Set `updated`.
3. In `docs/specs/2026-12-04-roofs-and-porches.md`, add one sentence to section 6.6 and one to
   section 14.1: the scene graph fields arrive with the view wiring, and until then
   `deriveRoofGeometry` holds the content of the roof node (ADR-0255).

```markdown
---
slug: decisions/ADR-0255-the-roof-core-lands-as-pure-functions-ahead-of-the-views
title: 'ADR-0255: The roof core lands as pure functions ahead of the views'
type: decision
tags: [roofs, model, schema, derived-geometry, commands, public-beta]
related:
  [
    decisions/ADR-0178-schema-version-and-revision,
    decisions/ADR-0179-domain-rules-in-command-handlers,
    decisions/ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity,
    decisions/ADR-0246-porches-and-chimney-stacks-join-the-public-beta,
  ]
sourceFiles:
  [
    docs/specs/2026-12-04-roofs-and-porches.md,
    docs/plans/2026-12-05-derived-roofs-core.md,
    core/model/roof.ts,
    core/roof/roof-geometry.ts,
    core/roof/roof-rules.ts,
    core/commands/handlers/roof-commands.ts,
  ]
status: current
updated: <the date of the commit>
---

# ADR-0255: The roof core lands as pure functions ahead of the views

## Status

Accepted with the plan `docs/plans/2026-12-05-derived-roofs-core.md`. The core of slice 1 of the
roof design has landed. No view draws a roof yet.

## Context

ADR-0245 fixed the roof model, and ADR-0246 ruled that the core work starts now while the 3D
view and the editor wait for the element kind descriptors (#688) and the scene view object
(#689). The design put the scene nodes in the first pull request of slice 1. A `roofs` field on
the scene graph is wiring that the descriptors replace, and each hand-built scene graph in the
other layers would have needed it. The design also left some handler rules and command shapes
open.

## Decision

### The scene graph does not change yet

`deriveRoofGeometry(roof, floor)` in `core/roof/` returns what a roof node will hold: the
footprint, a face for each eave edge, the lines, the gable-end walls, and the soffit and fascia
of each boxed eave. `SceneGraph` and `assembleSceneGraph` stay as they were. The view wiring adds
the field, the memoization, the texture frames, and the thickness of a gable-end wall.

### The document can hold a roof before a view shows one

`Floor.roofs` and its schema revision land with the commands. No control in the app adds a roof
until the tool lands, so the only document with a roof is one written by a later build.

### Rules the design left open

- A roof outline is strictly convex. Two consecutive edges on one line are refused, because two
  eave edges on one line would give two equal planes.
- A roof id is unique across all floors, because a paint key names a roof by its id alone. Edge
  ids are unique within a roof.
- No roof id or edge id contains a colon, because the colon separates the parts of a paint key.
- Every outline corner and every footprint corner lies within the supported extent, 1,000,000 mm
  from the origin on each axis (ADR-0256).
- A document with a roof that breaks one of these rules still opens. The roof is kept as it is
  and gives no geometry and no roof surface height. A clockwise outline is read as its
  counterclockwise form.
- The schema checks the shape of a roof. The ranges for pitch, overhang, and plate height are
  handler rules (ADR-0179).
- `floor/set-roof-parameters` carries all four values. A command with no plate height clears the
  stored one.
- Only `floor/remove-roof` removes paint keys. An edit of the outline or of an edge kind leaves
  the keys of edges that are gone, as deleting a wall leaves its keys.
- The gable form needs four edges and puts the eaves on the longer pair. "Turn ridge" gives each
  edge the kind of the edge before it.
- "Cover this story" makes one hip roof on the convex hull of the rooms' outer polygons, and
  makes nothing when the story is not convex.

## Alternatives considered

- **Add `SceneGraph.roofs` now.** It matches the design as written. It touches every layer that
  builds a scene graph by hand, for wiring that #688 rewrites. Rejected.
- **Hold `Floor.roofs` until a view exists.** The published schema would then wait for the view
  work. The commands and their tests need the field, and the owner ruled that the core starts
  now. Rejected.
- **Let the schema hold the ranges.** A document from another tool with a pitch of 6 would then
  fail to open. The handlers already keep such rules. Rejected.

## Consequences

- A roof in a document is invisible until the view wiring lands.
- A flaw in the roof shape that the view work finds costs another schema revision.
- An outline that needs two edges on one line, such as an edge that is part eave and part
  abutting, is not possible until the rule is relaxed with a tie-break between equal planes.
- Paint keys of edges that are gone can stay in a document. They are harmless and are removed
  with the roof.

## References

- `docs/specs/2026-12-04-roofs-and-porches.md`, sections 4.4, 6.6, 12.2, and 14.1.
- [[ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity]]
- [[ADR-0246-porches-and-chimney-stacks-join-the-public-beta]]
- Issues #1034, #688, #689.
```

## Dependencies and gates outside this plan

- Open decision 1 (the revision number) is needed before cycle 10. Nothing else blocks.
- The view wiring gets its own plan when #688 and #689 allow it. It starts from
  `deriveRoofGeometry`, `roofLines`, the five commands, `roofFormOf`, `edgeKindsForForm`,
  `roofPresetFor`, and `coverStoryRoofs`.
- Slice 3 (several bodies and valleys) adds "subtract a convex polygon from a convex polygon" on
  top of `clipConvexPolygon`, and raises the bottoms of `GableWallPiece`.
- The porch (#79) and the chimney stack (#1275) reuse `RoofBody`, `roofFaces`, and
  `roofSurfaceHeightAt`.
- #1034 stays open after these three pull requests. Its pull requests say "Part of #1034" and
  use no closing keyword.
