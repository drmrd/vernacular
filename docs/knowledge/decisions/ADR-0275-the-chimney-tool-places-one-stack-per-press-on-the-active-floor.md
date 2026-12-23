---
slug: decisions/ADR-0275-the-chimney-tool-places-one-stack-per-press-on-the-active-floor
title: 'ADR-0275: The Chimney tool places one stack for each press on the active floor'
type: decision
tags: [chimneys, tools, editor, plan-view, keyboard, accessibility, public-beta]
related:
  [
    decisions/ADR-0254-a-chimney-stack-is-derived-as-one-segment-for-each-floor-it-crosses,
    decisions/ADR-0273-a-registered-tool-shows-its-feedback-through-one-context-and-owns-its-keys,
    decisions/ADR-0272-a-tool-is-one-entry-in-a-tool-registry-and-its-readers-name-no-tool,
    decisions/ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces,
    decisions/ADR-0115-keyboard-plan-authoring,
    decisions/ADR-0155-keyboard-and-command-model,
    decisions/ADR-0288-a-new-chimney-stack-snaps-flush-to-a-wall-face-and-r-turns-it-square-to-its-room,
  ]
sourceFiles:
  [
    docs/plans/2026-12-17-chimney-tool.md,
    docs/specs/2026-12-04-roofs-and-porches.md,
    core/chimney/chimney-placement.ts,
    core/chimney/chimney-overlap.ts,
    core/chimney/chimney-footprint.ts,
    core/commands/handlers/chimney-commands.ts,
    editor/elements/chimney/chimney-tool.ts,
    editor/elements/chimney/use-chimney-tool.ts,
    editor/elements/chimney/use-chimney-tool-keys.ts,
    editor/elements/chimney/chimney-tool-messages.ts,
    editor/tools/tool-sections.ts,
    editor/plan/keyboard-guard.ts,
    editor/plan/keyboard-candidate.ts,
    editor/plan/use-escape-to-select.ts,
    e2e/tests/journeys/place-chimney-stack.spec.ts,
  ]
status: current
updated: 2026-12-23
---

# ADR-0275: The Chimney tool places one stack for each press on the active floor

## Status

> Amended by
> [[ADR-0288-a-new-chimney-stack-snaps-flush-to-a-wall-face-and-r-turns-it-square-to-its-room]]
> on 2026-12-18. Owner decisions 4 and 5 no longer hold: a new stack snaps flush to a wall face
> and turns with it, Alt places it at the raw point, and R and Shift+R step its rotation. The
> rest of this record stands.

Current. Built for issue #1558, the Chimney tool of section 12.1 of the roofs and porches spec. It is
one more registered tool, so it uses the registry of
[[ADR-0272-a-tool-is-one-entry-in-a-tool-registry-and-its-readers-name-no-tool]] and the feedback
context and key ownership of
[[ADR-0273-a-registered-tool-shows-its-feedback-through-one-context-and-owns-its-keys]], as the Roof
tool of
[[ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces]]
does. It places the stacks that
[[ADR-0254-a-chimney-stack-is-derived-as-one-segment-for-each-floor-it-crosses]] derives, and the
keyboard follows [[ADR-0115-keyboard-plan-authoring]]. It supersedes none of them. The six owner
decisions below are defaults the owner may revisit. The spec change lands with this record.

Note, 2026-12-23: the refusal below is replaced by a rule of the project, `chimney/no-overlap`
(decision 10 of
[[ADR-0282-undo-steps-record-replaced-slices-and-transactions-replace-coalescing]]). Two stacks that
stand on a shared floor may touch and may not overlap. The commands that add, change, or move a stack
enforce it.

- A press is refused when the new stack would cut into a standing one, also when the pressed point
  lies beside that stack. The sentence is still "A chimney already stands there". A new stack that
  only touches another is placed.
- Two stacks that share no floor may overlap in plan, so a press over a stack that ends below the
  active floor places one.
- An inspector edit, a turn, or a move that would put one stack on another is refused. The size
  fields show "The chimney would cut into another chimney". A refused drag, a refused turn with R, and
  a refused choice of base floor do not say why yet. The last statement of "The refusal" below, that
  such an edit may do so, no longer holds.
- Two stacks that a stored plan already holds in overlap can still be edited, moved together, and
  moved apart. Only a change that makes the overlap larger is refused.

`chimneyPlacement` asks `cutsIntoAnotherStack` in `core/chimney/chimney-overlap.ts`, the function
behind the rule, and has no test of its own.

## Context

ADR-0254 gave a stack a model, a command (`project/add-chimney`), a scene derivation, and an
inspector, and left the tool for later. The chip in the tools panel stayed a planned placeholder.
Nothing in the editor could create a stack, so the only way to get one was to edit the file.

## Decision

### The tool

The tool is one registry entry on the chimney editor (`chimneyEditor.tool`, built in
`editor/elements/chimney/chimney-tool.ts`). Its id is `place-chimney`, its label "Chimney", its icon
`Buildings`, and its cursor `crosshair`. Its chip sits in the Period section at order 1, between
Fireplace and Stairs, and the placeholder row left `TOOL_PLACEHOLDERS` in
`editor/tools/tool-sections.ts`. In `BUILTIN_TOOLS` it lands between Stairs and Roof. The id appears
only in `editor/elements/chimney/` and in tests.

### One press places a stack

A primary-button press places one stack centered on the pressed point, in one `project/add-chimney`
command and so one undo step. The stack has the defaults of spec section 8.2: 610 by 610 mm, 914 mm
above the roof, rotation 0. It is built before the command is sent, by `chimneyPlacement` in
`core/chimney/chimney-placement.ts`, so the command carries the id and the measures and replays the
same on any machine. The new stack becomes the selection and has its proxy in the accessible overlay.
The tool stays armed, as the Stairs and Roof tools do. A tap with no pointer move before it places at
the tap. A press of another button places nothing, and with no active floor a press places nothing.

The base floor is the active floor. The stack starts there and shows on that floor and each floor
above it, never below.

The point is raw. The tool does not snap, does not look at walls or rooms, and does not turn the
stack. A stack placed over a wall or a room cuts neither (spec section 8.2), and a stack with no roof
over it is placed without comment, because the inspector already says "A chimney with no roof over
it".

### The refusal

`chimneyPlacement` gives either the stack or a reason: `no-floor` or `occupied`. A point is
`occupied` when it lies inside the footprint of any stack of the project, whatever its base floor.
The test uses the footprint polygon (`chimneyFootprintCorners`), not its bounding box, so a point
near the corner of a turned stack is judged by the turned square. A press there adds nothing, leaves
the selection as it was, and shows the notice "A chimney already stands there". The notice stands
until the next press or key the tool handles, as the Roof tool's notices do. It is the only refusal
that speaks. `no-floor` stays silent, since the tool has no floor to place on.

Only the center of a new stack is tested. Two stacks may touch or partly overlap, and a move or an
inspector edit may still put one on another.

### The ghost

The ghost is the outline of the tool feedback of ADR-0273: the footprint of the stack a press at that
point would place (`placedChimneyFootprint`), drawn by `ToolFeedbackLayer` with the candidate marker.
The canvas drawing code does not change. The ghost follows the last input. A pointer move puts it
under the pointer, an arrow key puts it on the candidate, and a pointer that leaves the plan returns
it to the candidate. It stays through a refused press, a placement, and a change of floor, and a
change of tool removes it. The ghost looks the same over a stack that already stands.

### The keyboard

The tool owns one key listener, `useChimneyToolKeys`, built on `useArmedToolKeydown` and the shared
guards, until the keyboard router of #1512 lands. The candidate starts at the plan origin. An arrow
key moves it by `CANDIDATE_STEP_MM` (100 mm) and says "Candidate at 100, 0". Enter places a stack at
the candidate exactly as a press there would. With no active floor the tool does not claim Enter, so
the key goes on to whatever else would take it. A key typed in a text field, on a focused button, or
on an overlay proxy places nothing, as ADR-0155 and the guards require.

Two helpers the Roof tool had kept private moved to `editor/plan/` for both tools to use:
`keyBelongsElsewhere` is in `editor/plan/keyboard-guard.ts` and `candidateSentence` is in
`editor/plan/keyboard-candidate.ts`. Moving them changed no behavior.

### Escape

The tool has nothing in progress to drop, so it handles no Escape and never claims the key. Escape
leaves the tool through `useEscapeToSelect`, which returns to Select and removes the ghost, as
ADR-0273 describes for a tool that does not claim it.

### What the live region says

A placed stack is announced with "Chimney placed", from a press or from Enter. The sentence is
transient: it wins over the selection text "Selected Chimney 1" until the next pointer move, which
retires it and puts the ghost under the pointer. An arrow key replaces it with the candidate
sentence. The refusal is a notice, not an announcement, and it is spoken when it appears. The plan
keeps its one live region.

### Owner decisions

The plan took six product decisions as defaults, and the owner may revisit any of them.

1. **The chip goes in the Period section** where the planned chip sat, between Fireplace and Stairs,
   labeled "Chimney". The alternative was the Draw section beside Roof.
2. **The base floor is the active floor,** as the issue says. A stack placed on an upper floor shows
   on no floor below it. The alternative was the lowest floor whichever floor is active.
3. **A press inside a standing stack is refused** with "A chimney already stands there". A double
   press or two Enters would otherwise put one stack exactly on another, and the 3D view would show
   two coincident bodies. Refusing now and allowing more later only adds behavior. The alternative
   was to place it anyway, as furniture and stairs do.
4. **The point does not snap.** The stack is centered on the raw point, as furniture and stairs are.
   The alternatives were the wall-face snap of the Roof tool or the snap of the move drag.
5. **A new stack has rotation 0,** and the user turns it in the inspector's angle field. The
   alternatives were to follow the nearest wall or to add a key that turns the ghost.
6. **The tool stays armed and selects the new stack,** as the Stairs and Roof tools do. The
   alternative was to return to Select.

### Open design questions

1. **A ghost that shows a refusal.** The ghost does not change over a standing stack, and the reason
   comes on the press. A ghost in a refused style needs a new field on the tool feedback and would
   serve the Porch tool (#1515) too.
2. **Where the keyboard candidate starts.** At the plan origin, as for every other tool. A change
   should cover every tool at once.
3. **The ghost before the pointer enters the plan.** It stands on the candidate, so a mouse user
   sees it at the origin for a moment. Hiding it until the first input is the alternative.
4. **A notice that stays.** The refusal stands until the next press or key. Marking it transient is
   the alternative.

## Consequences

- A user places a stack with one press or from the keyboard, hears "Chimney placed", and finds a
  proxy named "Chimney 1" on each floor the stack crosses. The journey "places a chimney stack with
  a press in one undo step, then places one from the keyboard" covers both ways.
- The tool added no branch on a tool id in `editor/plan/` or `editor/tools/`, and no schema change.
  Core gains `chimneyPlacement` and `placedChimneyFootprint`.
- The Chimney chip is available. The Fireplace chip is still planned.

## Known limits and follow-ups

- #1311: a chimney breast and any cut in a wall, room, or roof.
- Handles on a selected stack, a snap on placement, and a key that turns the ghost.
- A sentence for a drag, a turn, or a base floor that is refused because one stack would cut into
  another.
- #1528 and #1512: moving this tool onto the tool contract and the keyboard router.

## References

- Plan: `docs/plans/2026-12-17-chimney-tool.md`.
- Spec: `docs/specs/2026-12-04-roofs-and-porches.md`, sections 8.2, 12.1, and 12.4.
- [[ADR-0254-a-chimney-stack-is-derived-as-one-segment-for-each-floor-it-crosses]]: the stack, its
  command, and its derivation.
- [[ADR-0273-a-registered-tool-shows-its-feedback-through-one-context-and-owns-its-keys]]: the
  feedback context and the tool's keys.
- [[ADR-0272-a-tool-is-one-entry-in-a-tool-registry-and-its-readers-name-no-tool]]: the registry.
- [[ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces]]:
  the tool this one follows.
- [[ADR-0115-keyboard-plan-authoring]]: keyboard authoring.
- [[ADR-0155-keyboard-and-command-model]]: a focused control owns its keys.
