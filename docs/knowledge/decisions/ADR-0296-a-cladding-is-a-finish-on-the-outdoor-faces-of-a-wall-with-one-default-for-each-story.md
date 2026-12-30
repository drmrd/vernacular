---
slug: decisions/ADR-0296-a-cladding-is-a-finish-on-the-outdoor-faces-of-a-wall-with-one-default-for-each-story
title: 'ADR-0296: A cladding is a finish on the outdoor faces of a wall, with one default for each story'
type: decision
tags:
  [
    paint,
    finishes,
    cladding,
    exterior-walls,
    surface-ref,
    patterns,
    registries,
    brick-bonds,
    core,
    engine,
    editor,
    schema,
  ]
related:
  [
    decisions/ADR-0130-finishes-system-architecture,
    decisions/ADR-0056-surface-paint-selection-and-treatments,
    decisions/ADR-0218-exterior-walls-follow-the-rooms-along-the-wall,
    decisions/ADR-0237-a-layered-assembly-holds-structure-and-the-finish-stays-a-surface-treatment,
    decisions/ADR-0250-tiled-image-finishes-and-world-anchored-texture-coordinates,
    decisions/ADR-0270-a-pattern-finish-is-drawn-from-a-registry-motif-as-a-repeating-texture,
    decisions/ADR-0271-the-first-click-on-a-roof-targets-the-whole-roof-and-a-click-on-the-selected-roof-targets-one-plane,
    decisions/ADR-0280-a-bay-window-is-a-hosted-element-kind-whose-facets-are-derived-as-walls-and-openings,
    decisions/ADR-0295-the-floor-structure-of-a-story-reaches-down-to-the-wall-tops-of-the-story-below,
    decisions/ADR-0178-schema-version-and-revision,
    decisions/ADR-0006-registry-pattern,
    decisions/ADR-0315-the-plan-draws-the-finish-of-a-wall-face-as-a-strip-beside-its-face-line,
    decisions/ADR-0310-an-opening-has-a-sill-setting-and-a-lintel-setting-and-masonry-cladding-makes-them-stone,
    decisions/ADR-0314-a-room-gives-its-walls-one-finish-and-a-gable-wall-and-the-roof-trim-are-parts-of-the-roof-finish,
    decisions/ADR-0326-a-finish-region-is-a-record-with-anchored-parts-that-lies-over-the-finishes-of-a-room-or-of-the-outside-of-a-story,
  ]
sourceFiles:
  [
    docs/specs/2026-06-29-finishes-system.md,
    core/model/paint.ts,
    core/paint/surface-drawn-as.ts,
    core/paint/paintable-surfaces.ts,
    core/topology/floor-plan-geometry.ts,
    core/topology/wall-face-records.ts,
    core/topology/room-walk.ts,
    core/geometry/region-difference.ts,
    core/commands/handlers/paint-commands.ts,
    core/commands/handlers/project-command-handlers.ts,
    core/scene/exterior-walls.ts,
    core/scene/wall-room-sides.ts,
    core/scene/junction-fade.ts,
    core/scene/roof-gable-walls.ts,
    core/scene/surface-uv.ts,
    core/patterns/pattern-motif.ts,
    core/patterns/pattern-shape.ts,
    core/registries/surface-patterns.ts,
    core/registries/roofing.ts,
    core/registries/construction-profiles.ts,
    engine/scene/wall-builder.ts,
    engine/scene/wall-prism.ts,
    engine/scene/wall-surface-table.ts,
    engine/scene/wall-head-band.ts,
    engine/scene/room-slab-band.ts,
    engine/scene-view/wall-element-builder.ts,
    engine/materials/surface-material-provider.ts,
    editor/plan/draw-surface-paint.ts,
    editor/plan/wall-finish-section.tsx,
    editor/plan/use-surface-paint-layer.ts,
    editor/paint/entity-surface.ts,
    editor/paint/use-entity-surface-bridge.ts,
    editor/plan/use-plan-selection.ts,
    bridge/react/scene-selection.tsx,
    bridge/selection/selection-store.ts,
    editor/paint/color-picker.tsx,
    editor/paint/pattern-picker.tsx,
    core/registries/brick-sizes.ts,
    editor/paint/brick-size-fields.tsx,
    editor/elements/bay/bay-finish-section.tsx,
    editor/plan/marked-faces.ts,
  ]
status: current
updated: 2026-12-29
---

# ADR-0296: A cladding is a finish on the outdoor faces of a wall, with one default for each story

## Status

Current. It settles the design questions of issue #1406 for exterior cladding (#379), and was
written before any of it was built. The update of 2026-12-27 below says what is built now. It
amends the section "Exterior-face addressing reuses the existing `wall-face`
ref" of [[ADR-0130-finishes-system-architecture]], and it does not replace that record: the
treatment seam, the registry for each surface family, and the split between structure and finish
all stand. ADR-0130, ADR-0056, ADR-0237, and ADR-0270 carry dated notes that point here.

Five choices in it were left open. Two are settled. The first cladding chosen on a story applies
to the story, and a later one applies to one wall (decision 5). The first version offers the older
brick sizes and not the modular one alone, as ruled on 25 December 2026 (decision 7). The other
three stand as working defaults, and the record is revised if a ruling differs:

- selecting a wall on the plan starts on its outside when it has one (decision 5);
- a color pick keeps the pattern of a surface, on floors and roofs as well as walls (decision 8);
- a wall face toward a courtyard counts as outdoors (decision 1).

The record was revised on the day it was written, after a review against the code and before
anything was built. The review found that the first rule for an outdoor face clad walls that
stand inside a room, and that the click rule could not be built as written. Decisions 1, 5, 7,
and 10 are the revised ones. A second check on the same day found that the click and the
selection read different sides of a wall. The ruling came later that day. Until then the working
default sent every choice on a wall with no cladding of its own to the story. Decision 5 now
asks whether the story has any cladding, and decision 15 records the direction that came with
the ruling: cladding as regions that do not depend on walls.

The full design, with the tables a developer builds from, is the section "Exterior wall types
and cladding finishes" of `docs/specs/2026-06-29-finishes-system.md`.

## Context

ADR-0130 decided that cladding is a `SurfaceTreatment` on the outside face of a wall, and that
the outside face is the existing `wall-face` ref whose side faces out, found through
`exteriorWalls`. That was written when a wall was exterior or not as a whole. Three things have
changed since.

- `exteriorWalls` now returns runs ([[ADR-0218-exterior-walls-follow-the-rooms-along-the-wall]]).
  One side of one wall can be outside for part of its length and face a room for the rest. The
  whole-side ref cannot hold a cladding on such a wall, because it would also cover the room.
- A pattern is drawn. [[ADR-0270-a-pattern-finish-is-drawn-from-a-registry-motif-as-a-repeating-texture]]
  built the lookup across registries and the repeating texture for the roof finishes. The issue
  texts for cladding and for interior wall finishes (#378) still say that a pattern is a flat
  color in 3D and that #378 will build the lookup. Neither is true now.
- The roof finishes showed how a person wants to finish a large thing: one choice for the whole
  roof first, and one plane after that
  ([[ADR-0271-the-first-click-on-a-roof-targets-the-whole-roof-and-a-click-on-the-selected-roof-targets-one-plane]]).
  A house has more outside walls than a roof has planes. Cladding them one face at a time is
  slow, and a wall drawn later would come out bare.

The people this is for restore old houses. They need the outside of the model to read as the
house they own: brick in the bond it was laid in, clapboard at the exposure it has, shingles in
the gable over siding below. They also redraw walls and add rooms often, and the cladding must
survive that.

The code was read before anything was decided. The findings that shaped the design:

- The 3D wall is one mesh for each edge of the wall graph, and each long face of an edge is a
  material group of its own (`engine/scene/wall-builder.ts:60-98` and `:360-361`,
  `engine/scene/wall-prism.ts:109-110`). A wall is cut into edges at every junction, and the
  room along a side of a wall changes only at a junction. So the face is already split wherever
  the outside ends.
- The kernel records the room along each side of each wall (`WallNetwork.faces`,
  `core/topology/wall-face-records.ts`). It gives no room to either side of a wall that ends
  free, because the outline of a room walks around such a wall. A partition stub in a room and a
  garden wall therefore look the same in the records.
- A bay opens its host wall, so the wall graph has no edge across the bay. The 3D view builds a
  band of wall over the opening as a mesh of its own (`engine/scene/wall-head-band.ts`).
- There is no paint tool. The click that selects a wall in 3D sets the paint target
  (`bridge/react/scene-selection.tsx`), and the selection that follows keeps a target only when
  the selected entity owns it (`editor/paint/entity-surface.ts`).
- The ref of a face group is always the whole side (`engine/scene/wall-prism.ts:25-27`), and the
  wall kind rebuilds only when walls, openings, or materials change
  (`engine/scene-view/wall-element-builder.ts:26-55`).
- A pattern on a wall face already draws if one is assigned
  (`engine/materials/surface-material-provider.ts:186-213`).
- The `courses`, `seams`, and `blocks` motifs cannot draw a surface with no lines, horizontal
  laps, or a bond whose courses differ.
- A color pick replaces a pattern with a solid color (`editor/paint/color-picker.tsx:30-36`).
- The schema of `paint` accepts any string key, and no repair removes a key it does not know.
- No command writes `Wall.constructionProfile`.

## Decision

### 1. The target is the outdoor face

An outdoor face is a stretch of one side of a wall that stands in the weather. It is derived for
each side of each edge of the wall network, from the face records of the plan geometry and the
rooms that are open to the sky:

- a side with a room along it is outdoors when that room is open to the sky;
- a side with no room along it is outdoors when the other side has a room;
- when neither side has a room, both are outdoors if the middle of the edge lies in no roofed
  room, and both are indoors if it lies in one.

The third rule is what separates a garden wall from a partition stub or a free-standing wall in
a room. It tests the point against the ring that the room's walls close and against the room's
holes. A stored custom outline is not read at any step, so it changes nothing.
`outdoorFaces(geometry)` in `core/scene/` returns the faces, and nothing stores them.

The band of host wall over a bay opening lies over no edge. The room runs on into the bay, so
the band has no outdoor face. Walls that close no room read as garden walls until the loop
closes.

Any loop of walls is a room, so garden walls that close a yard against the house change what the
house wall faces. A closed yard counts as roofed until its room purpose is Courtyard or Light
Well. A walled porch counts as roofed.

This differs from an exterior run in three cases. A wall toward a courtyard has a room on both
sides, and its courtyard face is still in the weather. A garden wall that closes no room has a
room on neither side and is outdoors on both. A wall inside a room has a room on neither side
and is outdoors on neither. `exteriorWalls` keeps its meaning and its readers, so the near-wall
fade still treats a wall toward a courtyard as indoors (#858).

### 2. A cladding has two addresses

- `{ kind: 'wall-face', wallId, side, region: 'exterior' }` is a wall's own cladding: the
  outdoor faces of that side, however many stretches they are.
- `{ kind: 'story-exterior', floorId }` is the story cladding: every outdoor face of the story.

`exterior` is the first value of the `region` that ADR-0056 reserved. `story-exterior` is a new
member of `SurfaceRef` that no mesh carries.

### 3. An outdoor face draws the first entry of a fixed list

The wall's own cladding, then the story cladding, then the whole-side entry, then the neutral
look. One function in `core/paint/`, `outdoorFaceDrawList`, builds the list from the wall id,
the side, and the floor id, and `surfaceDrawnAs` changes from one fallback to a list. Every
reader that asks what an outdoor face shows uses the two together: the 3D view, the inspector,
the plan, the default sill and lintel, the strip between stories, and the gable wall.
`resolveSurfacePaint` is not that question, because an exterior-region ref has no floor id to
find the story with. The part of a side that faces a room draws the whole-side entry only.

The whole-side step keeps every existing project as it is drawn today, with no migration.

### 4. Entries outlive changes to the rooms

A wall that stops being outdoors keeps its own cladding in the store, undrawn and unlisted, and
shows it again if it is outdoors again. A new wall on a clad story draws the story cladding with
nothing written. So do the parts of a wall drawn over existing walls and a pasted wall, which
have new ids. A moved wall keeps its entries, and a side turns with the wall. A new story copies
the story cladding of the nearest story below it, or the nearest above if none is below.
Deleting a story removes its entry.

One side of a wall has one own cladding, however many outdoor stretches it has. That is a limit
of the first release. Decision 15 says how it is lifted.

The first pull request that writes either key raises the schema revision and rewords the
description of `paint`. The number is taken at the merge, because the room finishes work raises
the same revision. The shape of the schema does not change.

### 5. The first cladding on a story goes to the story, and a later one to one wall

When the story has no cladding, the target is the story. When it has, a 3D click targets the
exterior region of the clicked side, and a plan selection targets an outdoor side of the
selected wall or bay. Said to a user: the first cladding you choose on a story covers the whole
story. After that, a choice covers only the wall you selected, unless you set "Applies to" to
"This story".

A story has cladding when the paint map holds its story cladding, an own cladding on a side of
one of its walls or bay facets that has an outdoor face now, or an own entry on the outside of a
gable wall of one of its roofs. A whole-side entry from before this work does not count, because
the story cladding covers it in the draw order.

One table in the spec gives the active paint surface for every way to reach a wall. In short:

| What the user does                                       | The story has cladding | Active paint surface                                                                         |
| -------------------------------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------- |
| Clicks an outdoor face in 3D, wall or bay not selected   | no                     | the story cladding                                                                           |
| The same click                                           | yes                    | the exterior region of the clicked side                                                      |
| Clicks an outdoor face of the selected wall or bay in 3D | either                 | the exterior region of the clicked side                                                      |
| Clicks a face toward a room, or the band over a bay      | does not matter        | the whole side, as before                                                                    |
| Selects a wall or bay with an outdoor face on the plan   | no                     | the story cladding                                                                           |
| The same selection                                       | yes                    | the exterior region of the first outdoor side or facet with its own cladding, else the first |
| Selects a wall with no outdoor face on the plan          | does not matter        | the whole left side, as before                                                               |
| Selects a bay with no outdoor face on the plan           | does not matter        | the left side of its first facet, as before                                                  |
| Clicks the outside of a gable wall                       | does not matter        | the gable's own ref, as before                                                               |
| Selects the selected wall or bay again on the plan       | either                 | the active surface stays                                                                     |
| Chooses a cladding while the wall or bay stays selected  | either                 | the active surface stays                                                                     |

The target is set when a wall or bay is clicked in 3D or becomes the selection, and it is not
set again while that wall or bay stays selected. A person who clicks a wall on a bare story and
tries brick and then clapboard changes the story both times, although the first choice has
already clad the story. A new target comes with a click on a face in 3D, with a wall or bay that
becomes the selection, or with a choice in the inspector ("Wall face", the facet of a bay, or
"Applies to"). Undo, redo, and removing a cladding do not set it, with one exception: when a room
beside the selected wall comes or goes and the "Wall face" switch loses the active option, the
section makes active the surface of the option that this side has now.

Sides are read left before right. The floor id of the story ref comes from the scene node of the
wall. A wall or bay with an outdoor face owns the story ref of its story at a selection change in
two cases: the story has no cladding, or the wall or bay was already the one selected entity. The
second case exists because the selection store makes a new set on every `select`, so a plan
click on the selected wall runs the selection rule again. The click and the selection ask the
same question about the same story, so a target that a click sets survives the selection change
that follows it. The hook that runs the rule reads the paint inside its effect, so a cladding
choice does not run it. An empty or multiple selection clears the target. Without that, a wall
selected again would keep its old target, because it owns it. The clear holds for every kind of
surface, so a ceiling, one plane of a roof, or the second side of a wall has to be chosen again
after Escape. "Apply texture" in the library is less strict: it accepts the story ref
for any selected wall or bay with an outdoor face, so that "This story" stays usable on a clad
story.

The "Wall face" switch of the wall inspector offers Outside for a side with an outdoor face and
keeps the letter for a side toward a room. Under Outside, "Applies to" offers "This story" and
"This wall" and shows the one that is active. It starts on "This story" on a bare story and on
"This wall" on a clad one. Choosing "This story" there, on any wall with an outdoor face, is the
way to change the story cladding later. With "This wall" active on a side that has no cladding
of its own, the controls show what the side draws, and a line says that it shows the cladding of
its story. A choice then writes the wall's own entry, and a change of one value starts from a
copy of what the side draws. The story has a button that removes its cladding. "Apply to every
story" and "Reset them" are one command and one undo step each, through a paint command that
takes many keys. The bay inspector gets a Finish section of its own, since a click on a facet
selects the bay.

### 6. Claddings are a registry family with a material

`core/registries/claddings.ts` holds `CladdingPattern`, a `SurfacePattern` with a `material` of
`brick`, `stone`, `stucco`, or `wood`. It merges into `builtinSurfacePatterns`. The starting
entries are stucco, clapboard, shingle siding, board and batten, coursed stone, and brick in
running, one-third running, common, English, Flemish, and stack bond. All are `pattern` treatments.
An image texture stays available on the same addresses and has no material.

`patternFamilyFor` takes the surface ref and not the kind, because a `wall-face` lists claddings
in its exterior region and interior patterns elsewhere. A `floor` or `room-floor` ref lists the
floor patterns, and a ceiling of either kind lists none.

`material` decides the second color control, the label of the size field, whether an opening
gets a stone sill and lintel by default, and whether a chimney stack or a porch pier may take
the entry.

### 7. Four motif kinds are added

`plain` has no line. `laps` has one horizontal line for each exposure. `battens` has a thin
vertical line along each edge of a batten, so that board and batten keeps one color with two
shadow lines. `bond` lists the courses of one repeat, each a list of stretchers and headers with
a shift made of half stretchers, half headers, and thirds of a stretcher. The six brick bonds are
six values of `bond`. The cell and the line test of `bond` are the "layout of one repeat" that #1410
asks for.

A bond is laid in a brick that the user chooses. A second registry,
`core/registries/brick-sizes.ts`, lists twelve sizes, each with a source and a note on its period.
Six are made today: modular, the standard of 1920, engineer modular, Norman, Roman, and the metric
brick of the United Kingdom. Six are older: the common brick of 1889, those of New England and of
the Western States in the 1890s, pressed face brick, the Roman brick of 1889, and a handmade brick
of the early 1700s. The length, the course height, and the joint can also be typed. A new bond
starts in the modular brick.

The surface stores the size as lengths, in an optional `brick` (length, width, and joint) on its
`pattern` treatment. `scale` stays the course height. The name is not stored; the control finds it
by comparing the lengths with the list. For a bond the course height field therefore sets the course
alone, where on stone it scales the whole pattern. The height of the brick alone is not stored,
because the course and the joint give it. A whole number of headers fills a stretcher, two or three
in the listed sizes, as the width of the brick asks. So every bond closes on itself in every size.
Choosing another size keeps the bond and the colors, and choosing another bond keeps the size and
the colors. `brick` needs a schema revision.

Running bond overlaps by half a brick in every size. Long bricks are usually laid with an overlap of
a third, so one-third running bond is an entry of its own, and the notes of the Norman and Roman
sizes name it. The owner ruled on 25 December 2026 that it should be in the list and should not
change the half overlap of the other bricks. Its courses go to and fro, one in line and the next
moved by a third, as Technical Note 30 of the Brick Industry Association draws them.

### 8. A color pick keeps the pattern

A color pick on a surface with a pattern sets the first color of the pattern and keeps the
pattern. Brick and stone get a second control for the mortar. Wood derives its shadow line from
the first color, mixed three tenths of the way to black. A size field sets `scale`. The rule
holds for every surface with a pattern, floors and roofs included. "Plain color" in the pattern
picker is the way back to a solid color. No picker had that choice before #1408, which added it
for every family together with the rule.

### 9. Which surfaces take a cladding

Walls and the facets of a bay window, by the rule of decision 1. The outside of a gable wall
keeps its own address and lists the cladding family. Without an entry it draws the own cladding
of the wall side under it, then the cladding of its story, then the whole side of that wall. It
draws the story cladding even when no wall stands under the edge, and it does not ask whether
the side under it faces a room. The strip of floor structure between two stories draws what the
wall above it draws, except toward a courtyard, where the strip has no outer face yet and stays
neutral. A chimney stack lists the brick, stone, and stucco entries (#1697). Porch
piers will list the same once they have texture coordinates. Columns, railings, trim, steps,
roof trim, and gutters take a color only.

### 10. The 3D view changes the address of a face and cuts no geometry

Each face group of each graph edge takes the exterior-region ref as its pick target when it is
outdoors, and draws by the list of decision 3. The wall builder gains the outdoor faces of the
story, and the wall kind rebuilds when they change. It compares them by value, so a renamed room
rebuilds nothing. The strip between stories and the gable fallback use the same list. The band
over a bay keeps the whole-side ref. The derivation is part of #1407, the engine work is an
issue of its own, and no geometry changes.

Courses are level around the house and from story to story, because texture coordinates are
anchored to the world ([[ADR-0250-tiled-image-finishes-and-world-anchored-texture-coordinates]]).
Vertical joints run on along a straight front and are not registered at a corner. Corner
closers, corner boards, and relief are left for later.

### 11. The plan draws the band it has

The color band along a painted face is drawn along each outdoor face on its outdoor side, in the
first color of what the face draws. It has a fixed width on the screen, so no simpler symbol is
needed at small scales. No hatch is drawn for a finish. The exported plan draws no finish today
and gains none here.

### 12. A sill and lintel follow the material

An opening whose setting is absent gets a stone sill and lintel when the outdoor face that holds
its center draws a registered cladding of `brick` or `stone`. A stored `none` or `stone` holds
whatever the cladding is (#1651).

Note, 2026-12-24:
[[ADR-0310-an-opening-has-a-sill-setting-and-a-lintel-setting-and-masonry-cladding-makes-them-stone]]
gives the sill and the lintel a setting each and adds two rules by the type of the opening. The
rule for the default stands.

### 13. A construction profile suggests into the wall's own cladding

When a command applies a profile, the exterior suggestion of ADR-0237 is copied into the
exterior region, and only when the outdoor face draws nothing. The exterior and the interior
suggestion are both judged against the paint as it was before the command.
`solid-masonry-brick` suggests
common bond and `solid-masonry-stone` suggests coursed stone. The framed profiles suggest
nothing. Nothing is built for this yet.

### 14. Interior wall finishes share the parts and not the registry

#378 gets its own registry family. It shares `patternFamilyFor(surface)`, the picker, the color
rule, the size field, the `plain`, `laps`, and `seams` motifs, the world-anchored drawing, and
the face records that name the room on each side of a wall. It does not wait for cladding, and
cladding does not wait for it.

### 15. Cladding regions come later and go on top of the two addresses

Both addresses tie a cladding to something else in the plan, one side of a wall or a story. The
direction is cladding as regions that do not depend on walls. A wall may carry several
claddings, such as brick to the sill line with shingles above, and one region may run across
adjacent walls. This record does not design that feature. It checks that what the first release
stores leaves room for it.

- A cladding region would be a stored record of its own, with an id and an extent: the stretches
  of outdoor wall it covers, on one wall or several, and a range of heights. Its finish would be
  an entry in `project.paint` under a ref of a new kind that carries the region id. The paint
  map stays the one home of a finish (ADR-0056).
- A region goes in front of the list of decision 3. A piece of an outdoor face draws the region
  that covers it, then the wall's own cladding, then the story cladding, then the whole-side
  entry. `outdoorFaceDrawList` gains the regions at its head. The list is then asked for a
  piece of a face, so its readers pass the piece and the 3D view cuts the face at the region's
  edges. No stored key changes.
- The two entries keep their keys and their meaning. The wall's own cladding stays the finish of
  the whole outdoor part of one side, and the story cladding stays the finish of every outdoor
  face that nothing else covers. Both follow the rooms as the plan changes, which a stored
  extent does not, so they remain as the layers under the regions.
- A plan saved by the first release needs no migration of its claddings. It opens with the
  picture it had and with no regions. The two entries are never turned into regions. They stay
  under them, so a cladding on a side that has no outdoor face now is kept too.

Nothing changes in a key or a name now. Three changes were weighed and not made.

- Storing a wall's own cladding as a region record from the start. The record, its extent, and
  the way to edit it would have to exist before any cladding ships, and an entry for "the
  outdoor part of this side" is wanted under the regions in any case.
- Another word for the `region` field or its `exterior` value, since "region" will mean two
  things. The field has been in `SurfaceRef` since ADR-0056. A saved key holds only the value,
  and a cladding region will have a ref kind of its own, so the two never meet in a plan file.
- A height in the key of the story or the wall entry. An entry without one reads as "every
  height", which is what it means today. A band of heights is what a region is for.

The rule of decision 5 stores nothing. It is a starting point, and the design of regions can
replace it without touching a saved plan.

Update, 2026-12-25: the feature is designed in
[[ADR-0326-a-finish-region-is-a-record-with-anchored-parts-that-lies-over-the-finishes-of-a-room-or-of-the-outside-of-a-story]].
It keeps the four points above. The record is called a finish region, its extent is a list of
parts, and it also serves the walls and ceilings of a room.

## Alternatives considered

- **The story as the target for every wall that has no cladding of its own.** This was the
  working default. Every wall of a clad story would start on "This story", so a person who
  clicks the rear wall to stucco it would re-clad the house unless they changed "Applies to"
  first. With the ruled order, cladding the house is still one choice, and every later choice
  starts on the wall in hand.
- **The clicked wall as the target every time.** It is the easiest rule to say. A bare house
  would then take one choice for each wall, or a change of "Applies to" before the first one.
- **Keep the whole-side ref as the address (ADR-0130 as written).** It needs no new key. It
  fails on a wall that is outside along part of a side, which ADR-0218 made an ordinary case: a
  wall that runs past the end of a room, or a wall with an addition against half of it. The
  cladding would show in the room.
- **One ref for each exterior run.** It is the most exact address. But runs are derived from the
  rooms, so a run has no stable identity. Adding a partition that meets the wall would split a
  run and orphan its cladding.
- **Outdoor faces from `wallStretches`, the cut that `exteriorWalls` uses.** This was the first
  draft. It reads "no room on either side" as outdoors, which clads a partition stub and a
  free-standing wall inside a room, and it cuts at the corners of a custom room outline, which
  need not be junctions. The face records with a point test for the one open case have neither
  fault.
- **A wall split by the user wherever the outside ends.** No command splits a wall, and it would
  make people model the building around a finish.
- **No story cladding; an action that writes every wall.** This is what #1412 first described.
  A wall drawn afterward is bare, and a re-clad means running the action again. A stored
  default covers both, and the action is still there to reset walls that differ.
- **One cladding for the building.** A house with one material below and another above is
  common, so the building is too large a unit. "Apply to every story" covers the uniform house
  in one step.
- **A brick bond as a `courses` motif with more fields.** `courses` has one stagger for every
  course. English, common, and Flemish bond need courses that differ, and Flemish needs two
  brick lengths within a course. A list of courses says this directly and leaves room for a
  bond with another count of stretcher courses.
- **A registry entry for each bond in each brick size.** It needs no new field in the file. It
  would list seventy-two radio buttons, and a typed size would have no home.
- **A running bond that follows the length of the brick.** It would shift long bricks by a third and
  the others by half, with one entry fewer. But a new size would then change the pattern of a wall,
  and a user who has a Roman brick in half bond could not draw it.
- **The name of the brick size in the file.** A reader that does not know the name could not draw
  the wall, a corrected size would change saved houses, and a typed size would need the lengths
  anyway.
- **One brick size, scaled by the course height.** This was the first draft. Roman and Norman brick
  are long for their height, so no scale of a modular brick gives them.
- **A hatch on the plan for the cladding.** A hatch in a plan stands for the material a wall is
  built of. That is the construction profile, where brick veneer is a layer. Two hatches for one
  wall would disagree.
- **Claddings and interior patterns in one family.** A room would list brick bonds, and an
  outside wall would list wallpaper.

## Consequences

- A person clads a story in one choice, and a wall drawn later comes out clad.
- After that first choice, a choice on a wall changes that wall only. Changing the story
  cladding takes one more step, "This story" under "Applies to".
- A plan saved by the first release needs no migration of its claddings when cladding regions
  arrive.
- A project from before this work looks the same. Its outside paint is whole-side entries, which
  the list still draws.
- A painted whole side under a story cladding is hidden on its outdoor faces. It still shows
  where the side faces a room.
- An older build that opens a file with a cladding says a newer build wrote it, keeps both keys,
  and draws the outdoor faces without the cladding.
- The wall kind of the 3D view rebuilds when the outdoor faces of a story change, which it did
  not before. The cost is one build of the walls of that story.
- A story being drawn on a clad house shows its cladding on both sides of each wall until the
  walls close a room.
- A facet of a bay window has no control for a cladding of its own until the bay inspector has
  its Finish section. Until then it draws the story cladding, unless a texture is applied to it
  from the library.
- A house wall along a yard or a porch loses its cladding when walls close the loop. In the yard
  it returns when the room gets the purpose Courtyard or Light Well.
- The strip between stories is not clad toward a courtyard.
- A color pick on a patterned floor or roof no longer makes it a solid color. Tests of that
  behavior changed with #1408.
- The paint target is cleared when the selection becomes empty or holds several entities. Before
  #1408 it stayed, and tests in `entity-surface.test.ts` and `use-entity-surface-bridge.test.tsx`
  pinned that. They changed with it.
- `patternFamilyFor` changes its parameter, so its callers and `surface-patterns.test.ts` change.
- Deleting a wall leaves its own cladding in the store, as it leaves its whole-side paint today.
  #1323 tracks the cleanup of leftover paint.
- Three sizes rest on weak sources: the exposure of shingle siding, the block size of coursed
  stone, and the handmade brick of the early 1700s. Each is one line of a registry.
- The older brick sizes are averages and trade standards. They get a wall closer than the modular
  brick does, and the user still has to measure the house.
- A wall that is changed from modular to Norman or Roman brick stays in running bond with an overlap
  of half a brick, which is the less usual layout for them. The note under the size says so, and the
  user has to choose the other bond.
- The 3D view draws one texture for each brick size in use, where it drew one for each bond and
  pair of colors.
- A build that does not know `brick` keeps it when it saves, unless the user gives the surface
  another kind of finish there.
- A brick is cut wherever a corner falls. Brickwork that turns a corner with closers is a later
  issue.

## Amendments to earlier records

[[ADR-0130-finishes-system-architecture]] said that the exterior face is the whole-side
`wall-face` ref and that cladding changes neither `SurfaceRef` nor the key. Decisions 1 to 3
replace that: the address is the exterior region or the story, and `SurfaceRef` gains a member.
Its statement that exterior-ness is recomputed and never stored still holds. ADR-0130 carries a
dated note.

[[ADR-0056-surface-paint-selection-and-treatments]] reserved `region` on the `wall-face` ref
with no value. `exterior` is its first value, and `story-exterior` joins the union. The click
rule of decision 5 adds to the click rules there, and the selection rule gains the story ref as
a surface that a wall can own. ADR-0056 carries a dated note.

[[ADR-0237-a-layered-assembly-holds-structure-and-the-finish-stays-a-surface-treatment]] left
the shape and the target of a suggested finish to the first reader. Decision 13 names the target
for the outside and reads "a face that has no treatment" as "a face that draws nothing".
ADR-0237 carries a dated note.

[[ADR-0270-a-pattern-finish-is-drawn-from-a-registry-motif-as-a-repeating-texture]] lists three
motif kinds and two families. Decisions 6 to 8 add a family and four kinds, and they change what
a color pick does to a surface that has a pattern. ADR-0270 carries a dated note.

[[ADR-0218-exterior-walls-follow-the-rooms-along-the-wall]] is not changed. Outdoor faces are
read from the face records of the kernel and not from the stretches of that record.

## Update (2026-12-24): the plan draws a strip and not the old band

Decision 11 relied on the band that the plan has. The ink of the face line covers that band, so
[[ADR-0315-the-plan-draws-the-finish-of-a-wall-face-as-a-strip-beside-its-face-line]] replaces it
with a strip beside the line. What the strip shows, and that there is no hatch, is as decision 11
says. The same record names the button of the bay inspector "Apply finish to all facets".

## Update (2026-12-27): one wall and a whole story can be clad

Issues #1408 and #1412 are built. The cladding registry holds stucco, clapboard siding, shingle siding,
board and batten, coursed stone, and the six brick bonds of decision 7. The wall inspector offers
"Outside" and "Applies to", and a new story takes the cladding of its neighbor. The two paint keys are
schema version 19, revision 9. The stone sills and lintels of decision 12 (#1651) are built as described in
[[ADR-0310-an-opening-has-a-sill-setting-and-a-lintel-setting-and-masonry-cladding-makes-them-stone]].
The plan draws the cladding along each outdoor face and marks the faces that a choice reaches (#1409).

Not built yet:

- Of the brick bonds (#1410), the size of the brick on a wall. `core/registries/brick-sizes.ts` lists the
  twelve sizes, but every bond is laid in the modular brick, and the course height field scales the whole
  pattern. The `brick` field, its schema revision, and its controls are still to come.
- Of the plan (#1409), the highlight of one outdoor face under the pointer.
- The Finish section of a bay (#1789), the gable wall in the inspector (#1616), and the claddings of a
  chimney stack (#1697).

The build settled three points that this record left open. The finishes specification has each rule:

- The unit size of a pattern lies between 1 mm and 100 m, like every other length. A stored size
  outside that range stays as it is, so an old file can still be edited.
- `paint/set-entries` refuses the floor and the ceiling of a single room. Such a finish needs a room
  record (ADR-0298), and this command writes none.
- The size fields start in inches or millimeters, where other length fields start in feet or
  meters. An exposure of 4 1/2 inches would read 0.375 in feet.

## Update (2026-12-27): button names, and the size of a copied pattern

The button that decision 5 calls "Reset them" is now "Reset the walls to the story's cladding". The old
name said nothing to someone who hears the button without the line above it. On a story that has no
cladding the same press leaves the walls bare, so there the button reads "Remove the walls' own
cladding". For the same reason the button of a single wall reads "Remove this wall's cladding" on such a
story, and "Use the story's cladding" on a clad one.

A surface that shows an inherited pattern gets a copy of it when one value changes. That copy may keep a
size outside the range of 1 mm to 100 m if an entry of the project already holds the same pattern at that
size. Before this, the first color picked on such a surface was refused without a message.

## Sources

Read on 24 December 2026. The quotes are in the "Sources" list of the spec section.

- Wikipedia, "Brickwork": the layouts of running (stretcher), English, Flemish, and common
  (American) bond, and that "six is the most common number of courses of stretchers" in common
  bond. The article does not cover stack bond.
- Wikipedia, "Brick": the modular brick of the United States and its nominal sizes with a 3/8
  inch joint. The article lists it as a modern standard and gives no date for it.
- For the other brick sizes, read on 25 December 2026: Technical Note 10 of the Brick Industry
  Association, the brickwork dimensions guide of the Brick Development Association, F. E. Kidder's
  "Building Construction and Superintendence" (1898), Hool and Johnson's "Handbook of Building
  Construction" (1920), Circular 109 of the Bureau of Standards (1921), and Preservation Brief 2 of
  the National Park Service. The spec section says which size comes from which.
- For one-third running bond, read on the same day: Technical Note 10 again, and Figure 3 of
  Technical Note 30 of the same association.
- Western Red Cedar Lumber Association, the pages on bevel siding and on board and batten: the
  exposed face of bevel siding by nominal width, and the usual batten and board widths.
- Wikipedia, "Ashlar": a block height of about 35 centimeters, marked there as needing a
  citation.
- No source was found for the exposure of shingles on a wall. The entry starts from the roofing
  shingle and is marked unverified in the spec.

## References

- `docs/specs/2026-06-29-finishes-system.md`, the section "Exterior wall types and cladding
  finishes".
- Issues #1406 (this design), #379 (the cladding work), #1407 to #1412, #1651, #1697, #1616,
  #1618, #378, #858 (a courtyard as open air for the fade), and #1323 (leftover paint).
- [[ADR-0280-a-bay-window-is-a-hosted-element-kind-whose-facets-are-derived-as-walls-and-openings]]:
  why a facet is a wall for this rule.
- [[ADR-0295-the-floor-structure-of-a-story-reaches-down-to-the-wall-tops-of-the-story-below]]:
  the strip between stories that draws the wall above it.
- [[ADR-0178-schema-version-and-revision]]: what a raised revision tells an older build.
- [[ADR-0006-registry-pattern]]: the registry shape.

## Update, 2026-12-24: a face toward a room has a list too

ADR-0314 gives the walls of a room, and those of all rooms of a story, a finish. A stretch of a wall
side toward a room draws its whole-side entry, then the walls of its room, then the walls of its
story. The list of an outdoor face does not change, and no finish of a room reaches it.

## Update, 2026-12-29: the rest of the list is built

Everything under "Not built yet" in the update of 2026-12-27 is built now:

- The size of the brick is a field of its own, with the named sizes and a custom one. It came with schema
  version 19, revision 11.
- An outdoor face lights up under the pointer on the plan while its wall is selected.
- A bay window and a chimney stack have a Finish section, and the Finish section of a roof lists its gable
  walls. A facet therefore has the control that the consequences above say it lacks.

Decision 15 is built as ADR-0326 designs it. The areas of a story come before the list of decision 3.

[[ADR-0314-a-room-gives-its-walls-one-finish-and-a-gable-wall-and-the-roof-trim-are-parts-of-the-roof-finish]]
replaces two rows of the table in decision 5, for a wall that faces a room. A click on a face toward a
room starts on all walls of that room. So does selecting a wall with no outdoor face on the plan. In both
cases a side with a finish of its own starts on that side. The row for a bay with no outdoor face stands.
