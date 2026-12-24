---
slug: decisions/ADR-0287-the-porch-tool-draws-a-rectangle-against-the-house-and-add-steps-arms-a-second-porch-tool
title: 'ADR-0287: The Porch tool draws a rectangle against the house, and "Add steps" arms a second porch tool'
type: decision
tags: [porches, tools, editor, plan-view, snapping, accessibility, keyboard, registries]
related:
  [
    decisions/ADR-0293-add-steps-previews-its-flight-at-the-pointer-and-the-keyboard-places-it-too,
    decisions/ADR-0289-a-selected-element-shows-the-handles-its-element-editor-defines,
    decisions/ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces,
    decisions/ADR-0273-a-registered-tool-shows-its-feedback-through-one-context-and-owns-its-keys,
    decisions/ADR-0272-a-tool-is-one-entry-in-a-tool-registry-and-its-readers-name-no-tool,
    decisions/ADR-0276-the-porch-inspector-adds-and-removes-a-flight-with-its-own-commands-and-a-move-never-fails,
    decisions/ADR-0260-a-porch-is-one-element-kind-and-its-node-carries-its-roof,
    decisions/ADR-0259-the-porch-core-lands-as-pure-functions-and-its-roof-is-a-roof-body,
    decisions/ADR-0227-an-unavailable-toolbar-control-stays-focusable-and-gives-its-reason,
    decisions/ADR-0115-keyboard-plan-authoring,
  ]
sourceFiles:
  [
    docs/plans/2026-12-18-porch-tool.md,
    docs/specs/2026-12-11-porch-views.md,
    docs/specs/2026-12-04-roofs-and-porches.md,
    core/porch/new-porch-steps.ts,
    core/porch/open-edge-at.ts,
    core/porch/porch-attachment.ts,
    core/registries/roof-presets.ts,
    core/roof/rectangle-roof.ts,
    editor/elements/element-editor.ts,
    editor/elements/porch/porch-editor.ts,
    editor/elements/porch/porch-steps-list.tsx,
    editor/elements/porch/use-porch-steps-session.ts,
    editor/elements/porch/use-steps-placement.ts,
    editor/elements/roof/use-roof-tool.ts,
    editor/plan/outline-corners.ts,
    editor/plan/use-corner-tool-keys.ts,
    editor/plan/use-corner-tool-pointer.ts,
    editor/plan/use-outline-corners.ts,
    editor/plan/use-rectangle-tool.ts,
    editor/tools/builtin-tools.ts,
    editor/tools/tool-feedback-context.ts,
    editor/plan/tool-feedback-layer.tsx,
    editor/shell/shell-providers.tsx,
  ]
status: current
updated: 2026-12-23
---

# ADR-0287: The Porch tool draws a rectangle against the house, and "Add steps" arms a second porch tool

## Status

Current. Built with the plan `docs/plans/2026-12-18-porch-tool.md`, for issue #1515. The owner
ruled on the plan's five open decisions on 2026-12-18. The edits to sections 3.3, 8, 9.2, and
decision 4 of `docs/specs/2026-12-11-porch-views.md` landed with this record. The handles on
a selected porch are a separate decision,
[[ADR-0289-a-selected-element-shows-the-handles-its-element-editor-defines]].

Amended on 2026-12-22 by
[[ADR-0293-add-steps-previews-its-flight-at-the-pointer-and-the-keyboard-places-it-too]] (issue
#1714). While "Add steps" is armed a see-through flight follows the pointer and snaps within the
snap radius plus the run of a new flight. The keyboard arms the placement, moves the flight with the
arrow keys, and adds it with Enter, so no press adds a flight at once. The paragraph "The tool needs
the plan" no longer holds: the placement stays armed in the 3D-only view and places from the 3D pane
in walk mode.

Amended on 2026-12-23 by the same record. A new porch has no steps, so the starting flight of "The
starting porch" and owner ruling 1 no longer hold. The sentences of the steps placement say "edge"
where this record quotes "side". ADR-0293 gives the present wording.

## Context

Section 3.3 of the porch-views spec describes a Porch tool, and section 8 describes an "Add steps"
button that arms one placement by click. Neither says how the tool fits the tool registry of
ADR-0272, what it refuses, or what the plan shows while a placement is armed. The spec put the
starting flight on the longest open edge, but issue #1515 puts it on the edge that faces away from
the house. The Roof tool (ADR-0274) already draws a rectangle by two corners that snap to wall
faces, and that code was private to the roof folder.

## Decision

### The tool

The Porch tool is one registry entry on the porch editor (`porchEditor.tool`). Its id is
`draw-porch`, its label "Porch", its icon the Phosphor `Bank`, and its cursor `crosshair`. Its chip
sits in the Draw section at order 3, after Roof. The id appears only in `editor/elements/porch/` and
in tests.

Two primary-button presses, or two activations of the keyboard candidate, draw a rectangle as the
Roof tool's do. The corners snap to the outer faces of the walls of the active floor, and the
rectangle runs square to the face the first corner snapped to. How the tool takes a corner from the
pointer and from the keyboard, and what it does after a refusal, is the rule in
[[ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces]],
"How a tool that draws by corners takes a corner". The code of the two-corner input sits in
`editor/plan/` under neutral names, and both tools import it. `useRectangleTool` holds the rule, and
the porch gives it its sentences ("Porch corner set", "Porch corner set on a wall face", "Porch corner
cleared") and the function that places a porch. The Porch tool draws a rectangle only, so it has no
choice of shape.

The tool hands the four corners to one core function, `porchPlacement(project, floorId, corners)`.
It takes any list of corners, so the L-shaped and wrap-around input of #1569 can feed the same
function. It returns the porch, or one of three refusals:

| Refusal            | Sentence                                |
| ------------------ | --------------------------------------- |
| `no-floor`         | `Choose a floor to draw a porch`        |
| `no-porch-fits`    | `No porch fits that rectangle`          |
| `inside-the-house` | `A porch cannot stand inside the house` |

`inside-the-house` holds when the rectangle overlaps the outer outlines of the rooms, summed over the
floor, by more than a strip 1 mm deep. A rectangle snapped against a wall face overlaps nothing. The
handles of a porch use the same test (ADR-0289). A refusal is a notice and nothing is added. The
first corner and the refused outline stay, so the next corner tries again.

A placed porch goes in one `floor/add-porch` command, so one undo step removes it. It is selected,
the live region says "Porch placed", and the tool stays armed, as the Roof tool does. Arming the
tool leaves "Roof lines" as it is, because the deck and the steps are drawn below the walls and
show without it.

### The starting porch

`startingPorch({ id, corners, walls, period })` marks the edges with `withAttachedEdges` and takes
the deck drop, supports, railing, and roof from the porch preset of the floor's effective period
(`core/registries/porch-presets.ts`, `porchPresetFor`). The preset carries a roof form, and the roof
edge kinds come from `edgeKindsForForm`. The document stores values and never a preset id.

The one starting flight goes to the middle of the longest open edge that shares no corner with an
attached edge. On a porch along one wall that is the edge opposite the wall, the edge that faces
away from the house. When every open edge touches an attached edge, or no edge is attached, the
flight goes to the longest open edge. This replaces "centered on the longest open edge" in decision
4 of the porch-views spec. The two rules differ only on a porch deeper than it is wide.

> Amended by [[ADR-0293-add-steps-previews-its-flight-at-the-pointer-and-the-keyboard-places-it-too]]
> on 2026-12-23. `startingPorch` returns no steps. The rule for the edge above places no flight any
> more. Core still uses its test, an open edge that shares no corner with an attached edge, to choose
> the roof edges of a shed porch with arms.

`withNewPorchSteps(porch, at)` gains the optional place of section 9.4: an edge id and a position
along it.

### "Add steps" arms a second porch tool

`ElementEditor` gains `secondaryTools?: readonly ToolEntry[]`, the tools of a kind that some
control other than a chip arms. `BUILTIN_TOOLS` lists them right after the kind's own tool. The
porch editor registers one: id `place-porch-steps`, label "Add steps", cursor `crosshair`, and no
chip, as Calibrate has none.

A pointer click on "Add steps" in the inspector arms that tool, and the live region says "Click an
open side of the porch to add steps". The button tells a pointer click from a keyboard activation by
the click's `detail`. A keyboard activation adds the flight at once at the middle of the longest
open edge with none, so that path needs no pointing, and the live region says "Steps added". When
every open edge holds a flight, the new flight goes to the longest open edge that still has room for
one, in the free stretch nearest its middle. An open edge can hold more than one flight, and the
button is unavailable only when no open edge has room, with the reason "No open side has room for
steps". Enter or Space on the focused button is a keyboard activation with a screen reader running
too. A screen reader's own activation command is different: some readers send a click that counts as
a pointer press, and that click arms the tool.

While the tool is armed, a click within the snap radius plus the run of a new flight of an open
edge of the selected porch that has room for one more flight adds the flight the ghost shows there,
centered on the click and moved to fit, in one `floor/add-porch-steps` command (amended by
[[ADR-0293-add-steps-previews-its-flight-at-the-pointer-and-the-keyboard-places-it-too]], which
added the ghost and this reach). The live region says "Steps added" and the tool returns to Select.
A click anywhere else adds nothing, shows "Steps go on an open side", and leaves the tool armed.
Escape returns to Select. The tool also returns to Select when the selection stops being one porch.

Enter or Space on "Add steps" while the steps tool is armed adds the flight at the same place as
from Select. The live region says "Steps added" and the tool returns to Select, so an armed
placement can be finished without a pointer. While another tool is armed, for example the Porch tool
right after it placed a porch, the same key adds the flight and says "Steps added", and that tool
stays armed.

The tool needs the plan. In the 3D-only view there is no plan to click on, so a pointer click on
"Add steps" adds the flight at once and arms nothing. A switch to the 3D-only view while the tool is
armed returns to Select and keeps the porch selected. A layer in `editor/shell/shell-providers.tsx`
does this for every tool that works on the selected element. The tool cannot do it, because it
unmounts with the plan, and neither can the porch inspector, because its pane can be collapsed.

### Which open edge a click finds

`openEdgeAt` finds the open edge nearest the click. Every open edge within the length tolerance of
that least distance ties with it, as happens at a corner, or at the center of a square porch. The
tie is decided in three steps:

1. If any of the tied edges has room for one more flight, only those with room stay.
2. Of the edges left, those whose previous edge is not also left stay, if there are any. The
   previous edge is the one before it along the outline wound counterclockwise, so at a corner of
   two open edges with room the edge that ends there wins.
3. The edge whose id sorts first wins.

The rule looks at all the tied edges together. Comparing them two at a time went in a circle when
three edges tied, and the edge found then depended on which way the outline was stored and where it
began.

### The plan marks the open edges

`ToolFeedback` gains `marks?: readonly (readonly [Point, Point])[]`, segments that a tool marks on
the plan. `ToolFeedbackLayer` draws each one as a line. While the steps tool is armed, it marks the
open edges of the selected porch that have room for a flight. The feedback context stays the one
channel a tool draws through (ADR-0273).

### Owner rulings, 2026-12-18

1. The starting flight faces away from the house, as #1515 says, and not toward the longest open
   edge. Replaced on 2026-12-23 by ruling 10 of ADR-0293: a new porch has no steps.
2. A rectangle that overlaps a room is refused.
   [[ADR-0281-a-porch-outline-may-have-inside-corners-and-its-roof-is-one-body-for-each-maximal-rectangle]]
   replaces this with a cut at the walls. The refusal stays where the cut leaves no single outline.
3. The chip goes in the Draw section, after Roof.
4. "Add steps" arms a second porch tool with no chip, through `ElementEditor.secondaryTools`, and
   not a mode of the Porch tool.
5. The handles of section 3.5 are built with this plan through a hook any element kind can use
   (ADR-0289).

## Consequences

- A user draws a porch from the pointer or the keyboard, hears what happened, finds its proxy, and
  adds steps where they click.
- No branch on a tool id is added in `editor/plan/` or `editor/tools/`. The Roof and Porch tools
  share one two-corner input.
- Core gains `builtinPorchPresets`, `porchPresetFor`, `startingPorch`, `porchPlacement`,
  `openEdgeAt`, `freeOpenEdgeSegments`, and the place argument of `withNewPorchSteps`. There is no
  schema change.
- `secondaryTools` is the smallest step toward a kind that owns more than one tool. The tool
  contract of #1512 may replace it.

## Known limits and follow-ups

- A screen reader's own activation command may send a click with a click count. "Add steps" then
  arms the tool and adds no flight, and the steps tool has no keyboard candidate to finish with.
  Enter or Space on the focused button still adds the flight at once. No screen reader has been run
  against this yet.
- The tool draws rectangles only. L-shaped and wrap-around porches (#1564, #1569) come from the cut
  at the walls and from "Add arm", which
  [[ADR-0281-a-porch-outline-may-have-inside-corners-and-its-roof-is-one-body-for-each-maximal-rectangle]]
  records.
- The preset values are first guesses (roofs and porches spec, question 11).
- The marks are drawn in the outline's color. A separate style can come with the refusal style of
  the chimney plan.

## References

- Plan: `docs/plans/2026-12-18-porch-tool.md`.
- Spec: `docs/specs/2026-12-11-porch-views.md`, sections 3.3, 8, 9.2, 9.4, and decisions 4 and 6.
