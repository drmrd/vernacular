# Correct Selection and Drawing Tools Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review`, then `/refactor` or an empty marker commit. The coordinator's queue runs `green:proof`; no lane agent runs it.

**Goal:** Eleven confirmed defects of the plan are gone. A press, a key, and an undo act on what the user points at, and on nothing else.

**Architecture:** The plan keeps one pointer chain. One gate at its head lets only a primary press through. Each body drag asks the shared hit test, narrowed to the edit layer, whether its selected element is on top, and a press that does not become a drag goes to the click function of the selection. The wall run finds its live end from the walls on the floor and keeps a record of its own history entries. Rotate and the clipboard read the selection from the floor it stands on.

**Tech Stack:** TypeScript, React, Vitest, Testing Library, Playwright (journeys, by the coordinator).

**Design:** `docs/knowledge/decisions/ADR-0321-a-press-acts-on-what-a-click-there-would-hit-and-an-undo-takes-a-wall-run-back.md`. Read it first; "decision N" below means its numbered decisions.

## Global Constraints

- No schema change. Nothing stored in a project changes, and the clipboard envelope keeps its version.
- `core/` imports no React and no Three.js. `session/` is not changed by any cycle: `subscribe`, `canRedo`, `undo`, and `getSceneGraph` give all that cycle 5 needs.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers. `editor/plan/plan-view.tsx` is over 300 lines with an existing exception, so it only passes values on; logic goes into the hooks.
- Tests go through the whole plan (`PlanView`), the whole shell, or a command wherever a cycle says so. A test of a private helper is not a substitute for the user's steps.
- The tool contract (`docs/specs/2026-12-18-tool-contract-and-keyboard-router.md`) replaces the wall tool, the authoring keys, and later the select tool. The tests of cycles 1 to 7 state behavior through the plan, so they must pass unchanged after each port. Do not assert on hook internals in them.
- `editor/plan/use-plan-interaction.ts`, the authoring handlers, and the porch and roof tools are not restructured here.
- No em-dashes in new text; US spelling; no names of other planner products; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no milestone tags, no trailers. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Lane rules: commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand; never `git stash`; node v22 first on PATH; heavy commands only through `heavy.sh`.
- `refactor:` commits never edit test bodies. ADR number: only ADR-0321.

## Review Focus

1. A gate at the head of the pointer chain must not stop the middle-button pan, and must not leave a stale sentence in the live region (cycle 1).
2. Handles stay above element bodies. An opening's jamb handle is still taken when a table stands on it (cycle 2).
3. `findHostWall` and the drawing of off-layer elements read the full graph, never the scoped one (cycle 2).
4. A click on a selected element is resolved at the point of the press and with Shift as it is at the release, as for an unselected element (cycle 3).
5. Backspace in a wall run never undoes an entry that the run did not make (cycle 5).
6. A cut never removes an element that is not on the clipboard (cycle 10).

## Shared test support

- `mountDragPlan(kind, { beside })` in `editor/plan/plan-drag-test-support.tsx` mounts the whole plan under Select over one wall (0,0)-(6000,0), a door at (2000,0), a chair 800 x 800 at (4000,2000), and a stair 1000 x 2400 at (1500,3000), with one of them selected. It returns `session`, `selection`, `pressDown`, `dragTo`, `release`, `pressAt`, `tapAt`, `changeTool`, `holdSpace`, `releaseSpace`, `dispatchedTypes`, `chairPosition`, `stairPosition`, `door`, `wallEnd`, `project`.
- `mountPlan(walls?)` in `editor/plan/plan-view-wall-test-support.tsx` mounts the plan for the wall tool: `clickAt(x)`, `doubleClickAt(x)`, `walls()`, `lastWallEnd()`, and `press(key)`. It does not return `session` today; cycle 5 adds that in its RED step.
- `press(key, times, { repeat })` in `editor/plan/plan-keyboard-test-support.ts` sends a held key.
- A RED step may extend these support files. It keeps every existing export.

---

### Task 1: Only the primary button draws, places, and calibrates

- **Behavior:** decision 1. A press with a button other than the primary one reaches no tool, no drag, and no selection. A press with the middle button pans, as today.
- **Public signatures:** `composePointerHandlers(sources: PointerSources): ComposedPointerHandlers` is unchanged. New in `editor/plan/plan-pointer.ts`: `isPrimaryPress(event: { button: number; ctrlKey: boolean }): boolean`.
- **Test files:** new `editor/plan/plan-press-with-another-button.test.tsx` (whole plan); one case added to `editor/plan/compose-pointer-handlers.test.ts`.
- **RED cases:**
  - Run each case below for button 2 (secondary) and buttons 3 and 4 (side). One press in the Wall, Dimension, or calibration tool only sets its first point, so those three need a primary press before the other one; a single press there would pass today.
  - Opening, Stairs (with a floor above), and Furniture (with a piece armed, as `use-furniture-placement.test.ts` does): a press and release leaves the document as it was.
  - Wall: a primary press at A, another-button press at B, a primary press at C gives one wall, from A to C.
  - Dimension: a primary press at A, another-button press at B, a primary press at C gives one dimension, from A to C.
  - Calibration, with an underlay armed and a known distance typed (through `useUnderlay` in a probe component inside the shell providers): a primary press at A and another-button press at B leaves the scale as it was, and a primary press at C then calibrates from A to C.
  - The middle button still pans under the Wall tool and adds no wall.
  - A secondary press on a mark-free point under Select keeps the selection.
  - Control with the primary button places nothing when `navigator.platform` is `MacIntel`, and places a corner on `Win32`. Stub it as `editor/commands/use-keybindings.test.tsx` does.
  - Chain case: with `button: 2`, neither the registered tool nor any built-in member sees `onPointerDown`, and `onPanPointerDown` does.
- **Fixtures to change in the RED step:** `const event = {}` in `compose-pointer-handlers.test.ts` becomes `{ button: 0, ctrlKey: false }`. Also change every bare `fireEvent.pointerDown(<plan canvas>)`: `editor/plan/plan-view-active-tool.test.tsx` (3), `editor/tools/registered-tool-acceptance.test.tsx`, `editor/tools/registered-tool-feedback.test.tsx`, and `editor/tools/registered-tool-escape.test.tsx` (1 each). jsdom has no `PointerEvent`, so these events carry no `button`, and the gate would stop them. The tests behind four of the six presses would go red. The other two (the inactive tool, and the Escape test) would stay green with a press that reaches no tool. Send `fireEvent(canvas, new MouseEvent('pointerdown', { bubbles: true, button: 0 }))` instead; it passes before the fix too. Grep `fireEvent.pointerDown(` in `editor`, `app`, and `tests` for others. The presses on `document.body` in the menu tests and the one in `app/app.stories.tsx`, which runs in a browser, stay. Do not make `isPrimaryPress` accept a missing button.
- **Implementer may touch:** `editor/plan/compose-pointer-handlers.ts`, `editor/plan/plan-pointer.ts`.
- **GREEN approach:** in `composedPointerDown`, after `controls.onPanPointerDown(event)`, return when the press is not primary. `isPrimaryPress` is `button === PRIMARY_BUTTON` and not Control on a Mac (`isMacPlatform` from `editor/commands/keybinding.ts`). Do not add a check to each tool. `clearAuthoringAnnouncement` still runs first. The browser menu is not suppressed.
- **Commits:** `test: place nothing for a press with another button than the primary one` / `fix: ignore a press with another button than the primary one in every tool of the plan`
- [ ] RED, GREEN, BLUE

### Task 2: A press takes hold only of the element on top, on the active layer

- **Behavior:** decision 2. A body drag (furniture, stair, opening, underlay) starts only when the click target at the press is its selected element. Wall end handles, jamb handles, and the face highlight belong to an element on the active edit layer. A group drag moves the members on the layer.
- **Public signatures:**
  - `editor/plan/plan-click-target.ts`: `type ClickTargetAt = (world: Point) => ElementRef | null`.
  - `editor/plan/edit-layer-scope.ts`: `isOnLayer(kindId: string, layer: EditLayer): boolean`. True for every kind under `all`. Under another layer it is false exactly for the kinds whose collection `scopeSceneToLayer` empties. A kind that no layer names (stair, underlay, chimney, roof, porch, bay) is on every layer.
  - `useFurnitureEditing`, `useStairEditing`, `useOpeningEditing`, and `useUnderlayMove` take `clickTargetAt: ClickTargetAt` in their deps.
  - `OpeningLayerDeps` gains `selectableGraph: SceneGraph` and `clickTargetAt`. `FurnitureLayerDeps` gains `selectable: readonly FurnitureInstance[]` (the pieces on the layer) and `clickTargetAt`.
  - `useSelectionMove` deps gain `layer: EditLayer`.
- **Test files:** new `editor/plan/plan-press-on-the-top-element.test.tsx` and `editor/plan/plan-drag-on-another-layer.test.tsx` (both whole plan); `editor/plan/edit-layer-scope.test.ts` (cases for `isOnLayer`, one row for each built-in kind and layer, compared with what `scopeSceneToLayer` empties).
- **RED cases, on top:**
  - A selected rug 3000 x 2000 under a table: a press on the table and a drag leaves both where they are. A press on a bare part of the rug and a drag moves the rug.
  - The same for a selected stair with a chair in its footprint, and with a wall that crosses it.
  - A selected door with a chair over half of it: a drag from the chair moves neither; a drag from the free half slides the door. The jamb handle under the chair still resizes the door.
  - A selected underlay under a wall and a closed room: a drag from the wall, and one from inside the room, moves nothing. A drag from a point of the image outside the rooms moves the image.
- **RED cases, layer:** set the layer with the chips of the edit layer selector where the test mounts it, or through `useActiveEditLayer` in a probe component passed as `beside`.
  - A selected chair under Walls: a drag from it moves nothing. Back under Furniture (and under All) it moves, and it was selected throughout.
  - A selected door under Walls neither slides nor resizes, and the plan paints no jamb handles. Under Openings it slides, and it resizes, which reads its host wall although walls are off the layer.
  - The end of a selected wall under Furniture does not move, and its end handles are not painted.
  - A wall and a chair selected under Walls: a drag from the wall moves the wall and leaves the chair.
  - The arrow keys still move a selected chair under Walls (ADR-0120).
- **Fixtures to change in the RED step:** the direct mounts of the changed hooks, which break when `clickTargetAt` and `layer` become required. They are the mount in `use-underlay-move.test.ts`; the deps object in `selection-move-test-support.ts` (`layer: 'all'`); the two mounts of `useOpeningEditing` in `drag-and-resize-opening-beside-a-bay.test.tsx`; the call `drag.hook({...})` in `opening-beside-a-bay-drawn-elsewhere.test.tsx`, which gets the hook as a value; and the mount in `tests/cross-layer/no-overlapping-openings.test.tsx`, outside `editor/`. Grep the seven hook names without the parenthesis (`useUnderlayMove`, `useOpeningLayer`, `useFurnitureLayer`, `useFurnitureEditing`, `useStairEditing`, `useOpeningEditing`, `useSelectionMove`) in `editor` and in `tests` for others. Give each mount a real `clickTargetAt`, built with `planClickTarget` over the scene graph of the test and `BUILTIN_ELEMENT_KINDS`, not a stub that always names the selected element. Keep every existing assertion.
- **Implementer may touch:** `use-furniture-editing.ts`, `use-stair-editing.ts`, `use-opening-editing.ts`, `use-underlay-move.ts`, `use-selection-move.ts`, `use-opening-layer.ts`, `use-furniture-layer.ts`, `edit-layer-scope.ts`, `plan-click-target.ts`, `plan-view.tsx` (all in `editor/plan/`).
- **GREEN approach:** build one `clickTargetAt` in `usePlanLayers` from `selectableGraph`, the kinds, and `hiddenNodeIds`, and pass it on. Each `grab` compares the element key of the target with the selected element; the footprint tests (`pointInPolygon`, `hitTestUnderlay`) are then not needed there. Take `selectedWall`, `selectedOpening`, and the furniture and stair to edit from the scoped scene. `findHostWall`, `walls` of `useWallEditing`, the drawables, and placement keep the full graph. In the step of `useSelectionMove`, keep the selected elements for which `isOnLayer` holds. Do not filter by presence in the graph: a member on another floor or a hidden dimension must still move with the group. `isOnLayer` and `scopeSceneToLayer` must read one table, so that they cannot differ.
- **Commits:** `test: drag only the element on top of the plan and on the active edit layer` / `fix: let a press take hold only of the element on top and on the active edit layer`
- [ ] RED, GREEN, BLUE

### Task 3: A press released without a drag is a click

- **Behavior:** decision 3. A click on a selected element goes to the same function as a click on any other element.
- **Public signatures:**
  - `editor/plan/use-plan-drag.ts`: `interface ReleaseModifiers { readonly shift: boolean }`; `PlanDragOptions.click?: (held: Held, at: Point, modifiers: ReleaseModifiers) => void`.
  - `editor/plan/use-transaction-drag.ts`: `TransactionDragOptions.click?: (pressedAt: Point, modifiers: ReleaseModifiers) => void`.
  - `editor/plan/use-plan-selection.ts`: `PlanSelection.clickAt(world: Point, modifiers: ReleaseModifiers): void`.
  - The hooks `useFurnitureEditing`, `useStairEditing`, `useOpeningEditing`, `useSelectionMove`, and `useUnderlayMove` take an optional `clickAt` of that type in their deps.
- **Test file:** new `editor/plan/plan-click-on-a-selected-element.test.tsx` (whole plan).
- **RED cases:**
  - For each of wall, opening, furniture, and stair as the only selected element: a Shift-click takes it out of the selection, and a plain click leaves it selected. Neither sends a command. The same for a chimney stack and an underlay.
  - Wall, chair, and stair selected: a plain click on the chair selects only the chair. A Shift-click on it leaves the wall and the stair.
  - The same group: a drag from the chair moves all three in one command, and the selection is unchanged.
  - A release 2 px from the press is a click. Shift that is pressed only between press and release counts; Shift that is let go before the release does not.
  - A press on the end handle of the selected wall, or on a jamb handle, that is released without a drag changes neither the selection nor the document. The same with Shift.
  - A click that Escape or a pointer cancel ends changes nothing.
- **Fixtures to change in the RED step:** `PressOptions` in `plan-pointer-test-support.ts` gains `shiftKey?: boolean` (press, move, and release each take their own options, so a test can hold it for the release only). `mountDragPlan` needs no change; the extra elements are dispatched on its `session`.
- **Implementer may touch:** the files named in the signatures, `use-opening-layer.ts`, `use-furniture-layer.ts`, and `plan-view.tsx`.
- **GREEN approach:** `claimingHandlers` in `use-plan-drag.ts` notes `event.shiftKey` of the release before the gesture runs, so `PlanGestureInput` does not change. `useTransactionDrag` keeps the point of the press in `Holding`, and on a click calls `click` after its transaction is let go. No transaction step was sent, so nothing is recorded. `clickAt` is `applyClick` with today's rules. The wall ends, the jambs, the element handles, and the wall-tool press pass no `click`.
- **Commits:** `test: click an element that is already selected to select it alone or take it out` / `fix: treat a press on a selected element that never becomes a drag as a click`
- [ ] RED, GREEN, BLUE

### Task 4: An arrow key that a control has used does not move the selection

- **Behavior:** decision 4. While the focus is in the list of plan entities, in the list of the 3D pane, or on a pane divider, an arrow key changes nothing in the document.
- **Public signatures:** `handleSelectionKey(event: KeyboardEvent, ctx: SelectionKeyContext): void`, `useOverlayKeyboard(count, selection)`, `useProxyRovingFocus(count)`, and `AppFrame` are unchanged.
- **Test files:** new `editor/plan/plan-list-arrows-leave-the-plan-alone.test.tsx` (whole plan); `editor/plan/selection-key-actions-nudge.test.ts`; `bridge/react/use-proxy-roving-focus.test.tsx` (new if absent); `editor/design-system/app-frame.test.tsx`.
- **RED cases:**
  - Select a wall from the list with Enter, then press each arrow key: the focus moves and no command is sent. The same with Shift held.
  - Press the key at the first and the last entry, and in a list with one entry: no command is sent, and the event is claimed (`defaultPrevented`).
  - With the focus on the page body, the arrow keys still move the wall by 100 mm, and by 1000 mm with Shift.
  - A key event whose default is prevented does not nudge (`handleSelectionKey` alone).
  - The 3D list claims an arrow key with one entry. The pane divider claims Left and Right, and leaves Up and Down alone.
  - Under a tool that takes the keys of the plan (`takesPlanKeys`), the list still lets the arrows through.
- **Sweeps and fixtures:** none known. `e2e/tests/journeys/nudge-and-drag-a-chimney-stack.spec.ts` selects by a click on the plan and nudges with the focus on the body, so it stays valid.
- **Implementer may touch:** `editor/plan/selection-key-actions.ts`, `editor/plan/use-overlay-keyboard.ts`, `editor/plan/overlay-keyboard.ts`, `bridge/react/use-proxy-roving-focus.ts`, `editor/design-system/app-frame.tsx`.
- **GREEN approach:** `handleNudgeKey` returns when `event.defaultPrevented`. The two lists prevent the default for every arrow key while they have an entry, whether or not the focus moves; Home and End stay as they are. The divider prevents the default for the two keys it answers to.
- **Commits:** `test: keep the plan as it is for an arrow key that moves the focus in a list` / `fix: move the selection only with an arrow key that no focused control has used`
- [ ] RED, GREEN, BLUE

### Task 5: A wall run follows undo and redo

- **Behavior:** decision 5.
- **Public signatures:** `useWallRun({ session, tool, activeFloorId }: WallRunDeps): WallRun` with `state`, `placeCorner(point): WallCornerOutcome`, `finish()`, `stepBack()`, `cancel(): boolean`, all unchanged. The pure logic goes in a new module `editor/plan/wall-run-record.ts`; its shape is the implementer's choice, so the RED tests do not name it.
- **Test files:** new `editor/plan/use-wall-run-undo.test.ts` (hook and real session) and new `editor/plan/wall-run-undo-in-the-plan.test.tsx` (whole plan).
- **RED cases (A, B, C, D are points no wall covers unless stated):**
  - Click A, B, C; undo; click D: the walls are A-B and B-D, and the rubber band started at B before the click.
  - Then Backspace twice: the first removes B-D, the second A-B, and the run stands at A. A third ends the run and leaves the document as it was before the run.
  - A, B, C; undo twice; click D: one wall, A-D.
  - A, B, C; undo; redo; click D: walls A-B, B-C, C-D. After a redo, Backspace removes B-C.
  - A, B, C; undo; click D; redo does nothing, and the run stays at D.
  - A, B, C; Backspace; redo: B-C is back and the run stands at C, as after an undo. Click D then adds C-D.
  - An unrelated wall exists before the run; A, B; undo; Backspace: the unrelated wall stays and the run ends. The same with Backspace pressed twice after A, B, C and one undo.
  - An unrelated wall is added between B and C (dispatch); Backspace removes B-C, and a second Backspace changes nothing in the document.
  - A corner that added no wall because one lay there (A, B, then C along an existing wall): undo removes A-B and the run stands at A. Without an undo, Backspace steps back over C and then removes A-B.
  - A wall of the run in the middle is removed by a command while the last one stands: the run goes on from its last corner.
  - A closed loop has ended the run; undo removes the closing wall and the run stays at rest.
  - Undo past the first wall, into work from before the run: the run stands at A.
  - The keyboard candidate stands on the live corner after an undo, so Enter there ends the run.
- **Fixtures to change in the RED step:** `mountPlan` returns `session`. Every test in `use-wall-run.test.ts`, `use-plan-interaction-redrawn-wall.test.ts`, `wall-tool-mixed-input.test.tsx`, and `wall-press-drag.test.tsx` stays as it is. Three suites hand a partial session to `useWallRun`, and its fake `dispatch` adds no wall:
  - The wall cases of `use-plan-authoring.test.ts`, and all of `use-plan-authoring-run-scope.test.ts`, move to `createEditorSession` (`session/testing`) with a spy on `dispatch` that calls through, because the run now reads its walls from the document. With the fake, the live end after A, B would be A, and a second Enter at B would send a second wall. The assertions stay.
  - The other cases of `use-plan-authoring.test.ts` keep `fakeSession`, which gains `subscribe: vi.fn(() => vi.fn())` and `canRedo: vi.fn(() => false)`, because the hook mounts the wall run under every tool.
  - The session of `use-plan-authoring-placement-notice.test.ts` gains `getSceneGraph` (one stable graph), `subscribe`, and `canRedo`.
  - `authoring-tool-handlers-test-fixtures.ts` does not change: no test that uses its session mounts `useWallRun`.
- **Implementer may touch:** `editor/plan/use-wall-run.ts`, new `editor/plan/wall-run-record.ts`, `editor/plan/dispatch-wall-vertex.ts`, `editor/plan/wall-tool.ts` (only to keep the id of the added wall).
- **GREEN approach:** keep the list of placed corners, each with the id of the wall it added, or none. The live state is worked out from that list and the walls of the floor, by the rule of decision 5, on each session change. For ownership keep one record for each own wall, with the scene graph from before and after its dispatch. The run owns the newest entry when the current scene graph is the "after" of its newest record.
  - A change that removes the wall of the newest record, seen while the run owned the newest entry and with `session.canRedo()` true, is an undo (a delete is a dispatch, and a dispatch clears the redo steps). Move that record to an undone list. If its "before" is the "after" of the record beneath, give that record the current scene graph as its "after".
  - A change that brings back the wall of the last undone record is a redo. Move the record back with the scene graphs from before and after this change.
  - Any other change leaves the records alone, so their marks no longer match and Backspace does nothing.
  - `stepBack` on a corner with a wall calls `session.undo()` when the run owns the newest entry; the change listener does the rest. Do not call `session.forgetUndone()`: the step stays there to redo (decision 5). On a corner without a wall it drops the corner and what lies beyond it, undone records included.
  - Never claim the newest change without this proof. That is today's fault.
- **Commits:** `test: take a wall run back with undo, forward with redo, and never past its own walls` / `fix: draw on from the last corner that still has its wall after an undo`
- [ ] RED, GREEN, BLUE

### Task 6: Enter acts once for each press

- **Behavior:** decision 6. The repeats of a held Enter do nothing in any drawing or placing tool.
- **Public signatures:** `usePlanAuthoring(deps): PlanAuthoringResult`, `useChimneyToolKeys(actions)`, and `useBayToolKeys(actions)` are unchanged.
- **Test files:** new `editor/plan/plan-held-enter.test.tsx` (whole plan, one row for each built-in tool); one case each in `editor/elements/chimney/chimney-tool-keyboard.test.tsx` and `editor/elements/bay/bay-tool-keyboard.test.tsx`.
- **RED cases:**
  - For Furniture, Stairs, and Chimney: `press('Enter')`, then `press('Enter', 5, { repeat: true })` leaves one element.
  - Opening and Bay window: the same leaves one element, and the sentence that says it was placed still stands. Today a refusal replaces it.
  - Wall: Enter at A with repeats leaves the run open at A. Arrow keys and a second press then add one wall.
  - Dimension: Enter with repeats leaves the measurement open at its first point.
  - After the key is let go, a second press places a second chair.
  - A held arrow key still moves the candidate at each repeat, and a held Backspace still steps the wall run back at each repeat.
  - A repeat is claimed (`defaultPrevented`). With the focus on an ordinary button, the tool leaves it alone.
- **Sweeps and fixtures:** none. The roof, porch, and "Add steps" tools check the repeat already; their tests stay.
- **Implementer may touch:** `editor/plan/use-plan-authoring.ts`, `editor/plan/activation-keys.ts`, `editor/elements/chimney/use-chimney-tool-keys.ts`, `editor/elements/bay/use-bay-tool-keys.ts`; and, if one shared function serves all, `use-corner-tool-keys.ts` and `use-porch-steps-tool-keys.ts`.
- **GREEN approach:** one function that is true for a repeated Enter, read once in `listenForAuthoringKeys` after the ownership checks and once in each of the two tool key hooks. The keyboard router of the tool contract runs a held key once unless the binding asks for repeats (section 8.7), which gives the same result.
- **Commits:** `test: place one element for a held Enter key in every drawing tool` / `fix: act once on a held Enter key in every drawing tool`
- [ ] RED, GREEN, BLUE

### Task 7: Space pans while it is held, also with the focus on the armed tool

- **Behavior:** decision 7. It corrects two defects with one cause: the Space tracker has its own idea of focus and no end but the key release.
- **Public signatures:** `useViewportControls(canvasRef, setViewport): ViewportControls` is unchanged. `holdSpace` and `releaseSpace` of the test support take an optional target element.
- **Test file:** new `editor/plan/plan-space-pan.test.tsx` (the shell, so that the real tool chips are there; `renderEditorShell`, or `mountDragPlan` with the tools panel as `beside`).
- **RED cases:**
  - Choose the Wall tool with a click on its chip, which has the focus. Hold Space, drag on the plan, release: the view pans by the drag and no wall is added. The same for Dimension and Opening.
  - For Select, whose plain drag pans already, start the drag on the body of a selected chair: the view pans, the chair stays, and no command is sent.
  - The release of Space does not press the chip: the `keyup` is claimed, and the tool stays armed.
  - Space with the focus on an ordinary button (Undo, or a chip that is not armed) does not start a pan and is not claimed.
  - Space in a text field does not start a pan.
  - Hold Space, `fireEvent.blur(window)`, then press and drag on the plan under the Wall tool: a wall is drawn and the view stays.
  - After the blur, holding Space again pans.
  - "Add steps" keeps its own Space: the existing `porch-steps-*keyboard*` tests pass unchanged.
- **Fixtures to change in the RED step:** the two helpers in `plan-pointer-test-support.ts`.
- **Implementer may touch:** `editor/plan/use-viewport-controls.ts`, `editor/plan/keyboard-guard.ts`.
- **GREEN approach:** `useSpaceHeld` asks `keyBelongsElsewhere(event)` instead of `isEditableTarget`, and lets go on `keyup` and on window `blur`. On the `keyup` that ends a hold, prevent the default when a button has the focus. Do not prevent the default on `keydown`: "Add steps" reads that key and would skip it. The fit key keeps `isEditableTarget`. A pan that loses its pointer release is #1247 and stays out.
- **Commits:** `test: pan with Space right after a tool is chosen and stop when the window loses the focus` / `fix: pan with Space while the armed tool has the focus and let go when the window loses it`
- [ ] RED, GREEN, BLUE

### Task 8: A floor rename belongs to the floor it was started for

- **Behavior:** decision 8.
- **Public signatures:** `FloorSwitcherProps` is unchanged. `onRenameFloor(id, name)` may now be called with a floor that is not the active one.
- **Test files:** `editor/shell/floor-switcher.test.tsx` and `editor/shell/editor-shell-floor-rename.test.tsx` (through the shell).
- **RED cases, on "Ground" and "2nd Floor" with Ground active:**
  - Start the rename, type "First Floor", choose the other tab: Ground is now called "First Floor", "2nd Floor" keeps its name, the form is closed, and the other floor is active. One undo gives the old name back.
  - The same with nothing typed: no command is sent.
  - The same with the field cleared: no floor is renamed, and the form is closed.
  - The active floor changes in another way during the rename (the active floor store): the same result as with the tab.
  - The floor of the rename goes away (undo of its creation): the form closes and no command is sent.
  - Save name, Enter, and Escape with no change of floor behave as before.
- **Fixtures to change in the RED step:** none. `floor-switcher-composing.test.tsx` stays.
- **Implementer may touch:** `editor/shell/floor-switcher.tsx`.
- **GREEN approach:** keep `{ floorId, draft }` in `FloorSwitcher`, or give the form the floor it was started for. When the active floor is no longer that floor, save the draft for it if the floor is still in `floors` and the name differs, then close. The save must happen once under React strict mode. The blank check stays in `editor-shell.tsx`, which trims and skips blank names.
- **Commits:** `test: save a floor name on the floor whose rename was started when the floor changes` / `fix: end a floor rename when the active floor changes and save it on its own floor`
- [ ] RED, GREEN, BLUE

### Task 9: Rotate turns every selected wall and dimension, on every floor

- **Behavior:** decision 9, first half.
- **Public signatures (`core/commands/handlers/transform-commands.ts`, exported from `core/index.ts`):**
  - `interface RotateEntitiesParams { entityIds: string[]; pivot: Point; radians: number }`
  - `rotateEntities(entityIds: string[], pivot: Point, radians: number)`; `ROTATE_ENTITIES` stays `'floor/rotate-entities'`.
  - `selectionCenter(floors: readonly Floor[], entityIds: Iterable<string>): Point`
  - `SelectionTransformPanelProps { entityIds; center; dispatch }`, without `floorId`.
- **Test files:** `core/commands/handlers/transform-commands.test.ts`; `editor/shell/inspector-selection.test.tsx` (with `upperFloor` of `renderInspector`).
- **RED cases:**
  - Command: walls on two floors turn about the given pivot in one undo step, and one undo restores both. A floor with no named entity, and each wall that is not named, keeps its identity. No known id gives `unchanged` and no undo step.
  - `selectionCenter` of entities on two floors is the middle of the box around them all. No entity gives the origin.
  - Inspector: Ground active, a wall of the upper floor selected: "Rotate clockwise" turns it about its own center. A ground wall and the wall above it, both selected, still lie over each other after the turn. The angle entry does the same.
  - A dimension on another floor turns with them.
- **Sweeps and fixtures that change in the same RED step:** the sample in `core/commands/testing/floor-command-samples.ts:312`; the wrong-parameter case in `core/commands/project-command-map-structure.test.ts:304` (drop `floorId`); `core/commands/room-record-edit-table.test.ts:101`; `core/commands/handlers/wall-end-reads-output.test.ts:78` and `:106`; `editor/plan/selection-transform-panel.test.tsx` and `.stories.tsx` (props and expected parameters). `change-set-of-each-handler-file.test.ts` and `register-all-project-commands.test.ts` name only the type and stay.
- **Implementer may touch:** `core/commands/handlers/transform-commands.ts`, `editor/plan/selection-transform-panel.tsx`, `editor/shell/inspector.tsx`.
- **GREEN approach:** the handler maps `state.floors` and returns the same floor object where no wall or dimension is named, and assigns nothing when no floor changed. The room records follow through the path that every wall edit takes (`room-record-edit-table.test.ts` covers it); check that this path sees a change on more than one floor. The panel reads `session.getProject().floors`. The buttons, labels, and layout do not change.
- **Commits:** `test: rotate the selected walls of every floor about one center in one undo step` / `fix: rotate a selection on whichever floors it stands`
- [ ] RED, GREEN, BLUE

### Task 10: Copy and cut take the selection from its own story or say what they leave out

- **Behavior:** decision 9, second half.
- **Public signatures:**
  - New `core/clipboard/take-for-clipboard.ts`, exported from `core/index.ts`:
    `type ClipboardTake = { status: 'taken'; snapshot: ClipboardSnapshot; leftOut: readonly ElementRef[] } | { status: 'several-stories' } | { status: 'nothing' }` and
    `takeForClipboard(project: Readonly<Project>, kinds: ElementKindRegistry, elements: readonly ElementRef[]): ClipboardTake`.
  - `buildClipboardSnapshot(floor, entityIds)` and `SelectionKeyContext` are unchanged. `showRefusal` shows the notices.
- **Notices:**
  - several stories: "Copy and cut take the walls and dimensions of one story at a time."
  - copy with something left out: "1 selected element cannot be copied." or "3 selected elements cannot be copied."
  - cut with something left out: "1 selected element cannot be cut and stays in place." or "3 selected elements cannot be cut and stay in place."
  - nothing that can be copied in a selection that is not empty: "Only walls and dimensions can be copied, with the openings and bays of the walls."
- **Test files:** new `core/clipboard/take-for-clipboard.test.ts`; `editor/plan/selection-key-actions-clipboard.test.ts`; `editor/plan/selection-key-actions-cut.test.ts`; new `editor/plan/clipboard-notice.test.tsx` for the cases through the plan, which read the notice in the form of `refused-paste.test.tsx`.
- **RED cases:**
  - A wall with a door on the upper floor, Ground active: copy puts both on the clipboard, and paste adds them to Ground. Cut removes both from the upper floor in one undo step, and one undo brings them back.
  - A ground wall and an upper wall: copy and cut leave both clipboards, the document, and the selection as they were, and show the notice about stories.
  - A wall, a chair, and a stair: copy takes the wall and says that two elements cannot be copied. Cut removes the wall, says that two stay, and the chair and the stair remain selected.
  - Through the plan: a cut of a wall and a chair shows its notice. With the notice of an earlier copy of the two still standing, the cut shows its own notice, and that one stands after the cut.
  - A wall and an opening of another wall: the opening counts as left out. An opening or a bay on a selected wall does not count, whether it is selected or not.
  - A selected room is not counted, because it follows from its walls. A room alone gives the last notice.
  - An empty selection shows no notice and writes nothing.
  - An element with the same raw id as a wall but of another kind is not copied in its place.
- **Tests that state the old behavior and change in the RED step:** `selection-key-actions-cut.test.ts`: "dispatches nothing for a wall that is not on the active floor" and "leaves the earlier copy on both clipboards when the wall is not on the active floor"; `selection-key-actions-clipboard.test.ts`: the case with the second of these names. Each becomes its opposite. `selection-key-actions-clipboard-bay.test.ts`, `use-selection-keyboard-clipboard.test.ts`, and `tests/cross-layer/bay-in-the-plan-and-the-scene.test.ts` stay as they are.
- **Implementer may touch:** the new core module, `core/index.ts`, `editor/plan/selection-key-actions.ts` (move the clipboard keys to a new `editor/plan/selection-clipboard-keys.ts` if the file passes 300 lines), `editor/plan/selection-entities.ts` (remove `selectedEntityIds`, which nothing else reads; the RED step deletes its cases from `selection-entities.test.ts`).
- **GREEN approach:** find the floors that hold a selected wall or dimension. None gives `nothing`, more than one gives `several-stories`, and one gives the snapshot of that floor. `leftOut` holds the selected elements whose kind has a `remove` and which are not in the snapshot. A cut dispatches `removeElements` for what the snapshot holds, sets the selection to `leftOut`, and calls `showRefusal` last. That order matters: `useEndOfToolSentence` clears a standing sentence on each change of the session or the selection, so a notice shown earlier is lost whenever another one stood before the cut. The paste target stays the active floor.
- **Commits:** `test: copy and cut a selection from the story it stands on and name what stays` / `fix: copy and cut from the story of the selection and say what is left out`
- [ ] RED, GREEN, BLUE

---

## After the cycles (coordinator)

- [ ] Browser journeys, as `test(e2e):` commits:
  - Choose the Wall tool, then hold Space and drag with no click on the plan first: the view pans and no wall is drawn (beside `two-dimensional-pan.spec.ts`). Run it in Chromium and Firefox, because Firefox presses a focused button on the release of Space.
  - Shift-click takes a selected wall out of a group (beside `marquee-multiselect.spec.ts`).
  - A click with the secondary button under the Wall tool draws nothing (beside `draw-wall.spec.ts`).
- [ ] Baselines: none is expected to move. The transform panel, the floor switcher, and the plan at rest look the same. A changed picture is a finding, not a refresh.
- [ ] Notes that point to ADR-0321, as one `docs:` commit when the code has landed: in the Status sections of ADR-0040, ADR-0060, and ADR-0120, and in ADR-0155 where it lists the separate focus check of Space as a known gap.
- [ ] Tell the tool-contract lane that `use-wall-run.ts` changed. The wall machine takes over the cases of cycle 5, and the runner's history record takes over `wall-run-record.ts`. Two rules of `docs/plans/2026-12-24-run-tools-through-one-contract.md` (branch of that lane) conflict with decision 5 and have to change there:
  - Backspace "leaves nothing to redo": the rule in its list for #1523, `undoNewest()` of the port with case 16 of its cycle 9, and case 4 of its cycle 10. Here the step stays there to redo, as it does in the code today.
  - Case 15 of its cycle 8, where the run still stands on a corner whose wall was undone and steps back from it. Here the undo itself has taken the run back.
- [ ] The full check chain and the branch review.

## Not in this plan

- Arrow keys that move the candidate of a drawing tool while the list has the focus (#910), and a focus stop on the plan (#1679).
- A pan whose pointer release is lost (#1247).
- Copy and paste of furniture, stairs, or whole stories.
- A Shift-drag that begins on a selected element still moves the selection and draws no marquee.
- The edit layer does not limit the keyboard or the list of plan entities (a follow-up named in ADR-0120).

## Open questions and their defaults

1. **Moving a selected underlay from inside a room.** Default: no. The room is on top, so the press belongs to the room; the arrow keys move the image.
2. **Redo during a wall run.** Default: the corner comes back with its wall and the run goes on from it, after Undo and after Backspace alike. If Backspace should leave nothing to redo, `stepBack` calls `session.forgetUndone()` after the undo, and the RED case of cycle 5 for a redo after Backspace is turned around; that has to be said before the RED step.
3. **A change of floor during a rename.** Default: save the typed name on the floor it was typed for.
4. **Copy across several stories.** Default: copy nothing and say so.
5. **Control-click on a Mac.** Default: a secondary press, which places nothing.
6. **A nudge while the list of plan entities has the focus.** Default: none; the arrows belong to the list until #1679 gives the plan its own focus stop.
