---
slug: decisions/ADR-0314-a-room-gives-its-walls-one-finish-and-a-gable-wall-and-the-roof-trim-are-parts-of-the-roof-finish
title: "ADR-0314: A room gives its walls one finish, and a gable wall and the roof trim are parts of the roof's finish"
type: decision
tags:
  [
    paint,
    finishes,
    wallpaper,
    interior-walls,
    rooms,
    roofs,
    gables,
    surface-ref,
    patterns,
    registries,
    core,
    engine,
    editor,
    schema,
  ]
related:
  [
    decisions/ADR-0056-surface-paint-selection-and-treatments,
    decisions/ADR-0130-finishes-system-architecture,
    decisions/ADR-0223-trim-wall-features-and-ceiling-features-in-the-public-beta,
    decisions/ADR-0250-tiled-image-finishes-and-world-anchored-texture-coordinates,
    decisions/ADR-0270-a-pattern-finish-is-drawn-from-a-registry-motif-as-a-repeating-texture,
    decisions/ADR-0271-the-first-click-on-a-roof-targets-the-whole-roof-and-a-click-on-the-selected-roof-targets-one-plane,
    decisions/ADR-0296-a-cladding-is-a-finish-on-the-outdoor-faces-of-a-wall-with-one-default-for-each-story,
    decisions/ADR-0298-a-rooms-own-floor-and-ceiling-finish-is-a-paint-entry-keyed-by-its-room-record,
    decisions/ADR-0308-a-selected-room-is-finished-alone-or-with-every-room-of-its-story,
    decisions/ADR-0315-the-plan-draws-the-finish-of-a-wall-face-as-a-strip-beside-its-face-line,
    decisions/ADR-0326-a-finish-region-is-a-record-with-anchored-parts-that-lies-over-the-finishes-of-a-room-or-of-the-outside-of-a-story,
  ]
sourceFiles:
  [
    docs/plans/2026-12-24-finish-interior-walls-gables-and-trim.md,
    docs/specs/2026-06-29-finishes-system.md,
    core/model/paint.ts,
    core/registries/surface-patterns.ts,
    core/scene/roof-gable-walls.ts,
    engine/scene/roof-gable-builder.ts,
    editor/plan/wall-finish-section.tsx,
    editor/plan/room-finish-section.tsx,
    editor/elements/roof/roof-finish-section.tsx,
    editor/paint/entity-surface.ts,
    core/scene/indoor-faces.ts,
    core/registries/interior-wall-coverings.ts,
  ]
status: current
updated: 2026-12-29
---

# ADR-0314: A room gives its walls one finish, and a gable wall and the roof trim are parts of the roof's finish

## Status

Current. Decided for issues #378 and #1616, before the code. It amends
[[ADR-0296-a-cladding-is-a-finish-on-the-outdoor-faces-of-a-wall-with-one-default-for-each-story]],
which said that a wall face toward a room draws its whole-side entry and nothing else, and
[[ADR-0271-the-first-click-on-a-roof-targets-the-whole-roof-and-a-click-on-the-selected-roof-targets-one-plane]],
which left the gable walls and the trim of a roof out of the inspector. Two records of work that
lands before it are extended: ADR-0298, which stores the floor and ceiling finish of one room under
its room record, and ADR-0308, which gives the room inspector its "Applies to" and "Surface"
switches.

Revised on 2026-12-25, before any code was written. Decision 7 at first kept one face as the paint
target of a click on a wall. The owner then set the order: all walls of the room are the default
whenever a room or one of its walls is chosen, and one wall is one switch away. Decision 7 below is
the revised text. Its first form is listed under the alternatives.

## Context

A wall face takes a color or an installed image today. The parts of a drawn wall covering are
there or on their way: the pattern lookup and the 3D drawing (ADR-0270), the swatches, the named
flat covering and the lap motif (#1408), and the rule that a color pick keeps the pattern. What is
missing is the list of coverings for the inside of a wall.

A list alone would not serve someone who papers a room. The one address of an interior wall face is
the whole side of a wall, and a wall of an old house often runs past several rooms. The inner side
of a long outer wall belongs to the parlor and to the kitchen behind it. Paper on that side
covers both. A room also has at least four walls, so papering it takes at least four selections and
four picks, and a wall drawn later comes out bare.

The gable walls and the trim of a roof have addresses and draw a stored finish in 3D. No control
reaches them. A click on one in 3D makes it the paint target for a moment, and the selection change
that follows replaces it with the whole roof (`roofPaintTarget`, `editor/paint/entity-surface.ts`).

The inside of a gable wall has a fault that no one has seen, because nothing could put a finish
there. Both of its faces share one texture frame, which reads left to right from outside. An image
on the inside face would be mirrored, and stripes would not meet those of the wall under them.

## Decision

1. Interior wall coverings are a pattern family of their own, in
   `core/registries/interior-wall-coverings.ts`. An entry is a `SurfacePattern` with a `material`:
   `plaster`, `paper`, `wood`, or `tile`. The material decides what the second color and the size
   are called, as it does for claddings. The wall faces toward a room and the inside of a gable wall
   list this family. An outdoor face does not.
2. The first entries are plaster, a striped and a diamond wallpaper, beadboard, horizontal boards,
   subway tile, and square tile. Figured and period papers are installed images. A new motif kind,
   `diamonds`, draws a small figure in a half-drop repeat, the arrangement that tells a paper from a
   tile.
3. The walls of a room have one finish of their own: a surface ref `room-walls`, stored under
   `room-walls:<room record id>`. All rooms of a story share the default `story-walls:<floor id>`.
   These two are to the walls what `room-floor` and `floor` are to the floor, and they follow every
   rule of ADR-0298: the first finish creates the room record, the finish goes where the record
   goes, and removing the last finish removes a record that holds nothing else.
4. A wall face toward a room draws the first of these that has an entry: its own whole-side entry,
   the walls of its room, the walls of the story, and then the neutral look. A project from before
   this decision has only whole-side entries and looks the same.
5. A face is toward a room when it is not outdoors by the rule of ADR-0296. The room is the one the
   plan geometry names along the edge. For a wall that stands inside a room, and for the band of
   wall over a bay, it is the room that holds the middle of the stretch. So every place on a wall
   side is an outdoor face or belongs to one roofed room, and the two never overlap.
6. The room inspector's "Surface" switch reads Floor, Walls, Ceiling. "Applies to" works for the
   walls as it does for the other two. A room that is open to the sky has no Walls option, since its
   walls are clad. While faces of the room have a finish of their own, a line gives their number and
   a button "Reset them" removes those finishes in one undo step. Where such a finish also shows
   outdoors, the same step stores it as the wall's own cladding, so the outside keeps its look.
7. A wall chosen in a room starts on all walls of that room. A click on a wall in the 3D view
   targets the walls of the room along the clicked stretch, so the pick passes on the place of the
   hit, because one side can run along two rooms. Under the letter of a side toward a room, the
   wall inspector has "Applies to" with "All walls of the room" and "This wall", in that order, and
   it starts on the first. "This wall" is one switch away: that option, or a second click on the
   same wall, as a second click on a roof reaches one plane. It targets the whole side. A side with
   a finish of its own starts on "This wall". Under "This wall", a face with no finish of its own
   shows the finish of its room and says so. A choice there gives the side its own entry, and "Same
   as the room" removes it, under the same rule for the outdoors. "Applies to" is a list of
   options. A part of a wall with its own finish joins it later as a third option (ADR-0326, for
   issue #1790).
8. The Finish section of a roof lists its gable walls by compass side and its trim, after the planes
   and the gutter lining. A gable has a second switch, "Gable side", with Outside and Inside. The
   outside offers claddings and the inside offers the interior coverings. The trim takes a color and
   a sheen.
9. A selected roof owns every surface that carries its id. The first click on a gable wall or on the
   trim therefore targets that part, not the whole roof, because the roof covering does not reach
   either of them. A click on a plane after that targets the whole roof, although the roof is
   selected already, and a second click targets the plane.
10. With no finish of its own the outside of a gable shows the cladding of the wall under it and then
    that of the story (ADR-0296). The inside and the trim show the neutral look of their role.
11. The two faces of a gable wall have a texture frame each, and each reads from its own side.

## Consequences

- A room is papered in one choice, and a wall drawn later comes out papered. Two rooms along one
  wall can differ. The choice works the same from a selected room and from one of its walls.
- A different paper on one wall takes one more step than the room does: "This wall", or a second
  click. A click on a wall of a papered room still starts on the room. Outdoors it is the other
  way, since a clad story sends the click to the wall (ADR-0296). The owner asked for the room as
  the indoor default without that condition.
- The pick of the 3D view returns the place of the hit together with the surface. The readout of the
  color under the light keeps to the whole side that was clicked, whichever option is chosen,
  because it measures one place and the walls of a room have many.
- A stretch toward a room is measured between junctions, on the center lines of the walls. That is
  enough to say which room a place belongs to. A part of a wall that starts at a visible corner
  (ADR-0326) takes the corner from the footprint of the wall.
- One wall side has one entry of its own, however many rooms it passes. An accent wall that runs on
  into the next room is an accent there too. The user draws it as two walls, or gives the other
  rooms a finish and leaves the side alone. "Reset them" has the same reach, and the control removes
  the entry for the other room as well.
- A whole-side entry is also the last step in the list of an outdoor face (ADR-0296). On a side that
  is outdoors along one part and toward a room along another, a paper put on the face shows outside
  too while the story has no cladding. The finish of the room does not have this effect, and neither
  does a face once the story is clad.
- The outer side of a wall can be in the weather along one part and in a room along another, as
  the host wall of a bay is. In a project from before the claddings, its outside color is a
  whole-side entry, which the room inspector counts among the faces with a finish of their own.
  "Reset them" and "Same as the room" turn that entry into the wall's own cladding, unless the wall
  or its story has a cladding already. From then on the story counts as clad, and a story cladding
  chosen later does not cover that side until the user gives it back to the story.
- The document gets two new forms of paint key. No field is added and nothing is migrated. An older
  build keeps the entries and draws the walls neutral.
- Deleting a story removes its `story-walls` entry in the same command, with the other entries that
  are keyed by the story itself: `floor`, `ceiling`, and `story-exterior`. Undo restores them. The
  room records of the story stay, and so do the finishes of its rooms, as in ADR-0298.
- The plan draws a covering as its first color, in the band along the wall face. It draws no hatch
  and no pattern.

## Alternatives considered

- The registry and the picker alone, which is all that #378 asks for. It leaves the shared side of
  two rooms unsolved, and wall entries made before a room default exists would later sit in front of
  it.
- A region of the wall face for each room, `wall-face:<wall>:<side>:<record>`. It separates two
  rooms, but a room would need one entry for each wall, and new walls would be bare.
- One face as the target of a click on a wall, with the room one click away on its floor. This was
  decision 7 at first, on the ground that a click on a wall selects the wall and its inspector
  should edit the wall. It made a whole room in one paper the longer path from a wall, and the
  owner asked for the reverse order on 2026-12-25.
- A third option of "Applies to" for every room of the story. The room inspector has it, and the
  wall inspector stays at two options until the parts of a wall join.
- The inside of a gable falls back to the walls of the story. An attic over a finished story is
  usually bare, and flat ceilings hide the gable from the rooms.
- Gables as elements that can be selected apart from the roof. They have no life of their own: the
  roof's outline and edge kinds decide whether they exist.

## References

- `docs/plans/2026-12-24-finish-interior-walls-gables-and-trim.md`.
- `docs/specs/2026-06-29-finishes-system.md`, "Interior wall finishes".
- Issues #378 and #1616.

## Update, 2026-12-29: built, and the list of a wall has areas in front

The decisions are built. The two forms of paint key came with schema version 19, revision 12.

[[ADR-0326-a-finish-region-is-a-record-with-anchored-parts-that-lies-over-the-finishes-of-a-room-or-of-the-outside-of-a-story]]
adds areas, which are parts of the walls or the ceiling of a room with their own finish. Three
decisions here gain from it:

- The areas that cover a piece of a wall come before the whole list of decision 4.
- "An area" is the last option of "Applies to" in decisions 6 and 7, for the walls and the ceiling of
  a room.
- A click on a piece that an area draws starts on that area, and not on the walls of the room.

A record that has an area stays, also when the last finish of its room goes.

The band in which the plan draws a covering is the strip of
[[ADR-0315-the-plan-draws-the-finish-of-a-wall-face-as-a-strip-beside-its-face-line]].
It shows the finish at 1200 mm above the floor.
