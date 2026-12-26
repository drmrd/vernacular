---
slug: decisions/ADR-0288-a-new-chimney-stack-snaps-flush-to-a-wall-face-and-r-turns-it-square-to-its-room
title: 'ADR-0288: A new chimney stack snaps flush to a wall face, and R turns it square to its room'
type: decision
tags: [chimneys, tools, editor, plan-view, keyboard, snapping, paint, public-beta]
related:
  [
    decisions/ADR-0330-how-the-3d-camera-zooms-near-its-pivot-which-key-press-a-walk-takes-and-what-a-file-or-folder-reports,
    decisions/ADR-0275-the-chimney-tool-places-one-stack-per-press-on-the-active-floor,
    decisions/ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces,
    decisions/ADR-0273-a-registered-tool-shows-its-feedback-through-one-context-and-owns-its-keys,
    decisions/ADR-0272-a-tool-is-one-entry-in-a-tool-registry-and-its-readers-name-no-tool,
    decisions/ADR-0254-a-chimney-stack-is-derived-as-one-segment-for-each-floor-it-crosses,
    decisions/ADR-0285-a-chimney-stack-cuts-its-footprint-out-of-the-rooms-on-each-floor-it-crosses,
    decisions/ADR-0115-keyboard-plan-authoring,
    decisions/ADR-0155-keyboard-and-command-model,
  ]
sourceFiles:
  [
    docs/plans/2026-12-18-chimney-stack-snap-turn-and-finish.md,
    docs/specs/2026-12-04-roofs-and-porches.md,
    core/chimney/chimney-placement.ts,
    core/chimney/chimney-wall-snap.ts,
    core/chimney/chimney-turn.ts,
    core/chimney/wall-face-lines.ts,
    editor/elements/chimney/use-chimney-tool.ts,
    editor/elements/chimney/use-chimney-tool-keys.ts,
    editor/elements/chimney/chimney-snap-bypass.ts,
    editor/elements/chimney/chimney-tool-options.tsx,
    editor/elements/chimney/chimney-turn-rule.ts,
    editor/elements/chimney/chimney-selection-turn.ts,
    editor/elements/chimney/chimney-finish-section.tsx,
    editor/elements/element-editor.ts,
    core/commands/handlers/chimney-commands.ts,
    editor/plan/angle-field.tsx,
    editor/plan/selection-turn-key.ts,
    editor/plan/key-run.ts,
    editor/plan/use-walk-beside-plan.ts,
    editor/paint/color-picker.tsx,
    editor/paint/entity-surface.ts,
  ]
status: current
updated: 2026-12-26
---

# ADR-0288: A new chimney stack snaps flush to a wall face, and R turns it square to its room

## Status

Current. Built for issues #1654 (snap), #1655 (turn), #1559 (finish), and #1688 (chimney node
cache). It amends owner decisions 4 and 5 of
[[ADR-0275-the-chimney-tool-places-one-stack-per-press-on-the-active-floor]]
and keeps the rest of that record. The snap reuses the snap preferences and catch radius that the
Roof tool of
[[ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces]]
reads. The keys follow [[ADR-0115-keyboard-plan-authoring]] and
[[ADR-0155-keyboard-and-command-model]]. The spec change in section 12.1 of the roofs and porches
spec lands with this record.

Note of 22 December 2026, for issue #1459: commands no longer merge (see
[[ADR-0282-undo-steps-record-replaced-slices-and-transactions-replace-coalescing]]). A run of turns
is still one undo step, now recorded through the key-run helper in `editor/plan/key-run.ts`. A
change of a stack no longer names a gesture, and two typed angles in a row are two undo steps.

Note of 24 December 2026: the snap and the turn read the walls of the floor with its bays, and in a
corner sharper than 90 degrees the stack moves out along its face until it fits (see
[[ADR-0323-how-porch-arms-bay-windows-chimney-stacks-and-eave-boxes-behave-at-their-limits]]).

## Context

ADR-0275 placed a new stack centered on the raw point with rotation 0. The owner reviewed it and
asked for three things. A stack usually stands against a wall, so it should snap there. A stack
that stands free in a room should still be easy to square up with that room. And the user should
be able to type an exact angle before placing. The stack's finish was also missing from the
inspector, although the spec already names the stack as a paintable surface (section 9.1) and the
3D view already draws its paint.

## Decision

### The snap

The tool snaps the stack to the nearest wall face on the active floor, inner faces and outer
faces alike, when the pointer is within the plan's snap radius of it. The radius is the snap
preference's pixel radius at the current zoom, as for the Roof tool. With snapping turned off in
the snap preferences, the tool does not snap.

- Against a face, the stack sits flush: one side lies on the face, on the side of the face
  where the pointer is. The stack's center is opposite the pointer's foot on the face, half the
  stack's depth out from it. A pointer inside a wall's thickness counts as being on the open side
  of the nearer face, so the stack never lands inside the wall.
- Near a corner, the stack snaps into the corner. At an inside corner, two sides of the stack
  lie on the two faces. At an outside corner, the stack sits flush on the face nearer the pointer
  with its end in line with the other face. When the pointer is as near one face as another, the
  stack goes on the face whose open side the pointer is farther out on, then on the wall's positive
  side, then on the face with the smaller turn, and last on the face whose nearest point lies
  farther north, then farther west. The order in which the walls were drawn does not change the
  result.
- The snapped stack turns with the wall. Its rotation is the direction of the face, kept in
  [0, 180) degrees, so its width runs along the wall.

Holding Alt places the stack at the raw point with no snap, the bypass the wall tools already use
for their angle assist. Alt+Enter does the same from the keyboard. One function decides whether
the bypass is held, so the keyboard router of #1512 can take it over without a search.

### The ghost after a tap

A tap with a finger or a pen leaves the ghost at the place of the tap, so R turns it there. A browser
reports that the pointer leaves the plan when the finger or the pen lifts, and the tool ignores that
report for both. A mouse that leaves the plan still sends the ghost back to the keyboard candidate, as
in ADR-0275. A pointer that reports no type counts as a mouse.

### The refusal

The "A chimney already stands there" refusal tests the snapped center, the center the new stack
would really have. Since 2026-12-23 it tests the whole snapped footprint, not only the center (see the
note in ADR-0275).

### The turn

A stack that does not snap keeps the tool's held rotation, 0 when the tool is armed.

R turns the held rotation to the next stop counterclockwise, and Shift+R to the next stop
clockwise. The stops are the directions square to the walls of the room that holds the stack's
center: every side direction of the room and of any hole in it, and each of those turned by 90,
180, and 270 degrees. In a rectangular room the stops are 90 degrees apart; a room with a
45-degree bay adds the diagonals. A rotation that sits between stops goes to the nearest stop in
the pressed direction. The tool announces the new angle in the live region, for example
"Angle 90 degrees".

With no room around the stack's center, the stops come from the nearest wall face on the floor and
its quarter turns. With no wall on the floor, the stops are 0, 90, 180, and 270 degrees.

While the ghost snaps, the wall's direction wins. R still changes the held rotation, which shows
as soon as the ghost leaves the wall or Alt is held. Because the ghost does not turn at that moment,
the live region says so: "The wall sets the angle here. Held angle 90 degrees". Away from a wall it
says "Angle 90 degrees".

Placing a stack does not change the held rotation, so the next stack starts at the same angle. A
user who sets several stacks in an angled room turns the ghost once.

The same keys turn a selected stack under the Select tool, when it is the only element selected. The
stops come from the walls of the stack's base floor around its center, by the same rule as for the
ghost, and the live region says the new angle. A new optional function on an element's editor entry
returns the command for one turn and the sentence that goes with it, so the selection keys name no
kind. A turn may leave a corner of the stack inside a wall, as a typed angle in the inspector may.

A run of turns on one stack is one undo step. The run ends at any other change, and an angle typed in
the inspector is one. Type 33.69, press R, and undo: the stack stands at 33.69 again. Each turn
records the whole run again as one step, through the key-run helper that handle keys use. A change of
a stack names no gesture, and two typed angles in a row are two undo steps.

The angle sentence stands until the selection or the project changes next. Under Select, one rule
ends every sentence that way, and
[[ADR-0273-a-registered-tool-shows-its-feedback-through-one-context-and-owns-its-keys]] describes it.

In the split view, walk mode also uses R, to shut the doors. While a walk runs there, R shuts the
doors only and the selected stack does not turn. In the plan-only view R turns the stack even if the
3D view was left in walk mode, because no walk is running.

The tool's options strip gets a "Placement angle (deg)" field that sets the held rotation by
typing. The ghost turns at each entry that reads as an angle, before Enter, so a press on the plan
places the stack the user sees. That changes only the state of the tool and adds no undo step. The
field never rewrites the text during the edit, and an empty or invalid entry keeps the last held
angle. The inspector's "Angle (deg)" field already sets the rotation of a placed stack, and the two
labels differ so that the fields are never confused while a placed stack is selected and the tool
stays armed. R changes the number in the field wherever the focus is, and Enter keeps the focus in
the field. An angle field that nobody has edited commits nothing, so a held angle that is not a
round number (33.69 shown for 33.690067 degrees) stays exact when a user tabs through the field. The
chimney, stair, and furniture inspectors share that behavior.

Every angle field reads a plain decimal with an optional minus sign, such as "45", "-30", or ".5",
and ignores spaces around it. It refuses anything else, an empty field and "4,5" included, as the
roof's pitch field does. On Enter or when the focus leaves, a refused entry changes nothing: the text
stays, marked invalid, with the hint "Enter an angle in degrees, such as 45" tied to the field. The
mark goes away as soon as the text reads as an angle, or when the angle changes from outside, for
example by an undo.

### The finish

The chimney inspector gets a Finish section with the color picker that the roof inspector uses. A
stack has one surface (`chimney:<id>`), so the section has no "Applies to" choice. No pattern
family covers a stack yet, so the section shows no pattern picker until one does. Selecting a stack
makes its surface the paint target. Removing a stack already drops its paint, and one undo already
brings both back.

The color picker now shows which color is stored. The chip of that color is pressed
(`aria-pressed="true"`) and has a ring, and the other chips are not pressed. The wall, room, and roof
inspectors and the paint panel use the same picker, so they show it too. A pattern brings its own
colors, so with a pattern no chip is pressed.

Note (2026-12-26): a surface with a pattern now presses the chip that matches the first color of the
pattern, and a color pick changes that color and keeps the pattern. See
[[ADR-0296-a-cladding-is-a-finish-on-the-outdoor-faces-of-a-wall-with-one-default-for-each-story]],
decision 8.

### Owner decisions

1. The snap place: flush against the face on the pointer's side, and into the corner near a
   corner. This amends ADR-0275 decision 4.
2. The snap faces: every wall face on the active floor, inner and outer. The Roof tool snaps
   to outer faces only, because a roof covers the house from outside. A stack stands inside rooms
   as often as outside.
3. The bypass: Alt, and Alt+Enter from the keyboard. The keyboard spec suspends all snapping
   with held X. That key is not built yet, and the wall tools already use Alt, so the tool follows
   the wall tools until #1512 settles one modifier.
4. The turn: the stack turns with a wall only when it snaps; otherwise it keeps the held
   rotation, 0 by default. R and Shift+R step the rotation through the stops of its room, and a
   field takes a typed angle. This amends ADR-0275 decision 5.
5. The refusal tests the snapped center.

### Defaults this record takes

- With no room around the stack, the stops follow the nearest wall face, and with no walls they
  are quarter turns from 0.
- R while the ghost snaps changes the held rotation and the snap still wins. The tool says that the
  wall sets the angle there and names the held angle.
- The held rotation stays after a placement, whether by a press or with Enter.
- The held rotation goes back to 0 when the tool is armed again, as furniture rotation does.
- A run of R presses on a selected stack is one undo step, and a typed angle is not part of it.

### Open design questions

1. R against the Underlay letter. The keyboard spec reserves R as the Underlay tool letter and
   Shift+R as "arm Underlay and open its drawer". Neither is built. The one shipping binding
   that conflicts is walk mode in the split view, and the selection stands down there. The spec also
   reserves "R quarter-turn, Shift+R counter" as the one rotation grammar, which this record
   follows. The router of #1512 should rank a tool's own keys and the
   selection's keys above the tool letters, as it already lets tool letters yield during a drag.
2. A ghost that shows the stops. The tool could draw the room's square directions while R is
   in use. This record leaves the ghost as it is.

## Consequences

- A user can drop a stack against a wall, in a corner, or free in a room, and square it up with one
  or two keys instead of the inspector.
- Core gains a wall-face snap for a stack, the turn stops of a point on a floor, and a placement
  that takes a pose (a center and a rotation). The editor gains the bypass check, the options
  field, the selection turn hook, and the Finish section.
- The cache that holds the stack nodes also follows the porches, because a porch roof can stand under
  a stack. It keeps the same node list when an edit leaves every node as it was, such as a railing
  edit on a porch (#1688).
- No schema change and no new command: the turn on a selected stack dispatches `set-chimney`.

## Known limits and follow-ups

- A cut in a wall or a roof. The room cut is done: see
  [[ADR-0285-a-chimney-stack-cuts-its-footprint-out-of-the-rooms-on-each-floor-it-crosses]].
- #1512: moving the bypass check and the R keys onto the keyboard router.
- A ghost in a refused style, still open from ADR-0275.
- A masonry pattern family, so a stack can take a brick or stone pattern as a roof takes roofing.

## References

- Plan: `docs/plans/2026-12-18-chimney-stack-snap-turn-and-finish.md`.
- Spec: `docs/specs/2026-12-04-roofs-and-porches.md`, sections 9.1 and 12.1.
- Keyboard spec: `docs/specs/2026-07-06-keyboard-and-command-model.md`, section 3.
- [[ADR-0275-the-chimney-tool-places-one-stack-per-press-on-the-active-floor]]: the tool this record
  amends.
- [[ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces]]:
  the face snap this one follows.
- [[ADR-0254-a-chimney-stack-is-derived-as-one-segment-for-each-floor-it-crosses]]: the stack and
  its commands.

## Update (2026-12-26): a tool takes R before the walk

In the split view, R turns the ghost of the Chimney tool or of a chosen piece of furniture also while
a walk runs, and the doors stay as they are. With nothing to place, R shuts the doors, and a selected
stack still does not turn during a walk. See
[[ADR-0330-how-the-3d-camera-zooms-near-its-pivot-which-key-press-a-walk-takes-and-what-a-file-or-folder-reports]], rule 8.
