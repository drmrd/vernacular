---
slug: decisions/ADR-0243-one-wall-run-shared-by-keyboard-and-pointer
title: 'ADR-0243: One wall run is shared by the keyboard and the pointer, and a drag draws a segment'
type: decision
tags: [editor, plan, wall-tool, drawing, keyboard, pointer, touch, accessibility]
related:
  [
    decisions/ADR-0055-chained-polyline-wall-drawing,
    decisions/ADR-0060-immediate-commit-wall-drawing,
    decisions/ADR-0115-keyboard-plan-authoring,
    decisions/ADR-0155-keyboard-and-command-model,
  ]
sourceFiles:
  [
    docs/plans/2026-12-02-wall-tool-press-drag-release.md,
    editor/plan/use-wall-run.ts,
    editor/plan/use-wall-press-drag.ts,
    editor/plan/drag-threshold.ts,
    editor/plan/wall-key-handler.ts,
    editor/plan/wall-tool.ts,
    editor/plan/use-plan-authoring.ts,
    editor/plan/use-plan-interaction.ts,
    editor/plan/compose-pointer-handlers.ts,
    editor/plan/plan-view.tsx,
    e2e/tests/wall-drawing.spec.ts,
  ]
status: current
updated: 2026-12-20
---

# ADR-0243: One wall run is shared by the keyboard and the pointer, and a drag draws a segment

## Status

Current. The owner ruled on the plan's open questions on 2 December 2026: a click threshold in
canvas pixels, a larger threshold for touch and pen with `pointercancel` handled, no new preview
for a drag, a run that stays open after a release, and a keyboard candidate that follows each
placed corner. Landed with the branch `feat/wall-tool-press-drag-release` (issues #597 and #583).
Design specification section 5.7 of `docs/specs/2026-11-14-architecture-refactor-round.md` asks
for one machine per tool that takes both pointer and keyboard input; this record applies that to
the wall tool.

Updated on 20 December 2026. The gesture primitive of ADR-0283 now owns the drag threshold of every
plan drag, in `editor/plan/drag-threshold.ts`. The marquee starts after 4 pixels of travel for a
mouse and 10 for touch and pen, no longer after 50 millimeters, and every drag on the primitive
ends on a `pointercancel`. Where the consequences below say otherwise, they describe the code
before that change.

## Context

ADR-0115 gave the keyboard its own wall run, kept apart from the pointer's, to leave the tested
pointer hook alone. Both runs used the pure transitions of `editor/plan/wall-tool.ts`, but each
held its own `WallToolState`, and both window listeners saw every key. Mixing the inputs went
wrong in several ways. A click at A followed by Enter ended the pointer run and then anchored an
invisible keyboard run at the candidate, which was still at the origin. A corner placed with Enter
and a click after it started two runs with no wall between them. Backspace reached only the
pointer run, so it could not step back a keyboard segment. A keyboard commit also moved the scene
graph, so the pointer run's history guard read the keyboard's walls as someone else's work and
refused to undo.

A press, a drag, and a release also drew nothing. The press placed a corner as a click does, the
drag moved only the rubber band, and the release was ignored. The wall appeared only on the next
click, which surprised anyone who drags to draw, and on a touch screen a drag is the only way to
see the rubber band before a corner is committed, since touch has no hover.

## Decision

### The plan view owns one wall run

`PlanView` creates one `WallRun` with `useWallRun` (`editor/plan/use-wall-run.ts`) and passes it
to both `usePlanInteraction` and `usePlanAuthoring`. Neither input owns it. A click, an Enter, and
a released drag each place a corner through `placeCorner`. Backspace, Escape, Enter on the
draw-from corner, and a double-click act on the same run, whichever input placed its corners. The
history ownership that guards Backspace (ADR-0060) moves into the run, so it covers keyboard
segments too. The run ends, keeping its walls, when the tool or the active floor changes.

One listener answers the run keys: the authoring key router, through `handleWallKey` in
`editor/plan/wall-key-handler.ts`. `useWallKeyboard` is no longer called. Its file stays until
the shared tool keydown guard lands, and is removed after that.

### Enter places a corner at a candidate that follows each placed corner

Enter has one meaning under the wall tool: it places a corner at the keyboard candidate. After
any corner is placed, by either input, the candidate moves onto it. So Enter right after a click
lands on the draw-from corner and ends the run, as Enter did for pointer users before, and the
arrow keys then Enter draw a segment from the clicked corner. The cost is that a keyboard user who
also clicks finds the candidate moved to the clicked corner.

### Press, drag, and release draws a segment

The press places its corner through the click path. If the pointer then travels past the click
threshold while a button is held, the release places a second corner at the snapped release
point. A drag from A to B therefore draws one wall from A to B as one undo step and leaves the run
open at B, so chains still work as ADR-0055 describes. The rubber band and the live length readout
already follow the pointer from the draw-from corner, which during a drag is the press corner, so
a drag has no preview of its own. The canvas captures the pointer when the press becomes a drag
and not at the press, which leaves a plain click untouched and still delivers a release that
lands outside the canvas.

The threshold is measured in canvas CSS pixels between the press and the current pointer
position, so it does not change with zoom. It is 4 pixels for a mouse and 10 for touch and pen,
since a fingertip or a pen wobbles more; any other pointer type uses the mouse value. A travel of
exactly the threshold counts as a drag. The decision is latched: once a press has crossed the
threshold it stays a drag, even if the pointer comes back. A press that never crosses it changes
nothing at release, so clicks and double-clicks behave as before.

The pending press is dropped in three cases. A `pointercancel` drops it, so a gesture the browser
takes over places nothing and the corner placed at the press stays. The press is also dropped when
the run ends (Enter, Escape, a double-click, a closed loop) and when the scope changes (a change of
tool or floor resets the run, which takes the press with it). In each case the later release
places nothing. A latched drag released on the active corner, which is the press corner, also
places nothing and keeps the run open. Without that check the same point placed again would end
the run, which is right for a click on the last corner and wrong for a drag that came back. A
release on the first corner of a run with three or more corners closes the loop, as a click there
does.

## Consequences

- Mixed sequences of clicks, drags, Enter, Backspace, and Escape build one run. A keyboard user
  and a pointer user see the same walls, the same rubber band, and the same snapping origin.
- The section of ADR-0115 that kept the keyboard wall run self-owned no longer holds for walls.
  The dimension tool still keeps its own run for each input.
- The wall tool is the only tool that handles `pointercancel`. The other tools still ignore it,
  which is tracked separately.
- The marquee drag uses a threshold of 50 world millimeters (`MARQUEE_DRAG_THRESHOLD_MM` in
  `editor/plan/select-gesture.ts`), which grows on screen as the user zooms in, so the two drag
  rules differ for now. Issue #589 plans one gesture primitive that owns a drag threshold for
  every tool, and may move this threshold onto it.
- `e2e/tests/wall-drawing.spec.ts` covers a real mouse drag that draws a wall which survives
  autosave and reload, a two-pixel jitter that draws none, and a click right after a drag, inside
  the double-click window, that keeps the run open. jsdom cannot show pointer capture, so these
  journeys are the only check of it.

## References

- ADR-0055 (chained polyline drawing) and ADR-0060 (immediate commit, Backspace through history,
  a click on the active corner ends the run).
- ADR-0115 (the keyboard candidate and the keyboard authoring path).
- ADR-0155 (the keyboard and command model, including which listener owns Enter).
- Implementation plan: `docs/plans/2026-12-02-wall-tool-press-drag-release.md`.
