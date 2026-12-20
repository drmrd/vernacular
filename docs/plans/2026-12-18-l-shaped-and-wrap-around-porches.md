# Plan: L-shaped and wrap-around porches (#1565, #1566, #1567, #1572, #1571, #1569)

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads
> implementation source and the implementer never reads test source. Every cycle ends with a
> `refactor:` commit, empty when the review finds nothing. The cycles are grouped in five parts.
> Each part can be its own pull request, in the order given.

Design: `docs/specs/2026-12-18-l-shaped-and-wrap-around-porches.md` (called "the spec" below) and ADR-0281. Written on branch `docs/design-l-shaped-and-wrap-around-porches`, from `origin/main` at e98dea8ab. Prior rulings: ADR-0245 and ADR-0259 (the porch model and rules), ADR-0260 (the porch node), ADR-0267 (the joined roof pass), ADR-0274 (`maximalRectangles`), ADR-0276 (steps commands; a move never fails), ADR-0279 (the run-on), ADR-0178 (schema revisions), ADR-0111 (story coverage), ADR-0225 (the proof of a GREEN). The Porch tool lane (#1515, branch `feat/draw-a-porch-with-the-porch-tool`, plan `docs/plans/2026-12-18-porch-tool.md` and ADR-0287 and ADR-0289 on that branch) builds the functions that Part 5 extends.

## Goal

A document can hold one porch whose outline is an L, a U, a T, or another right-angled loop with inside corners. The porch derives as one porch: one deck, columns and railing along the open edges only, and one roof that hips where the porch wraps an outside corner of the house and has a valley at an inside corner. A user draws it with one rectangle across a corner of the house, adds an arm from the inspector, resizes it by handles, and sets the roof form and the roof edge kinds in the inspector. Every existing porch derives and draws exactly as before.

## Parts, sub-issues, and order

| Part | Cycles | Sub-issue       | Needs                        | Layers            |
| ---- | ------ | --------------- | ---------------------------- | ----------------- |
| 1    | 1 to 4 | #1565           | this design approved (#1564) | core, schema      |
| 2    | 5, 6   | #1566           | Part 1                       | core, engine      |
| 3    | 7 to 9 | #1567 and #1572 | Part 2                       | core              |
| 4    | 10-12  | #1571           | Part 1, and #1483            | core, editor      |
| 5    | 13-21  | #1569           | Part 3, and #1515 merged     | core, editor, e2e |

Parts 1 to 3 change what `core/` derives and have no user-facing entry, so they can land as one pull request. Part 4 and Part 5 touch different files except `editor/elements/porch/porch-inspector.tsx` and can run in parallel once Part 3 is in.

## Facts this plan rests on

Each was read on this branch at e98dea8ab unless it names another branch.

- `Porch` and `PorchEdge` are in `core/model/porch.ts`. The doc comment of `Porch.outline` is "Closed convex loop, counterclockwise." and `schema/19/vernacular.schema.json` repeats it. `CURRENT_SCHEMA_VERSION` is 19 and `CURRENT_SCHEMA_REVISION` is 1 (`core/model/factories.ts`). Revision 1 landed as a `test:` commit that edits `tests/format/schema-drift.test.ts` and a `feat:` commit that edits the model doc comment, `core/model/factories.ts`, the two generated validators, `schema/19/revision-1/vernacular.schema.json`, and `schema/README.md` (commits 0a29af73f and da5f7d33f).
- `checkedPorch` (`core/porch/porch-rules.ts`) runs `woundConvexLoop(outline, 'porch')` from `core/geometry/convex-loop-rules.ts`: a shape check (at least three edges, finite corners, unique edge ids, every edge at least 1 mm) and then strict convexity. `porchWithOutline`, `porchWithOutlineAndSteps`, `porchWithSteps`, `porchWithParameters`, and `acceptedPorch` all go through it. It then checks one open edge, the parameters, the steps, the column line, the supported extent, and `checkedRoof(porchRoof(porch))`.
- The column line rule (`core/porch/porch-column-line.ts`) moves each edge's line inward by half a pier width and asks that the piece between the crossings with its neighbors runs the edge's way for at least a pier width. Nothing in it assumes convexity. On an L it also refuses an arm narrower than a pier, through the arm's end edge.
- `core/porch/porch-stations.ts` ends each open edge's station line at the crossing with its neighbor's line. At an inside corner between two open edges the crossing lies inside the porch, and `porchColumnPositions` removes the duplicate, so one column stands there. This was read, not run.
- `porchDeck` and `porchCeiling` return the outline's corners. `engine/scene/porch-deck-builder.ts` and `engine/scene/porch-cover-builder.ts` draw them with a triangle fan from the first corner, which is wrong for an outline with an inside corner. `convexParts(polygon)` (`core/geometry/convex-parts.ts`) returns the polygon itself when it is convex and triangles otherwise.
- `core/scene/porch-plan-primitives.ts` draws the deck as one polygon primitive, and `core/scene/porch-hit.ts` tests against `deck.outline`.
- `porchRoof(porch)` (`core/porch/porch-roof.ts`) turns the outline into one `Roof` with the porch id. Its callers are the porch rules, `porchCandidatesOf` in `core/roof/placed-roof-bodies.ts`, and `acceptedPorchRoofNode` in `core/scene/porch-roof-node.ts`.
- `placedRoofBodies` lists, for each floor, its roofs and then its porches, each porch through `runOnAbuttingEdge`. `joinedBodiesOf(bodies, source)` and `roofSurroundingsOf` (`core/scene/overlapping-roof-bodies.ts`) find the one placed body of a source, and `core/scene/porch-kind.ts` keys the porch node on the result.
- The roof rules ask for one thing of the edge kinds: at least one eave (`core/roof/roof-rules.ts`).
- `maximalRectangles(polygons, tolerance, holes)` (`core/geometry/maximal-rectangles.ts`) works in the frame of the longest side and returns `[]` when a side is neither parallel nor square to it. It orders by area, largest first, then by the lowest corner. "Cover this story" passes `OUTLINE_TOLERANCE_MM` (`core/roof/cover-story.ts`).
- Probes at e98dea8ab through `placedRoofBodies` and `deriveJoinedRoofGeometry`, with `roofOfCorners` from `core/roof/joined-roof-samples-test-support.ts`, pitch 0.25, overhang 300, plate 2400, on a building 10000 by 6000 with faces on x = 0 and y = 0. The table in section 7 of the spec has the results. Two overlapping rectangles `[-2000, 10000] x [-2000, 0]` and `[-2000, 0] x [-2000, 6000]` give a hip from (-2300, -2300, 2325) to (0, 0, 2900). With the west rectangle 3000 deep the hip runs from (-3300, -2300) through (-1000, 0) to (0, 1000, 3150). Rectangles `[0, 5000] x [-2000, 0]` and `[3000, 5000] x [-4000, 0]` give a valley from (2700, -2300, 2325) to (5000, 0, 2900). Every probe had all free edges as eaves. Each left an `abutment` line on the seam part of an abutting side.
- `porchEdit.translate` (`core/scene/porch-edit.ts`) shifts the corners, marks the edges again with `withAttachedEdges`, and falls back to the old kinds when the rules refuse.
- `stepsFittedTo(porch, outline)` drops a flight whose edge is gone, attached, or too short, and slides the others.
- The porch inspector's roof group (`editor/elements/porch/porch-roof-group.tsx`) has the pitch and overhang fields only. The roof inspector reads `roofFormsFor`, `roofFormOf`, and `edgeKindsForForm` (`core/roof/roof-form.ts`) in `editor/elements/roof/roof-inspector.tsx`.
- Scene fixtures for porches are in `bridge/react/porch-harness-fixtures.ts` (`porch`, `porch-stoop`, `porch-roof-join`), listed in `HARNESS_GEOMETRY_SCENE_KEYS` (`app/harness-environment.ts`) and captured in `e2e/tests/scene-visual-regression.spec.ts`. The plan symbol story is `editor/plan/porch-plan-symbol.stories.tsx`.
- On the Porch tool branch, not on `main` yet: `startingPorch(options)` (`core/porch/starting-porch.ts`), `porchPlacement(project, floorId, corners)` with the refusals `'no-floor' | 'no-porch-fits' | 'inside-the-house'` (`core/porch/porch-placement.ts`), `porchHandles(porch)` and `porchResized(porch, handle, point)` (`core/porch/porch-handles.ts`), `ElementEditor.secondaryTools` and `ElementEditor.handles`, the shared two-corner input in `editor/plan/outline-corners.ts` and `editor/plan/use-outline-corners.ts`, the tool files in `editor/elements/porch/` (`porch-tool.ts`, `use-porch-tool.ts`, `porch-steps-tool.ts`, `use-porch-steps-tool.ts`, `porch-handles.ts`, `porch-tool-messages.ts`), and the journey `e2e/tests/journeys/draw-a-porch.spec.ts`. Its plan says that `porchPlacement` and `startingPorch` take any corner list and that `porchHandles` gives none for a shape that is not a rectangle. Before Part 5 starts, read what landed and follow the landed names.

## Global constraints

- The layer rules of `ARCHITECTURE.md`. `core/` imports no React and no Three.js. The editor reaches core through `core/index.ts`. `editor/plan/` names no porch.
- Functions of at most 40 lines, files of at most 300, at most three parameters, no magic numbers in production code. `pnpm dup` allows no copy: where a cycle needs the frame or grid code of `maximal-rectangles.ts`, it moves the shared part to a module both import.
- Node v22 first on `PATH` for `pnpm`, `vitest`, and Stryker.
- A `feat:` or `fix:` commit touches no test file. Stories, `*-test-support.*` files, and tests are test files and belong to the RED commit. `test(e2e):` and `docs:` commits stand outside the cycles.
- A RED commit may hold tests that already pass, next to the failing ones, when the cycle says so. They are pins of behavior that exists. The test author records which tests pass on arrival in the commit body.
- No cycle here adds a command. If one does after all, its RED adds the sample to `core/commands/testing/project-command-samples.ts` and raises the count in `core/commands/handlers/register-all-project-commands.test.ts`. Cycle 19 adds a tool id, so its RED updates the tool order test and the tool-id reader test that the Porch tool plan names. Grep for a sweep or a count before writing any test for a registry.
- Every new component module has a story in the same folder (ADR-0111).
- US English in product text and tests. Test buildings are invented. Compass names assume north is plan-up unless a test sets a bearing.
- Every existing porch test, scene baseline, and story baseline passes unchanged in every cycle. A convex porch takes the same code path with one roof body and one deck part.

## Decisions this plan makes

1. **`porchRoof` stays the single body.** It returns undefined for a porch with no roof and for a porch whose roof is more than one body. Callers that can handle several bodies move to `porchRoofBodies`. Between cycle 2 and cycle 8 a roofed porch with an inside corner is stored and derives its deck and supports but no roof node. No editor path makes such a porch before Part 5.
2. **Pins ride with a failing test.** Where the design expects existing code to behave correctly on the new outlines (stations, the plan symbol, the hit test, the commands), the tests are written in the RED of the cycle that first makes those outlines legal or drawable. If one of them fails for a reason the cycle does not cover, stop and report; it becomes its own cycle.
3. **The valley of #1572 lands with the hip of #1567.** One mechanism gives both, so cycle 8 pins both and Part 3 serves both issues. What is left of #1572 after cycle 8 is a fixture and its baselines.
4. **Where the house is cut out, `'inside-the-house'` stays the refusal.** `porchPlacement` returns it whenever the rectangle overlaps a room and what is left outside is not one right-angled outline: nothing, several pieces, a ring, or a cut that is not square. An outline that the porch rules then refuse gives `'no-porch-fits'`, as for any rectangle.
5. **New edge ids are `edge-<n>`** with the lowest `n` not in use on the porch, so a replayed command gives the same ids.

## Owner decisions

The owner ruled on 18 December 2026 that a porch rectangle drawn across a corner of the house is cut at the walls, and that the stored porch is the outline with inside corners (the L or the wrap-around shape), never the drawn rectangle. A rectangle wholly inside the house is still refused. Cycles 16 and 17 pin this.

The owner ruled on every other decision of the design on 18 December 2026, each on the first option, which this plan assumes. "Add arm" is accepted. A later change of ruling would change these cycles: the outline set (cycles 1, 2, 13), one pitch for a porch (cycles 7, 8), how the user draws (cycles 16 to 19), and removing an arm by a handle (cycle 20).

## Contract

Names the tests import. Signatures may gain fields, not lose them.

```ts
// core/geometry/right-angle-loop.ts (new; exported from core/index.ts)
export type RightAngleLoopFault = 'crosses-itself' | 'not-square'
/** True when the loop, in either winding, has a corner that turns the other way from the loop. */
export function hasInsideCorner(corners: readonly Point[]): boolean
/** Why a loop with an inside corner is not a simple right-angled loop, or undefined when it is one. */
export function rightAngleLoopFault(corners: readonly Point[]): RightAngleLoopFault | undefined

// core/porch/porch-roof-bodies.ts (new; exported from core/index.ts)
/**
 * The roof bodies of a porch: none with no roof, one for a convex outline, else one for each maximal
 * rectangle, largest first. A rectangle with a side along an attached edge and an open edge is
 * replaced by its pieces, in order along that side. A side along open edges has the id of the first
 * edge of its roof side.
 */
export function porchRoofBodies(porch: Porch): Roof[]
export interface PorchRoofSide {
  /** The open edges under one slope, in order counterclockwise along it. The first gives the slope its id. */
  edgeIds: string[]
  kind: RoofEdgeKind
}
/**
 * The roof sides of a porch, from the divided bodies, in outline order of their first edges. On a
 * convex porch, one for each open edge.
 */
export function porchRoofSides(porch: Porch): PorchRoofSide[]

// core/porch/porch-deck.ts and core/porch/porch-beam-ceiling.ts
// PorchDeck and the ceiling gain: parts: Point[][]  (convex, covering the outline once)

// core/porch/porch-roof-form.ts (new; exported from core/index.ts)
export function porchRoofForms(porch: Porch): RoofForm[]
export function porchRoofFormOf(porch: Porch): RoofForm | 'mixed'
export function porchOutlineForForm(porch: Porch, form: RoofForm): PorchEdge[]
export function porchOutlineWithSideKind(
  porch: Porch,
  side: PorchRoofSide,
  kind: RoofEdgeKind,
): PorchEdge[]

// core/geometry/right-angle-region.ts (new; exported from core/index.ts)
export type RightAngleRegion =
  | { outline: Point[] }
  | { fault: 'empty' | 'several-pieces' | 'ring' | 'not-square' }
/** The counterclockwise outline of the union of `include` less the union of `exclude`. */
export function rightAngleRegionOutline(
  include: readonly (readonly Point[])[],
  exclude: readonly (readonly Point[])[],
  tolerance: number,
): RightAngleRegion

// core/porch/porch-outline-carried-over.ts (new; exported from core/index.ts)
/**
 * Edges for `corners`, edge k from `corners[k]`, that keep the id, kind, and roof edge kind of the old
 * edge each lies along. A split edge keeps its id on the part that comes first counterclockwise.
 * Edges merged into one take the id of the first of them and the kinds of one against the house. An
 * old edge that no side lies along gives its id to the parallel side that it overlaps most.
 */
export function porchOutlineCarriedOver(
  previous: readonly PorchEdge[],
  corners: readonly Point[],
): PorchEdge[]

// core/porch/porch-arm.ts (new; exported from core/index.ts)
export type PorchArmRefusal = 'no-floor' | 'no-porch' | 'does-not-touch' | 'no-porch-fits'
export function porchArmPlacement(
  project: Project,
  target: { floorId: string; porchId: string },
  corners: readonly Point[],
): { outline: PorchEdge[]; steps: PorchSteps[] } | { refusal: PorchArmRefusal }
```

The porch rules gain two sentences: `The column line of a porch must not cross or touch itself`, and
`Porch <id> has an edge with no roof body: the outline is too thin there to give a roof`.
`checkedPorch` finds the roof bodies once and uses them for the roof side check, the cover check, and
the roof rules.

Shared samples, written by the test author in the first RED that needs them, in `core/porch/porch-inside-corner-samples-test-support.ts`. All use deck drop 450, plate height 2400, and, when roofed, pitch 0.25 and overhang 300. Edge ids are given in outline order, each with its start corner.

- `wrapAroundPorch(overrides)`: `south` (-2000, -2000), `east-end` (10000, -2000), `south-wall` (10000, 0) attached, `west-wall` (0, 0) attached, `north-end` (0, 6000), `west` (-2000, 6000).
- `threeSidedPorch(overrides)`: `south` (-2000, -2000), `east` (12000, -2000), `east-end` (12000, 6000), `east-wall` (10000, 6000) attached, `south-wall` (10000, 0) attached, `west-wall` (0, 0) attached, `west-end` (0, 6000), `west` (-2000, 6000).
- `insideCornerPorch(overrides)`: `south` (0, -2000), `bay-west` (3000, -2000), `bay-south` (3000, -4000), `wing-wall` (5000, -4000) attached, `main-wall` (5000, 0) attached, `west-end` (0, 0).
- `entryBayPorch(overrides)`: `front-west` (0, -2000), `bay-west` (3000, -2000), `bay-front` (3000, -3500), `bay-east` (5000, -3500), `front-east` (5000, -2000), `east-end` (8000, -2000), `wall` (8000, 0) attached, `west-end` (0, 0).
- `teePorch(eastEndX)`: `front` (0, -2000), `east-end` (eastEndX, -2000), `rear-open` (eastEndX, 0), `side-open` (5000, 0), `side-end` (5000, 4000), `side-wall` (3000, 4000) attached, `front-wall` (3000, 0) attached, `west-end` (0, 0). Its front arm runs on past its side arm, so its front rectangle is divided.
- `exampleBuildingWalls()`: four walls whose outer faces lie on x = 0, y = 0, x = 10000, and y = 6000.

## Cycles

### Part 1: store the outline (#1565)

### Cycle 1: A porch lists one roof body for each maximal rectangle of its outline

Layer: core. Serves #1565, and carries the check that #1564 asks for.

- **Tests.** `core/porch/porch-roof-bodies.test.ts` (new):
  - No roof gives `[]`. The sample rectangle porch gives one body that deep-equals today's `porchRoof(porch)`. A convex porch with five corners gives one body.
  - `wrapAroundPorch` gives two bodies, largest first: `[-2000, 10000] x [-2000, 0]` and `[-2000, 0] x [-2000, 6000]`. Each has the porch id, pitch, overhang, a rake overhang equal to the overhang, and the plate height. The first has sides `south` eave, `east-end` eave, `south-wall` abutting, `west` eave. The second has `south` eave, `west-wall` abutting, `north-end` eave, `west` eave.
  - `threeSidedPorch` gives three bodies. `insideCornerPorch` gives two, and both have two abutting sides. `entryBayPorch` gives two; the strip's front side has id `front-west`, and the bay has `bay-west`, `bay-front`, `bay-east`, and `wall` abutting.
  - A `roofEdge` on an outline edge shows on every body side that takes that edge's id.
  - `wrapAroundPorch` turned 30 degrees about the origin gives two bodies with the same ids and kinds.
  - An outline with an inside corner and an oblique edge gives `[]`.
  - `porchRoof` gives undefined for `wrapAroundPorch` and is unchanged for the rectangle.
- **Pins that pass on arrival.** `core/roof/joined-roof-touching-porches.test.ts` (new): two rectangle porches that touch at the south-west corner of the example building, the seam edge `attached` on both, through `placedRoofBodies` and `deriveJoinedRoofGeometry`. The hip runs from (-2300, -2300, 2325) to (0, 0, 2900), the planes on each side of the seam have equal heights along it, and each porch's geometry lists an `abutment` line along the seam. This is the claim of section 11.1 of the porch views spec: true for the surface, false for the lines.
- **Implementer.** `core/porch/porch-roof-bodies.ts` (new), `core/porch/porch-roof.ts` (share the default edge kind; undefined for several bodies), `core/index.ts`. Use `maximalRectangles([corners], OUTLINE_TOLERANCE_MM)`; move the constant to a geometry module if importing it from `core/roof/` would point the wrong way. A side takes the id and kind of the outline edge it shares the longest stretch with, the earlier edge on a tie (replaced at the start of Part 3 by the division of a rectangle and the slope id). `porchRoofSides` is not built in this cycle.

### Cycle 2: The porch rules accept a right-angled outline with inside corners

Layer: core. Serves #1565.

- **Tests.** `core/geometry/right-angle-loop.test.ts` (new): `hasInsideCorner` and `rightAngleLoopFault` on a rectangle, an L, a U, a T, an L turned 30 degrees, a clockwise L, a figure of eight (`'crosses-itself'`), a loop that touches itself at a corner (`'crosses-itself'`), an L with one oblique edge (`'not-square'`), and an L with a corner on the line between its neighbors (`'not-square'`).
- `core/porch/porch-rules-inside-corners.test.ts` (new), through `checkedPorch` and `acceptedPorch`:
  - The four samples are accepted, roofed and without a roof, with supports and without. A clockwise sample comes back counterclockwise with its ids, kinds, and flights in place.
  - Refused, with these sentences: a crossing loop, "A porch outline must not cross itself"; an inside corner with an oblique edge, "A porch outline with an inside corner must have square corners"; an edge under 1 mm and fewer than three edges, the existing sentences; an L with no open edge, the existing sentence.
  - An L whose arm is 250 mm wide with piers 300 wide is refused with the existing column line sentence. The same L with no supports is accepted.
  - A flight on an open edge of each sample is accepted. A flight on an attached edge is refused as today.
  - Every existing sentence for a convex porch is unchanged. Before writing, grep the porch tests for a sample that expects a refusal of an outline that is not convex, and retrofit it in this RED.
- `core/commands/handlers/porch-commands-inside-corners.test.ts` (new): `floor/add-porch` stores `wrapAroundPorch` and undo removes it; `floor/set-porch-outline` turns the rectangle sample into an L and back; `floor/set-porch-parameters` and the steps commands work on the L; a refused outline leaves the document as it was. `encodeDocument` then `decodeDocument` gives the same porch.
- `core/scene/porch-edit-inside-corners.test.ts` (new): translating `wrapAroundPorch` with `exampleBuildingWalls()` by (0, -500) leaves a porch the rules accept with `south-wall` now open and `west-wall` still attached; translating it back marks both attached; an edge with a flight stays open.
- `core/scene/porch-scene-node-inside-corners.test.ts` (new): the scene node of a roofed `wrapAroundPorch` derives without throwing and carries no roof. Cycle 8 replaces this one test.
- **Implementer.** `core/geometry/right-angle-loop.ts` (new), `core/porch/porch-winding.ts`, `core/porch/porch-rules.ts`, `core/geometry/convex-loop-rules.ts` (export the shape check and the winding by area if needed), `core/index.ts`. The order of checks: the loop shape; if strictly convex, today's path; else the crossing check, then the square corner check; then wind by area. The roof check becomes `porchRoofBodies(porch).map(checkedRoof)`. No handler changes are expected.

### Cycle 3: Open edges under one roof slope share a roof edge kind

Layer: core. Serves #1565 (the rule) and #1571 (the grouping the inspector lists).

- **Tests.** `core/porch/porch-roof-sides.test.ts` (new):
  - The rectangle sample has three roof sides, one for each open edge, each with the kind the edge resolves to. `wrapAroundPorch` has four. `entryBayPorch` has six: `front-west` and `front-east` form one side, and `bay-west`, `bay-front`, `bay-east`, and `west-end` and `east-end` are one each.
  - `checkedPorch` refuses `entryBayPorch` with `roofEdge: 'gable'` on `front-east` only, with "Porch edges under one roof slope must have the same roof edge kind". With `'gable'` on both it applies the roof rules.
  - `checkedPorch` refuses a roofed `wrapAroundPorch` whose `south` and `west` and `east-end` are all gables, with the roof rule's sentence "A roof needs at least one eave edge".
  - `entryBayPorch` with `bay-front` as a gable is accepted, and its bay body has sides eave, gable, eave, abutting.
  - `wrapAroundPorch` with `east-end` and `north-end` as gables is accepted.
- **Implementer.** `core/porch/porch-roof-bodies.ts` (`porchRoofSides`), `core/porch/porch-rules.ts`, `core/index.ts`. Only open edges are compared.

### Cycle 4: The published schema describes a porch outline that may have inside corners

Layer: core and `schema/`. Serves #1565.

- **Tests.** `tests/format/schema-drift.test.ts`: expect revision 2 of version 19. If another change has taken revision 2 by then, use the next free revision here and in the text below.
- **Implementer.** The doc comment of `Porch.outline` in `core/model/porch.ts` becomes "Closed loop, counterclockwise: convex, or right-angled with inside corners."; `CURRENT_SCHEMA_REVISION` in `core/model/factories.ts`; `pnpm schema:generate`, which rewrites `core/format/generated/`; `schema/19/revision-2/vernacular.schema.json` and `schema/19/vernacular.schema.json`; `schema/README.md`. `pnpm schema:check` passes. No migration.
- **Docs, in a `docs:` commit of the same pull request.** The porch entry of `docs/specs/2026-06-10-vernacular-floor-plan-format.md`: "The `outline` is a convex loop of at least three edges" becomes a loop that is convex, or right-angled with one or more inside corners and no crossing; "The outline follows the roof outline rules" is reworded to match; one sentence adds the roof side rule of cycle 3 and that the roof of such a porch is one roof body for each maximal rectangle; the schema note names the new revision and ADR-0281. Run the `humanizer` skill on the changed sentences.

### Part 2: derive one porch (#1566)

### Cycle 5: The deck and the ceiling of a porch are one surface made of convex parts

Layer: core. Serves #1566.

- **Tests.** `core/porch/porch-deck-parts.test.ts` (new):
  - The rectangle sample's deck has `parts` equal to `[outline]`, and so has its ceiling.
  - For each inside-corner sample, every part is convex and counterclockwise, the areas of the parts sum to `porchArea`, and `porchArea` equals the area computed by hand (`wrapAroundPorch`: 36,000,000 mm²).
  - The deck `outline` is still the outline's corners.
- **Pins that are expected to pass on arrival**, in the same RED:
  - `core/porch/porch-stations-inside-corners.test.ts` (new): with square supports 150 wide, pier width 400, and spacing 2400, `insideCornerPorch` has one column at (3200, -1800) and no second column within 1 mm of it. `wrapAroundPorch` has no column within 500 mm of (0, 0) and none on the segment from (-2000, 0) to (0, 0) or from (0, -2000) to (0, 0). Its column positions are the union of the stations of the four open edges with duplicates removed. Beams, railing runs, and aprons exist for open edges only; none has both ends on a seam.
  - `core/scene/porch-plan-inside-corners.test.ts` (new): the plan primitives of `wrapAroundPorch` hold one deck polygon with six corners and no line from (-2000, 0) to (0, 0). `hitPorch` hits at (-1000, 3000) and (5000, -1000) and misses at (3000, 3000), which is inside the house, and at (-3000, -3000).
- **Implementer.** `core/porch/porch-deck.ts`, `core/porch/porch-beam-ceiling.ts`, and the node types that copy the deck and the ceiling if they list fields (`core/scene/porch-scene-node.ts`). Use `convexParts`.

### Cycle 6: The 3D deck and ceiling are drawn from the convex parts as one mesh

Layer: engine. Serves #1566.

- **Tests.** `engine/scene/porch-deck-builder-parts.test.ts` and `engine/scene/porch-cover-builder-parts.test.ts` (new), with a node built by the support in `engine/scene/porch-node-test-support.ts` (extend it in this RED for an inside-corner sample):
  - For `wrapAroundPorch` the deck is still one mesh per role, as for a rectangle. The area of its top triangles is 36,000,000 mm², every top triangle's centroid lies inside the outline, and every top normal points up. The same holds for the underside (normals down) and the ceiling.
  - The side faces follow the six outline edges; no side face lies on a seam.
  - For the rectangle sample the position buffer equals the buffer built before this cycle (compare with a literal taken from `main`, or with the fan of the outline).
- **Implementer.** `engine/scene/porch-deck-builder.ts`, `engine/scene/porch-cover-builder.ts`, and the fan helper they share. Fan each part and merge into one geometry.

**Fixture and baselines for Part 2** (a `test(e2e):` commit, outside the cycles). Add scene `porch-l-shaped` to `bridge/react/porch-harness-fixtures.ts`: the harness room with a porch that wraps its south-west corner, 2000 deep, with round columns on piers, a railing, one flight on the south edge, and no roof, so the deck and the corner show. Add the key to `HARNESS_GEOMETRY_SCENE_KEYS` and its doc comment, a capture in `e2e/tests/scene-visual-regression.spec.ts`, and the darwin PNG. Add a story of the same porch to `editor/plan/porch-plan-symbol.stories.tsx`. See "Baselines".

### Part 3: the roof (#1567 and #1572)

Five cycles in `core/porch` and `core/roof` come before cycle 7. Each has its own failing test.

1. A rectangle with a side along an attached edge and an open edge is divided where the wall ends, and a side along open edges has the id of the first edge of its roof side (`core/porch/porch-roof-pieces.ts`, new, and `porch-roof-bodies.ts`). `teePorch` at 7000, 8000, and 12000 has three bodies: the lean-to piece, the open piece, and the side arm. They are the same from every start corner and at 7999, 8000, and 8001.
2. `porchRoofSides` reads the divided bodies and lists `edgeIds` in order along the side. `teePorch` has six roof sides of one edge each.
3. The column line of a porch with supports must not cross or touch itself. A neck 300 wide between piers 300 wide is refused, and a neck 301 wide is accepted.
4. With a roof, every outline edge has a roof body along its whole length (`core/porch/porch-roof-cover.ts`, new). An L with an arm 1 mm wide is refused, and one with an arm 50 mm wide is accepted.
5. Two gable sides of one porch on one line draw their end wall once (`core/roof/joined-gable-end-walls.ts`).

Five cycles come after cycle 7. The first three close the gap above a one-story eave (#1677), and the other two correct roofs that meet at a gable side.

1. Each body of a porch that lies along a wall places a run-on body, which ends where it meets the house roof. A run-on that would end in the air is left out (`core/roof/porch-run-on-bodies.ts` and `core/roof/side-in-the-air.ts`, both new, and `run-on-distance.ts`). With plate 2400 under the hip roof of `mainRoof`, the reach is 800, so an arm of 3600 runs on and an arm of 3500 does not.
2. The roof node takes the planes, gable walls, hips, valleys, and ridges of a run-on, and a body that runs on has no abutment line (`core/scene/merged-porch-roof.ts`).
3. A straight porch that ADR-0279 refuses takes a run-on body.
4. Two house roofs with gable sides on one line draw their end wall once, and no triangle stays open (`core/roof/joined-gable-end-walls.ts`).
5. A slope that runs on in the same plane past a gable side of another body is drawn once, and a porch and its mirror image get mirrored roofs (`core/roof/shared-gable-line.ts`).

### Cycle 7: A porch places every one of its roof bodies in the joined pass

Layer: core. Serves #1567.

- **Tests.** `core/roof/placed-roof-bodies-porch-bodies.test.ts` (new):
  - A floor with one roof and a roofed `wrapAroundPorch` places three bodies: the roof, then the porch's two in the order of `porchRoofBodies`. Both have the porch as `source`, the porch id as roof id, and consecutive `order` values.
  - `threeSidedPorch` and `teePorch` place three. A porch with no roof places none. A porch the rules refuse places none.
  - The rectangle sample places one body, equal to today's, run-on included: the `porch-roof-join` arrangement of `core/scene/porch-roof-joined.test.ts` still runs on by 1000.
  - A roofed `entryBayPorch` above the eave of a one-story hip roof places its two bodies with their abutting sides on the wall line, then one run-on body for the front, 800 past the wall.
- **Implementer.** `core/roof/placed-roof-bodies.ts`. `porchCandidatesOf` yields one candidate for each body. `runOnAbuttingEdge` applies only when the porch has one body. A body that lies along a wall also gives a run-on body (`core/roof/porch-run-on-bodies.ts`). Check the other readers of `placedRoofBodies` named in the plan `docs/plans/2026-12-17-join-a-porch-roof-to-a-one-story-roof.md` (`roofSurfaceHeightAt`, `editor/elements/roof/roof-covered-on-floor.ts`): each must work with several bodies per source.

### Cycle 8: The roof node of a porch with inside corners is its bodies joined into one roof

Layer: core. Serves #1567 and #1572.

- **Tests.** `core/scene/porch-roof-node-inside-corners.test.ts` (new), through the porch scene node with the project's placed bodies, as `core/scene/porch-roof-joined.test.ts` does:
  - **Hip, equal arms.** `wrapAroundPorch` has exactly one plane for each of `south`, `west`, `east-end`, and `north-end`, each with the `porch-roof` surface reference of that edge id. A hip line runs from (-2300, -2300, 2325) to (0, 0, 2900). The `south` plane covers the south arm and the triangle of the corner square below the hip; its pieces sum to the area computed by hand. No roof line and no fascia or soffit piece lies on the segments (-2000, 0) to (0, 0) or (0, -2000) to (0, 0). The abutment lines are exactly the two along `south-wall` and `west-wall`.
  - **Three sides.** `threeSidedPorch` has two hips, to (0, 0, 2900) and to (10000, 0, 2900).
  - **Valley.** `insideCornerPorch` has a valley from (2700, -2300, 2325) to (5000, 0, 2900). The `south` eave ends at x = 2700 and the `bay-west` eave at y = -2300.
  - **Unequal depth.** `wrapAroundPorch` with the west arm 3000 deep: the hip runs from (-3300, -2300, 2325) through (-1000, 0, 2900) to (0, 1000, 3150). The west plane meets the west wall at height 3150 and the south plane meets the south wall at 2900. No plane has a piece below another plane's piece over the same plan point.
  - **Shed arms.** `wrapAroundPorch` with `east-end` and `north-end` as gables has a gable wall at each arm end and the same hip.
  - **Entry gable.** `entryBayPorch` with `bay-front` as a gable has two valleys where the bay's slopes meet the front slope, a ridge on the bay's center line x = 4000, and one gable wall on `bay-front`.
  - **A front that runs on.** `teePorch` has one plane for each of `front`, `east-end`, `rear-open`, `side-open`, `side-end`, and `west-end`. A valley runs from the inside corner at (5000, 0, 2400) to (4000, -1000, 2650), a hip from there to the house corner at (3000, 0, 2900), and a ridge along y = -1000 at 2650. No abutment line lies on y = 0 east of x = 3000.
  - **The roof cover tag.** The node's roof and ceiling carry the tag that "Show roof" hides, as the rectangle's do.
  - **Unchanged.** The rectangle sample's roof node deep-equals the node built before this cycle. The test of cycle 2 that expects no roof on `wrapAroundPorch` is replaced by these.
- **Implementer.** `core/scene/porch-roof-node.ts` (build one roof node per body with its joined geometry, then merge: planes by edge id into one plane with the pieces of all; gable walls, soffits, fascias, eave ends, and lines in one list each; join the fascias, soffits, and lines that run straight on from one body to the next; drop the part of an `abutment` line where another body of the porch carries the roof on from the other side at the same height, and keep the rest), `core/scene/overlapping-roof-bodies.ts` (`joinedBodiesOf` and `roofSurroundingsOf` return every placed body of a source), `core/scene/porch-kind.ts`, `core/scene/roof-kind.ts` if the shared lookup changes shape. If the shed or the entry gable arrangement fails inside the joined pass itself (`core/roof/`), stop and report: that is new roof geometry, outside this plan.

### Cycle 9: A porch node with several roof bodies is rebuilt when a body it joins changes, and only then

Layer: core. Serves #1567.

- **Tests.** `core/scene/porch-roof-node-cache.test.ts` (new), with the scene graph deriver:
  - Deriving twice from the same project returns the same porch node object for `wrapAroundPorch`.
  - Changing the pitch of the house roof gives a new porch node. Changing an unrelated wall's paint does not.
  - Changing the porch's overhang gives a new porch node and a new house roof node where the house roof overlaps a porch body; the house roof node is the same object when no body overlaps it.
  - Two porches with inside corners on one floor each keep their own bodies: the first porch's node has no plane with an edge id of the second.
- **Implementer.** `core/scene/overlapping-roof-bodies.ts` (`sameRoofShape` and the same-source test must tell two bodies of one porch apart by shape, since they share a roof id), `core/scene/porch-kind.ts`, `core/scene/roof-kind.ts`.

**Fixtures and baselines for Part 3** (`test(e2e):` commits). Add scene `porch-wrap-around`: the Part 2 fixture with a hip roof at pitch 0.25 and overhang 300 under a house roof whose eave is above it. Add scene `porch-inside-corner`: an L-shaped harness house with the porch of `insideCornerPorch` in its angle. Keys, captures, darwin PNGs, and one plan story for each, in which the hip and the valley are drawn as roof lines. Check by eye: one fascia around the corner, no line across the seam, a hip to the house corner, a valley to the inside corner, and "Show roof" off shows the deck of Part 2.

### Part 4: the inspector (#1571)

### Cycle 10: Core names the roof forms a porch can take and the edges of each form

Layer: core. Serves #1571.

- **Tests.** `core/porch/porch-roof-form.test.ts` (new):
  - The rectangle sample (one attached edge) offers `hip`, `gable`, and `shed` when `roofFormsFor` offers them for its roof outline, and `porchRoofFormOf` reads `hip` for all eaves, `shed` for one eave, `gable` for opposite eaves, else `mixed`.
  - `porchOutlineForForm` changes `roofEdge` on open edges only. An attached edge keeps its `roofEdge`, set or not. A kind equal to the edge's default is stored as no `roofEdge` key.
  - For `wrapAroundPorch` and `entryBayPorch`, `porchRoofForms` is `['hip']`, `porchOutlineForForm(porch, 'hip')` clears every open edge to an eave, and `porchRoofFormOf` reads `hip` then and `mixed` otherwise.
  - `porchOutlineWithSideKind` sets the kind on every edge of the side and on no other edge.
  - A porch with no roof offers no form.
- **Implementer.** `core/porch/porch-roof-form.ts` (new), on `roofFormsFor`, `roofFormOf`, and `edgeKindsForForm` over `porchRoof(porch)?.outline` for a convex porch, and `core/index.ts`.

### Cycle 11: The porch inspector sets the roof form with buttons

Layer: editor. Serves #1571.

- **Tests.** `editor/elements/porch/porch-roof-form.test.tsx` and `porch-roof-form.stories.tsx` (new), with `editor/elements/porch/porch-inspector-test-support.tsx`:
  - A roofed rectangle porch shows a group labeled "Roof form" with "Hip", "Gable", and "Shed"; the current form is pressed; "Mixed" shows as text when no button is pressed. A form `porchRoofForms` leaves out has no button.
  - Pressing "Gable" dispatches one `floor/set-porch-outline` with `porchOutlineForForm(porch, 'gable')`, and one undo restores the edges. Two presses in a row are two undo steps, so the inspector sends the command as a new step.
  - A porch with an inside corner shows "Hip" only.
  - A porch with no roof shows no form group.
  - A press that the rules refuse leaves the porch as it was and shows the rule's sentence in an alert.
- **Implementer.** `editor/elements/porch/porch-roof-form.tsx` (new), `editor/elements/porch/porch-roof-group.tsx`, `editor/elements/porch/porch-part-props.ts` or a new props module beside it.

### Cycle 12: The porch inspector sets the roof edge kind of each roof side

Layer: editor. Serves #1571.

- **Tests.** `editor/elements/porch/porch-roof-sides.test.tsx` and `porch-roof-sides.stories.tsx` (new), and `editor/elements/porch/porch-roof-side-names.test.ts` (new):
  - A roofed rectangle porch lists three rows, "South edge", "East edge", and "West edge", each with "Eave", "Gable", and "Against a wall". Attached edges have no row.
  - Two sides that face the same way are numbered in outline order ("South edge 1", "South edge 2"), by the rule of `porchFlightNames`. A side of two edges has one row, keyed by the first of its `edgeIds`.
  - `teePorch` shows a row for `rear-open`, and "Gable" on it changes the roof body behind the house corner.
  - Choosing "Gable" on a row dispatches one `floor/set-porch-outline` with `porchOutlineWithSideKind`; the form group then reads the new form or "Mixed".
  - Choosing a kind that leaves a body with no eave shows "A roof needs at least one eave edge" in an alert, and the row keeps its old value.
  - A porch with no roof shows no rows.
- **Implementer.** `editor/elements/porch/porch-roof-sides.tsx` (new), `editor/elements/porch/porch-roof-side-names.ts` (new; share the compass naming with `porch-flight-names.ts`, do not copy it), `editor/elements/porch/porch-roof-group.tsx`.

### Part 5: draw and resize (#1569)

Start after #1515 is merged. Read the landed code first and rename below where it differs.

### Cycle 13: Core gives the outline of rectangles joined together with the house cut out

Layer: core. Serves #1569.

- **Tests.** `core/geometry/right-angle-region.test.ts` (new):
  - One rectangle and nothing to cut gives its four corners, counterclockwise.
  - The rectangle (-2000, -2000) to (10000, 4000) less the house `[0, 10000] x [0, 6000]` gives the six corners of an L. The rectangle (-3000, -2000) to (12000, 4000) gives the eight corners of a U with a west arm 3000 deep.
  - Two rectangles that overlap, and two that share part of a side, give one outline with no corner on a straight line. Two that touch at one corner only, or do not touch, give `'several-pieces'`.
  - A rectangle inside the house gives `'empty'`. A rectangle the house cuts in two gives `'several-pieces'`. A rectangle around the house gives `'ring'`.
  - A cut polygon with a side 20 degrees off the rectangle gives `'not-square'`. A cut polygon that is canted elsewhere but whose part inside the rectangle is square gives an outline.
  - Everything turned 30 degrees gives the turned result.
  - Corners closer than the tolerance merge, so a cut that leaves a strip thinner than the tolerance leaves no strip.
- **Implementer.** `core/geometry/right-angle-region.ts` (new) and `core/index.ts`. Clip each cut polygon to the maximal rectangles of `include` first, so that a canted wall in the notch of an L does not count. A slanted line that two cut polygons share, such as the wall between two rooms, does not count either. Work on the grid of all corner coordinates in the frame of the longest side of `include`, as `maximal-rectangles.ts` does; move the shared frame and grid code to a module both import.

### Cycle 14: A new outline keeps the edge ids and roof edge kinds of the outline it replaces

Layer: core. Serves #1569.

- **Tests.** `core/porch/porch-outline-carried-over.test.ts` (new):
  - The same corners give the same edges.
  - Moving one side of a rectangle out keeps all four ids.
  - Turning the rectangle sample into an L by adding an arm on its east end: the two untouched edges and the edge that the arm lengthens keep their ids and `roofEdge`; the edge the arm splits keeps its id on the part that comes first counterclockwise, whether the arm stands in the first third of the edge or in the last; new edges get `edge-1`, `edge-2`, and so on, skipping ids in use; a new edge that continues the line of a split edge copies its `roofEdge`.
  - Each old id is used at most once. Every result id is unique and has no colon.
  - Folding an arm away merges three edges on a line into one with the id of the first of them, counterclockwise, so a split and then a fold gives the old ids back.
  - Every new edge has kind `open` and no `roofEdge` unless copied. The caller marks attached edges afterwards.
- **Implementer.** `core/porch/porch-outline-carried-over.ts` (new) and `core/index.ts`.

### Cycle 15: A starting porch can have inside corners

Layer: core. Serves #1569.

- **Tests.** `core/porch/starting-porch-inside-corners.test.ts` (new), on the `startingPorch` of #1515:
  - The six corners of the wrap-around with `exampleBuildingWalls()` and a Victorian period give a porch the rules accept, with `south-wall` and `west-wall` attached, the Victorian preset's supports, railing, pitch, and overhang, and every open edge an eave.
  - Its one flight stands at the middle of the longest open edge that shares no corner with an attached edge (the south edge here).
  - With a preset whose roof form is `shed` (Contemporary), the open edges that share a corner with an attached edge are gables and the others eaves. When every open edge shares a corner with an attached edge, all of them are eaves.
  - Four corners give exactly the porch that #1515's tests pin.
- **Implementer.** `core/porch/starting-porch.ts`.

### Cycle 16: Core places the part of a rectangle that lies outside the house

Layer: core. Serves #1569.

- **Tests.** `core/porch/porch-placement-across-a-corner.test.ts` (new), on the `porchPlacement` of #1515 with a project holding the example building:
  - The rectangle (10000, -2000) to (-2000, 4000) gives a porch whose `outline` has exactly six edges, with corners (-2000, -2000), (10000, -2000), (10000, 0), (0, 0), (0, 4000), (-2000, 4000) and two attached edges. The rectangle (12000, -2000) to (-3000, 4000) gives an outline of eight edges, a U, with three attached.
  - Neither porch holds the drawn rectangle: no outline corner lies inside a room, the four drawn corners are not the outline, and the porch has no field or extension that records the rectangle.
  - A rectangle against one wall gives the same porch as before this cycle.
  - A rectangle wholly inside a room gives `'inside-the-house'`. So do one the house cuts in two, one around the house, and one across a wall 20 degrees off.
  - A cut that leaves an arm narrower than a pier gives `'no-porch-fits'`.
  - Retrofit in this RED: the #1515 test that expects `'inside-the-house'` for a rectangle reaching 300 mm into the room now expects a porch cut at the wall face. Keep its case of a rectangle wholly inside.
- **Implementer.** `core/porch/porch-placement.ts`: the room outer polygons of the floor as the cut of `rightAngleRegionOutline`, then `startingPorch`. Where the region has a fault, or the cut moves no corner by more than a join, the drawn corners stay, with the overlap rule of #1515 for a fault.

### Cycle 17: The Porch tool shows and places the porch that a rectangle across a corner gives

Layer: editor. Serves #1569.

- **Tests.** `editor/elements/porch/porch-tool-across-a-corner.test.tsx` (new), with the tool test support of #1515:
  - With the first corner set and the pointer across the corner of the house, the tool feedback outline has six corners, the cut outline, not the rectangle.
  - The second press dispatches one `floor/add-porch` whose porch has the six-edge cut outline, selects the porch, announces "Porch placed", and leaves the tool armed. The stored porch in the document has that outline and not the four corners that were pressed. One undo removes the porch.
  - A rectangle wholly inside the house shows the refusal mark, and the press adds nothing and announces "A porch cannot stand inside the house".
  - The keyboard path (arrow keys, Enter) places the same porch.
  - The accessible overlay has one proxy for the new porch.
- **Implementer.** `editor/elements/porch/use-porch-tool.ts` and `porch-tool.ts`. The feedback outline comes from the porch that `porchPlacement` returns.

### Cycle 18: Core joins a rectangle to a porch as a new arm

Layer: core. Serves #1569.

- **Tests.** `core/porch/porch-arm.test.ts` (new), through `porchArmPlacement`:
  - A rectangle that overlaps the east end of the rectangle sample and reaches south gives an L. Surviving edges keep ids and `roofEdge`, attached edges are marked from the walls, and the flight on the surviving `south` edge keeps its place in plan.
  - A rectangle (3000, -3500) to (5000, -1000) on a strip along the south wall gives the outline of `entryBayPorch`. A flight that stood under the bay is dropped.
  - A rectangle that only shares a stretch of an edge joins. One that touches at a corner only, or not at all, gives `'does-not-touch'`.
  - An arm that reaches into the house is cut at the wall faces.
  - An arm added at the house corner to a porch whose front runs on past that corner is accepted and gives the three roof bodies of `teePorch`.
  - A union the rules refuse (an arm narrower than a pier, an arm 20 degrees off) gives `'no-porch-fits'`.
  - The result goes through `floor/set-porch-outline` with its steps in one command, and one undo restores the old porch.
  - An unknown floor or porch gives `'no-floor'` or `'no-porch'`.
- **Implementer.** `core/porch/porch-arm.ts` (new) and `core/index.ts`, from `rightAngleRegionOutline`, `porchOutlineCarriedOver`, `withAttachedEdges`, `stepsFittedTo`, and `acceptedPorch`. `stepsFittedTo` alone would slide a flight under the arm along the edge, so each flight is first put on the edge at its place in plan, or dropped. A rectangle that adds nothing to the porch gives `'no-porch-fits'`.

### Cycle 19: "Add arm" in the porch inspector arms one placement that joins a rectangle to the porch

Layer: editor. Serves #1569.

- **Tests.** `editor/elements/porch/porch-arm-tool.test.tsx` (new) and a story for the button state in `porch-inspector.stories.tsx`:
  - The inspector of a selected porch shows an "Add arm" button beside "Add steps". Pressing it arms the tool `add-porch-arm`, which has no chip, and announces "Draw a rectangle that touches the porch".
  - Two presses dispatch one `floor/set-porch-outline` with the steps, announce "Arm added", keep the porch selected, and return to Select. One undo removes the arm.
  - A rectangle that does not touch announces "An arm must touch the porch" and stays armed. A refused union announces "No porch fits that rectangle" and stays armed. The cancel key ends the placement.
  - Activated from the keyboard, the button arms the tool and focuses the plan; the candidate corner starts at the middle of the porch's longest open edge; arrow keys and Enter set the two corners.
  - While the pointer moves, the feedback outline is the joined outline.
  - Retrofits in this RED: the tool order test and the tool-id reader test that #1515 retrofitted for `place-porch-steps`.
- **Implementer.** `editor/elements/porch/porch-arm-tool.ts` and `use-porch-arm-tool.ts` (new), `porch-tool-messages.ts`, `porch-editor.ts` (`secondaryTools`), `porch-inspector.tsx` or the steps list module that holds "Add steps". Reuse the two-corner input of `editor/plan/use-outline-corners.ts`.

### Cycle 20: A right-angle porch has a handle at every corner and edge, and a drag keeps its corners square

Layer: core. Serves #1569.

- **Tests.** `core/porch/porch-handles-inside-corners.test.ts` (new), on `porchHandles` and `porchResized` of #1515:
  - A rectangle has the eight handles #1515 pins. `wrapAroundPorch` has twelve: six corners and six edge midpoints. A convex outline with five corners has none.
  - Dragging the `south` edge handle of `wrapAroundPorch` 500 south moves both of its corners; every corner stays square; ids are kept.
  - Dragging the inside corner at (0, 0) moves the two attached edges, each along its own normal.
  - Dragging the outer corner at (-2000, -2000) changes the depth of both arms.
  - A step that the rules refuse gives `undefined`, with no clamp to the limit of the rules, so the drag stays at the last outline that held: an arm cannot get narrower than a pier, and an edge cannot pass the opposite edge.
  - Dragging `north-end` south to y = 0 removes the west arm: the result is a rectangle of four edges whose merged edge has the id of the first of them, counterclockwise, by `porchOutlineCarriedOver`. Dragging it back to y = 6000 from the same starting porch gives the L again.
  - No drag adds a corner.
- **Implementer.** `core/porch/porch-handles.ts`.

### Cycle 21: The handles of a right-angle porch are named and work from the keyboard

Layer: editor. Serves #1569.

- **Tests.** `editor/elements/porch/porch-handles-inside-corners.test.tsx` (new):
  - The edge proxies of `wrapAroundPorch` named "Porch 1" are, in outline order: "South edge of Porch 1" (`south`), "East edge of Porch 1" (`east-end`), "North edge 2 of Porch 1" (`south-wall`, which faces the house), "East edge 2 of Porch 1" (`west-wall`), "North edge of Porch 1" (`north-end`), and "West edge of Porch 1" (`west`). An edge that starts a roof side has the name of its row in the roof group; the other edges are named by the side they face and numbered in outline order after those names.
  - The corner proxies include "Southwest corner of Porch 1" for (-2000, -2000) and "Northeast inside corner of Porch 1" for the corner at the house, (0, 0). A corner is named by the sides its two edges face, and two corners with one name are numbered in outline order.
  - An arrow key on a focused proxy moves that handle 100 mm, Shift with an arrow 1000 mm, each as one `floor/set-porch-outline` with fitted steps.
  - A pointer drag of an edge handle coalesces into one undo step, and the handle snaps to a wall face.
  - A rectangle porch's proxy names are unchanged.
- **Implementer.** `editor/elements/porch/porch-handles.ts` (labels; share the compass naming with `porch-roof-side-names.ts`).

**Journey for Part 5** (a `test(e2e):` commit). `e2e/tests/journeys/draw-a-wrap-around-porch.spec.ts`: draw one rectangle across a corner of a house, see one porch in the plan and in 3D, add an arm from the inspector, undo twice. Add the capability to `e2e/journey-coverage.json`.

## Baselines

- Scene baselines: run the scene spec for the new test only with `--update-snapshots=all`, on its own port with a fresh `pnpm build`, then the whole scene spec without updating. Commit the fixture, the key, the capture, and the darwin PNG as `test(e2e):`. The Linux PNG comes from the `refresh-scene-baselines.yml` workflow, which the orchestrating session runs after the push; commit only the new `-linux` PNG.
- Story baselines are made on CI. Add the story in the RED of the cycle or with the fixture commit, and take the baseline from the CI run.
- No existing baseline may change. If one does, stop: a convex porch has left its old path.
- A worktree for this work must not have "scene-" in its name, because of the project filter of the scene spec.

## Review focus

1. **Convex porches are untouched.** Cycles 1, 5, 6, 7, and 8 each pin equality with today's result for the rectangle sample. The reviewer checks that the convex branch calls the same functions as before.
2. **Shared roof ids.** The bodies of one porch share a roof id, and two bodies can each have a side with the same edge id. Confirm that nothing in `core/roof/` or the roof node keys a map on roof id or on edge id across bodies (cycles 7 to 9).
3. **Paint keys.** A plane's key is `porch-roof:<porchId>:<edgeId>`. After cycle 8 one key covers every piece of a slope. On `entryBayPorch` the front slope is keyed by `front-west` and no plane is keyed by `front-east`; confirm the paint picker never offers a key with no plane.
4. **The abutment filter.** It must keep the abutment line of a rectangle porch exactly, and every part of an abutment line where the porch roof ends against another roof (cycle 8).
5. **The interim state.** Between cycle 2 and cycle 8 a roofed porch with an inside corner has no roof node. Confirm that nothing reads `porchRoof` and treats undefined as "the porch has no roof" in a way that hides the roof fields in the inspector.
6. **Tolerances.** One tolerance, `OUTLINE_TOLERANCE_MM`, for the square corner check, `maximalRectangles`, and the region outline, so a loop the rules accept always has bodies and a region the tool builds is always accepted.
7. **The Porch tool's refusals.** Cycle 16 changes a result that #1515 pinned, by the owner's ruling of 18 December 2026 (cut at the walls, stored as the wrap-around outline). The reviewer checks that the retrofit is the one test named there, that a rectangle wholly inside the house is still refused, and that no code path stores the drawn rectangle.
8. **Performance.** Measure scene derivation with a ten-corner outline (a stepped front): the number of bodies, and the time of the node against a rectangle porch. Measure one check of a roofed outline with 32 corners too. Report both in the pull request.

## Done when

- Part 1: the four samples are stored, saved, and reloaded; the rules refuse a crossing loop and an oblique inside corner; `pnpm schema:check` passes; every existing porch test passes.
- Part 2: no column, railing, beam, or apron lies on a seam; the deck is one mesh and the area counts once; the `porch-l-shaped` scene has darwin and Linux baselines and a plan story; existing baselines are unchanged.
- Part 3: equal arms get one hip to the house corner, three sides get two, an inside corner between open edges gets a valley, unequal depths give one closed surface; "Show roof" hides all of it; the two scenes have baselines.
- Part 4: the form buttons and the roof side rows edit `PorchEdge.roofEdge` in one undo step each, and a refused choice shows the rule's sentence.
- Part 5: a rectangle across a corner gives one porch in one undo step; "Add arm" joins a rectangle in one undo step; handles resize a right-angle porch from the pointer and the keyboard; the journey is in `e2e/journey-coverage.json`.
- The full chain passes: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build`, `pnpm dup`, `pnpm rgb:audit`, and `pnpm green:proof` for each GREEN.

## ADR needs

ADR-0281 covers this plan. The knowledge curation step brings it up to date when each part lands: its status, the revision number that cycle 4 takes, and any name that changed. The format spec edit of cycle 4 is explained in ADR-0281 already. If a ruling changes, ADR-0281 is revised before the cycles that depend on it start. Part 5 changes a ruling recorded in ADR-0287 on the Porch tool branch (the refusal of a rectangle that overlaps a room); when Part 5 lands, ADR-0287 gets a note that points to ADR-0281.

## Follow-ups

- A porch with a canted or rounded corner and inside corners, and a porch that rings the whole house (#1675).
- A pitch for each open edge, so arms of different depth meet the wall at one height. A follow-up for a future milestone (#1685).
- Arms of one porch with different plate heights or deck heights (#1676).
- A wrap-around porch above a one-story eave whose arm has less wall than its depth plus two reaches keeps the gap. It needs an issue when #1677 closes.
- A check that a flight does not run into another arm or another flight at an inside corner (#1678).
- A faster search for the maximal rectangles of an outline with many corners (#1703).
- The bare step where a divided rectangle ends beside an arm narrower than half its depth (#1704).
- Still to do: reword the sub-issues to match the design, which means #1565 (no seam mark), #1569 (one undo step for each arm), #1572 (no wait for #1034; arms of different pitch are out).

## Not in this plan

Curved or canted wrap-around corners, a ring, a pitch for each edge, placing columns one by one (#1331), deck and step materials (#1334), period detail on columns and railings, and handles for a convex porch that is not a rectangle.
