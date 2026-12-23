---
slug: decisions/ADR-0293-add-steps-previews-its-flight-at-the-pointer-and-the-keyboard-places-it-too
title: 'ADR-0293: "Add steps" previews its flight at the pointer, and the keyboard places it too'
type: decision
tags: [porches, tools, editor, plan-view, scene, snapping, accessibility, keyboard, walk-mode]
related:
  [
    decisions/ADR-0292-a-tool-aims-and-places-in-the-3d-pane-through-one-scene-aim-one-placement-ghost-and-a-session-hosted-in-the-shell,
    decisions/ADR-0287-the-porch-tool-draws-a-rectangle-against-the-house-and-add-steps-arms-a-second-porch-tool,
    decisions/ADR-0276-the-porch-inspector-adds-and-removes-a-flight-with-its-own-commands-and-a-move-never-fails,
    decisions/ADR-0281-a-porch-outline-may-have-inside-corners-and-its-roof-is-one-body-for-each-maximal-rectangle,
    decisions/ADR-0273-a-registered-tool-shows-its-feedback-through-one-context-and-owns-its-keys,
    decisions/ADR-0283-a-tool-is-a-state-machine-behind-one-host-and-one-keyboard-router-owns-every-key,
    decisions/ADR-0115-keyboard-plan-authoring,
    decisions/ADR-0294-a-measure-field-of-the-inspector-applies-its-value-after-a-pause-in-typing-as-one-edit-of-that-field,
    decisions/ADR-0259-the-porch-core-lands-as-pure-functions-and-its-roof-is-a-roof-body,
  ]
sourceFiles:
  [
    docs/plans/2026-12-21-preview-porch-steps-at-the-pointer.md,
    docs/specs/2026-12-11-porch-views.md,
    core/porch/new-flight-preview.ts,
    core/porch/flight-candidate.ts,
    core/porch/flight-aim-from-scene.ts,
    core/porch/flight-ghost-prisms.ts,
    core/porch/new-porch-steps.ts,
    core/porch/open-edge-at.ts,
    core/scene/porch-plan-lines.ts,
    editor/elements/porch/porch-steps-tool.ts,
    editor/elements/porch/use-porch-steps-session.ts,
    editor/elements/porch/use-porch-steps-candidate.ts,
    editor/elements/porch/porch-steps-ghost.ts,
    editor/elements/porch/use-place-porch-steps.ts,
    editor/elements/porch/use-porch-steps-tool-keys.ts,
    editor/elements/porch/use-keyboard-ghost-feedback.ts,
    editor/elements/porch/use-armed-steps-feedback.ts,
    editor/elements/porch/use-steps-placement.ts,
    editor/elements/porch/porch-steps-props.ts,
    editor/elements/porch/porch-steps-list.tsx,
    editor/elements/porch/add-porch-part-button.tsx,
    editor/elements/porch/porch-flight-names.ts,
    editor/elements/porch/porch-tool-messages.ts,
    editor/plan/keyboard-candidate.ts,
    editor/plan/keyboard-guard.ts,
  ]
status: current
updated: 2026-12-23
---

# ADR-0293: "Add steps" previews its flight at the pointer, and the keyboard places it too

## Status

Current. Built with the plan `docs/plans/2026-12-21-preview-porch-steps-at-the-pointer.md`, for
issue #1714. The owner ruled on seven questions on 2026-12-21 and on two more on 2026-12-22. The
later rulings replace ruling 6 with first-person placing at the center of the view in walk mode, and
confirm that the arrow keys follow the camera in the 3D-only view.

This record amends
[[ADR-0287-the-porch-tool-draws-a-rectangle-against-the-house-and-add-steps-arms-a-second-porch-tool]].
In the section "'Add steps' arms a second porch tool" it replaces the keyboard activation that adds
a flight at once, the reach of a click, and the paragraph "The tool needs the plan". To the section
"The plan marks the open edges" it adds a ghost of the flight, drawn beside the marks. The edits to
sections 8 and 9.4 of `docs/specs/2026-12-11-porch-views.md` landed with this record. The 3D path
this tool uses is
[[ADR-0292-a-tool-aims-and-places-in-the-3d-pane-through-one-scene-aim-one-placement-ghost-and-a-session-hosted-in-the-shell]].

## Context

Under ADR-0287 a pointer click on "Add steps" armed a placement, and a click near an open side of
the porch added a flight there. Nothing showed where the flight would go before the click. A
keyboard activation added a flight at once, at the middle of the longest open side with none, and
the 3D-only view did the same for a pointer click, since it had no plan to click on.

The owner's words of 2026-12-20: "Add steps" should add a semi-transparent set of steps to the
cursor that snaps to the nearest open edge within a reasonable range (along with the ground beneath
the porch) and then gets set by clicking, rather than the button placing steps at an arbitrary
location. Several flights on one edge must stay possible.

## The owner's rulings of 2026-12-21

| Question                    | The owner's words                                                                                                                                                                                                                         |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Keyboard                 | "Arm, move, Enter"                                                                                                                                                                                                                        |
| 2. Ground beneath the porch | "Also place from 3D"                                                                                                                                                                                                                      |
| 3. Reach                    | "Snap radius + flight run"                                                                                                                                                                                                                |
| 4. 3D-only view             | "Stay in 3D with semi-transparent, snapping-to-nearby steps floating in front of you until you're close enough to a wall for a snap."                                                                                                     |
| 5. After placing            | "Back to Select"                                                                                                                                                                                                                          |
| 6. A click in walk mode     | "IIUC, I believe #1." Option 1 was: while "Add steps" is armed, a click places and does not capture the pointer. Replaced by ruling 8 on 2026-12-22.                                                                                      |
| 7. Camera modes             | "Also, this feels like something super awkward to include in Orbit mode. Feel free to push back if I'm being overly sensitive. Otherwise, I'd restrict it to walk mode." Asked again with a mild pushback: "Walk mode only (Recommended)" |

Three readings of these rulings shape what was built:

- **"A wall" means an open porch edge.** Steps attach to an open side of a porch, not to a wall,
  so the snap target in ruling 4 is the nearest open edge with room. Pointing at the house wall
  behind the porch finds the attached edge, which takes no steps, and the ghost keeps floating.
- **The ghost floats in the plan too.** The words of 2026-12-20 put the steps "to the cursor", and
  ruling 4 has them float until a snap, so one rule holds in both views.
- **Rulings 2 and 4 are read through ruling 7.** "Also place from 3D" holds in walk mode, and
  "floating in front of you" describes walk mode, where the center of the view aims. With the orbit
  camera the 3D pane only shows the ghost. In the 3D-only view with the orbit camera no pointer
  aims, so the ghost starts at the starting place and the keyboard moves and places it.

## The owner's rulings of 2026-12-22

| Question                          | The owner's words                                                                                                                                                                                                                                      |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 8. Placing in walk mode           | "Crosshair, now (Recommended)". The option read: the pointer stays captured, the mouse turns the head, the ghost sits where the crosshair at the center of the view aims and snaps to the nearest porch side, W, A, S, and D walk, and a click places. |
| 9. Arrow keys in the 3D-only view | "Camera-relative (Recommended)". The arrow keys work together with W, A, S, and D.                                                                                                                                                                     |

Ruling 8 replaces ruling 6. Under ruling 6 the pointer was free while the placement was armed, so
the user had to press Escape, look, and arm again to turn the head. The owner wanted to place steps
while walking around, as a first-person view does.

## Decision

### One candidate gives the ghost and the placement

A `FlightAim` is a plan point, the snap radius there in millimeters, and a lift: how far above the
ground the point floats, 0 in the plan. The plan makes it from the pointer and the plan's snap
radius, the keyboard from its candidate point, and the 3D pane from a scene aim (below).

`flightCandidate(porch, aim, context)` (`core/porch/flight-candidate.ts`) turns any aim into a
candidate, the same call for every source:

- **Snapped.** `openEdgeAt` finds an open edge within the snap radius plus the run of a new flight
  (`newFlightRun`), so a pointer over the ground where the steps would stand still snaps. If that
  edge has room, the candidate is the place and `newFlightPreview` there: the flight a placement
  adds, derived down to the grade, and its span on the deck edge. A snapped flight sits on its edge
  and reaches the ground whatever the lift was.
- **Floating.** Otherwise the candidate is the flight as it would be built at the nearest free
  stretch of an open side, turned as it would be there, and moved so the middle of its foot is at
  the aim point. The foot is the outer edge of the lowest tread, or the span for a flight with no
  tread. It keeps the aim's lift. Because the foot is at the pointer, the ghost moves by no more
  than the snap radius when a snap takes.
- **None** when no open side has room for a flight.

The edge of a flight is an edge of the porch outline, for the ghost and for a placed flight. Where
the piers rise above the deck, the solid deck stands 10 mm behind that line (ADR-0259), so both show
the same narrow gap at the deck.

The plan point of an aim decides the snap, not its height. Over a side that already holds a flight,
`withNewPorchSteps` moves the new one into the nearest free stretch, so one side can take several
flights.

A plan press, a placing click in the 3D pane, and Enter all add the flight of the candidate that is
shown, and never compute another. Enter with a candidate and no ghost on show adds nothing yet: it
shows the ghost first ("The keyboard path"). Each added flight is one `floor/add-porch-steps`, one
undo step (ADR-0276).
The live region says "Steps added", the tool returns to Select, and the porch stays selected. A
press while the ghost floats adds nothing, shows "Steps go on an open side", leaves the ghost
floating, and keeps the tool armed. A flight that a rule refuses adds nothing either. The tool
shows the rule's sentence as its notice and in the live region and stays armed with the ghost and
its candidate point, so the arrow keys and Enter go on from there. Aims, ghost moves, and arrow keys
dispatch nothing.

### The ghost

The plan draws the candidate's flight as it draws a placed one (`porchFlightPrimitives`), plus its
span, through the ghost of the tool feedback (ADR-0292). A snapped ghost is filled more strongly
than a floating one. The free open sides stay marked while the ghost shows.

`flightGhostPrisms` gives the 3D ghost: one prism per tread from the grade to the tread top, in
world heights, as a placed flight is built, raised by the lift of a floating flight. A flight with
risers and no tread gives one plate 50 mm thick on the outside of the deck face across its span,
from the grade to the deck top, so it still shows where it goes. A flight with no riser gives
nothing.

### The aim in the 3D pane

`flightAimFromScene` (`core/porch/flight-aim-from-scene.ts`) turns a scene aim into a flight aim:

1. The anchor is the hit point when the ray hits something: the ground, the deck, a placed flight,
   a column, the porch roof, or a house wall. The anchor is what the aim is over.
2. With no hit, the anchor is the point on the ray at the float distance: the distance from the eye
   to the middle of the deck, and at least `FLOAT_MIN_DISTANCE_MM` (2000). The ghost then floats at
   about the size the porch has on screen, "in front of you".
3. An anchor below the grade moves up along the ray to where it meets the grade. If the ray does
   not meet the grade ahead of the eye, the anchor drops straight down to the grade.

The plan point is the anchor's plan position, and the lift is its height above the grade. The snap
radius is 12 pixels times the pixel spread times the distance from the eye to the anchor, so the
snap feels the same on screen near and far, as it does at every zoom of the plan. A hit on the
porch roof above an open side snaps to that side. A hit on the house wall lands on the attached edge
and floats.

Under ruling 7 this aim runs in walk mode only, through the gate of ADR-0292. Under ruling 8 it
runs only while the canvas holds the pointer, and it is the ray through the center of the view,
where the aim dot sits. A click on the canvas with the pointer free captures it, as in walk mode
with no tool, and adds nothing. With the pointer captured the mouse turns the head, the ghost
follows the center of the view, and a click adds the flight of a snapped ghost. Escape frees the
pointer and leaves the placement armed with the ghost where it stood, so Enter still adds it. A
second Escape ends the placement. With the orbit camera the 3D pane shows the ghost that the plan
pointer or the keyboard moves.

### The keyboard path

- Enter or Space on "Add steps" arms the placement with a snapped ghost at the starting place and
  says, for example, "South steps 1 ready. Arrow keys move them, Enter adds them, Escape cancels".
  The name comes from `porchFlightNames` through `newFlightName`, so it is the name the flight will
  have in the list. The focus stays on the button.
- The starting place is `startingFlightPlace(porch)`: the middle of the longest free stretch of any
  open side. A tie goes to the edge first in the wound outline, then the stretch earlier along it.
- The arrow keys move the candidate 100 mm per press (ADR-0115), and the ghost follows it, snapped
  or floating. Each press says the flight and its position along the side, as
  `formatAdaptiveLength` gives it in the project's units, or "No open side within reach". They work
  with the focus on "Add steps" or on the porch's proxy on the plan.
- Enter or Space adds the flight at the ghost and puts the focus back on "Add steps". When the
  pointer has left the plan, or a lost room has come back, the candidate stands with no ghost on
  show. The press then shows the ghost and says where it stands, as an arrow key does, and the next
  press adds it. A candidate out of reach of every side shows the floating ghost first, and the next
  press refuses. A repeat of a held key does nothing, and a keyboard click that reaches the pressed
  button after the key adds nothing.
- While the placement is armed, "Add steps" carries `aria-pressed="true"` and the armed-control
  mark, so the keyboard guard leaves its Enter and Space to the tool. The Enter of an unarmed "Add
  steps" still belongs to the button.

Pointer moves are silent in both views, and a snap is not spoken. A pointer click on "Add steps"
with the plan shown arms with the sentence "Click an open side of the porch to add steps".

### A measure typed while the placement is armed

The measure fields of the porch apply their value when the typing pauses, before Enter (ADR-0294),
so the porch can change under an armed placement several times in one edit. The ghost stays at its
candidate point and is drawn again over the porch as it is, with the marks of that porch. A change
of the ground level draws it again too, because its treads go down to the ground, and so does an
undo.

Nothing is spoken. The redraw goes through `moveGhost`, which replaces the ghost, the marks, and the
candidate and leaves the rest of the feedback alone. The sentence or the notice on show stays as it
is, a refusal included, and the live region does not say it again. The next arrow key speaks.

The candidate point is kept as long as the placement goes on over the same porch in the same view.
When the pointer has left the plan, no ghost shows and a change of the porch draws none, but the
arrow keys and Enter go on from the candidate. If a change leaves no open side with room, the ghost
goes and the candidate stays. The ghost comes back at the next arrow key, Enter, aim, or pointer
move that finds room, not at the change that makes the room. The one exception is a placement with
no candidate in the 3D-only view (next section).

Escape in a field takes back the typed value and leaves the placement armed, because the field owns
its keys. Escape with the focus outside a field ends the placement.

The typed measure and the added flight are always two undo steps. A press on "Add steps" takes the
focus from the field, which commits the measure before the tool is armed. A press on the plan
reaches the tool before the field loses the focus. If the value was applied already, the flight's
command commits it first (ADR-0282). A value typed less than 300 ms before that press follows the
flight as the later step.

### Arming with the plan hidden

The tool sets `placesInScene`, so it stays armed in every view (ADR-0292). Whenever the placement is
armed while the plan is hidden, by a click or a key on "Add steps" in the 3D-only view or by a
switch to that view while armed, the ghost goes to the starting place, and the scene pane shows and
speaks "South steps 1 ready. Arrow keys move them, Enter adds them. In Walk, the center dot aims
them and a click adds them". With the orbit camera a click on the 3D pane adds nothing, so the
armed sentence for a click is used there only while no open side has room. The placement then has no
candidate for the keys to go on from, so the change of the porch that makes the room shows and
speaks the start. Later changes are silent again. An aim in Walk sets a candidate, and then the
first Enter shows the steps when room returns. A switch back to a view with the plan keeps the ghost
and its candidate point where they stood, keeps the marks, and drops the notice of the 3D pane. The
ghost stays there until the next aim, pointer move, or arrow key. Escape ends the placement in every
view, unless a field has the focus. While the canvas holds the pointer, the first Escape frees the
pointer and the next one ends the placement.

### The arrow keys in the 3D-only view

In the 3D-only view the camera can look from any side, so "right" on the plan can be left on screen.
With the orbit camera the arrow keys are the only way to move the ghost there. Two options were
offered:

- **A. The arrow keys follow the camera in the 3D-only view (recommended).**
- **B. The arrow keys follow the plan in every view.**

The owner chose option A on 2026-12-22 (ruling 9). The arrow keys work together with W, A, S, and D:
the letter keys walk and the arrow keys move the ghost. In walk mode with the pointer captured, the
next walk or turn puts the ghost back at the center of the view. While a placement is held, the 3D
pane writes the plan direction its camera looks along to the placement store each frame. In the
3D-only view, Up moves the ghost away from the viewer and Right to the viewer's right, along the
plan axis nearest to each, with a tie going to the north-south axis (`nudgeCandidateInView`). A
camera that looks straight down reports no direction, and the arrows then keep the plan directions.
In the plan and split views the arrows follow the plan, as in every other tool.

### No flight at a place the button chose

The fallback is gone. `withNewPorchSteps(porch, at)` requires a place, and the longest-edge rule
for a flight with no place was removed. No press of "Add steps" adds a flight at a place of its own
choosing. The button is available when `startingFlightPlace` finds room, and otherwise unavailable
with the reason "No open side has room for steps". A steps list with no tool context, which only
stories and tests render, presses nothing.

## Consequences

- The user sees where a flight will land before it lands, in the plan and in the 3D pane, and the
  click or the key adds exactly that flight.
- The keyboard has a path equal to the pointer's in the plan, the split view, and the 3D-only view.
- Core exports `newFlightPreview`, `newFlightRun`, `flightCandidate`, `candidateFlight`,
  `flightAimFromScene`, `flightGhostPrisms`, `porchFlightPrimitives`, `startingFlightPlace`, and
  `startingFlightPoint`. The place argument of `withNewPorchSteps` is required. There is no schema
  change and no new command.
- `usePorchStepsTool` is gone. The tool is a `useSession` hook, `usePorchStepsSession`, hosted by
  the shell. It moves to the tool host of ADR-0283 with the other porch tools.

## Known limits and follow-ups

- Whether a steps list with no tool context should show "Add steps" unavailable, not as a button
  that presses nothing, is an open question for the owner.
- A check that a flight does not run into another arm or flight at an inside corner (#1678) applies
  to the ghost too. Until then the ghost may show a flight that check would refuse.
- The 3D pane draws no marks of the free sides (ADR-0292).
- A changed porch can move the ghost to another side, or from a side to floating, and a screen reader
  user is not told. Enter adds the flight the ghost shows, which may then be on a side other than
  the one last heard. An arrow key moves the ghost one step and says where it stands.
- Moving a placed flight by a handle, and changing a flight's width or tread depth from the ghost,
  are not part of this change.
- Placing in walk mode needs a pointer the browser can capture. A touch screen places from the plan
  or with the keyboard.
- Arming does not capture the pointer. A click on the canvas does. Capturing at the click that arms,
  in the 3D-only view, would save one click and needs an issue.

## References

- Plan: `docs/plans/2026-12-21-preview-porch-steps-at-the-pointer.md`.
- Spec: `docs/specs/2026-12-11-porch-views.md`, sections 8 and 9.4.
- [[ADR-0287-the-porch-tool-draws-a-rectangle-against-the-house-and-add-steps-arms-a-second-porch-tool]]:
  the placement this record amends.
- [[ADR-0292-a-tool-aims-and-places-in-the-3d-pane-through-one-scene-aim-one-placement-ghost-and-a-session-hosted-in-the-shell]]:
  the 3D path.
