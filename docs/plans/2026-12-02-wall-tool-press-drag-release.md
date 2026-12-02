# Wall tool: one run for pointer and keyboard, then press, drag, release

> **For agentic workers:** run every cycle from the main thread with the role-separated agents:
> `/test-first`, `/implement`, `/clean-code-review`, `/refactor`. The test-author never reads
> implementation files and the implementer never reads test files, so the Interfaces block of each
> cycle is the only contract between them. Pass it to both word for word. Tick the boxes as work
> lands.

**Goal:** give the wall tool one owned run that the pointer and the keyboard both drive (#597),
then let a press, a drag, and a release draw a segment while a press that barely moves keeps the
click behavior (#583).

**Order:** #597 first. A drag that ends in a release is a third way to place a corner, and it must
land in the same run that clicks and Enter already share. Building it on two runs would add a third
place where the corner can go wrong.

**Spec and ADRs:** design specification section 5.7 of
`docs/specs/2026-11-14-architecture-refactor-round.md` ("one machine per tool takes both pointer and
keyboard input"). ADR-0055 (chained polyline drawing), ADR-0060 (immediate commit), ADR-0115
(keyboard authoring), ADR-0155 (keyboard and command model). A new ADR records the decision
(Task 10); the orchestrator assigns its number at dispatch and checks it is still free before
landing (ADR-0240 is the newest on 2026-12-02).

## Global constraints

- Work only in `/Users/dan/workspace/vernacular.wt/wall-press-drag`, branch
  `feat/wall-tool-press-drag-release`. Never use `git stash`.
- Conventional Commits, subjects at most 100 characters, author
  `Dan Moore <9156191+drmrd@users.noreply.github.com>`, no trailers of any kind. US English. No
  em-dash characters.
- **Fence held by another lane.** Branch `feat/shared-tool-keydown-guard` edits
  `editor/plan/keyboard-guard.ts`, `editor/plan/use-wall-keyboard.ts`,
  `editor/plan/use-dimension-tool.ts`, and `editor/plan/use-calibration-arming.ts` (it moves each
  tool's window keydown listener onto `useArmedToolKeydown`). No cycle here edits or deletes those
  four files until that branch has merged and this branch has rebased onto it. Task 4 is the only
  step that touches them, and it waits for that merge.
- Lint limits (blank lines and comments are not counted): a function at most 40 lines, a file at
  most 300, at most 3 parameters, no magic number other than -1, 0, 1, 2, 100 in product code,
  complexity at most 10. Measured on `origin/main` at 1539b491f:

  | File                                      | Lint lines | Headroom                       |
  | ----------------------------------------- | ---------- | ------------------------------ |
  | `editor/plan/use-plan-interaction.ts`     | 294        | 6; must shrink before growing  |
  | `editor/plan/authoring-tool-handlers.ts`  | 236        | wall branch moves out          |
  | `editor/plan/use-plan-authoring.ts`       | 214        | fine; wall state leaves        |
  | `editor/plan/compose-pointer-handlers.ts` | 125        | fine                           |
  | `editor/plan/wall-tool.ts`                | 76         | fine                           |
  | `editor/plan/use-plan-authoring.test.ts`  | 257        | on the exception list (#691)   |
  | `editor/plan/plan-view.tsx`               | n/a        | file-level `max-lines` disable |

  `use-plan-authoring.test.ts` already needs an exception for its 201-line `describe`. Add no test
  to it; new tests go in new files. `plan-view.tsx` is exempt by an inline disable, but each cycle
  adds at most three lines there and no logic.

## How the start corner is held today

Both machines use the pure transitions of `editor/plan/wall-tool.ts` (`advanceWallTool`,
`finishWallTool`, `backspaceWallTool`, `cancelWallTool`) and the dispatch helper
`dispatchWallVertex`. Each keeps its own `WallToolState`, so the shared code never sees one run.

**Pointer run** (`editor/plan/use-plan-interaction.ts`). `usePlanInteraction` holds
`useState<WallToolState>`. The start corner is `vertices[0]` and the draw-from corner is the last
vertex. Around it sit `useHistoryOwnership` (the scene graph seen after the run's last commit, so
Backspace never undoes someone else's change), the `addedWallAt` ref (whether each segment added a
wall), the cursor `pointer`, and snapping whose angle-lock origin and open-corner candidates come
from this state only. `useWallKeyboard` gives it Enter (finish), Backspace (step back, undoing the
segment's wall when the run still owns the newest change), and Escape (cancel, claim the key only if
a run was open). A double-click finishes. `useDiscardPointerWallRun` ends the run on a tool or floor
change.

**Keyboard run** (`editor/plan/use-plan-authoring.ts` with `handleWallKey` in
`editor/plan/authoring-tool-handlers.ts`). `usePlanAuthoring` holds a second
`useState<WallToolState>` and a `candidate` point that starts at the world origin and only the
arrow keys move. Enter calls `dispatchWallVertex` at the candidate; Enter on the draw-from corner
ends the run. Escape cancels an open keyboard run and claims the key. There is no Backspace, no
history ownership, and no rubber band. `useDiscardKeyboardRuns` ends the run on a tool or floor
change. Both machines report through the same `reportWallDraw`, so the overlap notice is already
shared.

## Mixed sequences today (from reading the code)

Both window listeners see every key. Neither knows about the other run.

1. **Click A, then Enter.** The pointer listener finishes the pointer run. The keyboard listener
   sees its own idle run and anchors a new, invisible keyboard run at the candidate (the origin if
   no arrow was pressed). The live region says "Wall vertex dropped".
2. **Click A, arrows, Enter.** The arrows move the candidate from wherever it was, not from A.
   Enter ends the pointer run and anchors the keyboard run at the candidate. No wall from A.
3. **Enter at K, then click P.** The pointer run is idle, so P anchors a second run; no wall K to
   P. The rubber band starts at P and snapping locks angles to P. The keyboard run stays open at K,
   and the next Enter draws from K.
4. **Enter K, arrow, Enter (wall K to K2), Backspace.** Backspace reaches only the pointer run,
   which is idle. Nothing is undone and the keyboard run keeps drawing from K2.
5. **Escape with both runs open.** Both cancel and both claim the key, and the keyboard side
   announces "Wall run cancelled". The outcome is right by accident. With only one run open, only
   that one answers.
6. **Double-click while a keyboard run is open.** It ends the pointer run only.
7. **A pointer commit after keyboard commits** (or the reverse) moves the scene graph, so pointer
   Backspace refuses to undo: the ownership guard reads keyboard walls as someone else's work.
8. **Press, drag, release.** The press is a click at the press point. The drag moves only the
   rubber band, and the release does nothing. A wall appears only on the next click.

The repository has no typed numeric length entry yet. "Typed" in these sequences means the
keyboard candidate (arrows and Enter). A length typed into the wall tool has its own issue (section
7 of `docs/specs/2026-11-18-geometric-kernel-and-first-arc-wall.md`). This plan leaves room for it,
since a typed length would also place its corner through `WallRun.placeCorner`.

## Target behavior

- One `WallRun` per plan view, owned by neither input. `PlanView` creates it and passes it to
  `usePlanInteraction` and `usePlanAuthoring`.
- A click, an Enter, and (from #583) a drag released past the threshold each place a corner in
  that run. Backspace, Escape, Enter on the draw-from corner, and a double-click act on that run,
  whichever input placed its corners.
- **The keyboard candidate follows each placed corner.** After a click at A, the candidate is A.
  So Enter right after a click lands on the draw-from corner and ends the run, as Enter does for
  pointer users today. Arrows then Enter draw a segment from A. This is what lets Enter have one
  meaning (place a corner at the candidate) without changing what a pointer user sees.
- One listener answers the wall run keys: the authoring key router. `useWallKeyboard` stops being
  called (cycle 2) and is deleted after the fence lifts (Task 4).
- A release more than the click threshold away from its press places a corner at the snapped
  release point. A release within the threshold changes nothing, so clicks and double-clicks behave
  as they do today.

## Shared types (every cycle uses these names)

```ts
// editor/plan/use-wall-run.ts (new)
export interface WallCornerOutcome {
  placedSegment: boolean // the corner drew a segment (whether or not it added a wall)
  ended: boolean // the corner ended the run (same point, or a closed loop)
  note: string | undefined // the overlap note for reportWallDraw
}
export interface WallRun {
  state: WallToolState
  placeCorner: (point: Point) => WallCornerOutcome
  finish: () => void
  stepBack: () => void // Backspace; refuses when the run no longer owns the newest change
  cancel: () => boolean // true when a run was open
}
export interface WallRunDeps {
  session: EditorSession
  tool: ToolId
  activeFloorId: string | null
}
export function useWallRun(deps: WallRunDeps): WallRun
```

`placeCorner` resolves the floor as both paths do now: the active floor, else the first floor;
with no floor it places nothing and returns `{ placedSegment: false, ended: false, note:
undefined }`. `useWallRun` owns the history ownership, the `addedWallAt` record, and the discard on
a tool or floor change. It knows nothing about the cursor or snapping.

## File structure

| File                                                | Role                                                    |
| --------------------------------------------------- | ------------------------------------------------------- |
| `editor/plan/use-wall-run.ts` (new)                 | The one owned run (cycle 1)                             |
| `editor/plan/wall-key-handler.ts` (new)             | Wall branch of the key router, moved out (cycle 2)      |
| `editor/plan/use-wall-press-drag.ts` (new)          | Pending press, threshold check, release (cycles 5 to 7) |
| `editor/plan/wall-press-gesture.ts` (new)           | Pure threshold rule and constants (cycle 6)             |
| `editor/plan/plan-view-wall-test-support.tsx` (new) | `mountPlan` harness lifted from the overdraw test       |
| `editor/plan/wall-drawing-test-support.ts` (new)    | Hook harness: one run, both inputs                      |
| `editor/plan/wall-tool-mixed-input.test.tsx` (new)  | PlanView-level mixed sequences                          |
| `editor/plan/wall-press-drag.test.tsx` (new)        | PlanView-level press, drag, release                     |

## Phase 1: one run for both inputs (#597)

### Cycle 1: a run owned outside both inputs

- **Behavior:** corners placed through `useWallRun` form one run. The second corner commits one
  wall; `stepBack` undoes it while the run owns the newest change and refuses after an unrelated
  dispatch; `cancel` returns true with a run open and false at rest; a tool or floor change ends
  the run and keeps its walls.
- **Test:** `editor/plan/use-wall-run.test.ts` (new), through `renderHook` with
  `createEditorSession` from `session/testing`.
- **Public signature:** adds `useWallRun`, `WallRun`, `WallRunDeps`, `WallCornerOutcome` (above).
  No existing signature changes.
- **Fence:** GREEN creates `editor/plan/use-wall-run.ts` only. BLUE may make `usePlanInteraction`
  call `useWallRun` internally and delete its own `useHistoryOwnership`, `useSegmentStepBack`,
  `useWallRunCancel`, `drawFloorId`, and the `addedWallAt` ref, with `PlanInteraction` and
  `PlanInteractionDeps` unchanged. It still passes `finish`, `stepBack`, and `cancel` into
  `useWallKeyboard`, whose signature does not change.
- **Lint:** small. `use-wall-run.ts` lands near 100 lines with every function under 40. BLUE must
  bring `use-plan-interaction.ts` down to about 200 lint lines; later cycles need that room.
- Commits: `test: pin one wall run that either input can drive`,
  `feat: add a wall run owned outside the pointer and keyboard hooks`, BLUE.

### Cycle 2: the keyboard and the pointer act on one run

- **Behavior (one shared run):** Enter at K, then a click at P, draws K to P. Backspace then undoes
  K to P, and a second Backspace returns the run to K. A double-click ends a run the keyboard
  started. One Escape cancels a mixed run, announces "Wall run cancelled" once, and claims the key;
  the next Escape is left to the Escape ladder. The snap indicator and the rubber band clear when
  the run ends by Enter or Escape, as they do today.
- **Test:** `editor/plan/wall-tool-mixed-input.test.tsx` (new, PlanView level). The RED commit
  also does the retrofits:
  - lifts `mountPlan`, `press`, and the click helpers from `wall-overdraw-preview.test.tsx` into
    `plan-view-wall-test-support.tsx`, and makes the overdraw test import them;
  - adds `wall-drawing-test-support.ts` with a hook harness that calls `useWallRun`,
    `usePlanInteraction`, and `usePlanAuthoring` with one shared `wallRun`;
  - passes `wallRun` at every direct construction site: the five `use-plan-interaction*.test.*`
    files and the seven `use-plan-authoring*.test.*` files;
  - points the run-key tests (Enter in `use-plan-interaction-handled-keys.test.tsx` and
    `use-plan-interaction-focused-button-enter.test.tsx`, Backspace in
    `use-plan-interaction.test.ts` and `use-plan-interaction-redrawn-wall.test.ts`) at the shared
    harness, because those keys move to the authoring listener;
  - moves the two `handleWallKey` tests from `authoring-tool-handlers.test.ts` to
    `wall-key-handler.test.ts` with the new context shape.
- **Public signatures:** `PlanInteractionDeps` and `PlanAuthoringDeps` gain a required
  `wallRun: WallRun`. `handleWallKey(ctx: WallKeyContext)` moves to `wall-key-handler.ts`, and
  `WallKeyContext` becomes `AuthoringRun & { event: KeyboardEvent; wallRun: WallRun }`. It answers
  Enter (`placeCorner` at the candidate, announcing "Wall run finished" when `ended`), Backspace
  (`stepBack`), and Escape (`cancel`, claiming and announcing only when it returns true).
  `usePlanAuthoring` drops its wall `useState` and the wall half of `useDiscardKeyboardRuns`.
  `PlanView` calls `useWallRun` once and passes it to both hooks.
- **Fence:** `use-plan-interaction.ts`, `use-plan-authoring.ts`, `authoring-tool-handlers.ts`
  (remove the wall branch only), `wall-key-handler.ts` (new), `plan-view.tsx` (at most three
  lines). `usePlanInteraction` stops calling `useWallKeyboard`, but the file stays: it is fenced.
  When the run goes from drawing to idle, `usePlanInteraction` clears the cursor and the snap in an
  effect, so `useWallRun` stays free of pointer state.
- **Lint:** `wall-key-handler.ts` maps the key to an action through a lookup so `handleWallKey`
  stays at low complexity. `authoring-tool-handlers.ts` drops by about 40 lines. Do not inline the
  run into `use-plan-authoring.ts`'s effect: its dependency list is already long.
- Commits: `test: pin one wall run shared by pointer and keyboard input`,
  `feat: drive the wall run from pointer and keyboard as one machine`, BLUE (Opus review: over 25
  lines across editor hooks).

### Cycle 3: the keyboard candidate follows each placed corner

- **Behavior:** click A, ArrowRight twice, Enter draws a wall from A to A plus two steps. Click A
  then Enter ends the run, announces "Wall run finished", and leaves no run open: the next click
  anchors a fresh run with no wall. A drag released at B (after Phase 2) works the same way; Cycle
  7 pins that.
- **Test:** `editor/plan/wall-tool-mixed-input.test.tsx`.
- **Public signature:** none new. `usePlanAuthoring` moves `candidate` to `drawingVertex` whenever
  the run's draw-from corner changes.
- **Fence:** `use-plan-authoring.ts` only.
- **Lint:** small, one effect of a few lines.
- Commits: `test: pin that the keyboard candidate follows the placed wall corner`,
  `feat: move the keyboard candidate to each placed wall corner`, BLUE.

### Task 4: retire the second listener (after the fence lifts, no RED)

Wait for `feat/shared-tool-keydown-guard` to merge, then rebase. In the next BLUE (the BLUE of cycle
3 if the merge is in by then, else an extra `refactor:` right after the next GREEN), delete
`editor/plan/use-wall-keyboard.ts` and fix the comment in `use-dimension-tool.ts` that names it.
Run `pnpm rgb:audit` and a full-range `pnpm green:proof` after the rebase.

## Phase 2: press, drag, release (#583)

### Cycle 5: a drag past the threshold draws a segment

- **Behavior:** under the wall tool, a primary-button press at A, a move well past the threshold,
  and a release at B draw one wall from A to B (snapped as a click would be). The run stays open
  at B. That one wall is one undo step.
- **Test:** `editor/plan/wall-press-drag.test.tsx` (new, PlanView level, `fireEvent.pointerDown`,
  `pointerMove`, `pointerUp` on the canvas, with `setPointerCapture` stubbed as the select tests
  do).
- **Public signature:** `PlanInteraction` gains `onPointerUp(event, reportWallDraw?)`.
  `composePointerHandlers`'s up chain calls `interaction.onPointerUp(event, sources.reportWallDraw)`
  before `selection.onPointerUp`. New hook
  `useWallPressDrag(deps: { tool: ToolId; wallRun: WallRun; resolve: (event) => Point }):
{ onPress, onMove, onRelease }` in `use-wall-press-drag.ts`.
- **Fence:** `use-wall-press-drag.ts` (new), `use-plan-interaction.ts` (wire only, no logic),
  `compose-pointer-handlers.ts`.
- **Lint:** the press logic lives in the new file. `use-plan-interaction.ts` gains at most ten
  lines.
- Commits: `test: pin that a wall drag past the threshold draws a segment`,
  `feat: draw a wall segment from press, drag, and release`, BLUE (Opus review: pointer capture).

### Cycle 6: a press that barely moves keeps the click behavior

- **Behavior:** a press, a move shorter than the click threshold, and a release add no corner. The
  next click draws from the press corner, and a double-click still ends the run. A travel of
  exactly the threshold counts as a drag. The threshold is in canvas CSS pixels, so it does not
  change with zoom.
- **Test:** `editor/plan/wall-press-drag.test.tsx` and `editor/plan/wall-press-gesture.test.ts`
  (new, the boundary).
- **Public signature:** `wall-press-gesture.ts` exports `WALL_CLICK_THRESHOLD_PX` and
  `pressBecameDrag(press: ScreenPoint, current: ScreenPoint): boolean`. Once a press passes the
  threshold it stays a drag (latched), even if the pointer comes back.
- **Fence:** `wall-press-gesture.ts` (new), `use-wall-press-drag.ts`.
- **Lint:** small. The threshold is a named constant; no bare literal in product code.
- Commits: `test: pin that a short wall drag keeps the click behavior`,
  `feat: hold wall drags under the click threshold to a click`, BLUE.

### Cycle 7: a drag inside the run lifecycle

- **Behavior:**
  - Escape, Enter, a tool change, or a floor change during a drag ends or cancels the run as
    usual, and the release then places nothing.
  - A latched drag released back on its own press corner places nothing and the run stays open (a
    same-point corner would otherwise end the run).
  - A release on the first corner of a run with three or more corners closes the loop.
  - Drag then type: after a drag released at B, ArrowRight then Enter draws from B (the candidate
    followed the release corner).
- **Test:** `editor/plan/wall-press-drag.test.tsx`. The last two items should pass on arrival. Put
  them in this RED commit next to the first two, which fail.
- **Public signature:** none new.
- **Fence:** `use-wall-press-drag.ts` only. The pending press is dropped when the run leaves the
  drawing phase or the scope changes. A run counter in `useWallRun` is acceptable if the phase
  alone cannot tell a new run from the old one.
- Commits: `test: pin how a wall drag meets the run keys and scope changes`,
  `fix: drop a pending wall drag when its run ends`, BLUE.

### Cycle 8: touch and pen (shape depends on owner decision 2)

- **Behavior (recommended option):** a touch or pen press uses its own, larger threshold. A
  `pointercancel` during a drag places nothing and keeps the corner placed at the press.
- **Test:** `editor/plan/wall-press-drag.test.tsx`, `editor/plan/wall-press-gesture.test.ts`.
- **Public signature:** `pressBecameDrag(press, current, pointerType)` or a
  `clickThresholdFor(pointerType: string): number` lookup; `PlanInteraction` and
  `ComposedPointerHandlers` gain `onPointerCancel`; `PlanView` binds it on the canvas (one line).
- **Fence:** `wall-press-gesture.ts`, `use-wall-press-drag.ts`, `use-plan-interaction.ts`,
  `compose-pointer-handlers.ts`, `plan-view.tsx`.
- **Lint:** the per-type thresholds sit in one constant map.
- Skip this cycle if the owner picks option (c) under decision 2.

### Task 9: end-to-end journey (`test(e2e)`, exempt from the cycle audit)

Add to `e2e/tests/wall-drawing.spec.ts`: `page.mouse.down`, `move` with steps, `up` draws a wall
that survives autosave and reload; a two-pixel jitter draws none. jsdom cannot show real pointer
capture, so this is the only proof of it. Read the CI log for "flaky" before landing.

### Task 10: ADR and knowledge (`docs:`)

Write the ADR the orchestrator numbered: one wall run owned by the plan view, Enter places at a
candidate that follows each corner, the click threshold and its unit. Mark it related to ADR-0055,
ADR-0060, ADR-0115, and ADR-0155, and refresh ADR-0115's "Drop geometry on Enter" paragraph if it
now reads wrong. Run the `humanizer` skill on the ADR. Then `/review`.

## Owner decisions

1. **Click threshold value and unit.** Recommended: 4 CSS pixels on the canvas for a mouse,
   independent of zoom. The marquee uses 50 world millimeters (`MARQUEE_DRAG_THRESHOLD_MM` in
   `select-gesture.ts`), which grows on screen as you zoom in. #589 plans one gesture primitive
   that owns a drag threshold for every tool. Choose between a pixel threshold now (#589 later
   moves the marquee onto it) and reusing the 50 mm rule for consistency today.
2. **Touch and pen.** (a) The same press, drag, release, with a larger threshold (about 10 CSS
   pixels) and `pointercancel` handled. Recommended: touch has no hover, so a drag is the only way
   to see the rubber band before committing. (b) Same as (a) but with the mouse threshold.
   (c) A one-finger drag pans under the wall tool and only taps place corners; cycle 8 is skipped.
3. **Preview while dragging.** Recommended: nothing new. The rubber band from the draw-from corner
   and the live length readout already follow the pointer, and during a drag the draw-from corner
   is the press corner. The alternative is a distinct look for "commits on release", which needs a
   design pass.
4. **After a release, the run continues.** Recommended: yes. Chains stay as ADR-0055 describes, and
   Enter, a double-click, or a click on the last corner ends them. The alternative is that each drag
   draws one segment and ends the run, like a line tool.
5. **The keyboard candidate follows each placed corner** (cycle 3). This is what lets Enter after a
   click still end the run. The cost: a keyboard user who also clicks finds the candidate moved to
   the clicked corner.

## Review focus

- No path leaves two `WallToolState` owners: grep for `useState<WallToolState>` after cycle 2.
- History ownership covers keyboard commits. Before cycle 2 they were invisible to Backspace.
- The authoring listener reinstalls on every candidate change. Check that a run key pressed in the
  same keydown as a state update is not lost; the guard lane's `useArmedToolKeydown` comment
  explains the hazard.
- A release that lands outside the canvas still arrives (pointer capture), and other tools' press
  handlers are untouched.

## Owner rulings

The owner chose the recommended option for all five decisions on 2026-12-02: a 4 CSS pixel mouse
threshold, a 10 CSS pixel touch and pen threshold, no new drag preview, a run that continues after a
release, and a keyboard candidate that follows each placed corner.
