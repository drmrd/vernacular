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
    core/roof/cover-story-open-rooms.ts,
    core/roof/floor-story-cover.ts,
    core/roof/outline-roof.ts,
    core/roof/sides-against-walls.ts,
    editor/elements/roof/roof-tool-options.tsx,
    editor/elements/roof/roof-tool-shape-provider.tsx,
    editor/elements/roof/roof-outline-corners.ts,
    editor/elements/roof/roof-request.ts,
    editor/elements/roof/roofs-against-walls.ts,
    editor/elements/roof/use-place-built-roof.ts,
    editor/elements/roof/use-roof-outline-tool.ts,
    editor/elements/roof/use-roof-tool.ts,
    editor/elements/roof/roof-wall-sides.tsx,
    editor/elements/roof/roof-inspector.tsx,
  ]
status: current
updated: 2026-12-20
---

# ADR-0286: An edge courtyard leaves its garden walls bare, and the Roof tool draws an outline by its corners

## Status

Accepted on 2026-12-18 for issues #1658 and #1659, part of #1034. Decision 1 amends decision 8 of
[[ADR-0277-a-room-purpose-can-mark-a-room-open-to-the-sky-and-cover-this-story-leaves-it-open]].
Decisions 2 to 4 extend
[[ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces]].
Both carry a dated note that points here. The owner answered the three questions of the first
draft on the same day. The answers are under "The owner's rulings", and decision 5 comes from the
first of them.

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
   ADR-0274 says how the tool takes a corner ("How a tool that draws by corners takes a corner").
   `outlineRoof(corners, values)` in core drops repeated and in-line corners and returns a hip roof
   with every edge an eave, or one of the refusals `too-few-corners`, `turns-inward`, and
   `roof-rule`. The editor checks whether other roofs hide the roof, as it does for a rectangle.
   It reads the roof with its sides already set against the walls (decision 5).
4. **The inspector sets a side against a wall.** "Against a wall" lists one checkbox for each side,
   named for the compass point it faces (ADR-0269). Checking a side dispatches
   `floor/set-roof-edge-kind` with `abutting`, and unchecking it sets `eave`. The only eave left
   cannot be checked and says why (ADR-0227). The checkboxes override decision 5.
5. **A side along a taller wall becomes abutting by itself.** When the Roof tool places a roof, by
   either shape or by "Cover this story", `withSidesAgainstWalls` sets to `abutting` each side
   that runs, from corner to corner and within 1 mm, along the face of a wall standing outside the
   outline. The wall must be on the roof's floor or on the lowest floor above it that has a wall
   with its top above the roof's plate line. A wall farther up does not reach down to the roof. A
   roof keeps every side an eave when every side passes or when the roof rules refuse the result.
   The rule runs at placement only, and later wall edits leave the roof alone.

## Alternatives considered

- **Garden walls from the wall footprints.** The cover could find the walls that bound only an
  open room and leave their footprints out. The corners of those walls belong to the junction fill,
  not to one wall, so the result depends on how a junction is mitered. The rectangle rule reads
  only room polygons.
- **A lower size limit.** Dropping the 300 mm sliver limit for open rooms would roof the garden
  walls with thin bodies. A roof along the top of a garden wall is the wrong roof that ADR-0277
  set out to avoid.
- **A rule that keeps running.** The kinds could follow the walls whenever a wall changes. That
  needs a stored flag for each side that the user set by hand, so a schema change, and a wall edit
  would then change a roof the user did not touch. Placement is the moment the user expects the
  tool to read the walls.
- **The checkboxes alone.** The first draft left every side to the user. The owner ruled that a
  side along a taller wall can never be an eave, so the tool should set it.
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
- A canted bay roof is drawn with four corners and needs no checkbox. The test that builds the
  house with every roof shape draws the bay and the wing with the tools and sets no side by hand.
- A ground-floor roof drawn against the wall of an upper story now gets that side abutting. Tool
  tests that expected eaves there change with the rule.
- A level between the roof's floor and the next story can leave a side as an eave, because that
  level then counts as the lowest higher level and the story above does not. The checkbox sets the
  side.

## The owner's rulings

1. A side drawn along the face of a wall that rises above the roof becomes abutting by itself, in
   this change (decision 5). The checkboxes are the manual override.
2. The inspector offers the "Against a wall" checkboxes, not a kind for each side.
3. A roof tool provider holds the shape choice. A generic store for tool settings is not part of
   this change.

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
