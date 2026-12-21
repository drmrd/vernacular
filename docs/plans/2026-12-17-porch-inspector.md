# Plan: edit a porch and its steps in the inspector (#1483)

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads
> implementation source and the implementer never reads test source. Every cycle ends with a
> `refactor:` commit, empty when the review finds nothing. One pull request.

Branch `feat/edit-a-porch-in-the-inspector`, from `main` at a189fa9f2. Spec: `docs/specs/2026-12-11-porch-views.md`, sections 3.4 (the inspector), 7 (moving), 8 (the editor entry), 9.4 (a new flight), and decisions 4, 6, and 7; and `docs/specs/2026-12-04-roofs-and-porches.md`, sections 12.4 (notices) and 13 (presets). Prior rulings: ADR-0259 and ADR-0260 (the porch rules and what a move does to the attached edges), ADR-0264 (the editor registry and its inspector entries), ADR-0269 (a notice names a side by its compass point), ADR-0111 (story coverage), ADR-0225 (the proof of a GREEN). Prior work this follows: the roof and chimney inspectors of pull request #1596 and their plan `docs/plans/2026-12-14-editor-registry-and-inspector-entries.md`. Related issues: #1459 (which commands merge in the undo history), #1515 (the Porch tool, which depends on this), #1595 (a length field commits on blur when unedited), #1336 (L-shaped porches).

## Goal

A selected porch shows its section in the inspector. The section has labeled fields for the deck drop, the plate height (with "Use wall height"), the wall tie, the supports, the railing, and the roof, and it shows the area read only. Below them is the list of flights, each named by the side of the porch it stands on, with its position, width, and tread depth and a "Remove" button, and an "Add steps" button that puts a flight at the middle of the longest open side that has none. Each change is one undo step, and a value the porch rules refuse leaves the document as it was and shows the rule's sentence. A porch that is moved marks its edges attached or open again from the walls of its floor.

## Facts this plan rests on

Each was read on this branch at a189fa9f2.

- `editor/elements/builtin-editors.ts` holds eight entries and none for the porch. `editor/elements/porch/` does not exist. `tests/architecture/element-registrations.test.ts` keeps `const WAITS_FOR_ITS_INSPECTOR = ['porch']` and fails once a listed kind has an entry.
- An entry is `{ kind, Inspector }` (`editor/elements/roof/roof-editor.ts`). `ElementInspectorProps` is `{ element, nodes, project, graph, activeFloorId, dispatch }` and takes no other prop. The roof inspector finds its floor through `nodeForFloor(nodes, activeFloorId)` and returns `null` when the node, the floor, or the roof is missing.
- `core/commands/handlers/porch-commands.ts` has `setPorchParameters(floorId, porchId, parameters)` (the six parameters replace the stored ones; a parameter left out leaves no key) and `setPorchSteps(floorId, porchId, steps)` (the whole list). Both merge into the previous history entry when it has the same type, floor id, and porch id (`coalesceMatchingParams`). There is no time window. A command of another type never merges. Neither command is sent from the editor yet.
- The dispatcher wraps a refused command as an `Error` whose `cause` is the `RuleError`. `lengthRejectionMessage(error, fallback)` in `editor/plan/length-rejection-message.ts` returns the cause's sentence. `LengthField` and `PitchField` catch the throw of their commit callback, show the sentence in the hint, and set `aria-invalid="true"`. Nothing catches the throw of a button, a checkbox, or a `Segmented` press.
- The handler of `floor/set-porch-parameters` adds one rule to `checkedPorch`: "Porch pier top is at or above the bottom of the porch beam". The pier top is `pierHeight - deckDrop` and the beam bottom is the plate height less 200 mm (`core/porch/porch-dimensions.ts`).
- `core/scene/porch-edit.ts` is `floorOutlineEdit('porches', isPorchPaintKey)`, and the shared `translate` in `core/scene/floor-outline-edit.ts` only shifts each edge start. `withAttachedEdges(edges, walls)` in `core/porch/porch-attachment.ts` has no production caller. So the move rule of ADR-0260 and decision 7 does not hold on `main`.
- `translateElementsHandler` in `core/commands/handlers/element-commands.ts` walks the kinds in registry order, and `core/elements/builtin-kinds.ts` lists the wall before the porch. A wall moved in the same command has already moved when the porch kind runs. `editor/plan/move-drag.ts` and `editor/plan/selection-key-actions.ts` dispatch a move with no `try`, so a porch `translate` that throws would surface as an unhandled error.
- `core/porch/porch-samples-test-support.ts` gives `samplePorch(overrides)`: id `porch-sample`, 6000 by 2400 mm, edges `south` from (0, 0), `east` from (6000, 0), `north` from (6000, 2400) and attached, `west` from (0, 2400); deck drop 450; plate height 2700; square supports 150 wide at 2400, pier height 0, pier width 300; railing 900; one flight `front-steps` on `south` at 3000, 1200 wide, treads 280; roof pitch 0.25, overhang 300.
- `DEFAULT_GRADE_ELEVATION_MM` is 0 and `porchLevels` puts the deck top at `-deckDrop`, so in a project with no `site.gradeElevation` the sample porch has no risers. A test that wants risers sets `project.site = { gradeElevation: -1200 }`.
- `roofEdgeFacing(roof, edgeId, northBearing)` in `core/roof/roof-edge-facing.ts` reads only the ids and starts of `roof.outline`. With north plan-up, the edges of the sample porch face south, east, north, and west, as their ids say.
- `porchPlateHeight` (`core/porch/porch-dimensions.ts`) is not exported from `core/index.ts`. `porchArea`, `porchFlights`, `porchLevels`, `resolveGradeElevation`, `formatArea`, `preferencesForUnits`, `checkedPorch`, `acceptedPorch`, and `withAttachedEdges` are.
- `editor/environment/color-check-toggle.tsx` is the precedent for a control that is unavailable with a reason: `aria-disabled="true"`, `aria-describedby` on a paragraph with the reason, still focusable, and a press does nothing.
- `RoofPlateHeight` (`editor/elements/roof/roof-plate-height.tsx`) holds the "Plate height" field, the "Use wall height" button, and a roof notice. It takes a `Roof`.

## Global constraints

- The layer rules of `ARCHITECTURE.md`: `core/` imports no React; the editor reaches core only through `core/index.ts` (test support files excepted, as the roof stories do).
- Functions of at most 40 lines, files of at most 300, at most three parameters, and no magic numbers in production code. `pnpm dup` allows no copy: shared code moves, it is not pasted.
- Stories, `*-test-support.*` files, and tests are test files. The test author writes them in the RED commit, so the Contract below fixes the name and props of every component module.
- Every new component module has a co-located story file (ADR-0111).
- Every text in the product and in the tests uses US English. Test buildings are invented.
- A `feat:` or `fix:` commit touches no test file. `test(e2e):` and `docs:` commits stand outside the cycles.

## Decisions this plan makes

1. **The move rule is fixed here, and a move never fails.** The porch kind's `translate` moves the corners, marks each edge with `withAttachedEdges` against the walls of the floor that stores the porch, and puts back `open` on every edge that holds a flight. If the porch rules refuse the newly marked porch (for example every edge now lies on a wall face, and a porch needs one open edge), the moved porch keeps the kinds it had. The function returns the project it received when no id names a porch.
2. **"Add steps" and "Remove" are commands of their own.** `floor/add-porch-steps` carries one flight and `floor/remove-porch-steps` carries one flight id. Neither merges with a neighbor, so each press is one undo step, and an edit of a flight before a "Remove" stays its own step. A field edit of a flight sends `floor/set-porch-steps` with the whole list, as the spec says. Sending `floor/set-porch-steps` for all three would merge two presses of "Add steps" into one undo step, which the issue rules out.
3. **Field edits follow the roof inspector.** A field sends `floor/set-porch-parameters` with the stored parameters and the one change. Two commits of the same field in a row are one undo step. Commits of two different fields in a row also merge today, as they do for a roof; #1459 owns that question for every inspector, so no test here pins it either way.
4. **A part that is turned on takes fixed starting values.** Supports: square, 150 wide, 2400 apart, pier height 0, pier width 300. Roof: pitch 0.2, overhang 300. Railing: 900 high. The first two are the "Unknown" row of the preset table; that row has no railing, so 900 is this plan's value. Turning a part off drops its key, and undo brings its values back.
5. **A flight is named by the compass side its edge faces** (ADR-0269): "South steps". Flights that share a side are numbered in outline order and then by position: "South steps 1", "South steps 2".
6. **The compass math is shared, not copied.** It moves to `outlineEdgeFacing(outline, edgeId, northBearing)`, and `roofEdgeFacing` calls it.
7. **The plate height field is shared.** `PlateHeightField` in `editor/elements/` holds the field and the "Use wall height" button. `RoofPlateHeight` wraps it and keeps its notice, so the roof tests and the roof baselines stay as they are.
8. **Two callbacks reach every part.** `onCommit` is for a text field: a refused value throws, and the field shows the sentence, as `LengthField` does today. `onPress` is for a checkbox, a choice, and a button: it never throws, and a refusal shows in one `role="alert"` paragraph of the inspector, which the next accepted change clears.
9. **Each part is a group named for it.** "Supports", "Railing", and "Roof" are each a `role="group"` with that name and a checkbox of the same name. With the box clear, the group shows no field.
10. **"Add steps" stays focusable when it is unavailable**, with `aria-disabled="true"` and the reason as its description, as the color check toggle does. After "Remove", focus moves to "Add steps", so the keyboard keeps its place.
11. **The button adds the flight at once, for the pointer and the keyboard.** The armed click on an open edge of section 8 comes with the Porch tool (#1515), which also adds the position argument of `withNewPorchSteps`.
12. **The wall tie is always shown**, as "Column" or "Ledger", with "Column" pressed for a porch that stores none.
13. **No journey and no move ghost.** A porch cannot be drawn in the app until #1515, whose journey covers the inspector.

## Owner decisions

Each of these is a product fork that the issue and the code do not settle. The plan goes ahead on the default.

1. **Commands for "Add steps" and "Remove".** **Default: two new command types** (decision 2), with one sentence of section 8 of the porch views spec changed and ADR-0276. Alternative: send `floor/set-porch-steps` for everything and drop cycle 3; two flights added in a row then undo together until #1459 lands.
2. **Values of a part that is turned on.** **Default: the fixed values of decision 4**, as constants in core that #1515 replaces with the preset of the floor's period. Alternative: bring the preset registry of #1515 into this plan, so a Victorian floor turns on round columns on piers.
3. **Names of the flights.** **Default: compass sides** (decision 5), which match the gable notices. Alternative: sides relative to the house (front, left, right, back), which need a rule for a porch with no attached edge.
4. **Railing height when the railing is turned on.** **Default: 900 mm.** Alternative: 750 mm, the value of the Victorian and Edwardian rows.

## Contract

```ts
// core/scene/porch-edit.ts (the export keeps its name and type)
export const porchEdit: ElementEditFields

// core/porch/new-porch-steps.ts, exported from core/index.ts
export const NEW_PORCH_STEPS_WIDTH_MM = 1200
export const NEW_PORCH_STEPS_TREAD_DEPTH_MM = 280
/**
 * The steps of the porch with one more flight, last in the list, at the middle of the longest
 * open edge that holds no flight. Undefined when every open edge holds a flight.
 */
export function withNewPorchSteps(porch: Porch): PorchSteps[] | undefined

// core/commands/handlers/porch-commands.ts, exported from core/index.ts
export const ADD_PORCH_STEPS = 'floor/add-porch-steps'
export interface AddPorchStepsParams {
  floorId: string
  porchId: string
  steps: PorchSteps
}
export function addPorchSteps(
  floorId: string,
  porchId: string,
  steps: PorchSteps,
): Command<AddPorchStepsParams>

export const REMOVE_PORCH_STEPS = 'floor/remove-porch-steps'
export interface RemovePorchStepsParams {
  floorId: string
  porchId: string
  stepsId: string
}
export function removePorchSteps(
  floorId: string,
  porchId: string,
  stepsId: string,
): Command<RemovePorchStepsParams>

// core/porch/porch-parameters.ts, exported from core/index.ts
export type RemovablePorchParameter = 'plateHeight' | 'supports' | 'railing' | 'roof'
export const DEFAULT_PORCH_SUPPORTS: PorchSupports
export const DEFAULT_PORCH_RAILING: PorchRailing
export const DEFAULT_PORCH_ROOF: PorchRoof
/** The six parameters of a source. A parameter the source does not store leaves no key. */
export function porchParametersOf(source: PorchParameters): PorchParameters
/** The parameters of a source with one of them left out. */
export function porchParametersWithout(
  source: PorchParameters,
  key: RemovablePorchParameter,
): PorchParameters

// core/index.ts also exports porchPlateHeight from core/porch/porch-dimensions.ts

// core/geometry/outline-edge-facing.ts, exported from core/index.ts
export type CompassPoint = /* moves here; core/index.ts keeps exporting it */
export interface FacingEdge {
  id: string
  start: Point
}
/** The compass point an outline edge faces outward, or undefined for an unknown edge. */
export function outlineEdgeFacing(
  outline: readonly FacingEdge[],
  edgeId: string,
  northBearing?: number,
): CompassPoint | undefined

// editor/elements/plate-height-field.tsx
export interface PlateHeightFieldProps {
  inputId: string
  units: UnitSystem
  /** The height shown: the stored one, or the wall height the plate follows. */
  plateHeight: number
  /** True when no plate height is stored. */
  followsWalls: boolean
  onCommit: (plateHeight: number) => void
  onUseWallHeight: () => void
}
export function PlateHeightField(props: PlateHeightFieldProps): ReactElement

// editor/elements/porch/porch-editor.ts
export const porchEditor: ElementEditor // { kind: PORCH_KIND_ID, Inspector: PorchInspector }

// editor/elements/porch/porch-inspector.tsx
export function PorchInspector(props: ElementInspectorProps): ReactElement | null

// editor/elements/porch/porch-part-props.ts
export interface PorchPartProps {
  porch: Porch
  units: UnitSystem
  /** A text field commit. A refused value throws, and the field shows the rule's sentence. */
  onCommit: (parameters: PorchParameters) => void
  /** A checkbox, a choice, or a button. Never throws. */
  onPress: (parameters: PorchParameters) => void
}

// editor/elements/porch/porch-deck-fields.tsx
export interface PorchDeckFieldsProps extends PorchPartProps {
  /** The stored plate height, or the wall height of the floor. */
  plateHeight: number
}
export function PorchDeckFields(props: PorchDeckFieldsProps): ReactElement

// editor/elements/porch/porch-supports-group.tsx
export function PorchSupportsGroup(props: PorchPartProps): ReactElement
// editor/elements/porch/porch-railing-group.tsx
export function PorchRailingGroup(props: PorchPartProps): ReactElement
// editor/elements/porch/porch-roof-group.tsx
export function PorchRoofGroup(props: PorchPartProps): ReactElement

// editor/elements/porch/porch-flight-names.ts
/** The name of each flight, by flight id: "South steps", or "South steps 2" on a shared side. */
export function porchFlightNames(
  porch: Pick<Porch, 'outline' | 'steps'>,
  northBearing?: number,
): ReadonlyMap<string, string>

// editor/elements/porch/porch-steps-list.tsx
export interface PorchStepsListProps {
  porch: Porch
  units: UnitSystem
  northBearing: number | undefined
  /** True when a flight has no riser because the deck is at or below the grade. */
  noRisers: boolean
  /** False when every open edge holds a flight. */
  canAdd: boolean
  /** A field commit with the whole list. A refused value throws. */
  onCommitSteps: (steps: PorchSteps[]) => void
  /** Never throws. */
  onRemove: (stepsId: string) => void
  /** Never throws. Not called while `canAdd` is false. */
  onAdd: () => void
}
export function PorchStepsList(props: PorchStepsListProps): ReactElement
```

Text the tests pin:

| Where                                             | Text                                                                                               |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Deck fields                                       | "Deck drop", "Plate height", "Use wall height"                                                     |
| Wall tie group and its two buttons                | "Wall tie", "Column", "Ledger"                                                                     |
| Area line                                         | "Area: " and `formatArea(porchArea(porch), preferences)`                                           |
| Part groups and their checkboxes                  | "Supports", "Railing", "Roof"                                                                      |
| Supports fields                                   | "Shape" ("Round", "Square"), "Column width", "Largest spacing", "Pier height", "Pier width"        |
| Railing field                                     | "Railing height"                                                                                   |
| Roof fields                                       | "Pitch", "Overhang"                                                                                |
| Steps group                                       | "Steps"                                                                                            |
| A flight group                                    | "South steps"; "South steps 1" and "South steps 2" on a shared side                                |
| Flight fields                                     | "Position", "Width", "Tread depth"                                                                 |
| Remove button: visible text, then accessible name | "Remove"; "Remove south steps"                                                                     |
| Add button                                        | "Add steps"                                                                                        |
| Description of the unavailable add button         | "Every open side has steps"                                                                        |
| No-riser notice, `role="status"`                  | "The deck is at or below the ground, so these steps have no risers"                                |
| Refusal of a press, `role="alert"`                | the sentence of the rule, for example "Porch pier top is at or above the bottom of the porch beam" |
| Command descriptions                              | "Add porch steps", "Remove porch steps"                                                            |
| Remove of an unknown flight                       | "Porch porch-sample has no steps missing-steps"                                                    |

Note: since ADR-0287 an open edge can hold more than one flight, so the description of the unavailable add button now reads "No open side has room for steps".

## Cycles

| #   | Behavior                                                      | RED test file                                                                        | Production files                                                                                                               |
| --- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| 1   | A moved porch marks its edges attached or open again          | `core/scene/porch-edit-edge-marks.test.ts`                                           | `core/scene/porch-edit.ts`                                                                                                     |
| 2   | A new flight goes to the middle of the longest free open side | `core/porch/new-porch-steps.test.ts`                                                 | `core/porch/new-porch-steps.ts`, `core/index.ts`                                                                               |
| 3   | One command adds a flight and one removes a flight            | `core/commands/handlers/add-and-remove-porch-steps.test.ts`                          | `core/commands/handlers/porch-commands.ts`, `porch-command-handlers.ts`, `core/index.ts`                                       |
| 4   | The stored parameters of a porch and the parts a switch adds  | `core/porch/porch-parameters.test.ts`                                                | `core/porch/porch-parameters.ts`, `core/index.ts`                                                                              |
| 5   | The compass side an outline edge faces                        | `core/geometry/outline-edge-facing.test.ts`                                          | `core/geometry/outline-edge-facing.ts`, `core/roof/roof-edge-facing.ts`, `core/index.ts`                                       |
| 6   | The plate height field is shared                              | `editor/elements/plate-height-field.test.tsx`                                        | `editor/elements/plate-height-field.tsx`, `editor/elements/roof/roof-plate-height.tsx`                                         |
| 7   | The porch entry: deck drop, plate height, wall tie, and area  | `editor/elements/porch/porch-inspector.test.tsx`                                     | `porch-editor.ts`, `porch-inspector.tsx`, `porch-part-props.ts`, `porch-deck-fields.tsx`, `editor/elements/builtin-editors.ts` |
| 8   | The supports group                                            | `editor/elements/porch/porch-inspector-supports.test.tsx`                            | `porch-supports-group.tsx`, `porch-inspector.tsx`                                                                              |
| 9   | The railing group and the roof group                          | `editor/elements/porch/porch-inspector-railing-roof.test.tsx`                        | `porch-railing-group.tsx`, `porch-roof-group.tsx`, `porch-inspector.tsx`                                                       |
| 10  | A refused press shows the rule's sentence                     | `editor/elements/porch/porch-inspector-refusal.test.tsx`                             | `porch-inspector.tsx`                                                                                                          |
| 11  | The list of flights, their names, and the no-riser notice     | `editor/elements/porch/porch-flight-names.test.ts`, `porch-inspector-steps.test.tsx` | `porch-flight-names.ts`, `porch-steps-list.tsx`, `porch-inspector.tsx`                                                         |
| 12  | "Remove" and "Add steps"                                      | `editor/elements/porch/porch-inspector-add-remove-steps.test.tsx`                    | `porch-steps-list.tsx`, `porch-inspector.tsx`                                                                                  |

Editor paths with no folder are in `editor/elements/porch/`.

**Shared test support.** Cycle 7 adds `editor/elements/porch/porch-inspector-test-support.tsx`, written by the test author. It builds an invented project (`createEmptyProject({ name: 'T', units: 'metric', period: 'modern', appVersion: '0.0.0' })`, one floor `ground`, the given porch, and by default `site: { gradeElevation: -1200 }` so the flights have risers), renders `porchEditor` through `renderElementInspector`, and gives the session, a reader of the stored porch, and an `enterLength(label, millimeters)` helper like the one in `roof-inspector-overhang.test.tsx`. A rule sentence in a test comes from the rule itself (call `checkedPorch` on the refused porch and read the message, as `overhangRuleSentence` does), except the pier and beam sentence, which is a literal. Refused values are never negative or zero, because the field may turn those down itself. A test that passes at once is not a RED; the two exceptions are named where they occur.

Each GREEN brief ends with `pnpm vitest run editor app scripts tests/architecture` (add `core` in cycles 1 to 5).

### Cycle 1: a moved porch marks its edges attached or open again

**Tests** (`core/scene/porch-edit-edge-marks.test.ts`, through `porchEdit.translate`; walls made as `core/porch/porch-attachment.test.ts` makes them, with a wall 230 thick whose face lies on `y = 2400`):

- `keeps the north edge attached and the others open for a porch moved along its wall`
- `marks every edge open for a porch moved away from every wall`
- `marks an edge attached when the move brings it onto a wall face`
- `keeps an edge that holds a flight open on a wall face, and keeps the flight`
- `gives the kinds that withAttachedEdges gives for the moved corners, except on an edge that holds a flight`
- `gives a porch that the porch rules accept after each of these moves`
- `keeps the kinds the porch had when every edge would be attached` (a porch with no steps moved into a pocket of four walls)
- `marks the edges from the walls of the floor that stores the porch and from no other floor`
- `keeps the attached edge of a porch that moves together with its wall in one command` (through `translateElements` and the harness of `element-translate-command.test.ts`; this one passes before the fix and pins that the marks read the walls after the move)

**Retrofit in the RED.** `core/scene/porch-edit.test.ts`, "adds the delta to the start of every outline edge and keeps each edge id, kind, and roof edge", moves a porch with an attached edge on a floor with no walls. It now compares the id, the start, and the roof edge only, and its title drops "kind". Run `core/commands/handlers/element-translate-command.test.ts`, `core/elements/builtin-kinds.test.ts`, and `editor/plan/move-ghost.test.ts` and fix any that compares the kinds of a moved porch.

**Implementer.** `porchEdit` keeps `remove` from `floorOutlineEdit` and wraps `translate`: move, then for each named porch on each floor mark the edges again as decision 1 says, with `acceptedPorch(marked) ?? moved`. A floor with no named porch stays the same object, and so does a porch that was not named. An unknown id returns the project it received.

**Commits.** `test: pin the edge kinds of a moved porch`, `fix: mark the edges of a moved porch attached or open again`, then `refactor:` or `refactor: mark the moved porch edge marks cycle blue`.

### Cycle 2: a new flight goes to the middle of the longest free open side

**Tests** (`core/porch/new-porch-steps.test.ts`):

- `adds a flight at the middle of the longest open edge that holds no flight`
- `makes the flight 1200 wide with treads 280 deep`
- `keeps the flights the porch had, in order, and puts the new flight last`
- `skips an attached edge even when it is the longest`
- `skips an open edge that holds a flight even when it is the longest`
- `gives the first edge in outline order when two free edges are equally long`
- `makes the flight as wide as the edge on an edge shorter than 1200`
- `gives the new flight an id that no other flight of the porch has and that holds no colon`
- `returns steps that porchWithSteps accepts` (checked through `checkedPorch({ ...porch, steps })`)
- `returns undefined when every open edge holds a flight`
- `does not write to the porch it receives`

**Implementer.** New file `core/porch/new-porch-steps.ts`, with `edgeLength` from `porch-flight-span.ts` and `globalThis.crypto.randomUUID()` for the id, as `create-porch.ts` does. Export from `core/index.ts`.

**Commits.** `test: pin where a new flight of porch steps goes`, `feat: place a new flight at the middle of the longest free open side`, then `refactor:` or `refactor: mark the new porch steps cycle blue`.

### Cycle 3: one command adds a flight and one removes a flight

**Tests** (`core/commands/handlers/add-and-remove-porch-steps.test.ts`, with the support of `porch-commands-test-support.ts`):

- `adds the flight after the flights the porch has`
- `undoes two adds in a row one at a time`
- `refuses a flight whose id the porch already has and leaves the document as it was`
- `refuses a flight that reaches past the end of its edge and leaves the document as it was`
- `refuses an add for a porch that is not on the floor`
- `removes the named flight and keeps the others in order`
- `undoes a remove in one step and brings the flight back at its place in the list`
- `keeps an edit of a flight and the remove that follows it as two undo steps`
- `refuses a remove of a flight the porch does not have, with "Porch porch-sample has no steps missing-steps"`
- `describes the commands as "Add porch steps" and "Remove porch steps"`

**Other files in the RED.** `core/commands/testing/floor-command-samples.ts` gains a sample for each new type in `PORCH_SAMPLES`.

**Implementer.** Two creators with no `coalesceWith` in `porch-commands.ts`; two handlers in `porch-command-handlers.ts` through `replacePorchOnFloor` and `porchWithSteps`, registered in `registerPorchCommands`; exports in `core/index.ts`.

**Commits.** `test: pin the commands that add and remove one flight of porch steps`, `feat: add and remove one flight of porch steps with a command each`, then `refactor:` or `refactor: mark the porch steps commands cycle blue`.

### Cycle 4: the stored parameters of a porch and the parts a switch adds

**Tests** (`core/porch/porch-parameters.test.ts`):

- `gives the six parameters of a porch that stores all of them`
- `leaves no key for a parameter the porch does not store`
- `gives no key of the porch that is not a parameter` (no id, outline, steps, or name)
- `leaves out the named parameter and keeps the others`
- `starts supports as square columns 150 wide, 2400 apart, on no pier, with a pier width of 300`
- `starts a railing 900 high`
- `starts a roof at a pitch of 0.2 with an overhang of 300`
- `gives starting parts that the porch rules accept on the sample porch`
- `gives the stored plate height, else the ceiling height of the floor` (`porchPlateHeight`, imported from `core/index.ts`)

**Implementer.** New file `core/porch/porch-parameters.ts`; exports in `core/index.ts`, with `porchPlateHeight`.

**Commits.** `test: pin the stored parameters of a porch and its starting parts`, `feat: read the stored parameters of a porch and give each part its starting values`, then `refactor:` or `refactor: mark the porch parameters cycle blue`.

### Cycle 5: the compass side an outline edge faces

**Tests** (`core/geometry/outline-edge-facing.test.ts`):

- `names the side each edge of a rectangle faces when north is plan-up`
- `turns the sides with the north bearing`
- `names the same side whichever way the outline winds`
- `gives no side for an edge id the outline does not have`
- `names the sides of the sample porch south, east, north, and west`
- `gives what roofEdgeFacing gives for every edge of a roof outline` (this one pins that the roof function keeps its results)

**Implementer.** Move the math and `CompassPoint` from `core/roof/roof-edge-facing.ts` to the new file; `roofEdgeFacing(roof, edgeId, northBearing)` becomes a call with `roof.outline`. `core/index.ts` exports `outlineEdgeFacing` and keeps exporting `CompassPoint` and `roofEdgeFacing`. The tests of `roof-edge-facing.test.ts` stay as they are and pass.

**Commits.** `test: pin the compass side an outline edge faces`, `feat: name the compass side an edge of any outline faces`, then `refactor:` or `refactor: mark the outline edge facing cycle blue`.

### Cycle 6: the plate height field is shared

**Tests** (`editor/elements/plate-height-field.test.tsx`):

- `shows the height in a field labeled "Plate height"`
- `commits a typed height`
- `commits nothing when the plate follows the walls and the height is unchanged`
- `commits a changed height while the plate follows the walls`
- `offers "Use wall height" disabled while the plate follows the walls`
- `calls onUseWallHeight when "Use wall height" is pressed`
- `shows the message of a commit that throws and marks the field invalid`

**Stories in the RED** (`editor/elements/plate-height-field.stories.tsx`, title `Editor/Elements/PlateHeightField`): `FollowingTheWalls`, `SetByHand`.

**Implementer.** New `plate-height-field.tsx` with the field and the button. `RoofPlateHeight` renders it with `inputId` `roof-plate-height-<id>` and keeps its notice and its props. The roof tests, stories, and baselines stay as they are.

**Commits.** `test: pin the shared plate height field`, `feat: share the plate height field and its "Use wall height" button`, then `refactor:` or `refactor: mark the plate height field cycle blue`.

### Cycle 7: the porch entry, with the deck drop, the plate height, the wall tie, and the area

**Tests** (`editor/elements/porch/porch-inspector.test.tsx`):

- `shows the deck drop, the plate height, and the wall tie of the porch`
- `dispatches the stored parameters with the deck drop only changed`
- `undoes a deck drop commit in one step`
- `undoes two deck drop commits in a row in one step`
- `shows the wall height of the floor in "Plate height" for a porch with no stored plate height`
- `dispatches the stored parameters with the plate height when a height is committed`
- `dispatches the parameters with no plate height key when "Use wall height" is pressed`
- `marks "Plate height" invalid, shows the rule's sentence, and leaves the porch as it was for a plate height the rule refuses` (the sample with a pier height of 2000 and a plate height of 1700 typed)
- `presses "Column" for a porch that stores no wall tie`
- `stores the ledger tie when "Ledger" is pressed, in one undo step`
- `dispatches nothing when the pressed wall tie is chosen again`
- `shows the area in the area unit of the project` ("Area: 14.4 m²" for the sample in a metric project and "Area: 155 ft²" in an imperial one, each read from `formatArea`)
- `shows nothing when the scene holds no node for the porch`
- `shows nothing when the floor of the node holds no porch with the id`

**Other files in the RED.** `porch-inspector-test-support.tsx`. Stories `porch-inspector.stories.tsx` (title `Editor/Elements/PorchInspector`, built with `inspectorStoryScene` and `atInspectorPanelWidth` as the roof stories are): `NoSupports`, `SupportsOnPiers`, `NoRisers`. The first two set the grade to -1200; the third leaves the grade at the floor. Stories `porch-deck-fields.stories.tsx` (title `Editor/Elements/PorchDeckFields`): `Default`. Retrofits: `editor/elements/builtin-editors.test.ts` gains `holds the porch editor`, and `tests/architecture/element-registrations.test.ts` empties `WAITS_FOR_ITS_INSPECTOR`.

**Implementer.** `porch-editor.ts` as `roof-editor.ts`; the entry in `builtin-editors.ts`; `porch-part-props.ts`; `PorchDeckFields` with a `LengthField`, the `PlateHeightField`, and a `Segmented` labeled "Wall tie"; `PorchInspector` with a `hostedPorch` like `hostedRoof`, `porchPlateHeight`, `porchParametersOf`, `porchParametersWithout`, and the area line. In this cycle `onPress` and `onCommit` are the same dispatching function. The field components are keyed by the porch id.

**Notes.** The inspector stories gain their groups as cycles 8 to 12 land, so their baselines are recorded once, after cycle 12.

**Commits.** `test: pin the porch section of the inspector with its deck fields`, `feat: edit the deck drop, plate height, and wall tie of a porch in the inspector`, then `refactor:` or `refactor: mark the porch inspector entry cycle blue`.

### Cycle 8: the supports group

**Tests** (`editor/elements/porch/porch-inspector-supports.test.tsx`):

- `shows a "Supports" group with its box checked and five controls for a porch with supports`
- `shows the box clear and no supports field for a porch with none`
- `turns the supports on with the starting values, in one undo step`
- `turns the supports off, and undo brings back the values they had`
- `presses the stored shape, and stores the other shape when it is pressed`
- `dispatches nothing when the pressed shape is chosen again`
- `dispatches the stored parameters with the column width only changed` (and one test each for the largest spacing, the pier height, and the pier width, by `it.each`)
- `undoes two pier height commits in a row in one step`
- `marks "Pier height" invalid, shows "Porch pier top is at or above the bottom of the porch beam", and leaves the porch as it was` (a pier height of 3000 on the sample)

**Stories in the RED** (`porch-supports-group.stories.tsx`, title `Editor/Elements/PorchSupportsGroup`): `Off`, `OnPiers`.

**Implementer.** `PorchSupportsGroup`: the group, the checkbox (`DEFAULT_PORCH_SUPPORTS` on, `porchParametersWithout(porch, 'supports')` off, both through `onPress`), a `Segmented` labeled "Shape", and four `LengthField`s through `onCommit`. The inspector renders it.

**Commits.** `test: pin the supports group of the porch inspector`, `feat: edit the supports of a porch in the inspector`, then `refactor:` or `refactor: mark the porch supports group cycle blue`.

### Cycle 9: the railing group and the roof group

**Tests** (`editor/elements/porch/porch-inspector-railing-roof.test.tsx`):

- `shows the railing height of a porch with a railing, and no field for a porch with none`
- `turns the railing on at 900 and off again, each in one undo step`
- `dispatches the stored parameters with the railing height only changed`
- `shows the pitch as the roof inspector shows it` (the same text as a `PitchField` gives for the pitch and the units)
- `dispatches the stored parameters with the pitch only changed` (the pitch is entered as `roof-inspector.test.tsx` enters it)
- `dispatches the stored parameters with the overhang only changed`
- `undoes two pitch commits in a row in one step`
- `turns the roof on at a pitch of 0.2 with an overhang of 300, and off again, each in one undo step`
- `shows no roof field for a porch with no roof`
- `marks "Overhang" invalid, shows the rule's sentence, and leaves the porch as it was for an overhang above the maximum`

**Stories in the RED.** `porch-railing-group.stories.tsx` (title `Editor/Elements/PorchRailingGroup`): `Default`. `porch-roof-group.stories.tsx` (title `Editor/Elements/PorchRoofGroup`): `Default`.

**Implementer.** `PorchRailingGroup` and `PorchRoofGroup`, each in its own file, the roof with `PitchField` from `editor/elements/pitch-field.tsx`. The inspector renders them after the supports.

**Commits.** `test: pin the railing and roof groups of the porch inspector`, `feat: edit the railing and the roof of a porch in the inspector`, then `refactor:` or `refactor: mark the porch railing and roof groups cycle blue`.

### Cycle 10: a refused press shows the rule's sentence

**Tests** (`editor/elements/porch/porch-inspector-refusal.test.tsx`):

- `shows the rule's sentence in an alert when "Use wall height" is refused, and leaves the porch as it was` (a plate height of 3600 with a pier height of 2900 on a floor with the default ceiling height; the sentence is "Porch pier top is at or above the bottom of the porch beam")
- `shows the rule's sentence in an alert when turning the supports on is refused, and leaves the porch as it was` (the sample made 6000 by 400 with no supports and no steps, which the rules accept; the sentence comes from `checkedPorch` on that porch with `DEFAULT_PORCH_SUPPORTS`, and it is the column line rule)
- `adds no undo step for a refused press`
- `shows no alert before a press is refused`
- `clears the alert after the next change the rules accept`
- `keeps the checkbox clear after a refused press`

**Implementer.** In `PorchInspector`, `onPress` wraps the dispatch in a `try`, stores `lengthRejectionMessage(error, fallback)` in state, and an accepted press or commit clears it. One `<p role="alert">` shows it. The state lives in a component keyed by the porch id, so it does not follow the selection to another porch.

**Commits.** `test: pin what the porch inspector shows when a press is refused`, `feat: show the rule's sentence when the porch rules refuse a press in the inspector`, then `refactor:` or `refactor: mark the refused press cycle blue`.

### Cycle 11: the list of flights, their names, and the no-riser notice

**Tests** (`editor/elements/porch/porch-flight-names.test.ts`):

- `names a flight by the side its edge faces`
- `numbers the flights that share a side, by their position along the edge`
- `leaves a flight alone on its side without a number`
- `turns the names with the north bearing`
- `gives no name for a flight whose edge the outline does not have`

**Tests** (`editor/elements/porch/porch-inspector-steps.test.tsx`):

- `lists each flight in a group named by its side, inside the "Steps" group`
- `shows the position, the width, and the tread depth of each flight`
- `dispatches the whole list with the position of one flight only changed`
- `dispatches the whole list with the width of one flight only changed`
- `dispatches the whole list with the tread depth of one flight only changed`
- `undoes two position commits in a row in one step`
- `marks "Position" invalid, shows the rule's sentence, and leaves the porch as it was for a flight that would pass the end of its edge` (a position of 5900 on the sample)
- `names the flights by the site's north bearing`
- `shows the notice with a status role when the deck is at or below the ground` (no `site`)
- `shows no notice when every flight has a riser`
- `shows no notice for a porch with no steps`

**Stories in the RED** (`porch-steps-list.stories.tsx`, title `Editor/Elements/PorchStepsList`): `TwoFlights`, `NoRisers`, `EverySideTaken`.

**Implementer.** `porch-flight-names.ts` over `outlineEdgeFacing`. `PorchStepsList` with the "Steps" group, a group for each flight with three `LengthField`s (input ids unique for each flight), and the notice. The inspector passes `noRisers` from `porchFlights(porch, porchLevels(porch, { floor, gradeElevation: resolveGradeElevation(project.site) }))`, a flight with a riser count of 0, and sends `setPorchSteps` for `onCommitSteps`. The list renders "Remove" and "Add steps" in this cycle so the stories are whole, wired to its callbacks; the inspector gives them their commands in cycle 12.

**Commits.** `test: pin the list of flights in the porch inspector`, `feat: list the flights of a porch in the inspector, named by their side`, then `refactor:` or `refactor: mark the porch steps list cycle blue`.

### Cycle 12: "Remove" and "Add steps"

**Tests** (`editor/elements/porch/porch-inspector-add-remove-steps.test.tsx`):

- `removes a flight when its "Remove" is pressed, in one undo step`
- `names each remove button for its flight` ("Remove south steps")
- `removes a flight when its "Remove" is activated with the Space key`
- `moves focus to "Add steps" after a flight is removed`
- `adds the flight that withNewPorchSteps gives when "Add steps" is pressed`
- `adds a flight when "Add steps" is activated with the Enter key`
- `undoes two adds in a row one at a time`
- `keeps an edit of a flight and the remove that follows it as two undo steps`
- `shows the new flight in the list under the name of its side`
- `marks "Add steps" unavailable and describes it with "Every open side has steps" when every open edge holds a flight` (the text is now "No open side has room for steps", ADR-0287)
- `dispatches nothing when the unavailable "Add steps" is pressed`
- `makes "Add steps" available again after a flight is removed`

**Implementer.** The inspector sends `removePorchSteps` for `onRemove` and `addPorchSteps` with the last flight of `withNewPorchSteps(porch)` for `onAdd`, both through the guarded press of cycle 10, and passes `canAdd` as whether `withNewPorchSteps` gives a list. The list gives "Add steps" `aria-disabled` and `aria-describedby` as `color-check-toggle.tsx` does and moves focus to it after a remove.

**Commits.** `test: pin "Remove" and "Add steps" in the porch inspector`, `feat: add and remove a flight of steps from the porch inspector`, then `refactor:` or `refactor: mark the add and remove steps cycle blue`.

## Review focus

1. Cycle 1: no path through the porch `translate` throws, the walls it reads are those of the project after the shared move, and a floor or a porch that the move does not name stays the same object.
2. Cycle 1: the fallback keeps the kinds of the porch before the move, not the kinds `withAttachedEdges` gave.
3. Cycles 2 and 3: the handlers hold no random value. The id of a new flight is made in `withNewPorchSteps`, before the command exists, so a redo adds the same flight.
4. Cycle 3: neither new creator has `coalesceWith`, and `setPorchSteps` is unchanged.
5. Cycle 5: no compass math is left in `roof-edge-facing.ts`, and `pnpm dup` finds no copy.
6. Cycle 6: `RoofPlateHeight` keeps its props and its markup, so the three `RoofPlateHeight` baselines and the `RoofInspector` baselines do not move.
7. Cycles 7 to 9: every commit sends `porchParametersOf(porch)` with one change, so a stored parameter is never dropped by an edit of another, and no key is stored with the value `undefined`.
8. Cycle 10: a text field still shows its own refusal at the field. The alert is for a press only, and one refusal never shows in both places.
9. Cycles 11 and 12: every control is reached with the Tab key in reading order, each flight's controls sit in its named group, and no two buttons of the section have the same accessible name.
10. Every cycle: no new entry in `scripts/story-coverage/uncovered-components.ts`, and no component module without a story.

## Done when

| Issue #1483, "Done when"                                        | Proved by                                                                             |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Each field changes the porch in one undo step                   | the "only changed" and "in one undo step" tests of cycles 7, 8, 9, and 11             |
| A scrubbed field coalesces                                      | the "two commits in a row in one step" tests of cycles 7, 8, 9, and 11                |
| A refused value leaves the document as it was, with the message | the "marks ... invalid" tests of cycles 7, 8, 9, and 11, and all of cycle 10          |
| Steps can be added, edited, and removed from the keyboard       | the Enter and Space tests and the focus test of cycle 12; the field tests of cycle 11 |
| Each of those is one undo step                                  | cycle 3, and the undo tests of cycle 12                                               |
| Stories of the porch inspector have baselines                   | the stories of cycles 6 to 11 and the baseline commit below                           |

**Scope items of the issue.** The fields: cycles 7 to 9. The pitch as the roof inspector shows it: cycle 9, through the shared `PitchField`. The area: cycle 7. The list of flights, named by side, with "Remove": cycles 5, 11, and 12. The notice: cycle 11. "Add steps" and `withNewPorchSteps`: cycles 2, 3, and 12. The move rule: it did not hold, and cycle 1 adds it.

## Baselines

Fifteen story baselines under `e2e/stories/__screenshots__/`, Linux only, captured by `e2e/stories/story-visual.spec.ts` on CI after cycle 12 and committed as `test(e2e): record the Linux baselines for the porch inspector stories`:

- `editor-elements-plateheightfield--following-the-walls-linux.png`, `editor-elements-plateheightfield--set-by-hand-linux.png`
- `editor-elements-porchdeckfields--default-linux.png`
- `editor-elements-porchsupportsgroup--off-linux.png`, `editor-elements-porchsupportsgroup--on-piers-linux.png`
- `editor-elements-porchpartgroup--part-off-linux.png`, `editor-elements-porchpartgroup--part-on-linux.png`
- `editor-elements-porchrailinggroup--default-linux.png`
- `editor-elements-porchroofgroup--default-linux.png`
- `editor-elements-porchstepslist--two-flights-linux.png`, `editor-elements-porchstepslist--no-risers-linux.png`, `editor-elements-porchstepslist--every-side-taken-linux.png`
- `editor-elements-porchinspector--no-supports-linux.png`, `editor-elements-porchinspector--supports-on-piers-linux.png`, `editor-elements-porchinspector--no-risers-linux.png`

No existing baseline moves. A changed `RoofPlateHeight` or `RoofInspector` image means cycle 6 changed the roof markup, and that is a defect to fix, not a baseline to refresh. No scene harness baseline changes: the porch geometry is untouched.

## ADR needs

**ADR-0276 is needed.** It records: the two commands that add and remove one flight, and why `floor/set-porch-steps` alone does not give one undo step for each press (with #1459 named as the owner of what merges); that a move marks the edges again and keeps the old kinds when the rules refuse the new ones, so a move never fails (it extends ADR-0260); the starting values of a part that is turned on in the inspector, until the presets of #1515; and that a flight is named by its compass side (it applies ADR-0269 to porches). ADR-0272 to ADR-0275 belong to branches that have not landed, so check that 0276 is still free on `main` at landing.

The ADR carries three edits of `docs/specs/2026-12-11-porch-views.md`: section 8 names the two commands and says the button adds the flight at once until the Porch tool arms it; section 7 says a move that the rules would refuse keeps the kinds; section 3.4 gives the starting values and the names of the flights.

## Open design questions

These do not block the plan. Each has the choice the plan makes.

1. **A default project puts the grade at the ground floor.** Every porch on a ground floor with no `site.gradeElevation` then shows the no-riser notice and has flat steps. The plan shows the notice as the rule gives it. A way to set the grade, or a different default for a porch, needs its own issue.
2. **Rule sentences name a flight by its stored id** ("Steps 3f2c... must lie within edge ..."). The plan shows the sentence as the rule gives it. Sentences that name the flight by its side need a change in `core/porch/porch-rules.ts` and its tests, and an issue.
3. **The wall tie on a porch with no attached edge changes nothing that shows.** The plan shows it always. Hiding it for a free-standing porch is a small follow-up.
4. **Neighbor fields merge in the undo history**, here as in the roof inspector. #1459 settles it for every inspector.
5. **A wall that moves away from a porch leaves the edge attached**, because only a move of the porch marks the edges. ADR-0260 keeps the node deriver from reading walls, so this stays as it is.

## Records

- `docs/knowledge/decisions/ADR-0276-*.md` and the three spec edits, in one `docs:` commit, after a pass of the `humanizer` skill.
- Issues to file at landing, each with a milestone the owner signs off: the grade of a default project (question 1), flight names in rule sentences (question 2), and the wall tie of a free-standing porch (question 3).
- The branches of #1513, #1551, and #1558 add tests that list the editors with no tool. If they land first, the porch editor joins that list in the RED of cycle 7.
- `beta-mark 1483 done-locally --branch feat/edit-a-porch-in-the-inspector` when only the GitHub steps remain.

## Gate

With Node 22 first on `PATH` (`/Users/dan/.nvm/versions/node/v22.22.3/bin`):

```sh
pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build
pnpm rgb:audit
pnpm integration:audit
```

The orchestrating session runs `pnpm green:proof --commit HEAD` after each GREEN (ADR-0225), with the sandbox off. The story baselines come from the CI run of the pull request.

## Not in this plan

- The Porch tool, the armed click that places steps on an open edge, the position argument of `withNewPorchSteps`, the handles of a selected porch, the preset registry, and the porch journey (#1515).
- The name of a porch, and finishes of its parts.
- L-shaped and wrap-around porches (#1336).
- What merges in the undo history across fields (#1459), and a length field that commits on blur when unedited (#1595).
- A move ghost for a porch.
