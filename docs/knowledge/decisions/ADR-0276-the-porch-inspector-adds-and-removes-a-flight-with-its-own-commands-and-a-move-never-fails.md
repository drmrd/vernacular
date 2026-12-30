---
slug: decisions/ADR-0276-the-porch-inspector-adds-and-removes-a-flight-with-its-own-commands-and-a-move-never-fails
title: 'ADR-0276: The porch inspector adds and removes a flight with its own commands, and a move of a porch never fails'
type: decision
tags: [porches, inspector, commands, undo, editor, compass, public-beta]
related:
  [
    decisions/ADR-0259-the-porch-core-lands-as-pure-functions-and-its-roof-is-a-roof-body,
    decisions/ADR-0260-a-porch-is-one-element-kind-and-its-node-carries-its-roof,
    decisions/ADR-0264-an-element-kind-has-an-editor-entry-and-the-inspector-looks-it-up,
    decisions/ADR-0269-a-gable-end-notice-names-the-wall-by-the-compass-side-it-faces,
  ]
sourceFiles:
  [
    docs/plans/2026-12-17-porch-inspector.md,
    docs/specs/2026-12-11-porch-views.md,
    core/commands/handlers/porch-commands.ts,
    core/porch/porch-parameters.ts,
    core/scene/porch-edit.ts,
    core/geometry/outline-edge-facing.ts,
    editor/elements/porch/porch-inspector.tsx,
    editor/elements/porch/porch-steps-list.tsx,
    editor/elements/porch/porch-flight-names.ts,
  ]
status: current
updated: 2026-12-22
---

# ADR-0276: The porch inspector adds and removes a flight with its own commands, and a move of a porch never fails

## Status

Accepted on 17 December 2026, landed with the porch inspector (issue #1483). It extends
[[ADR-0260-a-porch-is-one-element-kind-and-its-node-carries-its-roof]], which said that a move marks
the edges again, and it applies
[[ADR-0269-a-gable-end-notice-names-the-wall-by-the-compass-side-it-faces]] to porches. The porch
editor entry itself follows
[[ADR-0264-an-element-kind-has-an-editor-entry-and-the-inspector-looks-it-up]].

Note of 22 December 2026, for issue #1459: no command merges with the one before it, so each field
edit of a flight is its own undo step, as a press of "Add steps" or "Remove" is.

## Context

The porch inspector (`docs/specs/2026-12-11-porch-views.md`, section 3.4) edits every part of a
porch: the deck drop, the plate height, the wall tie, the supports, the railing, the roof, and the
list of steps. Four questions came up that the spec and the earlier records did not settle.

1. How does the steps list add and remove one flight so that each press is one undo step?
2. What does a move do when the porch rules refuse the newly marked edges?
3. What does a part hold when the user turns it on?
4. What does the list call a flight?

## Decision

### Two commands for one flight

`floor/add-porch-steps` carries one flight and `floor/remove-porch-steps` carries one flight id.
Neither merges with the command before it, so each press of "Add steps" or "Remove" is one undo
step, and an edit of a flight before a "Remove" stays its own step.

`floor/set-porch-steps` stays the command for a field edit of a flight. It sends the whole list, and
it merges with a neighbor that names the same floor and porch, as the other porch field commands
do. Using it for "Add steps" as well would fold two presses in a row into one undo step, because
the second command would merge onto the first. The merge is right for a scrubbed field and wrong
for a press of a button.

Which commands merge in the undo history is a wider question than the porch, and it covers every
inspector. Issue #1459 owns it. This record settles only that a press of "Add steps" or "Remove"
never merges, and it does not pin how neighboring fields of two different parts merge.

### A move marks the edges again, and a move never fails

The `translate` of the porch kind moves the corners, marks each edge attached or open against the
walls of the floor that stores the porch (`withAttachedEdges`), and puts back `open` on every edge
that holds a flight. ADR-0260 already set this rule, but the shared `translate` only shifted the edge starts, so
nothing carried it out.

The porch rules can refuse the marked porch. If every edge now lies on a wall face, no edge is open,
and a porch needs one. In that case the moved porch keeps the kinds it had before the move. The
function returns the project it received when no id names a porch. A move of a porch therefore
never throws and never drops steps. A wall that moves away from a porch still leaves the edge
attached, because only a move of the porch marks the edges and the node deriver reads no wall
(ADR-0260).

### Starting values of a part that is turned on

A part that the user turns on in the inspector takes fixed values from `core/porch/porch-parameters.ts`,
until the presets of #1515 choose them by the period of the floor.

- `DEFAULT_PORCH_SUPPORTS`: square, 150 mm wide, 2400 mm apart at the most, pier height 0, pier
  width 300 mm.
- `DEFAULT_PORCH_RAILING`: a railing 900 mm high.
- `DEFAULT_PORCH_ROOF`: pitch 0.2 and overhang 300 mm.

The supports and roof values are the "Unknown" row of the preset table in section 13 of
`docs/specs/2026-12-04-roofs-and-porches.md`. That row has no railing, so the 900 mm is this
decision's value. Turning a part off drops its key, and undo brings its values back.

### A flight is named by its compass side

The steps list names a flight by the compass side its edge faces: "South steps". Flights that share
a side are numbered in outline order and then by position along the edge: "South steps 1", "South
steps 2". This applies ADR-0269 to porches. The compass math moved out of the roof into
`outlineEdgeFacing(outline, edgeId, northBearing)` in `core/geometry/`, and `roofEdgeFacing` calls
it, so the roof and the porch name a side the same way.

### A refused press shows its sentence in an alert

A text field that the rules refuse shows the rule's sentence at the field, as the length fields
do. A press of a checkbox, a choice, or a button has no field to carry it. The inspector shows that
sentence in one `role="alert"` paragraph, and the next accepted change clears it.

## Consequences

- Two presses of "Add steps" are two undo steps, and "Remove" undoes by itself.
- A move can leave the edges marked as before when the new marks would be refused. The porch stays
  valid, and the user sees no error.
- Every porch on a floor with no grade shows the no-riser notice until a way to set the grade
  exists. That is a separate issue.
- The starting values are constants in `core/`. #1515 replaces them with the preset of the floor's
  period, and the inspector then reads the preset and not the constants.
- A rule's sentence still names a flight by its stored id. A sentence that names it by its side
  needs a change in `core/porch/porch-rules.ts` and is on the follow-up list. Note, 2026-12-24:
  the sentences now say "the steps" and hold no id
  ([[ADR-0303-the-gable-button-leaves-an-end-that-runs-into-another-roof-hipped-and-a-lower-roof-is-drawn-under-the-floor-above]]).

## Alternatives considered

- **Send `floor/set-porch-steps` for every steps edit.** Rejected. It needs no new command, but it
  merges two presses of "Add steps" into one undo step until #1459 settles the merge rule, and the
  issue rules that out.
- **Let a move fail when the rules refuse the marked porch.** Rejected. A drag has no place to show
  an error, and a move that throws leaves the user holding a porch they cannot put down. Keeping the
  old kinds costs one stale mark and loses nothing.
- **Bring the preset registry of #1515 into the inspector.** Rejected for now. A Victorian floor
  could then turn on round columns on piers, but the preset design would land inside an inspector
  change. The constants are a short step, and #1515 replaces them.
- **Name a flight relative to the house (front, left, right, back).** Rejected. It needs a rule for
  a porch with no attached edge. Compass sides match the gable notices and need no rule.
- **A railing of 750 mm.** Rejected. That is the value of the Victorian and Edwardian rows. The
  starting railing is 900 mm until the presets of #1515 choose by period.

## References

- Issue #1483 and the plan `docs/plans/2026-12-17-porch-inspector.md`.
- Issue #1459: which commands merge in the undo history.
- Issue #1515: the Porch tool and the presets by period.
- [[ADR-0259-the-porch-core-lands-as-pure-functions-and-its-roof-is-a-roof-body]]: the porch rules
  and the attached-edge function.
- [[ADR-0260-a-porch-is-one-element-kind-and-its-node-carries-its-roof]]: the porch element kind and
  the move rule.
- [[ADR-0264-an-element-kind-has-an-editor-entry-and-the-inspector-looks-it-up]]: the editor entry.
- [[ADR-0269-a-gable-end-notice-names-the-wall-by-the-compass-side-it-faces]]: the compass side.
- `docs/specs/2026-12-11-porch-views.md`, sections 3.4, 7, and 8.
