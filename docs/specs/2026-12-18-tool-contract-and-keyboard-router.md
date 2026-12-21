# The tool contract and the keyboard router

Date: 2026-12-18
Status: accepted; the owner ruled on the four decisions of section 12 on 18 December 2026
Issues: #1512 (this specification), under the tool epic #691. It is written for the issues that
build from it: the gesture primitive (#589), the keyboard router (#1520, #1521), the command
registry (#1522), and the tool machines (#1523 to #1528). The measure tool (#430) is the proof at
the end.
Decision records: ADR-0283, written with this document. It builds on ADR-0050, ADR-0060, ADR-0106,
ADR-0155, ADR-0177, ADR-0243, ADR-0272, and ADR-0273.

## 1. Purpose

A tool in the plan editor is spread over several hooks today. One hook answers the pointer, a
second answers the keys, and a third draws the preview. Each hook compares the active tool id to
its own before it acts, and the plan view mounts all of them whichever tool is armed. Eleven
files listen for keys on the window or the document, and each decides for itself whether a key is
its own.

This document sets two contracts that replace that arrangement.

The first is the tool contract. A tool is a pure state machine: it takes input events and returns
its next state, the commands to run, and a preview. One host runs the machine of the active tool.
The pointer and the keyboard feed the same machine, so a tool that is started with one can be
finished with the other.

The second is the keyboard router. One listener receives every key. Bindings register in scopes
that have a fixed order, and a modal surface blocks everything beneath it. Each key has one
owner.

The round specification (`docs/specs/2026-11-14-architecture-refactor-round.md`, section 5.7)
asks for both and leaves their shape to this document. The implementation plan is
`docs/plans/2026-12-18-tool-contract-and-keyboard-router.md`.

## 2. Where the code stands today

### 2.1 Tools

The tool registry is in place (ADR-0272). A `ToolEntry` (`editor/tools/tool-entry.ts`) carries an
id, a label, a cursor, an optional chip, an optional `Options` component, and an optional
`usePointerHandlers` hook. The tools panel, the status-bar label, the plan cursor, and the tool
rail read the registry. `ActiveToolPointerHost` (`editor/plan/active-tool-pointer-host.tsx`) is
keyed by tool id and passes the hook result of the active entry to the pointer chain.

Three kinds of tool live side by side:

| Kind                      | Tools                                                                  | How it is wired                                                                                                                                       |
| ------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chain-wired built-ins     | Select, Wall, Opening, Furniture, Stair, Dimension, Calibrate          | Fixed hooks in `composePointerHandlers` (`editor/plan/compose-pointer-handlers.ts`), each gated on the tool id. Keys come from separate window hooks. |
| Hook-style registered     | Roof, Chimney, Porch, and the Porch's Add steps tool                   | `usePointerHandlers` on the entry, plus a key hook of the tool's own over `useArmedToolKeydown` (ADR-0273).                                           |
| Handle edits under Select | Wall endpoint, wall drag, opening jamb, opening move, furniture, stair | Six hooks in the chain that claim a press before the tools do.                                                                                        |

Roof and Porch draw by corners through shared files in `editor/plan/` (`outline-corners.ts`,
`use-outline-corners.ts`, `use-corner-tool-keys.ts`, `use-corner-tool-pointer.ts`, and
`use-rectangle-tool.ts`), and the Roof tool's Corners shape draws an outline by any number of
corners (ADR-0286). A tool entry sets `keepsSelection` when it works on the selected element, and
an element editor lists a tool in `secondaryTools` when a control other than a chip arms it. Add
steps is the first such tool (ADR-0287).

A selected porch also shows handles that its element editor defines (`ElementEditor.handles`,
ADR-0289). One hook, `useElementHandles` in `editor/plan/use-element-handles.ts`, serves every
kind that defines them, runs ahead of the other element drags, and sends one command for each
pointer move. It is a seventh handle edit beside the six of the table.

About forty comparisons against a tool id literal remain, in about two dozen production files.
`use-plan-authoring.ts` and `use-plan-interaction.ts` hold the most. `plan-view.tsx` mounts every
tool hook on every render.

One tool already has the target shape. `editor/plan/wall-tool.ts` is a pure function from a state
and a click to a next state and a list of commands, with a derived preview segment.
`use-wall-run.ts` wraps it for both the pointer and the keys (ADR-0243). The contract below is
that file's shape, extended to every tool.

### 2.2 Pointer gestures

The mapping from a pointer event to plan millimeters has one home, `editor/plan/plan-pointer.ts`
(`eventToWorld`, `eventToCanvas`, `PRIMARY_BUTTON`). The rest of a gesture has one home as well,
the primitive of section 7: the button guard, the drag threshold, the capture, and the cancel.
`usePlanDrag` (`editor/plan/use-plan-drag.ts`) puts it behind the handlers of the pointer chain,
so a drag hook says only what a press takes, what a move previews, and what a release commits.
The wall endpoint and wall press drags, the opening move and jamb resize, the furniture and stair
drags, the selection and underlay moves, and the marquee run on it. While one of them has a
pointer, a press of another pointer starts nothing.

Two files outside the primitive still call `setPointerCapture`: the viewport pan, which takes
another button and is not a tool gesture, and `useElementHandles`, which moves onto the machines
with the other handle edits (#1528).

### 2.3 Keys

These production files add a `keydown` or `keyup` listener to the window, the document, or the
body:

| File                                     | Keys                                                        |
| ---------------------------------------- | ----------------------------------------------------------- |
| `editor/commands/use-keybindings.ts`     | every chord of the command registry (capture and bubble)    |
| `editor/plan/keyboard-guard.ts`          | `useArmedToolKeydown`, the listener of each registered tool |
| `editor/plan/use-plan-authoring.ts`      | the keyboard twins of the placement tools and the wall run  |
| `editor/plan/use-escape-to-select.ts`    | Escape back to Select                                       |
| `editor/plan/use-selection-keyboard.ts`  | arrow nudge, copy, cut, paste                               |
| `editor/plan/use-furniture-keyboard.ts`  | `r` to rotate                                               |
| `editor/plan/use-held-alt-key.ts`        | Alt held (down and up)                                      |
| `editor/plan/use-viewport-controls.ts`   | Space held to pan (down and up), `f` to fit                 |
| `editor/plan/underlay-menu.tsx`          | Escape closes the menu                                      |
| `bridge/react/walk-camera-controls.tsx`  | the walk keys (down, up, and window blur)                   |
| `editor/design-system/use-focus-trap.ts` | Tab wrap, and holding keys back from the editor (ADR-0106)  |

Three mechanisms keep these from answering the same key:

1. The guards `ownsKeystroke`, `buttonOwnsEnter`, and `keyBelongsElsewhere` in
   `keyboard-guard.ts` read the event target. A text field owns every key. A button owns
   Enter unless it is the chip of the armed tool. `ownsKeystroke` also gives a button the arrows,
   Home, and End, but the keys that move a tool's candidate point do not ask it (section 8.5).
2. A tool that answers Escape claims it: the tool calls `claimKeystroke`, and the later listeners
   read `wasKeystrokeClaimed`. The return to Select runs in a `setTimeout(0)` task so that it reads
   the claim after every listener has run (ADR-0155).
3. While a modal surface is open, the focus trap stops a `keydown` at the body so
   that the window listeners never see it, even when the surface unmounts during the event.

ADR-0155 and `docs/specs/2026-07-06-keyboard-and-command-model.md` give the order that these
mechanisms approximate: a ladder of eight scopes. No code holds the ladder. It lives in listener
order, in the guards, and in the claims.

### 2.4 Commands and transactions

`EditorCommand` (`editor/commands/command.ts`) has an id, a label, key bindings, `isEnabled`, and
`run`. The palette and the keys read one list (ADR-0050). The list does not cover the keys of
section 2.3 outside `use-keybindings.ts`: tool keys, nudge, clipboard, fit, and rotate are not
commands.

`EditorSession` (`session/editor-session/editor-session.ts`) offers `dispatch`, `undo`, `redo`,
and the readers. It has no transaction. ADR-0177 decides that it will, and #1456 builds it. Until
then a drag in the plan dispatches one command, with the whole change, when the pointer is
released. While the press is held the plan draws a preview of its own, and no other view shows the
drag.

## 3. Goals and limits

Goals:

1. One machine per tool, fed by the pointer and by the keys.
2. One host that runs only the active tool. A pointer move runs no code of another tool.
3. One gesture primitive with one threshold rule, one capture rule, and one cancel rule.
4. One key listener, with ADR-0155's ladder as data.
5. Every key the editor answers outside a text field is a labeled binding that a list can show.
6. A new tool is one registry entry. The measure tool (#430) edits no shared file.
7. Each step of the migration ships alone and changes no behavior, except where this document
   names the change.

Limits:

- This document does not define the transaction interface. The command layer specification does,
  in its section 9. Section 4 lists the parts of it that the contract uses.
- It adds no typed length entry. That work has one home, #1121 (section 11).
- It does not design the tool rack or the status rail (#500). It says what data they read.
- It does not change direct manipulation in the 3D view.
- It adds no setting for rebinding keys. It makes the bindings data, which rebinding needs.

## 4. What this uses from the command layer

The command layer has its own specification, `docs/specs/2026-12-18-command-layer.md` (#1450,
ADR-0282, epic #686). Its section 9 defines the session's transactions, which ADR-0177 first
decided. The tool contract uses these parts:

1. The session can open a transaction with a label. One is open at a time.
2. The content of an open transaction is replaced as a whole. Each replacement gives the commands
   for the change so far, and the session applies them to the committed document. The working
   copy is therefore always the committed document with those commands applied. Every reader and
   subscriber sees the working copy.
3. Committing records one history entry, or none when nothing changed. Discarding restores the
   state from before the transaction and records nothing.
4. A group of commands can be applied as one history entry. If the session rejects one of them,
   none applies.
5. Autosave, the unsaved-changes state, and export read committed state only.
6. Another write to the session commits an open transaction first, and the session can say
   whether a transaction is still open.

A machine names none of the session's methods. It returns effects (section 5.3), and the host
reaches the session through one small port, `ToolSessionPort` (section 6.1). The adapter behind
the port is the only file of the tool contract that calls the session's transaction methods.

The session can also add single steps to an open transaction. No tool effect does that. A drag
that sent one step for each pointer move would run the handlers through every position on the
way, and the history entry would hold a command for each move. A machine also never sees the
outcome of an effect, so it could not tell that the session had refused a step, and the element
would stay behind the pointer for the rest of the drag. A replacement with the whole change gives
the document that one command on release gives today (section 2.4), and a refused replacement is
put right by the next one.

One request goes to the command layer, and it blocks no machine: a way to ask whether the newest
history entry is one that a given caller recorded. The wall tool's Backspace needs it (ADR-0155).
Today `useHistoryOwnership` infers it from scene graph identity, and the runner can keep doing so
until the session answers directly.

The wall run asks for nothing else. It opens no transaction, and nothing joins its history
entries into one (section 6.6).

## 5. The tool contract

### 5.1 The machine

```ts
// editor/tools/tool-machine.ts
export interface ToolMachine<State, Options = undefined> {
  /** The state of a tool that was just armed. */
  initial(context: ToolContext<Options>): State
  /** Pure. One input, one next state, and the effects to run in order. */
  step(state: State, input: ToolInput, context: ToolContext<Options>): ToolStep<State>
  /** Whether the tool is idle, has work in progress, or holds a press. */
  status(state: State): ToolStatus
  /** Pure. What to draw and say for this state. */
  preview(state: State, context: ToolContext<Options>): ToolPreview
  /** Whether the keys move a candidate point while the tool waits (section 6.5). */
  candidate: boolean
  /** Named actions that keys and buttons can send (section 5.6). */
  actions?: readonly ToolAction[]
  defaultOptions?: Options
}

export type ToolStatus = 'at-rest' | 'in-progress' | 'holding'

export interface ToolStep<State> {
  state: State
  effects?: readonly ToolEffect[]
}
```

A machine imports no React and reads no DOM. `step` and `preview` are pure, with one allowance:
a command creator such as `addWall` builds its element, and so its id, when it is called. That
is how `wall-tool.ts` works today.

`status` tells the host and the router how to treat the tool:

| Status        | Meaning                                                              | Escape                      |
| ------------- | -------------------------------------------------------------------- | --------------------------- |
| `at-rest`     | Nothing is in progress.                                              | Returns to Select.          |
| `in-progress` | Work is in progress and nothing is held: a wall run between corners. | Sends `cancel` to the tool. |
| `holding`     | A press is held: a drag in flight, or a keyboard grab.               | Sends `cancel` to the tool. |

### 5.2 Inputs

A machine has one input vocabulary. It follows the phases of a pointer, and the keyboard speaks
the same words, so a machine has one set of transitions.

```ts
interface InputBase {
  via: 'pointer' | 'keyboard'
  modifiers: { shift: boolean; alt: boolean; mod: boolean }
}

export type ToolInput = InputBase &
  (
    | { type: 'move'; at: Point }
    | { type: 'press'; at: Point }
    | { type: 'drag'; from: Point; at: Point }
    | { type: 'release'; at: Point; dragged: boolean }
    | { type: 'double-press'; at: Point }
    | { type: 'leave' }
    | { type: 'cancel'; cause: 'escape' | 'pointer-cancel' | 'deactivate' | 'interrupted' }
    | { type: 'action'; name: string }
    | { type: 'modifiers' }
  )
```

- Points are plan millimeters, y up, and unsnapped. The machine snaps (section 5.4), so a point
  from the keys snaps the same way as a point from the pointer.
- `move` is a pointer move with nothing held, or an arrow key that moved the candidate.
- `press` and `release` bracket a press. `dragged` says whether the press passed the drag
  threshold. A tool that acts on a click reads `release` with `dragged: false`. A tool that acts
  on press, as Roof and Chimney do, reads `press`.
- `drag` arrives for each move after the threshold, with the point of the press in `from`.
- `cancel` always ends what is in progress. The machine returns to `at-rest` and discards what
  it had open. `cause` lets it word the announcement. The cause `interrupted` says that another
  write ended the machine's transaction and the session kept the change as it stood
  (section 6.1), so the machine has nothing left to discard.
- `action` carries a name from the machine's own `actions`.
- `modifiers` arrives when a modifier key goes down or up with no other event, so a tool that
  reads Alt (the snap override) redraws at once. It replaces `use-held-alt-key.ts`.
- `via` exists for announcements and for tests. A machine does not branch its geometry on it.

Typed entry is reserved. When #1121 lands it adds one input type for a typed value. No machine
written before then needs to change, because a machine ignores an input type it does not know.

### 5.3 Effects

```ts
export type ToolEffect =
  | { type: 'dispatch'; command: Command }
  | { type: 'transact'; label: string; commands: readonly Command[] }
  | { type: 'begin'; label: string }
  | { type: 'replace'; commands: readonly Command[] }
  | { type: 'commit' }
  | { type: 'discard' }
  | { type: 'revert-own-entry' }
  | { type: 'select'; elements: readonly ElementRef[] }
  | { type: 'announce'; sentence: string; transient?: boolean }
  | { type: 'refuse'; sentence: string }
  | { type: 'arm'; tool: string }
  | { type: 'hand-over'; to: ToolMachine<unknown>; first: ToolInput }
```

- `dispatch` applies one command and records one history entry. The wall tool and every placement
  of one command use it.
- `transact` applies a group of commands as one history entry. If the session rejects one of
  them, none applies.
- `begin` opens the transaction of section 4 under a label, and `commit` and `discard` end it.
- `replace` makes its commands the whole content of the open transaction. Each time, the machine
  gives the change since the gesture began, never the step since the last input.
- A machine sends `dispatch` or `transact` only while it has no transaction open, because the
  session would commit the open transaction first.
- `Command` is the session's command type. It becomes `ProjectCommand` when the typed command map
  of the command layer lands.
- `revert-own-entry` undoes the newest history entry. The machine sends it only when
  `context.ownsNewestEntry` is true, which is the rule of ADR-0155 for Backspace in a wall run.
- `select` sets the selection. `arm` arms another registered tool, for a tool that returns to
  Select when it finishes.
- `hand-over` runs another machine inside this tool, starting with the input `first`. When that
  machine is back at rest, the outer machine resumes. The select tool uses it for handle edits
  (section 6.7).
- `announce` speaks through the live region. A `transient` sentence ends at the next pointer move.
  Every sentence, transient or not, ends when the selection on the plan changes after it was
  spoken, so that the new selection is heard (section 8.9).
- `refuse` shows the notice of ADR-0273 and speaks it. A change of selection does not end a notice.

A machine returns effects. It never runs one, so a test reads the effect list and needs no
session.

### 5.4 Context

```ts
export interface ToolContext<Options> {
  document: Project // the working copy
  sceneGraph: SceneGraph
  floorId: string
  kinds: ElementKindRegistry
  editors: ElementEditorRegistry
  selection: readonly ElementRef[]
  options: Options
  millimetersPerPixel: number
  ownsNewestEntry: boolean
}
```

The context is read-only, and it is the only way a machine sees the editor. Snapping and hit
testing are pure functions over the scene graph, and the machine calls them with the context. A
radius given in pixels, such as the snap radius, converts with `millimetersPerPixel`.

### 5.5 Preview

`preview` returns data that the plan overlay draws:

```ts
export interface ToolPreview {
  shapes?: readonly PreviewShape[] // polylines and polygons, each normal or refused
  candidate?: Point // the marker of the candidate point
  snap?: SnapMark
  readouts?: readonly PreviewReadout[] // a length or an angle, with its anchor
  cursor?: ToolCursor // overrides the entry's cursor for this state
}
```

Geometry that is placed shows through the working copy like any other element. Geometry that is
not placed yet shows through the preview. A wall being aimed is a preview shape, and it becomes a
wall when its command is dispatched.

The readouts are the data that the live length and angle display (#502) reads. When the plan
drawing model (#690) lands, `PreviewShape` becomes the core `PlanPrimitive`. The shapes here are
a subset of it, so that change is a rename.

### 5.6 Actions and options

```ts
export interface ToolAction {
  name: string
  label: string
  keybindings: readonly string[]
  when: 'always' | 'in-progress'
}
```

An action is a named input with a label. The host registers each action's keys with the router
while the tool is armed, and lists the action in the command palette for the same time. This
keeps the rule of ADR-0050: a key runs nothing that the palette cannot run. Step back in a wall
run (Backspace), rotate the piece in the furniture tool (`r`), and "Cover this story" in the
roof tool are actions.

The `Options` component of an entry receives `{ options, setOptions, send }`. `send(name)` sends
an action, so a button in the options strip and a key reach the machine through the same input,
and the options component no longer needs the feedback context to report a result. The
host keeps each tool's options while the editor is open.

### 5.7 The entry

`ToolEntry` gains `machine?: ToolMachine`. An entry carries a machine or `usePointerHandlers`,
never both, and a test of the built-in registry checks that. When the last hook-style tool has
moved (#1525), `usePointerHandlers` is removed from the type.

## 6. The runner and the host

### 6.1 The runner

```ts
// editor/tools/tool-runner.ts
export function createToolRunner<S, O>(
  machine: ToolMachine<S, O>,
  port: ToolSessionPort,
  read: () => ToolContext<O>,
): ToolRunner

export interface ToolRunner {
  send(input: ToolInput): void
  status(): ToolStatus
  preview(): ToolPreview
  subscribe(listener: () => void): () => void
  dispose(): void
}
```

The runner holds the machine's state. `send` calls `step`, runs the effects in order through the
port, stores the next state, and notifies. It imports no React, so a test can send a pointer
press, a keyboard nudge, and a keyboard release in three lines and read the session afterward.
The tests for "started with the pointer, finished from the keyboard" are written at this level.

`ToolSessionPort` is the runner's whole view of the editor. It has one call for each of
`dispatch`, `transact`, `begin`, `replace`, `commit`, and `discard`, and it can say whether the
transaction the runner opened is still open. It also carries the undo of the run's own newest
entry, the selection, the announcer, and arming. The production adapter wraps `EditorSession` and
the bridge stores. Its `begin` calls `beginTransaction` and keeps the handle, and `replace`,
`commit`, and `discard` go to that handle. Tests use a recording double.

Another write can end a machine's transaction before the gesture does: an undo, or a command run
from the palette. The session then commits the transaction as it stood (command layer
specification, section 9.4). The runner asks the port before each step of a machine that has a
transaction open. If the transaction is gone, the runner sends `cancel` with cause `interrupted`
in place of the input, and the host ignores the rest of that pointer gesture. A machine therefore
never replaces or commits a transaction that has ended, and one gesture never opens a second.

The runner also keeps the record of which history entries the run made, and it answers
`ownsNewestEntry` from that record.

### 6.2 The host

`ToolHost` (`editor/tools/tool-host.tsx`) is the React component that replaces
`ActiveToolPointerHost`. It is keyed by tool id, so only the machine of the active tool exists.
It does four things:

1. creates the runner for the active entry's machine;
2. feeds it from the gesture primitive (section 7) and from the router (section 8);
3. publishes the preview and the announcements through `ToolFeedbackContext`, which becomes the
   host's output channel and stops being something a tool writes to. The context keeps its rule
   for when a sentence ends (section 5.3);
4. renders the entry's `Options` with `send`.

### 6.3 Lifecycle

1. The tool is armed. The host mounts, calls `initial`, and registers the tool's bindings with
   the router.
2. The tool runs. Inputs arrive and the status moves among the three values.
3. The tool is disarmed: another tool is armed, the floor changes, or the plan unmounts. The host
   sends
   `cancel` with cause `deactivate`, then discards any transaction the machine left open, then
   removes the bindings. A machine decides what `deactivate` keeps. The wall tool keeps its
   placed walls, as it does today when the tool or the floor changes.

A modal surface that opens while a press is held is a cancel as well. The router releases the
held keys (section 8.7), and the host sends `cancel` with cause `pointer-cancel`.

### 6.4 Pointer flow

```
pointer event on the plan
  -> gesture primitive: button guard, threshold, capture, mapping to millimeters
  -> ToolInput (move, press, drag, release, double-press, leave, cancel)
  -> runner.send -> machine.step -> effects -> session port
  -> preview -> plan overlay
```

Viewport controls stay ahead of the tool, as today. A pan in progress and a wheel zoom never
reach the machine.

### 6.5 Keyboard flow

The host turns keys into the same inputs. A tool gets its keyboard path from these rules without
writing one.

- For a machine with `candidate: true` the host keeps a candidate point. A pointer move sets it. An
  arrow key moves it one step (`CANDIDATE_STEP_MM`) and sends `move`. Where the focus has to be
  for that is in section 8.5. It is wider today than it will be once the plan is a focus stop.
- Enter with nothing held sends `press` at the candidate. If the status is then `holding`,
  the host stops there: the tool has been grabbed from the keyboard. Otherwise it sends
  `release` with `dragged: false`. The two inputs together are a click.
- While the status is `holding`, however the press began, an arrow key sends `drag` to the
  moved point, Enter sends `release` with `dragged: true`, and Escape sends `cancel`.
- A pointer drag can finish from the keys. An arrow key during a pointer drag adds an offset that
  stays on every later pointer point until the gesture ends, so the next pointer move does not
  undo the nudge. Enter during a pointer drag sends `release` at once, and the host ignores the
  rest of that pointer gesture.
- A keyboard grab can finish with the pointer. After the grab, a pointer move sends `drag`, and
  a click sends `release` at the clicked point.
- Escape while the status is `in-progress` or `holding` sends `cancel`. At rest the key is
  not the tool's, and the router's ladder moves on (section 8.6).
- A held modifier rides on the input and is never a binding of its own. Enter with Alt held is
  the same press with `modifiers.alt` set, so a tool that reads Alt on a press gets it from the
  keys as it does from the pointer. Alt stays the snap bypass of every tool that has one: the
  wall tools today, and the Chimney tool with Alt and Alt+Enter (ADR-0288). The check moves
  into the machine, which reads `modifiers` and nothing else.

The arrow steps are today's: the candidate step, and the two steps of the selection nudge for a
held move. The step back, the rotation, and any other key of a tool are actions (section 5.6).

### 6.6 How a tool commits work

The rule: a transaction lasts one held gesture or one compound action. It does not stay open
while the tool waits at rest for the user, because autosave and export do not see an open
transaction.

| Tool                                | Unit of work       | History                                                                                                                       |
| ----------------------------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| Opening, furniture, stair placement | one placement      | One `dispatch` on the click. Escape before the click records nothing.                                                         |
| Roof, Chimney, Porch                | one placed element | One `dispatch` on the last press. The first corner of a roof is machine state and records nothing.                            |
| Dimension, Calibrate, Measure       | two points         | One `dispatch` at the second point. Measure records nothing.                                                                  |
| Select: click and marquee           | a selection        | `select` only.                                                                                                                |
| Select: move                        | one drag           | `begin` when the press becomes a drag, `replace` with the whole move on each input, `commit` on release, `discard` on cancel. |
| Handle edits                        | one drag           | The same as a move.                                                                                                           |
| Wall                                | one wall           | One `dispatch` when the end corner of the wall is placed (ADR-0060). A run opens no transaction.                              |

A placement that needs more than one command returns them in one `transact`, so it is still one
entry.

During a drag the machine gives the whole change each time. A pointer move and an arrow nudge
both produce a `replace` with the total so far, which is why a move started with the pointer and
nudged with the arrows is one undo step with one command in it. The working copy already shows
the drag, so a machine keeps its starting values in its state: the point of the press, and where
the elements were when the gesture began.

A wall run is not a unit of work in the history (owner ruling 1, section 12). Each wall is
committed as its own undo entry when its end corner is placed, as ADR-0060 decided. Autosave sees
every wall, and a crash during a run loses no placed wall. After a run, each undo removes one
wall, so a room of six walls takes six. During a run:

- Escape ends the run and keeps the walls already placed;
- Backspace steps one wall back with `revert-own-entry`, and only while the newest history entry
  is still the run's own;
- putting the tool away or changing the active floor ends the run and keeps its walls.

ADR-0282 records the same rule for the command layer.

### 6.7 Handle edits

The six handle edits of section 2.1 become small machines that the select tool hands over to.
The handles that an element editor defines (`useElementHandles`, ADR-0289) move the same way, and
the handle's `moveHandle` function gives way to its machine.
Each element kind's editor entry (ADR-0264) carries the machines for its handles. The select
machine hit tests a press, and when it lands on a handle it returns a `hand-over` effect with
the handle's machine and the press. The runner runs that machine until it is back at rest, and
then the select machine resumes. Select stays the armed tool the whole time, so the label and
the chip do not change during a handle edit.

The alternative was to make every handle a state of one select machine. That machine would then
name every kind, and a new kind would have to edit it. The hand-over keeps the rule that a kind
is added by registration.

### 6.8 Starting a handle edit from the keyboard

Today the only handles with keys are those of a selected porch (ADR-0289). Each is a button and a
tab stop, and an arrow key moves it 100 mm at once. Each press is one undo step, and a key held
down is one step. No handle is
picked up and set down, and the handles of a wall endpoint and an opening jamb have no keys. This
section describes the model that #1528 builds in its place. It requires the pick-up for a wall
endpoint and an opening jamb, and every handle that has a machine gets it in the same way,
through a focusable proxy (owner ruling 3, section 12). The porch's buttons then become these
proxies, and the one-press arrow move goes.

While the select tool is at rest with one element selected, each handle of that element has a
proxy in the plan overlay. A handle proxy is built like an entity proxy
(`editor/plan/entity-proxy.tsx`): a focusable element placed at the handle, with a name such as
"Start of the wall" or "Left jamb". It is not a native button, so the target rules of section 8.5
leave its keys to the router. The handle's entry on the element editor supplies what the proxy
needs: an id, a label, the point of the handle, and the machine.

The proxies of one element form a group with one tab stop, which follows the list of plan
entities. While no handle is held, the arrows move the focus from handle to handle. The group
stops those presses, so they do not also nudge the selection.

The keys of a proxy:

- Enter picks the handle up. The proxy sends `press` at the point of the handle with
  `via: 'keyboard'`. The select machine hit tests that press as it would a pointer press and
  hands over. The handle machine opens its transaction and reports `holding`.
- While the handle is held, the rules of section 6.5 apply and the proxy handles no key itself.
  An arrow sends `drag`. Enter sends `release`, and the edit commits as one undo step. Escape
  sends `cancel`, which discards the transaction and puts the handle back.
- The focus stays on the proxy, and the proxy follows the handle.
- The handle machine announces the pick-up, the set-down with the new measure, and the put-back.

A handle picked up from the keys can be set down with the pointer. A handle dragged with the
pointer can be nudged with the arrows and set down with Enter. Both follow from section 6.5.

The proxies show only while one element is selected and the select tool is at rest or holds one
of that element's handles. With several elements selected the arrows nudge the selection, as
today.

## 7. The gesture primitive

The primitive (#589) has two parts.

- `editor/plan/plan-gesture.ts` is a pure recognizer. It takes pointer facts (phase, pointer id,
  button, pointer type, canvas position, plan position) and returns the inputs of section 5.2.
- `editor/plan/use-plan-gesture.ts` wires it to the DOM: it maps events through
  `plan-pointer.ts`, and it captures and releases the pointer.

Its rules:

1. Only the primary button starts a press. A second pointer that goes down during a press is
   ignored.
2. A press becomes a drag when it has moved at least the threshold from where it went down,
   measured in canvas CSS pixels: 4 for a mouse, 10 for touch and pen. Once a press is a drag it
   stays one.
3. The pointer is captured when the press becomes a drag, and released on release or cancel. A
   press that leaves the canvas before it is a drag is captured there, so its release arrives.
4. `pointercancel` and a lost capture both become `cancel` with cause `pointer-cancel`.
5. A release can be lost. A move with no button down ends the press, and a new press by the
   pointer that is still held cancels the old press before the new one is routed. Both cancel
   with no command.
6. The browser's double-click event sends `double-press`. This input arrives with the tool
   machines (section 10.1, step 5).

Rule 2 changed the marquee, which used 50 plan millimeters, and the drags that had no threshold.
A threshold in screen pixels is the usual practice, because the hand moves over the screen. The 50
millimeter figure equaled half a pixel with the plan zoomed far out and fifty pixels with it
zoomed far in.

The recognizer's inputs carry the names of the tool contract's inputs. The modifiers and `via` of
section 5.2 join them with the machines. A drag hook on the primitive already speaks most of the
language of a future machine. For that reason the primitive comes first in the order of section 10.

## 8. The keyboard router

### 8.1 Where it lives

The router has a pure part and an attachment.

- `session/keyboard/` holds the pure part: the keystroke grammar (moved from
  `editor/commands/keybinding.ts`, which re-exports it), the layer stack, the rungs, and
  resolution. Its input is a plain record of a key event. It uses no DOM, and the session layer
  already forbids one.
- `bridge/react/` holds the attachment: the provider, the hooks that register bindings, the
  code that reads the event target, and the only `keydown` and `keyup` listeners on the window.

The split follows from the layers. The walk camera in `bridge/` has keys, and `bridge/` cannot
import `editor/`, so the router cannot live in `editor/`. Section 12 names the placements that
were not taken (owner ruling 2).

### 8.2 Layers and rungs

The router keeps a stack of layers. A layer is one surface that takes keys:

- the base layer is the editor;
- a menu or popover pushes a pass-through layer. Its bindings are asked first, and a key it
  does not bind falls to the layer beneath;
- a modal surface pushes a blocking layer. Nothing beneath it is asked.

Inside a layer, bindings sit on rungs, and the rungs are the ladder of ADR-0155, from the
top:

| Rung | Name           | Who registers there                                                               |
| ---- | -------------- | --------------------------------------------------------------------------------- |
| 1    | `text-entry`   | A focused field. It owns its keys, and only what the field registers acts.        |
| 2    | `entry-buffer` | Reserved for typed entry (#1121). Empty until then.                               |
| 3    | `gesture`      | The host, while the tool's status is `in-progress` or `holding`.                  |
| 4    | `panel`        | A focused panel's own keys.                                                       |
| 5    | `selection`    | Nudge, clipboard, delete, and the verbs of the selection.                         |
| 6    | `tool`         | The host, while the tool is at rest: the candidate keys and the `always` actions. |
| 7    | `pane`         | Keys that depend on the focused pane: the walk keys, and later the tool letters.  |
| 8    | `global`       | The chords of the command registry, and the frame.                                |

ADR-0155 has the ladder and no layers. The layer stack is what this document adds to it. It
states in one place what the focus trap and the menu listeners do separately today.

### 8.3 Bindings

```ts
export interface KeyBinding {
  id: string // stable: 'history.undo', 'tool.draw-wall.step-back'
  label: string // for the palette, the cheat sheet, and conflict reports
  keys: readonly string[] // the grammar of EditorCommand.keybindings
  rung: KeyRung
  when?: () => boolean
  run(input: KeyInput): void
  preventDefault?: boolean // default true
  repeat?: boolean // default false: a held key runs once
  held?: { release(): void } // section 8.7
}
```

Every binding has an id and a label, whoever registers it: a command, a tool action, a host key
such as "move the candidate left", or a held control such as "pan while Space is held". That
makes goal 5 checkable. A test lists the router's bindings and compares them to the palette.

### 8.4 Resolution

For one `keydown`:

1. Record. In the capture phase on the window, the attachment builds a `KeyInput`: the key,
   the modifiers, whether it repeats, and the facts about the target (section 8.5). A key that
   belongs to a text composition is never routed (ADR-0155, the input method update).
2. Resolve. The router walks the layers from the top, and in each layer the rungs from the
   top. The first binding whose keys match and whose `when` is true owns the key. A blocking
   layer ends the walk.
3. Prevent. If a binding owns the key and asks for it, the attachment prevents the default
   now. A chord that a blocked layer binds also has its default prevented, and it does not run.
   That is today's rule: a save chord pressed inside a dialog does not open the browser's save
   box.
4. Run. The owner runs when the event reaches the window in the bubble phase. If a handler
   on the way stopped the event, or prevented the default of an Enter or Space press that the
   router had not prevented itself, the owner does not run. That keeps the entity proxy rule: a
   press that selects an entity does not also place a corner.

The owner is chosen in step 2 against the stack as it was at that instant. A dialog that closes
during the event cannot let its key through to the editor. The focus trap guards against that
race with an in-flight record today, and it no longer needs to.

One key has one owner. Nothing runs twice, and nothing falls through after a binding ran. The
claim set and the `setTimeout(0)` of section 2.3 go away.

### 8.5 Text fields and buttons

The attachment computes the target facts with today's guards, moved from `keyboard-guard.ts`:

- a text field, a select, or an editable region owns every key. Only bindings on the
  `text-entry` rung are asked: what the field registers itself, such as Enter to commit;
- a focused radio or checkbox input counts as a text field, with one exception. For the keys of the
  Roof and Chimney tools it owns only the arrows, Home, End, and Space. Enter, Escape, Backspace,
  and the rest reach the tool, so a user who has just chosen a shape in the options of the Roof
  tool can go on drawing;
- a focused button owns the arrows, Home, and End, except against the candidate keys;
- a focused button owns Enter, unless it is the chip of the armed tool;
- a focused button owns Space and `f` against the two viewport keys. Holding Space to pan and
  pressing `f` to fit the plan both do nothing while a button has the focus, as today
  (`isEditableTarget` in `editor/plan/use-viewport-controls.ts`).

The candidate keys are the arrows that move the candidate point of section 6.5. The host registers
them on the `tool` rung while the tool is at rest and on the `gesture` rung while work is in
progress, and the button gives way to them on both. No drawing tool gives its arrows up to a plain
button today: the built-in tools check only for a text field, and the registered tools use
`keyBelongsElsewhere`, which leaves a button nothing but Enter. The command chords, the selection
keys, the return to Select, and the Enter, Backspace, and Escape of a wall run do ask
`ownsKeystroke`, and for them a button owns its arrows.

The button gives way for the sake of people who draw without a pointer. The plan takes no focus of
its own, and an arrow on a tool chip moves to the next chip. On an empty floor that leaves a plain
button as the only sound place from which the keyboard can move the candidate. A router that gave
every button its arrows would take that away and leave no sound way to draw there from the
keyboard.

`KeyBinding` (section 8.3) has no field for this rule, for the viewport keys, or for the radio and
checkbox rule. The pull request that moves the tool keys (step 3 of section 10.1) adds what
resolution needs to tell these bindings apart.

Issue #1679 makes the plan a focus stop, and in the same change a focused button owns its arrows
against the candidate keys too. From then on the candidate moves only while the plan itself has
the focus. An arrow on a button or on the resize handle of a pane moves no candidate, whichever
tool is armed. The same change carries the owner's decision on #910: with a drawing tool active,
an arrow key on a focused plan entity does neither of the two things it does today. It does not
move the focus to another entity, and it does not move the candidate. Until #1679 lands, it still
does both.

A binding can later declare that it also runs in a text field. A save chord is the likely
first case. This document does not change which keys do, and the first router step keeps today's
reach for every key.

### 8.6 Escape

Escape resolves like any key. Its ladder is the order of the bindings that claim it:

1. a modal surface closes;
2. a text field reverts or blurs, by its own registration;
3. an open menu closes;
4. a non-empty entry buffer clears (#1121);
5. a tool that is `holding` or `in-progress` receives `cancel` and stays armed;
6. with the Select tool at rest and a selection, the selection clears;
7. with any other tool at rest, Select is armed.

This is the ladder ADR-0155 describes after its updates, and one press does one of these. The
first Escape in a wall run ends the run and keeps its walls, and the second returns to Select.

### 8.7 Modifiers and held keys

- In a chord, `Mod` is Command on macOS and Control on other systems, as `eventToKeystroke` has
  it now. The chord audit (#498) gives the chords that browsers reserve.
- The attachment tracks Shift, Alt, and Mod and gives their state to the host, and the host sends
  `modifiers` to the machine. A tool does not listen for a modifier itself.
- Space to pan and the walk keys act while a key is down. Such a held binding gets `run` on the
  way down and `release` on the way up. The router also releases every held binding when the
  window loses focus and when a blocking layer opens, so a pan or a walk cannot stick.
- A held key repeats only for a binding that asks for it. The arrows ask.

### 8.8 Conflicts

- Two bindings with the same keystroke on the same rung of the same layer, both able to be live
  at once, are an error at registration. The registration throws, as the tool registry does for
  a duplicate id.
- A binding on a higher rung may shadow one beneath it. That is the purpose of the ladder. The
  router can list every shadowed pair, and a test pins that list, so a new shadow is a reviewed
  change instead of an accident.
- The same list will serve the cheat sheet, and the conflict display that the design
  specification promises for customized keys (section 7.8 there).

### 8.9 Accessibility

- Text entry comes first. A person typing in a field never triggers a tool.
- A key that is one letter with no modifier is a known barrier for speech input (WCAG 2.1.4).
  Each such key is now a binding with an id, and turning one off or remapping it needs exactly
  that. The setting itself is later work.
- No binding takes Tab or Shift+Tab until the question of mid-gesture Tab with a screen reader
  (#497) is answered. Registration refuses it.
- Every tool has a keyboard path, because the host supplies it (section 6.5), and the tool's
  actions are in the palette.
- A machine's `announce` and `refuse` effects go to the live region through the host. A tool
  cannot forget to speak, and it cannot speak twice.
- A tool's sentence gives way to the selection. A person who works from the keyboard never moves
  the pointer, so "Porch placed" would otherwise hide the name of the next element they select. The
  selection that a placement makes arrives together with its sentence and does not end it. The host
  applies this rule for every tool, and no machine handles it.
- A modal surface owns the keyboard while it is open, as a screen reader user expects from a
  dialog.

## 9. Commands and key bindings

The command registry stays the list behind the palette and the keys (ADR-0050). It grows until
it covers every binding (#1522):

| Group          | Entries                                                  | Source                                      |
| -------------- | -------------------------------------------------------- | ------------------------------------------- |
| Tool selection | one "select this tool" command per registered tool       | generated from the tool registry            |
| Tool actions   | the actions of the armed tool                            | the machine's `actions`                     |
| View           | fit to content                                           | moved from `use-viewport-controls.ts`       |
| Selection      | nudge in four directions and two steps, copy, cut, paste | moved from `use-selection-keyboard.ts`      |
| Piece          | rotate the armed or selected piece                       | moved from `use-furniture-keyboard.ts`      |
| Floors         | add, remove, and switch                                  | new commands over the present floor actions |

`EditorCommand` gains a `rung`, with `global` as the default. A command's bindings register with
the router from the registry, so a key and a palette row cannot drift apart. The generated tool
commands are why a tool registered in a test registry gets its command with no edit to a shared
file.

The tool commands have no key in this work (owner ruling 4, section 12). A tool is armed from the
palette, the tools panel, or the tool rail, as today. The letters that ADR-0155 reserves arrive
with the tool rack (#500), the surface that shows them, in #1687. That
issue also settles the two reserved letters that are in use: `F` is fit to content, and `R`
rotates.

The router fixes one thing about the letters ahead of that issue. A tool letter registers on the
`pane` rung, where ADR-0155 places it, beneath the `gesture`, `selection`, and `tool` rungs. A key
of the armed tool or of the selection therefore wins over a tool letter on the same key. `R` and
`Shift+R` are the case in hand. They turn a chimney stack that is being placed or is selected
(ADR-0288), and `r` rotates the piece of the furniture tool. The first two are an action of the
armed tool and a verb of the selection, on rungs 6 and 5, and no letter that arms a tool can take
them. Each pair of a tool letter and a key that shadows it will appear in the pinned list of
section 8.8, so the follow-up issue reviews every such pair when it adds the letters.

Host keys and held controls (the candidate arrows, Space to pan, the walk keys) are labeled
bindings and are not palette commands, because running one from a list means nothing. The
coverage test of #1522 accepts a binding that is either a command or a labeled host or held
binding, and the plan proposes that wording for the issue.

## 10. Migration

### 10.1 Order

Each step is one pull request unless noted, and each matches one open issue.

| Step | Issue | What lands                                                                              | Needs         |
| ---- | ----- | --------------------------------------------------------------------------------------- | ------------- |
| 1    | #589  | The gesture primitive. The drag hooks and the marquee move onto it.                     | nothing       |
| 2    | #1520 | The router, the modal layer, the text-entry rung. The command chords move onto it.      | nothing       |
| 3    | #1521 | Every other window listener moves. Two pull requests: the plan, then viewport and walk. | step 2        |
| 4    | #1522 | The command registry covers every binding.                                              | step 3        |
| 5    | #1523 | The contract, the runner, the host. The wall tool is the first machine.                 | steps 1 and 3 |
| 6    | #1524 | Opening, furniture, and stair placement machines.                                       | step 5        |
| 7    | #1526 | Dimension and calibration machines. Can run beside step 6.                              | step 5        |
| 8    | #1525 | Roof, Chimney, and Porch move from the hook slot. The slot is removed.                  | step 6        |
| 9    | #1527 | The select machine: click, marquee, move.                                               | step 6, #1458 |
| 10   | #1528 | Handle edits. The pointer chain shrinks to the host and the viewport.                   | steps 7 to 9  |
| 11   | #430  | The measure tool, as one entry.                                                         | step 7        |

Steps 1 and 2 do not depend on each other and can run in parallel. Step 1 also serves the live
drags of the command layer (#1457, #1458), which need one cancel rule before a drag can discard.

The plan's own focus stop (#1679) is a separate change outside this order. It is the one step that
narrows where the candidate keys work (section 8.5), and it has to add the focus stop and give
buttons and plan entities their new rules together. Nothing in the table waits for it. If it lands
before step 3, the candidate keys move onto the router with the narrower rule. If it lands later,
they move with the rule of today, and #1679 changes the target facts of the router.

### 10.2 Living together

During the migration three kinds of tool coexist: chain-wired built-ins, hook-style entries, and
machine entries. The pointer chain keeps its present order, and the host takes the slot that
`ActiveToolPointerHost` has now. A tool leaves the chain in the same pull request in which its
machine arrives, so no tool is ever wired twice.

The router coexists the same way. After step 2 the remaining window listeners still run, behind
their present guards, and each one that moves in step 3 deletes its listener in the same commit
series.

### 10.3 What holds the result

- From step 3, a lint rule forbids `addEventListener` for `keydown` or `keyup` on the window,
  the document, or the body outside the router's attachment. The focus trap keeps its listener
  on its own container for the Tab wrap.
- From step 8, a registry test checks that every entry in the built-in registry has a machine.
- From step 10, a lint rule forbids a comparison against a tool id literal outside a tool entry.
- Also from step 10, a test counts the handlers: with Select active, the plan has one pointer
  move handler for the tool and one for the viewport.

### 10.4 What stays the same

No key changes what it does in steps 2 to 4. That includes an arrow pressed while a plain button has
the focus, which moves the candidate until #1679 lands. A test of that press for the Roof tool and
the Porch tool guards the router steps. The viewport and walk keys keep today's reach.
Narrowing them to the focused pane, which rung 7 allows, is later work with its own issue. The
pointer behavior of each tool is pinned by its present tests and journeys before its machine
replaces its hooks. The named changes are the drag threshold and the cancel of section 7, which
every drag on the primitive now has. The wall run keeps
the history it has today (section 6.6), and the keyboard start of a handle edit (section 6.8) is
an addition.

## 11. Boundaries

- Typed length has its home in #1121, and this document opens no second one. It reserves rung 2
  and one future input type, so that a typed value will reach the same machine as a click.
- The tool rack and the status rail (#500) own the layout, the look, and the key hints. This
  work gives them data: the tool registry, the status of the active tool, the readouts of the
  preview, and the labeled binding list. The tools panel keeps its present look through every
  step here. The tool letters arrive with the rack (section 9).
- The measure tool (#430) is not part of this work. It is the check that goal 6 holds.
- Direct manipulation in the 3D view stays as it is. The view's keys move onto the router, and
  nothing else in it changes.
- Rebinding keys is later work over the binding list: the setting, its storage, and its
  conflict display.

## 12. Owner rulings

Best practice settles most of this design. Four choices were the owner's, and the owner ruled on
them on 18 December 2026. Each ruling is below with the options that were not taken.

### Ruling 1: each wall of a run is its own undo entry

A wall is committed when its end corner is placed, as ADR-0060 decided, and a run opens no
transaction. Autosave sees each wall. After a run, undo removes one wall for each step, so a room
of six walls takes six. Escape ends the run and keeps its walls, and Backspace steps one wall back
during the run. Section 6.6 has the rule. ADR-0060 stands unchanged, and #1523 does not depend on
#1456 for the run.

Not taken:

- One transaction for the run, with Escape discarding the whole run. This was the wording of
  #1523. A slip on Escape would delete every wall of the run with no redo, and autosave would not
  see the run until it ended.
- One transaction for the run, with Escape keeping the placed walls. Autosave and export would
  still not see the run until it ended, and a run can last minutes.
- Committing each wall and joining the run into one undo entry when it ends. It would need a
  history operation from the command layer that only the wall tool uses.

### Ruling 2: the pure router in `session/`, the attachment in `bridge/`

The pure part is in `session/keyboard/` and the React attachment is in `bridge/react/`
(section 8.1). The session layer's lint rules keep the pure part free of the DOM and React, and
the settings service, which will store rebound keys, is in the same layer.

Not taken:

- All of it in `bridge/`. One folder, with the selection and clipboard stores beside it. Purity
  would then be a convention.
- In `editor/`, with a port for the walk camera. The walk camera cannot import `editor/`, so its
  keys would arrive through an indirection that exists only for it.

### Ruling 3: a handle edit starts from the keyboard at a focusable handle proxy

The handles of the selected element are focusable proxies. Enter picks a handle up, the arrows
move it, Enter sets it down, and Escape puts it back (section 6.8). It is the usual pattern for
drag and drop from the keyboard, and the host's grab rules are all it needs.

Not taken:

- A palette command for each handle ("Move the start of this wall") that grabs it.
- No keyboard start, with the inspector's fields as the only keyboard path and a changed done
  condition for #1528.

### Ruling 4: the tool letters arrive with the tool rack

The tool commands exist from #1522 and have no key. The letters of ADR-0155 arrive with the tool
rack (#500) in #1687, which also settles `F` (fit to content today) and
`R` (rotate today). Section 9 has the rule that a tool's own key and a selection's key outrank a
tool letter. Step 4 of the migration then changes no key.

Not taken: giving the tools their letters with the command registry (#1522) and moving fit and
rotate to other keys in the same change.

## 13. Tests

| Level         | What it holds                                                                                                                                    |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Machine       | Each transition, as a table of state, input, next state, and effects. No DOM and no session.                                                     |
| Runner        | Effect order, the transaction calls, a transaction that another write ended, and mixed pointer and keyboard sequences, against a recording port. |
| Recognizer    | Thresholds by pointer type, the button guard, cancel, and the second pointer.                                                                    |
| Router (pure) | Rung order, blocking and pass-through layers, held keys, repeats, conflicts, the Tab refusal.                                                    |
| Attachment    | Target facts, composition keys, prevent-default at capture, and the run at bubble, with real DOM events.                                         |
| Host          | A registered test tool gets pointer input, keys, palette actions, and options with no edit to a shared file.                                     |
| Journeys      | The present wall, placement, selection, and modal journeys pass unchanged, except for the drag threshold.                                        |

Before a listener or a hook moves, a characterization test pins what it does now. The plan puts
that test in the same cycle as the move.

## 14. What done means

| Condition                                                                              | Where it is met      |
| -------------------------------------------------------------------------------------- | -------------------- |
| A tool started with the pointer can be finished from the keyboard, and the reverse     | sections 5.2 and 6.5 |
| No `keydown` listener on the window outside the router                                 | section 10.3         |
| A modal dialog blocks every global key binding                                         | sections 8.2 and 8.4 |
| A bound letter typed in a text field does not run                                      | section 8.5          |
| Every key the editor answers outside a text field has a registry entry                 | section 9            |
| With another tool active, no wall tool code runs on a pointer move                     | section 6.2          |
| A move started with the pointer and nudged with the arrows is one undo step            | sections 6.5 and 6.6 |
| A handle edit can start with the pointer and finish from the keyboard, and the reverse | sections 6.7 and 6.8 |
| Adding the measure tool edits no shared file                                           | sections 5.7 and 9   |

## 15. Changes to earlier records

This document edits no earlier specification. ADR-0283 records how it moves three earlier
decisions:

- ADR-0272: the entry gains a machine, and the `usePointerHandlers` slot retires when the
  last hook-style tool has moved.
- ADR-0273: the feedback context becomes the host's output. A tool no longer owns a key
  listener, as that record said would happen when this router landed. Its rule that a change of
  selection ends a tool's sentence stays, and the host applies it.
- ADR-0155: the ladder is unchanged. The layer stack is added above it, and the claim set
  and the deferred return to Select are replaced by single resolution.

ADR-0060 stands unchanged: a wall commits when it is placed, and a run opens no transaction. The
line of #1523 that reads "a wall run is one transaction" is replaced by the rule of section 6.6.

## 16. References

- `docs/specs/2026-11-14-architecture-refactor-round.md`, sections 5.3 and 5.7.
- `docs/specs/2026-07-06-keyboard-and-command-model.md`, section 2.
- `docs/specs/2026-06-01-vernacular-design.md`, sections 7.8 and 7.9.
- `docs/specs/2026-12-07-element-descriptors-and-scene-view.md`, the `tool?` paragraph and
  decision 5.
- `docs/specs/2026-12-18-command-layer.md`, sections 9 and 13.
- `docs/plans/2026-12-17-tool-registry.md`.
- ADR-0050, ADR-0055, ADR-0060, ADR-0106, ADR-0115, ADR-0155, ADR-0177, ADR-0243, ADR-0264,
  ADR-0272, ADR-0273, ADR-0282, ADR-0288.
- Issues #430, #497, #498, #500, #502, #589, #690, #691, #910, #1121, #1450, #1456 to #1458, #1512,
  #1520 to #1528, #1679.
