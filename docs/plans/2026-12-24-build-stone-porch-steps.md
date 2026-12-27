# Build Stone Porch Steps Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review` with `pnpm green:proof --commit HEAD` in the background, then `/refactor` or an empty marker commit.

**Goal:** A flight of porch steps in stone looks like stone: thick slabs with a nosing over a solid base, with cheek walls at its sides where the user asks for them. The 3D view, the preview of a new flight, the plan, and a saved file all show it, and a wood flight does not change (issue #1653).

**Architecture:** `stone` joins the porch material registry. The entry holds the shape as data: the slab of a tread, and whether a flight takes cheek walls. `porchFlights` derives the slab and base of each tread and the two cheek walls. One function, `flightBlocks`, gives the upright blocks of a flight to the steps builder and to the ghost of a new flight. `PorchSteps.cheekWalls` is a new optional field with two rules. The plan symbol gains hidden riser lines and wall outlines, and the inspector gains a "Cheek walls" part in each flight whose material takes them. No new command.

**Tech Stack:** TypeScript, Vitest, Three.js (engine only), React and Testing Library, JSON Schema generation (`pnpm schema:generate`), Playwright and Storybook (after the cycles).

**Design:** `docs/knowledge/decisions/ADR-0311-a-stone-flight-of-porch-steps-is-slabs-over-a-solid-base-and-its-cheek-walls-stand-inside-its-width.md`. Read it first; "decision N" below means its numbered decisions. ADR-0302 is the record of the materials. The names under "Public signatures" are working names. If review changes one, it changes in every cycle that uses it.

## Before Cycle 1: the base of this branch

This work needs the finished code of `feat/choose-porch-materials` (issue #1334, all ten cycles of `docs/plans/2026-12-24-choose-porch-materials.md`). It was at its Cycle 3 when this plan was written. The coordinator first puts this branch on top of the finished branch, or on `main` once it has merged. Then grep that these names exist: `porchMaterialFor`, `builtinPorchMaterials`, `PorchFlight.material`, `PORCH_MATERIAL_ROLES`, `PORCH_BASE_ROLES`, `baseTakesTrimFinish`, `porchFlightSurface`, `PorchMaterialField`, `onPressFlight`, `onPressSteps`. If one has another name, change it here in every cycle that uses it before a test is written.

## Global Constraints

- A wood flight, and a masonry flight that stores no cheek walls, keep every number, every mesh position, and every plan line. No existing scene baseline moves.
- `core/` imports no React and no Three.js; `engine/` is the only Three.js importer; `core/` cannot import `engine/`. All mutations go through `dispatch(command)`.
- No code compares a material id with a literal (decision 2). What differs by material is data of its registry entry, read through `porchMaterialFor`, or a row of an engine table.
- The porch rules check no material id (ADR-0302, decision 5).
- ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers. `core/porch/porch-rules.ts` is at 289 lines, so the rules of Cycle 6 go into a new module.
- Never edit a published schema folder. Generated files change only through `pnpm schema:generate`.
- No em-dashes in new text; US spelling; no names of other planner products; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no milestone tags, no issue shorthand in subjects, no trailers, no mention of how a commit was written. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Lane rules: commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand; never run `git stash`; never push; node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`).
- `refactor:` commits never edit test bodies. A test fix from review lands as `test:`.
- ADR number: only ADR-0311. If a second record seems needed, stop and report.

## The schema revision

This is the only place that names the number. `CURRENT_SCHEMA_REVISION` of version 19 is 6 on `main`, and the porch materials take 7. This work shares that revision, **N = 7**, and so do the branches for porch gutters and for the front of a bay, because all of them are published together. N can still change if another revision is published first. These are all the places that hold it:

1. `core/model/factories.ts`: the constant and one sentence of its doc comment.
2. `tests/format/schema-drift.test.ts`: the title and the number of the reminder test.
3. `core/format/codec/encode-document-porch-cheek-walls.test.ts`: one local constant, `REVISION_WITH_CHEEK_WALLS`.
4. `schema/README.md`: one sentence.
5. The folder `schema/19/revision-N/` and the generated files (`core/format/generated/current-schema-validator.js`, `core/format/generated/tolerant-schema-validator.js`, `core/model/known-keys.json`), all written by `pnpm schema:generate`.
6. The Porch entry of the format specification, written after the cycles.

## Facts checked against the code (2026-12-24)

At `3ccbd79c9` on this branch, and at `191ab1778` on `feat/choose-porch-materials`.

| Claim                                       | What the code says                                                                                                                                                                                                                                                                                                                                          |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Steps are drawn as solid steps              | `porchFlights` (`core/porch/porch-steps.ts`) gives each tread four corners and a top. `buildPorchSteps` draws `prismFaces(corners, flight.bottom, tread.top)` for each, all in one mesh.                                                                                                                                                                    |
| The ghost has code of its own               | `flightGhostPrisms` (`core/porch/flight-ghost-prisms.ts`) maps the treads to prisms again. `placement-ghost-matches-placed-flight.test.ts` compares only the bounding boxes, so it would not see a missing slab.                                                                                                                                            |
| A floating ghost moves its points           | `movedBy` in `core/porch/flight-candidate.ts` moves only `tread.corners` and the span.                                                                                                                                                                                                                                                                      |
| Order of the corners of a tread             | Near corner on the edge-start side, far corner on that side, far corner on the edge-end side, near corner on that side. Counterclockwise. The plan arrow reads the first and the last.                                                                                                                                                                      |
| The lowest riser with a tread               | `countToCover(rise, 190)` rounds up, so two risers need a rise over 190 mm, and each is then over 95 mm. A slab of 75 mm fits under every tread.                                                                                                                                                                                                            |
| Who reads the stored width                  | `porch-flight-span.ts`, `porch-steps-slide.ts`, `porch-steps-fit.ts`, `new-porch-steps.ts`, `porch-stations.ts`, `porch-rules.ts`. None of them changes (decision 6).                                                                                                                                                                                       |
| Who copies a flight                         | All of them spread it, so a new optional field survives. The material branch pins this for `material`.                                                                                                                                                                                                                                                      |
| A click on the steps in the plan            | `porchHit` tests the deck outline and the tread corners.                                                                                                                                                                                                                                                                                                    |
| The solid deck can stand behind the outline | With raised piers (`columnsStandOnPiers`), `porchDeck` sets the edge of the solid deck back by `PORCH_DECK_SETBACK_MM` (10 mm, or half the pier width if less) on the open edges. `deck.edge[i]` belongs to `porch.outline[i]`. A flight starts at the outline. The presets of three periods have raised piers. `samplePorch()` has none (`pierHeight: 0`). |
| A pier at a corner                          | Its outer faces lie on the outline, so a flight that reaches the corner has a side in the plane of a pier face (`porchColumnPositions` keeps the corner stations).                                                                                                                                                                                          |
| A hidden line in the plan                   | `{ stroke: 'hiddenLine', dash: 'hidden' }`, as in `core/scene/bay-plan-primitives.ts`. "Roof lines" filters the layer `aboveWalls` only, so a hidden line below the walls stays.                                                                                                                                                                            |
| The plan ghost                              | `porchStepsGhost` maps the plan primitives of the flight to points and `closed`, and drops the style. Hidden lines show solid there (decision 9).                                                                                                                                                                                                           |
| Every rule needs samples                    | `core/commands/testing/porch-rule-samples.ts` and `core/model/stored-porch-breaks-test-support.ts` hold one break for each rule, and `rule-breaks-of-each-rule.test.ts` fails when a rule has one and not the other.                                                                                                                                        |
| Sentences with no ids                       | `fix/correct-gable-ends-and-roof-plan-fill` adds a test that no refusal sentence of a porch holds an id. The sentences of Cycle 6 hold none.                                                                                                                                                                                                                |
| A part with a checkbox                      | `PorchPartGroup` is a group with a label and a checkbox, then a `Segmented` and `LiveLengthField`s ("Supports", "Shape"). It works on `PorchParameters` and not on a flight, so its look is reused and not the component.                                                                                                                                   |
| A note under a length field                 | `LiveLengthField` takes `notice`.                                                                                                                                                                                                                                                                                                                           |
| Camera of a harness scene with no pose      | `frameSceneCamera` looks from the south-east and above, so the south and the east side of a porch show.                                                                                                                                                                                                                                                     |
| `stone` as an example of an unknown id      | The tests of the material branch use it in eight or more files. See Cycle 1.                                                                                                                                                                                                                                                                                |

## The sample flight in numbers

`samplePorch()` with `SAMPLE_PORCH_CONTEXT`: one flight `front-steps` on the south edge, 1200 wide around x = 3000, tread depth 280. The deck top is at -450, the grade at -1200, 4 risers of 187.5, treads at -637.5, -825, and -1012.5. The flight runs toward negative y. The start side is x = 2400 and the end side is x = 3600.

As stone (slab 75, nosing 30):

| Tread | `corners` in y | Slab in y    | Slab bottom | Base in y    |
| ----- | -------------- | ------------ | ----------- | ------------ |
| 0     | 0 to -280      | 0 to -280    | -712.5      | 0 to -250    |
| 1     | -280 to -560   | -250 to -560 | -900        | -250 to -530 |
| 2     | -560 to -840   | -530 to -840 | -1087.5     | -530 to -810 |

With default cheek walls (sloped, height 200, thickness 200) the walls stand at x 2400 to 2600 and 3400 to 3600, and every tread, slab, and base runs from x = 2600 to 3400. The top line of each wall is (y 0, height -450), (y -298.667, height -450), (y -840, height -812.5).

With `pierHeight: 750` the edge of the solid deck is at y = 10. Each top line then starts with one more point, (y 10, height -450), and the points above follow it. The treads do not change. With a flight over the whole south edge as well (position 3000, width 6000, walls of 200), the four top lines start at (10, 10), (200, 10), (5800, 10), and (5990, 10): the outer ones stop at the corners of the solid deck.

## Review Focus

1. A wood flight and a plain masonry flight are the same as before, vertex for vertex and line for line (Cycles 2, 3, 7, 9).
2. The front edge of a stone tread is at the tread line of a wood flight, so changing the material moves nothing in the plan (Cycle 2).
3. The ghost and the placed flight have the same blocks, and a floating stone ghost moves its slabs and bases with its treads (Cycle 4).
4. The faces of a slab and its base never overlap in one plane on the outside: they meet at the slab bottom and stand one above the other (Cycle 3).
5. A wood flight that stores cheek walls draws none, keeps them in the file, and is held to the two rules (Cycles 6, 7).
6. A cheek wall drawn narrower than its stored thickness, or a level wall that the deck height caps, is never silent in the inspector (Cycle 10).
7. No place outside "The schema revision" names N.
8. On a porch with raised piers the cheek walls reach the solid deck, with no slit at the deck top and no face in the plane of a corner pier (Cycles 7, 8).

---

## Part A: stone and its slabs

### Cycle 1: Stone is a porch material with a neutral look of its own

- **Behavior:** the registry lists Stone after Wood and Masonry. A flight, a deck top, and a deck base of stone ask the material provider for a new neutral role, `stone`, and the base does not take the trim finish (decision 1).
- **Hard:** no.
- **Test files:** `core/registries/porch-materials.test.ts`; `engine/scene/porch-material-roles.test.ts`; new `engine/materials/role-appearance-stone.test.ts`, in the form of `role-appearance-porch.test.ts`; the sweeps below.
- **Implementer may touch:** `core/registries/porch-materials.ts`; `engine/scene/porch-material-roles.ts`; `engine/materials/material-provider.ts` (`SurfaceRole`); `engine/materials/role-appearance.ts`; stories of the porch inspector that use `stone` as an unknown id.
- **Public signatures:**

  ```ts
  // core/registries/porch-materials.ts
  export type PorchMaterialId = 'wood' | 'masonry' | 'stone'
  // the entry of stone: { id: 'stone', name: 'Stone', baseTakesTrimFinish: false }
  // engine/materials/material-provider.ts: SurfaceRole gains 'stone'
  // engine/materials/role-appearance.ts
  export const STONE_COLOR = 0xb8b4a8
  // engine/scene/porch-material-roles.ts, one more row in each table
  // PORCH_MATERIAL_ROLES.stone === 'stone', PORCH_BASE_ROLES.stone === 'stone'
  ```

- **RED cases:**
  - the entries are `wood`, `masonry`, `stone` in that order; `stone` is named "Stone" and has `baseTakesTrimFinish: false`; `porchMaterialFor('stone').id` is `stone`;
  - both role tables give `stone` for `stone` and have exactly the three keys;
  - `new NeutralMaterialProvider().material('stone')` has the name `stone`, the color `0xb8b4a8`, the front side, no transparency, no polygon offset, and is the same object for the same reference;
  - a porch with `deckMaterial: 'stone'` and a flight with `material: 'stone'`, built with `buildPorchDeck` and `buildPorchSteps`, draws its deck top, its deck sides, its aprons, and its flight in the `stone` role.
- **Sweeps and fixtures in the same RED step:** every test and story of the material branch that means "an id this build does not know" by `stone` takes `invented-material` in its place. Grep `stone` in `core`, `engine`, `editor`, and `e2e`. Expected: `core/registries/porch-materials.test.ts`, `core/commands/handlers/set-porch-parameters-deck-material.test.ts`, `core/format/codec/encode-document-porch-materials.test.ts`, `core/porch/porch-flight-material-kept.test.ts`, `core/porch/new-porch-steps-material.test.ts`, `core/porch/porch-derived-materials.test.ts`, `engine/scene/porch-material-roles.test.ts`, `engine/scene/porch-deck-base.test.ts`, `editor/elements/porch/porch-inspector-materials.test.tsx`. The option text becomes "Unknown material (invented-material), drawn as wood". A case that lists the options of a select gains "Stone" as the third.
- **GREEN approach:** one entry, one role, one color, and one row in each table. The `Record` types name every missing row. If another branch has already added a neutral stone role, use it and add none.
- **Commit subjects:**
  - `test: pin that stone is a porch material with a neutral look of its own`
  - `feat: add stone to the porch materials with a neutral look of its own`
- [ ] RED, GREEN, BLUE

### Cycle 2: A stone flight derives a slab and a base for each tread

- **Behavior:** each tread of a stone flight has a slab with a nosing and a base that stands one nosing back. The corners and the top of the tread stay those of a wood tread. `flightBlocks` gives the upright blocks of any flight (decisions 2, 3, 8).
- **Hard:** yes (geometry).
- **Test files:** `core/registries/porch-materials.test.ts`; new `core/porch/porch-stone-treads.test.ts` (uses `samplePorch`, `sampleFlight`, `SAMPLE_PORCH_CONTEXT`, `porchLevels`, `polygonArea`).
- **Implementer may touch:** `core/registries/porch-materials.ts`; `core/porch/porch-steps.ts`; new `core/porch/porch-flight-frame.ts` (the private frame of `porch-steps.ts` moves there, because Cycle 7 needs it too); new `core/porch/porch-flight-blocks.ts`; `core/index.ts`.
- **Public signatures:**

  ```ts
  // core/registries/porch-materials.ts
  export interface PorchTreadSlabSize {
    /** Millimeters from the top of the slab to its underside. */
    thickness: number
    /** How far the slab reaches past the face of the riser under it, in millimeters. */
    nosing: number
  }
  export interface PorchMaterialEntry extends RegistryEntry {
    // id, name, baseTakesTrimFinish as before
    /** The slab of each tread of a flight. Absent: a tread is one block down to the grade. */
    treadSlab?: PorchTreadSlabSize
  }
  // stone: { thickness: 75, nosing: 30 }; wood and masonry: absent

  // core/porch/porch-steps.ts, exported from core/index.ts
  export interface PorchTreadSlab {
    /** In the order of `PorchTread.corners`: from the riser above, or the deck edge, to the nosing. */
    corners: Point[]
    bottom: number
    /** The base under the slab, in the same order. Its far edge is the face of the riser. */
    base: Point[]
  }
  export interface PorchTread {
    corners: Point[] // unchanged: from nosing to nosing
    top: number
    /** Present on a tread laid as a slab. */
    slab?: PorchTreadSlab
  }

  // core/porch/porch-flight-blocks.ts, exported from core/index.ts
  /** One upright block of a flight, in heights above the floor, footprint counterclockwise. */
  export interface PorchFlightBlock {
    footprint: Point[]
    bottom: number
    top: number
  }
  /** One block for each tread, or for a slabbed tread its slab and then its base, deck side first. */
  export function flightBlocks(flight: PorchFlight): PorchFlightBlock[]
  // unchanged
  export function porchFlights(porch: Porch, levels: PorchLevels): PorchFlight[]
  ```

- **RED cases (points within `LENGTH_TOLERANCE_MM`):**
  - the entry of stone has the slab size above; wood and masonry have no `treadSlab` key;
  - the sample flight in stone gives the three slabs and bases of the table under "The sample flight in numbers", with the corner order of the signature;
  - `corners`, `top`, `riserCount`, `riserHeight`, and `bottom` of that flight equal those of the sample flight in wood;
  - a wood flight, a masonry flight, and a flight of an unknown material have no `slab` key on any tread;
  - a stone flight on the west edge and one on a slanted edge: every slab and base has a positive `polygonArea`, and the far edge of each slab lies on the far edge of its tread;
  - a tread depth of 40 in stone: each base stands 20 back from the front edge of its slab, half of the tread depth (decision 3);
  - the lowest flight with a tread (rise 191): the slab bottom is above the grade;
  - a stone flight with one riser has no tread, and `flightBlocks` gives an empty list;
  - `flightBlocks` of the wood sample gives three blocks: the corners of each tread, from the bottom of the flight to the top of the tread;
  - `flightBlocks` of the stone sample gives six: slab 0 (`corners`, -712.5 to -637.5), base 0 (`base`, -1200 to -712.5), and so on;
  - the blocks of a stone flight do not share plan area at one height: for each two blocks, their height ranges or their footprints do not overlap by more than the tolerance.
- **Sweeps and fixtures in the same RED step:** `core/registries/porch-materials.test.ts` compares whole entries with `toEqual`. In this RED step the STONE constant of that file gains `treadSlab: { thickness: 75, nosing: 30 }`; WOOD and MASONRY stay without the key.
- **GREEN approach:** move `FlightFrame` and `flightFrame` to `porch-flight-frame.ts` with one function that gives the point at a side and a depth. In `flightOnEdge`, take `treadSlab` from `porchMaterialFor(flight.material)`. For tread `index` with depth `d` and nosing `n = min(nosing, d / 2)`: the slab runs from `index === 0 ? 0 : index * d - n` to `(index + 1) * d`, and the base from the same start to `(index + 1) * d - n`. `flightBlocks` reads only the treads and the bottom.
- **Commit subjects:**
  - `test: pin the slab and the base of each tread of a stone flight of porch steps`
  - `feat: derive a slab with a nosing over a solid base for each tread of a stone flight`
- [ ] RED, GREEN, BLUE

### Cycle 3: The 3D view draws the slabs and bases of a stone flight

- **Behavior:** the mesh of a flight is made of the blocks of `flightBlocks`. A stone flight shows each slab past the face of its base, in one mesh (decision 8).
- **Hard:** no.
- **Test file:** new `engine/scene/porch-stone-steps-builder.test.ts` (uses `samplePorchNode`, `expectMeshOnCorners`, `triangleNormals`, `triangleCenters`, `expectWallFaceUvs`, `RecordingProvider`, `materialNameOf`).
- **Implementer may touch:** `engine/scene/porch-steps-builder.ts`.
- **Public signatures (unchanged):** `buildPorchSteps(node: PorchSceneNode, materials: MaterialProvider, paint?: Project['paint']): THREE.Group`; `flightBlocks(flight)` from `core`.
- **RED cases:**
  - a porch with one stone flight gives one mesh, whose vertices lie on the corners of the six blocks and on no other point;
  - the material is `materialNameOf('stone', porchFlightSurface(porchId, stepsId))`, and `userData.surface` is that surface;
  - faces that look down at the height of each slab bottom cover at least the strip under the nosing;
  - upward faces lie at the top of each tread and reach to its front edge;
  - with a tile on the `stone` role, the tops take plan texture coordinates and the upright faces take wall-face coordinates, as the tests of the wood flight check;
  - the wood sample gives a mesh whose vertices are the corners of its three tread blocks;
  - a stone flight with no tread gives no mesh.
- **Sweeps and fixtures in the same RED step:** none. `engine/scene/porch-steps-builder.test.ts` stays as it is and must stay green.
- **GREEN approach:** replace the map over the treads with `flightBlocks(flight).map(({ footprint, bottom, top }) => prismFaces(footprint, bottom, top))`.
- **Commit subjects:**
  - `test: pin that the 3D view draws the slabs and the solid base of a stone flight`
  - `feat: draw a stone flight of porch steps as slabs over a solid base`
- [ ] RED, GREEN, BLUE

### Cycle 4: The ghost of a new flight on a stone deck shows its slabs

- **Behavior:** the 3D ghost of a flight has one prism for each block of the flight it stands for. A floating stone ghost carries its slabs and bases along with its treads (decision 8).
- **Hard:** no.
- **Test files:** `core/porch/flight-ghost-prisms.test.ts` (or a new `flight-ghost-prisms-stone.test.ts` if it reads better); `engine/scene/placement-ghost-matches-placed-flight.test.ts`.
- **Implementer may touch:** `core/porch/flight-ghost-prisms.ts`; `core/porch/flight-candidate.ts` (`movedBy`).
- **Public signatures (unchanged):** `flightGhostPrisms(candidate: FlightCandidate, context: PorchContext): GhostPrism[]`; `flightCandidate(porch, aim, context)`; `candidateFlight(candidate)`; `flightBlocks(flight)`.
- **RED cases (a porch with `deckMaterial: 'stone'`, so the new flight is stone):**
  - a snapped candidate gives six prisms: the footprint of each block, with bottom and top raised by the floor elevation;
  - on a floor at 3000 the heights go up by 3000 and the footprints stay;
  - a floating candidate gives the blocks of the snapped one, every footprint moved by one offset and every height raised by the lift. The slabs and the bases of `candidateFlight(candidate).derived` moved by the same offset as the treads;
  - a stone flight with one riser gives the one thin plate, as a wood one does;
  - the wood cases stay: one prism for each tread;
  - in the engine test, the world position of every vertex of the ghost of a stone flight is a vertex of the placed flight, and the other way around, within the precision of the file.
- **Sweeps and fixtures in the same RED step:** `bridge/react/porch-ghost-harness-fixtures.test.ts` uses the wood fixture and stays.
- **GREEN approach:** map `flightBlocks(derived)` to prisms with `raise`. In `movedBy`, move `corners` of the tread and, when there is a slab, its `corners` and `base`. Keep the spread, so the material stays.
- **Commit subjects:**
  - `test: pin that the ghost of a new stone flight shows the blocks of the placed one`
  - `feat: preview a new stone flight of porch steps with its slabs and base`
- [ ] RED, GREEN, BLUE

## Part B: cheek walls

### Cycle 5: A flight stores its cheek walls

- **Behavior:** `PorchSteps.cheekWalls` is an optional object in the plan file at revision N. It survives a save, an absent field writes no key, and a damaged value is refused (decisions 4 and 10).
- **Hard:** yes (stored data).
- **Test files:** new `core/format/codec/encode-document-porch-cheek-walls.test.ts`, in the form of `encode-document-porch-materials.test.ts` (`// @vitest-environment node`, the same helpers, a local `REVISION_WITH_CHEEK_WALLS`); `tests/format/schema-drift.test.ts` (the reminder); new `core/porch/porch-cheek-walls-kept.test.ts`.
- **Implementer may touch:** `core/model/porch.ts`; `core/model/factories.ts`; `core/index.ts`; `schema/README.md`; and, only as the output of `pnpm schema:generate`, the new `schema/19/revision-N/vernacular.schema.json`, the two generated validators, and `core/model/known-keys.json`.
- **Public signatures:**

  ```ts
  // core/model/porch.ts, exported from core/index.ts
  /** `sloped` goes down with the treads. `level` keeps its height out to the foot. */
  export type PorchCheekWallTop = 'sloped' | 'level'
  export interface PorchCheekWalls {
    top: PorchCheekWallTop
    /** Millimeters from the front edges of the treads to the top of a sloped wall, or from the top tread to the top of a level one. No wall stands above the deck. */
    height: number
    /** Millimeters across a wall, inside the width of the flight. A wall takes up at most a quarter of that width. */
    thickness: number
  }
  export interface PorchSteps {
    // id, edgeId, position, width, treadDepth, material as before
    /** The low walls at both sides of the flight. Absent means none. */
    cheekWalls?: PorchCheekWalls
  }
  ```

- **RED cases:**
  - a stone flight with `{ top: 'sloped', height: 200, thickness: 200 }` and a wood flight with `{ top: 'level', height: 0, thickness: 300 }` decode equal to themselves after an encode;
  - a flight with no cheek walls writes no `cheekWalls` key;
  - refused with the failure kind `'format-rules'`: a `top` of `raked`, a missing `top`, a missing `height`, a missing `thickness`, a `height` of `'200'`, `cheekWalls: true`, and an unknown key inside `cheekWalls`;
  - `CURRENT_SCHEMA_REVISION` is at least `REVISION_WITH_CHEEK_WALLS`;
  - in `porch-cheek-walls-kept.test.ts`: `createPorch`, `setPorchSteps` with a new width, `stepsFittedTo` a shorter outline, `flightsSlidApart`, and `woundStoredPorch` of a clockwise porch keep the cheek walls of a flight. These pass at once, because every copy spreads the flight; they stand here as a pin.
- **Sweeps and fixtures in the same RED step:** the reminder in `tests/format/schema-drift.test.ts` moves to revision N. No stored fixture changes.
- **GREEN approach:** add the types with the JSDoc above, raise `CURRENT_SCHEMA_REVISION` with one sentence in its doc comment, run `pnpm schema:generate` and `pnpm schema:check`, and add one sentence to `schema/README.md`. Check with `git status` that no published schema folder changed.
- **Commit subjects:**
  - `test: pin that a flight of porch steps stores its cheek walls across a save`
  - `feat: store the cheek walls of a flight of porch steps`
- [ ] RED, GREEN, BLUE

### Cycle 6: The porch rules refuse cheek walls with no size

- **Behavior:** the height of cheek walls is 0 or more and the thickness is above 0, on a flight of any material (decision 7).
- **Hard:** no.
- **Test files:** new `core/porch/porch-cheek-wall-rules.test.ts`; the two sample files below.
- **Implementer may touch:** `core/model/rejection.ts` (`PorchRuleName`); new `core/porch/porch-cheek-wall-rules.ts`; `core/porch/porch-rules.ts` (one call in `checkFlightSizes`).
- **Public signatures:**

  ```ts
  // two new names in PorchRuleName, with their sentences
  // 'porch/cheek-wall-height': 'The cheek wall height must be 0 or more'
  // 'porch/cheek-wall-thickness': 'The cheek wall thickness must be above 0'
  // unchanged
  export function checkedPorch(porch: Porch): Porch
  export function porchRuleRefusal(porch: Porch): string | undefined
  ```

- **RED cases:**
  - a height of 0 and a thickness of 1 are accepted; a height of -1 is refused with the first sentence; a thickness of 0 and of -1 with the second;
  - `Number.NaN` and `Number.POSITIVE_INFINITY` are refused for each number;
  - the rules hold for a flight with no material, with `masonry`, and with `stone`;
  - a thickness larger than half of the width is accepted (decision 6 caps what is drawn);
  - a `setPorchSteps` command with a bad thickness is refused under `porch/cheek-wall-thickness` and changes nothing.
- **Sweeps and fixtures in the same RED step:** one entry for each rule in `core/commands/testing/porch-rule-samples.ts` (`onFlight({ cheekWalls: { ... } })`, beside `porch/steps-tread-depth`) and one in `PORCH_STEPS_BREAKS` of `core/model/stored-porch-breaks-test-support.ts` (`flights({ cheekWalls: { ... } })`). Values: a height of -1, a thickness of 0.
- **GREEN approach:** a function `checkCheekWalls(cheekWalls: PorchCheekWalls)` with two calls of `checkNumber`. `checkFlightSizes` calls it when the flight has cheek walls.
- **Commit subjects:**
  - `test: refuse cheek walls of a negative height or of no thickness`
  - `feat: hold the cheek walls of porch steps to a height and a thickness`
- [ ] RED, GREEN, BLUE

### Cycle 7: The cheek walls of a flight derive inside its width

- **Behavior:** a flight whose material takes cheek walls and which stores them derives one wall for each side, and its treads run between them. A sloped wall follows the front edges of the treads, a level wall keeps one height, and neither stands above the deck. On a porch whose columns stand on raised piers the deck end of each wall reaches back over the outline to the edge of the solid deck. The treads, slabs, and bases do not move (decisions 2, 4 to 7).
- **Hard:** yes (geometry).
- **Test files:** `core/registries/porch-materials.test.ts`; new `core/porch/porch-cheek-walls.test.ts`.
- **Implementer may touch:** `core/registries/porch-materials.ts`; `core/porch/porch-steps.ts`; `core/porch/porch-flight-frame.ts`; `core/porch/porch-deck.ts` (one function comes out of `porchDeck`); new `core/porch/porch-cheek-walls.ts`; `core/index.ts`.
- **Public signatures:**

  ```ts
  // core/registries/porch-materials.ts, one more field of the entry
  /** Whether a flight of this material can have cheek walls. */
  takesCheekWalls: boolean // wood: false, masonry: true, stone: true

  // core/porch/porch-cheek-walls.ts, exported from core/index.ts
  /** One low wall along a side of a flight, solid from the bottom of the flight up to its top. */
  export interface PorchCheekWall {
    /** The top line of the face nearer the start of the edge, from the solid deck out to the foot. */
    startFace: RoofPoint[]
    /** The top line of the other face. Point by point it is across the wall from `startFace`. */
    endFace: RoofPoint[]
    bottom: number
    /**
     * The four corners in plan, counterclockwise, from the outline of the porch to the foot: what
     * the plan draws and a click hits. The top lines can start behind it, at a set-back deck.
     */
    footprint: Point[]
  }
  /** How thick each wall is drawn: the stored thickness, and at most a quarter of the flight's width. */
  export function cheekWallThickness(
    flight: Pick<PorchSteps, 'width'>,
    walls: PorchCheekWalls,
  ): number

  // core/porch/porch-deck.ts, what `porchDeck` gives as `edge`
  export function solidDeckEdge(porch: Porch, levels: PorchLevels): Point[]

  // core/porch/porch-steps.ts
  export interface PorchFlight {
    // the fields so far
    /** The wall on the start side, then the one on the end side. Empty for a flight with none. */
    cheekWalls: PorchCheekWall[]
  }
  ```

  `RoofPoint` (`core/roof/roof-body.ts`) is a plan point with a height: `{ x, y, height }`.

- **RED cases (numbers from "The sample flight in numbers"):**
  - the stone sample with sloped walls of 200 by 200 gives two walls. The start wall has its `startFace` at x = 2400 and its `endFace` at x = 2600, the end wall has them at 3400 and 3600, and each line has the three points of that section;
  - the treads, slabs, and bases of that flight run from x = 2600 to 3400; their depths and heights do not change; `flightBlocks` gives six blocks;
  - a sloped wall of height 0 has two points: height -450 at the deck and -1012.5 at the foot;
  - a sloped wall of height 600 has two points, both at -450, because it is above the deck line down to the foot;
  - a level wall of height 100 has two points at -537.5; one of height 200 has two at -450;
  - `bottom` is the bottom of the flight;
  - with `pierHeight: 750` the first point of each top line is at y = 10 and height -450, on the line of `porchDeck(...).edge`, and the points of the porch with `pierHeight: 0` follow it, the first of them at y = 0. The tread, slab, and base corners and the `footprint` of each wall are the same in both;
  - with `pierHeight: 750` a sloped wall of height 0 has three points (heights -450, -450, -1012.5), and a level wall of height 100 has three, all at -537.5;
  - with `pierHeight: 750` and a flight over the whole south edge, the top lines start at the four points of that section, so no face of a wall lies in the plane of the outer face of a corner pier behind the outline;
  - a width of 600 with a stored thickness of 200 gives walls of 150, and `cheekWallThickness` says 150; with a stored thickness of 100 it says 100;
  - a masonry flight with stored walls gives two walls and treads with no slab;
  - a wood flight, and one of an unknown material, with stored walls gives an empty list and treads over the whole width;
  - a stone flight that stores no walls gives an empty list, and so does one with no tread;
  - on the west edge and on a slanted edge every `footprint` of a wall has a positive `polygonArea`, and the walls and the treads tile the footprint of the flight: their areas add up to width times run;
  - `flightFoot` and the outline of the stations (`porchEdgeStations`) are the same with walls and without.
- **Sweeps and fixtures in the same RED step:** grep `riserCount:` and `treads:` in tests and test-support files for a `PorchFlight` literal; one found gains `cheekWalls: []`. In `core/registries/porch-materials.test.ts` WOOD gains `takesCheekWalls: false`, and MASONRY and STONE gain `takesCheekWalls: true`.
- **GREEN approach:** in `flightOnEdge`, read the walls when the entry takes them and there is a tread. The clear width is `width - 2 * cheekWallThickness(...)`, and the treads use it. The line through the front edges goes from the deck top down one riser for each tread depth, so the top of a sloped wall at depth `d` is `min(deckTop, deckTop - riserHeight * d / treadDepth + height)`. It is level up to `height / riserHeight * treadDepth` and then runs straight to the foot. Leave out the middle point when it is within `LENGTH_TOLERANCE_MM` of either end or past the foot. A level wall is at `min(deckTop, top of the first tread + height)`. Snap plan points as the tread corners are. For the deck end, take `solidDeckEdge` out of `porchDeck` and carry its side for this edge (corner `index` to the next) in the frame object, because `flightOnEdge` already has three parameters. The deck end of a face is the nearest point of that side to the point of the face at depth 0 (`nearestPointOnSegment`). When it is farther than `LENGTH_TOLERANCE_MM` from that point, it goes in front of the top line at the height of the first point. The nearest point gives the setback on the plain part of an edge and the corner of the solid deck at its end, so no case for either is needed.
- **Commit subjects:**
  - `test: pin the cheek walls of a flight and the treads between them`
  - `feat: derive the cheek walls of a flight of porch steps inside its width`
- [ ] RED, GREEN, BLUE

### Cycle 8: The 3D view draws the cheek walls

- **Behavior:** the cheek walls are drawn in the mesh of their flight, with its material: a top that follows the top line, two long faces, two ends, and an underside (decision 8).
- **Hard:** yes (geometry).
- **Test file:** new `engine/scene/porch-cheek-wall-builder.test.ts`.
- **Implementer may touch:** new `engine/scene/cheek-wall-faces.ts`; `engine/scene/porch-steps-builder.ts`.
- **Public signatures:**

  ```ts
  // engine/scene/cheek-wall-faces.ts
  /** The faces of a cheek wall: its top, its two long faces, its ends, and its underside. */
  export function cheekWallFaces(wall: PorchCheekWall): PrismFaces
  // engine/scene/upright-sheets.ts, exists
  export interface PrismFaces {
    positions: number[]
    uvsFor(placement: SurfaceImagePlacement): number[]
  }
  ```

- **RED cases:**
  - the stone sample with sloped 200 by 200 walls is still one mesh in the `stone` role with the surface of the flight, and its vertices lie on the corners of the six blocks and of the two walls;
  - `cheekWallFaces` of a three-point wall: every vertex is a point of a top line or that point at the bottom; the top triangles look up and cover the strip between the two top lines once; the underside covers it once and looks down; every other face is upright;
  - the mesh of one wall is closed: every edge of a triangle belongs to exactly one other triangle, in the other direction (compare positions rounded to 0.01 mm);
  - the volume by the signed sum over the triangles is positive and equals the length profile times the thickness, for a sloped and for a level wall;
  - a wall with two points gives a closed wall too, and so do both walls of the flight over the whole south edge with `pierHeight: 750`, whose deck ends stand behind the outline;
  - a wall on the west edge faces outward as one on the south edge does;
  - with a tile on the role, upright faces take wall-face coordinates and tops take plan coordinates;
  - a masonry flight with walls is drawn in the `masonry` role with its three tread blocks and two walls;
  - a flight with no walls has the mesh of Cycle 3.
- **Sweeps and fixtures in the same RED step:** none.
- **GREEN approach:** for each pair of neighbors along the top lines build a top quad and one upright quad on each long face with `quadPositions` (its corners may have two different heights), then one quad at the deck end, one at the foot, and one underside between the bottom lines, split at the same points as the long faces so that the wall closes. Texture with `wallFaceUvs` and `planSurfaceUvs`. The steps builder joins the faces of the blocks and the walls.
- **Commit subjects:**
  - `test: pin that the 3D view draws the cheek walls of a flight as closed solids`
  - `feat: draw the cheek walls of a flight of porch steps in the 3D view`
- [ ] RED, GREEN, BLUE

## Part C: the plan and the inspector

### Cycle 9: The plan draws a stone flight and its cheek walls

- **Behavior:** the symbol of a stone flight has a dashed hidden line for each riser face, one nosing behind the front edge of its tread. Each cheek wall is an outline. A click on a cheek wall hits the porch, and the bounds hold it (decision 9).
- **Hard:** no.
- **Test files:** new `core/scene/porch-stone-flight-primitives.test.ts`; `core/scene/porch-hit.test.ts`.
- **Implementer may touch:** `core/scene/porch-plan-lines.ts`; `core/scene/porch-hit.ts`.
- **Public signatures (unchanged):** `porchFlightPrimitives(flight: PorchFlight): PlanPrimitive[]`; `porchStepPrimitives(node: PorchSceneNode): readonly PlanPrimitive[]`; `porchHit: ElementHitFields<PorchSceneNode>`; `PorchCheekWall.footprint`.
- **RED cases:**
  - the stone sample gives, in order: three tread polygons on `tread.corners`, three hidden riser lines, the shaft of the arrow, and its arrowhead;
  - each riser line is a polyline from the second to the third corner of `slab.base`, layer `belowWalls`, style `{ stroke: 'hiddenLine', dash: 'hidden' }`;
  - with cheek walls, two polygons on the `footprint` of each wall come after the riser lines and before the arrow, layer `belowWalls`, style `{ stroke: 'outline' }`;
  - the barbs of the arrow follow the width between the walls;
  - with `pierHeight: 750` the flight gives the same primitives, because the plan draws the outline of the deck and not its set-back edge;
  - a wood flight gives the list of today, and so does a masonry flight without walls; a masonry flight with walls gives its treads, the two walls, and the arrow;
  - a stone flight with no tread gives nothing;
  - `porchHit.hitTest` is 0 at (2500, -420), inside the start wall of the sample with walls; `crossesRect` is true for a rectangle inside that wall alone; the bounds of the porch with walls equal the bounds without.
- **Sweeps and fixtures in the same RED step:** none. `core/scene/porch-flight-primitives.test.ts` and `porch-plan-primitives.test.ts` use wood flights and stay green.
- **GREEN approach:** two small functions beside `treadPrimitives`. `hittablePolygons` adds the footprint of each cheek wall. The ghost in the plan follows, because `porchStepsGhost` reads `porchFlightPrimitives`.
- **Commit subjects:**
  - `test: pin the riser lines and the cheek walls in the plan symbol of a flight`
  - `feat: draw the riser lines of a stone flight and its cheek walls in the plan`
- [ ] RED, GREEN, BLUE

### Cycle 10: The inspector gives a flight its cheek walls

- **Behavior:** a flight of a material that takes cheek walls shows a checkbox "Cheek walls" after its "Material". Checked, it shows "Cheek wall top" (Sloped, Level), "Cheek wall height", and "Cheek wall thickness". Checking it stores the default walls, unchecking it removes the field, and each is one undo step (decisions 4 to 7).
- **Hard:** no.
- **Test files:** new `editor/elements/porch/porch-inspector-cheek-walls.test.tsx` (uses `renderPorch`, `storedPorch`, `enterLength`, `samplePorch`, `sampleFlight`); `core/porch/porch-cheek-walls.test.ts` for the default; `editor/elements/porch/porch-steps-list.test.tsx` (its props fixture).
- **Implementer may touch:** new `editor/elements/porch/porch-cheek-wall-fields.tsx`; `editor/elements/porch/porch-steps-list.tsx`; `editor/elements/porch/porch-steps-list.stories.tsx`; `editor/elements/porch/porch-steps-props.ts`; `core/porch/porch-cheek-walls.ts`; `core/index.ts`.
- **Public signatures:**

  ```ts
  // core/porch/porch-cheek-walls.ts, exported from core/index.ts
  /** The cheek walls a flight takes when they are turned on. */
  export const DEFAULT_PORCH_CHEEK_WALLS: PorchCheekWalls // sloped, height 200, thickness 200
  // editor/elements/porch/porch-cheek-wall-fields.tsx
  export interface PorchCheekWallFieldsProps {
    porchId: string
    flight: PorchSteps
    units: UnitSystem
    /**
     * The height of one riser, which is all the room a level wall has below the deck. Absent when
     * the flights have no tread and so draw no walls.
     */
    riserHeight: number | undefined
    /** A value of a field, sent through `apply`, the live edit of that field. */
    onCommitFlight: (flight: PorchSteps, apply: ApplyCommand) => CommitOutcome
    /** A press of the checkbox or of a choice. Never throws. */
    onPressFlight: (flight: PorchSteps) => void
  }
  /** Nothing for a flight whose material takes no cheek walls. */
  export function PorchCheekWallFields(props: PorchCheekWallFieldsProps): ReactElement | null
  // editor/elements/porch/porch-steps-list.tsx
  export interface PorchStepsListProps {
    // the props so far
    /**
     * The height of one riser, the same for every flight of a porch. Absent when the flights have
     * no tread and so draw no walls.
     */
    riserHeight: number | undefined
  }
  ```

  Tests find the controls inside the group of the flight (`getByRole('group', { name: 'South steps' })`): `getByRole('checkbox', { name: 'Cheek walls' })`, the group `Cheek wall top` with the buttons `Sloped` and `Level`, and the fields `Cheek wall height` and `Cheek wall thickness` by label. The input ids are `porch-steps-${porchId}-${flight.id}-cheek-wall-height` and `...-cheek-wall-thickness`.

- **RED cases:**
  - a stone flight and a masonry flight show the checkbox, off, with no other cheek wall control; a wood flight and one of an unknown material show none, also when the flight stores cheek walls;
  - the checkbox comes after "Material" and before "Remove" in the group;
  - checking it stores `{ top: 'sloped', height: 200, thickness: 200 }` on that flight only, and one undo leaves no `cheekWalls` key;
  - unchecking it leaves no `cheekWalls` key, and one undo brings the stored values back;
  - choosing "Level" stores `top: 'level'` and keeps the numbers; pressing the choice that is current sends no command;
  - a typed height and a typed thickness each store that number and keep the rest;
  - a thickness of 0 leaves the porch as it was and shows "The cheek wall thickness must be above 0" on that field;
  - with a width of 600 and a thickness of 200 the thickness field shows the note "Each wall takes at most a quarter of the width of the steps"; with a width of 1200 it does not;
  - with `top: 'level'` and a height of 200 the height field shows the note "A level wall stands no higher than the deck"; with a height of 100, and with a sloped wall of 200, it does not (risers of 187.5);
  - with a grade of -641 (two risers of 95.5) a level wall of height 100 shows that note, because the riser of this porch is the limit and not the tallest riser allowed;
  - choosing "Wood" for a stone flight with walls hides the controls and keeps `cheekWalls` in the project, and choosing "Stone" again shows the same values;
  - with two stone flights, a change in one leaves the other as it was.
- **Sweeps and fixtures in the same RED step:** grep the tests of `editor/elements/porch` that count or order the controls of a flight group; a masonry flight now has one checkbox more. The props fixture of `porch-steps-list.test.tsx` gains `riserHeight: 187.5`, and the args of its stories gain it in the GREEN step.
- **GREEN approach:** the layout of `PorchPartGroup` (`<div role="group">`, `Stack` with `space-2`, a `<label>` around a checkbox) and the controls of `PorchSupportsGroup` (`Segmented` with `changedChoice`, `LiveLengthField` from a small list of keys). The gate is `porchMaterialFor(flight.material).takesCheekWalls`. The note is the `notice` of the thickness field, shown when `cheekWallThickness(flight, walls)` is less than the stored thickness by more than the length tolerance. The `notice` of the height field is shown when `riserHeight` is defined, the top is `level`, and the stored height is more than `riserHeight` by more than that tolerance. `porchStepsListProps` already derives the flights for `noRisers`: derive them once there and take both values from them (every flight of a porch has the same `riserHeight`; absent when no flight has a tread). Remove the field by copying the flight and deleting the key, as `porchParametersWithout` does. `PorchFlightGroup` gets one more line, below `PorchMaterialField`; if it passes 40 lines, split it. Add a story of the steps list with a stone flight and level cheek walls.
- **Commit subjects:**
  - `test: pin that the porch inspector turns the cheek walls of a flight on and sets them`
  - `feat: set the cheek walls of a flight of porch steps in the inspector`
- [ ] RED, GREEN, BLUE

---

## Defaults taken, open for the owner

1. Tread slab 75 mm thick with a nosing of 30 mm, the same for every stone flight and not stored (decision 2).
2. The tread depth is measured from nosing to nosing, so the flight covers the same ground in every material (decision 3).
3. Cheek walls are off until the user turns them on, and a new flight has none (decision 4).
4. Both sides get a wall. A wall on one side is later work (decision 4).
5. Tops are Sloped or Level, 200 mm high and 200 mm thick at first, and never above the deck (decision 5).
6. The walls stand inside the width of the flight and take at most a quarter of it each (decision 6).
7. Masonry flights can have cheek walls too, but only when the user turns them on (decision 2).
8. Stone is also offered for the deck, because the registry serves both. A stone deck keeps the shape of a masonry one.

Left out: a finish for the walls apart from the treads, a stone pattern for the finish, posts and caps on cheek walls, handrails, steps that wrap a corner or return at the sides, and a masonry or stone deck that is solid to the grade (the follow-up named in the plan of the porch materials).

## After the cycles

The coordinator does these. They are not red-green-blue cycles; `test(e2e):` and `docs:` commits are exempt from the commit-sequence audit.

### A scene fixture and its pictures

- [ ] Add a fixture to `bridge/react/porch-harness-fixtures.ts`, key `porch-stone-steps`: a deck 3600 by 1800 mm on the south wall with `deckMaterial: 'stone'` and `deckDrop: 0` (4 risers of 150 mm and 3 treads above the grade of the fixtures), a stone flight 1500 mm wide on the south edge with the default sloped cheek walls, and a stone flight 1200 mm wide on the east edge with level ones. The camera of the harness looks from the south-east, so both show. If the file passes 300 lines, put the fixture in a file of its own, as the mansard porches have.
- [ ] Add the key to `HARNESS_GEOMETRY_SCENE_KEYS` in `app/harness-environment.ts` and a capture to `e2e/tests/scene-visual-regression.spec.ts` beside `scene-porch-stoop-webgl.png`, named `scene-porch-stone-steps-webgl.png`. Commit as `test(e2e): render a stone deck with two stone flights and their cheek walls in the scene harness`.
- [ ] Look at the picture before it becomes a baseline: the nosing throws a shadow line on each riser, no face flickers where a slab meets its base or a wall, and the stone reads apart from the white trim and the ground. If the color does not, change `STONE_COLOR` and its test in a `test:` and a `feat:` commit.
- [ ] The fixture has no piers, so its picture cannot show the deck end of a wall behind raised piers. Look at that once in the app: a porch of the Victorian preset, a stone flight with a level wall at the deck height, once in the middle of its side and once over the whole side. There is no slit between a wall and the deck top, and nothing flickers at a corner pier.
- [ ] **New baselines (2 files):** `e2e/tests/scene-visual-regression.spec.ts-snapshots/scene-porch-stone-steps-webgl-scene-webgl-darwin.png` and `-linux.png`.
- [ ] **Expected not to move:** every existing scene baseline, the wood, masonry, and ghost porch pictures included. One that moves is a defect of Cycle 3, 4, or 8.
- [ ] darwin, on the development Mac with its real GPU (ADR-0149), one playwright run at a time: `pnpm build && pnpm e2e --project=scene-webgl --update-snapshots=all`. Review `git status` and restore any file that is not listed.
- [ ] linux: dispatch `.github/workflows/refresh-scene-baselines.yml` on the pushed branch, download the artifact, and copy the one `-linux.png` in. Both platform families land in one change (ADR-0152), before the pull request opens.

### Story pictures (linux only)

- [ ] Add a story to `editor/plan/porch-plan-symbol.stories.tsx` that draws the fixture `porch-stone-steps`, in the light and the dark theme as the stoop has. Check at the scale of the story that the riser line and the front edge read as two lines.
- [ ] **New pictures:** the two plan symbol stories and the steps list story of Cycle 10.
- [ ] **Expected to move:** none by the closed selects. A story of the material branch with a masonry flight gains the "Cheek walls" checkbox, and the story of the unknown material changes its text (Cycle 1).
- [ ] Dispatch `.github/workflows/refresh-story-baselines.yml` on the pushed branch and copy the listed files in.

### A browser journey

- [ ] Add a journey to `e2e/journey-coverage.json` with `"status": "required"`, id `build-stone-porch-steps`, title "makes a flight of porch steps stone with level cheek walls, and keeps them after a reload", and its spec under `e2e/tests/journeys/`, using `porch-steps-support.ts`: draw a porch, add a flight, choose "Stone" in its "Material", turn on "Cheek walls", choose "Level", undo and redo once, reload, and read the select, the checkbox, and the choice. Commit as `test(e2e): build stone porch steps with cheek walls and keep them after a reload`.

### The spec edits (one `docs:` commit, after a `humanizer` pass)

ADR-0311 is the record that allows them.

- [ ] `docs/specs/2026-12-11-porch-views.md`: section 3.1 (a stone flight is slabs over a base, with cheek walls where the user sets them), section 3.2 and the table of section 6 (riser lines and cheek walls), section 3.4 (the cheek wall controls of a flight), section 5.2 (the sentence "Steps are solid: each tread is a block"), and section 11 (cheek walls with a finish of their own).
- [ ] `docs/specs/2026-12-04-roofs-and-porches.md`: the `PorchSteps` interface of section 4.2 and the Steps item of section 8.1.
- [ ] `docs/specs/2026-06-10-vernacular-floor-plan-format.md`, section 4.1, the Porch entry: `cheekWalls` with its three fields, its two rules, and the revision that added it, and `stone` as an example of a material id.
- [ ] Suggested subject: `docs: describe stone porch steps and their cheek walls in the porch, roof, and format specs`.

### At the merge

- [ ] If another branch published revision N first, renumber by the list in "The schema revision": change the constant, the reminder test, the one test constant, and the README sentence, delete the schema folder this branch added, and run `pnpm schema:generate` and `pnpm schema:check` again.
- [ ] If another branch adds a neutral role or a color for stone (stone sills and lintels), keep one role and one color for both.
- [ ] If the Finish section of the porch (issue #1615) has merged, check that a stone flight and a stone deck list the right parts. It reads `baseTakesTrimFinish`, so no change is expected.
- [ ] Run the whole check chain and `pnpm rgb:audit` before the pull request.
