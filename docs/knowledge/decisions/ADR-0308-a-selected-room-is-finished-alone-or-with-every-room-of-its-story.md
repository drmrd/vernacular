---
slug: decisions/ADR-0308-a-selected-room-is-finished-alone-or-with-every-room-of-its-story
title: 'ADR-0308: A selected room is finished alone or with every room of its story'
type: decision
tags:
  [
    paint,
    rooms,
    surface-selection,
    picking,
    inspector,
    finishes,
    materials,
    plan-view,
    editor,
    engine,
  ]
related:
  [
    decisions/ADR-0056-surface-paint-selection-and-treatments,
    decisions/ADR-0203-room-records-bind-to-rooms-by-wall-faces-and-an-anchor,
    decisions/ADR-0224-one-3d-pick-gives-the-selection-and-the-paint-target,
    decisions/ADR-0250-tiled-image-finishes-and-world-anchored-texture-coordinates,
    decisions/ADR-0270-a-pattern-finish-is-drawn-from-a-registry-motif-as-a-repeating-texture,
    decisions/ADR-0271-the-first-click-on-a-roof-targets-the-whole-roof-and-a-click-on-the-selected-roof-targets-one-plane,
    decisions/ADR-0295-the-floor-structure-of-a-story-reaches-down-to-the-wall-tops-of-the-story-below,
    decisions/ADR-0298-a-rooms-own-floor-and-ceiling-finish-is-a-paint-entry-keyed-by-its-room-record,
    decisions/ADR-0314-a-room-gives-its-walls-one-finish-and-a-gable-wall-and-the-roof-trim-are-parts-of-the-roof-finish,
    decisions/ADR-0326-a-finish-region-is-a-record-with-anchored-parts-that-lies-over-the-finishes-of-a-room-or-of-the-outside-of-a-story,
  ]
sourceFiles:
  [
    docs/plans/2026-12-24-show-and-edit-a-room-finish.md,
    core/paint/room-finish.ts,
    core/scene/surface-roles.ts,
    engine/materials/surface-material-provider.ts,
    engine/scene-view/floor-build.ts,
    engine/scene/room-builder.ts,
    editor/paint/entity-surface.ts,
    editor/paint/use-entity-surface-bridge.ts,
    editor/plan/room-fill-colors.ts,
    editor/plan/room-finish-section.tsx,
    editor/plan/finish-section.css,
    editor/plan/use-room-finish-target.ts,
    editor/elements/same-element-after-change.ts,
    editor/elements/use-inspector-key.ts,
    editor/shell/inspector.tsx,
  ]
status: current
updated: 2026-12-29
---

# ADR-0308: A selected room is finished alone or with every room of its story

## Status

Current. Decided for issue #1561. It amends [[ADR-0056-surface-paint-selection-and-treatments]],
which made the floor of the whole story the paint target of a selected room.
[[ADR-0298-a-rooms-own-floor-and-ceiling-finish-is-a-paint-entry-keyed-by-its-room-record]]
decides how the finish of one room is stored; this record decides how it is drawn, targeted, and
edited.

## Context

A room can store a floor finish and a ceiling finish of its own. A room without one shows the
finish of its story. The 3D materials, the plan, the paint target, and the inspector all still name
the floor and the ceiling of the story, and the inspector refuses to paint a story that holds more
than one room.

Two things make the paint target harder than it is for a wall or a roof. The reference to a room's
floor holds the id of the room, and that id changes when the room gets its record or loses it. The
first color on a room does this, and so does the first name. A ceiling is also not drawn in the
plan, so a target that moves back to the floor without notice puts the next color in the wrong
place.

The inspector depends on that id too. It is keyed by the id of the selected element, so a room's
first name or first color builds it again. The text in "Search colors" and the focus are lost. If a
person types a name and then clicks a color, leaving the name field builds the inspector again
before the click lands, and the color is not stored.

## Decision

1. The slab and the ceiling of a room carry the reference of that room, with or without a stored
   finish. A material, an image, and its placement are looked up under the key of the entry the
   surface shows (`shownSurfaceKey`), and that key is also the cache key. Rooms that follow the
   story share one material. The side faces, the band under an outer wall, and the base cap keep the
   rules of ADR-0295.
2. The paint map decides which entry a room shows. The loaded images do not. While the image of a
   room is loading, the room shows the tint of its own finish and not the image of the story.
3. The plan fills each room with the tint of the floor finish it shows. A ceiling finish has no mark
   in the plan.
4. One selected room makes its own floor the paint target. If a ceiling of the same story is already
   the target, whether of the story or of another room, the target is the ceiling of the selected
   room. This lets a person do the ceilings of a story one after the other, which already works
   today because all rooms share one ceiling. A 3D click names the floor or the ceiling itself, so it
   is not affected.
5. The scope of the whole story lasts while the same room stays selected, also when the id of that
   room changes. Selecting another room starts with that room alone. So does a click on the slab or
   the ceiling in 3D.
6. The Finish section has a switch "Applies to" with "This room" and "All rooms on this floor",
   and below it the "Surface" switch it has now. One line of text always stands under the first
   switch, so the color chips do not move when the first color is picked. "Same as all rooms" removes
   the room's own finish. The words follow the roof section ("Applies to", "Same as the roof").
7. `surfaceRefsByRole` keeps one floor and one ceiling for each story. Its one user is the
   test of the scene harness paint. A paint store made from the reference of a room without a record
   would show nowhere, so a reference for each room would be wrong there.
8. The inspector stays in place while the same room stays selected, also when the id of that room
   changes. Two ids name the same room if they are equal, or if the wall faces of the room are the
   same before and after the change. Decision 5 uses the same test. Selecting another element still
   starts a fresh inspector.

## Consequences

- A color picked with a room selected now changes that room. Someone who wants the whole story
  chooses "All rooms on this floor" first. Rooms with their own finish keep it.
- The color readout ("Under this light") belongs to the surface that was clicked, which is now a
  room's. It does not show in the scope of the whole story, and it goes away when the first
  finish gives the room its record. The next click brings it back.
- Picking the finish that a room already shows does nothing, so the room keeps following its story.
  There is no way to fix a room to the present finish of the story in one step.
- If a wall edit changes the walls around a room while the scope is the whole story, and the room
  then gets or loses its record, the scope goes back to the room. The edit that follows is then too
  narrow and not too wide.

## Update (2026-12-27): the line of text keeps the height of two lines

Decision 6 relies on a line of text in every state to keep the controls below it in place. That was
not enough. In the docked inspector, "This room uses the finish of all rooms on this floor." wraps to
two lines and the other sentences take one, so the first finish of a room moved everything below up by
14 px. The line now always has the height of two lines. A short sentence leaves the second one empty.

The pattern list now comes first among the pickers, before the colors. The choice between matte and
gloss shows only for a solid color, and above the list it pushed the patterns down each time it came
back.

## Alternatives considered

- Always target the floor of a newly selected room. It is the simpler rule. In the plan it would undo
  the choice of "Ceiling" at each room, and the plan does not show where the color went.
- The first click on a room targets the whole story, as the first click on a roof targets the whole
  roof. Rooms on one story often differ in finish and the planes of one roof seldom do.
- A list of all rooms of the story in the section. Selecting a room already names it, and a long
  list would push the colors out of view.

## Update (2026-12-29): walls and areas join the switches

[[ADR-0314-a-room-gives-its-walls-one-finish-and-a-gable-wall-and-the-roof-trim-are-parts-of-the-roof-finish]]
puts the walls of a room beside its floor and its ceiling, so the "Surface" switch of decision 6 now
reads Floor, Walls, Ceiling. A room that is open to the sky has no Walls. The rule of decision 4 for
the ceiling holds for the walls too: when the walls of a room or of the story are the target and
another room of that story is selected, its own walls are the target.

[[ADR-0326-a-finish-region-is-a-record-with-anchored-parts-that-lies-over-the-finishes-of-a-room-or-of-the-outside-of-a-story]]
adds "An area" to "Applies to" while "Surface" is on Walls or Ceiling. When an area inside a room is the
target and another room is selected, that room starts on its walls. Decision 3 still holds for
the finish of a ceiling. The outline of an area on a ceiling is drawn on the plan as a dashed line while
that area is the target, so a user can see its place but not its color.
