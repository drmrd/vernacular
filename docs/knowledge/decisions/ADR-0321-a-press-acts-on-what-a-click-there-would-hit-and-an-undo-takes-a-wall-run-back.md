---
slug: decisions/ADR-0321-a-press-acts-on-what-a-click-there-would-hit-and-an-undo-takes-a-wall-run-back
title: 'ADR-0321: A press acts on what a click there would hit, and an undo takes a wall run back'
type: decision
tags: [selection, tools, plan-view, keyboard, undo, clipboard, transforms, floors]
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
    editor/plan/use-plan-authoring.ts,
    editor/plan/use-viewport-controls.ts,
    editor/plan/selection-key-actions.ts,
    editor/shell/floor-switcher.tsx,
    editor/shell/inspector.tsx,
    core/commands/handlers/transform-commands.ts,
    core/clipboard/clipboard.ts,
  ]
status: current
updated: 2026-12-24
---

# ADR-0321: A press acts on what a click there would hit, and an undo takes a wall run back

## Status

Accepted on 24 December 2026. It amends ADR-0040 (rotate, copy, and cut), ADR-0060 (undo during a
wall run), and ADR-0120 (what the edit layer holds in place). The hit order of ADR-0262 and the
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
  wall. Backspace could then undo work that the run had not done.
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
the document. Take the last corner whose wall is on the floor, or the first corner of the run when
no wall is left. Then go on over corners that added no wall because one lay there already, and stop
at the first corner whose wall is gone.

An undo therefore takes the run back one corner, and a redo brings the corner back. A new corner
after an undo drops the corners beyond the live end. When every wall is undone, the run stands at
its first corner. An undo does not reopen a run that has ended.

Backspace undoes the newest history entry only when the run can show that the entry is its own. It
keeps the scene graph from before and after each of its walls. After its newest wall is taken back,
the wall beneath counts as the newest entry only when nothing was recorded between the two. In any
other case Backspace does nothing, and Undo remains available.

Backspace leaves its step to redo, as Undo does. Redo then brings back the wall and its corner.

### 6. Enter acts once for each press

A held Enter key repeats. Every tool on the plan ignores the repeats, so one press gives one corner,
one opening, or one chair. Arrow keys and Backspace still repeat.

### 7. Space pans while it is held

Space pans when the focus is on the plan or on the control that armed the tool. It still presses any
other button. The pan ends when the key is released or the window loses the focus.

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
- Leave nothing to redo after Backspace, as a run of key turns does when it comes back to its start
  (ADR-0282). That run ends with nothing changed. Backspace takes away a wall that the user drew,
  and Redo is the way to put one press too many right.
- Cancel the rename when the floor changes. It loses typed text without a word. The name field of a
  room saves when the user leaves it, and this follows it.
- Copy walls of several stories at once. The clipboard format has one list of walls and no story,
  and a paste has one target floor. The result would lay the stories on top of each other. A copy
  between stories needs its own design.

## Consequences

- An underlay that is covered by rooms can no longer be dragged from inside a room, because one
  rule holds for all kinds.
- Rotate can now change floors that the plan does not show, as Delete and the arrow keys already do.
- After an undo of a change that the run did not make, Backspace may refuse although the newest
  entry is again a wall of the run. It errs toward leaving work alone. The tool runner of ADR-0283
  is planned to keep the same record for every tool, and it can take this logic over.
- The command `floor/rotate-entities` keeps its type name, which no longer describes its scope. The
  history is not stored with a project, so no stored file is affected.
- While the focus is in the list of plan entities, the arrow keys only move the focus. A keyboard
  user has to leave the list before a nudge. A focus stop on the plan is tracked in #1679.
