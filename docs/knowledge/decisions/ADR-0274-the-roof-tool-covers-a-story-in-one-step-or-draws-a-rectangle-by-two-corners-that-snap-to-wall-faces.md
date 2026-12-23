---
slug: decisions/ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces
title: 'ADR-0274: The Roof tool covers a story in one step or draws a rectangle by two corners that snap to wall faces'
type: decision
tags: [roofs, tools, editor, plan-view, snapping, accessibility, keyboard, public-beta]
related:
  [
    decisions/ADR-0273-a-registered-tool-shows-its-feedback-through-one-context-and-owns-its-keys,
    decisions/ADR-0272-a-tool-is-one-entry-in-a-tool-registry-and-its-readers-name-no-tool,
    decisions/ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle,
    decisions/ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity,
    decisions/ADR-0227-an-unavailable-toolbar-control-stays-focusable-and-gives-its-reason,
    decisions/ADR-0115-keyboard-plan-authoring,
  ]
sourceFiles:
  [
    docs/plans/2026-12-17-roof-tool.md,
    docs/specs/2026-12-04-roofs-and-porches.md,
    core/roof/cover-story.ts,
    core/roof/floor-story-cover.ts,
    core/roof/rectangle-roof.ts,
    core/roof/roof-on-corners.ts,
    core/roof/roof-footprint.ts,
    core/roof/placed-roof-bodies.ts,
    core/geometry/outline-snap.ts,
    editor/elements/roof/roof-tool.ts,
    editor/elements/roof/roof-tool-options.tsx,
    editor/elements/roof/roof-tool-messages.ts,
    editor/elements/roof/use-roof-tool.ts,
    editor/elements/roof/use-roof-outline-tool.ts,
    editor/plan/outline-corners.ts,
    editor/plan/use-corner-tool-keys.ts,
    editor/plan/use-corner-tool-pointer.ts,
    editor/plan/use-outline-corners.ts,
    editor/plan/use-rectangle-tool.ts,
    editor/viewport/view-overlay-context.ts,
    e2e/tests/journeys/draw-a-roof.spec.ts,
  ]
status: current
updated: 2026-12-23
---

# ADR-0274: The Roof tool covers a story in one step or draws a rectangle by two corners that snap to wall faces

> Amended by [[ADR-0286-an-edge-courtyard-leaves-its-garden-walls-bare-and-the-roof-tool-draws-an-outline-by-its-corners]]
> on 2026-12-18. The tool gains a "Corners" shape that places a convex outline, and the
> roof inspector gains an "Against a wall" checkbox for each side. A side the tool places along a
> wall that rises above the roof becomes abutting by itself.

## Status

Current. Built for issue #1551, the first tool of section 12.1 of the roofs and porches spec. It
uses the feedback context and the key ownership of
[[ADR-0273-a-registered-tool-shows-its-feedback-through-one-context-and-owns-its-keys]]. It puts
the cover of [[ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle]]
behind a button, which now carries a dated note that points here. The spec changes listed below
land with it.

Note, 2026-12-17: `floorStoryCover` now leaves a Courtyard or Light Well room open
([[ADR-0277-a-room-purpose-can-mark-a-room-open-to-the-sky-and-cover-this-story-leaves-it-open]]).

Note, 2026-12-23: decisions 2 and 5 are narrowed. A roof is refused only when it has the same outline
as another roof on its floor. The project now holds that as a rule, `roof/distinct-footprint`
(decision 10 of
[[ADR-0282-undo-steps-record-replaced-slices-and-transactions-replace-coalescing]]), and the commands
that add a roof, set its outline, or move it enforce the rule. Two outlines are the same when they
have the same corners, wherever each one starts. Pitch, overhang, edge kinds, and plate height do not
count. For the user this means:

- A rectangle or an outline under a roof with another outline is placed. It may show no line of its
  own in the plan. It is selected and announced, and one undo removes it. "A roof already covers that
  rectangle" now appears only for a rectangle that repeats a roof.
- "Cover this story" works on a story that has a roof drawn by hand. "This story already has a roof"
  appears when one of the new roofs would repeat one that stands, so a second cover is still refused.
  That reason is now checked last, after the five from `storyCover`.
- After a cover with several roofs, deleting one of them and covering again is refused, because the
  others would repeat. Undo, or a rectangle drawn in the gap, brings the missing roof back.
- A drag or an arrow key that would put a roof on the outline of another is refused, and the plan shows
  and speaks "Another roof on this floor already has this outline".

The tool and the cover both ask `repeatsRoofFootprint` in `core/roof/roof-footprint.ts`, the function
behind the rule. `isRoofCovered`, its file, and `roof-covered-on-floor.ts` are gone. The text below
describes the tool as first built.

## Context

Since ADR-0245 a roof has been an authored convex body, and since ADR-0267 `coverStoryRoofs` could
cover a convex or a right-angle story. Nothing in the editor called it, and there was no way to draw
a roof by hand. When `coverStoryRoofs` refused a story it returned an empty list and gave no reason.

## Decision

### The tool

The tool is one registry entry on the roof editor (`roofEditor.tool`). Its id is `draw-roof`, its
label "Roof", and its cursor `crosshair`. Its chip sits in the Draw section at order 2, after Wall
and the Door and Window chips. It lands between Stairs and Calibrate in `BUILTIN_TOOLS`. The id
appears only in `editor/elements/roof/` and in tests.

### "Cover this story"

The tool's options in the tool rail hold one button, "Cover this story". It calls
`floorStoryCover(project, floorId)` (`core/roof/floor-story-cover.ts`), which takes the floor's
rooms as the scene graph derives them, the pitch and overhang of the floor's period
(`roofPresetFor` and `resolvePeriod`), and the new `storyCover` in `core/roof/cover-story.ts`.
`storyCover` gives the same bodies as `coverStoryRoofs`, or the reason there are none.
`coverStoryRoofs` keeps its signature and results. The roofs go in one `floor/add-roofs` command,
so one undo step removes them, and the new roofs become the selection. The live region says "Story
covered with 1 roof" or "Story covered with 3 roofs".

A refused story shows one of six notices, from `editor/elements/roof/roof-tool-messages.ts`:

| Reason              | Sentence                                                  |
| ------------------- | --------------------------------------------------------- |
| `has-roofs`         | `This story already has a roof`                           |
| `no-rooms`          | `This story has no rooms to cover`                        |
| `slanted-side`      | `This story has a slanted side. Draw its roof by corners` |
| `separate-outlines` | `The rooms of this story do not form one outline`         |
| `short-side`        | `A side of this story is too short to roof`               |
| `roof-rule`         | `No roof fits this story`                                 |

`has-roofs` is checked first, on any roof the floor already holds. The other five come from
`storyCover`. With no active floor the button does nothing.

A sentence shown from the tool rail keeps the keyboard candidate and drops the corners the plan
had set (`editor/elements/roof/roof-tool-options.tsx`, and `useDropCornersOnFeedbackShownElsewhere`
in `editor/plan/use-outline-corners.ts`). The first press that sets a corner clears any standing notice.

### A rectangle by two corners

Two primary-button presses draw a roof. The first sets a corner and the second places a hip roof
with every edge an eave on the rectangle the two corners span, with the period's pitch and
overhang. Enter sets the corners too. The next section says how both inputs take a corner. After a
roof is placed the tool stays armed, as the Stairs tool does, the new roof is selected, and the live
region says "Roof placed".

**Snap targets.** While snapping is on, a corner snaps to the corners and sides of the outer
polygons of the active floor's rooms. A room with no outer polygon gives its own polygon. These
are the outer faces of the walls, the same lines "Cover this story" reads. The radius is the snap
radius in pixels at the current zoom. The pure function `snapToOutlines`
(`core/geometry/outline-snap.ts`) picks the nearest corner within the radius, else the nearest
point on a side. A corner wins over a side, a side is a segment and not a line, and of two equal
candidates the first in order wins. The Porch tool uses it too (ADR-0287).

**Direction.** The rectangle's sides run parallel and square to the side the first corner snapped
to, else the side the second corner snapped to, else the plan axes (`roofRectangleCorners` in
`core/roof/rectangle-roof.ts`). A house drawn at an angle gets a roof at that angle.

**Refusals.** Two refusals keep the first corner:

- `No roof fits that rectangle`, when the corners share a line along or across the direction or the
  roof rules refuse the body (`rectangleRoof` returns `undefined`);
- `A roof already covers that rectangle`, when the existing roofs would hide the whole new roof. The
  test places the candidate on its floor last in the joined pass of ADR-0267 and refuses it when it
  draws no line of its own (`isRoofCovered` in `core/roof/roof-covered.ts`). A porch roof or a roof
  on another floor counts.

### How a tool that draws by corners takes a corner

This rule holds for both shapes of the Roof tool and for the Porch tool (ADR-0287). The other
records point here. `useRectangleTool` in `editor/plan/` carries it for a rectangle, and each tool
gives the hook its sentences and its place function. The Corners shape has a hook of its own in
`editor/elements/roof/` with the same candidate, keys, and pointer. The Wall tool keeps the rule of
ADR-0243.

**The candidate.** The candidate is the point where Enter sets the next corner, and the plan draws it
as a dot. Once a corner is set, the outline ends at the corner that Enter would set. The candidate
starts at the plan origin, and the last input moves it:

- A pointer move or a press rests it on the snapped corner under the pointer.
- An arrow key moves it by `CANDIDATE_STEP_MM` (100 mm) from where it is, and the live region says
  "Candidate at 100, 0". The outline follows it until the pointer moves again.
- Enter rests it on the corner it sets.

A browser can send a move event while the pointer rests. Such an event changes nothing. A pointer
move says nothing. It leaves the sentence or notice on the plan as it is, except for "Roof placed"
and the other passing sentences, which it clears.

**A press and Enter do the same.** Each one sets a corner and says "Roof corner set" or "Roof corner
set on a wall face". A held Enter sets one corner.

- A second corner of a rectangle on the first one sets nothing and says nothing, and the first corner
  stays. Enter then leaves the candidate at its point, so the arrow keys can step away from a wall
  face that the candidate snaps to. In Corners the same input tries to close the outline, and the tool
  refuses with "A roof needs at least three corners".
- A refused shape keeps the corners set. The plan shows the refused outline and the reason, and the
  next press or Enter tries again.
- After a placement the next corner starts a new outline. The tool stays armed.
- Without an active floor nothing is set, and the plan shows "Choose a floor to draw a roof".

Escape with a corner set drops every corner, says "Roof corner cleared", and claims the key. Escape
at rest returns to Select. A change of floor drops the corners. The tool owns its keys (ADR-0273).

**Closing an outline in Corners.** After a pointer move, Enter closes the outline where a press would:
within the snap radius of the first or the last corner, on the nearer one. After an arrow key the
distance is 75 mm at every zoom, so a step of 100 mm away from a corner adds a corner. Closing moves
the candidate to the corner it closed on, also when the tool refuses the outline.

**The kept corner.** The candidate keeps the whole corner that its last input snapped to, with the
direction of the wall face, and the outline ends there. Enter sets that corner and does not snap
again. The snap radius follows the zoom and a corner wins over a side, so a second snap could give a
corner that the outline does not show. A zoom, or turning snapping off, therefore changes nothing
until the next input. After an arrow key the candidate also keeps its own point, which may lie beside
the wall face, and the next arrow key steps from that point. A change of floor or shape drops the kept
corner and leaves the candidate at its point, because the walls it snapped to may not be on the new
floor. The point then snaps when Enter sets a corner (`cornerAtCandidate` in
`editor/plan/outline-corners.ts`).

The candidate holds the exact point. Only the sentence rounds it, to whole millimeters, and it does
so for every tool (`candidateSentence` in `editor/plan/keyboard-candidate.ts`). ADR-0155 says which
keys reach the tool while one of its options has the focus.

### "Roof lines" turn on when the tool arms

With the "Roof lines" view toggle off, a new roof is not drawn and has no proxy in the accessible
overlay. The tool's hook therefore calls `setShowRoofLines(true)` when it mounts, which is when the
tool is armed. `ViewOverlayValue` gains that setter. A setter, unlike the toggle, stays idempotent
when StrictMode runs the effect twice. The lines turn on whenever the plan mounts with the Roof tool
armed: on choosing the tool, and on coming back to the plan view with it armed, because `PlanView`
remounts on each view-mode switch (`editor/viewport/view-mode-viewport.tsx`) and the first corner and
the keyboard candidate reset then too. A toggle off holds until the next such mount.

### Owner decisions

The plan took five product decisions as defaults. The owner may revisit any of them.

1. **"Cover this story" covers right-angle stories.** The issue left them out of scope, but the
   core function has covered them since ADR-0267, and narrowing it would take away a working
   behavior.
2. **A story that already has a roof is refused** with "This story already has a roof". A second
   cover would stack equal bodies. Refusing now and allowing more later only adds behavior.
3. **Arming the tool turns "Roof lines" on.** The alternative was a notice asking
   the user to turn it on.
4. **The chip goes in the Draw section,** after Wall and the Door and Window chips, labeled "Roof".
   The alternative was the Period section beside Stairs.
5. **A rectangle under existing roofs is refused** with "A roof already covers that rectangle", and
   the first corner stays. A covered body would draw nothing. The cost: to raise a section inside a
   roof, the user draws it outside, edits it, and moves it in.

### Open design questions

1. **Faces between two rooms.** A room's outer polygon runs along the far face of a shared wall, so
   that face is a snap target too. It is the right line for a wing roof. The tool snaps to every
   side.
2. **Where the keyboard candidate starts.** At the plan origin, as for the built-in tools. Starting
   at the center of the visible plan should change for every tool at once.
3. **A larger keyboard step.** None. The step is the built-in tools' 100 mm.
4. **Walls that stand alone.** A wall that bounds no room is no snap target, because "Cover this
   story" needs rooms too.
5. **Solid roof lines under the Roof tool.** Spec section 10 asks for solid lines, edge kinds, and
   corner handles while the tool is active. None is built. The handles are #1552, and the solid
   lines and edge kinds are #1633.
6. **A disabled button.** "Cover this story" is always enabled and gives its reason on a click, so
   the cover is computed once per click and not on every render. Showing the reason before the
   click (ADR-0227) remains the alternative.

## Consequences

- A user covers a story in one step or draws one roof from the pointer or the keyboard, hears what
  happened, and finds a proxy for each new roof. The journey "covers a story with a roof in one
  undo step, then draws a roof with the pointer and from the keyboard" covers both ways.
- The tool added no branch on a tool id in `editor/plan/` or `editor/tools/`.
- Core gains `storyCover`, `floorStoryCover`, `snapToOutlines`, `roofRectangleCorners`,
  `rectangleRoof`, `isRoofCovered`, and `placedRoofBodyOf`. No schema change.

## Known limits and follow-ups

- #1552: corner and edge handles on a selected roof.
- #1591: the refit notice and "Refit to walls". #1592: the kind of the selected edge.
- #1556: a roof over a canted bay. #1602: a courtyard with its own walls.
- #1633: solid roof lines and edge kinds while the Roof tool is active.

## References

- Plan: `docs/plans/2026-12-17-roof-tool.md`.
- Spec: `docs/specs/2026-12-04-roofs-and-porches.md`, sections 7.1, 10, and 12.1.
- [[ADR-0273-a-registered-tool-shows-its-feedback-through-one-context-and-owns-its-keys]]: the
  feedback context and the tool's keys.
- [[ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle]]:
  the cover of a right-angle story and the joined pass.
- [[ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity]]: roofs as
  authored bodies.
- [[ADR-0227-an-unavailable-toolbar-control-stays-focusable-and-gives-its-reason]]: the alternative
  for the button.
