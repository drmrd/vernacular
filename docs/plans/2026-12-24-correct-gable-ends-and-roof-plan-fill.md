# Correct Gable Ends and the Plan of a Lower Roof Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review` with `pnpm green:proof --commit HEAD` in the background, then `/refactor` or an empty marker commit.

**Goal:** Three corrections in one pull request, in this order. No refusal sentence that a control can bring up holds an internal id (#1767). The Gable button on a roof that runs into another roof gables only its free end, also when it is wider than it is deep (#1603). A lower roof is drawn under the rooms and walls of the floor above, and all of it hides with the roof lines (#1600).

**Architecture:** The rule sentences change in `core/porch` and `core/roof`. One new core function says which sides of a roof join another roof of its floor; the form functions take that set as an optional last parameter, and the roof inspector passes it. A plan primitive gets a mark for the roof lines and a new first layer, `belowRooms`; both plan outputs draw that layer before the rooms, and the lower roof moves there.

**Tech Stack:** TypeScript, Vitest, fast-check (one existing property test), React Testing Library, Storybook, Playwright.

**Design:** `docs/knowledge/decisions/ADR-0303-the-gable-button-leaves-an-end-that-runs-into-another-roof-hipped-and-a-lower-roof-is-drawn-under-the-floor-above.md`. Read it first; "decision N" below means its numbered decisions. The spec edits are already committed with it.

## Global Constraints

- No schema change, no new command, no new control, no stored value.
- The roof inspector keeps the "Against a wall" checkboxes and gets no kind for each side: the owner's ruling 2 in ADR-0286.
- The porch callers of the form functions (`core/porch/starting-porch.ts`, `core/porch/porch-roof-form.ts`) do not change. The new parameter is optional and an empty set gives today's result.
- `core/` imports no React and no Three.js.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers.
- No em-dashes in new text; US spelling; no names of other planner products; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no milestone tags, no trailers. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Lane rules: commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand; never run `git stash`; node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`).
- `refactor:` commits never edit test bodies. A test fix from review lands as `test:`.
- ADR number: only ADR-0303. If a second record seems needed, stop and report.
- Other lanes change wall tops under roofs in 3D (#1342) and porch gutters (#1745). They can touch `core/scene/roof-scene-node.ts`, `core/porch/porch-rules.ts`, and `core/index.ts`. Keep edits there small and do not reorder code.

## Facts this plan relies on (checked on this branch, 2026-12-24)

- A rule's sentence reaches a field through `rejectionMessage` (`editor/plan/rejection-message.ts`) and an alert through `usePressRefusal`. The four sentences of #1767 are in `core/porch/porch-rules.ts` (two) and `core/roof/roof-rules.ts` (two). Five more sentences of `porch-rules.ts` name a flight or an edge by id, and the fields Position, Width, and Tread depth of the porch inspector show them.
- `RULE_BREAKING_SAMPLES` (`core/commands/testing/rule-breaking-samples.ts`) holds a command that breaks each rule. Besides the nine sentences above, only these rules hold an id: `roof/id-taken`, `roof/not-on-floor`, `roof/no-such-edge`, `porch/id-taken`, `porch/not-on-floor`, `porch/steps-id-taken`, `porch/no-such-steps`, `bay/id-taken`, `bay/not-on-floor`, `bay/no-such-facet`, `floor/missing`, `opening/not-on-floor`. No control can break them.
- "Cover this story" makes maximal rectangles, so the inner end of a wing lies on the far side of the roof it crosses. The existing notice `gableEdgesAboveAnotherRoof` does not find that gable, because its bottom is at the plate.
- The Gable button on the cross gable of the every-roof building must keep giving two gables: its inner end is hidden by the main gambrel.
- "Roof lines" drops the whole `aboveWalls` layer except primitives with `staysWithoutRoofLines`, which only `core/scene/bay-plan-primitives.ts` sets. A lower roof sits in `aboveWalls` today.

A throwaway probe (not committed) of the rule of decisions 1 to 3 gave these joined ends. "Eave" is what the button leaves.

| Plan (millimeters, all plates equal, pitch 0.5)                                               | Joined ends                      |
| --------------------------------------------------------------------------------------------- | -------------------------------- |
| L: main (0,0)-(10000,6000), wing (0,0)-(4000,10000)                                           | wing south                       |
| L of equal areas: first (0,0)-(10000,4000), second (0,0)-(4000,10000)                         | second south                     |
| T: bar (0,0)-(12000,6000), stem (4000,0)-(8000,10000)                                         | stem south                       |
| T with the larger stem: stem (2000,0)-(10000,14000), bar (0,0)-(12000,5000)                   | stem south                       |
| Wide T: bar (0,0)-(12000,5000), stem (2000,0)-(10000,7000)                                    | stem south                       |
| Wide L: main (0,0)-(12000,5000), wing (0,0)-(8000,7000)                                       | wing south                       |
| Cross: bar (0,4000)-(12000,8000), stem (4000,0)-(8000,12000)                                  | none                             |
| H: wings (0,0)-(5000,12000) and (9000,0)-(14000,12000), bar (0,4000)-(14000,8000)             | bar west and east                |
| U: base (0,0)-(14000,5000), legs (0,0)-(4000,10000) and (10000,0)-(14000,10000)               | south of each leg                |
| Cross gable to the main ridge: main (0,0)-(10000,6000), gable (3000,-1000)-(7000,3000)        | none (the inner gable is hidden) |
| Short cross gable: the same with its north end at y = 1000                                    | north                            |
| Butted wing: main (0,0)-(10000,6000), wing (3000,6000)-(7000,10000)                           | none (they only touch)           |
| Raised tower: main (0,0)-(10000,6000), tower (3000,0)-(7000,10000) with its plate 3300 higher | none                             |
| Lowered wing: the same outlines, the wing's plate 500 lower                                   | wing south                       |
| Belvedere: main (0,0)-(10000,6000), (4000,2000)-(6000,4000) with its plate 1800 higher        | none                             |

Pressing Gable on every body of the L, equal L, T, larger-stem T, cross, H, U, wide T, wide L, and short cross gable, with the choice of ends of Task 3, in the floor's order and in reverse, gave the same kinds and no gable edge above another roof. Walls with a piece: L 3, T 3, cross 4, H 4 (two on each wing, none on the bar), U 4, wide T 3, wide L 3. The short cross gable has one, on its south side.

- With the ends chosen by the spans alone, the wing of the wide T and of the short cross gable gets gables on its east and west sides, and both stand above the main roof; the wing of the wide L gets one there.
- `freeOppositePairs` in `core/roof/roof-form.ts` gives the pairs that can take the eaves. With one side abutting, only one pair can, so a joined side cannot choose the ends there.
- The inner end of the cross gable in the table is hidden and so not joined. Its outline is square, the spans tie, and Gable puts gables on its flanks, as today (see "Left out").

## Review Focus

1. The inner end of a cross gable that reaches the main ridge still takes a gable (Task 2). This is the case a simpler rule breaks.
2. The joined end chooses the pair of ends, not the spans, so a wide wing gets no gable on its flanks (Tasks 3 and 5). The form reads as Gable after the press, never "Mixed" (Tasks 3 and 6).
3. The larger body of an L gables both ends (Task 2, decision 3).
4. The head lines of a bay stay drawn with the roof lines off once the old mark is gone (Task 7).
5. The lines of a lower roof move with its fill, and keep the light line weight (Task 9).
6. A selected room upstairs still hides the lower roof (Task 8).

---

## Part A: the sentences (#1767)

### Task 1: A sentence that a control can bring up holds no id

- **Behavior:** every rule sentence that a control can bring up reads without an internal id.
- **Test files:** new `core/commands/rule-sentences-without-ids.test.ts`; `core/porch/porch-rules.test.ts`; `core/porch/porch-rules-roof-cover.test.ts`; `core/porch/porch-rule-boundaries.test.ts`; `core/roof/roof-rules.test.ts`.
- **Implementer may touch:** `core/porch/porch-rules.ts`, `core/roof/roof-rules.ts`.
- **Public signatures (unchanged):** `checkedPorch(porch: Porch): Porch`, `checkedRoof(roof: Roof): Roof`, `RULE_BREAKING_SAMPLES`, `projectDispatcher(project)`, `schemaFixture()`, `rejectionOfOutcome(outcome)`.
- **The sentences:**
  - `porch/roof-cover`: `The porch has an edge with no roof body: the outline is too thin there to give a roof`
  - `porch/supported-extent`: `The porch leaves the supported extent of 1000000 mm`
  - `roof/has-face`: `The roof has no face: its outline is too thin to give a roof face`
  - `roof/supported-extent`: `The roof leaves the supported extent of 1000000 mm`
  - `porch/steps-width`: `The width of the steps must be above 0`
  - `porch/steps-tread-depth`: `The tread depth of the steps must be above 0`
  - `porch/steps-position`: `The position of the steps must be finite`
  - `porch/steps-open-edge`: `The steps must stand on an open edge, not an attached edge`
  - `porch/steps-within-edge`: `The steps must lie within their edge of the porch`
- **RED cases:**
  1. A sweep over `RULE_BREAKING_SAMPLES`: dispatch each command to a fresh `schemaFixture()` and check that no word of the sentence is an id of the project or of the command's params. Collect the string values of the keys `id` and `*Id`; split the sentence on spaces and `,:;`; skip ids of one letter (`sliverRoof` has the ids a, b, and c, and "a" is a word). Name the twelve exempt rules of the list above in a constant with the reason, and check that each exempt rule still has a sample, so the list cannot go stale.
  2. The exact nine sentences, each on the rule that gives it.
- **Sweeps and fixtures in the same RED step:** `NO_ROOF_BODY` in `core/porch/porch-rules-roof-cover.test.ts:7` and its unused id constant if nothing else reads it; `EXTENT_RULE` in `core/porch/porch-rule-boundaries.test.ts:14`; `/width of steps/i` in `porch-rules.test.ts:238`; `/lie within edge/i` in `porch-rules.test.ts:243`, `core/commands/handlers/set-porch-outline-and-steps.test.ts:96` and `:128`, `set-porch-steps.test.ts:132` and `:138`, `set-porch-outline.test.ts:187`, `add-and-remove-porch-steps.test.ts:140`. `/attached/i`, `/tread depth/i`, and `/no face/` still match. Grep `core editor session` for the old words before the commit.
- **GREEN:** new template strings only. The plain `Error` in `flightEdge` is a fault that no control shows, and it keeps its ids.
- **Commits:** `test: expect a refusal sentence of a porch or a roof to hold no internal id`, `fix: name the porch, the roof, and the steps in a refusal without their internal ids`
- [ ] RED, GREEN, BLUE

## Part B: the gable ends (#1603)

### Task 2: The ends of a roof that join another roof

- **Behavior:** `endsJoiningAnotherRoof` gives the ids of the sides of a roof that join another roof of its floor (decisions 2 and 3).
- **Test file:** new `core/roof/ends-joining-another-roof.test.ts`.
- **Implementer may touch:** new `core/roof/ends-joining-another-roof.ts`; `core/index.ts` (the export).
- **Public signature:**

  ```ts
  /** The edge ids of the sides where a gable would stand on another roof of the floor. */
  export function endsJoiningAnotherRoof(roof: Roof, floor: Floor): ReadonlySet<string>
  ```

  `roof` is one of `floor.roofs`, found by its id. Exported from `core/index.ts`.

- **RED cases:** every row of the probe table, each roof of each row. Build them with `roofOfCorners` and `sampleFloor` from `core/roof/joined-roof-samples-test-support.ts` (its edge ids are south, east, north, and west in outline order), and use `mainRoof`, `crossGableRoof`, `shortGableRoof`, `legARoof`, and `legBRoof` where they fit. Also:
  1. The result does not depend on the kinds the roof has now: the wing of the L gives the same set as a hip, with two gables, and with one.
  2. A side that is abutting is never in the set.
  3. A roof with a triangle or a pentagon as its outline gives the empty set, and so does the only roof of a floor, a roof the rules reject, and a roof of another floor over or under it.
  4. The L turned by 30 degrees gives the same sides (rounding of the corners).
  5. The equal L with the two roofs listed the other way around: the other body gives way.
- **Sweeps and fixtures:** none.
- **GREEN approach:** read each roof as `acceptedRoof` gives it. For each side of a four-edge outline that is not abutting, keep the roofs of the floor that hold it: both ends within `hitNearPolygon(..., OUTLINE_TOLERANCE_MM)` of the outline, the opposite side not, and an overlap that is no degenerate face (`subtractConvexPolygons`, `isDegenerateFace`). Drop a roof that also runs into this one with an end of its own when this one is the larger (`polygonArea`; areas closer than the length tolerance times the perimeter count as equal, and then the first in the list is larger). Of the rest, keep those whose surface at both ends of the side is not below this plate (`roofBodyHeightAt`, and at least the plate of that roof, within `LENGTH_TOLERANCE_MM`). A roof surface inside its outline is the lowest of its planes, so its two ends decide for the whole side. If one is left, place the roofs of the floor (`placedRoofBodies`, without porches) with this side and its opposite as gables and the other two as eaves, abutting sides unchanged, and take the side when `joinedGableEndWalls` gives a wall for it.
- **Commits:** `test: expect the ends of a roof that run into another roof of its floor`, `feat: find the ends of a roof that run into another roof of its floor`
- [ ] RED, GREEN, BLUE

### Task 3: The gable form keeps a joined end an eave and reads back as gable

- **Behavior:** the form functions take the joined ends: gable leaves them eaves, and such an outline reads as gable (decisions 1 and 4).
- **Test files:** new `core/roof/roof-form-joined-ends.test.ts`; `core/roof/roof-shape-of.test.ts`; the property test in `core/roof/roof-form.test.ts`.
- **Implementer may touch:** `core/roof/roof-form.ts`, `core/roof/roof-shape-of.ts`.
- **Public signatures:**

  ```ts
  export function edgeKindsForForm(
    outline: readonly RoofEdge[],
    form: RoofForm,
    joinedEnds?: ReadonlySet<string>,
  ): Record<string, RoofEdgeKind>
  export function roofFormOf(
    outline: readonly RoofEdge[],
    joinedEnds?: ReadonlySet<string>,
  ): RoofForm | 'mixed'
  export function roofFormsFor(
    outline: readonly RoofEdge[],
    joinedEnds?: ReadonlySet<string>,
  ): RoofForm[]
  export function roofShapeOf(roof: Roof, joinedEnds?: ReadonlySet<string>): RoofShape
  ```

- **RED cases** on `sampleRoof` (10 m by 6 m, so the ends are east and west):
  1. `gable` with west joined gives south eave, east gable, north eave, west eave. An older gable on west becomes an eave.
  2. `gable` with exactly one side of a free pair joined takes that pair as the ends, also when it is the longer pair: with south joined it gives south eave, east eave, north gable, west eave, and that reads `gable`. With no side joined, or with both sides of a pair joined and no side of the other, the pair is chosen by the spans as today: with south and north joined, east and west are gables.
  3. `gable` with one side of each pair joined lets the spans decide: with south and west joined it gives south eave, east gable, north eave, west eave. With east, west, and south joined, only the pair of south has one joined side, so it gives the kinds of case 2.
  4. `gable` with west abutting and west joined leaves west abutting. With west abutting and south joined, only south and north can be eaves, so it gives today's kinds: south eave, east gable, north eave.
  5. `hip` and `shed` give the same kinds with and without joined ends.
  6. South eave, east gable, north eave, west eave reads `gable` with west joined, `mixed` with none joined and with only north joined.
  7. Two gables read `gable` and four eaves read `hip`, whatever is joined.
  8. `roofFormsFor` with west joined offers hip, gable, shed. With east and west joined, and with east joined and west abutting, it offers hip and shed.
  9. `roofShapeOf` of case 6 with a profile and west joined is `gambrel`; four eaves with a profile are `mansard`.
  10. The property "offers only forms that read back as themselves once set" also holds with a random subset of the edge ids as joined ends.
- **Sweeps and fixtures:** none; every existing call has no third argument.
- **GREEN approach:** an empty set as the default. `gableEavePair` takes the joined ends. If both pairs are free and exactly one of them has exactly one joined side, that pair is the ends and the other pair the eaves; otherwise the spans decide. `gableKinds` gives a joined end of the gable pair `eave`. A new predicate beside `hasOppositeEaves` accepts one pair of eaves whose other pair is one gable and one joined eave. Pass the set through `readsAsItself`.
- **Commits:** `test: expect a gable form to keep a joined end an eave and to read back as gable`, `feat: keep an end that joins another roof an eave in the gable form`
- [ ] RED, GREEN, BLUE

### Task 4: Turn ridge keeps a joined end an eave

- **Behavior:** a turn of a gable roof gives gables to the former eaves, except on a joined end (decision 5).
- **Test file:** `core/roof/roof-form-joined-ends.test.ts`.
- **Implementer may touch:** `core/roof/roof-form.ts`.
- **Public signature:**

  ```ts
  export function edgeKindsWithRidgeTurned(
    outline: readonly RoofEdge[],
    joinedEnds?: ReadonlySet<string>,
  ): Record<string, RoofEdgeKind>
  ```

- **RED cases:**
  1. South eave, east gable, north eave, west eave with west joined turns to south gable, east eave, north gable, west eave. That outline turns back to the first one.
  2. The plain gable with north joined turns to south gable and three eaves.
  3. The plain gable with south and north joined keeps every kind, because the turn would leave no gable.
  4. A shed, a hip, a gable roof with an abutting edge, and a plain gable with nothing joined give today's kinds, with west joined and without.
- **Sweeps and fixtures:** none.
- **GREEN approach:** for the form `gable` with no abutting edge, the pair that holds a gable is the pair of ends. Swap the pairs, and leave a joined end of the new pair an eave. Return the kinds unchanged when no gable is left.
- **Commits:** `test: expect a turned ridge to keep a joined end an eave`, `feat: turn the ridge of a joined roof without a gable on the other roof`
- [ ] RED, GREEN, BLUE

### Task 5 (pin): A covered story gabled body by body has no gable on another roof

- **Behavior:** a pin for the acceptance of #1603, over the output of the real cover. No product code; it passes at once.
- **Test file:** new `core/roof/gabled-cover-story.test.ts`.
- **Public signatures:** `coverStoryRoofs(outerPolygons, values): Roof[]` (`core/roof/cover-story.ts`), `endsJoiningAnotherRoof`, `edgeKindsForForm`, `roofFormOf`, `placedRoofBodies`, `deriveJoinedRoofGeometry(placed, others)`, `gableEdgesAboveAnotherRoof(geometry)`.
- **Cases:** cover the L, the T, the U, the cross, the H, the wide T, and the wide L of the probe table (one polygon for each story outline), then set the gable kinds on each body, each time with the joined ends of the floor as it stands. In the floor's order and in reverse:
  1. the bodies have together L 3, T 3, U 4, cross 4, H 4, wide T 3, wide L 3 gable-end walls that hold a piece;
  2. `gableEdgesAboveAnotherRoof` is empty for every body;
  3. every body reads as gable, except the bar of the H, which reads as hip;
  4. both orders give the same kinds.

  And one case without a cover: `shortGableRoof()` beside `mainRoof()` with the gable form and its joined ends has a gable on its south side only, one gable-end wall that holds a piece, and an empty `gableEdgesAboveAnotherRoof`.

- **If a case fails**, the fault is in Task 2 or 3: stop and report, do not change the numbers.
- **Commit:** `test: pin that a covered story gabled body by body puts no gable on another roof`
- [ ] PIN, BLUE

### Task 6: The roof inspector gables only the free end

- **Behavior:** the Form buttons and "Turn ridge" of the roof inspector use the joined ends of the selected roof on its floor.
- **Test file:** new `editor/elements/roof/roof-inspector-joined-ends.test.tsx`.
- **Implementer may touch:** `editor/elements/roof/roof-inspector.tsx`, `editor/elements/roof/roof-shape-change.ts`.
- **Public signatures:**

  ```ts
  export interface RoofShapeHost {
    floorId: string
    roof: Roof
    period: PeriodId
    /** The ends of the roof that join another roof of its floor. */
    joinedEnds: ReadonlySet<string>
  }
  export function roofShapeChangeCommand(
    host: RoofShapeHost,
    shape: RoofShapeChoice,
  ): ProjectCommand
  ```

  The rendered inspector is reached through `renderElementInspector(roofEditor, { project, element, activeFloorId })`, as in `editor/elements/roof/roof-inspector.test.tsx`.

- **RED cases** over a floor with `legARoof()` and `legBRoof()` (the L of the probe table; the wing is `roof-leg-b`):
  1. Gable on the wing stores south eave, east eave, north gable, west eave. The picker shows "Gable" pressed and no "Mixed". One undo restores four eaves and leaves nothing to undo.
  2. Gable on the larger body stores two gables.
  3. Gambrel on the wing stores the same kinds with a profile and shows "Gambrel" pressed.
  4. A box gutter on the south eave of the wing is still there after Gable.
  5. "Turn ridge" on the gabled wing stores west and east gables, and a second press restores the kinds of case 1.
  6. The bar of the H shows the buttons Hip, Mansard, Shed. The same bar with two stored gables shows "Mixed" beside them and no pressed button, and a press on Hip gives four eaves.
  7. A wing with two stored gables shows "Gable" pressed and does not change by itself. A press on "Gable" makes the joined end an eave in one undo step and keeps every other kind. A second press sends no command. The same press on a gambrel keeps its pitch and profile. The exception to "keeps every other kind" is a roof with no gable off a joined end, such as the bar of the H with a third roof over its south side and gables on east and west: the press sets the kinds of the gable form, so the north side takes the gable, in one undo step, and a gambrel keeps its pitch and profile.
- **Sweeps and fixtures in the same RED step:** `editor/elements/roof/every-roof-building-tools.test.tsx:146` builds a `RoofShapeHost`; give it `joinedEnds: new Set()`. The step tests of `editor/shell/test-building-steps-test-support.ts` press Gable on the cross gable and must stay green without a change.
- **GREEN approach:** `RoofShapeControls` takes the floor in place of its id, computes the set with `useMemo` on the roof and the floor, and passes it to `roofShapeOf`, `roofFormsFor`, `edgeKindsWithRidgeTurned`, and the host. When the chosen shape is the current one and is gable or gambrel, dispatch `setRoofEdgeKinds` with `eave` for each joined end that is a gable, and nothing when there is none; any other press on the current shape still does nothing. Pass `mixed` to `RoofFormButtons` when the current shape is not one of the offered shapes; `roof-form-buttons.tsx` does not change.
- **Commits:** `test: expect the gable button of a joined roof to gable only its free end`, `fix: gable only the free end of a roof that runs into another roof`
- [ ] RED, GREEN, BLUE

## Part C: the plan of a lower roof (#1600)

### Task 7: The roof lines switch drops the primitives marked as roof lines

- **Behavior:** `planPrimitivesWithoutRoofLines` drops the primitives with `hidesWithRoofLines`, in any layer, and keeps every other one (decision 9).
- **Test files:** `core/elements/plan-primitive.test.ts`; `core/scene/roof-plan-primitives.test.ts`; `core/scene/roof-plan-lower-roof.test.ts`; `core/scene/porch-plan-lines.test.ts`.
- **Implementer may touch:** `core/elements/plan-primitive.ts`, `core/scene/roof-plan-primitives.ts`, `core/scene/bay-plan-primitives.ts`; the comment of `shownElementPrimitives` in `editor/plan/hidden-plan-nodes.ts`; the story canvas in `editor/plan/draw-plan-primitives.stories.tsx`.
- **Public signatures:**

  ```ts
  export type PlanPrimitive = (/* the two shapes, unchanged */) & {
    /** On a roof line, and on all of a lower roof: gone while the roof lines are off. */
    hidesWithRoofLines?: true
  }
  export function planPrimitivesWithoutRoofLines(
    placed: readonly PlacedPlanPrimitive[],
  ): readonly PlacedPlanPrimitive[]
  ```

  `staysWithoutRoofLines` is removed.

- **RED cases:**
  1. Marked primitives in every layer go and unmarked ones in every layer stay, in their given order.
  2. Every primitive of a roof on its host floor and on the floor above is marked, for a roof with a box gutter too.
  3. Every roof primitive of a porch is marked, on both floors, and no deck, pier, column, railing, tread, or arrow is.
- **Sweeps and fixtures in the same RED step:** `editor/plan/plan-scene-roof-lines.test.ts` (its `markOn('aboveWalls')` needs the mark, and one case keeps an unmarked primitive above the walls); any whole-object comparison of a roof primitive, found with `grep -rn "aboveWalls\|elements-above-walls" core editor tests e2e`. `editor/plan/hidden-plan-bay-head-lines.test.ts`, `core/export/svg/svg-plan-exporter-bay-head-lines.test.ts`, and `core/export/svg/svg-plan-exporter-options.test.ts` must pass unchanged.
- **GREEN approach:** the filter reads the mark alone. The story `WithRoofLinesOff` calls `planPrimitivesWithoutRoofLines`; its picture stays the same. `planPrimitivesWithoutLayer` stays for the annotation switch of the SVG export.
- **Commits:** `test: expect the roof lines switch to drop marked primitives in any layer`, `feat: mark the plan primitives that hide with the roof lines`
- [ ] RED, GREEN, BLUE

### Task 8: The plan has a layer below the rooms

- **Behavior:** a primitive in the layer `belowRooms` is drawn before the room fills, in the canvas and in the SVG export, and no room lets it show through, a selected one included.
- **Test files:** `core/elements/plan-primitive.test.ts` (the list); `editor/plan/draw-plan-element-primitives.test.ts`; `core/export/svg/svg-plan-exporter-elements.test.ts`; `core/export/svg/svg-plan-primitives.test.ts`; `core/export/svg/svg-plan-palette.test.ts`; `editor/plan/plan-primitive-inks.test.ts`; `editor/plan/draw-plan-primitives.test.ts`; `editor/plan/draw-plan.test.ts`.
- **Implementer may touch:** `core/elements/plan-primitive.ts`, `core/export/svg/svg-plan-primitives.ts`, `core/export/svg/svg-plan-palette.ts`, `core/export/svg/svg-plan-exporter.ts`, `editor/plan/plan-primitive-inks.ts`, `editor/plan/draw-plan.ts`.
- **Public signature:** `PLAN_LAYERS = ['belowRooms', 'belowWalls', 'atWalls', 'aboveWalls', 'annotation'] as const`. The SVG group is `data-layer="elements-below-rooms"`.
- **RED cases:**
  1. Canvas: the marker below the rooms is drawn after the grid and before the first room fill.
  2. SVG: the group `elements-below-rooms` comes before `rooms`.
  3. The layer has the ink role `annotation` on the canvas and the stroke width of `aboveWalls` (10 mm) in the SVG.
  4. Canvas: a selected room with no floor paint is filled with the room fill first and the selection fill over it, so a primitive below the rooms does not show through. A room with a floor paint keeps its one fill. (The selection fill is translucent in three of the four theme blocks of `tokens.css` and `tokens-arris.css`.)
- **Sweeps and fixtures in the same RED step:** `MARKER_ORIGIN` and `ONE_MARKER_PER_LAYER` in `editor/plan/draw-plan-element-primitives-test-support.ts` (a new origin clear of the others, for example x = 66000, which its test areas do not use); the role table in `plan-primitive-inks.test.ts:52`; the layer tables at `draw-plan-primitives.test.ts:76` and `svg-plan-primitives.test.ts:114`; the list in `plan-primitive.test.ts:24`; `ONE_PRIMITIVE_PER_LAYER` in `plan-scene-roof-lines.test.ts`. The typecheck finds any other `Record<PlanLayer, ...>`.
- **GREEN approach:** one entry in each layer table, one `drawElementLayer(ctx, options, 'belowRooms')` between the grid and `drawRooms`, one `primitiveLayer('belowRooms')` before `renderRooms`. `drawRoom` fills a selected, unpainted room with `roomFill`, then with `selectionFill`, on the one path it traced. The tests on the selection fill at `draw-plan.test.ts:1264` and `:1279` stay green without a change.
- **Commits:** `test: expect a plan layer below the rooms that no room lets show through`, `feat: draw a plan layer below the rooms in the canvas and the SVG export`
- [ ] RED, GREEN, BLUE

### Task 9: A lower roof is drawn under the rooms and the walls of the floor above

- **Behavior:** the fills and the lines of a lower roof are in the layer `belowRooms`, for a house roof and a porch roof (decisions 7 and 8).
- **Test files:** `core/scene/roof-plan-lower-roof.test.ts`; `core/scene/porch-plan-lines.test.ts`; `core/export/svg/svg-plan-exporter-lower-roofs.test.ts`; new `editor/plan/draw-plan-lower-roof.test.ts`; `tests/cross-layer/porch-in-the-plan.test.ts`; `core/export/svg/svg-plan-exporter-all-floors.test.ts`.
- **Implementer may touch:** `core/scene/roof-plan-primitives.ts`.
- **Public signature (unchanged):** `roofPlanPrimitives(node: RoofSceneNode, context: PlanContext): readonly PlanPrimitive[]`.
- **RED cases:**
  1. Every primitive of `roof-wing` (`twoStory()`) on the upper floor is in `belowRooms`, fills before lines, with today's inks and marks, and the floor of a box gutter is too. On its own floor every line is in `aboveWalls` and dashed, as before.
  2. The roof of a porch with a floor above does the same on that floor.
  3. SVG of the upper floor: the wing's polygons and lines are in `elements-below-rooms`, and none is in `elements-above-walls`. With `roofLines: false` neither a line nor a polygon of the wing is left (the test of today reads lines only).
  4. Canvas, a wall of the upper floor whose center line is the abutting edge of the wing: the last call of the lower roof comes before the first call of the wall. With the roof lines off the recording holds no surface fill.
- **Sweeps and fixtures in the same RED step:** line 57 of `roof-plan-lower-roof.test.ts`; line 74 of `tests/cross-layer/porch-in-the-plan.test.ts` (expect `belowRooms`); `floorAboveFills` in `core/export/svg/svg-plan-exporter-all-floors.test.ts:45` (select `elements-below-rooms`, so its negative checks still test something).
- **GREEN approach:** `linePrimitives` takes the layer with the style.
- **Commits:** `test: expect a lower roof below the rooms and walls of the floor above`, `fix: draw a lower roof under the rooms and walls of the floor above`
- [ ] RED, GREEN, BLUE

---

## After the cycles (coordinator)

No red-green-blue cycle; `test(e2e):` and `docs:` commits are exempt from the commit-sequence audit. Story baselines land before the pull request opens.

- [ ] **Scene baselines:** none should move. No fixture project and no derived geometry changes. A scene picture that moves is a fault.
- [ ] **Story pictures that exist:** none should move. `editor-planprimitives--on-the-floor-above` draws no wall and no room and keeps its line weight; `--with-roof-lines-off` drops the same lines. Check both.
- [ ] **New story:** in `editor/plan/draw-plan-primitives.stories.tsx`, a story `UnderTheRoomsOfTheFloorAbove`: a lower roof whose abutting edge runs along the center line of an upper wall, with the room and walls of the upper floor over it. One new linux baseline, from `.github/workflows/refresh-story-baselines.yml` on the pushed branch.
- [ ] **Journey:** extend `e2e/tests/journeys/edit-a-roof-and-a-chimney-in-the-inspector.spec.ts` or `draw-a-roof.spec.ts`: draw an L-shaped story, "Cover this story", select the wing, press "Gable", and see "Gable" pressed with no "Mixed"; undo and see "Hip" pressed. `pnpm build` first, own port, one playwright run at a time.
- [ ] **Look at it once** in the running app: the gabled L and the gabled wide T in 3D from behind the main roof, and the upstairs plan over a covered ground floor, with "Roof lines" on and off, with an upstairs room selected, and in both themes.
- [ ] **Records:** add `core/roof/ends-joining-another-roof.ts` to `sourceFiles` of ADR-0303 and change its status to built. Check that `closingIssuesReferences` of the pull request lists #1767, #1603, and #1600.

## Open questions and their defaults

1. A kind for each side in the roof inspector, as the porch inspector has. The owner ruled against it in ADR-0286. Default: leave it out. With it a user could gable the inner end of a wing on purpose.
2. Which body of an L is the main roof. Default: the one with the larger outline (decision 3).
3. The lines of a lower roof go under the walls with the fill, and both go under the rooms. The issue asks only for the fill and the walls. Default: both (decision 7).
4. A stray gable on a joined end, in a saved project or on a wing gabled before the main roof was drawn, stays until the user presses "Gable" (or "Gambrel") once more. Default: no change to a stored roof by itself. Gables on the flanks of a wide wing are not on a joined end, so that press leaves them; the notice names them, and "Turn ridge" removes them.
5. A shed keeps its rule, so its high side can still stand on another roof. Default: leave it.

## Note of 2026-12-26: when an end joins another roof

Four defects came out of a search after Tasks 2 to 6: a lap of a few millimeters counted as a join, a
cross gable 10 mm short of hidden got a dented ridge, in-line roofs depended on the order of the
presses, and a change from Mansard to Gable read "Mixed". ADR-0303, decision 2, now holds the rule.
What changes against Task 2 and Task 6:

- A side joins only when the shared part of the two outlines, measured square to the side, is
  deeper than what the other outline has left beyond the side (by more than `OUTLINE_TOLERANCE_MM`)
  and at least half the length of the side (within `OUTLINE_TOLERANCE_MM`).
- A gable on the side must show along more than a quarter of the side.
- Every roof of the floor is judged with an eave on each side that is not abutting.
- `endsJoiningAnotherRoof(roof, floor)` judges the roof as passed, when the floor has a roof with
  its id. It no longer takes the stored roof of that id.
- The inspector reads the joins for `roofInShape(roof, period, shape)` (in
  `editor/elements/roof/roof-shape-change.ts`) when a press changes the form.

Cycles: the depth of the lap, the quarter of the gable, the other roofs as hips, the roof as passed.

## Note of 2026-12-28: the ridge follows from the outlines

`roofEndsOnFloor(roof, floor)` gives two sets of sides. Those that run into another roof, by the
outlines alone, set the ridge. Those of them that join it take an eave. `edgeKindsForForm` and
`roofFormsFor` take both. A hidden inner end now counts for the ridge, so a wide wing no longer gets
its gables on the flanks. A press on another roof changes the ends of the ridge that a roof has and
never turns it (ADR-0303, decisions 1 and 6).

## Left out

- Running the abutting edge of a wing on into the main roof (#1661).
- An end that lies partly in one body and partly in another counts as free.
- A saved wing that already has its gables on the flanks keeps them. The notice names the two gables, and one press on "Turn ridge" gives the cross gable.
- A roof whose two pairs each have one side that runs into another roof, or whose spans choose between two joined ends, can still get a gable that rises from another roof. The notice names it.
- The list of a project's broken rules (#1766) reads the same sentences and gains from Task 1, but is not built here.
