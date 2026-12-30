# Add Box Gutters to Porch Roofs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review` with `pnpm green:proof --commit HEAD` in the background, then `/refactor` or an empty marker commit. A cycle marked **pin** is one `test:` commit that passes at once, with no product code.

**Goal:** The eave sides of a porch roof can have box gutters, as the eaves of a house roof can (issue #1745, second stage of ADR-0291). A box gutter is a lined trough set into the top of the roof along an eave. It has a width, a depth, and a liner. It does not hang on the eave, and nothing about it shows from the ground.

**Architecture:** A porch edge stores the gutter of its eave (`PorchEdge.gutter`). The roof edge that the core derives from a porch edge takes the gutter when the porch edge is open and the kind is `eave`, and from there the house roof code (trough, sides, end faces, miter, joined-roof rule, plan line, 3D lining) runs unchanged. Four things are new: the stored field and its schema revision, the merge of the gutter parts of all bodies of a porch roof into one scene node, a paint surface of the porch for the lining, and a command that sets the gutters of roof sides. The porch inspector shows the "Gutters" group of the roof inspector through one shared component.

**Tech Stack:** TypeScript, Vitest, Three.js (engine only), React (inspector), JSON Schema generation (`pnpm schema:generate`), Playwright (scene and story baselines, one journey), Storybook.

**Design:** `docs/knowledge/decisions/ADR-0307-a-porch-edge-stores-the-box-gutter-of-its-eave-and-the-porch-owns-the-lining-finish.md`. Read it first; "decision N" below means its numbered decisions. `docs/knowledge/decisions/ADR-0291-a-box-gutter-is-a-lined-trough-set-into-the-top-of-a-roof-along-an-eave-edge.md` describes the gutter of a house roof.

## Global Constraints

- A porch with no gutter gives the same document, the same scene nodes, and the same meshes as before. No baseline of an existing porch scene moves through the cycles.
- Reuse the house roof gutter code. No cycle copies trough geometry, lining meshes, or inspector fields into porch files.
- `core/` imports no React and no Three.js; `engine/` is the only Three.js importer; all changes go through `dispatch(command)`.
- **Schema revision.** Cycle 1 raises `CURRENT_SCHEMA_REVISION` from 6 to the next free number, which is 7 on this branch. Another branch can take 7 first. The number is named only in: `core/model/factories.ts` (the constant and one comment sentence), the new folder `schema/19/revision-7/`, one sentence of `schema/README.md`, one title and one literal in `tests/format/schema-drift.test.ts`, one constant in the new codec test, the Porch entry of the format spec, and decision 8 and one consequence of ADR-0307. Commit subjects and other test names say "a new schema revision". After a rebase onto a `main` that has taken the number: raise the constant, delete this branch's folder, run `pnpm schema:generate`, and correct the places above.
- Never edit a published schema folder (`schema/19/revision-1` to `revision-6`, and the older versions).
- ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers.
- No em-dashes in new text; US spelling; no names of other planner products; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no milestone tags, no trailers, no AI mentions. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Lane rules: commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand; never run `git stash`; node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`); no push and no GitHub writes.
- `refactor:` commits never edit test bodies. A test fix from review lands as `test:`.
- A new registered command needs its sample and its place in the registered-type list in the same RED step. A new rule name needs its rule-breaking sample in the same RED step.
- ADR number: only ADR-0307. If a second record seems needed, stop and report.

## Names used by several cycles

Product code (public signatures; the cycle that adds each one is named):

```ts
// core/model/porch.ts (cycle 1)
export interface PorchEdge {
  id: string
  start: Point
  kind: PorchEdgeKind
  roofEdge?: RoofEdgeKind
  /** The box gutter of the eave over this edge. Read only on the first edge of an eave side. */
  gutter?: BoxGutter
}

// core/porch/create-porch.ts (cycle 1)
export interface NewPorchEdge {
  start: Point
  kind?: PorchEdgeKind
  roofEdge?: RoofEdgeKind
  gutter?: BoxGutter
  id?: string
}

// core/porch/porch-roof.ts (cycle 2)
/** Whether the edge can have a gutter: it is `open` and its roof edge kind is `eave`. The one test
 *  that cycles 2, 6, and 7 share. An attached edge that stores `roofEdge: 'eave'` fails it. */
export function isOpenEave(edge: PorchEdge):
  | boolean

  // core/model/paint.ts (cycle 3): one more member of SurfaceRef
  | { kind: 'porch-gutter'; porchId: string } // key `porch-gutter:<porchId>`

// core/porch/porch-gutters.ts (new file; cycle 6 unless noted)
/** The eave sides of the porch roof as roof edges: the id and the start of the first edge of each
 *  side, kind `eave`, and the gutter of that first edge. The sides depend on the outline only, so a
 *  porch whose roof is off has the sides that it has with a roof. */
export function porchGutterSides(porch: Porch): RoofEdge[]
/** The porch with the gutter of each named side written to every edge of that side; `null` removes it. */
export function porchWithGutters(
  porch: Porch,
  gutters: Readonly<Record<string, RoofGutter | null>>,
): Porch
/** The outline without the gutter of each edge that fails `isOpenEave`. (cycle 7) */
export function withoutStrayPorchGutters(outline: readonly PorchEdge[]): PorchEdge[]
/** How the gutters of the porch fit its overhang, as `roofGutterFit` says for a roof. (cycle 9) */
export function porchGutterFit(porch: Porch): RoofGutterFit

// core/commands/handlers/porch-commands.ts (cycle 6)
export const SET_PORCH_ROOF_GUTTERS = 'floor/set-porch-roof-gutters'
export interface SetPorchRoofGuttersParams {
  floorId: string
  porchId: string
  /** By the id of a roof side (the id of its first edge): a gutter sets or replaces, `null` removes. */
  gutters: Record<string, RoofGutter | null>
}
export function setPorchRoofGutters(
  floorId: string,
  porchId: string,
  gutters: Record<string, RoofGutter | null>,
): CommandOf<PorchCommands, typeof SET_PORCH_ROOF_GUTTERS> // description 'Set porch gutters'
```

Existing code that the tests call, unchanged in signature: `porchRoofEdge(edge: PorchEdge): RoofEdge`, `porchRoofBodies(porch: Porch): Roof[]`, `porchRoofSides(porch: Porch): PorchRoofSide[]` (`{ edgeIds, kind }`; it lists open edges only, and for a porch with no roof it divides nothing, so every open edge is a side of its own), `DEFAULT_PORCH_ROOF` (`core/porch/porch-parameters.ts`), `checkedPorch(porch: Porch): Porch`, `mergedPorchRoof(bodies: readonly PorchBodyNode[]): RoofSceneNode | undefined`, `porchRoofNode(porch: Porch, floor: Floor)`, `porchRoofPrimitives(node, context)` in `core/scene/porch-plan-lines.ts`, `buildPorchCover(node: PorchSceneNode, materials: MaterialProvider, paint: Project['paint']): THREE.Group`, `buildRoofGutters(node: RoofSceneNode, materials: MaterialProvider): THREE.Group`, `surfaceKey(ref)`, `isPorchPaintKey(key, porchId)`, `setPorchOutline(floorId, porchId, outline)`, `setPorchRoofForm(floorId, porchId, change)`, `setPorchParameters(floorId, porchId, parameters)`, `removePorch(floorId, porchId)`, `porchResized(porch, handle, point): PorchEdge[] | undefined`, `porchOutlineCarriedOver(previous, corners): PorchEdge[]`, `withAttachedEdges(edges, walls): PorchEdge[]`, `boxGutterPresetFor(period)`, `roofGutterFit(roof): RoofGutterFit` (`'none' | 'no-overhang' | 'narrowed' | 'fits'`).

Test support that the first cycle creates and the later cycles reuse, `core/porch/porch-gutter-samples-test-support.ts`:

```ts
/** A gutter that fits the 300 mm overhang of every sample porch. */
export const PORCH_GUTTER: RoofGutter = { kind: 'box', width: 150, depth: 100, liner: 'terne' }
/** The porch with a gutter on each named edge; the other edges stay as they are. */
export function withPorchGutters(porch: Porch, gutters: Readonly<Record<string, RoofGutter>>): Porch
```

Sample porches that exist: `samplePorch()` (`core/porch/porch-samples-test-support.ts`: 6000 by 2400, edges `south`, `east`, `north` (attached), `west`, plate 2700, pitch 0.25, overhang 300); `wrapAroundPorch()` and `entryBayPorch()` (`core/porch/porch-inside-corner-samples-test-support.ts`: plate 2400, pitch 0.25, overhang 300; the wrap-around has the eave sides `south`, `east-end`, `north-end`, `west`; in the entry-bay porch `front-west` and `front-east` are one roof side with the id `front-west`); `mansardPorch()` (`editor/elements/porch/porch-mansard-test-support.ts`); `mainRoof()`, `joinedSamplePorch()`, `wallHeightPorch()` (`core/roof/joined-roof-samples-test-support.ts`); `straightPorch(west, east)` and `withoutPlateHeight(porch)` (`core/roof/porch-run-on-test-support.ts`); `roofOfAlonePorch(porch)` and `roofOfPorchBeside(roofs, porch)` (`core/scene/porch-roof-node-test-support.ts`); `projectOf`, `withChanged`, `roofNodesTwice`, `roofNodeOfId` (`core/scene/porch-reuse-test-support.ts`); `HOUSE_GUTTER`, `expectTroughFloor`, `expectLining`, `endAt`, `edgeIdsOf` (`core/roof/roof-gutter-samples-test-support.ts`).

## Probe results this plan relies on (2026-12-24)

A throwaway patch (not committed) made `porchRoofEdge` copy the gutter of an eave edge, and a throwaway test read the scene nodes. Gutter 150 by 100, terne, unless noted. Heights are above the host floor.

| Case                                                                                                                                                                | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `samplePorch`, gutters on `south`, `east`, `west`                                                                                                                   | One body. 3 floors at 2525 (eave line 2625), mitered at the two hips: the south floor is (-300,-300), (6300,-300), (6150,-150), (-150,-150). 6 sides (front 2525 to 2625, back 2525 to 2662.5). 2 ends at the wall (y = 2400), `atRake` false. 3 `gutter` lines. Liners for the 3 edges.                                                                                                                                                                                                                                                   |
| `samplePorch`, gutter on `south` only                                                                                                                               | 1 floor, 2 sides, 2 ends on the hip lines.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `samplePorch`, `east` and `west` as gables, gutter on `south`                                                                                                       | The trough runs rake to rake (x from -300 to 6300). 2 ends, `atRake` true.                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Mansard sample porch (pitch 3, overhang 60, break at 600 with 0.25 above)                                                                                           | Trough narrowed to 60. Floors at 2420, front sides 2420 to 2520, back sides 2420 to 2700, ends at the wall.                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `wrapAroundPorch` alone, gutters on all four eave sides (2 bodies)                                                                                                  | The joined pass cuts the troughs with no overlap and puts no end between the two parts of the west trough, which meet at y = 0. Ends only at the house wall. The merged gutter line of `west` is already one: (-2150,-2150) to (-2150,6150). **The merged node holds the parts of body 0 only.**                                                                                                                                                                                                                                           |
| `wrapAroundPorch` alone, gutter on `south` only                                                                                                                     | The second body has no parts. 2 ends on the hip lines.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `entryBayPorch`, gutters on the front and the bay sides                                                                                                             | The front trough is cut where the bay body covers it. Small triangles form the valley miter at the two inside corners. No end at an inside corner. **The merged node holds the parts of body 0 only.** Body 0 is the long rectangle, and it holds both parts of the front under the edge id `front-west`: front sides from x = -300 to 2700 and from x = 5300 to 8300 at y = -2300. The floors, the front side, and the back side of `bay-west`, `bay-front`, and `bay-east` come from body 1, so they are the parts that the merge drops. |
| `wrapAroundPorch` beside the hip `mainRoof()` (4 bodies, 2 run on)                                                                                                  | A run-on body has no parts. The `east-end` trough stops at y = -400 and the `north-end` trough at x = -400 (the house eave line), each with an end face.                                                                                                                                                                                                                                                                                                                                                                                   |
| `wallHeightPorch` (plate 2700) beside `mainRoof()`, with and without a house gutter                                                                                 | The east and west troughs stop on the slanted line where the house plane cuts them, with closed ends. Floors at other heights than the house floors are not "like", so both are closed.                                                                                                                                                                                                                                                                                                                                                    |
| `withoutPlateHeight(straightPorch(4000, 10000))` with roof pitch 0.5 and overhang 400, the same gutter on `south`, `east`, `west` and on every eave of `mainRoof()` | Porch floors and house floors both at 2400. The porch has **0 ends** and the house has **0 ends**: the troughs run into each other. Porch west floor: (3600,-2400), (3750,-2250), (3750,-400), (3600,-400), plus the triangle (3750,-400), (3750,-250), (3600,-400). With a plain `mainRoof()`: the porch has 2 ends and the house none. With a porch gutter 200 wide against 150 on the house: 2 ends on the porch and 2 on the house.                                                                                                    |
| Any porch                                                                                                                                                           | The node's `gutterSurface` is `{ kind: 'roof-gutter', roofId: <porch id> }`, a key of a house roof.                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `entryBayPorch` with and without its roof, no gutter                                                                                                                | `porchRoofSides` with the roof: six sides, one of them `[front-west, front-east]`. With the roof off: seven sides, `front-west` and `front-east` apart. With `roof: DEFAULT_PORCH_ROOF` in place of the missing roof: the six sides again. For `samplePorch` the sides are the same with and without the roof. `checkedPorch` accepts the porch with its roof off and `front-east` as a `gable`, and refuses that outline with the roof on (`porch/roof-side-kind`).                                                                       |
| `samplePorch`, the attached `north` with `roofEdge: 'eave'` and a gutter                                                                                            | `checkedPorch` accepts it. **The node has a trough along the house wall**: a floor at 2525 between y = 2550 and y = 2700. `porchRoofSides` does not list `north`. `samplePorch({ steps: [] })` is also accepted with `south` or `east` as `attached`, with and without `roofEdge: 'eave'`; with the flight on `south` it is refused (`porch/steps-open-edge`).                                                                                                                                                                             |

Read from the code, not run: `sameRoofEdge` in `core/scene/overlapping-roof-bodies.ts` compares the gutter of each edge, so a house roof node beside a porch is derived again when a porch gutter changes. `floorLinePositions` in `engine/scene/roof-gutter-drawn-lines.ts` draws no line where two floors of one edge id meet, so the two floor parts of one trough show no seam; an upright line would show where two sides of one trough meet, which is why cycle 4 joins sides. `withAttachedEdges`, `porchResized`, and `porchOutlineCarriedOver` spread the old edge, so a gutter travels with its edge and is copied to both parts of a split edge; `withDefaultKindsWhereChanged` rebuilds an edge that changed between open and attached from three fields, so that edge loses its gutter and its stored roof edge kind. Only the drags of the porch tool and the inspector pass through it. A file, or any other sender of an outline, can store an attached edge with `roofEdge: 'eave'` and a gutter, and `startingPorch` stores a `roofEdge` on every edge when the preset has a roof, so the explicit kind is common. No porch rule refuses an attached edge with the kind `eave`.

## Review Focus

1. A porch with no gutter is untouched: no new key in its document, the same node objects, the same meshes.
2. The first edge of a roof side gives the side its gutter, and the command writes the gutter to every edge of the side (decision 3). No rule refuses a later edge that differs. The sides are those of the outline, also while the roof is off: on `entryBayPorch()` with no roof, `front-east` is still no side of its own.
3. A gutter is stray on every edge that fails `isOpenEave`, an attached edge that stores `roofEdge: 'eave'` included. It is never drawn. It is dropped by a command, in the same undo step as the change that made it stray, and never by a reader. A porch whose roof is off keeps its gutters (decision 4).
4. The merged node of a porch with several bodies holds each gutter part once, joins the sides of one straight trough, and has the liner of every side (decision 5).
5. The `porch-gutter` finish goes with the porch on every removal path: the remove command and the outline-edit delete path (`floorOutlineEdit('porches', isPorchPaintKey)`).
6. The roof inspector's gutter tests pass unedited after the shared group is extracted, and no story baseline of the roof inspector moves.
7. Only one schema folder is new, and no published folder differs.

---

## Part A: the stored gutter and the derived roof (core)

### Task 1: A porch edge keeps its box gutter in a document

- **Kind:** tdd.
- **Behavior:** decisions 1 and 8. A porch edge may hold a `gutter` (`BoxGutter`). The document keeps it through an encode and a decode, written at the new schema revision. An edge without a gutter writes no `gutter` key. The schema refuses in a porch gutter what it refuses in a roof gutter.
- **Test files:** new `core/format/codec/encode-document-porch-gutter.test.ts` (model: `core/format/codec/encode-document-porch-roof-profile.test.ts` and `encode-document-roof-gutter.test.ts`, with `failureKindOf`, `valueOf`, `writtenDocument` from `tests/format/schema-revision-test-support`); new test support `core/porch/porch-gutter-samples-test-support.ts` (see "Names used by several cycles").
- **Public signatures:** `PorchEdge.gutter?: BoxGutter`; `NewPorchEdge.gutter?: BoxGutter`; `createPorch` keeps the gutter of an edge it is given; `CURRENT_SCHEMA_REVISION`.
- **RED cases:**
  1. `samplePorch()` with `PORCH_GUTTER` on `south` survives `decodeDocument(encodeDocument(project).bytes)`: the outline is strictly equal. `CURRENT_SCHEMA_REVISION` is at least `REVISION_WITH_THE_PORCH_GUTTER` (the one constant, 7), and the written `meta.schemaRevision` equals `CURRENT_SCHEMA_REVISION`.
  2. The written document has a `gutter` key on the `south` edge only, and a porch with no gutter writes none.
  3. `createPorch` with a gutter on one `NewPorchEdge` keeps it on that edge and adds no key to the others.
  4. The written document passes the strict schema (`failureKindOf` is undefined).
  5. Refused with `format-rules`, one case each: an unknown key in the gutter; no `width`; no `depth`; no `liner`; no `kind`; a `kind` other than `box`; a `width` of 0; a negative `depth`; a liner that the registry lacks; a `gutter` key on the porch itself; a `gutter` key on the porch `roof`.
- **Sweeps and fixtures in the same RED step:** `tests/format/schema-drift.test.ts`: the test "is revision 6 while the version is 19" becomes revision 7 in its title and its literal.
- **Implementer may touch:** `core/model/porch.ts`, `core/porch/create-porch.ts`, `core/model/factories.ts` (the constant and the comment sentence "Revision 7 adds the optional PorchEdge.gutter field."), `schema/README.md` (one sentence for the new revision), and the files that `pnpm schema:generate` writes: the new `schema/19/revision-7/vernacular.schema.json`, `core/model/known-keys.json`, `core/format/generated/current-schema-validator.js`, `core/format/generated/tolerant-schema-validator.js`. `core/index.ts` only if a type export is missing.
- **GREEN approach:** add the optional field to `PorchEdge` with the `BoxGutter` type of `core/model/roof.ts`, so the generated schema uses one definition for both. Copy the gutter in `createPorchEdge` as `roofEdge` is copied. Raise the revision, run `pnpm schema:generate`, then `pnpm schema:check`. No migration.
- **Commit subjects:** `test: pin that a porch edge keeps its box gutter in a document under a new schema revision`; `feat: store a box gutter on a porch edge under a new schema revision`.
- **After BLUE, one `docs:` commit:** the Porch entry of `docs/specs/2026-06-10-vernacular-floor-plan-format.md` gains the `gutter` of an edge, and the paragraph on tolerant reading gains the porch case (humanizer pass). Subject: `docs: describe the box gutter of a porch edge in the format specification`.
- [ ] RED, GREEN, BLUE, spec commit

### Task 2: The roof of a porch carries the gutters of its eave edges

- **Kind:** tdd.
- **Behavior:** decisions 2, 3 (reading), and 4 (reading). The roof edge derived from a porch edge has the gutter of that edge when the porch edge is open and the kind is `eave`, and no gutter otherwise. The first edge of a roof side gives the side its gutter. The scene node of a porch with one body then has the trough parts, liners, and gutter lines that a house roof has. The size rules of a house gutter refuse a porch.
- **Test files:** new `core/porch/porch-roof-gutter.test.ts` (edges, bodies, rules); new `core/scene/porch-roof-node-gutters.test.ts` (node parts, through `roofOfAlonePorch`).
- **Public signatures:** `porchRoofEdge(edge: PorchEdge): RoofEdge`; `isOpenEave(edge: PorchEdge): boolean`; `porchRoofBodies(porch: Porch): Roof[]`; `checkedPorch(porch: Porch): Porch`; `RoofSceneNode` fields `gutters: RoofGutterParts` (`floors`, `sides`, `ends`), `gutterLiners`, `lines`.
- **RED cases** (numbers from the probe table):
  1. `porchRoofEdge` of an open edge with a gutter is `{ id, start, kind: 'eave', gutter }`. With `roofEdge: 'gable'` it has no `gutter` key. An attached edge with a gutter gives an `abutting` edge with no `gutter` key. An attached edge with `roofEdge: 'eave'` and a gutter gives an `eave` edge with no `gutter` key, and the node of `samplePorch()` with such a `north` edge has no gutter parts.
  2. `porchRoofBodies` of `samplePorch()` with gutters on `south`, `east`, `west`: one body whose three eave edges hold the gutter and whose `north` edge holds none.
  3. Its node: 3 floors at 2525; the south floor has the four corners of the table; 6 sides with the heights of the table; 2 ends that are not at a rake; `gutterLiners` names the three edges; 3 lines of kind `gutter`.
  4. Gutter on `south` only: 1 floor, 2 sides, 2 ends.
  5. `east` and `west` as gables: the south trough runs from x = -300 to 6300, and both ends are at a rake.
  6. The mansard sample porch: floors at 2420, the trough 60 wide.
  7. A porch with no roof and gutters on its edges has no bodies and no roof node.
  8. `entryBayPorch()` with a gutter on `front-west` only: the eave over `front-west` and `front-east` has it. With a gutter on `front-east` only: no body edge has a gutter.
  9. Both windings: the node of case 3 is the same for the porch stored clockwise (`clockwiseForm`).
  10. `checkedPorch` refuses a gutter 601 wide with the rule `roof/gutter-width` and a gutter 200 deep with `roof/gutter-depth`. A gutter 601 wide on a `gable` side, on an attached edge, or on an attached edge with `roofEdge: 'eave'` is not refused, because it is not read.
- **Sweeps and fixtures in the same RED step:** none. Check with `grep -rn "porchRoofEdge" core --include="*.test.ts"` that no existing test compares a derived edge of a porch that has a gutter.
- **Implementer may touch:** `core/porch/porch-roof.ts`; `core/porch/porch-roof-bodies.ts` only if a derived edge of a later edge of a side would otherwise take a gutter.
- **GREEN approach:** in `porchRoofEdge`, add the `gutter` key when the edge is `open`, its derived kind is `eave`, and it has a gutter. The first two conditions are the exported `isOpenEave`, which cycles 6 and 7 reuse. The derived kind alone is not enough: an attached edge can store `roofEdge: 'eave'`, and its gutter would be drawn along the house wall with no inspector row and no command to remove it. `dividedRoof` already builds each side from `porchRoofEdge` of the first edge of the side, and `checkedPorch` already runs `checkedRoof` on every body.
- **Commit subjects:** `test: pin that the roof of a porch carries the box gutters of its eave edges`; `feat: carry the box gutter of a porch edge onto the eave of its roof`.
- [ ] RED, GREEN, BLUE

### Task 3: The gutter lining of a porch is a paint surface of the porch

- **Kind:** tdd.
- **Behavior:** decision 6. `SurfaceRef` has the kind `porch-gutter` with a `porchId`, keyed `porch-gutter:<porchId>`. The roof node of a porch points its lining at that surface. The key has no pattern family, belongs to the porch, and goes when the porch is removed.
- **Test files:** new `core/model/porch-gutter-key.test.ts` (model: `core/model/roof-gutter-key.test.ts`); new cases in `core/scene/porch-roof-node-gutters.test.ts`.
- **Public signatures:** `SurfaceRef` member `{ kind: 'porch-gutter'; porchId: string }`; `surfaceKey(ref)`; `surfaceKeyOwnerId(key)`; `patternFamilyFor(ref)`; `isPorchPaintKey(key, porchId)`; `RoofSceneNode.gutterSurface`.
- **RED cases:**
  1. `surfaceKey({ kind: 'porch-gutter', porchId: 'p1' })` is `porch-gutter:p1`. It differs from the `porch-roof`, `porch-roof-deck`, and `porch-ceiling` keys of the same porch and from the key of another porch.
  2. `surfaceKeyOwnerId` gives the porch id; `isPorchPaintKey('porch-gutter:p1', 'p1')` is true and false for another porch; `isRoofPaintKey` is false.
  3. `patternFamilyFor` gives none. No case here pins what `wholeSurfaceOf` does with the new kind: item 1 of "After the cycles" maps it to the whole porch roof, as `roof-gutter` maps to the whole roof, and a test that pins the reference as unchanged would have to be undone there.
  4. The roof node of a porch has `gutterSurface` equal to `{ kind: 'porch-gutter', porchId }`: for `samplePorch()` with gutters, for `wrapAroundPorch()` with gutters, and for a porch with no gutter.
  5. `removePorch` on a project with a paint entry under `porch-gutter:<id>` removes the entry, and undo restores it.
- **Sweeps and fixtures in the same RED step:** add the new kind to the reference lists of `core/model/paint.test.ts` (the key table, beside `the deck of a porch roof`), `core/registries/surface-patterns.test.ts` (`otherKinds`), `core/paint/porch-paint-keys.test.ts`, `core/commands/handlers/remove-porch.test.ts`, and `core/commands/handlers/element-remove-parity.test.ts`. Read `core/scene/porch-roof-node-mansard-surfaces.test.ts` and extend it if it lists every surface of the node.
- **Implementer may touch:** `core/model/paint.ts` (the union and `porchSurfaceKeyParts`), `core/paint/porch-paint-keys.ts` (`PORCH_KEY_KINDS`), `core/scene/porch-roof-node.ts` (`acceptedPorchRoofNode` sets `gutterSurface`), `core/scene/roof-scene-node.ts` (the JSDoc of `gutterSurface` only).
- **GREEN approach:** one union member, one `case`, one entry in `PORCH_KEY_KINDS` (the `satisfies` clause there fails the typecheck until it is added), and the override in `acceptedPorchRoofNode` beside `trimSurface`.
- **Commit subjects:** `test: pin the gutter lining of a porch as a paint surface of its own`; `feat: give the gutter lining of a porch its own paint surface`.
- [ ] RED, GREEN, BLUE

### Task 4: The roof node of a porch with several bodies has the gutters of all of them

- **Kind:** tdd.
- **Behavior:** decision 5. `mergedPorchRoof` gathers the floors, sides, and ends of every body and the liner of every guttered side. Two sides of the same edge and the same kind that lie end to end on one line with the same bottom and top become one side. A porch with one body gives the parts of that body unchanged.
- **Test file:** new `core/scene/porch-roof-node-gutters-of-all-bodies.test.ts` (through `roofOfAlonePorch`).
- **Public signatures:** `mergedPorchRoof(bodies: readonly PorchBodyNode[]): RoofSceneNode | undefined`; `RoofGutterSide { roofId, edgeId, kind: 'front' | 'back', from, to, bottom, top }`; `RoofGutterFloor { roofId, edgeId, height, corners }`; `RoofGutterEnd { roofId, edgeId, atRake, corners }`.
- **RED cases:**
  1. `wrapAroundPorch()` with `PORCH_GUTTER` on `south`, `east-end`, `north-end`, `west`: the node has floors for all four edge ids. The floors of `west` together reach from y = -2300 to y = 6300 (two parts that meet at y = 0).
  2. The same node has exactly one front side for `west`, from (-2300,-2300) to (-2300,6300) in either direction, and exactly one back side for `west`. No side of `west` ends at y = 0.
  3. Every end of that node lies on a house wall line (y = 0 for `east-end`, x = 0 for `north-end`). No end lies in the middle of the `west` or the `south` trough.
  4. `gutterLiners` has the liner of each of the four sides. With copper on `south` and terne on the others, each side keeps its own.
  5. `entryBayPorch()` with gutters on `front-west`, `bay-west`, `bay-front`, `bay-east`: no end at an inside corner ((3000,-2000) and (5000,-2000) with the overhang applied); floors, one front side, and one back side for each of `bay-west`, `bay-front`, and `bay-east`, which come from the second body, and their liners; the two front sides of `front-west`, x = -300 to 2700 and x = 5300 to 8300, stay two, because the bay lies between them. Both parts of the front come from the first body, so they are present before GREEN and only the bay parts prove the merge.
  6. No part twice: no two floors of the node have the same corners, and no two sides the same ends and kind.
  7. `samplePorch()` with gutters: `gutters` and `gutterLiners` equal those of its single body.
  8. `wrapAroundPorch()` with a gutter on `south` only: floors and sides of `south` only.
- **Sweeps and fixtures in the same RED step:** none.
- **Implementer may touch:** `core/scene/merged-porch-roof.ts`; a new `core/scene/merged-porch-gutters.ts` if the file or a function would pass the ESLint limits; may reuse `joinedInPairs` (`core/roof/joined-in-pairs.ts`) and `joinedCollinearLines` (`core/roof/roof-line-segments.ts`).
- **GREEN approach:** concatenate the parts of the base bodies (a run-on body has none), join sides pairwise, and spread the `gutterLiners` of every body. Node reuse is by the porch object, so the merge need not keep the identity of the parts.
- **Commit subjects:** `test: pin that a porch roof of several bodies shows the gutters of all of them`; `feat: gather the gutters of every body of a porch roof into its scene node`.
- [ ] RED, GREEN, BLUE

### Task 5: Porch gutters beside house roofs, and in the plan

- **Kind:** pin. One test file, one `test:` commit that passes at once, no product code. If a case fails, stop and report: the cycle becomes tdd with its own design note.
- **Behavior:** the joined-roof rule of ADR-0291 and the plan drawing of a roof already apply to a porch roof once tasks 2 and 4 are in.
- **Test file:** new `core/scene/porch-roof-gutters-among-roofs.test.ts`.
- **Cases** (numbers from the probe table):
  1. Like troughs: `withoutPlateHeight(straightPorch(4000, 10000))` with roof `{ pitch: 0.5, overhang: 400 }` and `PORCH_GUTTER` on `south`, `east`, `west`, beside `mainRoof()` with `PORCH_GUTTER` on every eave. The porch node has no ends and the house node has no ends.
  2. Unlike troughs: the same with a porch gutter 200 wide. The porch node has 2 ends and the house node has 2.
  3. A plain house roof: the porch node has 2 ends and the house node has no gutter parts.
  4. A porch that runs on: `wrapAroundPorch()` with gutters beside `mainRoof()`. The `east-end` trough stops at y = -400 and the `north-end` trough at x = -400, each with an end.
  5. The plan of the host floor (`porchRoofPrimitives`) has one dashed light hidden line along the back of each trough of `samplePorch()` with gutters: for `south`, from (-150,-150) to (6150,-150). The plan of the floor above fills each trough floor.
  6. Reuse: with `roofNodesTwice` and `withChanged`, a change of the porch gutter width gives a new house roof node where the troughs meet, and an unrelated change of the porch (its deck drop) keeps the house roof node.
- **Commit subject:** `test: pin how porch gutters meet house roofs and how the plan draws them`.
- [ ] Pin commit

## Part B: the commands (core)

### Task 6: One command sets the gutters of roof sides

- **Kind:** tdd.
- **Behavior:** decision 7. `setPorchRoofGutters(floorId, porchId, gutters)` sets, replaces, and removes the gutters of roof sides in one undo step. A side is named by the id of its first edge. The gutter goes to every edge of the side. The sides are those that the outline gives with a roof, also while the roof of the porch is off.
- **Test files:** new `core/commands/handlers/set-porch-roof-gutters.test.ts` (model: `set-roof-edge-gutters.test.ts`, with `porchDispatcher`, `projectWithPorches`, `groundPorches`, `refusalOf` from `porch-commands-test-support.ts`); new `core/porch/porch-gutters.test.ts` for `porchGutterSides` and `porchWithGutters`.
- **Public signatures:** `SET_PORCH_ROOF_GUTTERS`, `SetPorchRoofGuttersParams`, `setPorchRoofGutters`, `porchGutterSides`, `porchWithGutters` (see "Names used by several cycles"), all exported from `core/index.ts`. New rule names: `porch/roof-gutters-empty` ("A set-porch-roof-gutters command needs a roof side") and `porch/no-such-roof-side` ("Porch <id> has no roof side <id>"). A side that is not an eave is refused with the existing `roof/gutter-on-eave` ("Only an eave can have a gutter").
- **RED cases:**
  1. A gutter on `south` of the sample porch is stored on that edge. The history has one step with the description `Set porch gutters`. Undo removes the gutter, and redo sets it again.
  2. Three sides in one command are one undo step.
  3. A second command with another width replaces the gutter. `null` removes it. A side that the record does not name keeps its gutter.
  4. `entryBayPorch()`: a gutter for `front-west` is stored on `front-west` and on `front-east`. `null` for `front-west` removes both.
  5. Refused, with nothing stored and no undo step: an empty record (`porch/roof-gutters-empty`); `front-east`, which is no first edge (`porch/no-such-roof-side`); the attached `north` (`porch/no-such-roof-side`); an unknown id (`porch/no-such-roof-side`); a gutter for a `gable` side (`roof/gutter-on-eave`); a porch id that the floor lacks (`porch/not-on-floor`); a gutter 601 wide (`roof/gutter-width`); a gutter 200 deep (`roof/gutter-depth`).
  6. `null` for a `gable` side is accepted and changes nothing else.
  7. A porch whose roof is off keeps its roof sides: a gutter for `south` is stored, the porch has no roof node, and the troughs show once `setPorchParameters` brings the roof back. A gutter 601 wide is refused there too, with `roof/gutter-width`, although the porch has no roof body for the roof rules to check. `entryBayPorch()` with its roof off: a gutter for `front-west` is stored on `front-west` and `front-east`, `null` removes both, and `front-east` is refused with `porch/no-such-roof-side`. With the roof off and `front-east` stored as a `gable` (the rule `porch/roof-side-kind` does not hold a porch with no roof), a gutter for `front-west` is stored on `front-west` alone.
  8. A stray gutter that the stored porch has on a `gable` edge, or on an attached edge that stores `roofEdge: 'eave'`, is gone after any accepted gutter command on that porch.
  9. A saved finish under `porch-gutter:<id>` stays when the last gutter is removed.
  10. `porchGutterSides`: for the sample porch, three edges with the ids `south`, `east`, `west`, kind `eave`, each with its gutter or none; a `gable` side is left out; `entryBayPorch()` gives one edge for `front-west` and none for `front-east`; an attached edge that stores `roofEdge: 'eave'` is left out; a porch whose roof is off gives the same sides as with its roof, compared on the sample porch and on `entryBayPorch()` (the sample porch alone cannot fail here, because it has no side of two edges).
  11. `porchWithGutters`: writes each named side to all its edges, removes with `null`, and returns the other edges as the same objects. On `entryBayPorch()` with its roof off, `front-west` still writes to `front-west` and `front-east`.
- **Sweeps and fixtures in the same RED step:** `core/commands/testing/floor-command-samples.ts` gains the sample `[porches.SET_PORCH_ROOF_GUTTERS]` (a gutter on the south side of `ids.mainPorch`, edge id `porch-edge-south`); `core/commands/project-command-map-roofs-and-porches.test.ts` gains the type in the registered porch list and the entry in its `Returned` interface; `core/commands/testing/porch-rule-samples.ts` gains one entry for each of the two new rule names; `core/model/rule-breaks-of-each-rule.test.ts` gains both names in `CANNOT_BE_STORED` (reasons: "judges the gutters that a command sets" and "judges the roof side that a command names").
- **Implementer may touch:** new `core/porch/porch-gutters.ts`, `core/commands/handlers/porch-commands.ts` (constant, params, creator, the `PorchCommands` entry), `core/commands/handlers/porch-command-handlers.ts` (handler and registration), `core/model/rejection.ts` (two rule names), `core/roof/roof-rules.ts` (to export the size check of one gutter, `checkGutterSize`, and nothing else), `core/index.ts` (exports).
- **GREEN approach:** `porchGutterSides`, `porchWithGutters`, and the handler read the sides from one private helper in `core/porch/porch-gutters.ts` that returns `porchRoofSides({ ...porch, roof: porch.roof ?? DEFAULT_PORCH_ROOF })`, because the sides depend on the outline only and `porchRoofSides` divides nothing when the roof is off. None of them calls `porchRoofSides(porch)` directly. The handler requires the porch on the floor and a record that is not empty, checks each key against those sides, refuses a gutter for a side that is no eave, checks the size of each gutter it is given with the size check of `core/roof/roof-rules.ts` (so a porch whose roof is off stores nothing that its roof would refuse), writes with `porchWithGutters`, then drops the gutter of every edge that fails `isOpenEave` (a private helper here; task 7 makes it the exported `withoutStrayPorchGutters`), and passes the result through `checkedPorch` inside `replacePorchOnFloor`. The stray gutters go after the write, so that a later edge of a side that is no eave does not keep the gutter that the write just gave it. It does not touch `paint`.
- **Commit subjects:** `test: pin a command that sets the box gutters of porch roof sides in one undo step`; `feat: add a command that sets, replaces, and removes the box gutters of porch roof sides`.
- [ ] RED, GREEN, BLUE

### Task 7: An edge that stops being an eave loses its gutter

- **Kind:** tdd.
- **Behavior:** decision 4. The outline command and the roof form command store no gutter on an edge that is not open or whose roof edge kind is not `eave`. One undo restores the kind and the gutter together. The parameters command keeps gutters, also when it turns the roof off.
- **Test file:** new `core/commands/handlers/porch-edge-kind-drops-gutter.test.ts` (model: `roof-edge-kind-drops-gutter.test.ts`).
- **Public signatures:** `withoutStrayPorchGutters(outline: readonly PorchEdge[]): PorchEdge[]`; `setPorchOutline`, `setPorchOutlineAndSteps`, `setPorchRoofForm`, `setPorchParameters` unchanged.
- **RED cases:**
  1. `setPorchOutline` with an outline whose `east` edge has `roofEdge: 'gable'` and still holds its gutter: the stored `east` has no `gutter` key, and `south` keeps its own. One undo restores `east` as an eave with its gutter.
  2. The same through `setPorchOutlineAndSteps`.
  3. `setPorchRoofForm` to a gable form whose outline still holds the gutters: the gable ends lose theirs and the eave sides keep theirs, in one undo step.
  4. An outline in which `south` became `attached` and still holds a gutter is stored without it, on `samplePorch({ steps: [] })` (an attached edge cannot hold the flight of the sample). Two cases: `south` stores `roofEdge: 'eave'` explicitly, and `south` stores no `roofEdge`. In the first the stored edge keeps its `roofEdge`, loses its `gutter`, and the roof node has no trough along it.
  5. `setPorchParameters` that removes `roof` keeps every gutter in the stored outline, and the parameters that bring the roof back show the troughs again (the node has floors).
  6. `withoutStrayPorchGutters` returns the same edge objects for edges that keep their gutter or have none.
  7. Guards that hold today: `withAttachedEdges` keeps the gutter of an edge that stays open; `porchResized` keeps the gutter of a moved eave edge; `porchOutlineCarriedOver` copies the gutter of a split edge to both parts.
- **Sweeps and fixtures in the same RED step:** none.
- **Implementer may touch:** `core/porch/porch-gutters.ts`, `core/commands/handlers/porch-command-handlers.ts`, `core/index.ts`.
- **GREEN approach:** apply `withoutStrayPorchGutters` to the outline in the handlers of `SET_PORCH_OUTLINE` (with and without steps) and `SET_PORCH_ROOF_FORM` before `porchWithOutline`, and use it in the gutter handler in place of the private helper of task 6. An edge is stray when it is not `open` or its derived kind is not `eave`, which is `!isOpenEave(edge)`: the one test that `porchRoofEdge` and the helper of task 6 already use. Do not write the test a second time. `ADD_PORCH` and `SET_PORCH_PARAMETERS` are not changed.
- **Commit subjects:** `test: pin that a porch edge that stops being an eave loses its box gutter`; `feat: drop the box gutter of a porch edge that stops being an eave`.
- [ ] RED, GREEN, BLUE

## Part C: the 3D view (engine)

### Task 8: The porch cover draws the lining of its gutters

- **Kind:** tdd.
- **Behavior:** the 3D porch cover holds the lining meshes and drawn lines that `buildRoofGutters` builds for the roof node of the porch. With no saved finish each trough shows the material of its liner; with a finish under `porch-gutter:<id>` every trough shows it. A pick on the lining gives the `porch-gutter` surface.
- **Test file:** new `engine/scene/porch-cover-builder-gutters.test.ts` (model: the "roofBuilder with box gutters" cases of `engine/scene-view/roof-element-builder.test.ts`; support: `engine/scene/porch-node-test-support.ts`, `engine/scene/recording-provider-test-support`).
- **Public signatures:** `buildPorchCover(node: PorchSceneNode, materials: MaterialProvider, paint: Project['paint']): THREE.Group`; `buildRoofGutters(node: RoofSceneNode, materials: MaterialProvider): THREE.Group`.
- **RED cases:**
  1. The cover of `samplePorch()` with gutters on three sides has one lining mesh for each gutter part of its roof node (floors, sides, ends), each carrying the `porch-gutter` surface. The cover of the porch with no gutter has none, and its other meshes are the same in number and kind as before.
  2. With no paint entry, the lining of a terne side is drawn with the terne liner material and that of a copper side with copper.
  3. With a paint entry under `porch-gutter:<id>`, every lining mesh is drawn with it.
  4. For the sample porch, every lining mesh lies between the trough floor (2525) and the top of the back side (2662.5), and every front side ends at the eave line (2625). The floor is above the underside of the eave (2425: the eave is 200 mm deep), so nothing hangs below it.
  5. The cover of `wrapAroundPorch()` with gutters has lining meshes for all four sides.
  6. A node with no roof gives a cover with no lining.
- **Sweeps and fixtures in the same RED step:** none.
- **Implementer may touch:** `engine/scene/porch-cover-builder.ts`.
- **GREEN approach:** when the node has a roof, add the children of `buildRoofGutters(node.roof, materials)` to the cover group, after the trim. The roof node already carries `gutterSurface`, `gutters`, and `gutterLiners`.
- **Commit subjects:** `test: pin that the 3D porch cover draws the lining of its box gutters`; `feat: draw the lining of the box gutters of a porch roof in 3D`.
- [ ] RED, GREEN, BLUE

## Part D: the inspector (editor)

The roof inspector's group is the model, in `editor/elements/roof/`: `roof-gutter-group.tsx`, `roof-gutter-fields.tsx`, `roof-gutter-sides.tsx`, `guttered-eaves.ts`. Its texts are reused letter for letter:

- group label `Gutters`; hint `A box gutter is a lined trough set into the top of the roof along an eave. It does not show from the ground.`
- checkbox `Box gutters on all eaves` (partly checked while some eave sides have a gutter)
- fields `Gutter width`, `Gutter depth`, `Liner`; hint `The gutters differ by side. Edit each one under "By side".`
- `<details>` with the summary `By side`; one checkbox for each eave side with the name of the side; fields `<name> gutter width`, `<name> gutter depth`, `<name> liner`
- notices (role `status`): `The overhang is narrower than the gutter, so the gutter is narrowed to the overhang.` and `The eaves have no overhang, so the roof shows no gutter.`

### Task 9: The porch inspector has the "Gutters" group

- **Kind:** tdd.
- **Behavior:** decision 9. While the porch has a roof, its Roof group shows the "Gutters" group after Overhang: the hint, the checkbox for all eave sides, the shared fields, the fit notice, and the "By side" list. Both inspectors render one shared group. A new gutter takes its size and liner from the other gutters of the porch, else from the period preset of the floor.
- **Test files:** new `editor/elements/porch/porch-inspector-gutters.test.tsx`; new `core/porch/porch-gutter-fit.test.ts`; new test support `editor/elements/porch/porch-gutter-inspector-test-support.ts` (the group by role and name inside the Roof group; the stored gutters by edge id, through `storedPorch(session)`). Render with `renderPorch` and `renderPorchWithProject` of `porch-inspector-test-support.tsx`.
- **Public signatures:** `porchGutterFit(porch: Porch): RoofGutterFit`; `porchGutterSides`; `setPorchRoofGutters`; accessible names as listed above. Shared component (the implementer may adjust the prop names, the tests do not render it):

  ```ts
  // editor/elements/roof/roof-gutter-group.tsx
  export interface GutterGroupProps {
    /** Ends the id of each field: the id of the roof or of the porch. */
    ownerId: string
    /** The eave sides, each with the gutter it has. */
    eaves: readonly RoofEdge[]
    /** The name of each side by its id. */
    names: ReadonlyMap<string, string>
    fit: RoofGutterFit
    units: UnitSystem
    /** The gutter that a bare side gets. */
    newGutter: RoofGutter
    onChange: (gutters: Record<string, RoofGutter | null>, apply?: ApplyCommand) => CommitOutcome
  }
  export function GutterGroup(props: GutterGroupProps): ReactElement
  // editor/elements/porch/porch-gutter-group.tsx
  export interface PorchGutterGroupProps {
    porch: Porch
    units: UnitSystem
    northBearing?: number | undefined
    period: PeriodId
    onChange: (gutters: Record<string, RoofGutter | null>, apply?: ApplyCommand) => CommitOutcome
  }
  export function PorchGutterGroup(props: PorchGutterGroupProps): ReactElement
  ```

- **RED cases:**
  1. The Roof group of the sample porch holds a group named `Gutters`, described by the hint, after the Overhang field. A porch with no roof shows no such group.
  2. The checkbox is unchecked with no gutter, checked with a gutter on every eave side, and partly checked with a gutter on some.
  3. Checking it gives `south`, `east`, and `west` the gutter of the floor's period (`boxGutterPresetFor`) and gives the attached `north` none, in one undo step. With `east` and `west` as gables, only `south` gets one.
  4. With one gutter on the porch, checking it copies that gutter to the bare sides. Unchecking it removes every gutter in one undo step.
  5. `Gutter width`, `Gutter depth`, and `Liner` show while the gutters agree and are absent with no gutter. A typed width changes every guttered side in one undo step, and the plan follows while it is typed (live edit, as Overhang). Choosing a liner changes every side.
  6. While the gutters differ, the shared fields give way to the hint about "By side".
  7. Notices: `narrowed` on the mansard sample porch with a gutter 150 wide; `no-overhang` on a porch with overhang 0 and a gutter; none on the sample porch.
  8. Refusals: with `renderPorchRefusingEveryChange(porch, sentence)`, a press on the checkbox shows the sentence in the porch refusal notice. A typed width of 700 mm stores nothing and shows "Gutter width must be above 0 and at most 600 mm" at the field.
  9. `entryBayPorch()`: checking the box stores the gutter on `front-west` and on `front-east`.
  10. `porchGutterFit`: `none` with no gutter, with no roof, and with a gutter only on an attached edge that stores `roofEdge: 'eave'`; `no-overhang`; `narrowed`; `fits`.
- **Sweeps and fixtures:** three story files pass props that this task changes, and they break when it does: `editor/elements/roof/roof-gutter-sides.stories.tsx` (args `{ roof, eaves, guttered }` and `northBearing: 0`; `RoofGutterSides` works out the names itself today, and the play functions look for "North side" and "South side"), `editor/elements/roof/roof-gutter-fields.stories.tsx` (passes `roofId`), and `editor/elements/porch/porch-roof-group.stories.tsx` (needs the new gutter handler in its args). The house gutter work needed the same repair afterwards (commit 366c466f3). The implementer settles the prop names, so the repair is part of GREEN and not of RED: a `feat:` commit may change story files, which are not test files to the commit-sequence audit. The roof inspector's tests (`roof-inspector-box-gutters.test.tsx`, `roof-gutter-*.test.tsx`) render through the inspector and are not edited in any step of this task.
- **Implementer may touch:** `editor/elements/roof/roof-gutter-group.tsx`, `roof-gutter-sides.tsx`, `roof-gutter-fields.tsx`, `guttered-eaves.ts` (to take the eave sides, names, and fit as inputs); new `editor/elements/porch/porch-gutter-group.tsx` and its `porch-gutter-group.stories.tsx` (the story coverage guard asks for one: "No gutters", "Gutters on all eaves", "Gutter on one side", "Gutters narrowed by the overhang"); `roof-gutter-sides.stories.tsx`, `roof-gutter-fields.stories.tsx`, and `porch-roof-group.stories.tsx` (args only; what they draw for a roof does not change, the play functions still find the same names, and no story baseline of the roof moves); `editor/elements/porch/porch-roof-group.tsx`; `editor/elements/porch/porch-inspector.tsx`; `core/porch/porch-gutters.ts`; `core/roof/roof-gutter-fit.ts` (the parameter may become `Pick<Roof, 'outline' | 'overhang'>`); `core/index.ts`.
- **GREEN approach:** move the body of `RoofGutterGroup` into `GutterGroup` in the same module, so the roof stories keep covering it, and make `RoofGutterGroup` a wrapper that passes the eaves of the roof, `roofSideNames`, and `roofGutterFit`. `PorchGutterGroup` passes `porchGutterSides(porch)`, `porchRoofSideNames(porch, northBearing)`, `porchGutterFit(porch)`, and a new gutter from `newGutterLike` with the period preset. The porch inspector builds `setPorchRoofGutters(floor.id, porch.id, gutters)` and sends it through `commit` with the `apply` of a live field, else through `press`, so a refused press shows in `PorchRefusalNotice`. `RoofFields` in `porch-roof-group.tsx` is close to the 40-line limit, so split it.
- **Commit subjects:** `test: pin the Gutters group of the porch inspector`; `feat: edit the box gutters of a porch in its inspector`.
- [ ] RED, GREEN, BLUE

### Task 10: The gutters of a porch side by side

- **Kind:** pin. One test file, one `test:` commit that passes at once, because the shared group of task 9 brings "By side" with it. If a case fails, stop and report: the cycle becomes tdd.
- **Behavior:** the "By side" list of the porch names its rows as the "Roof sides" list of the porch does, and edits one side at a time.
- **Test file:** new `editor/elements/porch/porch-inspector-gutters-by-side.test.tsx`.
- **Cases:**
  1. "By side" is closed while the gutters agree or there is none, and open while they differ.
  2. It lists one checkbox for each eave side of the sample porch, named `South edge`, `East edge`, `West edge`, and none for the attached north edge or for a gable side.
  3. `entryBayPorch()`: the two front edges are one row, and the names are those of `porchRoofSideNames` (a second side that faces the same way has the number 2).
  4. Checking one row gives that side alone a gutter (the shared gutter of the others, else the period preset) in one undo step, and unchecking removes it from that side alone.
  5. A side with a gutter shows `South edge gutter width`, `South edge gutter depth`, and `South edge liner` with its own values. A typed depth changes that side alone in one undo step.
  6. With `renderPorchRefusingEveryChange`, a press on a row shows the sentence in the porch refusal notice.
- **Commit subject:** `test: pin the box gutters of a porch side by side in its inspector`.
- [ ] Pin commit

---

## After the cycles

The coordinator does these. None is a red-green-blue cycle. `test(e2e):` and `docs:` commits are exempt from the commit-sequence audit.

1. **The "Gutter lining" row of the porch Finish section** (decision 10). It waits for the Finish section of the porch that issue #1615 builds. When that section is on `main`, add the target `Gutter lining` for `{ kind: 'porch-gutter', porchId }` while `porchGutterSides(porch)` has a gutter, with the reset button `Same as the liner`, after the pattern of `editor/elements/roof/roof-finish-section.tsx` and its tests `roof-finish-section-gutter-lining.test.tsx` and `roof-finish-section-gutter-lining-finish.test.tsx`. This is one small tdd cycle of its own (`test:`, `feat:`), with two story pictures like `rooffinishsection--gutter-lining-chosen`. In the same cycle, so that a first 3D click on a porch trough targets the whole porch roof as a first click on a house trough targets the whole roof: `wholeSurfaceOf` maps `porch-gutter` to `{ kind: 'porch-roof', porchId }` (`core/paint/whole-surface.ts` and its test); `paintTargetForSelection` keeps an active `porch-gutter` surface of the selected porch (`editor/paint/entity-surface.ts` and its test; the porch branch that #1615 adds keeps every reference with a `porchId`, so this may need the test case only); and the lining gets the entries that the plan of #1615 leaves for this work, one at the end of `roofParts` and one case in `clearFinishLabel`. The lining does not fall back to the finish of the roof, so it stays out of the `isPlane` check of that section. If only the row and its button are added, a first click on a porch trough targets the lining where the same click on a house targets the roof.
2. **A harness scene of a guttered porch.** New fixture `bridge/react/box-gutter-porch-harness-fixtures.ts` with its test (model: `box-gutter-harness-fixtures.ts`): an invented one-story test house with an entry-bay porch on its front, terne-lined gutters on the front, bay, and end sides, and a camera pose from above the front, so that the trough, the valley miters at the bay, and the closed ends at the wall show. Register the scene key `box-gutter-porch` in `app/harness-environment.ts` (`HARNESS_GEOMETRY_SCENE_KEYS` and its comment) and in `bridge/react/scene-harness-camera-pose.ts`, and add the picture `scene-box-gutter-porch-webgl.png` to `e2e/tests/scene-visual-regression.spec.ts`. The fixture and its test land as `test:` then `feat:`.
3. **Scene baselines.** New, 2 files: `scene-box-gutter-porch-webgl-scene-webgl-darwin.png` and `-linux.png`. Expected not to move: every existing scene, the porch scenes included (`porch`, `porch-stoop`, `porch-roof-join`, `porch-l-shaped`, `porch-wrap-around`, `porch-inside-corner`, `porch-mansard`, `porch-mansard-wrap-around`, the two steps ghost scenes), because none of their porches has a gutter. A file that moves must be explained before it is committed.
   - [ ] darwin, on the development Mac with its real GPU, one playwright run at a time: `pnpm build && pnpm e2e --project=scene-webgl --update-snapshots=all`. Restore any file that is not listed and differs by noise only.
   - [ ] linux: dispatch `.github/workflows/refresh-scene-baselines.yml` on the pushed branch, download the artifact, and copy the new `-linux.png` in.
4. **Story baselines** (linux only, through `.github/workflows/refresh-story-baselines.yml`). New: the four `editor-elements-porchguttergroup--*-linux.png` pictures of task 9. Expected to move, because the Roof group of the porch grows by the Gutters group: `editor-elements-porchroofgroup--default-linux.png`, `editor-elements-porchroofgroup--mansard-roof-linux.png`, and the four `editor-elements-porchinspector--*-linux.png`. Expected not to move: every `roofguttergroup`, `roofguttersides`, `sharedgutterfields`, and `rooffinishsection` picture. Commit as `test(e2e): refresh the story pictures of the porch inspector with its gutters`.
5. **A browser journey.** New `e2e/tests/journeys/add-box-gutters-to-a-porch-in-the-inspector.spec.ts`, after `add-box-gutters-to-a-roof-in-the-inspector.spec.ts`: draw or load a porch, check "Box gutters on all eaves", change the width and the liner of one side under "By side", reload, and find the gutters kept; then undo each step. Add the entry `add-box-gutters-to-a-porch-in-the-inspector` ("adds box gutters to a porch roof, changes one side, and keeps them after a reload", `required`) to `e2e/journey-coverage.json`. Run `pnpm build` before the local run.
6. **The roofs specification.** One `docs:` commit with a humanizer pass amends `docs/specs/2026-12-04-roofs-and-porches.md` in the sections that ADR-0307 lists (1.3, 4.2, 4.4, 5, 8.1, 9.1, 10, 11, 12.2, 16): box gutters on porch roofs leave "Out of scope", the porch edge gains `gutter`, the rules and the command are named, and "Later work" keeps outlets and the fall.
7. **Knowledge curation.** Revise the Status section of ADR-0307 once the work is built and the owner has ruled on the defaults below, and add the ADR to the `related` list of ADR-0291 if the curator links both ways.
8. **Checks before the pull request opens:** `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build`, `pnpm schema:check`, `pnpm rgb:audit`, and the full `e2e/tests` tree, not only the journeys.

## Open questions and their defaults

The owner was not asked. Each default is recorded in ADR-0307 and stands until he rules otherwise.

1. Edges under one slope: the first edge of the side gives the gutter, the command writes it to every edge, and no rule refuses a later edge that differs. The other choice is a rule like `porch/roof-side-kind`, which would refuse an outline drag that brings two sides with different gutters under one slope. Default: no rule.
2. One lining finish for each porch (`porch-gutter:<porchId>`), separate from the house roof's, also where a porch trough runs into a house trough. Default: separate; the user sets each.
3. A command of its own (`floor/set-porch-roof-gutters`) and not a field of the outline command. Default: its own command, as on a house roof.
4. A porch whose roof is turned off keeps its gutters, and they return with the roof. Default: keep.
5. A command that adds a porch stores a stray gutter as given; it is read as absent and goes with the next outline, roof form, or gutter command. Default: do not change the add command.
6. The "Gutters" group sits inside the Roof group of the porch inspector, after Overhang, and not as a group of its own beside Roof. Default: inside, because it exists only while the porch has a roof.
7. A new porch gutter takes the period preset of house roofs. No source gives a porch its own size. Default: the house preset; the user edits it.
8. New porches start without a gutter, and the Porch tool offers none. Default: none, as the Roof tool.
9. The harness scene is a new one (`box-gutter-porch`) and no existing porch scene gains a gutter, so no existing picture moves. Default: a new scene.
10. Out of this work: outlets, the fall, downpipes, and hung gutters. They stay the next stage for house roofs and porch roofs together (decision 12).
