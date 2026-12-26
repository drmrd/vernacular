# Choose Porch Materials Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review` with `pnpm green:proof --commit HEAD` in the background, then `/refactor` or an empty marker commit.

**Goal:** A porch stores what its deck and each flight of its steps are made of, wood or masonry, in any combination. The 3D view draws each part in the neutral look of its material, a finish follows the part, and the inspector chooses the material. A plan saved before the change opens and draws unchanged (issue #1334).

**Architecture:** Two optional string fields, `Porch.deckMaterial` and `PorchSteps.material`, hold an id of a new registry, `core/registries/porch-materials.ts`. One resolver gives wood for an absent or unknown id. The derived deck and flights carry the resolved id, and one engine table turns it into a neutral role. Two paint surfaces are new: the base of the deck (`porch-part:<porchId>:base`) and one surface for each flight (`porch-part:<porchId>:steps:<stepsId>`), each with a fallback to the finish that painted it before. The inspector gains two selects built like the "Liner" select of a gutter; each names a stored id that the registry does not hold as one more option. No new command.

**Tech Stack:** TypeScript, Vitest, Three.js (engine only), React and Testing Library (two selects), JSON Schema generation (`pnpm schema:generate`), Playwright and Storybook (after the cycles).

**Design:** `docs/knowledge/decisions/ADR-0302-a-porch-stores-the-material-of-its-deck-and-of-each-flight-as-a-registry-id.md`. Read it first; "decision N" below means its numbered decisions. The names in the "Public signatures" of each cycle are working names. Review may change one, and then it changes in every cycle that uses it.

## Global Constraints

- No product code changes a number of the porch geometry. A porch with no material stored derives the same deck, aprons, and flights as today, and asks the material provider for the same roles (decisions 1, 6, 7). No existing scene baseline moves.
- `core/` imports no React and no Three.js; `engine/` is the only Three.js importer; `core/` cannot import `engine/`. All mutations go through `dispatch(command)`.
- The porch rules (`checkedPorch`, `acceptedPorch`) do not check a material id (decision 5). They run again at scene derivation, and a refusal there would leave a porch from a newer file with no geometry.
- Every reader of a stored material goes through `porchMaterialFor`. No other code compares a material id with a literal, except the one place in Cycle 5 that compares with `DEFAULT_PORCH_MATERIAL_ID`. What differs by material is a row of a table.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers. Prefer a new test file to growing one that is near 300 lines.
- Never edit `schema/19/revision-1` to `schema/19/revision-6`. Generated files change only through `pnpm schema:generate`.
- Do not build the Finish section of the porch inspector. Another branch builds it (issue #1615, `feat/finish-a-porch-from-the-inspector`). See "The seam with the Finish section".
- No em-dashes in new text; US spelling; no names of other planner products; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no milestone tags, no issue shorthand in subjects, no trailers, no mention of how a commit was written. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Lane rules: commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand; never run `git stash`; never push; node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`).
- `refactor:` commits never edit test bodies. A test fix from review lands as `test:`.
- ADR number: only ADR-0302. If a second record seems needed, stop and report.

## The schema revision

This is the only place that names the number. The work raises `CURRENT_SCHEMA_REVISION` of version 19 from 6 to **N = 7**. Below, "revision N" means this number.

Another branch can publish this revision first. Then the coordinator renumbers at the merge, and these are all the places that hold N:

1. `core/model/factories.ts`: the constant and one sentence of its doc comment.
2. `tests/format/schema-drift.test.ts`: the title and the number of the reminder test.
3. `core/format/codec/encode-document-porch-materials.test.ts`: one local constant, `REVISION_WITH_PORCH_MATERIALS`.
4. `schema/README.md`: one sentence.
5. The folder `schema/19/revision-N/` and the generated files (`core/format/generated/current-schema-validator.js`, `core/format/generated/tolerant-schema-validator.js`, `core/model/known-keys.json`), all written again by `pnpm schema:generate`.
6. The Porch entry of the format specification, written after the cycles.

No other test, comment, or document names N.

## Facts checked against the code (2026-12-24, at 755fcefaa)

| Claim                                        | What the code says                                                                                                                                                                                                                                                                                                                                                                 |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The issue asks for a material on a stoop     | The model has no stoop. A stoop is a porch with no supports (ADR-0259), fixture `porch-stoop`. The deck field covers it.                                                                                                                                                                                                                                                           |
| Deck and steps read one table                | `engine/scene/porch-part-roles.ts`: `PORCH_PART_ROLES = { deck: 'decking', steps: 'decking' }`, read by `porch-deck-builder.ts` and `porch-steps-builder.ts`.                                                                                                                                                                                                                      |
| The sides of the deck                        | `porch-deck-builder.ts` draws the sides, the underside, and the aprons with the role `trim` and the surface `node.surfaces.trim`.                                                                                                                                                                                                                                                  |
| All flights share one finish                 | `porch-steps-builder.ts` gives every flight mesh `node.surfaces.steps`.                                                                                                                                                                                                                                                                                                            |
| Schema revision                              | `CURRENT_SCHEMA_REVISION = 6` in `core/model/factories.ts`; `schema/19/revision-1` to `revision-6` are published.                                                                                                                                                                                                                                                                  |
| A registry reference in the schema           | `Bay.type: string` generates `{ "type": "string", "description": "BayType id." }`. The description comes from the JSDoc of the field.                                                                                                                                                                                                                                              |
| A parameter edit keeps what it does not name | `porchWithParameters` (`core/porch/porch-rules.ts`) removes every key of `PARAMETER_KEY_FLAGS` and spreads the given parameters. A key that is not a parameter stays. A parameter that is left out is removed.                                                                                                                                                                     |
| Who calls `setPorchParameters`               | Only `editor/elements/porch/porch-inspector.tsx`. Every part of the inspector sends `{ ...porchParametersOf(porch), <one key> }` or `porchParametersWithout(porch, key)`.                                                                                                                                                                                                          |
| Who makes a new flight                       | Only `withNewPorchSteps` (`core/porch/new-porch-steps.ts`), through the private `newFlightOn`, which already has three parameters. The preview, the ghost, and the command `addPorchSteps(floorId, porchId, steps)` take the flight it returns.                                                                                                                                    |
| Who copies a flight                          | `porch-winding.ts`, `porch-steps-fit.ts`, `porch-arm.ts`, `porch-steps-slide.ts`, `porch-flight-span.ts`, `create-porch.ts`: all spread the flight. `createPorch` copies the fields of the porch one by one, so it needs the deck field.                                                                                                                                           |
| An outline edit and the flights              | `setPorchOutline` does not fit the flights. Its handler calls `porchWithOutline` (`core/porch/porch-rules.ts`), which keeps the stored positions and checks them, so an edge too short for its flights is refused. The fit is `stepsFittedTo`, and the editor sends its result with `setPorchOutlineAndSteps` (`editor/elements/porch/porch-handles.ts`, `use-porch-arm-tool.ts`). |
| A new arm and the flights                    | `porchArmPlacement` (`core/porch/porch-arm.ts`) gives the outline and the steps for `setPorchOutlineAndSteps`. Its private `flightsLeftBy` spreads each flight and gives it a new `edgeId` and `position`; a flight under the arm is dropped.                                                                                                                                      |
| Hand-built derived values                    | No test builds a `PorchDeck` or a `PorchFlight` literal, and no snapshot file holds one. `PorchSurfaces` is built only by `porchSurfaces` in `core/scene/porch-scene-node.ts`.                                                                                                                                                                                                     |
| A paint key and its owner                    | `surfaceKeyOwnerId` reads the second part of a key, so `porch-part:<porchId>:steps:<stepsId>` belongs to the porch. The porch rules already refuse a colon in a porch, edge, or steps id.                                                                                                                                                                                          |
| Paint that outlives its part                 | Only removing the porch removes its paint keys (`porch-command-handlers.ts`). The key of a removed outline edge stays.                                                                                                                                                                                                                                                             |
| A click and the whole surface                | `paintTargetFor` (`bridge/react/scene-selection.tsx`) picks `wholeSurfaceOf(surface)` on the first click and the surface itself when the element is already selected.                                                                                                                                                                                                              |
| Builders called with two arguments           | `buildPorchDeck(node, materials)` and `buildPorchSteps(node, materials)` are called by `engine/scene-view/porch-element-builder.ts` (which has `context.paint`), `engine/scene/porch-pier-lead-test-support.ts`, and five test files. A third parameter must be optional.                                                                                                          |
| The paint fallback                           | `surfaceDrawnAs(paint, surface, fallback?)` in `core/paint/surface-drawn-as.ts`; the roof builder passes `ref: surfaceDrawnAs(...)` and `pickRef: plane.surface` to `singleSurfaceMesh`.                                                                                                                                                                                           |
| A select in an inspector                     | `LinerField` in `editor/elements/roof/roof-gutter-fields.tsx`: `<Field htmlFor label><select id value onChange>` with one `<option>` for each registry entry. Tests find it with `getByRole('combobox', { name })`.                                                                                                                                                                |
| A select and the option it shows             | A browser sends no `change` event when the user picks the option that is already selected. `selectOptions` of user-event (14.6.1) dispatches `input` and `change` in every case, so a unit test cannot show the difference.                                                                                                                                                        |
| Function length in the inspector             | The limit is 40 lines with blank and comment lines left out. `PorchDeckFields` (`porch-deck-fields.tsx`) is at 39, `PorchStepsList` is at 38, and `PorchFlightGroup` is at 30.                                                                                                                                                                                                     |
| What is drawn with the trim finish           | The sides of the deck and the aprons (`porch-deck-builder.ts`), the beams (`porch-support-builder.ts`), and the trim and gable ends of the porch roof (`core/scene/porch-roof-node.ts`). Columns, piers, the railing, and the ceiling have surfaces of their own.                                                                                                                  |
| Period presets                               | `core/registries/porch-presets.ts` names no material. A new porch is wood.                                                                                                                                                                                                                                                                                                         |
| Patterns by material                         | `core/registries/surface-patterns.ts` has floor patterns and roofing only. No brick or stone pattern exists.                                                                                                                                                                                                                                                                       |

## Review Focus

1. An unknown id never reaches the engine and is never lost: it is kept in the file (Cycle 2), resolves to wood in the derived parts (Cycle 6), and the inspector shows it as one more option, "Unknown material (<id>)", with the hint "Drawn as wood", without writing (Cycle 10).
2. A porch with no material stored asks the provider for exactly the roles and the paint entries it asked for before. The one difference a test may see is the surface a base mesh or a flight mesh carries for a click (Cycles 8 and 9).
3. A porch whose trim or steps were painted before the change looks the same after it: the base of a wood deck falls back to the trim finish, and a flight falls back to the steps finish. A masonry base does not take the trim finish. Whether a base takes it is a field of the registry entry, in core, because the Finish section will ask the same question (see the seam section).
4. A parameter edit that leaves `deckMaterial` out clears it. That is right for the command (Cycle 3), so every sender in the inspector must spread the stored parameters; Cycle 10 pins it from the inspector.
5. The first click on a flight still picks the steps of the porch, through `wholeSurfaceOf` (Cycle 9). Nothing in `bridge/` changes.
6. No place outside "The schema revision" names N.

---

## Part A: the stored material (core)

### Cycle 1: The porch material registry names wood and masonry and resolves any stored id

- **Behavior:** a registry of porch materials holds one entry for wood and one for masonry. `porchMaterialFor` gives the entry of a stored value, and the wood entry for an absent value and for an id the registry does not hold (decisions 2 and 3).
- **Test file:** new `core/registries/porch-materials.test.ts`, in the form of `core/registries/gutter-liners.test.ts` (imports from `../index`).
- **Implementer may touch:** new `core/registries/porch-materials.ts`; `core/index.ts` (exports, beside the other registries).
- **Public signatures:**

  ```ts
  // core/registries/porch-materials.ts, all exported from core/index.ts
  export type PorchMaterialId = 'wood' | 'masonry'
  export interface PorchMaterialEntry extends RegistryEntry {
    id: PorchMaterialId
    name: string
  }
  export const PORCH_MATERIAL_REGISTRY_VERSION = 1
  export const DEFAULT_PORCH_MATERIAL_ID: PorchMaterialId = 'wood'
  export const builtinPorchMaterials: Registry<PorchMaterialEntry>
  export function porchMaterialFor(id: string | undefined): PorchMaterialEntry
  ```

- **RED cases:**
  - the registry has exactly the entries `wood` and `masonry`, in that order in `Object.values(builtinPorchMaterials.entries)` (the selects list them in this order), and each entry sits under its own id;
  - the version is 1; `DEFAULT_PORCH_MATERIAL_ID` is `wood`;
  - `it.each`: `wood` is named "Wood", `masonry` is named "Masonry";
  - `porchMaterialFor('masonry').id` is `masonry`; `porchMaterialFor('wood').id` is `wood`;
  - `porchMaterialFor(undefined)`, `porchMaterialFor('stone')`, `porchMaterialFor('')`, `porchMaterialFor('Masonry')`, `porchMaterialFor('constructor')`, and `porchMaterialFor('__proto__')` all give the wood entry.
- **Sweeps and fixtures in the same RED step:** none.
- **GREEN approach:** follow `gutter-liners.ts`: a private `Readonly<Record<PorchMaterialId, PorchMaterialEntry>>` so the compiler rejects a missing id, `createRegistry(PORCH_MATERIAL_REGISTRY_VERSION, Object.values(...))`, and a resolver built on `getEntry` (it uses `Object.hasOwn`, which is why `constructor` gives wood). The registry is not added to `Project.registryVersions`.
- **Commit subjects:**
  - `test: pin that the porch material registry names wood and masonry and resolves any stored id`
  - `feat: add a registry of porch materials with wood and masonry`
- [ ] RED, GREEN, BLUE

### Cycle 2: A porch stores the material of its deck and of each flight

- **Behavior:** `Porch.deckMaterial` and `PorchSteps.material` are optional strings in the plan file at revision N. They survive a save and a load, an absent field writes no key, an id the build does not know is kept as written, and a value that is not a string is refused (decisions 1, 2, 10).
- **Test files:** new `core/format/codec/encode-document-porch-materials.test.ts`, in the form of `core/format/codec/encode-document-porch-roof-profile.test.ts` (`// @vitest-environment node`; `failureKindOf`, `valueOf`, `writtenDocument` from `tests/format/schema-revision-test-support`; `CURRENT_SCHEMA_REVISION`, `createEmptyProject`, `createFloor`, `decodeDocument`, `encodeDocument` from `../../index`; `samplePorch` and `sampleFlight` from `../../porch/porch-samples-test-support`; a local `REVISION_WITH_PORCH_MATERIALS`); `tests/format/schema-drift.test.ts` (the reminder); `core/porch/create-porch.test.ts` (new cases).
- **Implementer may touch:** `core/model/porch.ts`; `core/porch/create-porch.ts`; `core/model/factories.ts`; `schema/README.md`; and, only as the output of `pnpm schema:generate`, new `schema/19/revision-N/vernacular.schema.json`, `core/format/generated/current-schema-validator.js`, `core/format/generated/tolerant-schema-validator.js`, `core/model/known-keys.json`.
- **Public signatures:**

  ```ts
  // core/model/porch.ts
  export interface PorchSteps {
    // id, edgeId, position, width, treadDepth as today
    /** PorchMaterial id of the flight. Absent: wood. */
    material?: string
  }
  export interface Porch {
    // the fields of today
    /** PorchMaterial id of the deck. Absent: wood. */
    deckMaterial?: string
  }
  // core/porch/create-porch.ts
  export interface NewPorchOptions {
    // the options of today
    deckMaterial?: string
  }
  ```

  `NewPorchSteps extends Omit<PorchSteps, 'id'>`, so a new flight takes `material` with no further change.

- **RED cases:**
  - a porch with `deckMaterial: 'masonry'`, one flight with `material: 'masonry'`, and one flight with no material decodes equal to itself after an encode;
  - the written document holds `deckMaterial` on the porch and `material` on the first flight, and the second flight has no `material` key;
  - a porch with neither field writes neither key (`not.toHaveProperty`), so a plan that nobody edits is written as before;
  - `deckMaterial: 'stone'` and a flight `material: 'stone'` (ids this build does not know) survive the round trip unchanged, and so does an empty string;
  - a damaged value is refused with the failure kind `'format-rules'`: `deckMaterial` of `7`, `null`, `{}`; a flight `material` of `7`, `[]`;
  - `CURRENT_SCHEMA_REVISION` is at least `REVISION_WITH_PORCH_MATERIALS`;
  - `createPorch({ ..., deckMaterial: 'masonry' })` stores it, `createPorch` without it leaves no `deckMaterial` key, and a flight given with `material: 'masonry'` keeps it.
- **Sweeps and fixtures in the same RED step:** the reminder in `tests/format/schema-drift.test.ts` (its title and `expect(SCHEMA_REVISION).toBe(...)`) moves to revision N. No fixture file changes: every stored fixture stays valid because the fields are optional.
- **GREEN approach:** add the two fields with the JSDoc above (the generator copies it into the schema as the description, as it does for `Bay.type`); copy `deckMaterial` in `createPorch` only when it is given, as the other optional fields are copied; raise `CURRENT_SCHEMA_REVISION` and add one sentence to its doc comment; run `pnpm schema:generate`, then `pnpm schema:check`; add one sentence to `schema/README.md` after the sentence about revision 6. The fields have no `minLength` and no list of ids. Check with `git status` that no published schema folder changed.
- **Commit subjects:**
  - `test: pin that a porch stores the material of its deck and of each flight across a save`
  - `feat: store the material of a porch deck and of each flight of steps`
- [ ] RED, GREEN, BLUE

### Cycle 3: The deck material is a porch parameter

- **Behavior:** `deckMaterial` is one of the parameters of a porch. `floor/set-porch-parameters` sets it, clears it when the parameters leave it out, and one undo step restores it (decision 5).
- **Test files:** `core/porch/porch-parameters.test.ts`; `core/commands/handlers/set-porch-parameters.test.ts` (or a new `set-porch-parameters-deck-material.test.ts` beside it if the file would pass 300 lines; use `porch-commands-test-support.ts`).
- **Implementer may touch:** `core/model/porch.ts` (`PorchParameters` only); `core/porch/porch-parameters.ts`; the doc comment of `porchWithParameters` in `core/porch/porch-rules.ts`; doc comments in `core/commands/handlers/porch-commands.ts` that count the parameters.
- **Public signatures:**

  ```ts
  // core/model/porch.ts
  export type PorchParameters = Pick<
    Porch,
    'deckDrop' | 'plateHeight' | 'wallTie' | 'supports' | 'railing' | 'roof' | 'deckMaterial'
  >
  // unchanged
  export function porchParametersOf(source: PorchParameters): PorchParameters
  export function setPorchParameters(floorId: string, porchId: string, parameters: PorchParameters)
  ```

- **RED cases:**
  - `porchParametersOf` of a porch that stores every parameter gives seven keys, `deckMaterial` among them with its stored value;
  - `porchParametersOf` of a porch with no deck material gives no `deckMaterial` key;
  - the command with `{ ...porchParametersOf(porch), deckMaterial: 'masonry' }` stores `masonry`, and the name, the outline, the steps (a flight with `material: 'masonry'` included), and the extensions stay;
  - the command with parameters that leave `deckMaterial` out, on a porch that stores `masonry`, leaves no `deckMaterial` key;
  - undo after a set brings back a porch with no key; undo after a clear brings `masonry` back;
  - `deckMaterial: 'stone'` is accepted and stored as given, with no refusal;
  - an edit of `deckDrop` sent as `{ ...porchParametersOf(porch), deckDrop }` keeps `deckMaterial`.
- **Sweeps and fixtures in the same RED step:** in `core/porch/porch-parameters.test.ts` the list `SIX_PARAMETERS` gains `deckMaterial` and takes a name that fits. Three cases compare the sorted keys with it, and each builds its sample porch with no deck material today: "gives the six parameters of a porch that stores all of them" (line 41), "gives no key of the porch that is not a parameter" (line 63), and "leaves out the named parameter and keeps the others" (line 74). All three store a deck material in their sample porch, or they fail at GREEN, where the implementer may not edit a test. The title and the `toEqual` of the first case follow. `REMOVABLE` stays as it is: the deck material is cleared by leaving it out, not through `porchParametersWithout`. Grep `SIX_PARAMETERS`, "six parameters", and a `toEqual` on the result of `porchParametersOf` before the commit.
- **GREEN approach:** add `'deckMaterial'` to the `Pick` and `deckMaterial: true` to `PARAMETER_KEY_FLAGS` (the `satisfies` clause makes the compiler ask for it); `porchParametersOf` and `porchWithParameters` then carry and clear it with no further code. Rewrite the doc comments that say "six". Add no rule.
- **Commit subjects:**
  - `test: pin that the deck material is a porch parameter that one command sets and clears`
  - `feat: set and clear the deck material of a porch with its other parameters`
- [ ] RED, GREEN, BLUE

### Cycle 4: A flight keeps its material through every edit that copies flights (pin)

- **Behavior:** no edit of a porch drops the material of a flight it does not replace (decision 5). This is a pin: one `test:` commit that passes at once, with no product code. If a case fails, stop and report: the fix is then a cycle of its own.
- **Test file:** new `core/porch/porch-flight-material-kept.test.ts` (a second file under `core/commands/handlers/` if the command cases read better there). The arm case takes its setup from `core/porch/porch-arm-flights.test.ts`: a porch on the south face of the house from `houseWalls`, a project from `projectWithPorches`, and an entry bay that splits the south edge.
- **Implementer may touch:** nothing.
- **Public signatures (all exist):** `setPorchSteps(floorId, porchId, steps: PorchSteps[])`, `setPorchOutline(floorId, porchId, outline: PorchEdge[])`, `setPorchOutlineAndSteps(floorId, porchId, { outline, steps })`, `removePorchSteps(floorId, porchId, stepsId)`, `setPorchParameters(...)`, `setPorchRoofForm(...)`; `porchArmPlacement(project, { floorId, porchId }, corners)`, which gives `{ outline, steps }` or `{ refusal }`; `stepsFittedTo(porch: Porch, outline: readonly PorchEdge[]): PorchSteps[]`; `flightsSlidApart(flights: readonly PorchSteps[], length: number): PorchSteps[]`; `flightFittedTo(flight: PorchSteps, length: number): PorchSteps`; `woundStoredPorch(porch: Porch): Porch`; `porchOnWoundOutline(porch, wound)`; `acceptedPorch(porch: Porch): Porch | undefined`.
- **Cases (each starts from a porch with one masonry flight and one flight with no material, both on one edge):**
  - a `setPorchSteps` that changes the width of the masonry flight keeps `masonry`, and the other flight still has no key;
  - a `setPorchOutline` that moves the edge of the flights outward, with room for them, keeps both. This command keeps the stored positions and only checks them, so the case must not shorten that edge below what the flights need: the rules would refuse it, and the pin would stop with a false failure;
  - a `setPorchOutlineAndSteps` with that edge made shorter, still with room for both flights, and the steps from `stepsFittedTo(porch, outline)` keeps both. This is the path of a handle drag in the editor;
  - `porchArmPlacement` of an arm that splits the edge of the flights and covers neither of them gives steps that keep both materials, each flight on the edge that is there now, and the `setPorchOutlineAndSteps` that sends the placement stores them;
  - the porch also stores `deckMaterial: 'masonry'`, and each command above and below keeps it, except a `setPorchParameters` that leaves it out (Cycle 3);
  - `stepsFittedTo`, `flightsSlidApart`, and `flightFittedTo` keep both;
  - `woundStoredPorch` of a porch stored clockwise keeps both, and so does the porch that `acceptedPorch` gives;
  - `removePorchSteps` of the other flight keeps `masonry` on the one that stays;
  - `setPorchParameters`, sent with the stored parameters spread, and `setPorchRoofForm` keep both;
  - a flight with `material: 'stone'` keeps `stone` through `setPorchSteps`.
- **Commit subject:** `test: pin that a flight keeps its material through every edit that copies flights`
- [ ] pin commit

### Cycle 5: A new flight starts in the material of its deck

- **Behavior:** the flight that `withNewPorchSteps` adds carries the deck material of its porch when the porch stores one that is not `wood`. On a deck with no material, or with `wood`, the new flight has no `material` key, as today (decision 4).
- **Test file:** new `core/porch/new-porch-steps-material.test.ts`.
- **Implementer may touch:** `core/porch/new-porch-steps.ts`.
- **Public signatures (unchanged):**

  ```ts
  export interface NewFlightPlace {
    readonly edgeId: string
    readonly position: number
  }
  export function startingFlightPlace(porch: Porch): NewFlightPlace | undefined
  export function withNewPorchSteps(porch: Porch, at: NewFlightPlace): PorchSteps[] | undefined
  ```

- **RED cases (the new flight is the last entry of the result):**
  - on a porch with `deckMaterial: 'masonry'` the new flight has `material: 'masonry'`;
  - on a porch with no deck material the new flight has no `material` key (`'material' in flight` is false);
  - on a porch with `deckMaterial: 'wood'` the new flight has no `material` key;
  - on a porch with `deckMaterial: 'stone'` the new flight has `material: 'stone'`: the stored id is copied, not the resolved one, so a newer build shows the flight in the material of its deck;
  - the flights that were there keep what they had: a flight with no material on a masonry deck still has no key;
  - the same holds for a porch stored clockwise.
- **Sweeps and fixtures in the same RED step:** none. The tests that pin a whole new flight with `toEqual` use porches with no deck material, and stay.
- **GREEN approach:** `newFlightOn` already has three parameters, so spread the material onto its result in `withNewPorchStepsAt`: a private function gives `{ material: wound.deckMaterial }` when the field is present and is not `DEFAULT_PORCH_MATERIAL_ID`, else `{}`. This is the one comparison with a literal id that the Global Constraints allow. The preview, the ghost, and the placement take the flight from here and need no change.
- **Commit subjects:**
  - `test: pin that a new flight of porch steps starts in the material of its deck`
  - `feat: start a new flight of porch steps in the material of its deck`
- [ ] RED, GREEN, BLUE

## Part B: the 3D view (core and engine)

### Cycle 6: The deck and each flight derive with the material they resolve to

- **Behavior:** the derived deck and each derived flight carry the id of a material this build knows: the stored one, or `wood` for an absent or unknown value. A flight does not follow its deck. The material changes no number of the geometry (decisions 4 and 6).
- **Test file:** new `core/porch/porch-derived-materials.test.ts` (uses `samplePorch`, `sampleFlight`, `SAMPLE_PORCH_CONTEXT`, `porchLevels`).
- **Implementer may touch:** `core/porch/porch-deck.ts`; `core/porch/porch-steps.ts`.
- **Public signatures:**

  ```ts
  // core/porch/porch-deck.ts
  export interface PorchDeck {
    // outline, edge, parts, top, bottom as today
    /** The material the deck resolves to. Always one this build knows. */
    material: PorchMaterialId
  }
  export function porchDeck(porch: Porch, levels: PorchLevels): PorchDeck // unchanged
  // core/porch/porch-steps.ts
  export interface PorchFlight {
    // stepsId, edgeId, riserCount, riserHeight, bottom, treads as today
    /** The material the flight resolves to. Always one this build knows. */
    material: PorchMaterialId
  }
  export function porchFlights(porch: Porch, levels: PorchLevels): PorchFlight[] // unchanged
  // core/scene/porch-scene-node.ts, unchanged: the node spreads the derived parts
  export function porchSceneNode(porch: Porch, context: PorchNodeContext): PorchSceneNode
  ```

- **RED cases:**
  - the deck of a porch with no deck material is `wood`; with `masonry` it is `masonry`; with `stone` it is `wood`;
  - a porch with a masonry deck, one flight with no material, and one flight with `masonry` gives flights `wood` and `masonry`, in the order of the stored flights;
  - a masonry flight on a deck with no material is `masonry`;
  - a flight with `stone` is `wood`;
  - a flight with no tread (the deck at the grade) still carries its material;
  - `porchSceneNode(porch, context)` gives `node.deck?.material` and `node.flights[i].material` with the same values;
  - the deck and the flights of the sample porch stored as masonry equal those of the sample porch with no material once `material` is left out of the comparison.
- **Sweeps and fixtures in the same RED step:** none expected. Grep the tests and test-support files for a `PorchDeck` or `PorchFlight` literal (`riserCount:`, `parts:`) to confirm; a literal found there gains `material`.
- **GREEN approach:** `material: porchMaterialFor(porch.deckMaterial).id` in `porchDeck`, and `material: porchMaterialFor(flight.material).id` where `flightOnEdge` builds the flight. `PorchApron` gains nothing: the builder of Cycle 8 reads the material of the deck.
- **Commit subjects:**
  - `test: pin that the derived porch deck and flights carry the material they resolve to`
  - `feat: derive the porch deck and each flight with the material it resolves to`
- [ ] RED, GREEN, BLUE

### Cycle 7: The 3D view draws the deck top and each flight in the look of its material

- **Behavior:** the top of the deck and each flight ask the material provider for the role of their material: `decking` for wood and `masonry` for masonry. One table keyed by material replaces `PORCH_PART_ROLES` (decision 6). The sides of the deck and the aprons do not change in this cycle.
- **Test files:** new `engine/scene/porch-material-roles.test.ts`; `engine/scene/porch-deck-builder.test.ts`; `engine/scene/porch-steps-builder.test.ts`.
- **Implementer may touch:** new `engine/scene/porch-material-roles.ts`; `engine/scene/porch-deck-builder.ts`; `engine/scene/porch-steps-builder.ts`; delete `engine/scene/porch-part-roles.ts`.
- **Public signatures:**

  ```ts
  // engine/scene/porch-material-roles.ts
  /** The neutral role the top of a deck and a flight ask for, by material. */
  export const PORCH_MATERIAL_ROLES: Readonly<Record<PorchMaterialId, SurfaceRole>>
  // wood: 'decking', masonry: 'masonry'
  // unchanged
  export function buildPorchDeck(node: PorchSceneNode, materials: MaterialProvider): THREE.Group
  export function buildPorchSteps(node: PorchSceneNode, materials: MaterialProvider): THREE.Group
  ```

  Test helpers that exist: `porchNodeOf(porch, floorElevation?)`, `samplePorchNode(overrides?, floorElevation?)`, and `meshesDrawnWith(group, name)` in `engine/scene/porch-node-test-support.ts`; `RecordingProvider` and `materialNameOf(role, ref)`.

- **RED cases:**
  - the table gives `decking` for `wood` and `masonry` for `masonry`, and has no other key;
  - the top of a deck with no material is drawn with `materialNameOf('decking', node.surfaces.floor)`;
  - the top of a masonry deck is drawn with `materialNameOf('masonry', node.surfaces.floor)`, and no mesh of that porch is drawn with the decking name;
  - a porch with one masonry flight and one flight with no material gives one flight mesh in the masonry role and one in the decking role;
  - a deck and a flight stored as `stone` are drawn in the decking role;
  - the positions of the top mesh and of the flight meshes are the same for wood and for masonry.
- **Sweeps and fixtures in the same RED step:** delete `engine/scene/porch-part-roles.test.ts`. In `engine/scene/porch-steps-builder.test.ts` (the import and its two uses, near lines 20, 43, 121) and `engine/scene/porch-deck-builder.test.ts` (near lines 8, 47, 156) replace `PORCH_PART_ROLES.steps` and `PORCH_PART_ROLES.deck` with `PORCH_MATERIAL_ROLES.wood`. Grep `PORCH_PART_ROLES` and `porch-part-roles` in the whole tree; no test may name them after the RED commit.
- **GREEN approach:** the top mesh takes `role: PORCH_MATERIAL_ROLES[deck.material]` and a flight mesh takes `role: PORCH_MATERIAL_ROLES[flight.material]`. Delete `porch-part-roles.ts`. The `Record` type makes the compiler ask for a row when the registry gains a material.
- **Commit subjects:**
  - `test: pin that the 3D view draws the porch deck top and each flight in the look of its material`
  - `feat: draw the porch deck top and each flight in the neutral look of its material`
- [ ] RED, GREEN, BLUE

### Cycle 8: The base of a deck is a part with its own finish, masonry on a masonry deck

- **Behavior:** the sides of the deck, its underside, and the aprons are the base of the porch, a paint surface of their own with the key `porch-part:<porchId>:base`. A click on them picks the base. On a wood deck the base is drawn in the `trim` role and, with no finish of its own, with the finish of the trim. On a masonry deck it is drawn in the `masonry` role and never with the finish of the trim (decision 7).
- **Test files:** `core/paint/porch-paint-keys.test.ts`; `core/scene/porch-scene-node.test.ts`; `core/registries/porch-materials.test.ts`; `engine/scene/porch-material-roles.test.ts`; `engine/scene/porch-deck-builder.test.ts`; new `engine/scene/porch-deck-base.test.ts` for the new cases; `engine/scene-view/porch-element-builder.test.ts`; the test-support file `engine/scene/porch-pier-lead-test-support.ts`.
- **Implementer may touch:** `core/model/paint.ts` (`PorchPart`); `core/scene/porch-scene-node.ts`; `core/registries/porch-materials.ts`; `engine/scene/porch-material-roles.ts`; `engine/scene/porch-deck-builder.ts`; `engine/scene-view/porch-element-builder.ts`.
- **Public signatures:**

  ```ts
  // core/model/paint.ts
  export type PorchPart = 'columns' | 'piers' | 'steps' | 'railing' | 'trim' | 'base'
  // core/scene/porch-scene-node.ts
  export interface PorchSurfaces {
    // floor, ceiling, columns, piers, steps, railing, trim as today
    base: SurfaceRef // porchPartSurface(porchId, 'base')
  }
  // core/registries/porch-materials.ts: one new field of the entry
  export interface PorchMaterialEntry extends RegistryEntry {
    id: PorchMaterialId
    name: string
    /** Whether the base of a deck of this material, with no finish of its own, takes the trim finish. */
    baseTakesTrimFinish: boolean
  }
  // wood: true, masonry: false
  // engine/scene/porch-material-roles.ts
  /** The neutral role the base of a deck asks for, by material. */
  export const PORCH_BASE_ROLES: Readonly<Record<PorchMaterialId, SurfaceRole>>
  // wood: 'trim', masonry: 'masonry'
  // engine/scene/porch-deck-builder.ts
  export function buildPorchDeck(
    node: PorchSceneNode,
    materials: MaterialProvider,
    paint?: Project['paint'],
  ): THREE.Group
  // core, exists
  export function surfaceDrawnAs(
    paint: Project['paint'],
    surface: SurfaceRef,
    fallback?: SurfaceRef,
  ): SurfaceRef
  ```

- **RED cases:**
  - `surfaceKey(porchPartSurface('p', 'base'))` is `porch-part:p:base`, and it is a paint key of porch `p`;
  - `node.surfaces.base` is `{ kind: 'porch-part', porchId, part: 'base' }`;
  - the wood entry has `baseTakesTrimFinish: true` and the masonry entry has `false`; `porchMaterialFor('stone').baseTakesTrimFinish` is true, as for wood;
  - `PORCH_BASE_ROLES` gives `trim` for `wood` and `masonry` for `masonry`, and has no other key;
  - every sides mesh and apron mesh carries `node.surfaces.base` in `userData.surface`, for a wood deck and for a masonry deck, with paint and without;
  - wood deck, no paint given (two arguments): the base is drawn with `materialNameOf('trim', node.surfaces.base)`;
  - wood deck, the paint holds an entry for the trim only: the base is drawn with `materialNameOf('trim', node.surfaces.trim)`;
  - wood deck, the paint holds entries for the trim and for the base: the base is drawn with `materialNameOf('trim', node.surfaces.base)`;
  - masonry deck, no paint: `materialNameOf('masonry', node.surfaces.base)`;
  - masonry deck, the paint holds an entry for the trim only: still `materialNameOf('masonry', node.surfaces.base)`;
  - masonry deck, the paint holds an entry for the base: `materialNameOf('masonry', node.surfaces.base)`;
  - the positions of the sides mesh and of each apron mesh are the same for wood and for masonry;
  - the top mesh keeps `node.surfaces.floor` in every case;
  - through `porchBuilder`, a wood porch in a context whose paint holds a trim entry draws its base with the trim surface, so the element builder passes the paint on.
- **Sweeps and fixtures in the same RED step:**
  - `core/paint/porch-paint-keys.test.ts`: `PORCH_PARTS` gains `'base'`;
  - `core/scene/porch-scene-node.test.ts` (near lines 74 to 88): the `toEqual` on `surfaces` gains `base`, and the title "references the floor, the ceiling, and the five parts of the porch for paint" says six;
  - `engine/scene/porch-deck-builder.test.ts` (near lines 161 to 168 and 229 to 236): the sides and the aprons are now found with `materialNameOf('trim', node.surfaces.base)` and carry the base surface;
  - `engine/scene/porch-pier-lead-test-support.ts` (near line 41): `deckAndApronFacesOf` finds the meshes with `materialNameOf('trim', node.surfaces.base)`;
  - grep `surfaces.trim` under `engine/` and `tests/` for any other test that finds the deck sides by the trim surface.
- **GREEN approach:** add `'base'` to `PorchPart` and `base: porchPartSurface(porchId, 'base')` to `porchSurfaces`. In the deck builder, replace the fixed trim role and trim surface of the sides and the aprons with a small value built once for each call: `role: PORCH_BASE_ROLES[material]`, `ref: surfaceDrawnAs(paint, surfaces.base, porchMaterialFor(material).baseTakesTrimFinish ? surfaces.trim : undefined)`, and `pickRef: surfaces.base`, as `roof-builder.ts` does for a plane. Add `baseTakesTrimFinish` to the two entries of the registry. The fallback rule is data of the entry, so the builder compares no id. It lives in core and not in the engine table because `porchFinishSurfaces` (core) has to ask the same question for the Trim button of the Finish section, and `core/` cannot import `engine/`. The material is `node.deck?.material`, and `DEFAULT_PORCH_MATERIAL_ID` for a node with no deck (such a node has no aprons). Keep each function at three parameters by passing one object. `porch-element-builder.ts` passes `context.paint` as the third argument.
- **Commit subjects:**
  - `test: pin that the base of a porch deck is a part with its own finish`
  - `feat: give the base of a porch deck its own finish, masonry on a masonry deck`
- [ ] RED, GREEN, BLUE

### Cycle 9: Each flight takes its own finish and falls back to the finish of the steps

- **Behavior:** each flight is a paint surface of its own, `porch-part:<porchId>:steps:<stepsId>`. A flight with no finish of its own is drawn with the finish of the steps, and with neither it shows the neutral look of its material. A flight mesh carries its own surface for a click, and the whole of that surface is the steps surface. The paint entry of a flight belongs to the porch: it goes when the porch is removed and stays when the flight is removed (decisions 8 and 9).
- **Test files:** new `core/paint/porch-flight-surface.test.ts`; `core/paint/whole-surface.test.ts`; `engine/scene/porch-steps-builder.test.ts`; new `engine/scene/porch-steps-finish.test.ts` for the new cases; `engine/scene-view/porch-element-builder.test.ts`; a command case in `core/commands/handlers/remove-porch.test.ts` and in `core/commands/handlers/add-and-remove-porch-steps.test.ts`.
- **Implementer may touch:** `core/model/paint.ts`; `core/scene/porch-node-id.ts`; `core/paint/whole-surface.ts`; `core/index.ts`; `engine/scene/porch-steps-builder.ts`; `engine/scene-view/porch-element-builder.ts`.
- **Public signatures:**

  ```ts
  // core/model/paint.ts: the porch-part member of SurfaceRef
  | { kind: 'porch-part'; porchId: string; part: PorchPart; stepsId?: string }
  // core/scene/porch-node-id.ts, exported from core/index.ts
  /** The paint surface of one flight of the steps of a porch. */
  export function porchFlightSurface(porchId: string, stepsId: string): SurfaceRef
  // { kind: 'porch-part', porchId, part: 'steps', stepsId }
  // core/paint/whole-surface.ts, unchanged signature
  export function wholeSurfaceOf(ref: SurfaceRef): SurfaceRef
  // engine/scene/porch-steps-builder.ts
  export function buildPorchSteps(
    node: PorchSceneNode,
    materials: MaterialProvider,
    paint?: Project['paint'],
  ): THREE.Group
  ```

- **RED cases:**
  - `surfaceKey(porchFlightSurface('p', 's1'))` is `porch-part:p:steps:s1`; `surfaceKey(porchPartSurface('p', 'steps'))` is still `porch-part:p:steps`;
  - `surfaceKeyOwnerId` of the flight key is `p`, and `isPorchPaintKey(key, 'p')` is true;
  - `wholeSurfaceOf(porchFlightSurface('p', 's1'))` equals `porchPartSurface('p', 'steps')`; `wholeSurfaceOf` of the steps surface and of the base surface gives the same ref back;
  - removing the porch removes the paint entry of a flight; removing the flight keeps it, and the entry of the steps stays too;
  - each flight mesh carries `porchFlightSurface(porchId, flight.stepsId)` in `userData.surface`, with paint and without;
  - no paint given (two arguments): a flight is drawn with `materialNameOf(role, porchFlightSurface(...))`, where the role follows its material;
  - the paint holds an entry for the steps only: every flight is drawn with `materialNameOf(role, node.surfaces.steps)`;
  - the paint holds an entry for one flight and for the steps: that flight is drawn with its own surface and the other with the steps surface;
  - the paint holds an entry for one flight only: the other flight is drawn with its own surface, in its neutral look;
  - a masonry flight drawn with the steps finish still asks for the `masonry` role;
  - through `porchBuilder`, a porch in a context whose paint holds a steps entry draws its flights with the steps surface.
- **Sweeps and fixtures in the same RED step:** `engine/scene/porch-steps-builder.test.ts` (near lines 115 to 123) pins `userData.surface` to `node.surfaces.steps` and the material name to the steps surface; both move to the flight surface. Check `engine/scene/placement-ghost-matches-placed-flight.test.ts` and the other two-argument callers of `buildPorchSteps` for a mesh found by the steps surface.
- **GREEN approach:** in `porchSurfaceKeyParts`, the `porch-part` case appends `stepsId` with the helper `withOptionalPart`. `wholeSurfaceOf` returns a `porch-part` ref with a `stepsId` without it. The steps builder gives each flight `ref: surfaceDrawnAs(paint, own, node.surfaces.steps)` and `pickRef: own`. `porch-element-builder.ts` passes `context.paint`. `PORCH_KEY_KINDS` and the removal of paint keys need no change. Nothing in `bridge/` changes: `paintTargetFor` already picks the whole surface on the first click and the picked one on a selected element.
- **Commit subjects:**
  - `test: pin that each flight of porch steps takes its own finish and falls back to the steps`
  - `feat: give each flight of porch steps its own finish under the finish of the steps`
- [ ] RED, GREEN, BLUE

## Part C: the inspector (editor)

### Cycle 10: The inspector chooses the material of the deck and of each flight

- **Behavior:** the deck fields of the porch inspector show a select "Deck material" after "Wall tie", and each flight shows a select "Material" after "Tread depth". Each lists the registry entries by name. A choice stores the id of the entry in one undo step, and the 3D view follows. When the stored id is present and the registry does not hold it, the select has one more option, first in the list, with the stored id as its value and the text `Unknown material (<id>)`. That option is selected, the field shows the hint "Drawn as wood" as the accessible description of the select, and nothing is written until the user chooses. Choosing Wood or Masonry replaces the id, and the extra option and the hint go away (decision 11).
- **Test files:** new `editor/elements/porch/porch-inspector-materials.test.tsx` (uses `renderPorch`, `storedPorch`, `PORCH_REF` from `porch-inspector-test-support.tsx`, `samplePorch` and `sampleFlight`); `editor/elements/porch/porch-steps-props.test.ts`; `editor/elements/porch/porch-steps-list.test.tsx`.
- **Implementer may touch:** new `editor/elements/porch/porch-material-field.tsx`; `editor/elements/porch/porch-deck-fields.tsx`; `editor/elements/porch/porch-steps-list.tsx`; `editor/elements/porch/porch-steps-props.ts`; the stories `porch-deck-fields.stories.tsx`, `porch-steps-list.stories.tsx`, `porch-inspector.stories.tsx` and their fixtures (a new required prop needs a value there). Not `porch-inspector.tsx` unless a prop cannot reach the list without it; then keep the edit to the lines that pass the prop, because the other branch edits that file.
- **Public signatures:**

  ```ts
  // editor/elements/porch/porch-material-field.tsx
  export interface PorchMaterialFieldProps {
    selectId: string
    label: string
    /** The stored id. Absent: the field shows "Wood". Not in the registry: the field shows one more option that names it. */
    material: string | undefined
    onChange: (id: string) => void
  }
  export function PorchMaterialField(props: PorchMaterialFieldProps): ReactElement
  // editor/elements/porch/porch-steps-list.tsx: one new prop
  export interface PorchStepsListProps {
    // the props of today
    /** A choice in a flight, as the whole list, sent as one command. Never throws. */
    onPressSteps: (steps: PorchSteps[]) => void
  }
  // private, same file: one new prop
  type FlightGroupProps = {
    // the props of today
    onPressFlight: (flight: PorchSteps) => void
  }
  // unchanged
  export interface PorchPartProps {
    porch: Porch
    units: UnitSystem
    onCommit: (parameters: PorchParameters, apply: ApplyCommand) => CommitOutcome
    onPress: (parameters: PorchParameters) => void
  }
  ```

  The ids of the selects: `porch-deck-material-${porch.id}` and `porch-steps-${porchId}-${flight.id}-material`. Tests find them by role: `getByRole('combobox', { name: 'Deck material' })`, and, inside the group of a flight (`getByRole('group', { name: <flight name> })`), `getByRole('combobox', { name: 'Material' })`.

- **RED cases:**
  - "Deck material" shows "Wood" for a porch with no deck material and "Masonry" for a porch that stores `masonry` (`toHaveDisplayValue`), and its options are "Wood" and "Masonry" in that order;
  - choosing "Masonry" stores `deckMaterial: 'masonry'` and keeps every other parameter; one undo brings back a porch with no key;
  - choosing "Wood" on a masonry deck stores `deckMaterial: 'wood'`;
  - a porch with no deck material, with `wood`, or with `masonry` has exactly the two options;
  - a porch with `deckMaterial: 'stone'` has three options, the first with the value `stone` and the text "Unknown material (stone)"; that option is the display value, and rendering sends no command;
  - the select of an unknown id, on the deck or on a flight, has the accessible description "Drawn as wood"; with `wood`, `masonry`, or no id it has none;
  - in the story of the unknown deck material, the closed select is wide enough for its text at the content width of the inspector;
  - on that porch, choosing "Wood" stores `deckMaterial: 'wood'`, and the select then has exactly the two options; choosing "Masonry" instead stores `masonry`;
  - on a masonry deck, a change of the wall tie, a change of the deck drop, and turning the railing off and on each keep `deckMaterial: 'masonry'`;
  - each flight shows "Material" after "Tread depth" and before "Remove" (the order of the controls in the group);
  - with two flights, choosing "Masonry" in the second stores `material: 'masonry'` on that flight only, in one undo step, and the first flight and the deck keep what they had;
  - a flight with `material: 'stone'` shows the unknown option the same way, sends no command on render, and stores `wood` on that flight only when "Wood" is chosen; the other flight has exactly the two options;
  - `porchStepsListProps(...)` gives an `onPressSteps` that dispatches `setPorchSteps(floor.id, porch.id, steps)` once, the way its `onRemove` dispatches;
  - the selects are in the tab order after the field before them, and a change by the keyboard works as a pointer choice does.
- **Sweeps and fixtures in the same RED step:** every test and story that renders `PorchStepsList` directly gains `onPressSteps` (grep `<PorchStepsList` and `PorchStepsListProps`); the test-support files of the steps list follow. Existing tests that count or order the controls of a flight group or of the deck fields (grep `Tread depth` and `Wall tie` in `editor/elements/porch/*.test.tsx`) are checked.
- **GREEN approach:** `PorchMaterialField` is the body of `LinerField`: `Field` from `../../design-system`, a plain `<select>`, and one `<option>` for each entry of `builtinPorchMaterials`. The stored id is unknown when it is present and `porchMaterialFor(material).id` differs from it; an empty string counts, and no case pins its text. For an unknown id the field puts one option before the entries, with the stored id as its value and the text `Unknown material (${material})`, passes `hint="Drawn as wood"` to `Field`, and the value of the select is the stored id. One private "is unknown" check decides both the option and the hint. The hint is not part of the option text, because a closed select cuts off text that does not fit, and `Field` wraps its hint. In every other case the value is `porchMaterialFor(material).id`. Keep the option list in a small private function so the component stays short. The reason for the option, for the comment over it: with "Wood" shown for a stored `stone`, a browser sends no `change` when the user picks "Wood", so the user could not store it without choosing "Masonry" first, and nothing would say that the file holds another material. A unit test does not show that fault (see the facts table), so the option is pinned by its presence.

  `PorchDeckFields` is at 39 of 40 lines. First move the `Segmented` for the wall tie, with `currentTie` and `chooseTie`, into a private `WallTieField` in the same file (it takes `porch` and `onPress`), then add the material field after it, sending `onPress({ ...stored, deckMaterial })`. `PorchFlightGroup` (30 lines) takes the new prop `onPressFlight`, adds the field after the length fields, and sends `onPressFlight({ ...flight, material })`. `PorchStepsList` is at 38 of 40: add only the destructured `onPressSteps` and one line, `onPressFlight={(updated) => onPressSteps(withFlight(porch.steps, updated))}`. If a function still passes 40 lines, split it; do not raise a limit. `porchStepsListProps` wires `onPressSteps: (steps) => press(setPorchSteps(floor.id, porch.id, steps))`. The list works on the wound porch, and the command takes wound steps, as the length fields already send them. Add a story of the deck fields with a masonry deck, a story of the deck fields with an unknown deck material, and a story of the steps list with a masonry flight; the play assertions stay in the stories that have them. No new style: the select takes the look of the "Liner" select. `.ds-field select` sets no width, so look at the unknown-material story: if the long option makes the select wider than the inspector, stop and report, because the fix is a rule in `editor/design-system/field.css` that every select shares.

- **Commit subjects:**
  - `test: pin that the porch inspector chooses the material of the deck and of each flight`
  - `feat: choose the material of the porch deck and of each flight in the inspector`
- [ ] RED, GREEN, BLUE

---

## How stone steps (issue #1653) build on this

Stone steps are a flight whose shape depends on its material. This plan gives that work what it needs and builds none of it.

- **The id.** `stone` is a new entry in `core/registries/porch-materials.ts` and a new member of `PorchMaterialId`. The compiler then asks for a row in the engine tables of Cycles 7 and 8 and for `baseTakesTrimFinish` on the entry. A file that stores `stone` is already valid at revision N, and a build without the entry already draws it as wood and keeps the id (Cycles 1, 2, 6).
- **The shape.** `PorchFlight.material` is the resolved id, so `flightOnEdge` in `core/porch/porch-steps.ts` can branch on it: thicker treads with a nosing, a solid base down to the grade, and cheek walls if the design has them. A wood or masonry flight keeps its numbers. If the shape needs data for each material (a tread thickness, a nosing), the registry entry carries it, so the derivation reads data and does not compare ids.
- **Stored dimensions.** A value the user sets for one flight (a tread thickness, a cheek wall height) is a new optional field of `PorchSteps` with a schema revision of its own. Nothing here reserves a name.
- **The finish.** Each flight already has its own paint surface (Cycle 9). If cheek walls need a finish apart from the treads, that is one more optional part of the same surface, the way `stepsId` was added.
- **The plan symbol.** The plan draws every flight the same way today. A symbol for a stone flight belongs to that issue.
- **The picture.** A scene fixture with a stone flight, and its baselines, belong to that issue. The mixed fixture of "After the cycles" below is the place to add one flight.
- **The inspector.** The "Material" select of Cycle 10 lists the registry, so "Stone" appears with the entry, and a flight that showed the unknown option for `stone` then shows "Stone". Fields for the stored dimensions go below it, shown for a stone flight only.

## The seam with the Finish section (issue #1615)

The branch `feat/finish-a-porch-from-the-inspector` builds the Finish section of the porch inspector at the same time. Its plan is committed (`docs/plans/2026-12-24-finish-a-porch-from-the-inspector.md` on that branch, read at 73f12abe1). It lists the drawn parts with `porchFinishSurfaces` (`core/scene/porch-finish-surfaces.ts`), a new core function that reads the porch and its node, and shows them in a segmented control "Applies to" in `editor/elements/porch/porch-finish-section.tsx`. The button it presses is the part whose key equals that of `wholeSurfaceOf(active)`, else the first part, which is Deck.

- **Files both branches edit:** `editor/elements/porch/porch-inspector.tsx`, `engine/scene/porch-deck-builder.ts` and `engine/scene/porch-deck-builder.test.ts` (Cycle 8 of that plan turns the deck pattern and replaces one case of the test), `core/paint/whole-surface.ts` and `core/paint/whole-surface.test.ts`, `core/index.ts`. The seam cycle below also edits `core/scene/porch-finish-surfaces.ts` and `editor/elements/porch/porch-finish-section.tsx`, which only that branch creates. This plan keeps its edits to `porch-inspector.tsx` at zero or a few lines (Cycle 10) and its edit to `whole-surface.ts` to one case (Cycle 9).
- **What a click shows until the seam cycle lands:** after Cycle 9 the whole of a flight surface is the steps surface, so a click on a flight presses "Steps", and a color chosen then paints every flight. The base has no button, so a click on the base presses "Deck", and a color chosen then paints the top of the deck. That wrong target is why the seam cycle lands before the pull request of the second branch opens.
- **Trim:** `porchFinishSurfaces` lists Trim whenever there is a deck, because the sides of the deck take the trim finish today. After Cycle 8 a masonry deck with no supports and no roof draws nothing with the trim finish, so "Trim" there would paint nothing.
- **The seam cycle.** The second branch to land adds, before its pull request opens, as a red-green-blue cycle of its own:
  - a `base` entry to `porchFinishSurfaces`, listed whenever there is a deck, after `trim`, with the label "Base";
  - a choice of flight under "Steps", the way the roof offers its planes after the whole roof: the whole steps first, then each flight by its name from `porchFlightNames`. A flight with no finish of its own shows the finish of the steps;
  - a new rule for Trim: it is listed when the node has a beam or a roof, or when the deck is of a material whose entry has `baseTakesTrimFinish` (wood), whose base falls back to the trim. The rule reads the entry through `porchMaterialFor` and compares no id;
  - RED cases: a masonry stoop lists Deck, Steps, and Base and no Trim; a wood stoop lists Trim too; a masonry deck with supports lists Trim; an active base surface presses "Base"; an active flight surface presses "Steps" and that flight. The case "a stoop shows Deck, Steps, Trim" of the other plan changes with these.
- **The click rule:** Cycle 1 of the other plan narrows `paintTargetFor`. A click picks the exact surface only when the element is selected and the active surface is absent or belongs to the same whole as the picked one. With both branches merged, a click on a flight picks that flight while the steps or one of their flights is the target, and picks the steps otherwise. Cycle 9 needs no change for that, because it only gives a flight its whole.
- **Wording:** this plan uses "Deck material" and "Material" for what a part is made of. The Finish section uses "Finish" words for paint and pattern. Keep the two apart.
- **Patterns:** the patterns offered for a part do not depend on its material yet (decision 9).

## Open questions and their defaults

1. A flight does not follow its deck: an absent flight material is wood, and a new flight copies the deck (decision 4). Default: as planned. The other choice is a flight that follows the deck until it gets a material of its own.
2. The fields are selects, not segmented controls, because the list grows (decision 11). Default: select.
3. Choosing "Wood" stores `wood`; it does not remove the key. Default: store, so a choice always writes what it shows. An unedited porch still writes no key.
4. A masonry deck keeps the shape of a wood deck: a slab over aprons that are set back (decision 14). Default: no geometry change here. A masonry deck that is solid to the grade with flush sides is a follow-up issue for the coordinator to file.
5. The period presets of the Porch tool name no material, so a new postwar stoop starts in wood. Default: leave the presets. A preset can name a deck material once the owner has checked it against period sources.
6. The Finish section offers the same patterns for every material. Default: wait for a brick or stone pattern, then let a registry entry name the pattern family.
7. The plan symbol does not show the material. Default: no change.
8. A mistyped id in a file edited by hand draws as wood, and nothing reports it when the file opens (decision 2). The inspector names it: the select of that part shows "Unknown material (<id>)" over the hint "Drawn as wood" until the user chooses (decision 11, Cycle 10). Default: that option and no other notice.

## After the cycles

The coordinator does these. They are not red-green-blue cycles; `test(e2e):` and `docs:` commits are exempt from the commit-sequence audit.

### A scene fixture and its pictures

- [ ] Add a fixture to `bridge/react/porch-harness-fixtures.ts`, key `porch-mixed-materials` (no "scene-" in the name): the stoop of `porch-stoop` with `deckMaterial: 'masonry'`, its south flight with `material: 'masonry'`, and a second flight with no material on a side the camera sees. One picture then shows a masonry top, a masonry base, a masonry flight, and a wood flight. Add the key to `HARNESS_GEOMETRY_SCENE_KEYS` in `app/harness-environment.ts` and a capture to `e2e/tests/scene-visual-regression.spec.ts` beside `scene-porch-stoop-webgl.png`, named `scene-porch-mixed-materials-webgl.png`. Commit as `test(e2e): render a masonry stoop with a masonry flight and a wood flight in the scene harness`.
- [ ] **New baselines (2 files):** `e2e/tests/scene-visual-regression.spec.ts-snapshots/scene-porch-mixed-materials-webgl-scene-webgl-darwin.png` and `-linux.png`.
- [ ] **Expected not to move:** every existing scene baseline, the porch ones included (`porch`, `porch-stoop`, `porch-l-shaped`, `porch-inside-corner`, `porch-roof-join`, `porch-wrap-around`, `porch-mansard`, `porch-mansard-wrap-around`, the two porch steps ghost pictures, `story-joint` and its two siblings, `every-roof-building` and its rear view). A wood porch asks for the same roles as before. A porch picture that moves means Cycle 7, 8, or 9 changed a wood porch, and is a defect to find before any baseline is committed.
- [ ] darwin, on the development Mac with its real GPU (ADR-0149), one playwright run at a time: `pnpm build && pnpm e2e --project=scene-webgl --update-snapshots=all`. Review `git status` and restore any file that is not listed.
- [ ] linux: dispatch `.github/workflows/refresh-scene-baselines.yml` on the pushed branch, download the artifact, and copy the one `-linux.png` in. Both platform families land in one change (ADR-0152), before the pull request opens.

### Story pictures (linux only)

- [ ] **Expected to move:** `editor-elements-porchdeckfields--default-linux.png`, `editor-elements-porchstepslist--two-flights-linux.png`, `editor-elements-porchstepslist--no-risers-linux.png`, `editor-elements-porchstepslist--every-side-taken-linux.png`, and the four `editor-elements-porchinspector--*-linux.png` pictures (each shows the deck fields; those with flights show the flight select too). The three stories added in Cycle 10 give three new pictures.
- [ ] Dispatch `.github/workflows/refresh-story-baselines.yml` on the pushed branch and copy the listed files in. If the Finish section has merged first, its pictures of the porch inspector move again with these. Commit as `test(e2e): refresh the story pictures of the porch inspector with its material fields`.

### A browser journey

- [ ] Add a journey to `e2e/journey-coverage.json` with `"status": "required"`, for example id `choose-porch-materials`, title "chooses masonry for a porch deck and for one flight, and keeps both after a reload", and its spec under `e2e/tests/journeys/` in the form of the journey `put-a-mansard-roof-on-a-porch`: draw a porch, add two flights, choose "Masonry" in "Deck material" and in the "Material" of one flight, undo and redo one choice, reload, and read the three selects. Commit as `test(e2e): choose the material of a porch deck and of one flight and keep both after a reload`.

### The spec edits (one `docs:` commit, after a `humanizer` pass)

ADR-0302 is the record that allows them.

- [ ] `docs/specs/2026-12-11-porch-views.md`: section 3.1 (the sentence "What a deck, a stoop, or a flight is made of is a later choice (#1334)" becomes the rule of decisions 1 and 4); section 3.4 (the inspector list gains "Deck material" and the "Material" of a flight); section 5.1 (the paragraph about `PORCH_PART_ROLES` becomes the table by material, the base, and the flight surfaces); section 11 (the waiting item "Deck and step materials (#1334)" goes, and stone steps stay).
- [ ] `docs/specs/2026-06-10-vernacular-floor-plan-format.md`, section 4.1, the Porch entry: add `deckMaterial` to the field list and `material` to "Each entry of `steps` has ...", both as registry ids that default to wood, with the revision that added them.
- [ ] Suggested subject: `docs: describe the material of a porch deck and of each flight in the porch and format specs`.

### At the merge

- [ ] If another branch published revision N first, renumber by the list in "The schema revision": change the constant, the reminder test, the one test constant, and the README sentence, delete the schema folder this branch added (it is not published until the merge), and run `pnpm schema:generate` and `pnpm schema:check` again.
- [ ] Whichever of this branch and the Finish section branch lands second runs the seam cycle before its pull request opens (see "The seam with the Finish section"): the `base` entry of `porchFinishSurfaces` with the label "Base", the choice of flight under "Steps", and the new rule for Trim. Until then a click on a flight presses "Steps", and a click on the base presses "Deck".
- [ ] File the follow-up issue of open question 4 if the owner keeps the default, and link issue #1653 to "How stone steps build on this".
- [ ] Run the whole check chain and `pnpm rgb:audit` before the pull request.
