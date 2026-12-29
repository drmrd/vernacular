---
slug: decisions/ADR-0326-a-finish-region-is-a-record-with-anchored-parts-that-lies-over-the-finishes-of-a-room-or-of-the-outside-of-a-story
title: 'ADR-0326: A finish region is a record with anchored parts that lies over the finishes of a room or of the outside of a story'
type: decision
tags:
  [
    paint,
    finishes,
    finish-regions,
    cladding,
    interior-walls,
    ceilings,
    surface-ref,
    room-records,
    core,
    engine,
    editor,
    schema,
  ]
related:
  [
    decisions/ADR-0130-finishes-system-architecture,
    decisions/ADR-0056-surface-paint-selection-and-treatments,
    decisions/ADR-0306-paint-keeps-its-place-on-a-bay-when-the-bay-type-changes,
    decisions/ADR-0296-a-cladding-is-a-finish-on-the-outdoor-faces-of-a-wall-with-one-default-for-each-story,
    decisions/ADR-0203-room-records-bind-to-rooms-by-wall-faces-and-an-anchor,
    decisions/ADR-0178-schema-version-and-revision,
    decisions/ADR-0250-tiled-image-finishes-and-world-anchored-texture-coordinates,
    decisions/ADR-0223-trim-wall-features-and-ceiling-features-in-the-public-beta,
    decisions/ADR-0218-exterior-walls-follow-the-rooms-along-the-wall,
    decisions/ADR-0230-vernacular-is-free-software-and-stays-free,
    decisions/ADR-0298-a-rooms-own-floor-and-ceiling-finish-is-a-paint-entry-keyed-by-its-room-record,
    decisions/ADR-0308-a-selected-room-is-finished-alone-or-with-every-room-of-its-story,
    decisions/ADR-0314-a-room-gives-its-walls-one-finish-and-a-gable-wall-and-the-roof-trim-are-parts-of-the-roof-finish,
    decisions/ADR-0315-the-plan-draws-the-finish-of-a-wall-face-as-a-strip-beside-its-face-line,
    decisions/ADR-0190-strict-check-refuses-and-two-classes-of-repair,
    decisions/ADR-0331-a-thinner-wall-leaves-the-corner-of-thicker-walls-whole,
  ]
sourceFiles:
  [
    docs/specs/2026-06-29-finishes-system.md,
    docs/plans/2026-12-25-divide-finishes-on-walls-and-ceilings.md,
    docs/plans/2026-12-24-keep-a-finish-area-on-its-side-of-a-bay.md,
    core/bay/bay-facet-areas.ts,
    core/model/paint.ts,
    core/format/codec/own-ids.ts,
    core/format/codec/own-finish-region-ids.ts,
    core/model/types.ts,
    core/paint/surface-drawn-as.ts,
    core/paint/paintable-surfaces.ts,
    core/geometry/convex-clip.ts,
    core/geometry/region-difference.ts,
    core/commands/handlers/paint-commands.ts,
    engine/scene/wall-builder.ts,
    engine/scene/wall-prism.ts,
    engine/scene/room-builder.ts,
    engine/scene/surface-uvs.ts,
    engine/scene/pick-scene.ts,
    bridge/react/scene-selection.tsx,
    editor/plan/draw-surface-paint.ts,
    editor/plan/wall-finish-section.tsx,
    core/model/finish-regions.ts,
    core/commands/handlers/finish-region-commands.ts,
    core/scene/finish-region-covers.ts,
    core/scene/finish-region-anchors.ts,
    core/scene/finish-region-ceiling-covers.ts,
    core/scene/finish-region-problems.ts,
    core/scene/scope-faces.ts,
    core/scene/visible-wall-stretches.ts,
    core/format/codec/finish-regions-on-each-floor.ts,
    engine/scene/region-wall-sections.ts,
    engine/scene/region-ceiling-sections.ts,
    engine/scene/cut-section-by-covers.ts,
    engine/scene-view/finish-region-covers.ts,
    editor/paint/finish-area-shapes.ts,
    editor/paint/ceiling-shapes.ts,
    editor/paint/area-paint-target.ts,
    editor/plan/finish-areas-section.tsx,
    editor/plan/finish-area-fields.tsx,
    editor/plan/face-diagram.tsx,
    editor/plan/ceiling-diagram.tsx,
    editor/plan/marked-faces.ts,
    editor/plan/wall-face-finish.ts,
    editor/elements/scope-areas.tsx,
    editor/elements/areas-on-plan.ts,
    docs/user-guide/several-finishes-on-one-wall-or-ceiling.md,
  ]
status: current
updated: 2026-12-29
---

# ADR-0326: A finish region is a record with anchored parts that lies over the finishes of a room or of the outside of a story

## Status

Current. It was written before any of the feature of issue #1790 was built. The update of
2026-12-29 below says what is built and where that differs. The record widens the issue from
cladding to the walls and ceilings of a room. It carries out decision 15 of
[[ADR-0296-a-cladding-is-a-finish-on-the-outdoor-faces-of-a-wall-with-one-default-for-each-story]],
which left room for cladding regions and did not design them. ADR-0296, ADR-0130, and ADR-0056
carry dated notes that point here.

Four choices are working defaults, and the record is revised if the owner rules otherwise:

- the interface calls a finish region an "area" (decision 12);
- the starting shapes and their sizes (decision 13);
- the plan shows the finish at 1200 mm above the floor (decision 11);
- outlines and ceilings are built in the same release as bands (the build order in the spec).

The full design, with the tables a developer builds from, is the section "Finish regions:
several finishes on one wall or ceiling" of `docs/specs/2026-06-29-finishes-system.md`. The
build plan is `docs/plans/2026-12-25-divide-finishes-on-walls-and-ceilings.md`.

## Context

Until now a finish belonged to something whole. ADR-0296 gives a cladding to the outdoor part of
one wall side or to a story. The interior work gives a finish to one wall side, to the walls of
a room, and to the walls of a story (ADR-0314), and to one room's floor and ceiling (ADR-0298).

Two statements of the owner ask for more. On 2026-12-24, about cladding: it should in principle
be independent of walls, with several claddings on one wall, and with a cladding that does or
does not continue onto the next wall. On 2026-12-25, about the walls of a room: all walls are
the default, wall by wall is supported and easy to switch to, and custom divisions are supported
on walls and ceilings, parallel to an edge or not, at any place. The examples were a color
carried a foot or two onto the next wall or the ceiling, an accent that starts on a diagonal,
and a stripe of wallpaper under the trim or centered on a wall. The uncommon options must be
easy to find and may take more steps.

Old houses divide their walls as a matter of course. A dado or wainscot covers about the lowest
meter of every wall of a room. A frieze runs under the cornice. A ceiling has a field and a
border. Outside, a masonry base ends at a water table and a lighter cladding starts above it.
The sources are listed in the spec section.

Four facts of the code shaped the design.

- Walls have no stored split points. One stored wall can face two rooms on one side, and the
  stretches are derived (`indoorFaces`, `outdoorFaces`).
- A room has no id of its own that lasts. A room record binds to its room by wall faces and an
  anchor (ADR-0203), and the finish of a room is keyed by the record (ADR-0298).
- The 3D wall is one mesh for each wall, with sections of triangles for each face. Texture
  coordinates come from the place in the building (ADR-0250).
- This project has fixed depth fighting several times. Each fix came down to one surface in one
  place.

## Decision

### 1. A finish region is a stored record, and its finish is one paint entry

`Project.finishRegions` is an optional list of records `{ id, name?, scope, parts }`. The finish
of a region is one entry in `project.paint` under a new ref,
`{ kind: 'finish-region', regionId, scope }`, with the key `finish-region:<id>`. The paint map
stays the one home of a finish (ADR-0056). `scope` in the ref is `'room'` or `'story-exterior'`.
It is not part of the key. It tells the pickers which registry family to offer.

A region with several parts has one finish. A region with no paint entry draws nothing.

No two regions in a project have the same `id`, because a command names a region by its `id`
alone and the finish is stored under it. A file edited by hand can repeat one. The reader keeps
the `id` for the first region in `finishRegions` and gives each repeat an `id` that no region and
no region key in `paint` uses. The repeat keeps its place in the list and gets the finish stored
under the repeated `id`, so the house looks as it did. The new ids follow from the document, so
each read of one file gives the same ids. This happens before the repair of repeated floor ids
(ADR-0190), so each region that the floor repair copies has one original. A repaired copy of a
file that breaks the format rules takes the same step.

### 2. A region belongs to one room or to the outside of one story

The scope is `{ kind: 'room', roomRecordId }` or `{ kind: 'story-exterior', floorId }`. A region
covers only the wall faces that look into its room, the ceiling of its room, or the outdoor
faces of its story. The first region of a room creates the room record in the same command, and
a record that has a region counts as having a finish.

The scope is what keeps a region from leaking. A span names a wall side, and a wall side can
face two rooms and the outdoors along its length. The scope picks the stretches that count.

### 3. A part is a band, an outline, or a part of a ceiling

- `band`: a range of heights on a run of faces. The run is `all` (every face of the scope, with
  an optional list of faces left out) or `faces` (listed stretches of wall sides).
- `outline`: a polygon on one side of one wall, as a list of corners.
- `ceiling-band`: the strip of ceiling within a depth of the faces of a run. Two strips meet on
  the line that halves their corner.
- `ceiling-side`: the part of the ceiling to the left of one or more lines between points on the
  walls.
- `ceiling-outline`: a polygon on the ceiling, as a list of corners.

A wainscot around a room is one band with the run `all`. It needs no list of walls, and a wall
added later is in it.

### 4. Every measurement is anchored

No part stores a point in building coordinates.

- Along a wall, a distance runs from the start, the end, or the center of the extent of that
  wall side in the scope. The extent runs from the first to the last point at which the side
  faces the scope, and it ends where the visible face ends, at the mitered corner of the wall's
  footprint. The junction on the center line is half a thickness away from that corner. Measured
  from there, a base would leave a bare strip at each outer corner of the house.
  A thinner wall can end on the face of a thicker one beside their corner
  ([[ADR-0331-a-thinner-wall-leaves-the-corner-of-thicker-walls-whole]]). The extent then ends at
  the thinner wall, because the face behind it is in another room.
- Up a wall, a height runs up from the bottom, down from the top, or from the middle. In a room
  the bottom is the finished floor, and the top is the room's ceiling or the top of the walls,
  whichever is lower. Outdoors they are the floor level of the story and the top of its walls
  before a roof cuts them.
- On a ceiling, a point is a place along a wall side and a distance from that wall into the
  room. It may lie past the end of the wall, as the corner of an L-shaped panel does.
  A region ends at the outer faces of a room that stands inside its room.

A wainscot keeps its height when the ceiling rises, a frieze keeps its depth, a strip at a
corner stays at the corner, and a centered panel or stripe stays centered.

### 5. The data stays and the derivation filters

A span whose wall is missing, or whose side does not face the scope now, is skipped and kept. So
are a part whose outline crosses itself and a region whose room record binds to no room. Undo
brings them back, and so does a room whose record binds again. A wall that is drawn anew has a new
id: runs `all` cover it at once, and a part that named the old wall waits until the user picks the
new one. The inspector names such a part. Regions follow their room record when a room
is split or merged, by the rules of ADR-0203 and ADR-0298. A new opening cuts a region when the
scene is derived and changes nothing stored.

Two commands remove regions: removing a region and removing its story. Each removes the paint
entry in the same step. A room record that has a region is not removed when its last field or
finish goes. Assigning a finish to a region that does not exist changes nothing, so an entry never
outlives an undo. A future command that splits or joins
stored walls must rewrite the spans in the same undo step.

A bay that changes its type or its number of facets is such a case, because a facet number then means
another side of the bay. The command moves the parts that name a facet with the paint of that facet
([[ADR-0306-paint-keeps-its-place-on-a-bay-when-the-bay-type-changes]], decision 9). It removes no
part and no region.

### 6. Regions lie over the existing finishes

A piece of a wall face in a room draws the first of: the regions that cover it, topmost first;
the wall's own finish; the walls of the room; the walls of the story; neutral. An outdoor piece
draws the first of: the regions that cover it; the wall's own cladding; the story cladding; the
whole-side entry; neutral. A ceiling draws the regions, then the ceiling of the room, then the
ceilings of the story.

No existing key changes its meaning, and no entry is turned into a region. Removing every region
gives back the earlier picture. A later region in the list is over an earlier one.

### 7. A region paints the flat face and nothing else

A region is cut around openings. It does not paint reveals, casings, sills, lintels, trim, or
wall features. A flat painted dado is a region. A paneled wainscot is a wall feature (ADR-0223,
#364) with surfaces of its own. A region does not reach into a gable wall in this version; the
gable keeps its own entry. The facets of a bay are walls and are covered like walls.

### 8. Patterns are laid as if each finish covered the whole face

The cut changes the outline of a piece and not its texture coordinates. The courses of a finish
therefore line up on both sides of a region that interrupts it. Starting a pattern at the edge
of its region is a later option.

### 9. The 3D view cuts the triangles of a face and adds no plane

`core/` derives the covers of each face as convex pieces in face coordinates, topmost first. A
pure function in `core/` cuts a list of triangles along the boundary lines of the covers, each
line across the whole face, and gives each cell to the first cover that holds its center. The
engine builds one section for each finish from the cells. The ref a click picks on a cell of a
region is the region's ref. The section keeps the wall face it lies on beside that ref, since the
texture coordinates depend on the side of the wall. Ceilings are cut the same way in plan
coordinates.

The regions are an input of the scene view beside the paint. A changed height changes no paint, and
the view would otherwise keep the old walls. A plan with no region builds the meshes of today.

### 10. Four commands, and the paint commands for the finish

`finish-region/add`, `finish-region/update`, `finish-region/remove`, and `finish-region/reorder`
change the records. `paint/assign` and `paint/clear` on the region's ref change its finish. An add
can bring a finish with it, and it refuses the pattern sizes that `paint/assign` refuses. The
field is additive and raises the schema revision (ADR-0178). An older build keeps the field and
the paint entries, says that a newer build wrote the file, and draws the layers under the
regions. A build that knows regions and meets a part kind it does not know does not open the file,
as for every tagged union of the format (ADR-0178). The first schema therefore holds every part
kind and anchor of this design, also those that are drawn last.

### 11. The plan shows one height

The strip beside a wall face shows the finish at 1200 mm above the floor, divided where that
finish changes along the wall. The active region is marked along its run whatever its heights, and
also while it has no finish. A ceiling part is drawn as a dashed outline while its region is active.

### 12. "An area" is the third option of "Applies to"

The interface calls a region an area. "Applies to" offers the whole (all walls of the room, or
the story), then one wall, then "An area", wherever a wall or a ceiling takes a finish. "An
area" lists the areas of the room or of the outside of the story, and adds one from a starting
shape. An area with parts on a wall and on the ceiling is listed under both. When the chosen area
is taken away by an undo, the target goes back to the whole. Choosing an area makes its ref the surface that the existing pickers change. A click in
the 3D view on a piece that an area draws starts on that area.

### 13. Starting shapes come from how old houses are decorated

Inside: Wainscot, Frieze, Stripe, Accent panel, Diagonal, Wrap around the corners, Wrap onto the
ceiling, Custom shape. On a ceiling: Border, Divide the ceiling, Panel. Outside: Base, Upper
band, Band below the top, Turn the corner, Diagonal, Custom shape. Each makes an ordinary region.
The sizes are in the spec section.

### 14. A diagram in the inspector edits a part by pointer and by keyboard

A small drawing of the wall face, or of the ceiling in plan, shows the part with handles. A
handle can be dragged, and it takes focus and moves with the arrow keys. The diagram keeps the keys
it answers, because Delete is a shortcut of the whole editor and would delete the selected wall.
Every field can also be typed. Handles in the 3D view and on the plan come later.

## Alternatives considered

- **Dividing lines stored on a surface, with a finish for each cell.** A cell has no identity, so
  editing one line changes which finish goes where. A wainscot around a room is one line for
  each wall. Nothing runs past a corner. One idea is kept: a ceiling can be divided by a line,
  as a part of a region.
- **Named bands in the paint key**, through the `region` part of a `wall-face` ref. The key has
  no place for a height, each wall needs its own entries, and a diagonal and a ceiling are out
  of reach. It was the least change.
- **Shapes fixed in building coordinates and projected onto what they meet.** They cross corners
  for free and stay behind when a wall moves.
- **One record for each wall face.** It cannot say "every wall of this room", so a new wall has
  no wainscot, and a color that wraps a corner is two records that must be kept equal.
- **A second mesh in front of the wall for each region.** It is the quickest to build and brings
  back depth fighting.
- **Storing the wall's own finish and the room's finish as regions too.** They follow the rooms
  as the plan changes, which a stored extent does not, and every saved plan would need a
  migration. ADR-0296 weighed the same for cladding and kept the entries.
- **Free ceiling points in plan coordinates.** A point would stay behind when the room moves.
  Tying each point to a wall costs one more field and removes the problem.

## Consequences

- One record serves the dado of a room, an accent on one wall, a border on a ceiling, and a
  masonry base outside. The interior and the exterior work share the derivation, the cutting,
  and the inspector section.
- The simple paths are untouched. A user who never chooses "An area" stores no region and sees
  no new control but one option.
- The wall builder gains a cutting step. Its cost is paid only by faces that a region reaches. A
  wall also has one more draw call for each region on each of its faces.
- A build from before regions that drops an emptied room record leaves the regions of that room
  without a room. They stay in the file and draw nothing.
- A click on a wall can now pick one of several refs on one face. The paint target rule reads
  the ref of the clicked piece.
- The plan cannot show a wainscot and the wall above it at once. It shows one height.
- Areas of materials have one source, the covers, which the 3D view also uses.
- Curves, freehand outlines, gables, roof planes, floors, and coves wait. A new part kind is cut
  into convex pieces before the same cutting step, and a new scope is one more member of a
  union.
- The file stays open and documented: the records are plain data in the published schema, and
  an older build keeps what it cannot draw (ADR-0230).

## Amendments to earlier records

[[ADR-0296-a-cladding-is-a-finish-on-the-outdoor-faces-of-a-wall-with-one-default-for-each-story]],
decision 15, described a cladding region as a record with an id and an extent, with its finish
under a new ref, in front of the draw list. This record keeps those four points and designs the
rest. The extent is a list of parts. The record also serves rooms. ADR-0296 carries a dated
note.

[[ADR-0130-finishes-system-architecture]] said that a wainscot and the finish above it compose
through the upper `region` of the face. They compose through a finish region. The `region` part
of a `wall-face` ref keeps `exterior` as its one value. ADR-0130 carries a dated note.

[[ADR-0056-surface-paint-selection-and-treatments]] foresaw a subdivided face as several keys of
one `wall-face` ref. A subdivided face is now one key for each finish region that reaches it,
and the face keeps its own key. ADR-0056 carries a dated note.

ADR-0314 lists the draw order of a wall face in a room. The regions of
the room go in front of that list. Its rule for the paint target gains the third option.

## References

- `docs/specs/2026-06-29-finishes-system.md`, the section "Finish regions: several finishes on
  one wall or ceiling", with the sources for the period practice.
- `docs/plans/2026-12-25-divide-finishes-on-walls-and-ceilings.md`.
- Issues #1790, #378, #379, #364, #1323.

## Update, 2026-12-29: areas are built

Bands, outlines, and the three kinds of ceiling part are built, with their commands, the 3D view,
the plan, and the inspector. The `finishRegions` field came with schema version 19, revision 10.
`docs/user-guide/several-finishes-on-one-wall-or-ceiling.md` explains the feature to users.

The build differs from this record in one point:

- Decision 12 offers "An area" wherever a wall takes a finish, and starts a click in the 3D view on
  the area that was clicked. The Finish section of a bay window does neither. It has no "An area",
  and a click on a piece of an area on a facet starts on the cladding of the story, or on a facet
  when the story is clad. Areas do cover the facets, as decision 7 says. They are edited from a
  wall of the room or from an outside wall of the story.

Three points that this record left open came out like this:

- A room that is open to the sky offers no area, since its walls take claddings and it has no
  ceiling. Its walls are in the areas of the outside of the story.
- With a room selected, "An area" stands after "This room" and "All rooms on this floor", and only
  while "Surface" is on Walls or Ceiling. When the next room is selected after an area, the target
  is the walls of that room.
- The corners of an outline on a wall have fields and buttons. The corners of an outline on a
  ceiling have fields, but adding and removing one takes the keys of the diagram.

The section on finish regions in `docs/specs/2026-06-29-finishes-system.md` gives more detail than the
build in two places. It puts a swatch in each row of the list, and the rows have none. It also has the
user type the width of an accent panel, and the panel has a field for each end and none for the width.
The section "Interior wall finishes" still says that a covering reaches the full height of the wall
until the views draw regions, which they do now.
