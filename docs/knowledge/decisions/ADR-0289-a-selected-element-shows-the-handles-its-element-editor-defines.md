---
slug: decisions/ADR-0289-a-selected-element-shows-the-handles-its-element-editor-defines
title: 'ADR-0289: A selected element shows the handles its element editor defines'
type: decision
tags: [porches, roofs, editor, plan-view, handles, element-kinds, accessibility, keyboard]
related:
  [
    decisions/ADR-0287-the-porch-tool-draws-a-rectangle-against-the-house-and-add-steps-arms-a-second-porch-tool,
    decisions/ADR-0264-an-element-kind-has-an-editor-entry-and-the-inspector-looks-it-up,
    decisions/ADR-0260-a-porch-is-one-element-kind-and-its-node-carries-its-roof,
    decisions/ADR-0259-the-porch-core-lands-as-pure-functions-and-its-roof-is-a-roof-body,
    decisions/ADR-0155-keyboard-and-command-model,
    decisions/ADR-0115-keyboard-plan-authoring,
  ]
sourceFiles:
  [
    docs/plans/2026-12-18-porch-tool.md,
    docs/specs/2026-12-11-porch-views.md,
    editor/elements/element-editor.ts,
    editor/elements/element-handles.ts,
    editor/elements/porch/porch-handles.ts,
    editor/plan/use-element-handles.ts,
    editor/plan/compose-pointer-handlers.ts,
    editor/plan/draw-plan.ts,
    editor/plan/selection-key-actions.ts,
    core/porch/porch-steps-fit.ts,
    core/porch/porch-attachment.ts,
    core/commands/handlers/porch-commands.ts,
  ]
status: proposed
updated: 2026-12-20
---

# ADR-0289: A selected element shows the handles its element editor defines

## Status

Proposed with the plan `docs/plans/2026-12-18-porch-tool.md`, for issue #1515. No code has landed
yet. The porch is the first kind to use it. The owner chose this on 2026-12-18. It settles the
condition of decision 5 of `docs/specs/2026-12-11-porch-views.md`, and sections 3.5, 8, and
decision 5 of that spec are edited with this record.

## Context

Decision 5 of the porch-views spec gave a selected porch corner and edge handles "as a selected
roof does". It allowed them only if the roof's handle code could serve a second kind. Otherwise the
plan had to stop and ask the owner. No roof handle code exists: the roof handles are #1552, still
open.

The handle edits that do exist (wall endpoints, opening resize, furniture, stairs) are separate
hooks in `editor/plan/`, each named for its kind and each placed ahead of the selection move in the
pointer chain. Adding a porch hook the same way would put porch code in `editor/plan/`, and the
roof would need a third copy.

## Decision

### The seam

`ElementEditor` gains `handles?: ElementHandles`:

- `handlesOf(project, ref)` gives the handles of one element, each with an id, a plan point, and a
  label such as "North-east corner".
- `moveHandle(gesture, point)` gives the command that puts the handle at the point. The gesture
  holds the project as it stood when the drag began, the element reference, and the handle id. It
  may give nothing, and then nothing is sent.

One hook in `editor/plan/`, `useElementHandles`, serves every kind. When exactly one element is
selected, its editor has `handles`, and Select is the active tool, the plan paints its handles with
the endpoint handle style. In the pointer chain the hook runs ahead of the other element drags and
the selection move. The dragged point snaps to wall faces as the corners of a drawn rectangle do.
A press on a handle starts a gesture, and each pointer move sends the editor's command, so the 3D
view follows the drag. A press off every handle falls through to the rest of the chain.
`editor/plan/` names no kind.

### One undo step per drag

The first command of a drag opens an undo step of its own, and each later command coalesces with it.
So a drag is one undo step, and two drags in a row are two. The kind's command must coalesce with the
previous one for the same element, as the porch's `floor/set-porch-outline` does on the floor and
porch ids. A press without a move sends nothing and makes no undo step.

Escape during a drag, or a pointer cancel, undoes that step. The element is then as it was at the
press, and later moves of the same press send nothing. This is why the step must belong to one drag:
if it had merged with an earlier drag, the undo would take the earlier one back too. The hook stops
the Escape before any other listener gets it, so the element stays selected.

Something else can change the project during a drag, for example an undo from the keyboard. The next
move then opens a new step, and an Escape before that move undoes nothing.

### Handles from the keyboard

While one element with handles is selected, the accessible overlay has a button for each handle,
named by the handle's label and the element's name, for example "North-east corner of Porch 1". An
arrow key on a focused handle moves it 100 mm, and Shift with an arrow moves it 1000 mm, the steps
of the selection nudge. The button claims the keys (ADR-0155), so the element itself does not move.
Escape on a handle returns focus to the element's proxy.

### The porch's handles

A rectangle porch has a handle at each corner and at the middle of each edge. A porch outline that
is not a rectangle has none. `porchResized` in core keeps the outline a rectangle: an edge handle
moves its edge along its normal, and a corner handle moves the two edges that meet there. A move
that would flip the rectangle or leave a side 1 mm or shorter stops at the last outline that held.
The handle point snaps to wall faces as the Porch tool's corners do. Each move sends
`setPorchOutlineAndSteps` with the edges marked again (`withAttachedEdges`) and the steps fitted
from the porch at the start of the drag (`stepsFittedTo`). A resize that lands an open edge on a
wall face attaches it and drops its flight.

## Consequences

- #1552 gives a selected roof its handles by filling `roofEditor.handles`, with no new code in
  `editor/plan/`.
- #1528, which moves handle edits into the select tool machine, can move this one hook along with
  the older ones.
- Unlike the older handle edits, which send one command on release, this hook sends one per move.

## Known limits and follow-ups

- Handles show only with Select armed.
- Escape uses the session's undo, so Redo after it brings the dragged shape back.
- An L-shaped or wrap-around porch (#1569) has no handles until its own reshaping rule exists.

## References

- Plan: `docs/plans/2026-12-18-porch-tool.md`, cycles 14 to 17.
- Spec: `docs/specs/2026-12-11-porch-views.md`, sections 3.5 and 8, and decision 5.
