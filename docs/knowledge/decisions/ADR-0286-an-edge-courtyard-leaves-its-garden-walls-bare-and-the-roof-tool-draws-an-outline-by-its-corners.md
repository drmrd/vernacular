---
slug: decisions/ADR-0286-an-edge-courtyard-leaves-its-garden-walls-bare-and-the-roof-tool-draws-an-outline-by-its-corners
title: 'ADR-0286: An edge courtyard leaves its garden walls bare, and the Roof tool draws an outline by its corners'
type: decision
tags: [roofs, rooms, editor, tools, public-beta]
related:
  [
    decisions/ADR-0277-a-room-purpose-can-mark-a-room-open-to-the-sky-and-cover-this-story-leaves-it-open,
    decisions/ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces,
    decisions/ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle,
    decisions/ADR-0269-a-gable-end-notice-names-the-wall-by-the-compass-side-it-faces,
    decisions/ADR-0227-an-unavailable-toolbar-control-stays-focusable-and-gives-its-reason,
  ]
sourceFiles:
  [
    docs/specs/2026-12-18-edge-courtyards-and-canted-bay-hips.md,
    docs/plans/2026-12-18-edge-courtyards-and-canted-bay-hips.md,
    docs/specs/2026-12-04-roofs-and-porches.md,
    core/roof/cover-story.ts,
    core/roof/floor-story-cover.ts,
    core/roof/outline-roof.ts,
    editor/elements/roof/roof-tool-options.tsx,
    editor/elements/roof/use-roof-tool.ts,
    editor/elements/roof/roof-inspector.tsx,
  ]
status: proposed
updated: 2026-12-18
---

# ADR-0286: An edge courtyard leaves its garden walls bare, and the Roof tool draws an outline by its corners

## Status

Proposed on 2026-12-18 for issues #1658 and #1659, part of #1034. Decision 1 amends decision 8 of
[[ADR-0277-a-room-purpose-can-mark-a-room-open-to-the-sky-and-cover-this-story-leaves-it-open]].
Decisions 2 to 4 extend
[[ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces]].
Both carry a dated note that points here. The three questions under "Open questions" go to the
owner before the code lands, and this record becomes current once they are answered.

## Context

ADR-0277 keeps a Courtyard or Light Well open under "Cover this story". It cuts the open room's
clear polygon out of the maximal rectangles and refuses the story when a rectangle narrower than
300 mm is left that the wider rectangles do not cover. A walled yard on the edge of the story hits
that refusal: its garden walls leave strips one wall thick, so the house gets no roof at all. Garden
walls 300 mm thick or more pass the check and get thin roof bodies along their tops.

The canted bay roof of #1556 is a convex outline with three eaves and one abutting edge. The model
and the derived geometry handle it, but the Roof tool draws only rectangles, every placed roof has
eaves on every edge, and no control makes an edge abutting.

## Decision

1. **The cover drops rectangles that roof no covered room.** `storyCover` takes the outer polygons
   of the covered rooms and, as its third parameter, the open rooms as `OpenRoomArea` values that
   hold both the outer and the clear polygon. The maximal rectangles still run over every outer
   polygon with the clear polygons as holes, so a shared wall stays roofed up to the court face
   (ADR-0277, decision 5). Before the group, side, and sliver checks, the cover drops, one at a
   time, each rectangle whose own part (what the other kept rectangles leave of it) has no area
   inside the covered rooms' outer polygons. A story of open rooms only is refused as `no-rooms`.
   `floorStoryCover` passes the open rooms separately. No refusal is added and none is renamed.
2. **The Roof tool has a shape.** The options gain "Shape", with "Rectangle" (the default) and
   "Corners". A roof tool provider in the shell holds the choice for the session, as the opening
   and furniture tools hold theirs.
3. **Corners place a convex outline.** Each press or Enter sets a corner. A corner set on the first
   corner, or on the last corner again, closes the outline. Backspace removes the last corner.
   `outlineRoof(corners, values)` in core drops repeated and in-line corners and returns a hip roof
   with every edge an eave, or one of the refusals `too-few-corners`, `turns-inward`, and
   `roof-rule`. The editor checks whether other roofs hide the roof, as it does for a rectangle.
4. **The inspector sets a side against a wall.** "Against a wall" lists one checkbox for each side,
   named for the compass point it faces (ADR-0269). Checking a side dispatches
   `floor/set-roof-edge-kind` with `abutting`, and unchecking it sets `eave`. The only eave left
   cannot be checked and says why (ADR-0227).

## Alternatives considered

- **Garden walls from the wall footprints.** The cover could find the walls that bound only an
  open room and leave their footprints out. The corners of those walls belong to the junction fill,
  not to one wall, so the result depends on how a junction is mitered. The rectangle rule reads
  only room polygons.
- **A lower size limit.** Dropping the 300 mm sliver limit for open rooms would roof the garden
  walls with thin bodies. A roof along the top of a garden wall is the wrong roof that ADR-0277
  set out to avoid.
- **A bay detector.** A press on a canted bay could find the bay and roof it. Bays come in too many
  plans for one detector, while corners cover a bay, a bow, and any other convex roof.

## Consequences

- An edge yard leaves the house roofed and the yard open, whatever the thickness of its garden
  walls. The two tests that pinned the old refusal and the thin bodies are turned around.
- A garden wall at full wall height stands inside the eave overhang where it meets the house,
  until walls get their own heights (section 16 of the roofs and porches spec).
- `storyCover` and `coverStoryRoofs` change their third parameter from clear polygons to
  `OpenRoomArea` values. Only `floorStoryCover` and the tests call them with one.
- The refusal "This story has a slanted side. Draw its roof by corners" now names a tool that
  exists.
- A canted bay roof is drawn with four corners and one checkbox, and the test that builds the house
  with every roof shape draws it with the tools.

## Open questions

1. Should a side drawn along the face of a wall that rises above the roof become abutting by
   itself? The proposal is no for now, with a follow-up issue.
2. Should the inspector offer a kind for each side instead of the "Against a wall" checkboxes? The
   proposal is the checkboxes.
3. Should tool settings move to one generic store instead of a provider for each tool? The proposal
   is a roof tool provider now.

## References

- Spec: `docs/specs/2026-12-18-edge-courtyards-and-canted-bay-hips.md`, and sections 7.1 and 12.1
  of `docs/specs/2026-12-04-roofs-and-porches.md`.
- Plan: `docs/plans/2026-12-18-edge-courtyards-and-canted-bay-hips.md`.
- [[ADR-0277-a-room-purpose-can-mark-a-room-open-to-the-sky-and-cover-this-story-leaves-it-open]]:
  open rooms and the sliver refusal.
- [[ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces]]:
  the Roof tool.
- [[ADR-0269-a-gable-end-notice-names-the-wall-by-the-compass-side-it-faces]]: compass names for edges.
- [[ADR-0227-an-unavailable-toolbar-control-stays-focusable-and-gives-its-reason]]: the
  unavailable checkbox.
