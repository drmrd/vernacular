# Plan: the tool contract and the keyboard router (#1512, for the tool epic #691)

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads
> implementation source and the implementer never reads test source. Every cycle ends with a
> `refactor:` commit, empty when the review finds nothing. Eleven pull requests, one per open issue
> (two for #1521). Each pull request ships alone.

Spec: `docs/specs/2026-12-18-tool-contract-and-keyboard-router.md`. Decision record: ADR-0283. Prior rulings: ADR-0050 (one command registry), ADR-0060 (a wall commits when it is placed), ADR-0106 (focus trap), ADR-0155 (the key ladder), ADR-0177 (transactions), ADR-0243 (one wall run for keys and pointer), ADR-0264 (element editor entries), ADR-0272 (tool registry), ADR-0273 (tool feedback).

## Goal

A tool is one pure state machine behind one host, fed by one gesture primitive and one keyboard router. Every key the editor answers is a labeled binding on a rung of the ADR-0155 ladder. A new tool is one registry entry.

## Facts this plan rests on

- `ToolEntry` (`editor/tools/tool-entry.ts`) has `usePointerHandlers?` and no machine. `ActiveToolPointerHost` (`editor/plan/active-tool-pointer-host.tsx`) is keyed by tool id. Roof, Chimney, and Porch use the hook slot, and so does the Porch's Add steps tool (`editor/elements/porch/porch-steps-tool.ts`), which an element editor lists in `secondaryTools` and which sets `keepsSelection`. Roof and Porch share the corner files `editor/plan/outline-corners.ts`, `use-outline-corners.ts`, `use-corner-tool-keys.ts`, `use-corner-tool-pointer.ts`, and `use-rectangle-tool.ts`, and the Roof tool also has a Corners shape (`editor/elements/roof/use-roof-outline-tool.ts`). A seventh handle edit, `useElementHandles` (`editor/plan/use-element-handles.ts`), serves the handles that `ElementEditor.handles` defines, with keyboard buttons in `editor/plan/element-handle-proxies.tsx` (ADR-0289).
- `editor/plan/wall-tool.ts` is already a pure reducer. `use-wall-run.ts` wraps it for both inputs. `use-wall-keyboard.ts` is no longer called.
- `editor/plan/plan-pointer.ts` is the one home of `eventToWorld`, `eventToCanvas`, and `PRIMARY_BUTTON`. Since PR 1 the gesture primitive (`plan-gesture.ts`, `use-plan-gesture.ts`) takes the pointer capture for every plan drag, through `use-plan-drag.ts`. Two other files call `setPointerCapture`: `use-viewport-controls.ts` and `use-element-handles.ts`.
- Drag thresholds: `MOUSE_DRAG_THRESHOLD_PX = 4` and `TOUCH_DRAG_THRESHOLD_PX = 10` in `drag-threshold.ts`, for every gesture on the primitive.
- Window, document, or body key listeners in production: `editor/commands/use-keybindings.ts`, `editor/plan/keyboard-guard.ts`, `use-plan-authoring.ts`, `use-escape-to-select.ts`, `use-selection-keyboard.ts`, `use-furniture-keyboard.ts`, `use-held-alt-key.ts`, `use-viewport-controls.ts`, `underlay-menu.tsx`, `bridge/react/walk-camera-controls.tsx`, `editor/design-system/use-focus-trap.ts`.
- `useKeybindings` is called from `editor/shell/shell-providers.tsx`. It prevents the default of a bound chord in the capture phase and runs the command in the bubble phase.
- `isActivationPressAlreadyHandled` (`editor/plan/activation-keys.ts`) treats a default-prevented Enter or Space as handled by an entity proxy (`editor/plan/entity-proxy.tsx`).
- `EditorSession` (`session/editor-session/editor-session.ts`) has `dispatch`, `undo`, `redo`, `canUndo`, `canRedo`, and readers. It has no transaction. #1456 adds one.
- The keystroke grammar is in `editor/commands/keybinding.ts` (`parseKeybinding`, `eventToKeystroke`, `keystrokesMatch`, `formatKeybinding`, `isMacPlatform`).
- About forty comparisons against a tool id literal remain in about two dozen production files.
- Journeys that pin tool behavior live in `e2e/tests/journeys/`: `cancel-wall.spec.ts`, `chained-polyline.spec.ts`, `draw-wall.spec.ts`, `escape-leaves-placement-tool.spec.ts`, `marquee-multiselect.spec.ts`, `edit-endpoint.spec.ts`, `draw-a-roof.spec.ts`, `place-chimney-stack.spec.ts`, and others.

## Global constraints

- ESLint: functions at most 40 lines, files at most 300 lines, at most 3 parameters, no magic numbers except -1, 0, 1, 2, 100.
- Layers: `session/` imports no React and uses no DOM global, so the pure router takes a plain record and never a `KeyboardEvent`. `bridge/` cannot import `editor/`. `editor/` reaches the router through the hooks that `bridge/` exports.
- A machine file imports no React and nothing from the DOM. A machine test mounts nothing.
- Before a listener or a hook moves, the cycle's RED step pins what it does now. Where an existing test already pins it, the cycle names that file as a retrofit and the RED step adds only what is missing.
- A tool leaves the pointer chain in the pull request in which its machine arrives. No tool is wired twice.
- Every new component `.tsx` gets a co-located story or an entry with a reason in `scripts/story-coverage/uncovered-components.ts` (ADR-0111).
- `tests/architecture/import-cycles.test.ts` and `layer-boundaries.test.ts` stay green after every cycle.
- US English. No em-dashes. No internal shorthand. No other product names.
- No schema change and no migration anywhere in this plan.

## Decisions this plan makes

1. The pure router is in `session/keyboard/`; the attachment is in `bridge/react/` (owner ruling 2).
2. The runner is a plain object and the host is the only React part of the tool contract.
3. Keyboard translation is a pure module (`editor/tools/tool-key-inputs.ts`) so that the mixed-input rules are tested without a DOM.
4. Handle edits are machines that the select tool hands over to, carried by the element editor entry.
5. The drag threshold is in canvas CSS pixels for every gesture, the marquee included.
6. Steps 2 to 4 change no key and no reach.
7. One decision record, ADR-0283, covers the contract and the router.
8. A wall run opens no transaction (owner ruling 1). The wall machine returns one `dispatch` for each placed wall and never `begin`. Escape ends the run and keeps its walls. Backspace returns `revert-own-entry` only while `ownsNewestEntry` is true. No cycle joins the entries of a run, and no effect exists for it. This matches decision 13 of the command layer plan.
9. A handle edit starts from the keyboard at a focusable handle proxy (owner ruling 3). The handle entry on the element editor carries an id, a label, the point of the handle, and the machine. A proxy is a positioned element like `entity-proxy.tsx`, not a native button, so `key-target.ts` needs no new exception.
10. The tool commands have no key (owner ruling 4). The letters of ADR-0155 and the `F` and `R` collisions belong to #1687, with the tool rack (#500). When the letters arrive they register on the `pane` rung, beneath the `selection` and `tool` rungs.
11. Alt is a modifier on the input and never a binding. A machine reads `input.modifiers.alt`; Enter with Alt held reaches the machine as the same press with the modifier set.
12. The effects speak the session interface of the command layer (its spec section 9; ADR-0282). A machine with a transaction open sends `replace` with the commands for the whole change since the gesture began, never a step since the last input, and no effect maps to the step-adding `dispatch` of the transaction handle. One command with no transaction open is `dispatch`; a group that is one unit of work is `transact`. The runner asks the port whether its transaction is still open before each step and cancels the machine with cause `interrupted` when another write ended it (spec sections 4, 5.3, and 6.1).

## Owner rulings

The owner ruled on 18 December 2026. Section 12 of the spec has each ruling and what was not taken.

| #   | Ruling                                                                                      | Where it lands                           |
| --- | ------------------------------------------------------------------------------------------- | ---------------------------------------- |
| 1   | Each wall of a run is its own undo entry (ADR-0060 stands); a run opens no transaction      | Decision 8; cycles 48 and 51             |
| 2   | The pure router in `session/`, the attachment in `bridge/`                                  | Decision 1; cycles 11 to 16              |
| 3   | A handle edit starts from the keyboard at a focusable handle proxy                          | Decision 9; cycles 73, 77, 78, and 79    |
| 4   | The tool letters arrive with the tool rack (#500); the tool commands have no key until then | Decision 10; cycle 35; a follow-up issue |

#1523 does not depend on #1456: no machine in PR 6 to PR 9 sends `begin`, `replace`, or `transact`. Every placement they make is one command and goes out as `dispatch`.

## Contract

The types are in the spec: `ToolMachine`, `ToolInput`, `ToolEffect`, `ToolContext`, `ToolPreview`, `ToolAction` (section 5), `ToolRunner` and `ToolSessionPort` (section 6.1), `KeyBinding` and the rungs (sections 8.2 and 8.3). New files:

| File                                       | Layer   | Holds                                                              |
| ------------------------------------------ | ------- | ------------------------------------------------------------------ |
| `editor/plan/plan-gesture.ts`              | editor  | the pure gesture recognizer                                        |
| `editor/plan/use-plan-gesture.ts`          | editor  | DOM wiring: mapping, capture, release                              |
| `editor/plan/use-plan-drag.ts`             | editor  | one drag: what a press takes, a move previews, a release commits   |
| `session/keyboard/keystroke.ts`            | session | the keystroke grammar, moved                                       |
| `session/keyboard/key-router.ts`           | session | layers, rungs, resolution                                          |
| `session/keyboard/key-target.ts`           | session | the text-entry and button rules over plain target facts            |
| `session/keyboard/key-conflicts.ts`        | session | duplicate refusal, the Tab refusal, the shadow list                |
| `session/keyboard/held-keys.ts`            | session | held bindings and their release                                    |
| `bridge/react/key-router-provider.tsx`     | bridge  | the provider and the only window key listeners                     |
| `bridge/react/key-event-facts.ts`          | bridge  | reads a DOM event into the plain record (the guards, moved)        |
| `bridge/react/use-key-bindings.ts`         | bridge  | hooks that register bindings and layers                            |
| `bridge/react/use-held-modifiers.ts`       | bridge  | Shift, Alt, and Mod state                                          |
| `editor/tools/tool-machine.ts`             | editor  | the contract types                                                 |
| `editor/tools/tool-runner.ts`              | editor  | the runner                                                         |
| `editor/tools/tool-session-port.ts`        | editor  | the port type and a recording double under `editor/tools/testing/` |
| `editor/tools/editor-tool-session-port.ts` | editor  | the adapter over `EditorSession` and the bridge stores             |
| `editor/tools/tool-key-inputs.ts`          | editor  | keys to inputs: the candidate, Enter, the hold rules               |
| `editor/tools/tool-host.tsx`               | editor  | the host                                                           |

## Pull requests

| PR  | Issue | Branch                                      | Cycles   | Needs                |
| --- | ----- | ------------------------------------------- | -------- | -------------------- |
| 1   | #589  | `feat/plan-gesture-primitive`               | 1 to 10  | nothing              |
| 2   | #1520 | `feat/keyboard-router`                      | 11 to 19 | nothing              |
| 3   | #1521 | `feat/plan-keys-on-the-router`              | 20 to 28 | PR 2                 |
| 4   | #1521 | `feat/viewport-and-walk-keys-on-the-router` | 29 to 33 | PR 3                 |
| 5   | #1522 | `feat/commands-for-every-key`               | 34 to 39 | PR 4                 |
| 6   | #1523 | `feat/tool-machines-and-the-wall-tool`      | 40 to 51 | PR 1, PR 3           |
| 7   | #1524 | `feat/placement-tool-machines`              | 52 to 56 | PR 6                 |
| 8   | #1526 | `feat/two-point-tool-machines`              | 57 to 60 | PR 6                 |
| 9   | #1525 | `feat/roof-chimney-and-porch-machines`      | 61 to 65 | PR 7, the Porch tool |
| 10  | #1527 | `feat/select-tool-machine`                  | 66 to 71 | PR 7, #1458          |
| 11  | #1528 | `feat/handle-edit-machines`                 | 72 to 81 | PR 8, PR 9, PR 10    |

PR 1 and PR 2 can run in parallel. PR 7 and PR 8 can run in parallel. PR 5 can run beside PR 6.

## Cycles

Test paths ending in "(retrofit)" exist today. The others are new. Every production file is in the layer the row names.

### PR 1: the gesture primitive (#589)

| #   | Behavior                                                                                                                          | Test file                                                                                                                                                        | Production files                                               | Layer  |
| --- | --------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ------ |
| 1   | A press that stays under the threshold releases as a click; at 4 px (mouse) or 10 px (touch, pen) it becomes a drag and stays one | `editor/plan/plan-gesture.test.ts`                                                                                                                               | `editor/plan/plan-gesture.ts`, `drag-threshold.ts` (constants) | editor |
| 2   | A press with another button starts nothing, and a second pointer during a press is ignored                                        | `editor/plan/plan-gesture-guards.test.ts`                                                                                                                        | `editor/plan/plan-gesture.ts`                                  | editor |
| 3   | A pointer cancel or a lost capture yields `cancel` and the recognizer is idle again                                               | `editor/plan/plan-gesture-cancel.test.ts`                                                                                                                        | `editor/plan/plan-gesture.ts`                                  | editor |
| 4   | The hook maps events to plan millimeters, captures the pointer when the press becomes a drag, and releases it at the end          | `editor/plan/use-plan-gesture.test.tsx`                                                                                                                          | `editor/plan/use-plan-gesture.ts`                              | editor |
| 5   | The wall endpoint drag and the wall press run on the primitive, and a browser cancel ends the drag                                | `editor/plan/plan-wall-drag-gesture.test.tsx`, `plan-wall-drag-pins.test.tsx`, `wall-press-drag-gesture.test.tsx`                                                | `use-wall-editing.ts`, `use-plan-drag.ts`                      | editor |
| 6   | The opening move and the jamb resize run on the primitive, and a browser cancel ends each                                         | `editor/plan/plan-opening-drag-gesture.test.tsx`, `plan-opening-drag-pins.test.tsx`                                                                              | `use-opening-editing.ts`, `use-opening-resizing.ts`            | editor |
| 7   | The furniture and stair drags run on the primitive, and a browser cancel ends each                                                | `editor/plan/plan-furniture-stair-drag-gesture.test.tsx`, `plan-furniture-stair-drag-pins.test.tsx`                                                              | `use-furniture-editing.ts`, `use-stair-editing.ts`             | editor |
| 8   | The selection move and the underlay move run on the primitive                                                                     | `editor/plan/plan-selection-move-gesture.test.tsx`, `plan-selection-move-pins.test.tsx`, `plan-underlay-drag-gesture.test.ts`, `plan-underlay-drag-pins.test.ts` | `use-selection-move.ts`, `use-underlay-move.ts`                | editor |
| 9   | The marquee starts after the pixel threshold at every zoom, for a mouse and for touch                                             | `editor/plan/use-plan-selection-marquee-threshold.test.ts`, `use-plan-selection-marquee.test.ts`                                                                 | `use-plan-selection.ts`, `select-gesture.ts`                   | editor |
| 9a  | A press that leaves the canvas is captured at the leave, so its release arrives                                                   | `editor/plan/plan-press-leaving-canvas.test.tsx`                                                                                                                 | `compose-pointer-handlers.ts`                                  | editor |
| 9b  | A move with no button down cancels the held press with no command                                                                 | `editor/plan/plan-press-without-button.test.tsx`, `use-plan-selection-interrupted.test.ts`                                                                       | `use-plan-drag.ts`                                             | editor |
| 9c  | A new press by the held pointer cancels the lost press, and a lost release ends a selection press                                 | `editor/plan/plan-press-after-a-lost-release.test.tsx`, `use-plan-selection-release.test.ts`                                                                     | `compose-pointer-handlers.ts`                                  | editor |
| 9d  | Only one drag runs at a time: a second pointer during a drag is ignored                                                           | `editor/plan/plan-second-pointer-during-drag.test.tsx`                                                                                                           | `compose-pointer-handlers.ts`                                  | editor |
| 10  | Proof: outside the primitive, the viewport pan, and the element handles, no plan file calls `setPointerCapture`                   | `tests/architecture/pointer-capture-only-in-the-gesture.test.ts`                                                                                                 | none expected                                                  | tests  |

- Before the live drags of #1457 and #1458, a drag dispatches once, on release, so a cancel ends the drag and records nothing. From then on a cancel discards the drag's transaction.
- The viewport pan keeps its own capture. It takes another button and is not a tool gesture.
- The behavior changes of this pull request are the drag threshold, which the marquee had in plan millimeters and most drags did not have, and the cancel. Run `marquee-multiselect.spec.ts` after cycle 9.
- `use-element-handles.ts` keeps its own capture until PR 11 (#1528). The `double-press` input comes with the tool machines in PR 6.

### PR 2: the router (#1520)

| #   | Behavior                                                                                                                                                                                                                                                                                        | Test file                                                                                                              | Production files                                                                                                  | Layer           |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | --------------- |
| 11  | The keystroke grammar parses, matches, and formats from `session/`, and `editor/commands/keybinding.ts` re-exports it                                                                                                                                                                           | `session/keyboard/keystroke.test.ts`, `editor/commands/keybinding.test.ts` (retrofit)                                  | `session/keyboard/keystroke.ts`, `session/keyboard/index.ts`, `session/index.ts`, `editor/commands/keybinding.ts` | session, editor |
| 12  | In one layer, the first enabled binding on the highest rung owns a key, and nothing beneath it runs                                                                                                                                                                                             | `session/keyboard/key-router.test.ts`                                                                                  | `session/keyboard/key-router.ts`                                                                                  | session         |
| 13  | A blocking layer hides every layer beneath it; a pass-through layer is asked first and lets an unbound key fall                                                                                                                                                                                 | `session/keyboard/key-layers.test.ts`                                                                                  | `session/keyboard/key-router.ts`                                                                                  | session         |
| 14  | A text-entry target is asked only on the text-entry rung; a button owns the arrows, Home, End, and Enter, except the armed tool chip's Enter and except the arrows of a candidate binding; a radio or checkbox leaves the Roof and Chimney tools every key but the arrows, Home, End, and Space | `session/keyboard/key-target.test.ts`                                                                                  | `session/keyboard/key-target.ts`                                                                                  | session         |
| 15  | Two live bindings with one keystroke on one rung throw at registration; Tab is refused; the router lists shadowed pairs                                                                                                                                                                         | `session/keyboard/key-conflicts.test.ts`                                                                               | `session/keyboard/key-conflicts.ts`                                                                               | session         |
| 16  | The attachment resolves in the capture phase, prevents the default there, runs in the bubble phase, skips composition keys, and does not run a stopped or already handled press                                                                                                                 | `bridge/react/key-router-provider.test.tsx`                                                                            | `bridge/react/key-router-provider.tsx`, `key-event-facts.ts`, `use-key-bindings.ts`, `bridge/index.ts`            | bridge          |
| 17  | The command chords run through the router with today's results                                                                                                                                                                                                                                  | `editor/commands/use-keybindings.test.tsx` (retrofit)                                                                  | `editor/commands/use-keybindings.ts`, `editor/shell/shell-providers.tsx`                                          | editor          |
| 18  | A focus trap pushes a blocking layer, and every modal surface blocks every global binding while its chord's default stays prevented                                                                                                                                                             | `editor/design-system/use-focus-trap-blocking-layer.test.tsx`, `editor/commands/modal-blocks-global-bindings.test.tsx` | `editor/design-system/use-focus-trap.ts`                                                                          | editor          |
| 19  | A bound letter typed in a text field does not run                                                                                                                                                                                                                                               | `editor/commands/text-field-keeps-bound-letters.test.tsx`                                                              | none expected                                                                                                     | editor          |

- `isMacPlatform` reads the navigator, so it stays above `session/` and passes a boolean down.
- Cycle 18's second test finds the modal surfaces by scanning for the components that mount the focus trap, so a new dialog joins the test without an edit.
- The focus trap keeps its hold-back of keys in this pull request, because the other window listeners still run. Cycle 33 removes it.

### PR 3: the plan's keys move (#1521, first part)

| #   | Behavior                                                                                                               | Test file                                                                                                                        | Production files                                                                                               | Layer           |
| --- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | --------------- |
| 20  | A held binding runs on key down and releases on key up, on window blur, and when a blocking layer opens                | `session/keyboard/held-keys.test.ts`, `bridge/react/key-router-held.test.tsx`                                                    | `session/keyboard/held-keys.ts`, `bridge/react/key-router-provider.tsx`                                        | session, bridge |
| 21  | Modifier state is published by the attachment, and the Alt reader uses it                                              | `bridge/react/use-held-modifiers.test.tsx`, `editor/plan/use-held-alt-key.test.tsx`                                              | `bridge/react/use-held-modifiers.ts`, `editor/plan/use-held-alt-key.ts`                                        | bridge, editor  |
| 22  | One Escape does one thing in one resolution: a tool in progress cancels, else a selection clears, else Select is armed | `editor/plan/use-escape-to-select.test.ts` (retrofit), `editor/tools/registered-tool-escape.test.tsx` (retrofit)                 | `use-escape-to-select.ts`, `keyboard-guard.ts` (the claim set goes), `wall-key-handler.ts`                     | editor          |
| 23  | A registered tool's keys register on the tool and gesture rungs                                                        | `editor/tools/registered-tool-keys-on-the-router.test.tsx`                                                                       | `keyboard-guard.ts`, `editor/plan/use-corner-tool-keys.ts`, `editor/elements/chimney/use-chimney-tool-keys.ts` | editor          |
| 24  | The wall run keys and the placement twins register on the router                                                       | `editor/plan/use-plan-authoring-handled-keys.test.tsx` (retrofit), `use-plan-authoring-focused-button-enter.test.tsx` (retrofit) | `use-plan-authoring.ts`                                                                                        | editor          |
| 25  | Nudge and clipboard keys register on the selection rung                                                                | `editor/plan/use-selection-keyboard-nudge.test.ts` (retrofit), `use-selection-keyboard-clipboard.test.ts` (retrofit)             | `use-selection-keyboard.ts`                                                                                    | editor          |
| 26  | The rotate key registers on the router                                                                                 | `editor/plan/use-furniture-keyboard.test.ts` (retrofit)                                                                          | `use-furniture-keyboard.ts`                                                                                    | editor          |
| 27  | The underlay menu closes on Escape through a pass-through layer                                                        | `editor/plan/underlay-menu.test.tsx` (retrofit)                                                                                  | `underlay-menu.tsx`                                                                                            | editor          |
| 28  | A modal blocks the tool keys and the selection keys (one test for each group)                                          | `editor/plan/modal-blocks-plan-keys.test.tsx`                                                                                    | none expected                                                                                                  | editor          |

- Cycles 23 and 24 keep the candidate arrows working while a plain button has the focus, with one test for a registered tool and one for a built-in tool (spec section 8.5). These bindings need a mark that cycle 14 can read, because `KeyBinding` in spec section 8.3 has none. If #1679 has landed first, they keep its rule instead: the candidate moves only while the plan has the focus.
- The Chimney tool's turn keys (`R` and `Shift+R` for the stack being placed and for a selected stack, ADR-0288) may have landed when this pull request starts. If they have, cycle 23 registers the tool's pair on the tool rung and cycle 25 registers the selection's pair on the selection rung, each with today's result, and the Chimney tool's Enter binding lists `Alt+Enter` beside `Enter` so that the snap bypass from the keyboard still works. Cycle 21 already moves the Alt reader.

### PR 4: the viewport and walk keys move (#1521, second part)

| #   | Behavior                                                                                                     | Test file                                                                                             | Production files                         | Layer  |
| --- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- | ---------------------------------------- | ------ |
| 29  | Space to pan is a held binding and fit to content is a binding, each with today's reach                      | `editor/plan/use-viewport-controls.test.ts` (retrofit)                                                | `use-viewport-controls.ts`               | editor |
| 30  | The walk keys are held bindings on the pane rung and release on blur                                         | `bridge/react/walk-camera-controls.test.ts` (retrofit)                                                | `bridge/react/walk-camera-controls.tsx`  | bridge |
| 31  | A modal blocks the viewport keys and the walk keys, and releases a held walk key when it opens               | `editor/plan/modal-blocks-viewport-keys.test.tsx`, `bridge/react/walk-keys-blocked-by-modal.test.tsx` | none expected                            | both   |
| 32  | Lint refuses a `keydown` or `keyup` listener on the window, the document, or the body outside the attachment | `tests/architecture/key-listeners-only-in-the-router.test.ts`                                         | `eslint.config.js`                       | tests  |
| 33  | The focus trap wraps Tab and restores focus, and no longer holds keys back itself                            | `editor/design-system/use-focus-trap-closing-key.test.tsx` (retrofit)                                 | `editor/design-system/use-focus-trap.ts` | editor |

### PR 5: a command for every key (#1522)

| #   | Behavior                                                                                                                           | Test file                                                                                                    | Production files                                                                                 | Layer  |
| --- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ | ------ |
| 34  | A command names its rung, and its bindings register from the registry                                                              | `editor/commands/command-set.test.ts` (retrofit)                                                             | `command.ts`, `use-keybindings.ts`                                                               | editor |
| 35  | Each registered tool gets a select command with no key, and a tool in a test registry gets one with no shared edit                 | `editor/commands/tool-commands.test.ts`                                                                      | `editor/commands/tool-commands.ts`, `editor-commands.ts`                                         | editor |
| 36  | Fit to content and rotate the piece are commands, and the keys run them                                                            | `editor/commands/view-commands.test.ts` (retrofit), `editor/commands/piece-commands.test.ts`                 | `view-commands.ts`, `piece-commands.ts`, `use-viewport-controls.ts`, `use-furniture-keyboard.ts` | editor |
| 37  | Copy, cut, paste, and the nudges are commands, and the keys run them                                                               | `editor/commands/selection-commands.test.ts`                                                                 | `selection-commands.ts`, `use-selection-keyboard.ts`, `selection-key-actions.ts`                 | editor |
| 38  | Add, remove, and switch floor are commands                                                                                         | `editor/commands/floor-commands.test.ts`                                                                     | `floor-commands.ts`, `editor-commands.ts`                                                        | editor |
| 39  | Proof: every binding live outside a text field is a command or a labeled host or held binding, and every command is in the palette | `editor/commands/every-key-has-an-entry.test.tsx`, `command-palette-registered-commands.test.tsx` (retrofit) | none expected                                                                                    | editor |

- The tool commands have no key (owner ruling 4). `f` stays fit to content and `r` stays rotate. If the turn of a selected chimney stack has landed, cycle 37 makes `R` and `Shift+R` on a selection commands as well.

### PR 6: the contract, the host, and the wall tool (#1523)

| #   | Behavior                                                                                                                                                                                                                                    | Test file                                                                                                        | Production files                                                                                                                                                          | Layer  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 40  | The runner steps the machine, applies its effects in order through the port, and notifies                                                                                                                                                   | `editor/tools/tool-runner.test.ts`                                                                               | `tool-machine.ts`, `tool-runner.ts`, `tool-session-port.ts`, `editor/tools/testing/recording-port.ts`                                                                     | editor |
| 41  | `transact`, `begin`, `replace`, `commit`, and `discard` reach the port in the order the machine returned them, and disposing sends `cancel` and then discards what is left open                                                             | `editor/tools/tool-runner-transactions.test.ts`                                                                  | `tool-runner.ts`                                                                                                                                                          | editor |
| 42  | The runner knows whether it recorded the newest entry, and `revert-own-entry` undoes that entry and nothing else                                                                                                                            | `editor/tools/tool-runner-history.test.ts`                                                                       | `tool-runner.ts`, `tool-session-port.ts`                                                                                                                                  | editor |
| 43  | Keys become inputs: arrows move the candidate, Enter is a press and a release, and a held press takes arrows as drags and Enter as the release; the held modifiers ride on every input, Enter with Alt included                             | `editor/tools/tool-key-inputs.test.ts`                                                                           | `editor/tools/tool-key-inputs.ts`                                                                                                                                         | editor |
| 44  | A pointer drag can be nudged by arrows and released by Enter, and a keyboard grab can be finished by a click                                                                                                                                | `editor/tools/tool-mixed-input.test.ts`                                                                          | `tool-key-inputs.ts`, `tool-runner.ts`                                                                                                                                    | editor |
| 45  | When another write has ended the machine's transaction, the next input reaches the machine as `cancel` with cause `interrupted`, nothing more goes to that transaction, and the rest of that pointer gesture is ignored                     | `editor/tools/tool-runner-interrupted.test.ts`                                                                   | `tool-runner.ts`, `tool-session-port.ts`, `tool-key-inputs.ts`, `editor/tools/testing/recording-port.ts`                                                                  | editor |
| 46  | The adapter runs effects on the editor session, the selection store, and the announcer                                                                                                                                                      | `editor/tools/editor-tool-session-port.test.ts`                                                                  | `editor/tools/editor-tool-session-port.ts`                                                                                                                                | editor |
| 47  | The host runs only the active entry's machine, feeds it the gesture and the keys, publishes its preview and speech, and lists its actions in the palette                                                                                    | `editor/tools/tool-host.test.tsx`, `editor/tools/tool-entry.test.ts` (retrofit: never both a machine and a hook) | `tool-host.tsx`, `tool-entry.ts`, `active-tool-pointer-host.tsx`, `editor/plan/plan-view.tsx`                                                                             | editor |
| 48  | The wall machine: first corner, one `dispatch` per later corner and never `begin`, close on the first corner, end on the active corner, step back by `revert-own-entry` only when it owns the newest entry, and cancel keeping placed walls | `editor/plan/wall-machine.test.ts`                                                                               | `editor/plan/wall-machine.ts` (over `wall-tool.ts`)                                                                                                                       | editor |
| 49  | A wall run started with the pointer is finished from the keyboard, and the reverse                                                                                                                                                          | `editor/plan/wall-machine-mixed-input.test.ts`                                                                   | `wall-machine.ts`                                                                                                                                                         | editor |
| 50  | The wall entry carries the machine, the wall hooks are gone, and with another tool armed a pointer move runs no wall code                                                                                                                   | `editor/plan/plan-view-active-tool.test.tsx` (retrofit), `editor/tools/builtin-tools.test.ts` (retrofit)         | `builtin-tools.ts`; delete `use-wall-run.ts`, `use-discard-pointer-wall-run.ts`, `use-wall-keyboard.ts`; wall parts of `use-plan-interaction.ts`, `use-plan-authoring.ts` | editor |
| 51  | A wall run records one history entry for each placed wall at once, and after the run each undo removes one wall                                                                                                                             | `editor/plan/wall-machine-history.test.ts`                                                                       | none expected                                                                                                                                                             | editor |

- The adapter implements the transaction calls when #1456 has landed: `transact` is `session.transact`, `begin` is `session.beginTransaction` with the handle kept, and `replace`, `commit`, `discard`, and the open check go to that handle. Until then it throws a named error on `transact` and on `begin`, and cycle 46 pins that. No machine before PR 10 sends either.
- Cycle 45 runs against the recording port, so it needs no session transaction. It reuses the rule of cycle 44 by which the host ignores the rest of a pointer gesture after Enter released it.
- The host keeps the rule that a change of selection ends a tool's sentence (spec section 8.9). Cycle 47 pins it with a machine that places and selects one element: the sentence is heard, and the next selection replaces it.
- The wall journeys (`cancel-wall`, `chained-polyline`, `draw-wall`, `draw-over-a-wall`, `immediate-commit-rooms`) pass unchanged. Cycle 51 runs the machine through the runner against a real `EditorSession`, so it pins ADR-0060 on the new path.

### PR 7: placement machines (#1524)

| #   | Behavior                                                                                        | Test file                                          | Production files                                                                                                                                                                       | Layer  |
| --- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 52  | The opening machine previews on a host wall, refuses off a wall, and places on a click or Enter | `editor/plan/opening-placement-machine.test.ts`    | `editor/plan/opening-placement-machine.ts`                                                                                                                                             | editor |
| 53  | The furniture machine previews the piece, rotates it by an action, and places it                | `editor/plan/furniture-placement-machine.test.ts`  | `editor/plan/furniture-placement-machine.ts`                                                                                                                                           | editor |
| 54  | The stair machine previews and places a stair                                                   | `editor/plan/stair-placement-machine.test.ts`      | `editor/plan/stair-placement-machine.ts`                                                                                                                                               | editor |
| 55  | The three entries carry machines, a placement is one history entry, and Escape leaves none      | `editor/tools/placement-tools-acceptance.test.tsx` | `builtin-tools.ts`; delete `use-opening-placement.ts`, `use-furniture-placement.ts`, `use-stair-placement.ts`, `use-furniture-keyboard.ts`; placement parts of `use-plan-authoring.ts` | editor |
| 56  | No production file compares against the ids of these three tools or of the wall tool            | `tests/architecture/tool-id-comparisons.test.ts`   | the files the test names                                                                                                                                                               | tests  |

### PR 8: two-point machines (#1526)

| #   | Behavior                                                                                  | Test file                                          | Production files                                                                                    | Layer  |
| --- | ----------------------------------------------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------ |
| 57  | A two-point machine takes a first point, previews to the second, and cancels back to rest | `editor/tools/two-point-machine.test.ts`           | `editor/tools/two-point-machine.ts`                                                                 | editor |
| 58  | The dimension machine places one dimension at the second point                            | `editor/plan/dimension-machine.test.ts`            | `editor/plan/dimension-machine.ts`; delete `use-dimension-tool.ts`                                  | editor |
| 59  | The calibration machine hands its two points to the calibration step                      | `editor/plan/calibration-machine.test.ts`          | `editor/plan/calibration-machine.ts`, `editor/tools/calibrate-tool.ts`, `use-calibration-arming.ts` | editor |
| 60  | Both entries carry machines and both tools work from the keyboard                         | `editor/tools/two-point-tools-acceptance.test.tsx` | `builtin-tools.ts`                                                                                  | editor |

### PR 9: Roof, Chimney, and Porch machines (#1525)

| #   | Behavior                                                                                                     | Test file                                                                                         | Production files                                                                                                    | Layer  |
| --- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------ |
| 61  | The roof machine places a roof on the second press, refuses with a notice, and covers the story by an action | `editor/elements/roof/roof-machine.test.ts`                                                       | `editor/elements/roof/roof-machine.ts` (from `roof-tool.ts`); delete `use-roof-tool.ts`, `use-roof-outline-tool.ts` | editor |
| 62  | The roof options send the action and no longer write feedback themselves                                     | `editor/elements/roof/roof-tool-options.test.tsx`                                                 | `roof-tool-options.tsx`                                                                                             | editor |
| 63  | The chimney machine places one stack per press, as the Chimney tool does when this cycle starts              | `editor/elements/chimney/chimney-machine.test.ts`                                                 | `editor/elements/chimney/chimney-machine.ts`; delete `use-chimney-tool.ts`, `use-chimney-tool-keys.ts`              | editor |
| 64  | The porch machine places a porch as the Porch tool does when this cycle starts                               | `editor/elements/porch/porch-machine.test.ts`                                                     | `editor/elements/porch/porch-machine.ts`; delete `use-porch-tool.ts`, `use-porch-steps-tool.ts`                     | editor |
| 65  | Every registered entry but Select has a machine, and the hook slot and `useArmedToolKeydown` are gone        | `editor/tools/builtin-tools.test.ts` (retrofit), `registered-tool-acceptance.test.tsx` (retrofit) | `tool-entry.ts`, `keyboard-guard.ts`; delete `active-tool-pointer-host.tsx`                                         | editor |

- The journeys `draw-a-roof`, `finish-a-roof`, `place-chimney-stack`, and `draw-a-porch` pass unchanged.
- Cycles 61 and 64 share the corner files that the Roof and Porch tools use today: `editor/plan/outline-corners.ts`, `use-outline-corners.ts`, `use-corner-tool-keys.ts`, `use-corner-tool-pointer.ts`, and `use-rectangle-tool.ts`. The machines take over what `use-corner-tool-keys.ts` and `use-corner-tool-pointer.ts` do, and those two hooks are deleted when neither tool calls them. The Add steps tool becomes a machine in the same pull request, and `secondaryTools` and `keepsSelection` stay on the entries.
- If the chimney snap and turn work (ADR-0288) has landed, cycle 63 carries it over: the snap bypass reads `input.modifiers.alt` in place of `snapBypassed(event)`, `R` and `Shift+R` are two actions of the machine with `when: 'always'`, and the journey `turn-a-chimney-stack` passes unchanged.

### PR 10: the select machine (#1527)

| #   | Behavior                                                                                                                                                         | Test file                                                    | Production files                                                                       | Layer  |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------- | ------ |
| 66  | A click selects, a click with Shift toggles, and a click on nothing clears                                                                                       | `editor/plan/select-machine.test.ts`                         | `editor/plan/select-machine.ts`                                                        | editor |
| 67  | A drag from empty space is a marquee that selects what it covers                                                                                                 | `editor/plan/select-machine-marquee.test.ts`                 | `select-machine.ts`                                                                    | editor |
| 68  | A drag from a selected element sends `begin` once and a `replace` with the whole move on each input; release commits one history entry, and a cancel discards it | `editor/plan/select-machine-move.test.ts`                    | `select-machine.ts`                                                                    | editor |
| 69  | A move started with the pointer and nudged with the arrows before release is one undo step with one command in its entry                                         | `editor/plan/select-machine-mixed-input.test.ts`             | `select-machine.ts`, `editor/tools/editor-tool-session-port.ts`                        | editor |
| 70  | A selection made from the keyboard is moved with the pointer                                                                                                     | `editor/plan/select-machine-keyboard-selection.test.tsx`     | none expected                                                                          | editor |
| 71  | The Select entry carries the machine, its hooks are gone, and hover stays a plain reading                                                                        | `editor/plan/plan-view-selected-element.test.tsx` (retrofit) | `editor/tools/select-tool.ts`; delete `use-plan-selection.ts`, `use-selection-move.ts` | editor |

- The transaction calls of the adapter arrive in cycle 69, against the session of #1456. The adapter calls `session.beginTransaction` itself. It does not go through `editor/plan/drag-transaction.ts` of the command layer plan, which serves the drag hooks until this pull request and PR 11 delete them, and the underlay move after that.
- The hooks this pull request deletes hold a drag transaction by then (command layer plan, cycles 61 to 63). The machine keeps what their live tests pin: the session's document holds the move before release, Escape leaves no entry, and release leaves one.

### PR 11: handle edits (#1528)

| #   | Behavior                                                                                                                                                                                  | Test file                                                                                                    | Production files                                                                                         | Layer  |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- | ------ |
| 72  | A `hand-over` effect runs the inner machine until it is at rest, then the outer machine resumes                                                                                           | `editor/tools/tool-runner-hand-over.test.ts`                                                                 | `tool-runner.ts`                                                                                         | editor |
| 73  | An element editor carries its handles, each with an id, a label, a point, and a machine, and the select machine hands over a press on a handle                                            | `editor/elements/element-editor-handles.test.ts`, `editor/plan/select-machine-handles.test.ts`               | `editor/elements/element-editor.ts`, `select-machine.ts`                                                 | editor |
| 74  | The wall endpoint and the wall drag are machines, each one transaction whose `replace` carries the whole edit                                                                             | `editor/plan/wall-handle-machines.test.ts`                                                                   | `editor/plan/wall-handle-machines.ts`; delete `use-wall-editing.ts`, `use-wall-press-drag.ts`            | editor |
| 75  | The opening move and the jamb resize are machines, each one transaction whose `replace` carries the whole edit                                                                            | `editor/plan/opening-handle-machines.test.ts`                                                                | `editor/plan/opening-handle-machines.ts`; delete `use-opening-editing.ts`, `use-opening-resizing.ts`     | editor |
| 76  | The furniture and stair handles are machines, each one transaction whose `replace` carries the whole edit                                                                                 | `editor/plan/furniture-handle-machine.test.ts`, `editor/plan/stair-handle-machine.test.ts`                   | the two machine files; delete `use-furniture-editing.ts`, `use-stair-editing.ts`                         | editor |
| 77  | With one element selected and Select at rest, each of its handles has a named proxy; the proxies are one tab stop, and the arrows move the focus among them without nudging the selection | `editor/plan/handle-proxy-group.test.tsx`                                                                    | `editor/plan/handle-proxy.tsx`, `editor/plan/handle-proxy-group.tsx`, `editor/plan/plan-overlay.tsx`     | editor |
| 78  | Enter on a handle proxy picks the handle up, the arrows move it, Enter sets it down as one undo step, Escape puts it back and records nothing, and each of these is announced             | `editor/plan/handle-proxy-grab.test.tsx`                                                                     | `handle-proxy.tsx`, `editor/tools/tool-host.tsx`, the handle machines of cycles 74 to 76 (announcements) | editor |
| 79  | A wall endpoint and an opening jamb can be started with the pointer and finished from the keyboard, and the reverse                                                                       | `editor/plan/handle-edit-mixed-input.test.ts`                                                                | none expected                                                                                            | editor |
| 80  | With Select active the plan has one tool pointer-move handler and one viewport handler                                                                                                    | `editor/plan/compose-pointer-handlers.test.ts` (retrofit), `editor/plan/plan-view-pointer-handlers.test.tsx` | `compose-pointer-handlers.ts`, `plan-view.tsx`, `use-plan-interaction.ts`                                | editor |
| 81  | Lint refuses a comparison against a tool id literal outside a tool entry                                                                                                                  | `tests/architecture/no-tool-id-comparisons.test.ts`                                                          | `eslint.config.js`; delete `tests/architecture/tool-id-comparisons.test.ts`                              | tests  |

- Cycles 77 and 78 are the keyboard start that #1528 requires (owner ruling 3). The proxies mount in `plan-overlay.tsx` beside the entity proxies and share no roving state with them. A held handle takes its keys from the host (cycle 43), so the proxy handles Enter only while no handle is held.
- `useElementHandles` (`editor/plan/use-element-handles.ts`) and the porch's handle buttons (`editor/plan/element-handle-proxies.tsx`, `editor/plan/handle-layer.tsx`) move in this pull request too. Each handle of `ElementEditor.handles` then carries a machine in place of `moveHandle`, the porch's buttons become the proxies of cycles 77 and 78, and the one-press arrow move of ADR-0289 goes. The porch's handle tests are retrofitted to the grab and set-down keys.
- Each handle label is a plain name for a screen reader ("Start of the wall", "Left jamb"), and the handle machines of cycles 74 to 76 announce the pick-up, the set-down with the new measure, and the put-back.

## Proposed edits to the sub-issues

The plan's pull requests match the open issues one to one, with #1521 in two parts as its text allows. These edits make the issues match the spec. They are proposals: nothing was written to GitHub.

| Issue | Edit                                                                                                                                                                                                          |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| #589  | The mapping is already in one place (`plan-pointer.ts`). Restate the scope as the recognizer, the capture, the cancel, and one threshold. Add: it lands before #1457 and #1458.                               |
| #1522 | The coverage test accepts a labeled host or held binding (candidate arrows, Space to pan, walk keys) as well as a command.                                                                                    |
| #1523 | Replace "A wall run is one transaction: Escape discards it, and finishing commits it" with owner ruling 1 (each wall is its own undo entry, Escape keeps the placed walls), and drop the dependency on #1456. |
| #1525 | Add the Porch tool's own landing as a dependency.                                                                                                                                                             |
| #1528 | Name the hand-over machines as the chosen shape. Name the focusable handle proxies (owner ruling 3) as the keyboard start in the done condition.                                                              |
| #1687 | Filed for the tool letter keys and the `F` and `R` collisions, linked from #500 (owner ruling 4).                                                                                                             |
| new   | One issue for narrowing the viewport and walk keys to the focused pane (rung 7).                                                                                                                              |

## Review focus

- Purity: a machine or a file under `session/keyboard/` that reads a DOM global, a clock, or React is a must-fix.
- One owner per key: a binding that checks whether another binding ran is a must-fix.
- The candidate arrows keep their reach: a router step that takes them away from a focused button before #1679 gives the plan its own focus stop is a must-fix.
- No behavior change hidden in a move: in PR 2 to PR 5, a retrofit test whose expected value changed needs a reason in the commit body.
- No tool wired twice: a hook that still runs for a tool whose entry has a machine is a must-fix.
- The wall run stays as ADR-0060 has it: a wall machine that sends `begin`, or a runner that joins history entries, is a must-fix.
- No tool letter: a single-letter binding that arms a tool is a must-fix in every pull request of this plan.
- The effect list stays small. A new effect type needs a line in the spec.
- A drag gives its whole change: a `replace` that carries a step since the last input, or a machine that sends `dispatch` or `transact` while its transaction is open, is a must-fix.

## Baselines

No visual baseline is expected to change. The plan overlay draws the same preview, and the tools panel keeps its look. If a story baseline moves in PR 6 to PR 11, treat it as a defect first. The one expected addition is the story of the handle proxy group in PR 11 (cycle 77), whose baseline is new.

## Records

- ADR-0283 lands with the spec and states the four owner rulings.
- `ARCHITECTURE.md` gets `session/keyboard/` in PR 2 and the tool contract in PR 6.
- `session/README.md` and `bridge/README.md` name the router in PR 2. `editor/README.md` names the host in PR 6.
- ADR-0272 and ADR-0273 get an update note in PR 9, when the hook slot goes.
- ADR-0155 gets an update note in PR 3, when the claim set goes.

## Gate

Each pull request: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build`, the journeys the pull request names, `pnpm rgb:audit`, `/clean-code-review`, and `/review`. `pnpm green:proof --commit HEAD` runs from the main thread during each blue review (ADR-0225).

## Not in this plan

- Typed length and angle entry (#1121). The router reserves its rung and the contract reserves its input.
- The tool rack, the status rail, and key hints (#500), and the live readout (#502).
- The tool letter keys of ADR-0155 and the `F` and `R` collisions (#1687, with #500).
- Joining the walls of a run into one undo step. The owner ruled against it.
- The measure tool (#430), which follows PR 8 as one registry entry.
- Transactions in the session (#1456) and the live drags (#1457, #1458).
- A setting for rebinding keys.
- Any change to direct manipulation in the 3D view.
