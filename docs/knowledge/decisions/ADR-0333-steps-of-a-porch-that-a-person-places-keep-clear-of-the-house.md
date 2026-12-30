---
slug: decisions/ADR-0333-steps-of-a-porch-that-a-person-places-keep-clear-of-the-house
title: 'ADR-0333: Steps of a porch that a person places keep clear of the house'
type: decision
tags: [porches, steps, bays, chimneys, walls, collision, commands, inspector, editor, core]
related:
  [
    decisions/ADR-0259-the-porch-core-lands-as-pure-functions-and-its-roof-is-a-roof-body,
    decisions/ADR-0276-the-porch-inspector-adds-and-removes-a-flight-with-its-own-commands-and-a-move-never-fails,
    decisions/ADR-0293-add-steps-previews-its-flight-at-the-pointer-and-the-keyboard-places-it-too,
    decisions/ADR-0294-a-measure-field-of-the-inspector-applies-its-value-after-a-pause-in-typing-as-one-edit-of-that-field,
    decisions/ADR-0282-undo-steps-record-replaced-slices-and-transactions-replace-coalescing,
    decisions/ADR-0323-how-porch-arms-bay-windows-chimney-stacks-and-eave-boxes-behave-at-their-limits,
  ]
sourceFiles:
  [
    docs/plans/2026-12-24-keep-porch-steps-out-of-a-bay.md,
    docs/plans/2026-12-24-show-unknown-choices-alike-and-name-steps-under-a-bay.md,
    docs/plans/2026-12-24-say-a-second-meeting-with-porch-steps-again.md,
    docs/specs/2026-12-11-porch-views.md,
    docs/specs/2026-12-18-command-layer.md,
    core/porch/porch-rules.ts,
    core/porch/new-porch-steps.ts,
    core/porch/open-edge-at.ts,
    core/porch/flight-candidate.ts,
    core/porch/house-newly-met-by-steps.ts,
    core/commands/handlers/porch-command-handlers.ts,
    editor/elements/porch/porch-steps-list.tsx,
    editor/elements/porch/use-place-porch-steps.ts,
    editor/elements/porch/follow-steps-in-the-way.ts,
    editor/elements/porch/use-steps-in-the-way-toast.ts,
    editor/shell/shell-providers.tsx,
    session/editor-session/session-change.ts,
  ]
status: current
updated: 2026-12-29
---

# ADR-0333: Steps of a porch that a person places keep clear of the house

## Status

Current. Built with the plan `docs/plans/2026-12-24-keep-porch-steps-out-of-a-bay.md`. It adds
to the rules for steps in ADR-0259, which compare a flight only with its own porch, and to the
placement of ADR-0293. It changes the outcome of the two commands of ADR-0276 that add and set
steps. No stored field changes.

The project owner has confirmed decision 2, that a bay with no brackets blocks the ground below it
although the 3D view draws no foundation there. The owner also ruled on 29 December 2026 that the app
says at once when the house runs into steps. Decision 9 holds that rule. Its plan is
`docs/plans/2026-12-24-show-unknown-choices-alike-and-name-steps-under-a-bay.md`.

## Context

A porch stands along a house wall, and a flight leaves its side edge and runs along that wall. If a
bay window stands on the same wall, the flight can run into it. Nothing checks this today. A chimney
stack on the wall and the wall of a wing are met in the same way.

The owner ruled on what the app must do. If the steps can collide with the bay, the app moves them
along the porch edge to the nearest free position, and refuses with a reason when that edge has
none. A design that is awkward but physically possible stays allowed.

We built 25 arrangements with the real geometry and heights and measured the shared volume. The plan
has the table. Steps from an upper porch run 360 liters into the walls of a ground-floor bay, and
steps beside a chimney stack run 106 liters into the stack. The plain case, a ground-floor bay beside
the steps of a ground-floor porch, shares no drawn volume. The 3D view draws no foundation under a
raised ground floor (ADR-0323), so the bay floats and the steps pass below it.

## Decision

1. **The solids of the house are its bays, its walls, and its chimney stacks.** The footprint of a
   bay includes the space inside its facets. A door or a window does not open a way through a wall.
   Other porches, roofs, and the porch the steps belong to are not among them. Two flights of one
   porch keep the rule they have.

2. **A solid that stands on the ground is solid down to the ground,** also where the 3D view draws no
   foundation. For a bay this is what the project stores: a bay with no support stands "On the ground
   or a bay below", and only one with brackets hangs. A chimney stack already reaches the grade in
   this way. A bay or a wall on a floor over another story starts at the underside of its floor, and
   so does a bay on brackets. Steps can pass below these.

3. **A flight meets a solid when they share more than 1 mm (`JOIN_DISTANCE_MM`) in width, depth, and
   height.** Steps flush with a wall do not meet it. The rule measures the treads and the cheek walls
   as they are built, down to the grade, so steps can end short of a bay, and low steps can pass
   under a bay that hangs. Headroom, light, and a blocked window are the person's own judgment.

4. **A flight that a person adds or changes moves to the nearest free position on its edge.** It
   stands flush with what was in the way, inside the edge, and clear of the other flights. On a tie
   it takes the position nearer the start of the counterclockwise edge. With no free position the
   command is refused under the rule `porch/steps-in-the-way`: "The steps would run into a bay
   window, and this edge has no other place for them". The other two names are "a wall of the house"
   and "a chimney". The command moves the flight itself, so the edit is one undo step however the
   values reach it.

5. **A flight that already stands in the way can still be edited.** A new material leaves it where it
   is. A new position or size moves it to the nearest free position. If the edge has none, the edit
   is accepted as long as the flight stays on its edge and gets neither wider nor deeper, because a
   refusal would lock the person out of making it smaller.

6. **No other edit moves the steps or is refused because of them.** A bay added beside stored steps,
   a moved wall, a new grade, a changed porch outline, and a drag of a porch handle all go through.
   The flight keeps its place, and the inspector says under its fields "These steps run into a bay
   window. Move or remove them." The sentence comes from the project as it is, so it appears
   whatever caused the overlap and goes when the overlap does. A stored project opens as it is.

7. **A new flight is offered only where it can stand.** An edge with no free place for a flight has
   no mark. An edge with some free place is marked along its whole length, as it is beside other
   flights, and a pointer over the blocked part still snaps to that edge. The ghost, the starting
   place of the keyboard, and the state of "Add steps" use only the free places. The ghost shows the
   position the flight will take. If the house is why no flight fits an edge, a press there gives the
   sentence of the refusal. If the house is why no open edge has room at all, a press anywhere and
   the arrow keys say "No open edge has room for steps beside a bay window", as "Add steps" does.

8. **A change in the inspector that moves the steps says so:** "Moved to the nearest place clear of
   a bay window." This holds for a typed value and for a press, such as "Level" for the cheek walls.
   The Position field shows the new position. The sentence goes when the steps stand somewhere else,
   when nothing is in their way any more, or when the person types a value that moves nothing. A
   press that does not move the steps, such as a new material, leaves the sentence there.

9. **An edit that brings the house and standing steps together says so at once.** A short message
   reads "The porch steps now run into a bay window." The other two names are those of decision 4.
   The steps stay where they are and the edit stands, as decision 6 says.

   One listener on the editor session compares the saved project before and after each edit. No tool
   and no field calls it, so a bay that is placed, typed, given another type, pasted, or carried
   along by its wall gives the same message. The grade and the outline of the porch count too. The
   steps have to be there before the edit. New steps and a new porch give no message, because
   decisions 4 and 7 and the inspector already deal with those.

   The message comes when a flight meets a bay, a wall, or a chimney that it did not meet before.
   A later edit that keeps the two together says nothing. A second bay in the same steps is a new
   meeting. If one edit starts several, the message names one, in the order that the inspector uses:
   a bay, then a chimney, then a wall. Opening a project, an undo, and a redo say nothing. A drag
   says it at the release, and a field that applies its value while a person types says it when the
   edit of that field ends.

   Only the newest message shows. A new meeting takes the message before it away and shows its own,
   also when the two read the same, because a screen reader says nothing for a message that stays as
   it is. The message goes when its project is closed.

   A run of arrow keys on a handle, or of R on a chimney, is one undo step. Each press takes the step
   back and records it again. The listener therefore compares after all changes of one turn of the
   event loop, or each further press would repeat the message.

## Alternatives considered

- **Test only what the 3D view draws.** The plain case would then never collide, and the steps would
  run through the foundation when one is drawn. The plan already shows the two outlines on top of
  each other.
- **Put the rule in `checkedPorch`.** That function also runs when the scene is derived, where a
  broken rule takes the drawing of the porch away. An old project would lose a porch because of its
  bay.
- **Move stored steps when a bay arrives.** The person is working on the bay and may not see the
  porch at all.
- **Refuse the bay.** Then the order of two edits would decide what a person can draw, and the person
  may intend to move the steps next.
- **Warn and never move.** The owner ruled for the move.
- **Call the check in each tool and field that changes a bay.** The next control that changes one
  would have to remember the call, and paste and undo go through no control of the bay.
- **Return the meeting from the command.** The outcome of a command says what changed. The command
  layer would have to carry a warning for every caller, and a drag would report it at each step.

## Consequences

- `PorchContext` can carry the solids of the house. Scene derivation leaves them out, so nothing
  drawn changes.
- The result of `floor/add-porch-steps` and `floor/set-porch-steps` depends on the rest of the
  project, and the stored position can differ from the one sent.
- The message of decision 9 goes away after a few seconds. The sentence in the inspector of the porch
  stays as long as the overlap does.
- Dragging a handle of a porch until its steps meet a bay shows both the message and the sentence.
- `SessionChange` tells a subscriber when an undo, a redo, or a revert made the change. Section 9 of
  `docs/specs/2026-12-18-command-layer.md` describes the field.
- When the foundation is drawn, decision 2 needs no change.
- Two flights that meet at an inside corner of a porch are still not compared (#1678).
