# Finish Each Part of a Porch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review`, then `/refactor` or an empty marker commit.

**Goal:** The Finish section of the porch inspector offers every part that a click in the 3D view can reach, and a color never lands on another part than the one that is chosen (issue #1615, last part).

**Architecture:** `porchFinishSurfaces` (core) lists the surfaces that a porch draws. It gains the base, a narrower rule for the trim, the gutter lining, and the flights. The section (editor) shows the parts under "Applies to" and the pieces of the roof or the steps in a second list. One function in `porch-finish-options.ts` says what a surface with no finish of its own shows and what its clear button is called.

**Tech Stack:** TypeScript, Vitest, React and Testing Library, Storybook. No engine behavior, command, or schema changes.

**Design:** `docs/knowledge/decisions/ADR-0301-a-porch-takes-a-finish-for-each-part-and-its-roof-is-one-of-them.md`, section "Amendment 2026-12-27". Background: decisions 7, 8, and 12 of ADR-0302 and decisions 6 and 10 of ADR-0307. The specs and the three records are already amended; no cycle edits a document.

## Global Constraints

- `core/` imports no React and no Three.js. Only `engine/` imports Three.js. All changes of a project go through `dispatch(command)`.
- Each choice is one command and so one undo step: `assignSurfacePaint` or `assignSurfaceTreatment` for a finish, `clearSurfacePaint` for a clear button. No new command.
- No schema change and no schema revision. The paint keys exist: `porch-part:<porchId>:base`, `porch-part:<porchId>:steps:<stepsId>`, `porch-gutter:<porchId>`.
- Reuse `Segmented`, `ColorPicker`, `FinishPicker`, `PatternPicker`, `Button`, and the class `finish-section__hint`. No new style and no new control.
- ESLint: 40-line functions, 300-line files, 3 parameters, no nested ternary, no magic numbers. `porch-finish-section-roof.test.tsx` is at 295 lines, so new cases go into new files.
- No em-dashes in new text; US spelling; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no trailers. Commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand. Never `git stash`. Node v22 first on PATH.
- A `test:` commit holds test files, test support, and stories only. A `refactor:` commit never edits test bodies.

## What the code does today (read and probed on 2026-12-27 at b8cb77f2c)

A throwaway test (not committed) built the 3D meshes of nine sample porches and compared the surface that a pick gives for each mesh with the lists of `porchFinishSurfaces`.

| Porch                                                  | Surfaces that a click reaches and the lists lack    |
| ------------------------------------------------------ | --------------------------------------------------- |
| every one                                              | the base                                            |
| every one with steps                                   | each flight (`steps` with a `stepsId`)              |
| with a gutter                                          | the lining                                          |
| hip, gable, mansard, wrap-around, entry bay, and stoop | nothing else, so all roof planes are listed already |

- `chosenOption` falls back to the first option. An active base shows Deck, and the lining shows Roof with "Whole roof" pressed. A color then goes to the deck or the whole roof.
- `wholeSurfaceOf` already maps a flight to the steps, and a roof plane, the roof deck, and the lining to the whole porch roof. The click rule needs that. Do not change it: the section has to treat the lining as a part of its own.
- `porchPaintTarget` in `editor/paint/entity-surface.ts` keeps every surface that carries the id of the selected porch, the new ones included. It needs no product change; the pin at the end covers the three new surfaces.
- `porchBeams` gives beams only with supports, and beams can stand without a roof. The trim also draws the gable walls, soffits, and fascias of a porch roof, so a roof with eaves or gables draws trim. A roof with an overhang of 0 and no gable edge draws none.
- `porchFlightNames(porch, northBearing)` in the editor names flights: "South steps", or "South steps 1" and "South steps 2" on a shared side. It numbers them by their position along the edge, and winding a clockwise outline mirrors each position. The section gets the porch as stored (`porch-inspector.tsx`), and the steps list names the flights of the wound porch (`porch-steps-props.ts`). On `clockwiseForm(porchWithTwoFlightsOnOneSide())` the stored porch gives the two numbers the other way round.
- `porchGutterSides(porch)` (core) gives the eave sides with the gutter that counts. It leaves out a gutter stored on a gable, on an attached edge, or on a later edge of a side.

Sample porches: `samplePorch(overrides)`, `stoop()` (deck and one flight, wood), `porchWithoutRoof()`, `porchWithoutSupports()`, `porchWithoutRailing()`, `porchWithFlightsOnTwoSides()` (`front-steps` south, `side-steps` east), `porchWithTwoFlightsOnOneSide()` (stored `far-steps`, then `near-steps`, both south), and `clockwiseForm(porch)`, all in `core/porch/porch-samples-test-support.ts` with the porch id `porch-sample`; `withPorchGutters(porch, { south: PORCH_GUTTER })` and `withStoredValues(porch, edgeIds, values)` in `core/porch/porch-gutter-samples-test-support.ts`; `entryBayPorch()` in `core/porch/porch-inside-corner-samples-test-support.ts`, where `front-west` and `front-east` are one roof side whose first edge is `front-west`. A masonry stoop is `{ ...stoop(), deckMaterial: 'masonry' }`.

Section test support: `renderSection({ porch, store, dispatch, treatmentFor, northBearing })`, `activeStore(surface)`, `partLabels()`, `pressedParts()`, `partButton(name)`, `planeLabels()`, `pressedPlanes()`, `planeButton(name)`, `expectOneCommand(dispatch, command)` in `porch-finish-section-test-support.tsx`; `exactTreatments([[surface, treatment]])` in `editor/elements/roof/roof-finish-section-two-plane-test-support.ts`; `distinctSwatches()` and `chosenSwatches()` in `editor/elements/chimney/chimney-inspector-test-support.tsx`.

## Review Focus

1. A color goes to the exact surface that is pressed. When nothing is pressed at a level, there is no color, sheen, pattern, or clear control (Cycle 5).
2. The base of a wood deck shows the trim finish and never the finish of the deck; a masonry or stone base shows neither (Cycle 1). An unknown stored material reads as wood, as it is drawn.
3. The lining never shows the finish of the roof, and `isPlane` stays false for it (Cycle 3).
4. Trim leaves the list only when nothing draws it: a painted base on a porch with beams, or a roof with eaves or gables, keeps it (Cycle 2).
5. The first option stays Deck for a porch with no target of its own, so selecting a porch in the plan works as before.
6. A flight has the same name in the Finish section as in the steps list, also on a porch stored clockwise (Cycle 4).
7. A porch that draws nothing shows no section, also when one of its surfaces is active, which is the usual state after a selection (Cycle 5).

---

### Cycle 1: The base of a porch deck takes its own finish

- **Behavior:** "Applies to" lists Base after Deck whenever the porch draws a deck. An active base presses Base. On a wood deck a base with no finish of its own shows the finish of the trim, and a base with its own finish offers "Same as the trim". On masonry and stone it shows only its own finish and offers no clear button.
- **Public signatures:**

  ```ts
  // core/scene/porch-base-fallback.ts, new, exported from core/index.ts
  /**
   * The surface whose finish the base of a porch deck draws while it has none of its own: the trim
   * on wood. Undefined for the base of another material and for a porch that draws no deck.
   */
  export function porchBaseFallback(node: PorchSceneNode): PorchSurfaceRef | undefined

  // exists; `parts` gains the base after the deck
  export function porchFinishSurfaces(porch: Porch, node: PorchSceneNode): PorchFinishSurfaces
  ```

- **Test files:** new `core/scene/porch-base-fallback.test.ts`; `core/scene/porch-finish-surfaces.test.ts`; new `editor/elements/porch/porch-finish-section-base.test.tsx`.
- **RED cases:**
  1. `porchBaseFallback`: the trim surface for a deck with no material, with `wood`, and with an unknown id; undefined for `masonry`, for `stone`, and for a porch that breaks a rule and so draws no deck.
  2. `parts` is Deck, Base, Steps, and so on; a porch that draws nothing lists no base.
  3. An active base presses Base and nothing else, and there is no "Deck pattern" group.
  4. Pressing Base makes `{ kind: 'porch-part', porchId, part: 'base' }` the active surface and dispatches nothing. A color then dispatches `assignSurfacePaint` on the base alone.
  5. Wood, trim painted, base not: the color and the sheen of the trim show as chosen, there is no "Same as the trim" button, and a new color goes to the base in the sheen that shows.
  6. Wood, both painted: the base shows its own color, and "Same as the trim" dispatches one `clearSurfacePaint` on the base.
  7. Masonry and stone (`it.each`), trim painted, base not: no color shows as chosen. With its own finish, the base shows it, and no button named "Same as" (match `/^Same as/`) is there.
  8. A painted deck does not lend its finish to the base.
- **Sweeps and fixtures (same RED step):** `EVERY_PART` in `core/scene/porch-finish-surfaces.test.ts` and in `porch-finish-section.test.tsx`; the stoop list there becomes `['Deck', 'Base', 'Steps', 'Trim']`; the list in `porch-inspector-finish.test.tsx` ("takes Columns out of the list") gains Base after Deck; the play assertions in `porch-finish-section.stories.tsx` count 9 parts for SamplePorch and 4 for Stoop. New story `PaintedTrimOnTheBase`: the base active, `treatmentFor` gives the trim a satin color, and the play checks that Base is pressed and Satin is checked. Run every `editor/elements/porch/*.test.tsx`.
- **Implementer may touch:** new `core/scene/porch-base-fallback.ts`, `core/index.ts`, `core/scene/porch-finish-surfaces.ts`, `editor/elements/porch/porch-finish-options.ts`, `editor/elements/porch/porch-finish-section.tsx`.
- **GREEN approach:** `porchBaseFallback` reads `porchMaterialFor(node.deck.material).baseTakesTrimFinish` and compares no id. In `porch-finish-options.ts` replace `clearFinishLabel(surface)` with one function that gives, for a surface that shows something else when it has no finish, the label of its clear button and the surface that lends its finish (absent for none):

  ```ts
  export interface FinishFallback {
    clearLabel: string
    /** The surface whose finish shows. Absent: the neutral look shows. */
    lender?: PorchSurfaceRef
  }
  export function finishFallback(
    surface: PorchSurfaceRef,
    node: PorchSceneNode,
  ): FinishFallback | undefined
  ```

  A plane gives the whole roof and "Same as the roof". The base gives `porchBaseFallback(node)` and "Same as the trim". `shownTreatment` is the surface's own treatment, else that of the lender. Keep `isPlane` as it is.

- **BLUE candidate:** `baseLookOf` in `engine/scene/porch-deck-builder.ts` asks the same question. Let it call `porchBaseFallback(node)`, so the 3D view and the inspector cannot disagree; the tests of that builder hold it.
- **Commits:** `test: the base of a porch deck takes its own finish and shows the trim finish on wood` / `feat: finish the base of a porch deck from the inspector`
- [ ] RED, GREEN, BLUE

### Cycle 2: Trim is listed only while something draws it

- **Behavior:** Trim is listed when the porch has beams, or a roof with eaves or gables, or when `porchBaseFallback` gives the trim and the base has no finish of its own.
- **Public signature:**

  ```ts
  /** The surfaces that `node`, the scene node of `porch`, draws. `hasFinish` tells whether a surface has a finish of its own. */
  export function porchFinishSurfaces(
    porch: Porch,
    node: PorchSceneNode,
    hasFinish: (surface: PorchSurfaceRef) => boolean,
  ): PorchFinishSurfaces
  ```

- **Test files:** `core/scene/porch-finish-surfaces.test.ts`; new `editor/elements/porch/porch-finish-section-trim.test.tsx`.
- **RED cases, core:**
  1. A wood stoop lists Trim; with a finish on its base it does not; with a finish on its trim, or on its deck, and none on its base it still does.
  2. A masonry stoop and a stone stoop list Deck, Base, Steps.
  3. A masonry deck with supports and no roof lists Trim (the beams).
  4. A masonry deck with a roof with eaves or gables and no supports lists Trim.
  5. The sample porch with a finish on its base keeps Trim.
- **RED cases, section:** the "Applies to" buttons of a masonry stoop are Deck, Base, Steps; those of a wood stoop whose base has a finish are the same three; without that finish Trim is there.
- **Sweeps and fixtures (same RED step):** `keysOf` in `porch-finish-surfaces.test.ts` passes the third argument (default: nothing has a finish). It is the only caller besides the section. New story `MasonryStoop` with a play that counts 3 parts.
- **Implementer may touch:** `core/scene/porch-finish-surfaces.ts`, `editor/elements/porch/porch-finish-section.tsx`.
- **GREEN approach:** a private `drawsTrim(node, hasFinish)`. The section passes `(surface) => treatmentFor(surface) !== undefined`.
- **Commits:** `test: a porch lists its trim only while beams, a roof, or its base draw it` / `fix: leave the trim out of the porch finishes when nothing draws it`
- [ ] RED, GREEN, BLUE

### Cycle 3: The gutter lining of a porch takes its own finish

- **Behavior:** "Applies to" ends with "Gutter lining" while the porch has a roof with a gutter on an eave. An active lining presses it, with no "Roof plane" list. With no finish it shows no color as chosen, whatever the roof has, and with one it offers "Same as the liner".
- **Public signature (exists):** `porchFinishSurfaces(porch, node, hasFinish)`; `parts` ends with `{ kind: 'porch-gutter', porchId }`. `roofParts` does not hold the lining.
- **Test files:** `core/scene/porch-finish-surfaces.test.ts`; new `editor/elements/porch/porch-finish-section-gutter-lining.test.tsx`. Follow `roof-finish-section-gutter-lining.test.tsx` and `roof-finish-section-gutter-lining-finish.test.tsx`.
- **RED cases, core:**
  1. One gutter on `south`: the lining is the last part, and `roofParts` is as without a gutter.
  2. No lining for a porch with no gutter, for a gutter on a gable edge, for one on an attached edge stored as an eave, for one on `front-east` of the entry bay porch alone, and for a guttered porch whose roof is off.
- **RED cases, section:**
  1. The list ends with Roof, Gutter lining.
  2. An active lining presses Gutter lining alone, and there is no "Roof plane" group and no "Roofing" group.
  3. Pressing it makes the lining the active surface and dispatches nothing; a color then dispatches `assignSurfacePaint` on the lining alone.
  4. Roof painted, lining not: `chosenSwatches()` is empty, and no "Same as" button is there.
  5. Lining painted: its color shows, and "Same as the liner" dispatches one `clearSurfacePaint` on the lining. While the roof is chosen that button is not there.
  6. An active roof plane of a guttered porch still presses Roof and that plane.
- **Sweeps and fixtures (same RED step):** in `porch-finish-section-steps-and-gutters.test.tsx` the row "the roof for the lining of its gutters" expects `'Gutter lining'`; reword its name. New story `GutterLining`: a porch with a gutter, the lining active; the play checks that it is pressed. Run every `editor/elements/porch/*.test.tsx`.
- **Implementer may touch:** `core/scene/porch-finish-surfaces.ts`, `porch-finish-options.ts`, `porch-finish-section.tsx`.
- **GREEN approach:** the lining is drawn when `node.roof` is there and `porchGutterSides(porch)` has a side with a gutter. The part of the active surface is the lining itself for a `porch-gutter`, else `wholeSurfaceOf(active)`. `finishFallback` gives `{ clearLabel: 'Same as the liner' }` with no lender. `isPlane` stays false for the lining.
- **Commits:** `test: the gutter lining of a porch takes its own finish and goes back to its liner` / `feat: finish the gutter lining of a porch from the inspector`
- [ ] RED, GREEN, BLUE

### Cycle 4: One flight of porch steps takes its own finish

- **Behavior:** while Steps is chosen, a second list "Flight" offers "All steps" and each drawn flight by its name, in the stored order, which is the order of the steps list above. It shows when the porch draws two or more flights, when one flight is the active surface, or when a flight has a finish of its own. A flight with no finish shows that of the steps, and "Same as the steps" clears its own.
- **Public signatures:**

  ```ts
  export interface PorchFinishSurfaces {
    parts: readonly PorchSurfaceRef[]
    roofParts: readonly PorchSurfaceRef[]
    /**
     * The steps as a whole, then each flight that has treads, in the stored order. Empty when no
     * flight has any.
     */
    stepsParts: readonly PorchSurfaceRef[]
  }
  // exist
  export function porchFlightSurface(porchId: string, stepsId: string): PorchSurfaceRef
  export function porchFlightNames(porch, northBearing?): ReadonlyMap<string, string>
  ```

- **Test files:** `core/scene/porch-finish-surfaces.test.ts`; new `editor/elements/porch/porch-finish-section-flights.test.tsx`; `editor/elements/porch/porch-inspector-finish.test.tsx`.
- **RED cases, core:** `stepsParts` for one flight, for two sides, for two flights on one side (`far-steps` before `near-steps`); empty with no flight, with the grade at the deck, and for a porch that breaks a rule. `parts` holds the steps once and no flight.
- **RED cases, section:**
  1. Two sides, steps active: the list is All steps, South steps, East steps, and All steps is pressed. While Deck is chosen there is no "Flight" group.
  2. Two flights on one side: All steps, South steps 2, South steps 1. A north bearing of a quarter turn renames them. The same porch stored clockwise (`clockwiseForm(porchWithTwoFlightsOnOneSide())`): All steps, South steps 1, South steps 2, for `far-steps` and then `near-steps`, the names that the steps list gives them. Pressing South steps 1 there makes `far-steps` the active surface.
  3. One flight, steps active, no finish: no "Flight" group. The same porch with that flight active, and with a finish on that flight and the steps active: All steps, South steps, with the active one pressed.
  4. An active flight presses Steps and its own name. Pressing East steps makes that flight the active surface and dispatches nothing.
  5. A color on a chosen flight dispatches `assignSurfacePaint` on that flight alone; with All steps chosen it goes to the steps.
  6. A flight with none of its own shows the color and the sheen of the steps and has no "Same as the steps" button; with its own it shows that, and the button dispatches one `clearSurfacePaint` on the flight. All steps never shows the button.
- **RED cases, inspector:** with two flights, choosing East steps and a color stores one entry, `porch-part:porch-sample:steps:side-steps`; one undo removes it. "Same as the steps" removes a stored entry, and one undo brings it back.
- **Sweeps and fixtures (same RED step):** add `'Flight'` to `ChoiceGroup` in `porch-finish-section-test-support.tsx` with `flightLabels()`, `pressedFlights()`, and `flightButton(name)`; the exact `toStrictEqual` of a porch with no roof in `porch-finish-surfaces.test.ts` compares `keysOf`, so let `keysOf` return `stepsParts` too and extend the three whole-object expectations. New story `OneFlight`: two flights, the east one active with a color of its own; the play checks the two pressed buttons and "Same as the steps". Run every `editor/elements/porch/*.test.tsx`: a query for a button named "South steps" must name its group.
- **Implementer may touch:** `core/scene/porch-finish-surfaces.ts`, `porch-finish-options.ts`, `porch-finish-section.tsx`.
- **GREEN approach:** `flightOptions(porch, stepsParts, northBearing)` beside `roofPlaneOptions`. It names the flights with `porchFlightNames(woundStoredPorch(porch), northBearing)`, as the steps list does, because the section gets the porch as stored. The section takes the pieces of the chosen part from one function that returns the label of the second list and its options, "Roof plane" or "Flight", or none, and renders one second list. `finishFallback` gives the steps and "Same as the steps" for a `porch-part` with a `stepsId`. `PorchFinishSection` is close to 40 lines, so the choice of part and piece moves to `porch-finish-options.ts`.
- **Commits:** `test: one flight of porch steps takes its own finish and goes back to the steps` / `feat: finish one flight of porch steps from the inspector`
- [ ] RED, GREEN, BLUE

### Cycle 5: The section never edits a part that was not chosen

- **Behavior:** when the active surface belongs to the porch and is not in the lists, no button is pressed at the level where it is missing. The color, sheen, and pattern controls and the clear button are gone, and a hint reads "The part you chose is not drawn now. Choose another one." A press on any button goes on from there. With no active surface, or one outside this porch, the section still shows Deck. A porch that draws nothing still shows no section, whatever surface is active.
- **Public signatures:** none new.
- **Test files:** new `editor/elements/porch/porch-finish-section-missing-part.test.tsx`; `porch-finish-section.test.tsx`, `porch-finish-section-roof.test.tsx`, `porch-inspector-finish.test.tsx`.
- **RED cases** (1 to 3 and 6 each expect the hint and no swatch button, no "Finish" group, no "Deck pattern" or "Roofing" group, and no button matching `/^Same as/`, also when the missing surface has a stored finish):
  1. No part pressed: the railing of a porch with none; the trim of a masonry stoop; the lining after the last gutter is gone; a roof plane of a porch with no roof; a flight of a porch with no steps.
  2. Roof pressed and no plane pressed: the plane of a side that is now a gable; the roof deck of a roof with no flat top.
  3. Steps pressed, the "Flight" list shown, and no flight pressed: a removed flight, on a porch with one flight left and on one with two.
  4. From case 1, pressing Columns makes it active, shows its controls, and takes the hint away. From case 2, pressing Whole roof does the same.
  5. No hint for a surface that is listed, and none with no active surface, with the columns of another porch, or with a house roof plane: Deck is pressed there.
  6. Inspector: paint the columns, turn the supports off: no part is pressed, there is no swatch, and the stored finish stays. One undo presses Columns again with its color.
  7. A porch that breaks a rule and draws nothing (railing height 0), with its deck active and with its railing active (`it.each`): the container is empty, with no group and no hint. This case passes before GREEN and guards it. The test "are not shown, nor is the section, for a porch that draws nothing" stays; it has no active surface.
- **Sweeps and fixtures (same RED step):** these pinned the old fallback and change: "is the deck when the porch no longer draws the active part" (`porch-finish-section.test.tsx`; move it to the new file as case 1), "is the whole roof when the side of the active plane is now a gable" (`porch-finish-section-roof.test.tsx`), and "takes Columns out of the list when the supports go off" (`porch-inspector-finish.test.tsx`, `pressedParts()` is `[]`). New story `ChosenPartNotDrawn` with a play that finds the hint.
- **Implementer may touch:** `porch-finish-options.ts`, `porch-finish-section.tsx`.
- **GREEN approach:** the section returns null when `parts` is empty, before it looks for the chosen part. A missing chosen part no longer returns null. `chosenOption` returns the option with the key of the surface, or undefined. The section asks for the default, the first part, only when the active surface is not one of this porch. The test for that is the one in `porchPaintTarget`, `active !== null && 'porchId' in active && active.porchId === porch.id`; `core/index.ts` does not export `isPorchSurface`, and this needs no core change. The surface to edit is the pressed piece when the chosen part has a second list, else the pressed part; with none, render the hint in a `<p className="finish-section__hint">` in place of the controls. `Segmented` takes a `value` that matches no option and presses none; pass an empty string. An active surface of the porch counts as "a flight is the target" for the list of Cycle 4 also when that flight is gone.
- **Commits:** `test: the porch finish section edits nothing when the chosen part is not drawn` / `fix: stop a color from landing on another part when the chosen porch part is gone`
- [ ] RED, GREEN, BLUE

### Pin: The lists hold every surface that a click can reach

One `test:` commit that passes at once, with no product code. If it fails, stop and report the defect.

- **Test files:** new `bridge/react/porch-finish-reach.test.ts`; `editor/paint/entity-surface.test.ts`.
- **Cases:**
  1. For each of these porches, build the scene with `sceneOnce(sceneGraph({ nodes, elements: { porch: [node] } }))`, as `bridge/react/scene-selection-porch-steps-and-gutters.test.ts` does, collect `surfaceKey(mesh.userData.surface)` of every `Mesh` that has one, and expect each key among `parts`, `roofParts`, and `stepsParts`: the sample porch, a wood stoop, a masonry stoop, a porch with no roof, one with two flights and a gutter, one with a gable, a mansard with a flat top, the wrap-around porch, and the entry bay porch. The grade is below the deck, so the steps have treads. Also expect the collected set to hold the base, so an empty scene cannot pass.
  2. The rows `surfacesOfP1` of `entity-surface.test.ts` gain the base, one flight (`porchFlightSurface('p1', 's1')`), and the gutter lining: a selected porch keeps each as its target.
- **Commit:** `test: pin that the porch finish lists hold every surface a click can reach`
- [ ] Pin

---

## Choices taken without a ruling

1. "Gutter lining" stands under "Applies to", as on a house roof, and not under "Roof plane".
2. Base stands after Deck, because the two are one body and the list runs from the deck up to the roof. Deck stays first and is the default.
3. Trim leaves the list of a wood stoop as soon as its base has a finish. The stored trim finish stays and shows again with "Same as the trim".
4. A masonry or stone base has no clear button, like the deck, the columns, and every other part whose finish covers a neutral look. A clear button for all of them is a separate piece of work.
5. A porch with one flight shows the "Flight" list only when that flight was picked in the 3D view or has its own finish. When "All steps" is pressed there, or "Same as the steps" clears the last own finish, the list or the button goes away, as "Same as the roof" does today.
6. Flights stand in the stored order, the order of the steps list in the same inspector.
7. When the chosen part is gone, the section asks for a new choice and does not jump to the deck. An undo that brings the part back also brings back the choice.

## After the cycles (coordinator)

1. **Story baselines** (linux only, through `.github/workflows/refresh-story-baselines.yml`). New, besides the pictures that `2026-12-24-finish-a-porch-from-the-inspector.md` still owes: `PorchFinishSection` stories PaintedTrimOnTheBase, MasonryStoop, GutterLining, OneFlight, ChosenPartNotDrawn. The owed pictures of SamplePorch and Stoop now show Base. The four `editor-elements-porchinspector--*` pictures move because the list has one more button. Explain any other file that moves.
2. **Scene baselines.** None may move from this work. The BLUE step of Cycle 1 touches the deck builder without changing what it draws.
3. **Journey.** `finish-a-porch` (still owed by the earlier plan) gains two steps: click the side of the deck in the 3D view, check that Base is pressed, give it a color, and find it after the reload; and add a second flight, give it a color, and press "Same as the steps".
4. **Checks.** Typecheck, lint, format check, the full test run, build, and `pnpm rgb:audit` over the range.
5. **Follow-up issues to propose.** A way to remove the finish of any part, on porches, roofs, and chimneys. The Finish section of a house roof still falls back to the whole roof when the chosen plane or lining is gone, and should follow the rule of Cycle 5.
