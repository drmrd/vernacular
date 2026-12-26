---
slug: decisions/ADR-0321-a-press-acts-on-what-a-click-there-would-hit-and-an-undo-takes-a-wall-run-back
title: 'ADR-0321: A press acts on what a click there would hit, and an undo takes a wall run back'
type: decision
tags: [selection, tools, plan-view, keyboard, undo, commands, clipboard, transforms, floors]
related:
  [
    decisions/ADR-0032-broad-then-narrow-hit-test-and-multi-select,
    decisions/ADR-0040-clipboard-and-transforms,
    decisions/ADR-0060-immediate-commit-wall-drawing,
    decisions/ADR-0120-per-layer-edit-modes,
    decisions/ADR-0136-group-move-drag-single-anchor-snap,
    decisions/ADR-0155-keyboard-and-command-model,
    decisions/ADR-0262-an-element-kind-carries-its-hit-test-its-marquee-test-and-its-label,
    decisions/ADR-0263-an-element-kind-carries-its-remove-and-its-translate-and-two-commands-apply-them,
    decisions/ADR-0282-undo-steps-record-replaced-slices-and-transactions-replace-coalescing,
    decisions/ADR-0283-a-tool-is-a-state-machine-behind-one-host-and-one-keyboard-router-owns-every-key,
  ]
sourceFiles:
  [
    docs/plans/2026-12-24-correct-selection-and-drawing-tools.md,
    editor/plan/compose-pointer-handlers.ts,
    editor/plan/plan-click-target.ts,
    editor/plan/edit-layer-scope.ts,
    editor/plan/use-plan-drag.ts,
    editor/plan/use-transaction-drag.ts,
    editor/plan/use-plan-selection.ts,
    editor/plan/use-selection-move.ts,
    editor/plan/use-underlay-move.ts,
    editor/plan/use-wall-run.ts,
    editor/plan/use-claim-backspace-while.ts,
    editor/plan/use-plan-authoring.ts,
    editor/plan/use-viewport-controls.ts,
    editor/elements/roof/use-roof-outline-tool.ts,
    editor/plan/selection-key-actions.ts,
    editor/shell/floor-switcher.tsx,
    editor/shell/inspector.tsx,
    core/commands/handlers/transform-commands.ts,
    core/clipboard/clipboard.ts,
    core/commands/history.ts,
    core/commands/dispatcher.ts,
    session/editor-session/editor-session.ts,
  ]
status: current
updated: 2026-12-25
---

# ADR-0321: A press acts on what a click there would hit, and an undo takes a wall run back

## Status

Accepted on 24 December 2026. It amends ADR-0040 (rotate, copy, and cut), ADR-0060 (undo and
Backspace during a wall run), ADR-0120 (what the edit layer holds in place), and ADR-0282 (its
decision 12 says that Backspace stays a guarded undo). The hit order of ADR-0262 and the
one-owner rule for keys of ADR-0155 stand, and this record applies them where the code did not.

## Context

A search for defects in the plan found eleven that share a pattern. Each part of the editor decided
for itself what a press, a key, or a floor meant, and some parts decided differently from the rest.

- A drag of a selected rug took every press inside the rug, also one on the table that stands on
  it. The click went nowhere, because a drag that never moved did nothing on release.
- The Walls edit layer stopped a chair from being selected, but a chair that was selected already
  could still be dragged.
- The secondary button opened the browser menu and also placed a wall corner or a chair.
- An arrow key in the list of plan entities moved the focus and the selected wall together.
- An undo during a wall run removed the wall, and the run went on from the corner of the removed
  wall. Backspace could then undo work that the run had not done, and only Redo could bring back a
  wall that Backspace had removed.
- Rotate, copy, and cut looked at the active floor only, while Delete and the arrow keys act on
  the selection wherever it stands (ADR-0263).

## Decision

### 1. Only a primary press acts

The plan's pointer chain hands a press to a tool, a drag, or the selection only when it is a primary
press. A press with another button can pan and does nothing else. On a Mac, a press with Control
held is a secondary press, because it opens the menu there.

### 2. A press takes hold of what a click there would select

A body drag of a selected element begins only when the shared hit test, narrowed to the active edit
layer, names that element at the press. If a table stands on the selected rug, the press belongs to
the table. A press on a bare part of the rug still drags the rug.

This holds for the underlay too. Every other kind comes before it in the hit order, so a selected
underlay is dragged from a place where nothing else is drawn. A press on a room or a wall over the
image acts on the room or the wall. Whoever wants to move the image after tracing over it can use
the arrow keys, or press outside the traced rooms.

Handles of the selected element stay above every body, as before. They belong to an element that is
on the active layer: under another layer they are not drawn and cannot be taken. A drag of a group
moves the members that are on the layer. The selection itself does not change with the layer, so
the handles come back with it.

The layer does not limit the keyboard. That stays as ADR-0120 left it.

### 3. A press that is released before it becomes a drag is a click

This is true on a selected element as well. The click selects, toggles with Shift, or clears, by the
same function that serves a press on an unselected element. A plain click on one member of a group
therefore selects that member alone, and a Shift-click takes it out. A press on a handle that does
not become a drag does nothing.

### 4. A control that has the focus claims its arrow keys

The nudge ignores an arrow key that a control has already used. A list or a pane divider claims
every arrow key it answers to, also at its end, where the key changes nothing. Otherwise the last
press in a list would move the plan.

### 5. A wall run is as long as its walls

The run remembers the corners it placed and the wall that each one added. Its live end is found from
the document. Take the wall that the run added last among those that are on the floor, or the first
corner of the run when no wall is left. Then go on over the corners that were placed from there and
added no wall because one lay there already.

An undo therefore takes the run back one corner, and a redo brings the corner back. When every wall
is undone, the run stands at its first corner. An undo does not reopen a run that has ended.

Backspace takes the last wall back as a step of its own. The step goes into the history like any
other change, so Undo brings the wall back and the run goes on from its end, and Redo takes the wall
away again. Backspace pressed twice takes back two walls, in two steps. After an Undo, Backspace
takes back the last wall that is left. That is a new change, so nothing is left to redo, as after
any other edit.

A corner that added no wall stored nothing, so Backspace only takes the run back over it. At the
first corner Backspace ends the run. Neither one adds a step, and the redo steps stay.

While a run is open, Backspace belongs to the run, so an element that is selected at the same time,
for example by a click in the 3D view beside the plan, stays where it is. A key that is held past the
end of the run leaves that element alone too, and only a new press deletes it. The same goes for the
corners of an outline that the Roof tool draws.

The editor session does the work for every kind of step, not only for a wall. It can take back the
newest step that still stands, and it records that as a new step. A step stands while it is in the
history and was not taken back. The new step holds the slices of the old one with before and after
exchanged, so it is as exact as an undo: the walls, the parts of a wall that was drawn over another
one, and the room records are what they were. It has no command, because no handler runs. By
ADR-0282 an undo step is the record of the slices it replaced, and that holds for this step too.

The session refuses to take back any step but the newest one that stands. The run keeps the step of
each of its walls, so Backspace can only take back a wall of the run, and it does nothing when
something else was changed since. Undo remains available then, and the plan says why Backspace did
nothing. The run has no record of its own to keep in line with the history, because the history hands
back the same step after an undo and a redo.

### 6. Enter acts once for each press

A held Enter key repeats. Every tool on the plan ignores the repeats, so one press gives one corner,
one opening, or one chair. Arrow keys and Backspace still repeat.

### 7. Space pans while it is held

Space pans when the focus is on the plan or on the control that armed the tool. It still presses any
other button. The pan ends when the key is released or the window loses the focus. The pan also
starts when a tool or an entry in the list of plan entities has already answered the press of
Space: the press does its work there, and a drag while Space stays down pans.

### 8. A rename belongs to the floor it was started for

A change of the active floor ends the rename. A name that was typed is saved on the floor for which
the rename was started, if that floor still exists and the name is not blank. Escape is the way to
drop a name.

### 9. Rotate, copy, and cut follow the selection

Rotate turns every selected wall and dimension about one center, on whichever floors they stand, in
one undo step. The command has no floor parameter. The center is that of the whole selection, so a
wall and the wall above it stay in line.

Copy and cut read the story on which the selected walls and dimensions stand. That need not be the
active one. A selection with walls or dimensions on more than one story is not copied or cut, and a
notice says why. A notice also counts the selected elements that cannot be copied, such as
furniture. A cut removes only what it copied and keeps the rest selected.

## Alternatives considered

- Reorder the pointer chain so that selection comes before the drags. A press must select or drag
  depending on what it does next, so selection would have to know about every drag. Asking the hit
  test in each drag keeps the order and gives the same result.
- Clear off-layer elements from the selection when the layer changes. This loses a selection that
  the user may want on returning to the layer.
- End the wall run on every undo. That is simple and safe, but undoing one wrong corner while
  tracing a long outline is common, and the user would have to find the last corner again.
- Let Backspace call undo, as before. The wall then leaves the history, only Redo can bring it back,
  and the next corner drops it for good. A user who presses Backspace once too often reaches for
  Undo, and Undo would take away one more wall.
- Send a command that removes the wall. Undo would work, but the wall is not all that its step
  stored. A wall over an existing one is stored in parts, and a wall that splits a room rewrites the
  room records. Removing it binds the records again from the other side, and they need not come back
  as they were.
- Drop each wall that Backspace took back from the run's memory. Undo would bring the wall back, and
  the run would go on from another corner.
- Cancel the rename when the floor changes. It loses typed text without a word. The name field of a
  room saves when the user leaves it, and this follows it.
- Copy walls of several stories at once. The clipboard format has one list of walls and no story,
  and a paste has one target floor. The result would lay the stories on top of each other. A copy
  between stories needs its own design.

## Consequences

- An underlay that is covered by rooms can no longer be dragged from inside a room, because one
  rule holds for all kinds.
- Rotate can now change floors that the plan does not show, as Delete and the arrow keys already do.
- A wall that was drawn and taken back leaves two steps in the history, and Undo goes through both.
  A run with many corrections takes more undos than it has walls.
- An undo step can now have no command. A reader of the history has to read the slices of a step and
  not its commands, as undo and redo do.
- The tool runner of ADR-0283 can use the same two calls of the session for every tool, and it needs
  no history record of its own.
- The command `floor/rotate-entities` keeps its type name, which no longer describes its scope. The
  history is not stored with a project, so no stored file is affected.
- While the focus is in the list of plan entities, the arrow keys only move the focus. A keyboard
  user has to leave the list before a nudge. A focus stop on the plan is tracked in #1679.
