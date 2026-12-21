# Plan: Preview porch steps at the pointer while "Add steps" is armed (#1714)

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads
> implementation source and the implementer never reads test source. Every cycle ends with a
> `refactor:` commit, empty when the review finds nothing. The cycles are grouped in five parts that
> land as one pull request. Do not start a cycle that depends on an open owner decision (see
> "Decisions for the owner") before the owner has ruled on it.

Issue: #1714 (milestone 0.5.0). Written on branch `feat/preview-porch-steps-at-the-pointer`, from
`main` at 9e9540047 (the wrap-around porches merged). Prior rulings: ADR-0287 (the Porch tool and
the "Add steps" placement), ADR-0273 (one feedback context for a registered tool), ADR-0283 (the
tool contract and the keyboard router), ADR-0115 (the keyboard candidate), ADR-0155 (the Escape
ladder), ADR-0276 (the steps commands), ADR-0281 (outlines with inside corners), ADR-0111 (story
coverage), ADR-0225 (the proof of a GREEN).

## Goal

While "Add steps" is armed, a faint flight of steps follows the pointer over the plan. It snaps to
the nearest open side of the selected porch that has room, within a reach, and shows the whole
flight from the deck edge out to where its lowest step meets the ground. A click sets the flight
exactly where the ghost shows it. Away from every open side no ghost shows, and a click says where
steps go. An open side can take several flights: over a side that already holds one, the ghost
moves into the nearest free stretch beside it. The keyboard gets an equal path (decision 1). The
button no longer adds steps at a place of its own choosing (decisions 1 and 4).

The owner's words of 20 December 2026: "Add steps" should add a semi-transparent set of steps to
the cursor that snaps to the nearest open edge within a reasonable range (along with the ground
beneath the porch) and then gets set by clicking, rather than the button placing steps at an
arbitrary location. Several flights on one edge must stay possible.

## Facts this plan rests on

Each was read on this branch at 9e9540047 unless it names another branch.

- The steps tool is `porchStepsTool` (`editor/elements/porch/porch-steps-tool.ts`): id
  `place-porch-steps`, label "Add steps", cursor `crosshair`, `keepsSelection`, no chip, no
  `takesPlanKeys`. Its hook `usePorchStepsTool` (`use-porch-steps-tool.ts`) has `onPointerDown`
  only. On mount and on each change of the porch it calls `show({ announcement:
PORCH_STEPS_ARMED_SENTENCE, marks: freeOpenEdgeSegments(porch) })`. A primary press runs
  `openEdgeAt(porch, point, snapRadiusMm)` and `withNewPorchSteps(porch, place)?.at(-1)`,
  dispatches `addPorchSteps(floorId, porchId, flight)` and calls `useFinishStepsPlacement()`, which
  returns to Select with "Steps added" (transient). A press that finds nothing shows the notice
  `PORCH_STEPS_REFUSED_SENTENCE` ("Steps go on an open side") with the marks, and the tool stays
  armed.
- `openEdgeAt(porch, point, toleranceMm)` (`core/porch/open-edge-at.ts`) returns a
  `NewFlightPlace` (`{ edgeId, position }`, position along the outline wound counterclockwise) for
  the nearest open edge within the tolerance, with the three-step tie rule of ADR-0287, and nothing
  when an attached edge is strictly nearer. `freeOpenEdgeSegments(porch)` gives the open edges with
  room.
- `withNewPorchSteps(porch, at?)` (`core/porch/new-porch-steps.ts`) returns the steps list in the
  wound frame with one more flight, last. With `at`, `withNewPorchStepsAt` centers the flight
  there, narrows it to a short edge, and moves it into the nearest gap between the flights already
  on the edge, which is how several flights share one edge. Without `at` it is the fallback: the
  middle of the longest open edge with no flight, else the longest open edge with room, in the gap
  nearest its middle. The issue comment of 20 December notes that this can pick the short end of
  an arm while a longer edge has room beside its flight. New flights are 1200 wide
  (`NEW_PORCH_STEPS_WIDTH_MM`) with treads 280 deep (`NEW_PORCH_STEPS_TREAD_DEPTH_MM`).
- Callers of the fallback (no `at`): `editor/elements/porch/porch-steps-props.ts` (`canAdd` and
  `onAdd`), `porch-handles-inside-corners-test-support.ts`, and the tests in
  `core/porch/new-porch-steps.test.ts` (ten calls). `core/porch/starting-porch.ts` passes a place.
- `porchFlights(porch, levels)` (`core/porch/porch-steps.ts`) derives each flight down to the
  grade: `riserCount = countToCover(deckTop - grade, 190)`, `riserCount - 1` treads of the flight's
  tread depth, each with four corners in plan. A deck at or below the grade has no riser, and a
  deck one riser high has no tread. `porchLevels(porch, { floor, gradeElevation })` gives the
  levels; `porch-steps-props.ts` builds the context with `resolveGradeElevation(site)`.
- The plan draws a flight with `porchStepPrimitives(node)` (`core/scene/porch-plan-lines.ts`):
  one polygon per tread, then a shaft and an arrowhead up to the deck, all on `belowWalls` with the
  `outline` stroke. A flight with no tread draws nothing.
- `ToolFeedback` (`editor/tools/tool-feedback-context.ts`) has `outline`, `marks`, `candidate`,
  `notice`, `announcement`, and `transient`. `moveOutline(outline, candidate)` changes the outline
  and candidate without raising `attempt`. `ToolFeedbackLayer` (`editor/plan/tool-feedback-layer.tsx`)
  draws them as SVG over the plan, `aria-hidden`, with no pointer events, and renders nothing when
  outline, marks, and candidate are all absent. The outline is a dashed accent polygon with a 25
  percent white fill (`editor/plan/plan-overlay.css`, which has a CSS test,
  `editor/plan/plan-overlay.css.test.ts`).
- The move-drag ghost of the select tool is drawn on the canvas in `--color-canvas-ghost`
  (`editor/design-system/tokens.css` and `tokens-arris.css`, light and dark): a warm brass at 45 to
  50 percent alpha in the default theme. It is the editor's one existing look for "where this will
  land".
- The newest tool with a snapping ghost is the Bay window tool on branch `feat/bay-and-bow-windows`
  (`editor/elements/bay/use-bay-tool.ts` and `use-bay-tool-keys.ts`, read only). It uses
  `usePlanGesture` for `press` and `move`, `onPointerLeave` to take the ghost away, a candidate
  point moved by `nudgeCandidate` (100 mm per arrow key, `editor/plan/keyboard-candidate.ts`),
  Enter to place at the candidate, `keyBelongsElsewhere` as its guard, and `moveOutline` and
  `removeOutline` for a ghost that changes in silence. A point beyond the snap radius of every wall
  shows no ghost, and a press there shows a notice. The Chimney tool on `main`
  (`editor/elements/chimney/use-chimney-ghost.ts`) is the same pattern.
- `keyBelongsElsewhere` (`editor/plan/keyboard-guard.ts`) leaves the arrow keys to a tool when a
  plain button has the focus, and leaves Enter to the focused button except the armed tool's chip
  (`buttonOwnsEnter`, `isArmedToolChip`). ADR-0283 decision 19 keeps that until #1679.
- `ToolEntry.takesPlanKeys` (`editor/tools/tool-entry.ts`) leaves the arrows, Enter, and Space on a
  focused plan proxy to a tool with a keyboard candidate.
- The snap radius is `pixelRadius / viewport.scale` (`editor/plan/snap-radius.ts`), 12 screen pixels
  by default (`SNAP_PIXEL_TOLERANCE`), whether snapping is on or off.
- "Add steps" (`editor/elements/porch/porch-steps-list.tsx`, `AddPorchPartButton`) tells a pointer
  click from a keyboard activation by `event.detail`. A pointer click calls `onArmPlacement`
  (`useStepsPlacement().arm`, absent when the plan is hidden) and a keyboard activation calls
  `onAdd`, which adds the fallback flight at once from Select and while armed. In the 3D-only view
  a pointer click adds at once too. `useArmPorchTool(id)` calls `setTool(id)`; the provider empties
  the feedback on a change of tool, and `useReturnToSelect` is the one way to change tool and show
  feedback in one update.
- `useViewMode()` (`editor/viewport/view-mode.tsx`) gives `mode` and `setMode`.
- `porchFlightNames(porch, northBearing)` names flights "South steps", "South steps 2".
- `editor/elements/porch/porch-steps-test-support.tsx` is at the 300-line limit. New helpers go in a
  new support file.
- The steps tests that pin the keyboard path of today: `porch-steps-added-by-keyboard.test.tsx`,
  `porch-steps-armed-keyboard.test.tsx`, `porch-steps-more-flights.test.tsx` (its keyboard case),
  `porch-steps-held-key.test.tsx`, `porch-steps-arming.test.tsx` ("Add steps" from the keyboard),
  `porch-steps-marks.test.tsx` ("go when Enter on the armed button adds the flight"),
  `porch-steps-view-modes.test.tsx` (the 3D-only view), and `porch-inspector-add-remove-steps.test.tsx`.
  The journey `e2e/tests/journeys/draw-a-porch.spec.ts` adds a flight with a click on "Add steps"
  and a click beside the east handle, which still works.
- The tool contract of ADR-0283 (`ToolEntry.machine`) is not built on `main`. The steps tool stays a
  pointer hook here. If the contract lands first, build the same behavior as a machine and keep the
  tests.

## Global constraints

- The layer rules of `ARCHITECTURE.md`. `core/` imports no React. `editor/plan/` and
  `editor/tools/` name no porch. The editor reaches core through `core/index.ts`.
- Functions of at most 40 lines, files of at most 300, at most three parameters, no magic numbers.
  `pnpm dup` allows no copy.
- Node v22 first on `PATH` for `pnpm`, `vitest`, and Stryker.
- A `feat:` or `fix:` commit touches no test file. Stories, `*-test-support.*` files, and tests
  belong to the RED commit. `test(e2e):` and `docs:` commits stand outside the cycles. A `refactor:`
  commit never edits a test body.
- A RED may hold tests that pass on arrival, next to the failing ones, when the cycle says so. The
  test author lists them in the commit body.
- A RED that changes the keyboard path retrofits every sibling test named in "Facts" that pins the
  old path, in the same commit. Grep for `onAdd`, `'{Enter}'`, and `Steps added` under
  `editor/elements/porch/` first.
- No command is added. One placement is one `floor/add-porch-steps`, one undo step. A ghost move
  dispatches nothing and opens no transaction.
- Every new component module has a story (ADR-0111). US English. Test buildings are invented.
  North is plan-up unless a test sets a bearing.
- Every existing porch scene baseline and story baseline passes unchanged, except the ones a cycle
  names.

## Decisions this plan makes

These are engineering choices inside the owner's request. The owner can overrule any of them.

1. **One function gives the ghost and the press.** `newFlightPreview(porch, place, context)` gives
   the flight a press adds and its derived treads. The pointer move draws it and the press
   dispatches its flight, so the click lands exactly where the ghost was. The press never recomputes
   with other inputs.
2. **The ghost draws like a placed flight, faint.** Its shapes are the plan primitives of the
   flight (`porchFlightPrimitives`, split out of `porchStepPrimitives`): each tread as a polygon and
   the arrow up to the deck, plus the span of the flight along the deck edge, so a flight with no
   tread still shows where it goes. It is drawn in `--color-canvas-ghost`, the move ghost's color,
   strokes at that color and fills at 35 percent of it, so it reads as "not placed yet" in both
   themes and beside the accent marks.
3. **The ghost goes through the feedback context.** `ToolFeedback` gains `ghost` and the value gains
   `moveGhost`, which changes the ghost in silence as `moveOutline` does (ADR-0273). It is not drawn
   through the canvas move ghost, which belongs to the select tool's drag.
4. **The marks stay.** The free open sides stay marked while the ghost shows, so the user sees every
   side that can take steps and the one that will.
5. **Pointer moves are silent.** Only the keyboard path speaks a place (ADR-0273: a tool shows a
   sentence only when it is new).
6. **A ghost over a side with no room shows nothing.** The tie rule of `openEdgeAt` already prefers
   a side with room. When the nearest side has none, no ghost shows and a press gives today's
   notice, which a test pins.

## Decisions for the owner

Each needs a ruling before the cycles it names. The recommendation is the first option.

### Decision 1: what the keyboard does with "Add steps" (cycles 10 to 12)

The issue text says "Keyboard use stays as it is: a press from the keyboard adds a flight at once."
Your words of 20 December ask that the button stop placing steps at an arbitrary place, and the
keyboard path is the one that still does that.

- **A. The keyboard gets the ghost too (recommended).** Enter or Space on "Add steps" arms the same
  placement as a click, with the ghost shown at once at a starting place (the middle of the longest
  free stretch of any open side). The arrow keys move the ghost, Enter or Space adds the flight
  there, and Escape ends the placement with nothing added. One press more than today, and the
  keyboard user chooses the place before adding, as the pointer user does. The issue text is
  updated to match.
- **B. The keyboard adds at once, at a better place.** Enter or Space adds a flight at once at the
  middle of the longest free stretch, as the issue text says. The ghost and the arrow keys work only
  once a pointer click has armed the placement. A keyboard user moves the flight afterward with its
  Position field.
- **C. No change to the keyboard.** The keyboard adds at once with today's rule, and the ghost is for
  the pointer only.

### Decision 2: what "the ground beneath the porch" means (cycles 1, 6)

- **A. The plan ghost reaches the ground (recommended).** The ghost in the plan shows every tread
  out to where the lowest step meets the ground, with the rise and run that the porch's height above
  the ground gives the added flight. A low deck shows a short flight and a high deck a long one. The
  issue text already reads it this way. A 3D ghost becomes a follow-up issue.
- **B. A, and a ghost in the 3D pane.** In the split view the 3D pane also shows a translucent block
  from the deck down to the ground. No tool has a 3D ghost yet, so this is new work in `engine/`
  and `bridge/` (about three more cycles and scene baselines).
- **C. A, and placing from the 3D pane.** Pointing at the ground beside the porch in the 3D pane also
  moves the ghost and a click there adds the flight. This needs picking on the ground plane and is
  larger than B.

### Decision 3: how far from an open side the ghost reaches (cycles 2, 8)

- **A. The snap radius plus the run of the flight (recommended).** The ghost shows while the pointer
  is within the snap radius (12 screen pixels by default) plus the depth of the flight from the deck
  edge, on either side of the edge. Pointing anywhere over the ground the steps would cover finds
  the side. For a deck four risers high the run is 840 mm.
- **B. The snap radius only.** As today's click: 12 screen pixels, so the pointer has to be on or
  very near the deck edge, and the ghost lies mostly beyond the pointer.
- **C. A fixed distance, 1500 mm.** The same reach at every zoom, however high the deck.

### Decision 4: the 3D-only view, and the button's own placement rule (cycle 13)

With the 3D-only view there is no plan to point at, and today the button adds at once at the
fallback place there.

- **A. Switch to the split view and arm (recommended).** "Add steps" in the 3D-only view switches to
  the split view and arms the placement, from the pointer and from the keyboard, so every flight is
  placed with the ghost. The fallback of `withNewPorchSteps` goes, and nothing adds steps at a place
  the button chose.
- **B. Unavailable in the 3D-only view.** The button stays focusable and says "Show the plan to
  place steps" (ADR-0227). The fallback goes.
- **C. Keep adding at once in the 3D-only view.** At the middle of the longest free stretch, which
  fixes the short-arm case of the issue comment. The old "first free edge" rule goes.

### Decision 5: after a flight is placed (cycle 7)

- **A. Return to Select, as today (recommended).** The porch stays selected and one more click on
  "Add steps" places the next flight. ADR-0287 and the existing steps tests pin this.
- **B. Stay armed.** The ghost stays for the next flight until Escape, as the Porch and Bay window
  tools stay armed.

## Contract

Names the tests import. Signatures may gain fields, not lose them.

```ts
// core/porch/new-flight-preview.ts (new; exported from core/index.ts)
export interface NewFlightPreview {
  /** The flight a press at the place adds, in the wound frame, as `withNewPorchSteps` gives it. */
  readonly flight: PorchSteps
  /** The flight derived down to the grade, as `porchFlights` gives it for the wound porch. */
  readonly derived: PorchFlight
  /** The flight's two ends on the deck edge, in plan millimeters, counterclockwise. */
  readonly span: readonly [Point, Point]
}
/** Undefined where `withNewPorchSteps(porch, place)` is undefined. */
export function newFlightPreview(
  porch: Porch,
  place: NewFlightPlace,
  context: PorchContext,
): NewFlightPreview | undefined
/** How far a new flight reaches out from the deck edge: its treads times their depth; 0 with none. */
export function newFlightRun(porch: Porch, context: PorchContext): number

// core/porch/new-porch-steps.ts
/**
 * The middle of the longest free stretch of any open edge, in the wound frame, or undefined when no
 * open edge has room. A tie goes to the edge first in the wound outline, then the stretch earlier
 * along it.
 */
export function startingFlightPlace(porch: Porch): NewFlightPlace | undefined
// After cycle 13 (decision 4 A or B): withNewPorchSteps(porch, at: NewFlightPlace), `at` required.

// core/scene/porch-plan-lines.ts (exported from core/index.ts)
/** The treads of one flight, then its arrow up to the deck. Nothing for a flight with no tread. */
export function porchFlightPrimitives(flight: PorchFlight): PlanPrimitive[]

// editor/tools/tool-feedback-context.ts
export interface GhostShape {
  readonly points: readonly Point[]
  /** A polygon when true, a polyline when false. */
  readonly closed: boolean
}
// ToolFeedback gains: readonly ghost?: readonly GhostShape[]
// ToolFeedbackValue gains:
//   readonly moveGhost: (ghost: readonly GhostShape[] | undefined) => void  // keeps the rest, no new attempt
// A sibling of useReturnToSelect, for decision 1 A and decision 4 A:
export function useArmTool(): (tool: ToolId, feedback: ToolFeedback) => void

// editor/elements/porch/porch-tool-messages.ts
export const PORCH_STEPS_OUT_OF_REACH_SENTENCE = 'No open side within reach'
/** "South steps 2, position 3.40 m": the flight's name and its Position field value. */
export function porchStepsGhostSentence(name: string, position: string): string
/** "South steps 2 ready. Arrow keys move them, Enter adds them, Escape cancels" */
export function porchStepsReadySentence(name: string): string
```

The DOM the tests read: the ghost's polygons carry `data-testid="plan-tool-ghost"` and the class
`plan-overlay__tool-ghost`; its polylines carry `data-testid="plan-tool-ghost-line"` and the class
`plan-overlay__tool-ghost-line`. Points are screen pixels; the test support turns them back into plan
millimeters with the viewport, as `markedSides` does for the marks.

## Parts and cycles

| Part | Cycles   | What                                           | Layers       | Needs decisions |
| ---- | -------- | ---------------------------------------------- | ------------ | --------------- |
| 1    | 1 to 4   | The flight a place gives, its reach and shapes | core         | 2, 3            |
| 2    | 5        | The ghost channel of the feedback context      | editor       | none            |
| 3    | 6 to 9   | The pointer ghost and the click                | editor       | 3, 5            |
| 4    | 10 to 12 | The keyboard path                              | editor       | 1               |
| 5    | 13       | The 3D-only view and the end of the fallback   | core, editor | 4               |

Thirteen cycles with the recommended options. Under decision 1 B, cycle 10 becomes "Enter or Space
adds at once at `startingFlightPlace`" and cycles 11 and 12 apply only after a pointer arm. Under
decision 1 C, cycles 10 to 12 drop and cycle 4 serves only decision 4. Under decision 3 B, cycle 2
drops and cycle 8 pins the snap radius. Under decision 2 B or C, a sixth part follows with its own
plan.

### Part 1: core

### Cycle 1: A place on an open edge gives the flight a press adds and its treads down to the ground

- **Tests.** `core/porch/new-flight-preview.test.ts` (new), with the samples of
  `core/porch/porch-steps-test-support.ts` and `porch-inside-corner-samples-test-support.ts`:
  - On a rectangle porch whose deck is four risers above the grade, a place at the middle of the
    south edge gives a flight equal to `withNewPorchSteps(porch, place).at(-1)` but for its id,
    `derived.riserCount` 4, three treads, the outer corners of the last tread 3 x 280 mm out from the
    edge, and a span 1200 long centered on the place.
  - A place over a flight already on the edge gives a flight flush beside it in the nearest gap, and
    the two do not overlap. A second place beside that gives a third on the same edge while a gap
    holds one.
  - A deck at the grade gives zero risers and no tread, and still a span. A deck one riser high gives
    one riser, no tread, and a span.
  - A place on an attached edge, an unknown edge, or an edge with no gap left gives undefined.
  - The porch stored clockwise gives the same preview as stored counterclockwise.
  - On `wrapAroundPorch` a place on the short end of an arm gives a flight narrowed to that edge.
- **Implementer.** `core/porch/new-flight-preview.ts` (new), `core/index.ts`. Derive the treads with
  `porchFlights({ ...wound, steps: [flight] }, porchLevels(wound, context))`.

### Cycle 2: A new flight reaches out from the deck by its treads (decision 3 A)

- **Tests.** `core/porch/new-flight-run.test.ts` (new): four risers give 3 x 280; one riser gives 0;
  a deck at or below the grade gives 0; a higher deck gives a longer run; the run is the outward
  extent of `newFlightPreview(...).derived` for any place.
- **Implementer.** `core/porch/new-flight-preview.ts`.

### Cycle 3: One flight's plan shapes are the ones the placed flight draws

- **Tests.** `core/scene/porch-flight-primitives.test.ts` (new):
  - For a porch node with two flights, `porchStepPrimitives(node)` equals
    `porchFlightPrimitives(flight)` of each flight in order, concatenated. This pins today's output.
  - A flight with three treads gives three polygons, then a shaft, then an arrowhead. A flight with
    no tread gives nothing.
- **Implementer.** `core/scene/porch-plan-lines.ts`, `core/index.ts`. No plan story baseline changes.

### Cycle 4: The starting place is the middle of the longest free stretch

- **Tests.** `core/porch/starting-flight-place.test.ts` (new):
  - A rectangle porch with no flight: the middle of its longest open edge.
  - The case of the issue comment: an L whose long front edge holds one flight with room for more
    beside it, and whose arm has a free short end. The place is in the long edge's free stretch,
    not on the arm.
  - Two stretches of one length: the edge first in the wound outline, then the earlier stretch.
  - No open edge with room: undefined. A porch stored clockwise: the same place.
  - `withNewPorchSteps(porch, startingFlightPlace(porch))` always gives a flight when the place is
    defined.
- **Implementer.** `core/porch/new-porch-steps.ts`, `core/index.ts`.

### Part 2: the ghost channel

### Cycle 5: The feedback context carries a ghost, and the plan draws it faint

- **Tests.**
  - `editor/plan/tool-feedback-layer-ghost.test.tsx` (new): a closed shape draws one
    `plan-tool-ghost` polygon and an open one a `plan-tool-ghost-line` polyline, at the screen points
    of the viewport; the layer draws a ghost with no outline, mark, or candidate; it stays
    `aria-hidden` with no pointer events; marks and ghost draw together.
  - `editor/tools/tool-feedback-ghost.test.tsx` (new), through the provider: `moveGhost` keeps the
    notice and the announcement and does not raise `attempt`; `moveGhost(undefined)` removes the
    ghost and keeps the marks; `clear()` and a change of tool remove it; `useArmTool()(id, feedback)`
    arms the tool and shows the feedback in one update, so the feedback survives the change of tool.
  - `editor/plan/plan-overlay.css.test.ts`: the ghost classes stroke and fill with
    `var(--color-canvas-ghost)`, the fill at `fill-opacity: 0.35`, and the polylines have no fill.
  - Story `GhostOfAFlight` in `editor/plan/tool-feedback-layer.stories.tsx`: three marked sides and
    a ghost flight of three treads with its arrow and span. Its play function counts three
    `plan-tool-ghost` polygons.
- **Implementer.** `editor/tools/tool-feedback-context.ts`, `editor/tools/tool-feedback-provider.tsx`,
  `editor/plan/tool-feedback-layer.tsx`, `editor/plan/plan-overlay.css`.

### Part 3: the pointer ghost

New support file for Parts 3 to 5: `editor/elements/porch/porch-steps-ghost-test-support.ts` with
`ghostTreads()` and `ghostSpan()` (plan millimeters read back from the DOM), `moveOver(point)`, and
`leavePlan()`. It builds on `mountSelectedPorch` and does not grow `porch-steps-test-support.tsx`.

### Cycle 6: While armed, a ghost flight follows the pointer and snaps to the nearest open side

- **Tests.** `editor/elements/porch/porch-steps-ghost.test.tsx` (new):
  - Before any pointer move no ghost shows; the marks do.
  - A move just outside the middle of the east side shows the treads of
    `newFlightPreview(porch, openEdgeAt(...), context).derived` and its span, in plan millimeters
    within 1 mm.
  - A move along the side moves the ghost with it; a move nearer the south side moves it there.
  - A move over the flight already on a side shows the ghost flush beside that flight, not over it.
  - A move over a side whose flights leave no room shows no ghost.
  - A move beyond the reach of every open side shows no ghost, and one back in reach shows it again.
  - Leaving the plan takes the ghost away.
  - A higher deck (a larger `deckDrop` below the floor, the same grade) shows more treads.
  - No pointer move dispatches a command, and the live region keeps the armed sentence.
- **Implementer.** `editor/elements/porch/use-porch-steps-tool.ts`, a new
  `editor/elements/porch/use-porch-steps-ghost.ts`, and a small mapper from plan primitives to ghost
  shapes in the porch folder. Use `usePlanGesture` for `press` and `move`, as the Bay window tool
  does. The ghost is drawn again when the porch changes (an undo while armed).

### Cycle 7: A click adds the flight the ghost shows, and an open side takes several

- **Tests.** `editor/elements/porch/porch-steps-ghost-press.test.tsx` (new):
  - A press after a move adds one flight whose derived treads are the ghost's, says "Steps added",
    returns to Select (decision 5 A), and keeps the porch selected; one undo removes it.
  - Two rounds of arming and pressing at the same point of one side give two flights on that side,
    the second flush beside the first, and the side's third press goes into the next free stretch.
  - A press with no ghost shows "Steps go on an open side" and the marks, adds nothing, and stays
    armed; the next move in reach shows the ghost again.
  - A touch tap with no move before it adds the flight the ghost there would show.
- **Pins expected to pass on arrival:** the existing `porch-steps-placement.test.tsx` cases.
- **Implementer.** `editor/elements/porch/use-porch-steps-tool.ts`.

### Cycle 8: The ghost reaches as far as the flight would (decision 3 A)

- **Tests.** `editor/elements/porch/porch-steps-ghost-reach.test.tsx` (new):
  - A point outside the east side at the snap radius plus the run less 1 mm shows the ghost, and
    1 mm beyond shows none; a press at each adds a flight and refuses, in that order.
  - Inside the deck the same reach holds.
  - Zooming in shortens the snap part of the reach and not the run part.
  - A point nearer an attached edge than any open edge shows no ghost.
- **Implementer.** `editor/elements/porch/use-porch-steps-ghost.ts`.

### Cycle 9: The ghost goes whenever the placement ends

- **Tests.** `editor/elements/porch/porch-steps-ghost-ends.test.tsx` (new): the ghost goes, with the
  marks, when a press adds the flight, on Escape, when another tool is chosen, when an undo removes
  the porch, when another floor becomes active, and when the view hides the plan; it is not there
  when the plan shows again. An undo that frees room on a side while armed moves the ghost into it
  at the next move.
- **Pins expected to pass on arrival:** most of these, from the provider's clear on a change of
  tool. The test author lists which.
- **Implementer.** `editor/elements/porch/use-porch-steps-ghost.ts` as needed.

### Part 4: the keyboard (decision 1 A)

### Cycle 10: Enter or Space on "Add steps" arms the placement with the ghost at the starting place

- **Tests.** `editor/elements/porch/porch-steps-keyboard-ghost.test.tsx` (new):
  - From Select, in the plan and the split view, Enter or Space on "Add steps" dispatches nothing,
    arms "Add steps", shows the ghost at `startingFlightPlace(porch)`, and says
    `porchStepsReadySentence("South steps 2")` for the front porch.
  - The focus stays on "Add steps".
  - A held Enter arms once and adds nothing.
- **Retrofits in the same RED:** `porch-steps-added-by-keyboard.test.tsx`,
  `porch-steps-armed-keyboard.test.tsx`, the keyboard case of `porch-steps-more-flights.test.tsx`,
  `porch-steps-held-key.test.tsx`, `porch-steps-arming.test.tsx`, `porch-steps-marks.test.tsx`, and
  `porch-inspector-add-remove-steps.test.tsx`. Each expected "adds at once" becomes "arms with the
  ghost", and the add moves to Enter in cycle 12. Delete no case without replacing it.
- **Implementer.** `editor/elements/porch/porch-steps-list.tsx`, `porch-steps-props.ts`,
  `use-steps-placement.ts`, `use-arm-porch-tool.ts`, `use-porch-steps-ghost.ts` (seed from
  `feedback.candidate` on mount), `porch-tool-messages.ts`. The keyboard arm calls `useArmTool()`
  with the candidate at the starting place's point on its edge.

### Cycle 11: The arrow keys move the ghost along the open sides

- **Tests.** `editor/elements/porch/porch-steps-keyboard-walk.test.tsx` (new):
  - With the ghost on the middle of the south side, ArrowRight moves the candidate 100 mm east and
    the ghost's position 100 mm along the side; each press says
    `porchStepsGhostSentence(name, position)` in the project's units.
  - Pressing on past a flight on the same side puts the ghost in the next free stretch beyond it.
  - Pressing on past the south-east corner brings the ghost onto the east side.
  - ArrowDown far enough out of reach takes the ghost away and says "No open side within reach";
    ArrowUp back brings it and its sentence back.
  - A pointer move after arrow keys moves the ghost to the pointer and the candidate with it, in
    silence.
  - The arrows work with the focus on "Add steps" and on the porch's proxy on the plan
    (`takesPlanKeys`), and not in a text field. No arrow press dispatches a command.
- **Implementer.** `editor/elements/porch/porch-steps-tool.ts` (`takesPlanKeys: true`), a new
  `editor/elements/porch/use-porch-steps-tool-keys.ts`, `use-porch-steps-ghost.ts`. The candidate is
  the ADR-0115 point; ADR-0283 decision 2 asks for one candidate the arrows move, not a
  tool-specific walk. A pointer move sets the candidate too, as in a tool that draws by corners.

### Cycle 12: Enter or Space adds the flight at the ghost, and Escape ends the placement

- **Tests.**
  - `editor/elements/porch/porch-steps-keyboard-place.test.tsx` (new): Enter or Space with the focus
    on the armed "Add steps" or on the porch's proxy adds the ghost's flight in one undo step, says
    "Steps added", returns to Select, and keeps the focus on "Add steps"; after a pointer arm and a
    move, Enter adds at the pointer's ghost; Enter with no ghost shows "Steps go on an open side" and
    stays armed; Escape returns to Select in one press with nothing added and the ghost gone, and is
    not claimed.
  - `editor/plan/keyboard-guard-armed-control.test.ts` (new): Enter and Space on a button marked
    `data-armed-tool-control` while it is `aria-pressed="true"` belong to the tool, as on the armed
    tool chip; on the same button unpressed they belong to the button. The guard names no porch.
- **Implementer.** `editor/plan/keyboard-guard.ts`, `editor/elements/porch/add-porch-part-button.tsx`
  (pressed and marked while its placement is armed), `use-porch-steps-tool-keys.ts`.

### Part 5: the 3D-only view and the fallback (decision 4 A)

### Cycle 13: "Add steps" in the 3D-only view switches to the split view and arms; the fallback goes

- **Tests.**
  - `editor/elements/porch/porch-steps-from-the-3d-view.test.tsx` (new): a pointer click on "Add
    steps" in the 3D-only view switches to the split view and arms, dispatching nothing; Enter does
    the same and shows the ghost at the starting place; the button is unavailable with its reason
    only when `startingFlightPlace` is undefined.
  - Retrofit `porch-steps-view-modes.test.tsx` ("adds the flight at once with one command" becomes
    the switch) in the same RED.
  - Move the ten calls of `withNewPorchSteps(porch)` without a place in
    `core/porch/new-porch-steps.test.ts` onto `startingFlightPlace`, keeping each expectation that
    still holds and recording the ones the new rule changes (the short-arm case). Change
    `porch-handles-inside-corners-test-support.ts` the same way.
- **Implementer.** `editor/elements/porch/use-steps-placement.ts`, `use-arm-porch-tool.ts`,
  `porch-steps-props.ts` (`canAdd` from `startingFlightPlace`). The BLUE step makes `at` required in
  `withNewPorchSteps` and removes `longestFreeOpenEdge` and `longestOpenEdgeWithRoom`, once no caller
  passes no place.

## Journey, stories, and baselines

- **Journey** (a `test(e2e):` commit after cycle 12):
  `e2e/tests/journeys/add-porch-steps-where-the-ghost-shows.spec.ts`. Draw a porch, select it, click
  "Add steps", move the mouse beside the east side and expect a `plan-tool-ghost` there, click, and
  hear "Steps added". Click "Add steps" again, move over the new flight and expect the ghost beside
  it, click, and count two east flights in the inspector ("East steps", "East steps 2"). Undo once
  and count one. Then from the keyboard: focus "Add steps", press Enter, press ArrowRight a few
  times, press Enter, hear "Steps added". Then arm again and press Escape: nothing added. Add the
  journey to `e2e/journey-coverage.json` as required. Run it on its own port after a fresh
  `pnpm build`, then the whole `e2e/tests` tree.
- **Stories.** `GhostOfAFlight` (cycle 5). A story `StepsGhostBesideAFlight` in
  `editor/plan/porch-plan-symbol.stories.tsx` (in the RED of cycle 6) that draws the porch plan symbol
  with one placed east flight and the feedback layer with the ghost beside it, so the faint look is
  judged next to a placed flight. Story baselines are made on CI; take them from the CI run.
- **Scene baselines.** None under decision 2 A. No existing baseline may change; if one does, stop.
- The worktree name must not contain "scene-".

## Review focus

1. **The click lands on the ghost.** The press and the move share `newFlightPreview` and one reach.
   Check that no path recomputes the place with a different tolerance or a stale porch.
2. **Silence.** No `show()` on a pointer move; `moveGhost` only. A refusal notice survives the
   moves after it.
3. **Several flights on one edge.** Cycle 7 and the journey pin two and three flights on one side.
4. **The keyboard guard.** The armed-control mark is generic, set only while the placement is armed,
   and the Enter of an unarmed "Add steps" still belongs to the button.
5. **Layers.** `editor/plan/` and `editor/tools/` name no porch; the ghost shapes come from core.
6. **The fallback is gone** (decision 4 A or B): `withNewPorchSteps` has one signature and no
   caller relies on a place the button picks.

## Done when

- The ghost follows the pointer and snaps to the free side the press would use, at the place the
  click adds the flight, with the run, rise, and width the added flight gets.
- The ghost goes when the tool returns to Select or the pointer leaves the plan.
- A side that holds a flight takes another beside it, from the pointer and the keyboard.
- The keyboard path of decision 1 works and is announced.
- One placement is one undo step.
- The journey is in `e2e/journey-coverage.json`, the stories have CI baselines, and the full chain
  passes: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build`, `pnpm dup`,
  `pnpm rgb:audit`, and `pnpm green:proof` for each GREEN.

## ADR and spec needs

A new ADR (number assigned at dispatch) records the ghost, the reach, the keyboard path, and the
3D-only view as ruled, and amends ADR-0287 sections "\"Add steps\" arms a second porch tool" and
"The plan marks the open edges" (`ToolFeedback.ghost` beside `marks`). ADR-0287 gets a note that
points to it. The same `docs:` commit edits section 8 and section 9.4 of
`docs/specs/2026-12-11-porch-views.md` (the keyboard path, the 3D-only view, and the fallback), as
the rule on spec edits asks. Run the `humanizer` skill on the ADR and the spec edits. If the owner
picks decision 1 A, the body of #1714 is updated to match, with his sign-off.

## Follow-ups

- A 3D ghost in the split view (decision 2 B), and placing from the 3D pane (decision 2 C), if not
  taken now.
- A check that a flight does not run into another arm or flight at an inside corner (#1678) also
  applies to the ghost: today the ghost may show a flight that #1678 would refuse.

## Not in this plan

Moving a placed flight by a handle, changing a flight's width or tread depth from the ghost, stairs
with landings, and the tool contract migration of ADR-0283 (the steps tool moves with the other
porch tools).
