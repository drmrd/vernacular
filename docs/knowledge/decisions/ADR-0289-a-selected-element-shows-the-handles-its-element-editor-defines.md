---
slug: decisions/ADR-0289-a-selected-element-shows-the-handles-its-element-editor-defines
title: 'ADR-0289: A selected element shows the handles its element editor defines'
type: decision
tags: [porches, roofs, editor, plan-view, handles, element-kinds, accessibility, keyboard]
related:
  [
    decisions/ADR-0287-the-porch-tool-draws-a-rectangle-against-the-house-and-add-steps-arms-a-second-porch-tool,
    decisions/ADR-0273-a-registered-tool-shows-its-feedback-through-one-context-and-owns-its-keys,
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
    editor/elements/porch/porch-handle-names.ts,
    editor/elements/porch/porch-tool-messages.ts,
    editor/plan/use-element-handles.ts,
    editor/plan/handle-move.ts,
    editor/plan/use-handle-keys.ts,
    editor/plan/element-handle-proxies.tsx,
    editor/plan/plan-overlay.tsx,
    editor/plan/handle-layer.tsx,
    editor/plan/compose-pointer-handlers.ts,
    editor/plan/draw-plan.ts,
    editor/plan/selection-key-actions.ts,
    core/porch/porch-handles.ts,
    core/porch/porch-house-overlap.ts,
    core/porch/porch-rules.ts,
    core/porch/porch-steps-fit.ts,
    core/porch/porch-attachment.ts,
    core/scene/porch-edit.ts,
    core/commands/handlers/porch-commands.ts,
  ]
status: current
updated: 2026-12-23
---

# ADR-0289: A selected element shows the handles its element editor defines

## Status

Current. Built with the plan `docs/plans/2026-12-18-porch-tool.md`, for issue #1515. The seam, the porch's
handles, and their keyboard buttons are built. The porch is the first kind to use them. The owner
chose this on 2026-12-18. It settles the condition of decision 5 of
`docs/specs/2026-12-11-porch-views.md`, and sections 3.5, 8, and decision 5 of that spec are edited
with this record.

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
  label such as "Northeast corner".
- `moveHandle(gesture, point)` gives the command that puts the handle at the point. The gesture
  holds the project as it stood when the drag began, the element reference, and the handle id. It
  may give nothing, and then nothing is sent.
- `levelPoints(gesture, point)`, which is optional, gives the point moved onto each line of the
  element itself that the handle can come level with.
- `refusalSentence(gesture, point)`, which is optional, gives the reason when `moveHandle` gives
  nothing and the user should hear why.
- `sizeSentence(project, ref)`, which is optional, gives what the live region says after a key moved
  a handle.

One hook in `editor/plan/`, `useElementHandles`, serves every kind. When exactly one element is
selected, its editor has `handles`, and Select is the active tool, the plan paints its handles with
the endpoint handle style. In the pointer chain the hook runs ahead of the other element drags and
the selection move. The dragged point snaps to wall faces as the corners of a drawn rectangle do.
It also catches on a line from `levelPoints` within the snap radius, when the rules allow the point
there and the line is at least as near as a wall face that the point snaps to.
A press on a handle starts a gesture, and each pointer move sends the editor's command, so the 3D
view follows the drag. A press off every handle falls through to the rest of the chain.
`editor/plan/` names no kind.

The handle keeps its distance from the press during the drag, so a press a little way off it makes no
jump. A drag belongs to the pointer that started it, and a press by another pointer does nothing until
the drag ends. The release records the drag. A change of the tool or the active floor discards it, and
so does the plan unmounting, Escape, a pointer cancel, or a move with no button held (the release was
lost). A new press by the same pointer also discards it and counts as a press of its own. A change of
the selection does not end the drag: the pointer goes on moving the handle it took, and the release
records the move.

### One undo step per drag

Each drag runs in a drag transaction, so a drag is one undo step and two drags in a row are two.
A press without a move sends nothing and makes no undo step, and a drag released back at the press
makes none either.

A move that changes nothing in the element sends nothing either. The drag of an edge handle along
its own edge is one: the edge stays where it is. `dragTo` in `editor/plan/use-element-handles.ts`
builds the command for the new point and compares its parameters, to the length tolerance, with those
of the command that the drag holds. The press builds the command for the handle's first point once,
so a move costs one `moveHandle` call. When the parameters differ, the new command replaces the one
in the transaction, also when the pointer is back at the press. When they are the same, or the rules
refuse the point, the transaction keeps the command it holds. A key press makes the same comparison
through `sendMove` in `editor/plan/handle-move.ts`.

Escape during a drag, or a pointer cancel, discards the transaction. The element is then as it was at
the press, the history gets no step, so Redo cannot bring the dragged shape back, and later moves of
the same press send nothing. The hook stops the Escape before any other listener gets it, so the
element stays selected.

Something else can write to the project during a drag, for example an undo from the keyboard. The
session commits the drag's transaction first. An undo therefore takes back the drag so far, and any
other write leaves the drag so far as an undo step of its own, before the write. Either way the rest
of the drag changes nothing, opens no new step, and shows no refusal.

### A refused move

A move that the element's rules refuse sends nothing, so the element keeps the last shape that held.
When the editor has a sentence for the refusal, the plan shows it as a notice in the tool feedback
(ADR-0273), over the plan and in the live region. A drag shows a sentence once, not on each pointer
move. The notice goes away at the next move of a drag that is allowed, and, as any notice under
Select does, when the project or the selection changes or the plan is hidden. Escape and a pointer
cancel during a press on a handle take it down too, and so does Escape on a handle's button. The
release of the pointer leaves it, so the user can read why the handle stopped.

### Handles from the keyboard

While one element with handles is selected, the accessible overlay has a button for each handle,
named by the handle's label and the element's name, for example "Northeast corner of Porch 1". The
buttons come after the list of plan entities in the tab order, and each is a tab stop. A button shows
nothing but its focus ring, drawn around the handle.

The buttons stand in one element with the role `application`, named "Handles of" and the element's
name, for example "Handles of Porch 1". A screen reader that reads the page in browse mode passes the
arrow keys to the page inside an application element, so they reach the handle. Each button is
described, through `aria-describedby` to one hidden text, as "Arrow keys move it, with Shift by
more". The element has no style, so it changes neither the tab order nor the place of the buttons.

An arrow key on a focused handle moves it 100 mm, and Shift with an arrow moves it 1000 mm, the steps
of the selection nudge. The handle moves by the step exactly and does not snap. When the rules refuse
that step, the press goes on to the next line of a parallel side past it that the rules allow. A porch
edge handle can so fold an arm or an entry bay flat without a step that lands on the line. This note
also explains the matching changes to the porch-views spec and the L-shaped porch spec. The button
claims the
keys (ADR-0155), so the element itself does not move. It leaves an arrow with Alt, Control, or
Command to the browser.

A key held down is one undo step, and each new press is another, also right after a drag of the same
handle. A step along an edge moves no edge, and the rules can refuse a step with no such line past it.
Neither sends a command.
After every press the live region says the editor's size sentence, so a press that changed nothing
says the size that still holds. A press that is refused with a sentence says that sentence in place
of the size.

Escape on a handle returns focus to the element's proxy, and the element stays selected. The roving
focus of the entity list follows any proxy that gets the focus, so Shift and Tab from the first
handle goes back to the proxy that the user left.

These buttons are the keyboard model of the porch for now. Decision 11 of
[[ADR-0283-a-tool-is-a-state-machine-behind-one-host-and-one-keyboard-router-owns-every-key]]
describes another one, which #1528 builds. The handles of an element are one tab stop, the arrows
move the focus among them, Enter picks a handle up, the arrows move it, and Enter sets it down. The
porch's buttons then become those proxies, and the one-press arrow move above goes.

### The porch's handles

A rectangle porch has a handle at each corner and at the middle of each edge, and so has a
right-angled outline with inside corners (ADR-0281). Any other outline has none. `porchResized` in
core keeps the corners square: an edge handle moves its edge along its normal, and a corner handle
moves the two edges that meet there. A move that would flip a side, or leave a side of a rectangle
1 mm or shorter, stops at the last outline that held. On an outline with inside corners a side that
short vanishes, which removes an arm.
The handle point snaps to wall faces as the Porch tool's corners do. Each move sends
`setPorchOutlineAndSteps` with the edges marked again (`withAttachedEdges`) and the steps fitted
from the porch at the start of the drag (`stepsFittedTo`). A resize that lands an open edge on a
wall face attaches it and drops its flights. An open edge with flights that the resize leaves on the
line it had stays open with its flights, even where that line is a wall face: the user did not move
that edge. An edge that the resize changes from open to attached, or back, takes the default roof
edge kind of its new state, so no eave stays against a wall (ADR-0281).

A handle does not put the porch inside the house. The test is the one of the Porch tool (ADR-0287):
the outline overlaps the outer outlines of the rooms by more than a strip 1 mm deep along its longest
side. The overlap is the sum over the rooms of the floor. The move is refused with the tool's
sentence, "A porch cannot stand inside the house". There is one exception. A porch can already stand
inside the house, for example after a wall was moved or in a file. Such a porch may change as long as
its overlap does not get larger than at the start of the drag or the key press, so the user can pull
it out in steps or move a side that is clear of the house. `porchHandleChangeRefusal` in
`core/porch/porch-house-overlap.ts` holds the rule. The rooms of a floor are kept between pointer
moves, so a drag does not derive them again.

A handle also stops at an outline that the rules of the porch refuse. The editor then says the
sentence of the first rule that refuses it, for example "The column line must keep every porch edge
at least one pier width long". A move that would flip a side stops with no sentence.

The house and a porch rule can both refuse a move, and the order in which they are asked depends on
the outline. For a rectangle whose sides stay longer than 1 mm, the house is asked first, so its
sentence wins. On an outline with inside corners, `porchResized` asks the porch rules about the
outline, without the flights of steps, before the house is asked, so the rule's sentence wins. For
example, a drag that takes the south edge of a porch on three sides of a house 300 mm into the house
says "A porch outline must not cross itself".

The handles are those of the outline wound counterclockwise, as the command stores it. A file can
store a porch clockwise. Its handles have the same ids, in the same order, before and after its first
resize, so a focused button stays on its corner.

The handles of a rectangle are named by the compass side they face, as in "Northeast corner". On
an outline with inside corners, an edge that starts a roof side takes the name of its row in the
roof group of the inspector, so the two lists agree. The other edges and the corners are named by
the side they face, numbered in outline order after those names where a name repeats, and an inside
corner says so, as in "Northeast inside corner". `porchHandleNames` in
`editor/elements/porch/porch-handle-names.ts` gives the names.

The size sentence is, for example, "Porch 6.00 m by 2.50 m" in a metric project, and the same two
lengths in feet and inches in an imperial one. It uses the units of the project and
`formatAdaptiveLength`, which writes the lengths of the dimension readouts and the plan. The two
lengths are the sides of the box around the porch in the directions of its first edge, which for a
rectangle is the rectangle. The first length is the side that runs more across the plan, so the
left and right arrow keys change the first length of a porch that stands square to the plan. A
porch with an inside corner also gives its floor area, as in "Porch 12.00 m by 8.00 m, floor area
36 m²".

## Consequences

- #1552 gives a selected roof its handles by filling `roofEditor.handles`, with no new code in
  `editor/plan/`.
- #1528, which moves handle edits into the select tool machine, can move this one hook along with
  the older ones.

## Known limits and follow-ups

- Handles show only with Select armed.
- The sentence for the keyboard candidate, "Candidate at 100, 0", still gives millimeters in an
  imperial project.
- The application element is checked in markup and in a browser, not with a screen reader.
- Only the handles and the Porch tool refuse a porch inside the house. A porch that is moved as a
  whole, or a wall that is moved, can still leave one there.
- A courtyard that is open to the sky counts as a part of the house, so a porch in one is refused
  (#1706).
- An L-shaped or wrap-around porch (#1569) has no handles until its own reshaping rule exists.

## References

- Plan: `docs/plans/2026-12-18-porch-tool.md`, cycles 14 to 17.
- Spec: `docs/specs/2026-12-11-porch-views.md`, sections 3.5 and 8, and decision 5.
