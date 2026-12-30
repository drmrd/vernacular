# Finishes system: floor, interior wall, and exterior wall finishes

Status: ratified by the owner on 2026-08-14 (ADR-0130). The exterior section was settled on
2026-12-24 (ADR-0296), and its part on sills and lintels was refined the same day (ADR-0310). The
interior wall section was settled on that day as well (ADR-0314), and the section on finish regions
on 2026-12-25 (ADR-0326).
Epic: #208. Children: #377 (floor, done), #378 (interior wall), #379 (exterior wall types and cladding).
Architecture decisions: ADR-0130, ADR-0296 for exterior cladding, ADR-0310 for sills and lintels,
ADR-0314 for interior walls, and ADR-0326 for several finishes on one wall or ceiling.

## Purpose

The model carries geometry but not the materials on its surfaces. A finishes system
describes what a building is made of, inside and out, and keeps that description as
project data so it drives both the 2D plan and the 3D model. This spec covers the three
slices of the epic (floor finishes, interior wall finishes, exterior wall types and cladding
finishes), how they reuse the existing paint model rather than duplicating it, and how the
foundational floor slice generalizes into the seam the two wall slices build on.

This is a design and decomposition document. It writes no implementation. It records the
shapes the system reuses, the one extension it needs, and the two cross-cutting open
questions, with resolutions.

## What already exists

The finishes system sits on a paint foundation that several prior slices already shipped.

- The surface paint model (ADR-0048, ADR-0056). A `SurfaceRef` addresses a paintable
  surface (`core/model/paint.ts`): a `wall-face` with a `wallId` and a geometric `side`
  (`left` or `right`) plus an optional `region`, a `floor` with a `floorId`, or a `ceiling`
  with a `floorId`. A `SurfaceTreatment` discriminated union holds what is applied. The
  store is `project.paint`, keyed by a derivation-independent `surfaceKey`. `resolveSurfacePaint`
  reads it.
- The treatment union has three built variants: `{ kind: 'solid'; color; finishId }`,
  `{ kind: 'pattern'; patternId; scale; colors }`, and `{ kind: 'tiled-image'; texture; rotation;
tint }`. The third replaces the shape ADR-0056 reserved (`assetRef`, `repeatMm`,
  `rotationDeg`); the tile size comes from the pack manifest, and ADR-0250 records the shape.
- 2D rendering of paint on the plan (a color band along a wall face, a floor fill) and 3D
  rendering through a material provider (`engine/materials/surface-material-provider.ts`) that
  keys a material by surface and reads `resolveSurfacePaint` (ADR-0067).
- One floor color for each story and a 3D-selectable floor surface (#205, closed). Finishes for
  a single room are #1560 and #1561 (ADR-0298).
- Floor wearing-surface finishes (#377, closed; PR #385). This is the first material-backed
  treatment: a floor-pattern registry (`core/registries/floor-patterns.ts`) of wood plank,
  ceramic tile, and parquet, mapped to the `pattern` treatment variant, resolved through
  `resolveSurfacePaint`, drawn on the 2D floor fill and the 3D floor surface, and exposed in
  the floor finish picker (`editor/plan/room-finish-section.tsx`).
- The sheen finish registry (`core/registries/finishes.ts`): flat through gloss, mapping a
  `finishId` to roughness, sheen, and specular.
- Wall construction profiles as registry data (#365 groundwork): `core/registries/construction-profiles.ts`
  and `core/scene/construction-profile.ts`. A profile is the layered structural assembly of a
  wall (framing system plus ordered material layers, interior face to exterior face) with a
  total thickness the 2D wall symbol reads and the 3D wall builder will read.
- Period trim profiles as registry data (#364 groundwork): `core/registries/trim-profiles.ts`
  and `core/scene/trim-profile.ts`. Wall and ceiling feature records (paneling, beadboard,
  coffers, beams, medallions) are the part of #364 that is not built yet.
- Topological exterior-wall derivation: `core/scene/exterior-walls.ts` returns the exterior
  runs of each wall, each with the unit `outwardNormal` toward the outside. A run is a stretch
  of a wall with a room along exactly one side, so one wall can have several (ADR-0218).

So the floor slice of this epic is delivered. This spec treats it as the proven seam and
specifies the two remaining slices against it.

## The material-treatment seam

The floor slice proved a general shape. Naming it is most of the design work for the rest.

A finish is a `SurfaceTreatment` placed on a `SurfaceRef` in `project.paint`. A material
finish (a wood floor, a wallpaper, a brick cladding) is a non-solid treatment variant whose
`patternId` (or, later, `assetRef`) names a registry entry that carries the material
parameters and the colors or image the surface is drawn in. The same four moving parts repeat
for every surface:

1. A registry of materials for that surface family (ADR-0006), each entry an `id` plus
   material parameters (colors, repeat scale, roughness, and, for an image-backed material, a
   content-addressed asset reference).
2. A `SurfaceTreatment` variant that names a registry entry. `pattern` for procedurally drawn
   materials (planks, tile grids, brick bonds); `tiled-image` for photographic materials.
3. `resolveSurfacePaint`, unchanged, reads the treatment off the surface.
4. The 2D plan and the 3D material provider read the treatment and the registry entry and
   render it; the editor exposes a picker.

The floor slice is the first instance: the floor-pattern registry, the `pattern` variant, the
floor fill and floor surface, the floor finish picker. The interior-wall and exterior-wall
slices are the second and third instances of the same shape on different surfaces and
registries. The store, the resolver, and the treatment shapes do not change between instances.
Cladding adds two addresses to the key, which the exterior section explains. This is the reuse the epic asks for: one treatment model with a registry per surface, instead
of several parallel mechanisms.

One generalization was needed beyond the floor slice, and it is built. The 3D material provider
first resolved a `pattern` treatment's `patternId` against the floor-pattern registry alone. The
roof finishes needed a pattern outside that registry before the walls did, so that work replaced
the lookup (ADR-0270). `builtinSurfacePatterns` merges the pattern families, ids are unique across
them, and `patternParameters` in `engine/materials/surface-material-provider.ts` finds an entry
of any family by id and draws its motif as a repeating texture. A new family joins the merge and
needs no change in the engine.

## Relationship to #205

#205 (floor color and texture, closed) and #377 (floor wearing-surface finishes,
closed) are one coherent floor-treatment flow, not two parallel features. #205 shipped the
`solid` treatment and the 3D-selectable floor surface. #377 added material finishes on that
same `floor` `SurfaceRef`, through the same `project.paint` store, as the `pattern` variant.
The finishes system is the generalization of #205's color-or-texture into the
`SurfaceTreatment` union: a solid color is one variant, a material finish is another, both on
the same surface and store. The wall slices follow the same rule. No surface gets two finish
mechanisms.

#205 gave each story one floor color, which every room on the story shares. A room's own floor and
ceiling finish is #1560 (the model, the commands, and the format) and #1561 (the views and the
inspector). It uses the same store and the same union, and ADR-0298 records it.

## Floor finishes (delivered)

Floor finishes are #377, shipped. This spec records them as the reference instance of the
seam and does not re-specify them. The only floor follow-up this spec names is the shared
`tiled-image` variant (photographic wood or stone), which is now built and is described under
cross-cutting work below.

## Interior wall finishes (#378)

ADR-0314 settled this section. A wall covering is plaster, paper, boards, or tile drawn flat on the
inside of a wall. It is a finish, so it adds no geometry.

### The coverings

`core/registries/interior-wall-coverings.ts` holds the family. It is a registry of its own (ADR-0006),
so a list of wall coverings shows no floor surface and a list of floor surfaces no wall covering.
Each entry has a `material`, which names its second color and its size. Sizes are in millimeters.
The colors and the roughness are starting values and no test pins them.

| Id                  | Name              | Material | Motif                                                | Second color           | Size field   |
| ------------------- | ----------------- | -------- | ---------------------------------------------------- | ---------------------- | ------------ |
| `plaster`           | Plaster           | plaster  | `plain`                                              | none                   | none         |
| `striped-wallpaper` | Striped wallpaper | paper    | `seams`, spacing 90, seam 30                         | Pattern color          | Repeat       |
| `diamond-wallpaper` | Diamond wallpaper | paper    | `diamonds`, repeat 100 by 100, figure 36 by 50       | Pattern color          | Repeat       |
| `beadboard`         | Beadboard         | wood     | `seams`, spacing 38, seam 3                          | derived from the first | Bead spacing |
| `horizontal-boards` | Horizontal boards | wood     | `laps`, exposure 140, shadow 3                       | derived from the first | Board width  |
| `subway-tile`       | Subway tile       | tile     | `courses`, unit 152, course 76, stagger 0.5, joint 2 | Grout                  | Tile height  |
| `square-wall-tile`  | Square wall tile  | tile     | `courses`, unit 108, course 108, stagger 0, joint 2  | Grout                  | Tile height  |

A search of trade and restoration articles on 24 December 2026 gave bead spacings from 1-1/2 to 3
inches for old beadboard; the entry takes the low end, 38 mm. The tile sizes are the nominal 3 by 6
inches and 4-1/4 inches. No source was read for them, nor for the width of the boards or the
repeats of the two papers, which are drawing choices. The size field changes any of them.

`diamonds` is a motif kind with a figure of `figureWidth` by `figureHeight` in the middle of a cell
of `repeatWidth` by `repeatHeight` and one more on its corners. Every second column of figures
therefore stands half a repeat lower. Its unit size is `repeatHeight`. The figure takes the second
color. A figured paper that needs more than this is an installed image (`tiled-image`).

### Where a covering is stored

| Surface                      | Ref                                           | Key                           |
| ---------------------------- | --------------------------------------------- | ----------------------------- |
| One side of one wall         | `wall-face` with no region                    | `wall-face:<wallId>:<side>`   |
| The walls of one room        | `room-walls`, with the fields of `room-floor` | `room-walls:<room record id>` |
| The walls of all story rooms | `{ kind: 'story-walls', floorId }`            | `story-walls:<floorId>`       |

A stretch of a wall side toward a room draws the first of these that has an entry, in the order of
the table, and else the neutral look. A stretch is toward a room when it is no outdoor face. The
room along it comes from the face records of the plan geometry. Where these name none, for a wall
that stands inside a room or the band over a bay, it is the roofed room that holds the middle of
the stretch. `room-walls` follows the rules of the other finishes of a room (ADR-0298).

A side has one entry of its own, so two rooms along one side share it. Their `room-walls` finishes
can differ.

### The controls

- The room inspector: "Surface" reads Floor, Walls, Ceiling, and "Applies to" chooses this room or
  every room of the story.
- The wall inspector: under the letter of a side toward a room, "Applies to" reads "All walls of the
  room" and "This wall". It starts on the first, so a covering chosen from a wall goes to the whole
  room. This is the order the owner set on 2026-12-25. "This wall" gives the side its own entry,
  and "Same as the room" removes it. A side with an entry of its own starts on "This wall".
- A click on a wall in the 3D view targets the walls of the room along the clicked stretch. A
  second click on the same wall targets that wall alone.
- "Same as the room", and "Reset them" in the room inspector, keep the outside of the house as it
  looks. When an outdoor part of the same side draws the entry that goes, the command stores the
  treatment under the exterior region of the side.
- Both use the picker with swatches and "Plain color", the color rule, the second color, the size
  field, the sheen for a plain color, and the installed images.

On the plan the band along a wall face takes the first color of whatever the stretch draws. The 3D
view draws the pattern, anchored to the world, so courses are level around a room.

A lower and an upper band on one face, such as a painted dado under a papered wall, a stripe, an
accent, and every other part of a wall with a finish of its own are finish regions (ADR-0326, issue
#1790). They join "Applies to" as a third option, "An area". See "Finish regions: several finishes
on one wall or ceiling". An earlier version of this section used the `region` part of a `wall-face`
ref for bands. That part names a fixed part of one wall side and holds no height, so it stays as it
is and bands are regions. A covering reaches the full height of the wall until the views draw
regions. The modeled wainscot with its paneling stays with #364.

### Open question 1: wall covering finish versus modeled paneling feature

#364 models paneling, beadboard, and wainscot as wall features. #378 asks whether a
finish-driven wall covering (for example wallpaper) is distinct from a modeled paneling
feature, or whether they compose, so the same thing is not represented two ways.

Resolution: they are distinct representations on different axes, and they compose.

- A finish is a `SurfaceTreatment` on a `wall-face` `SurfaceRef`. It has no geometry and no
  thickness. It tints or textures the face. Wallpaper, a painted color, and a flat covering
  are finishes. This is the finishes system's job.
- Paneling, beadboard, wainscot, coffers, and beams are modeled features (#364). They carry
  profile geometry (raised panels, bead spacing, rails and stiles, a wainscot height, a
  moulded cap) and stand proud of the wall plane. They are geometry, not a finish. This is
  the old-house vocabulary track's job.
- They compose two ways. First, by region: a wainscot feature occupies the lower band of a
  wall, and the wall area above it carries a wallpaper or paint finish, either as the finish of
  the wall or the room, or as a finish region (ADR-0326).
  Second, by surface: a feature's own faces are surfaces that carry finishes, so paneling can
  be painted or stained, and a wainscot's panels can carry a different finish from the wall
  above. A finish never produces geometry, and a feature never replaces a finish; a feature is
  a host whose surfaces and surrounding regions take finishes.

This keeps a single rule: geometry lives in features, color and texture live in finishes. A
wall with a painted wainscot below and a papered wall above is a wainscot feature, a finish on
the wainscot's surfaces, and a finish on the wall above it. None of it is represented twice.

## Exterior wall types and cladding finishes (#379)

ADR-0296 settled this section on 2026-12-24. It answers the open points of #1406, and it is what
#1407 to #1412, #1651, #1697, and the wall-pattern part of #378 build against. A file and line
named here refers to the code at the 0.5.0 release. The rule for the paint target follows a
ruling of the same day: the first cladding on a story goes to the story, and a later one goes to
one wall.

A cladding is what the outside of a wall is finished in: stucco, brick in a bond, clapboard,
shingles, board and batten. It is a finish, so it has no thickness and adds no geometry. The
section uses three terms.

- An outdoor face is a stretch of one side of a wall that stands in the weather. No roofed room
  lies along it, and the wall does not stand inside one.
- The story cladding is the one finish that every outdoor face of a story draws unless the wall
  says otherwise.
- A wall's own cladding is a finish stored for the outdoor faces of one side of one wall.

A wall's own cladding covers the whole outdoor part of a side in the first release. Claddings
that cover part of a wall, or run across several walls, come later as regions of their own; see
"Cladding regions, later".

### Outdoor faces

`exteriorWalls` (ADR-0218) lists a stretch of a wall as an exterior run when exactly one of its
sides has a room. Cladding needs another test, for three cases that the run gets wrong. A wall
that faces a courtyard or a light well stands in the weather and is clad, but the courtyard is a
room, so the stretch has a room on both sides and is no run. A garden wall has no room on either
side, so it is no run either, and both of its faces are outdoors. A wall that stands inside a
room, such as a partition that stops short of the far wall, has no room on either side as well,
and both of its faces are indoors.

The source is the plan geometry of the story (`FloorPlanGeometry`,
`core/topology/floor-plan-geometry.ts`). Its `network.faces` name the room along each side of
each wall (`core/topology/wall-face-records.ts`), and its `rooms` say which rooms are open to the
sky. A roofed room is a room that is not open to the sky. The test runs for each edge of the
network, which is the piece of a wall between two junctions, and for each side of the edge. The
room on a side of an edge is the `roomIndex` of the face stretch that holds the middle of the
edge.

| Side of an edge                                             | Outdoors                                           |
| ----------------------------------------------------------- | -------------------------------------------------- |
| A room lies along it                                        | when that room is open to the sky                  |
| No room lies along it, and a room lies along the other side | yes                                                |
| No room lies along either side of the edge                  | when the middle of the edge lies in no roofed room |

The third row is where a garden wall and a wall inside a room part. The kernel gives no room to
either side of a wall that ends free, because the outline of the room walks around it
(`roomOfEachHalfEdge` and `outlineFacesOf`, `core/topology/room-walk.ts`). The same holds for a
wall that touches nothing and for walls that close no room. For such an edge, and only for such
an edge, a point decides: the middle of the edge lies in a room when it is inside the ring that
the room's walls close and in none of the room's holes (`pointInRegion`,
`core/geometry/region-difference.ts`). The ring and the holes are those of
`derivePlanRooms(network)`. The `polygon` of the geometry's `rooms` is not used, because a
stored custom outline replaces it (`mergeOverride`, `core/topology/rooms.ts`). An edge with a
room along a side never takes the point test: its center line lies on the ring of that room,
where the test has no reliable answer, and the face records have already answered.

Nothing here reads a custom outline, so a room with one has the same outdoor faces as without.

The positive side of a wall is its left, the side `leftNormal(start, end)` points to. Edges of
one wall that follow each other with the same outdoor side join into one outdoor face. #1407 adds
this to `core/scene/` beside `exteriorWalls`:

```ts
export interface OutdoorFace {
  /** The wall's id as a `wall-face` ref takes it. A scene node id adds the `wall:` prefix. */
  wallId: string
  side: 'left' | 'right'
  /** Along the wall from its start, in millimeters. */
  fromMm: number
  toMm: number
}

export function outdoorFaces(geometry: FloorPlanGeometry): OutdoorFace[]
```

Both entry points of the scene graph set `SceneGraph.planGeometry`, with one entry for each
story, and the builder context of the 3D view holds it (`engine/scene-view/element-builder.ts`).
The 3D view, the plan, and the inspector therefore read the same value.

The tests of #1407 cover these cases by name:

| Case                                                                  | Outdoor faces                                    |
| --------------------------------------------------------------------- | ------------------------------------------------ |
| A wall between a roofed room and the open air                         | the open-air side                                |
| The same wall drawn in the opposite direction                         | the same physical side, under the other name     |
| A wall between two roofed rooms                                       | none                                             |
| A wall between a roofed room and a courtyard                          | the courtyard side                               |
| A wall with a neighbor room along part of one side                    | that side, along the rest of it                  |
| A garden wall, away from every room                                   | both sides                                       |
| A partition stub: one end on a wall, the other free in a roofed room  | none                                             |
| A free-standing wall inside a roofed room                             | none                                             |
| The host wall of a bay window                                         | none across the bay; the pieces beside it as any |
| A facet of a bay window                                               | its outer side                                   |
| A wall that ends free in a courtyard                                  | both sides                                       |
| A wall that runs from inside a roofed room out through its outer wall | none along the piece inside, both sides outside  |
| A free-standing ring of walls inside a roofed room, itself roofed     | none                                             |
| A room with a stored custom outline, at the inner faces of its walls  | the same as without the outline                  |
| Walls that close no room                                              | both sides of each                               |
| A yard closed by garden walls and the house, with no room purpose     | none on the house; the outer side of yard walls  |

Four of these need a note.

- The host wall has no edge across a bay. The bay opens the wall there
  (`NetworkWall.openStretches`, `core/topology/open-stretches.ts`), so the graph holds only the
  pieces beside it. The 3D view still builds a band of wall over the opening
  (`engine/scene/wall-head-band.ts`). The room runs on into the bay (ADR-0280), so both faces of
  that band are indoors. It has no outdoor face and keeps the whole-side entries.
- A ring of walls that stands free inside a room reads the room around it on its outer side and
  the room it closes on its inner side, so the first row of the rule decides both.
- Walls that close no room read as garden walls. While a story is being drawn on a house that
  has a story cladding, its walls are clad on both sides until the loop closes, and the picture
  corrects itself at that moment. This is accepted. Guessing which side of an open chain will be
  the inside would be wrong as often as right.
- A closed yard counts as roofed until its room purpose is Courtyard or Light Well. A walled
  porch counts as roofed. Any loop of walls is a room, and those two purposes are the only ones
  that are open to the sky (`core/registries/room-purposes.ts`); Porch is not one of them. The
  house wall along such a yard or porch therefore loses its cladding when the loop closes. In
  the yard it comes back when the user gives the room one of the two purposes.

A wall with no edge of its own has no outdoor face. That is a wall with no length, or one that
lies wholly on a wall drawn before it (`SetAside`, `core/topology/floor-plan-geometry.ts`).

`exteriorWalls` does not change. The near-wall fade and the front direction keep reading it, so
the fade still treats a wall toward a courtyard as an indoor wall. #858 tracks that. Cladding
answers the courtyard question for itself and leaves the fade alone. The facets of a bay window
are walls of the network (ADR-0280), so they get outdoor faces by the same rule and need no case
of their own.

Cladding does not read `wallStretches` (`core/scene/wall-room-sides.ts`), the cut that
`exteriorWalls` uses. That function cuts a wall at the corners of the room polygons it is given,
so a custom outline moves its answer, and it cannot tell a stub inside a room from a garden wall.
The face records come from the walk that makes the rooms, and they name the room on each side,
which interior wall finishes and room finishes need as well.

Outdoor faces are derived on every read and never stored.

### Where a cladding is stored

A cladding is a `SurfaceTreatment` in `project.paint`, like every finish. It has two addresses.

```ts
// A wall's own cladding: the outdoor faces of one side of one wall.
{ kind: 'wall-face', wallId, side, region: 'exterior' }   // key wall-face:<wallId>:<side>:exterior

// The story cladding: every outdoor face of one story.
{ kind: 'story-exterior', floorId }                        // key story-exterior:<floorId>
```

`region` is the face-subdivision seam that ADR-0056 added to the `wall-face` ref, and `exterior`
is its first value. It means "the parts of this side that face outdoors", however many stretches
that is today. One side of a wall can be outdoors for part of its length and face a room for the
rest, so the whole-side ref cannot hold a cladding: it would cover the room as well. A ref for
each stretch cannot hold one either, because stretches are derived and change with the rooms.
The type of `region` stays `string`. Its values are a short closed list in code, and a later
height band (the area above a wainscot, ADR-0223) adds its own names.

`story-exterior` is a new member of `SurfaceRef`. No mesh carries it. It exists so that a house
is clad in one choice, and so that a wall drawn later comes out clad. It follows the roof, where
the ref without an edge is the whole roof and a plane with no entry of its own draws it
(ADR-0271).

An outdoor face draws the first of these that has an entry:

1. the wall's own cladding, `wall-face:<wallId>:<side>:exterior`;
2. the story cladding, `story-exterior:<floorId>` of the wall's story;
3. the whole-side entry, `wall-face:<wallId>:<side>`;
4. the neutral look of the role.

Step 3 keeps a project from before this work as it was. Its painted outside faces are whole-side
entries, it has no story cladding, and so every face draws what it drew. No migration runs. Once
a story has a cladding, that cladding outranks an old whole-side color, which is what a person
who clads a story expects. The part of a side that faces a room draws the whole-side entry, then
the finish of its room; see "Where a covering is stored" in the interior section.

One function in `core/paint/` builds the list, so that no reader builds its own:

```ts
/** The refs an outdoor face draws from, in order: own cladding, story cladding, whole side. */
export function outdoorFaceDrawList(
  wallId: string,
  side: 'left' | 'right',
  floorId: string,
): SurfaceRef[]
```

`surfaceDrawnAs` (`core/paint/surface-drawn-as.ts`) takes one fallback today. It changes to take
a list and to return the first ref that has an entry, or the first ref of the list when none
has. The 3D section, the inspector, the band on the plan, the default sill and lintel, the strip
between stories, and the gable wall all ask "what does this face show" with these two functions.
`resolveSurfacePaint` does not answer that question for an outdoor face. Given the
exterior-region ref it returns the wall's own entry and nothing more, because that ref has no
floor id to find the story with. The room finishes work (#1560) makes `resolveSurfacePaint` fall
back to the story for the surfaces of a room, and that change does not reach a `wall-face` ref,
so the two do not meet.

The floor id comes from the wall's scene node (`WallSceneNode.floorId`, set in
`core/scene/wall-node.ts`). The facets of a bay are wall nodes too and carry it.

What happens to the entries when the building changes:

| Change                              | Result                                                                                           |
| ----------------------------------- | ------------------------------------------------------------------------------------------------ |
| A wall is drawn on a clad story     | Its outdoor faces draw the story cladding. Nothing is written.                                   |
| A room is added outside a clad wall | The face is no longer outdoors. Its own cladding stays in the store, undrawn and unlisted.       |
| That room is removed again          | The face is outdoors again and draws its own cladding as before.                                 |
| Garden walls close a yard beside it | The same as an added room, until the purpose of the yard is Courtyard or Light Well.             |
| A wall is deleted                   | Its own cladding stays in the store with nothing to draw on, as its whole-side entries do today. |
| A wall is moved or turned           | Its entries stay. A side is left or right of the wall's direction and turns with the wall.       |
| An end is dragged past the other    | Left and right change places on the ground, so the entry is now on the opposite physical side.   |
| A wall is drawn over existing walls | It is stored as parts with new ids (`addWallHandler`). The parts draw the story cladding.        |
| A wall is pasted                    | The copy has a new id and no paint entry (`pasteEntities`). It draws the story cladding.         |
| A bay loses a facet                 | The facet's entries are removed, the exterior region with them (`core/bay/bay-facet-paint.ts`).  |
| A story is deleted                  | Every entry keyed by the story is removed in the same command, and undo restores them.           |
| A story is added                    | It copies the story cladding of the nearest story below it, or the nearest above if none.        |

Deleting a wall removes no paint entry today (`core/commands/handlers/wall-commands.ts` does not
touch `paint`). A leftover entry draws nothing. #1323 tracks the cleanup for roofs and porches, and
it should grow to cover wall faces with their regions. A story takes the four entries that are keyed
by its own id with it: `story-exterior`, `story-walls`, `floor`, and `ceiling`. The entries of its
walls, rooms, and roofs stay. `removeFloorHandler`
(`core/commands/handlers/project-command-handlers.ts`) does this, and `addFloorHandler` in the same
file writes the copy of the cladding for a new story. "Nearest" is by the `elevation` of the
stories. The facet row is the one place where paint already leaves with its owner. The new key needs
no change there, because `surfaceKeyOwnerId` reads the id up to the side.

No command splits a stored wall, joins two walls, or moves a wall to another story, so the table
has no row for those. A tee leaves both walls whole.

One side of a wall has one own cladding, however many outdoor stretches the side has. A long
wall that is brick on one stretch and shingled on another, with a room between them on that
side, cannot be stored. The user draws it as two walls. This is a limit of the first release and
not of the design; see "Cladding regions, later".

The JSON schema of `paint` keys entries by any string, so no field changes and no migration is
needed. The first pull request that writes one of the two keys raises the schema revision and
rewords the description of `paint`, as earlier revisions of version 19 did for other
descriptions. That is #1408. The revision is 6 today (`CURRENT_SCHEMA_REVISION`,
`core/model/factories.ts`), and the room finishes work raises it too, so the number is taken at
the merge: whichever lands second takes the next one.

After the raise, an older build says that a newer build wrote the file (ADR-0178). Without it,
the older build would show the house bare and say nothing. It keeps both keys when it saves,
because no repair removes a paint key it does not know (`core/repairs/`). The same pull request
names the two keys in the `SurfaceTreatment` entry of
`docs/specs/2026-06-10-vernacular-floor-plan-format.md`.

### Cladding regions, later

Both addresses tie a cladding to something else in the plan: one side of a wall, or a story. A
house is not always clad that way. One wall can be brick up to the sill line and shingled above
it, and one band of shingles can run across several walls. The design is meant to grow into
cladding regions that do not depend on walls. That feature is not designed here. What is settled
is how the two addresses leave room for it.

- A cladding region would be a stored record of its own, with an id and an extent. The extent
  names the stretches of outdoor wall that the region covers, on one wall or on several, and a
  range of heights. Its finish would be an entry in `project.paint` under a ref of a new kind
  that carries the region id, so a finish still has one home.
- A region goes in front of the list that an outdoor face draws from. A piece of a face draws
  the region that covers it, then the wall's own cladding, then the story cladding, then the
  whole-side entry.
- The two entries of the first release keep their keys and their meaning. The wall's own
  cladding stays the finish of the whole outdoor part of one side. The story cladding stays the
  finish of every outdoor face that nothing else covers. Both follow the rooms as the plan
  changes, which a stored extent does not, so they remain as the layers under the regions.
- A plan saved by the first release therefore needs no migration of its claddings. It opens with
  the picture it had and with no regions. The two entries are never turned into regions. They stay
  under them, so a cladding on a side that has no outdoor face now is kept too.

The `region` part of a `wall-face` ref is a different thing from a cladding region. It names a
fixed part of one wall side, and `exterior` is its one value for cladding. The rule for the
paint target, below, stores nothing. The design of regions can change it without touching a
saved plan.

That design now exists. It is the section "Finish regions: several finishes on one wall or
ceiling" (ADR-0326), which serves walls indoors, ceilings, and cladding with one record. It keeps
the four points above. The record is called a finish region, and its extent is a list of parts.

### Which surfaces take a cladding

| Surface                                     | Address                                  | Entries it lists         | Draws when it has no entry                       |
| ------------------------------------------- | ---------------------------------------- | ------------------------ | ------------------------------------------------ |
| Outdoor face of a wall                      | exterior region of the side              | every cladding           | story cladding, then the whole side              |
| Outdoor face of a bay window facet          | exterior region of the facet's side      | every cladding           | story cladding, then the whole side              |
| Outside of a gable wall                     | `gable-wall`, side `outside` (unchanged) | every cladding           | the list of the wall side under it, see below    |
| Edge of the floor structure between stories | none (ADR-0295)                          | none                     | what the outdoor face of the wall above it draws |
| Chimney stack                               | `chimney` (unchanged)                    | brick, stone, and stucco | the masonry look of today                        |
| Porch piers                                 | `porch-part`, part `piers` (unchanged)   | brick, stone, and stucco | the look of today                                |
| Porch columns, railing, trim, and steps     | `porch-part` (unchanged)                 | none: a color only       | the look of today                                |
| Roof trim and gutters                       | unchanged                                | none: a color only       | the look of today                                |

A gable wall keeps its own address, so a shingled gable over a clapboard story is one entry on
the gable. Its fallback today is the whole side of the wall under it, and there is none when no
wall stands under the edge (`outsideFallback`, `core/scene/roof-gable-walls.ts`). With cladding,
the outside of a gable draws the first of these that has an entry:

1. its own `gable-wall` entry;
2. the own cladding of the wall under the edge, on the side that `under.exteriorSide` names;
3. the story cladding of the gable's story;
4. the whole side of that wall.

Steps 2 and 4 drop out when no wall stands under the edge, and step 3 still holds, because
`gableWallNode` knows the story. The list does not ask whether the side under the gable is an
outdoor face. A lower addition against that end of the house puts a room along the wall, and the
gable above the addition's roof is still in the weather. With a wall under the edge, steps 2 to
4 are `outdoorFaceDrawList` for that side.

The strip of floor structure between two stories has no address and draws what the wall face
above it draws (ADR-0295). It follows the cladding where the strip has an outer face, which is
along the outside of the building. Toward a courtyard it does not: `outerWallFacesOf`
(`core/scene/room-outline-stretches.ts`) gives no face for a side that a room shares with
another room, a courtyard is a room, and so that part of the strip keeps its neutral look. This
is a limit of the first release, listed under "Left for later".

A chimney stack and a porch pier are masonry, so they list the masonry entries and stucco and
never a siding. They read the same registry as the walls (#1697), so a bond is defined once. A
stack already has texture coordinates and draws a pattern as soon as a family lists one. Porch
piers have none yet (`engine/scene/porch-support-builder.ts`), so they come after the first
release as an issue of their own.

A face toward a courtyard is an outdoor face by the rule above and is clad like any other. A
garden wall that closes no room has two outdoor faces, and both draw the story cladding. A wall
that stands inside a roofed room has none, so the story cladding never shows indoors.

### The cladding registry

Claddings are a third pattern family beside floors and roofing, in
`core/registries/claddings.ts`. An entry is a `SurfacePattern` with one more field:

```ts
export type CladdingMaterial = 'brick' | 'stone' | 'stucco' | 'wood'

export interface CladdingPattern extends SurfacePattern {
  material: CladdingMaterial
}
```

`material` decides four things, so no entry repeats them:

| `material` | Second color                              | Size field                     | Stone sill and lintel by default | Listed for chimney stacks and piers |
| ---------- | ----------------------------------------- | ------------------------------ | -------------------------------- | ----------------------------------- |
| `brick`    | Mortar, chosen by the user                | Brick size, see below          | yes                              | yes                                 |
| `stone`    | Mortar, chosen by the user                | Course height                  | yes                              | yes                                 |
| `stucco`   | none                                      | none                           | no                               | yes                                 |
| `wood`     | Shadow line, derived from the first color | Exposure, or Board spacing (1) | no                               | no                                  |

(1) Board spacing for an entry whose motif is `battens`, where the unit is the distance from one
batten to the next.

The starting entries follow. Sizes are in millimeters. The colors and the roughness are starting
values and a matter of the picture, not a standard, so no test pins them.

| Id                             | Name                   | Material | Motif                                                  | Starting colors      | Roughness |
| ------------------------------ | ---------------------- | -------- | ------------------------------------------------------ | -------------------- | --------- |
| `stucco`                       | Stucco                 | stucco   | `plain`                                                | `#d8d0c0`            | 0.95      |
| `clapboard`                    | Clapboard siding       | wood     | `laps`, exposure 114, shadow 6                         | `#e8e4da`            | 0.6       |
| `shingle-siding`               | Shingle siding         | wood     | `courses`, unit 150, course 140, stagger 0.5, joint 6  | `#7a5c42`            | 0.85      |
| `board-and-batten`             | Board and batten       | wood     | `battens`, spacing 254, batten 76, shadow 6            | `#e8e4da`            | 0.6       |
| `coursed-stone`                | Coursed stone          | stone    | `courses`, unit 700, course 350, stagger 0.5, joint 10 | `#9a968c`, `#c9c4b6` | 0.9       |
| `brick-running-bond`           | Running bond           | brick    | `bond`, see below                                      | `#8e4a3a`, `#cfc8b8` | 0.9       |
| `brick-one-third-running-bond` | One-third running bond | brick    | `bond`, see below                                      | `#8e4a3a`, `#cfc8b8` | 0.9       |
| `brick-common-bond`            | Common bond            | brick    | `bond`, see below                                      | `#8e4a3a`, `#cfc8b8` | 0.9       |
| `brick-english-bond`           | English bond           | brick    | `bond`, see below                                      | `#8e4a3a`, `#cfc8b8` | 0.9       |
| `brick-flemish-bond`           | Flemish bond           | brick    | `bond`, see below                                      | `#8e4a3a`, `#cfc8b8` | 0.9       |
| `brick-stack-bond`             | Stack bond             | brick    | `bond`, see below                                      | `#8e4a3a`, `#cfc8b8` | 0.9       |

`SurfacePattern.roughness` is a required field (`core/registries/surface-patterns.ts`), which is
why the table gives one for every entry. Painted boards are the smoothest of these and stucco
the roughest. For scale, the sheen registry gives matte paint 0.9 and flat paint 0.95
(`core/registries/finishes.ts`).

Where the sizes come from, and how far to trust them:

- Clapboard. The Western Red Cedar Lumber Association gives an exposed face of 4-1/2 inches
  (114 mm) for bevel siding of 6 inch nominal width, "assuming minimum one inch overlaps", and
  2-1/2 inches for 4 inch boards. Older houses often have a narrower exposure than new work, so
  the size field matters here.
- Board and batten. The same association calls 1 by 3 inch battens on 1 by 10 inch boards "a
  frequent combination". The entry draws the nominal sizes, a 76 mm batten on a 254 mm spacing.
- Shingle siding. No source for the exposure of wall shingles was read. The entry starts from
  the wood shingles of the roofing registry (course 140, unit 150). That is a roof exposure, and
  a wall can show more of each shingle, so 140 is likely on the low side. Treat it as
  unverified. A check against a shingle trade manual may change it, and the change is one line
  of the registry.
- Coursed stone. Wikipedia's "Ashlar" gives a block height of "about 35 centimetres" and marks
  the sentence as needing a citation. That is tall for the wall of a house. The length of 700 is
  a drawing choice. Low confidence.
- Brick. A new bond starts in the modular brick of the United States, which is not a period size.
  The user can choose another; see "The size of the brick".

Ids are unique across the three families, and the test that pins this for floors and roofing
covers claddings too. `builtinSurfacePatterns` merges the cladding registry in, so the one
lookup of ADR-0270 finds a cladding by id and the 3D view needs no new lookup.

`patternFamilyFor` takes the surface kind today, and a kind is no longer enough: a `wall-face`
lists claddings in its exterior region and interior wall patterns elsewhere. It changes to take
the `SurfaceRef`:

| Surface ref                                                                       | Family                                      |
| --------------------------------------------------------------------------------- | ------------------------------------------- |
| `floor`, `room-floor`                                                             | floor patterns                              |
| `roof-plane`, `roof-deck`                                                         | roofing                                     |
| `wall-face` with region `exterior`, `story-exterior`, `gable-wall` side `outside` | claddings                                   |
| `chimney`, `porch-part` with part `piers`                                         | claddings whose material is not `wood`      |
| `wall-face` with no region, `gable-wall` side `inside`                            | the interior wall family, once #378 adds it |
| `ceiling`, `room-ceiling`, and any other                                          | none                                        |

`room-floor` and `room-ceiling` are the refs of the room finishes work (#1560), which gives
`room-floor` the floor family and calls the function with a kind. Whichever of the two lands
second changes the callers to pass the ref and keeps the other's rows. The legends of the
pattern picker (`PATTERN_LEGENDS`, `editor/paint/pattern-picker.tsx`) are keyed by kind as well
and move with it.

#### A drawn pattern or an image

The starting entries are all `pattern` treatments. A drawn pattern needs no asset, works
offline, takes any color, and is laid out at the real size of the brick or board. An image
texture from an installed pack stays available on an outdoor face through the picker of
ADR-0250, as on any wall face: it is a `tiled-image` treatment in the same address. An image has
no `material`, so it gives no default sill and lintel, and the user sets those on the opening.
Rubble stone has no regular repeat to draw, so it is an image and not a starting entry.

### Four new motif kinds

`PatternMotif` (`core/patterns/pattern-motif.ts`) has `courses`, `seams`, and `blocks`. None of
them draws a surface with no lines, horizontal lines alone, a thin line at each edge of a wide
strip, or courses that differ from each other. Four kinds are added. Each needs what ADR-0270
asks of a motif kind: its line test, its repeat cell, its unit size in `pattern-shape.ts`, and a
test that the cell is seamless.

```ts
| { kind: 'plain' }
| { kind: 'laps'; exposure: number; shadowWidth: number }
| { kind: 'battens'; spacing: number; battenWidth: number; shadowWidth: number }
| {
    kind: 'bond'
    /** A stretcher plus one vertical joint. */
    stretcherModule: number
    /** How many headers with their joints fill one stretcher module: 2, or 3 for a long brick. */
    headersPerStretcher: number
    /** A brick's height plus one bed joint. The unit size of the motif. */
    courseHeight: number
    jointWidth: number
    /** The courses of one repeat, from the bottom up. */
    courses: readonly BondCourse[]
  }

export interface BondCourse {
  /** The bricks of the course in order. The list repeats along the course. */
  units: readonly ('stretcher' | 'header')[]
  /** The course is moved along the wall by the sum of these. Empty means not moved. */
  shift: readonly ('half-stretcher' | 'half-header' | 'third-stretcher')[]
}
```

- `plain` has no line. Its cell is 1000 by 1000 and its unit size is 1000, so that `scale` stays
  a finite number. The entry still gives the surface its name, its roughness, and its
  `material`. The engine may draw it without a texture.
- `laps` draws one horizontal line, `shadowWidth` high, at the bottom of every `exposure`. The
  cell is `exposure` square and the unit size is `exposure`. It has no vertical joint: the butt
  joints of real boards fall at random and are left out.
- `battens` draws two vertical lines in every `spacing`, each `shadowWidth` wide, one along each
  edge of a batten that is `battenWidth` wide. The batten and the board between battens both
  take the first color. The cell is `spacing` square and the unit size is `spacing`. `seams`
  cannot draw this: its line test is `xMm < motif.seamWidth` (`core/patterns/seams-raster.ts`),
  so a seam as wide as a batten fills the whole batten with the line color, and on wood the line
  color is a shadow. White board and batten would come out with a dark stripe 76 mm wide.
- `bond` draws a bed joint at the bottom of every course and a vertical joint at the start of
  every brick. A stretcher is `headersPerStretcher` headers long. The cell is as wide as the
  least common multiple of the lengths of its courses' unit lists, and `courses.length` courses
  high. The unit size is `courseHeight`.

All six brick entries use `stretcherModule` 203.2, `headersPerStretcher` 2, `courseHeight` 67.7,
and `jointWidth` 9.5. That is the modular brick of the United States, 7-5/8 by 3-5/8 by 2-1/4
inches (194 by 92 by 57 mm) with a 3/8 inch joint, which gives nominal sizes of 8 by 4 by 2-2/3
inches. A surface can be laid in another brick, and the motif is then drawn with the numbers of
that brick (see "The size of the brick").

| Bond              | Courses of one repeat, bottom to top (units; shift)                                          | Cell width            | Cell height |
| ----------------- | -------------------------------------------------------------------------------------------- | --------------------- | ----------- |
| Running           | stretcher; none, then stretcher; half a stretcher                                            | 1 module              | 2 courses   |
| One-third running | stretcher; none, then stretcher; a third of a stretcher                                      | 1 module              | 2 courses   |
| Common            | stretcher; none, then stretcher; one header; the pair twice more; then header; half a header | 1 module              | 7 courses   |
| English           | stretcher; none, then header; half a header                                                  | 1 module              | 2 courses   |
| Flemish           | stretcher and header; none, then stretcher and header; half a stretcher and half a header    | 1 module and 1 header | 2 courses   |
| Stack             | stretcher; none                                                                              | 1 module              | 1 course    |

The shifts follow the layouts as Wikipedia's "Brickwork" describes them. Running bond is
"staggered by half a stretcher". English bond alternates stretching and heading courses "with
the headers centred over the midpoint of the stretchers", which half a header gives when two
headers fill a stretcher. Flemish bond "has one stretcher between headers, with the headers
centred over the stretchers in the courses below", which half a stretcher and half a header give
for a brick of any length. Common bond "may have between three and nine courses of stretchers
between each course of headers", and "six is the most common number", so the entry has six. A bond
with another count is one more registry entry. The article does not cover stack bond. Its layout is
what the name says: every course is the same, so the vertical joints line up.

Norman and Roman brick are three headers long. In English bond one header in three then sits over a
joint between two stretchers, and none sits over the middle of a stretcher. A shift that centers a
header on a stretcher would put a joint over a joint. Common bond moves its stretcher courses by one
header. That is the half brick of running bond for a modular brick and a third of a brick for a long
one. Half a long brick would put a joint of the header course straight over a joint of the course
below.

Running bond is moved by half a brick in every size. Masons usually lay the long bricks with a shift
of a third instead: Technical Note 10 of the Brick Industry Association says to "select one-third
running bond when brick width is one-third of brick length". That is a pattern of its own in the
list. The user chooses the pattern and the size separately, and neither choice changes the other.
The notes of Norman and Roman name the usual pattern, and the user decides whether to follow them.

In one-third running bond every second course is moved by a third of a brick, and the course after
it is back in line with the first. Figure 3 of the association's Technical Note 30 draws it that
way. The pattern looks the same from either side, so there is no direction to choose. The shift is a
third of the module for any brick, which is one header of a Norman brick and two thirds of a header
of a modular one. On a real wall every second course would start with a third of a brick at a corner
or a door. This entry has no such piece, as the other bonds have no closers: the corner or the
opening cuts the bricks where it falls.

The texture of a pattern is 256 pixels square (`core/patterns/pattern-raster.ts`), so a joint
thinner than the cell divided by 256 can vanish. In the modular brick the largest cell is the common
bond, 203.2 by 473.9, where the 9.5 joint is five pixels high. The thinnest line in any listed size
is the bed joint of common bond in pressed face brick, at 2.7 pixels.

The function that #1410 asks for, "the layout of one repeat of a bond", is the cell and the line
test of this motif. The swatch of #1618 draws the same raster, so the picker and the wall agree.
#1618 lands before #1410, so the bonds have their swatches from the day they are listed.

Not drawn in the first release: closers at corners and openings, the relief of lapped boards
(#1619), butt joints, and weathering.

### Colors and size on a clad face

A `pattern` treatment stores its own `colors` and `scale` for each surface, so two walls in the
same bond can differ in brick color. `colors[0]` is the brick, board, or stucco. `colors[1]` is
the line.

- A color pick on a surface that has a pattern keeps the pattern and sets `colors[0]`
  (`colorChoiceCommand`, `editor/paint/color-picker.tsx`). Before #1408 it replaced the pattern
  with a solid color, which made painted clapboard impossible, and brick in any color but the
  first. The rule holds for floors and roofs too, so the color control means one thing everywhere.
  On a floor or a roof the pick leaves `colors[1]` as it is.
- The way back to a flat color is a "Plain color" choice at the head of the pattern picker
  (`PatternPicker`, `editor/paint/pattern-picker.tsx`). Every family has it, floors and roofs
  included, since the color rule above took away their only way back. Choosing it stores a solid
  treatment with the first color of the pattern and the default sheen, `matte` (the default of
  `assignSurfacePaint`). It is the selected choice when the surface has a solid color or no
  entry.
- For `brick` and `stone` a second control, labeled Mortar, sets `colors[1]`.
- For `wood` there is no second control. The line is the shadow under a board or beside a
  batten, so the command that sets `colors[0]` also sets `colors[1]` to the shadow of that
  color. The shadow is the color mixed three tenths of the way to black:
  `mixColors(color, black, 0.3)`, which mixes in OkLab (`core/color/operations.ts`). One named
  function beside `mixColors` holds the share, and the registry builder calls the same
  function, which is why the table above gives one color for wood. The share is a drawing
  choice.
- The size field sets `scale`, the unit size in millimeters (ADR-0270). It is labeled Exposure
  for wood, Board spacing for board and batten, and Course height for brick and stone, and
  stucco has none. For wood and stone the whole cell scales with it. For brick it sets the
  course and nothing else, because a brick has a size of its own.
- The size fields of a cladding start in inches, or in millimeters in a metric project. Every other
  length field starts in feet or meters, where a joint of 3/8 inch cannot be read. The user can
  still pick another unit in the field.
- A pattern size is between 1 mm and 100 m, like every other length, and `paint/assign`,
  `paint/set-entries`, and `finish-region/add` refuse any other. A size outside that range is
  accepted only when an entry of the project already holds the same pattern at that size. An old
  file can then still be edited, also where a wall, a room, or a plane of a roof gets its own copy
  of the pattern it shows.

#### The size of the brick

A person who restores a house knows its bricks: they can be measured on the wall, and they are
rarely the modular brick. Under the mortar color a bond has the list "Brick size" and three fields,
"Brick length", "Course height", and "Joint width". The list fills the fields, and the user can
type over any of them. When the lengths match no size in the list, the list says "Custom size".

| Name                         | Actual length by height (in.) | Joint | Course               | Headers | Period, as the note under the list gives it                                                          |
| ---------------------------- | ----------------------------- | ----- | -------------------- | ------- | ---------------------------------------------------------------------------------------------------- |
| Modular                      | 7-5/8 by 2-1/4                | 3/8   | 67.7 mm, 3 in 8 in.  | 2       | the usual brick of the United States today (nominal 8 by 2-2/3)                                      |
| Standard, 1920               | 8 by 2-1/4                    | 3/8   | 67.7 mm, 3 in 8 in.  | 2       | the United States standard from about 1920, still made                                               |
| Engineer modular             | 7-5/8 by 2-13/16              | 3/8   | 81.3 mm, 5 in 16 in. | 2       | a taller brick of today                                                                              |
| Norman                       | 11-5/8 by 2-1/4               | 3/8   | 67.7 mm, 3 in 8 in.  | 3       | as made today (nominal 12 by 2-2/3); 12 by 2-3/4 around 1920; usually laid in one-third running bond |
| Roman                        | 11-5/8 by 1-5/8               | 3/8   | 50.8 mm, 2 in 4 in.  | 3       | as made today (nominal 12 by 2); usually laid in one-third running bond                              |
| UK metric                    | 215 by 65 mm                  | 10 mm | 75 mm                | 2       | the usual brick of the United Kingdom today                                                          |
| Common brick, 1889           | 8-1/4 by 2-1/4                | 1/4   | 63.5 mm              | 2       | the United States trade standard by 1889                                                             |
| Common brick, New England    | 7-3/4 by 2-1/4                | 1/4   | 63.5 mm              | 2       | about average there in the 1890s                                                                     |
| Common brick, Western States | 8-1/2 by 2-1/2                | 1/4   | 69.9 mm              | 2       | usual in most of the Western States in the 1890s                                                     |
| Pressed face brick           | 8-3/8 by 2-3/8                | 3/16  | 65.1 mm              | 2       | the smooth front brick of the 1890s                                                                  |
| Roman, 1889                  | 12 by 1-1/2                   | 1/4   | 44.5 mm              | 3       | the size the trade adopted in 1889                                                                   |
| Handmade, early 1700s        | 9 by 2-1/2                    | 1/2   | 76.2 mm              | 2       | set by law in 1703 and 1711; later bricks were often smaller                                         |

An actual size is the brick alone. A nominal size is the brick with its joint, and only modular
bricks have one. Where a source gives the number of courses in a height, the course comes from that
number. Three courses in 8 inches make a course of 67.7 mm, but a brick of 2-1/4 inches and a joint
of 3/8 inch make 66.7, because masons lay the bed joint a little thicker. A bond has one joint
width, so the drawn brick is 1 mm too high there. The first six names stand in the list under "Sizes
made today" and the others under "Older sizes". The names and the inches are the trade's own, so
they do not follow the units of the project; the fields do. A new bond starts as Modular in every
project, because no source gives one size for a period.

How far to trust the older sizes: they are averages and trade standards, and no substitute for
measuring the wall. In the 1890s an American handbook wrote that there was "no legal standard for
the size of bricks", that the sizes varied "with the maker and also with the locality", and that
the hard bricks of one lot came out up to 3/16 inch smaller than the soft ones. The sources read
here give no size for the South or the Middle Atlantic. The handmade size is the least certain. It
comes from two colonial laws, as pages on local history report them. One of those pages adds that
bricks got smaller between 1750 and 1780 in spite of the law, some of them only 7-1/4 inches long.

What is stored. A `pattern` treatment gains an optional field:

```ts
export interface BrickSize {
  length: number
  /** The depth of the brick into the wall, which is the length of a header on the face. */
  width: number
  joint: number
}

| { kind: 'pattern'; patternId: string; scale: number; colors: Color[]; brick?: BrickSize }
```

- `scale` stays the course height, one brick and one bed joint. The height of the brick alone is
  what is left without the joint, and it is stored nowhere. So no two stored lengths can say
  different things, and a new joint does not move the courses.
- The file holds the lengths and not the name. The control finds the name by comparing the lengths
  with the list, to 0.2 mm. So a wall keeps its look if a listed size is corrected later, and a
  reader needs no table of names.
- The module is the length and one joint. A whole number of headers fills it, whichever is nearest to
  the width of the brick: two or three in the listed sizes, and between two and eight for a typed
  length. There is no field for the width; a typed length keeps the one it had.
- A new size keeps the bond and both colors and brings its own joint. Choosing another bond keeps
  the brick, the joint, the course, and the colors, so bonds can be compared on one wall.
- The joint must be thinner than a course and shorter than a brick. `paint/assign` and
  `paint/set-entries` refuse anything else. A stored size that breaks this is reported when the
  project opens, like any other broken rule.
- A bond with no `brick` is laid in the modular brick at the course height of its `scale`. `brick`
  on any other pattern is not read.
- The field needs a schema revision of its own, since the published format allows no unknown key at
  its own revision. A build from before the bonds knows neither the bond nor the field. It says that
  a newer build wrote the file, draws the first color flat, and keeps both when it saves, unless the
  user gives that surface another kind of finish there.

### How the user applies a cladding

There is no paint tool. The click that selects a wall in the 3D view also sets the active paint
surface (`commitSelectionAt`, `bridge/react/scene-selection.tsx`, ADR-0271), and so does
selecting a wall on the plan (`paintTargetForSelection`, `editor/paint/entity-surface.ts`). The
Finish section of the inspector shows and sets the active surface. Cladding keeps this
arrangement and adds a rule for which surface becomes active.

#### The paint target

The first cladding chosen on a story goes to the whole story. After that, a choice goes to the
selected wall or bay alone, unless "Applies to" is set to "This story". For the table this
means: when the story has no cladding, the target is the story. When it has, a 3D click targets
the exterior region of the clicked side, and a plan selection targets an outdoor side of the
selected wall or bay.

A story has cladding when `project.paint` holds any of these:

- the entry of its `story-exterior` ref;
- an own cladding on a side of a wall or of a bay facet of the story, where that side has an
  outdoor face now;
- an own entry on the outside of a gable wall of a roof of the story.

A side has a cladding of its own when `project.paint` holds an entry under the key of its
exterior region. A whole-side entry does not count. It is the paint of a project from before
this work, and it sits under the story cladding in the draw order. An own cladding left on a
side that has no outdoor face now does not count either, and neither does the gable of a porch
roof, which takes a color only. Sides are read left before right, and facets by their index. The
first facet of a bay is its first facet with an outdoor face.

| What the user does                                                     | The story has cladding | Active paint surface                                                                                                    |
| ---------------------------------------------------------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| 3D: clicks an outdoor face of a wall or bay that is not selected       | no                     | the `story-exterior` ref of the story                                                                                   |
| 3D: the same click                                                     | yes                    | the exterior region of the clicked side                                                                                 |
| 3D: clicks an outdoor face of the wall or bay that is already selected | either                 | the exterior region of the clicked side                                                                                 |
| 3D: clicks a part of a wall face toward a room, or the band over a bay | does not matter        | the whole side, as today                                                                                                |
| 3D: clicks the outside of a gable wall                                 | does not matter        | its own `gable-wall` ref, as today                                                                                      |
| Plan: selects a wall that has an outdoor face                          | no                     | the `story-exterior` ref of the story                                                                                   |
| Plan: the same selection                                               | yes                    | the exterior region of its first outdoor side that has its own cladding, or of its first outdoor side if none has       |
| Plan: selects a wall with no outdoor face                              | does not matter        | the whole left side, as today                                                                                           |
| Plan: selects a bay that has an outdoor face                           | no                     | the `story-exterior` ref of the story                                                                                   |
| Plan: the same selection                                               | yes                    | the exterior region of the outdoor side of its first facet that has its own cladding, or of its first facet if none has |
| Plan: selects a bay with no outdoor face                               | does not matter        | the left side of its first facet by index, as today                                                                     |
| Plan: selects the wall or bay that is already selected                 | either                 | the surface that is active stays                                                                                        |
| Chooses a cladding while the wall or bay stays selected                | either                 | the surface that is active stays                                                                                        |

"Plan" stands for every way to select one wall or bay without clicking a face of it. Most houses
have one cladding for a story, which is why the first choice on a bare story goes to the story.
Once the story is clad, a person who selects one wall and chooses a cladding means that wall: a
stuccoed rear wall, or a bay in wood on a brick house. On a bare story a second click on the
selected wall narrows the target to that wall, as a second click on a roof narrows it to one
plane (ADR-0271).

The target is set when a wall or bay is clicked in 3D or becomes the selection. It is not set
again while that wall or bay stays selected. This matters right after the first choice. On a
bare story the user clicks a wall, chooses brick, looks at the house, and chooses clapboard. The
first choice gave the story a cladding. The second must still go to the story, and the wall
must not get an entry of its own. A new target comes only with a click on a face in 3D, with a
wall or bay that becomes the selection, or with a choice in the inspector ("Wall face", the facet
of a bay, or "Applies to"). A wall that is selected again after the selection was empty or held
several becomes the selection anew. Undo, redo, and removing a cladding do not set the target,
even when the story is bare again. There is one exception. When a room beside the selected wall
comes or goes, by an undo for example, the "Wall face" switch can lose the option that is active.
The section then makes active the surface of the option that this side has now. "Applies to" shows
what the next choice changes.

"Applies to" is the way back to the story. On a clad story every wall starts on "This wall".
Choosing "This story" on any wall or bay with an outdoor face makes the story the target, and
the next choice changes the story cladding.

The rows for a story with no cladding arrive with the story controls in #1412. Until then the
table is built as if every story had cladding. A 3D click on an outdoor face gives the exterior
region of the clicked side. A plan selection gives the exterior region of the first outdoor side
that has its own cladding, or of the first outdoor side.

The click and the selection that follows it ask the same question about the same story, so they
cannot disagree. A garden wall shows what that prevents. Say it has its own cladding on the left
only, and the user clicks the right. The story has cladding, so the click gives the right side,
and the selection keeps it, because a wall owns every `wall-face` ref of its own. A rule that
read the clicked side alone at the click and the whole wall at the selection would send the
click to the story and then jump to the left face, which the user did not click.

What has to change in the code for the table to hold:

- One function in `core/paint/` answers whether a story has cladding. It takes the paint map,
  the floor id, the outdoor faces of the story, and the gable walls of its roofs. The click and
  the selection both ask it.
- The section of an outdoor face carries the exterior-region ref as the ref a click picks (step
  2 under "The 3D view"). When the wall or bay is not selected and its story has no cladding,
  `paintTargetFor` in `bridge/react/scene-selection.tsx` turns that ref into the story ref.
  `wholeSurfaceOf` cannot do that, as it does for a roof by dropping the edge id, because a
  `wall-face` ref has no floor id. `paintTargetFor` therefore gains the paint map, and the wall
  nodes, the roof nodes, and the plan geometry of the scene graph. The floor id of the story ref
  is the `floorId` of the wall node whose id is `wall:` plus the `wallId` of the ref. A facet of
  a bay is such a node too.
- After the click the selection changes, and `paintTargetForSelection` keeps the active surface
  only when the selected entity owns it. A wall owns its `wall-face` refs with any region, as
  today (`isSurfaceOfEntity`), and a bay owns those of its facets (`isFacetFaceOfBay`). A wall
  or bay that has an outdoor face also owns the `story-exterior` ref of its own story in two
  cases. The first is that the story has no cladding, which keeps the target that a click on a
  bare story sets. The second is that the wall or bay was already the one selected entity before
  the change. When neither holds, the story ref is left over from another wall of a clad story,
  and the plan rows of the table apply.
- The second case is needed because the selection store builds a new set on every `select`
  (`bridge/selection/selection-store.ts`), and a click on the plan selects what it hits whether
  or not it was selected (`editor/plan/use-plan-selection.ts`). A plan click on the selected
  wall therefore runs the rule again, and by then the first choice has clad the story. The hook
  that runs the rule (`useEntitySurfaceBridge`, `editor/paint/use-entity-surface-bridge.ts`)
  remembers the one entity of the selection before, or none when that was empty or held several,
  and passes it on. When the selection becomes empty or holds several, the hook clears the active
  surface. Otherwise a wall selected again would keep its old target, because it owns it.
- The clear holds for every kind of surface. No kind needs the kept target, because the inspector
  and "apply texture" set a finish only while one entity is selected. Two things change for the
  user. The plan stops marking the wall face that was active once nothing or several things are
  selected. A room, a roof, a bay, or a wall that is selected again starts on its default surface,
  so a ceiling, one plane of a roof, a later facet, or the second side of a wall has to be chosen
  again. That is already so after another entity was selected in between.
- That hook runs when the selection changes and not when the paint changes. It reads the scene
  graph inside its effect today. It reads the paint map and the plan geometry the same way, so
  that a cladding choice does not run the rule.
- `isSurfaceOfSelection` in `editor/paint/entity-surface.ts` serves "apply texture" in the
  library, and there neither condition applies. It accepts the `story-exterior` ref of the story
  of any selected wall or bay that has an outdoor face. Otherwise choosing "This story" on a
  clad story would turn "apply texture" off.
- `wallFaceForSelection` gives the plan rows of a wall in place of the left face, and
  `bayPaintTarget` gives those of a bay.
- The outside of a gable wall keeps its own ref through the click. Keeping it through the
  selection change is part of #1616, because `roofPaintTarget` does not own a `gable-wall` ref
  today.

These functions read `outdoorFaces` from the plan geometry of the wall's story
(`SceneGraph.planGeometry`).

The tests of the paint target cover these cases by name. "The wall" is an outside wall with one
outdoor side unless the case says otherwise.

| Case                                                          | What happens                                                                                                                                                               | Active paint surface at the end                             | Issue |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ----- |
| Two choices in a row                                          | On a bare story the user clicks the wall in 3D, chooses brick, and chooses clapboard.                                                                                      | the story; the wall has no entry of its own                 | #1412 |
| Two choices with a plan click between them                    | The same, with a click on the wall on the plan after the brick.                                                                                                            | the story; the wall has no entry of its own                 | #1412 |
| Escape and reselect on a clad story                           | On a garden wall with no cladding of its own, the user clicks the right side in 3D, presses Escape, and clicks the wall on the plan.                                       | the exterior region of the left side                        | #1408 |
| Escape and reselect on a bare story                           | The user clicks the wall in 3D twice, which narrows the target to it, presses Escape, and clicks the wall on the plan.                                                     | the story                                                   | #1412 |
| Several selected, then one                                    | The user clicks the wall in 3D twice on a bare story, adds a second wall to the selection, and then selects the first wall alone on the plan.                              | the story                                                   | #1412 |
| Undo of the first cladding                                    | On a bare story the user clicks the wall in 3D twice, chooses brick, and undoes it.                                                                                        | the exterior region of the wall, though the story is bare   | #1412 |
| Two stories                                                   | The lower story is clad and the upper one is bare. The user selects a wall below, sets "Applies to" to "This story", and then selects a wall above.                        | the upper story                                             | #1412 |
| The only own cladding is on a side that lost its outdoor face | A room is added along the whole outdoor side of the one wall with its own cladding, on a story with no other cladding. The user selects another outside wall of the story. | the story, which counts as bare; the old entry stays stored | #1412 |

#### The wall inspector

The Finish section of the wall inspector (`editor/plan/wall-finish-section.tsx`) has a "Wall
face" switch with the options A, the left side, and B, the right side. With cladding, the options
come from the faces of the wall:

- A side with an outdoor face gets the option Outside. When both sides have one, as on a garden
  wall, the options are Outside A and Outside B.
- A side whose outdoor faces do not cover its whole length gets its letter. That is a side
  toward a room, and it is also the outer side of the host wall of a bay, where the letter
  addresses the band over the bay.
- A side that is outdoors along one part and faces a room along another gets both.

The usual outside wall therefore shows Outside and one letter. A partition shows A and B, as
today. Choosing a letter makes the whole side the active surface. Choosing Outside gives what a
first 3D click on that side gives: the story when the story has no cladding, and the exterior
region of that side when it has. The switch shows Outside when the
active surface is the exterior region of a side or the `story-exterior` ref. The story ref names
no side, so the section keeps the side in its own state and starts on the first side with an
outdoor face. On a garden wall it therefore shows Outside A after a click on either face that
leads to the story.

Under Outside the section holds, from the top:

1. "Applies to", with "This story" and "This wall", like "Applies to" in the roof's Finish
   section. It shows "This story" when the active surface is the `story-exterior` ref and "This
   wall" when it is the exterior region, so it starts on the value the table gives: "This story"
   on a story with no cladding, "This wall" on a clad one. Choosing the other value makes that
   surface active. "This story" is how the story cladding is changed later, from any wall of the
   story that has an outdoor face.
2. The cladding picker: "Plain color" and then the entries of the family, each with a swatch
   (#1618).
3. The color, the mortar color for brick and stone, and the size: one field, or for brick the list
   and three fields of "The size of the brick".
4. The sheen picker, for a plain color only, and the installed texture picker, both as today.
5. With "This wall" active and no own cladding on the side: the controls above show what the
   side draws, which is the first entry of its list in "Where a cladding is stored", and a line
   says that the side shows the cladding of its story. A side that draws an old whole-side entry
   or nothing has no such line. A choice in the cladding picker writes the side's own entry. A
   change of one value, such as the color, writes the own entry as a copy of what the side draws
   with that value changed, so a wall that shows the story's brick gets the same brick in the
   new color. With an own cladding on the side: a button that removes that entry. It reads "Use
   the story's cladding" when the story has one, and "Remove this wall's cladding" when it has none.
6. With "This story" active: a button "Remove the story's cladding" when the story has one, a
   button "Apply to every story", and, when walls of the story have their own cladding, a line
   with their count and a button "Reset the walls to the story's cladding". On a story with no
   cladding that button reads "Remove the walls' own cladding".

What the story actions do:

- Setting the story cladding is the existing assign command on the `story-exterior` ref. It
  leaves the walls that have their own cladding alone.
- "Remove the story's cladding" is the existing clear command on that ref. The faces of the
  story go back to their whole-side entries, or to the neutral look.
- "Apply to every story" copies the entry of this story to every other story. It is disabled
  when this story has no entry.
- The count is the number of walls and bay facets of the story with an own cladding on a side
  that has an outdoor face, which is what the user can see. The button beside it removes the own
  cladding of every wall and facet that stands on the story, on both sides, drawn or not, so
  that none comes back when a room is removed later. Entries left behind by deleted walls stay
  for #1323.
- "Apply to every story" and a wall reset write many keys, and `paint/assign` and `paint/clear`
  take one key each (`core/commands/handlers/paint-commands.ts`). #1412 adds one command,
  `paint/set-entries`, that takes a list of a surface with a treatment to store or a mark to
  remove the entry. Each action is one command and one undo step. The command refuses the
  floor and the ceiling of a single room, because their finish needs a room record (ADR-0298) and
  it writes none.

There is no entry for the whole building. A house with brick below and shingles above is
common, and the story is the largest unit that is usually uniform.

#### A bay window

A click on a facet selects the bay, and the bay inspector (`editor/elements/bay/`) has no Finish
section today. Until it has one, a facet draws the story cladding like any wall, and the only
control that can give it a cladding of its own is "apply texture" in the library. A bay in wood
on a brick house is common enough that the section is built in the first release, after #1412, as
an issue of its own. It holds the Outside controls above, with "This facet" in place of "This
wall", and a button "Apply finish to all facets" (ADR-0315). The button gives every facet of the
bay the state of the one shown, a copy of its own cladding or no own cladding, with one
`paint/set-entries`. Its name differs from "Apply to all facets", which the same inspector uses
for windows. The story ref names no facet, so the section keeps the facet in its own
state, as the wall section keeps the side. It starts on the first facet with an outdoor face and
moves to a facet that is clicked in 3D while the bay is selected. It shows the name of the facet
that the window fields of the inspector use (`facetsFromTheLeft`). A bay with no outdoor face has
no Outside controls.

The list of paintable surfaces (`paintableSurfaces`, `core/paint/paintable-surfaces.ts`) does
not change. It lists whole-face refs by contract, and nothing outside its own tests reads it.

### The 3D view

#### The wall face is already split where it needs to be

A wall is not one mesh for a whole side. `buildWalls` makes one mesh for each edge of the wall
graph (`engine/scene/wall-builder.ts:60-98`: "a split wall ... yields one mesh per edge"). Each
long face of that mesh is a section and a material group of its own
(`engine/scene/wall-builder.ts:360-361` with openings, `engine/scene/wall-prism.ts:109-110`
without). The rule under "Outdoor faces" decides for a whole edge at a time, so a face of an
edge is outdoors along all of its length or none of it. No geometry has to be cut. This holds
with a custom room outline too, because the rule does not read one.

What is missing is the address. The ref of a face section is always the whole side
(`wallFaceRef`, `engine/scene/wall-prism.ts:25-27`), and the material is found by
`surfaceKey(ref)` (`engine/materials/surface-material-provider.ts:62-75`). The work is:

1. In `core/`, `outdoorFaces` gives the outdoor faces of the story (#1407). The wall builder
   makes its own graph from the wall nodes (`buildFloorWallGraph`), so its edges are joined to
   the faces by wall id and position, not by edge index: an edge of the builder belongs to the
   outdoor face of its wall and side that holds the middle of the edge, measured along the wall.
   `core/scene/junction-fade.ts` makes the same join for exterior runs (`runIndexesUnderEdge`).
2. `WallBuildInput` (`engine/scene/wall-builder.ts:53-58`) gains the outdoor faces of the story
   and its floor id. The section of an outdoor face takes the exterior-region ref as the surface
   that a click picks, and draws the first painted ref of `outdoorFaceDrawList`.
   `surfaceDrawnAs` and the `pickRef` of a section do this for gable walls today. The pieces of
   wall above and below a window or a door are built in the same edge mesh and need nothing
   more. The band of wall over a bay opening is a mesh of its own over no edge (`addHeadBands`,
   `engine/scene/wall-head-band.ts`). Both of its faces are indoors, so it keeps the whole-side
   ref on both and never draws a cladding.
3. The reuse check of the wall kind (`engine/scene-view/wall-element-builder.ts:26-55`) compares
   the materials, the walls, and the openings by reference. It must also compare the outdoor
   faces, and by value: wall id, side, and the two distances. If it compares nothing, a room
   added outside a wall leaves the old cladding on the 3D wall until something else rebuilds it.
   If it compares the room nodes by reference, renaming a room rebuilds every wall of the story,
   because a rename makes new room nodes.
4. The strip of floor structure between two stories draws the wall face above it
   (`engine/scene/room-slab-band.ts:60-71`, ADR-0295). Where the strip has an outer face it
   takes the same list, so the cladding runs down over the strip with no seam. Toward a
   courtyard the strip has no outer face and stays neutral; see "Which surfaces take a
   cladding".
5. The fallback of a gable wall becomes a list. `GableWallNode.outsideFallback`
   (`core/scene/roof-gable-walls.ts`) holds one ref today. It holds the refs that follow the
   gable's own in "Which surfaces take a cladding", and the gable builder passes them to
   `surfaceDrawnAs`.

Step 1 is #1407. Steps 2 to 5 are one issue of their own, after #1407. They change no geometry,
so the baselines of unclad scenes do not move.

The fill of a junction where three or more walls meet keeps its neutral sides. At a tee on a
straight clad wall the two edges of the through wall meet at one corner on the outdoor face, so
the fill should have no side there. The engine issue checks that with a 3D baseline of a tee on
a clad wall. The end face of a wall that stops free stays neutral.

#### The picture

A `pattern` on a wall face needs no new drawing code. The provider already draws the motif of
any registered pattern as a repeating texture in the treatment's colors
(`patternParameters`, `engine/materials/surface-material-provider.ts:186-213`), and a wall face
already has texture coordinates. So a cladding shows its courses from the first pull request
that can apply one. #1411 is left with the pictures of the new motif kinds on a wall and the
baselines of a clad building.

#### Corners, courses, and stories

Texture coordinates on a wall face are anchored to the world (`wallFaceUv`,
`core/scene/surface-uv.ts`, ADR-0250). Across the face a point is measured from the plan origin
along the face. Up the face it is the elevation of the story plus the height on the wall.

- Bed joints and lap lines sit at the same world heights on every wall. They meet at every
  corner, run level around the house, and continue from one story to the next and across the
  strip of floor structure between them.
- Vertical joints are continuous along a straight front, even where it is made of several walls
  in line.
- Vertical joints do not register at a corner. Each face measures from the plan origin along its
  own direction, so a brick is cut at the corner wherever the corner falls. Real brickwork turns
  the corner with a header beside a closer. That is left for later, with its own issue.
- A gable wall and a chimney stack use the same anchor up the face, so their courses are level
  with those of the wall under them. #1697 checks that the courses of a stack are level around
  its four faces.
- Moving the whole building in the plan moves the joints along the faces. No one sees it, since
  the joints of all the faces move together.

### The plan

The plan draws the finish of a wall face as a strip of color beside the face line, on the side the
face looks to: outdoors for a cladding, in the room for the paint of a room (ADR-0315). The strip
shows 3 px of color at any zoom. It is mitered at corners and tees and cut square at the jambs of
an opening. At a bay it is mitered with the strip of the facet beside it. (Before #1409 the plan
drew a 3 px stroke centered on the face line, and the 2.5 px ink of that line covered it.)

Along an outdoor face the strip has the first color of whatever the face draws by the list in
"Where a cladding is stored", so it asks `surfaceDrawnAs` with `outdoorFaceDrawList`. Elsewhere it
asks for the whole-side key. The layer reads `outdoorFaces`, so one side can show a cladding
along one part and a room color along another.

The plan marks the active paint surface. An active whole side has a brass line on the center of
its wall. With the exterior region of a side active, a brass strip runs outside the finish along
the outdoor faces of that side. With a `story-exterior` ref active it runs along every outdoor
face of the story, so the user sees how far a choice for the story reaches before making it. The
face that the pointer or the inspector points at has a heavier brass strip in the same place, and
the finish beside it stays in view.

No hatch is drawn. A material hatch in a plan stands for
what the wall is built of, and that belongs to the wall's construction (ADR-0237), where a brick
veneer is a layer. A second hatch for the finish would draw one wall two ways.

The exported plan (`core/export/svg/svg-plan-exporter.ts`) draws no finish of any surface today,
and cladding does not change that. When the export gains finishes, cladding comes with them by
the same list.

### Sills and lintels on openings (#1651)

An opening has two settings, one for its sill and one for its lintel (ADR-0310). Each has three
states: absent, `none`, and `stone`. Absent means "follow the cladding", so a plan from before
the change opens unchanged and a window follows its wall when the wall is re-clad. A choice in
the opening inspector stores `none` or `stone` for that part and holds whatever the cladding is.

A part that follows the cladding is stone when the outdoor face that holds the center of the
opening draws a registered cladding whose `material` is `brick` or `stone`. The face is found
the way `exteriorWalls` assigns an opening to a run. What the face draws is the list above, so a
brick story cladding counts and a wall with its own clapboard on that story does not. Siding,
stucco, and an image texture give no default.

Two rules depend on the type of the opening. A door gets the lintel by default and no sill; a stored
`stone` on its sill is drawn as a threshold stone. An opening with a curved head gets no lintel,
stored or default, until arches exist. A change of type between a door and a window clears the
stored setting of the sill and keeps that of the lintel.

The stones are drawn on that one outdoor face. An opening with no outdoor face at its center
draws none and keeps what is stored. A facet window of a bay follows the cladding of its facet
and has no setting, because it is not stored.

A stored `stone` may carry a height, a projection from the face, and an extension past each
jamb. A size that is absent comes from the registry `core/registries/sills-and-lintels.ts`,
which starts with a sill of 135 by 40 mm that runs 50 mm past each jamb and a lintel of 203 by
20 mm that runs 100 mm past each jamb. ADR-0310 has the rules that cut a stone at a corner, at a
neighbor opening, and at the top of the wall, and the list of what waits: brick arches, brick and
wood sills, and a finish for the stones.

### The suggestion of a construction profile

ADR-0237 lets a layered assembly suggest a finish for each face of a wall, copied once when the
assembly is applied, and only into a face that has no treatment. For the outside this means:

- The exterior suggestion goes into the wall's own cladding, the exterior region of each side
  that has an outdoor face. The interior suggestion goes into the whole-side entry. A side that
  is outdoors along one part and faces a room along another gets both, which is the "one
  suggestion for each part" of ADR-0237.
- "No treatment" is read as "draws nothing". The copy is skipped when the outdoor face already
  draws its own cladding, a story cladding, or a whole-side entry. A profile applied to one wall
  of a clad story does not change that wall.
- Both suggestions are judged against the paint as it was before the command. On a side that is
  part outdoors and part toward a room, the interior suggestion goes into the whole-side entry,
  and the outdoor face would then "draw something" through step 3 of its list. Judged after
  that write, the exterior suggestion would be skipped every time.
- A face toward a courtyard counts as outside here too.
- After the copy the entry is an ordinary own cladding.

The built-in profiles (`core/registries/construction-profiles.ts`) get these suggestions:

| Profile                           | Suggested cladding  |
| --------------------------------- | ------------------- |
| `solid-masonry-brick`             | `brick-common-bond` |
| `solid-masonry-stone`             | `coursed-stone`     |
| `platform-framed-drywall`         | none                |
| `balloon-framed-lath-and-plaster` | none                |

A solid wall shows its own structure. The leaves of a solid brick wall were historically held
together by bricks laid across them, which show on the face as headers, and common bond is the
plainest bond with a course of them. A framed wall may be sided, shingled, stuccoed, or veneered
in brick, so a guess would be wrong about as often as right.

No command applies a profile to a wall yet (`Wall.constructionProfile` has no writer in the
commands or the editor), so nothing is built for this in the first release. The rule is settled
here so that the command, when it comes, has no design question left.

### What interior wall finishes share (#378)

- The registry shape and the one lookup. An interior wall family is a fourth `Registry` of
  `SurfacePattern` merged into `builtinSurfacePatterns`. It is separate from claddings, so a
  room does not offer brick bonds and an outside wall does not offer wallpaper.
- `patternFamilyFor(surface)` with the table above. #1408 makes the change, and #378 fills in
  the rows for the whole-side `wall-face` and the inside of a gable wall.
- The picker with swatches, the rule that a color pick keeps the pattern, and the size field.
- The motif kinds. `seams` with a narrow spacing is beadboard, and `plain` is a named flat
  covering.
- The drawing. A wall face draws any registered pattern today, anchored to the world, so the
  pattern of a room wall is level around the room.
- The idea of a default over a larger unit. A room's finish over its walls is to the inside what
  the story cladding is to the outside. The room finishes work owns that design. Both need to
  know what each side of each graph edge faces. The face records that `outdoorFaces` reads
  already name the room on each side, so a finish for the walls of one room starts from the same
  records and adds no second derivation.

#378 does not wait for cladding, and cladding does not wait for #378. The lookup by registry and
the 3D drawing of a pattern, which earlier text gave to #378, were built with the roof finishes
(ADR-0270).

### Cladding as a finish, not a wall element type

#379 asks whether exterior wall type is a property of the wall element type, its construction
profile (#365), a surface treatment, or a combination. It is a combination, split along the
line between structure and surface that the model already draws. It is not a new wall element
type.

- The structural wall type is the construction profile (#365). A `ConstructionProfile` describes
  the assembly: the framing system (platform frame, balloon frame, solid masonry) and the
  ordered material layers from interior face to exterior face. Whether a wall is solid brick or
  a wood frame is a structural fact with a thickness and layers, so it lives there.
- The visible cladding is a `SurfaceTreatment` on the outdoor face, backed by the cladding
  registry (ADR-0006), as this section describes.
- The two combine without storing anything twice. A solid brick bearing wall is a
  `solid-masonry` profile whose outdoor face carries a brick bond, or stucco over the brick. A
  wood-framed wall with brick veneer is a framed profile whose outdoor face carries a brick
  bond.

Walls stay bare geometry with an optional construction-profile reference. A third home for
"wall type" would store again what the profile and the finish already hold.

### Build order

| Step | Issue | What it builds                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | #1407 | `outdoorFaces` from the plan geometry with the named cases, the `story-exterior` ref and the `exterior` region with their keys, `outdoorFaceDrawList`, and `surfaceDrawnAs` over a list.                                                                                                                                                                                                                                                      |
| 2    | new   | The 3D view draws an outdoor face by the list: the wall builder and the ref a click picks, the reuse check, the strip between stories, the gable list, the band over a bay left as it is, and a baseline of a tee on a clad wall.                                                                                                                                                                                                             |
| 3    | #1408 | The registry with its entries other than brick, the `plain`, `laps`, and `battens` motifs, `patternFamilyFor(surface)`, the Outside option for one wall, the rows of the paint target table for a story that has cladding, the target cleared with the selection, the color rule, "Plain color" for every family, and the raise of the schema revision.                                                                                       |
| 4    | #1618 | The swatches of the pattern pickers.                                                                                                                                                                                                                                                                                                                                                                                                          |
| 5    | #1410 | The `bond` motif, the six brick entries, the twelve brick sizes and the typed one, and the schema revision with `brick`.                                                                                                                                                                                                                                                                                                                      |
| 6    | #1409 | The band on the plan and the mark of the active outdoor faces.                                                                                                                                                                                                                                                                                                                                                                                |
| 7    | #1412 | The rows of the paint target table for a story with no cladding, the target that stays while a wall or bay stays selected, "Applies to" with the story, the controls of a wall that shows the cladding of its story, "Use the story's cladding", "Remove the story's cladding", `paint/set-entries` with "Apply to every story" and a wall reset, the copy when a story is added, and the removal of the story entry when a story is deleted. |
| 8    | new   | The Finish section of the bay inspector, with "Apply finish to all facets".                                                                                                                                                                                                                                                                                                                                                                   |
| 9    | #1411 | Baselines of a clad building: a corner, a tee, two stories, a gable, a bay, a courtyard, and each motif kind.                                                                                                                                                                                                                                                                                                                                 |
| 10   | #1651 | Sills and lintels that follow the cladding.                                                                                                                                                                                                                                                                                                                                                                                                   |
| 11   | #1697 | The masonry claddings on a chimney stack.                                                                                                                                                                                                                                                                                                                                                                                                     |
| 12   | #1616 | The gable wall in the inspector, with its target kept through the selection change.                                                                                                                                                                                                                                                                                                                                                           |

Steps 2 and 3 can be built side by side after step 1, but step 2 merges first, because the 3D
rows of the paint target table read the ref that step 2 puts on an outdoor face. Between the two
steps, `paintTargetFor` turned that ref back into the whole side, so that "apply texture" could not
store an exterior key before the schema revision was raised. Since step 3 it follows the table.

Step 3 changes tests that pin today's rule for an empty or multiple selection. In
`editor/paint/entity-surface.test.ts` these are the cases that keep the active surface when
nothing is selected and when several entities are, the case of a roof selected with something
else, and the cases of a chimney stack among several entities. In
`editor/paint/use-entity-surface-bridge.test.tsx` they are the case of a selection that becomes
empty and the case of more than one entity.

Step 4 needs only the picker of step 3. Steps 5, 6, and 7 can run side by side after steps 3 and
4, and step 8 follows step 7. Steps 10 to 12 need steps 1 to 5 at most.

Three pieces of work are easy to lose, so they are named with their step. The raise of the
schema revision, with the new wording of the `paint` description and the two keys in the format
specification, belongs to step 3, the first pull request that stores one of the keys. The
removal of the story entry in `removeFloorHandler` belongs to step 7, with the copy in
`addFloorHandler`. No build before step 7 can store a story entry, so none is left behind.
`paintableSurfaces` has no step, because it does not change.

### Left for later

- Corner boards, a water table, and other trim of a sided wall. These are modeled parts with
  geometry of their own.
- A bond that turns a corner with closers.
- A stretcher bond whose courses keep stepping in one direction (a raking bond).
- A default brick size that follows the period of the project, and a bed joint of another width than
  the vertical joint, as some face brick of the 1890s has.
- Claddings on porch piers, which need texture coordinates first.
- The strip between stories toward a courtyard, which needs an outer face there first.
- Cladding regions that do not depend on walls: several claddings on one side of a wall, such as
  brick to the sill line with shingles above, and one cladding that runs across adjacent walls.
  They are designed in "Finish regions: several finishes on one wall or ceiling" (ADR-0326) and
  built by the plan named there.
- A cladding that is offset from the structural face, such as a rain screen. It would need an
  address of its own.
- Finishes on the exported plan.
- A suggested cladding from a construction profile, which waits for the command that applies a
  profile.
- Half-timbering and other claddings that are part pattern and part geometry.

### Sources

Read on 24 December 2026:

- Wikipedia, "Brickwork". The bond layouts quoted under "Four new motif kinds". Queen closers
  come "as the second brick, and the penultimate brick in heading courses". The leaves of a wall
  were historically held together by bricks laid across them. The article does not mention stack
  bond.
- Wikipedia, "Brick". The modular brick of the United States, "7+5⁄8 × 3+5⁄8 × 2+1⁄4 inches
  (194 × 92 × 57 mm)", and "with the standard 3⁄8 inch mortar joint, this gives the nominal
  dimensions of 8 x 4 x 2+2⁄3 inches"; "the length of a brick is twice its width plus the width
  of a mortar joint". The article lists the size among the "modern standard bricks" of the
  United States. It gives no date for it and no size for older American brick.
- Brick Industry Association, Technical Note 10, "Dimensioning and Estimating Brick Masonry" (2009),
  Tables 1 and 2: the actual and nominal sizes, joints, and coursing of modular, engineer modular,
  Norman, Roman, and standard brick, and the rule for one-half and one-third running bond. Read on
  25 December 2026, as are the sources that follow, up to Preservation Brief 2.
- Brick Industry Association, Technical Note 30, "Bonds and Patterns in Brickwork" (1999), Figure 3:
  the drawing of "1/3 Running Bond" beside "Running Bond".
- Brick Development Association, "Designing to Brickwork Dimensions" (2023): the United Kingdom
  brick of 215 by 102.5 by 65 mm, with 10 mm joints a coordinating size of 225 by 112.5 by 75 mm.
- F. E. Kidder, "Building Construction and Superintendence", Part I (1898), sections 230 to 235: the
  sizes of common and pressed brick by region, the standard of 1887 and 1889, Roman brick of 12 by 4
  by 1-1/2 inches, and joints of 3/16 to 3/8 inch for common brick and at most 3/16 for face brick.
  The 1/4 inch joint of the common bricks is the most that its rule for eight courses allows.
- G. A. Hool and N. C. Johnson, "Handbook of Building Construction" (1920), page 915: the standard
  of 2-1/4 by 3-3/4 by 8 inches adopted in 1918 and 1920, Roman brick of 1-1/2 by 4 by 12 inches
  adopted in 1889, and Norman brick of 2-3/4 by 4 by 12 inches, with no year.
- Bureau of Standards, Circular 109, "Sand-Lime Brick" (1921), section 6: the same standard size,
  adopted by the American Society for Testing Materials in 1920.
- National Park Service, Preservation Brief 2: joints of the 18th century "often as much as 1/2 inch
  wide". The size of 9 by 4 by 2-1/2 inches comes from web pages on local history that report a
  Massachusetts act of 1711 and a New York law of 1703. The acts were not read.
- Western Red Cedar Lumber Association, the pages on bevel siding and on board and batten. The
  exposed face of bevel siding by nominal width, "assuming minimum one inch overlaps"; "a
  frequent combination is 1″x3″ battens and 1″x10″ boards".
- Wikipedia, "Clapboard" and "Siding (construction)". Clapboards are horizontal boards that
  overlap, laid in courses. Neither gives an exposure.
- Wikipedia, "Wood shingle" and "Shake (shingle)". Shingle lengths in North America of "16, 18
  and 24 inches (410, 460 and 610 mm)", and lower grades of shakes "used for siding". Neither
  gives an exposure for walls.
- Wikipedia, "Ashlar". Blocks "generally about 35 centimetres (14 in) in height", marked as
  needing a citation; ashlar "may be coursed, with stone blocks laid in continuous horizontal
  layers", in contrast to rubble of irregular stones.
- Wikipedia, "Stucco". Traditional stucco is lime, water, and sand, applied "in three coats".
  "The finish coat can be troweled smooth, hand-textured, floated to a sand finish or sprayed."
  The `plain` motif draws none of these textures.

## Finish regions: several finishes on one wall or ceiling (#1790)

Settled on 2026-12-25 (ADR-0326). The sections above give a finish to something whole: one side
of a wall, the walls of a room, the outside of a story, a ceiling. This section adds the finish
of a part. A room can have a painted dado under a papered wall, a frieze under the ceiling, an
accent color that starts on a diagonal, and a ceiling with a border. A house can be brick up to
the sill line and shingled above it.

The owner set the requirement on 2026-12-25. All the walls of a room are the default target.
Finishing wall by wall is supported and easy to switch to. Custom divisions are supported on
walls and on ceilings, with a separation that is parallel to an edge or is not, at any place
along the wall or the ceiling. The uncommon options must be easy to find, and they may take more
steps than the common ones. One day earlier the owner said of cladding that it should in
principle be independent of walls, with several claddings on one wall and with a cladding that
does or does not continue onto the next wall. One design answers both.

The stored record is called a finish region. The interface calls it an area, because "region"
already names a part of a `wall-face` ref and means something else there.

The interior layers used below come from records that land with their own work: the finish of
one room's floor and ceiling (ADR-0298, #1560), the room inspector (ADR-0308, #1561), the finish
of the walls of a room and of a story (ADR-0314, #378), and the strip on the plan (ADR-0315,
#1409). Finish regions are built after them.

### Three steps, each one switch from the last

A user who wants one finish never sees a region. The control "Applies to" has the three steps
in one place, in the order in which most people need them.

| What is selected                    | "Applies to" offers                         | Starts on              |
| ----------------------------------- | ------------------------------------------- | ---------------------- |
| A wall, clicked on a face in a room | All walls of the room, This wall, An area   | All walls of the room  |
| A wall, clicked on an outdoor face  | This story, This wall, An area              | as ADR-0296 decision 5 |
| A room, with the surface Walls      | This room, All rooms on this floor, An area | This room              |
| A room, with the surface Ceiling    | This room, All rooms on this floor, An area | This room              |

Two cases start further along, because what the user clicked is what the user changes. A click
on a wall that has a finish of its own starts on "This wall". A click on a piece that an area
draws starts on "An area", with that area chosen.

"An area" is always the last option. Choosing it shows the areas of the room, or of the outside
of the story, and a button to add one. With no area yet, one line says what an area is: "An area
is a part of the walls or the ceiling with its own finish, such as a wainscot, a stripe, or an
accent." The options for a floor do not include an area in this version.

### How walls and ceilings are divided in old houses

The starting shapes follow what decorators and builders did in the periods this project serves.
The sources are listed at the end of the section.

| Practice                                                                                                                 | What the model must hold                                               |
| ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| A dado or wainscot: the lower part of the wall, below the dado rail (also called a chair rail), about a meter high       | a band on every wall of a room, from the floor to a height             |
| A frieze: the part of the wall above the picture rail and under the cornice                                              | a band on every wall, measured down from the ceiling                   |
| The wall in three parts: wainscot, field, frieze                                                                         | two bands over the finish of the room, which is the field              |
| An embossed relief paper below the chair rail, painted                                                                   | a band that takes a pattern as well as a color                         |
| A high wainscot with a plate rail, about 1500 to 1800 mm                                                                 | the same band with another height                                      |
| A picture rail at the height of the door heads, or 200 to 300 mm below the ceiling, with the frieze in the ceiling color | a band whose finish can be the same as the ceiling's                   |
| A ceiling in parts: a field, a molding around it, a filler that takes up the odd size of the room, and a cornice         | a border of one depth around the ceiling, with the field inside it     |
| A coved ceiling, where the cove is decorated with the wall or with the ceiling                                           | a frieze band or a ceiling border, until a cove has a shape of its own |
| A base of brick or stone up to a water table or the sill line, with clapboard or shingles above                          | a band on every outdoor face of a story, from the base to a height     |
| A belt course between the claddings of two stories                                                                       | one cladding for each story, which ADR-0296 has                        |
| Shingles in the gable over clapboard walls                                                                               | the gable's own entry, which ADR-0296 has                              |
| Shingles that wrap a corner, or siding that stops at a corner board                                                      | a run that goes on past a corner, or stops at it                       |
| An accent wall, a color carried a short way onto the next wall or the ceiling, a diagonal division                       | a part of one wall with any straight outline, and a strip of ceiling   |

The last row has no period source. It is present-day practice, and the owner's answer is its
source. The rails themselves, the cornice, and a paneled wainscot are modeled parts with
geometry (#364). A region is the finish between them and never stands in for them.

### Models compared

Four models were weighed.

Model A stores dividing lines on a surface. Each wall face or ceiling holds a list of lines, and
each cell between the lines takes a finish. It reads well for one line across a ceiling. It
fails in three places. A cell has no identity of its own, so a finish must be stored against
"the cell below line 2", and moving, adding, or removing a line changes which cell that is. A
wainscot around a room of eight walls is eight lines and sixteen cells, and the user or the
program must keep them equal. And a line belongs to one face, so nothing can run past a corner
without a second mechanism.

Model B stores finish regions, which are records with anchored parts. A region has an id, a scope
(one room, or the outside of one story), a list of parts, and one finish. A part is a band of
heights on a run of walls, an outline on one wall, or a part of a ceiling. Every measurement is
anchored to something the plan already has: an end of a wall, the floor, the ceiling. Regions
lie over the finishes that exist today and are drawn topmost first. A wainscot around the room
is one record with one part, whatever the number of walls.

Model C puts named bands in the paint key. The `region` part of a `wall-face` ref would get values
such as `lower` and `upper`, as the interior section once proposed. A key has no place for a
height, so the heights need a second store. Each wall needs its own entries. A diagonal, a
stripe, and a ceiling are out of reach. It is the least change and reaches the fewest cases.

Model D fixes shapes in space. A region is a polygon or a box in building coordinates, projected
onto whatever it meets. Such a shape continues across a corner for free. It also stays where it
is when a wall moves, so a wainscot slides off its wall, and "every wall up to 900" has to be
drawn again whenever the room changes.

| Case                                               | A. Lines | B. Regions | C. Key bands | D. Fixed shapes |
| -------------------------------------------------- | -------- | ---------- | ------------ | --------------- |
| Wainscot around a room as one thing                | no       | yes        | no           | no              |
| Stripe at a height, stripe centered on a wall      | yes      | yes        | no           | yes             |
| Diagonal                                           | yes      | yes        | no           | yes             |
| Color carried onto the next wall or the ceiling    | no       | yes        | no           | yes             |
| Two materials on one ceiling                       | yes      | yes        | no           | yes             |
| Follows a moved wall and a changed ceiling height  | in part  | yes        | in part      | no              |
| A finish keeps its identity when another is edited | no       | yes        | yes          | yes             |
| An old plan needs no migration                     | yes      | yes        | yes          | yes             |

Model B is the design. It takes one thing from model A: a ceiling can be divided by a line
between two points on its walls, because there a line is the simplest statement of what the
user means. The line is a part of a region, so it still has an id and one finish.

A room can also be pictured as one long strip, with its walls unrolled side by side. The editor
uses that picture to show a run of walls. The file does not store positions on such a strip,
because the strip changes length whenever a wall does.

### What a finish region is

```ts
export type FinishRegionScope =
  | { kind: 'room'; roomRecordId: string }
  | { kind: 'story-exterior'; floorId: string }

/** One side of one wall. */
export interface WallFaceId {
  wallId: string
  side: 'left' | 'right'
}

/** A distance along a wall side, from an end or the middle of its extent in the scope. */
export interface AlongRef {
  from: 'start' | 'end' | 'center'
  mm: number
}

/** A height, up from the bottom of the scope, down from its top, or up from its middle. */
export interface HeightRef {
  from: 'bottom' | 'top' | 'center'
  mm: number
}

/** A stretch of one wall side. An absent end is the end of the extent. */
export interface FaceSpan extends WallFaceId {
  from?: AlongRef
  to?: AlongRef
}

export type FaceRun =
  | { kind: 'all'; except?: readonly WallFaceId[] }
  | { kind: 'faces'; spans: readonly FaceSpan[] }

/** A point of a ceiling: a place along a wall side and a distance from that wall into the room. */
export interface CeilingPoint extends WallFaceId {
  along: AlongRef
  inMm?: number
}

/** A corner of an outline on a wall. */
export interface OutlineCorner {
  along: AlongRef
  up: HeightRef
}

/** A line across a ceiling, between two points on the walls. */
export interface CeilingLine {
  from: CeilingPoint
  to: CeilingPoint
}

export type FinishRegionPart =
  | { kind: 'band'; run: FaceRun; bottom: HeightRef; top: HeightRef }
  | {
      kind: 'outline'
      wallId: string
      side: 'left' | 'right'
      corners: readonly OutlineCorner[]
    }
  | { kind: 'ceiling-band'; run: FaceRun; depthMm: number }
  | { kind: 'ceiling-side'; lines: readonly CeilingLine[] }
  | { kind: 'ceiling-outline'; corners: readonly CeilingPoint[] }

export interface FinishRegion {
  id: string
  name?: string
  scope: FinishRegionScope
  parts: readonly FinishRegionPart[]
  extensions?: Extensions
}
```

Every nested object has a name because the generator of the published schema refuses an object
written in place (`scripts/schema/build-known-keys.mjs`).

`Project.finishRegions` is an optional list of these records. A region that comes later in the
list is drawn over an earlier one.

- The scope: a region belongs to one room, through the room record of ADR-0203, or to the
  outside of one story. It covers only wall faces that look into that room, the ceiling of that
  room, or the outdoor faces of that story. It can never reach the far side of a wall, the next
  room, or indoors from outdoors. The first region of a room creates the room record in the same
  command, as the first finish of a room does (ADR-0298).
- A band is a range of heights on a run of faces. With the run `all` it goes around the room, or
  around the story, on every face of the scope, and a wall added later is in it. `except` leaves
  a face out. With the run `faces` it covers the listed stretches, so it stops at a corner, turns
  one corner, or covers a strip in the middle of one wall.
- An outline is any straight-sided shape on one side of one wall, given as a list of corners. A
  rectangle, a triangle under a diagonal, and a stepped shape are all outlines. The corners must
  make a polygon that does not cross itself. If they do not, the part draws nothing, and the
  inspector says so.
- A ceiling band is the strip of ceiling within a depth of the faces of a run. With the run
  `all` it is a border around the ceiling. With one wall it is the strip where the wall's finish
  continues onto the ceiling.
- A ceiling side is the part of the ceiling to the left of a line, for a person who walks from
  the first point to the second. With two lines it is the part to the left of both, which makes
  a stripe or a wedge. The points sit on wall faces, so the line follows the walls.
- A ceiling outline is any straight-sided shape on the ceiling. Each corner is a place along a
  wall and a distance from that wall into the room.
- The finish is one entry in `project.paint` under a new ref,
  `{ kind: 'finish-region', regionId, scope }`, with the key `finish-region:<id>`. `scope` is
  `'room'` or `'story-exterior'`. It is not part of the key, and it tells the pickers whether to
  offer interior coverings or claddings. A region with several parts has one finish, so a color
  that wraps from a wall onto the ceiling is one region. A region with no entry draws nothing and
  is listed as "no finish yet".

Ceiling parts are valid in a room scope only.

### Anchors: what a measurement is measured from

No part stores a point in building coordinates. Each number is a distance from something that
the plan derives again after every change.

- The extent of a wall side in a scope runs from the first to the last point at which a person
  in the scope sees that side. For a room, the side faces the scope along the stretches of
  `indoorFaces` whose room record is the scope's. For a story these are the stretches of
  `outdoorFaces`. An exterior wall that passes two rooms has one extent for each room.
- Those stretches run between junctions, on the center lines of the walls. The face does not. At
  a square corner of walls 100 mm thick, the inner face starts 50 mm after the junction and the
  outer face starts 50 mm before it. The extent therefore ends at the mitered corners of the
  wall's footprint, which the wall network holds (`WallNetwork.footprints`). Measured from the
  center lines, a base would leave a strip of the upper cladding at every outer corner, and a
  strip of 450 mm beside an inner corner would show 400.
- Along a wall, a distance is measured from the start of the extent, from its end, or from
  its center, in the direction in which the wall is stored. A strip at a corner is measured from
  that corner, so it stays there when the far end of the wall moves. A panel measured from the
  center stays centered. The inspector shows these as "from the left", "from the right", and
  "from the middle", as seen by a person who faces the wall.
- Up a wall, a height is measured up from the bottom, down from the top, or from the middle
  between them. In a room the bottom is the finished floor. The top is the ceiling of the room, or
  the top of the walls where the room has a ceiling height above that of its story, because the
  walls of a story all have one height and nothing is drawn above them. Outdoors the bottom is the
  floor level of the story and the top is the top of its walls, before a roof cuts them. A
  wainscot keeps its height above the floor. A frieze keeps its depth below the ceiling when the
  ceiling height changes, and a stripe measured from the middle stays in the middle.
- On a ceiling, a point is a place along a wall and a distance into the room at a right angle
  to that wall. A panel 600 mm in from the walls stays 600 mm in when the room grows. Such a point
  can lie past the end of its wall. In an L-shaped room the corner of a panel beside the corner
  that stands into the room does.

A part is clipped to the faces it names, and a ceiling part to the room. On a wall, a measurement
that falls outside the extent is cut at its end. A band whose top is not above its bottom draws
nothing.

A deep ceiling band goes no further than its own part of the room. Two strips meet on the line that
halves the corner between their walls. Where the next wall is not in the run, the strip ends
square. A strip along one arm of a U-shaped room does not come out in the other arm.

### What happens when the plan changes

The rule is that the data stays and the derivation filters. No command deletes a part because
its wall is not there at the moment.

| Change                                                  | What the region does                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A wall moves or changes length                          | Anchored measurements follow. A run `all` needs nothing.                                                                                                                                                                                                                                                |
| The ceiling height changes                              | Heights from the bottom stay. Heights from the top follow the ceiling.                                                                                                                                                                                                                                  |
| A door or window is added, moved, or removed            | The region is cut around the opening when the scene is derived. Nothing stored changes.                                                                                                                                                                                                                 |
| A partition is drawn across the room                    | The region follows its room record, which binds to one of the two rooms (ADR-0203). The other room starts with no region. A span on a wall that now faces only the other room is skipped.                                                                                                               |
| A wall between two rooms is removed                     | The merged room shows the regions of the record that holds it. The other record keeps its regions and shows them when the wall is back (ADR-0298). After an undo all is as it was. A wall drawn again by hand has a new id, so runs `all` return and parts that named the old wall do not.              |
| A wall that a part names is deleted                     | That span or part is skipped and kept, and undo brings it back. A wall drawn anew in the same place has another id, so the inspector says that the part names a wall that is not there, and the user picks the new one. Cleanup is #1323.                                                               |
| A wall is drawn over part of another wall               | The existing wall keeps its id and its parts. The new wall is in every run `all` of the rooms it faces. An older wall that is moved onto another can end up covered, and its parts are skipped while it is.                                                                                             |
| A future command splits one stored wall, or joins two   | That command rewrites the spans of the wall in the same undo step. No such command exists today.                                                                                                                                                                                                        |
| An end of a wall is dragged past the other end          | Left and right swap, as they do for the wall's own paint. A part that names a side now names the side that looks out of the scope, so it is skipped and the inspector says so. Runs `all` are not affected.                                                                                             |
| A bay is added to a wall                                | Its facets are walls, so a run `all` covers them. The wall's extent keeps its ends. Across the bay only the band of wall over the opening is there to draw on, and it takes the part of a region that reaches it. The ceiling runs on into the bay, so a border follows the facets.                     |
| A bay changes its type or its number of facets          | A part that names a facet moves with the paint of that facet, in the same command (ADR-0306, decision 9). A facet with no place on the new bay leaves the list of the part. A part that would then name nothing is kept, and the inspector says that its wall is not there.                             |
| The room becomes a courtyard or open to the sky         | Its faces are outdoor faces, so room regions draw nothing there. A ceiling part draws nothing without a ceiling.                                                                                                                                                                                        |
| A story is removed                                      | Its exterior regions, the regions of its room records, and their paint entries are removed in the same command. The room records stay in the file, as they do today.                                                                                                                                    |
| A story is added                                        | It copies the story cladding of the nearest story (ADR-0296) and no region.                                                                                                                                                                                                                             |
| A room loses its last name, field, or finish            | A record with a region stays, as a record with a finish does. No command removes a record that has a region.                                                                                                                                                                                            |
| Undo and redo                                           | Each command on a region is one step. Adding an area with its record is one step. When an undo takes the chosen area away, the paint target goes back to the whole: the walls or the ceiling of the room, or the story.                                                                                 |
| Walls are copied and pasted                             | A pasted wall has a new id and no paint today, and it brings no region. When paste learns to carry finishes, regions travel with the room record, with new ids and with the wall ids rewritten.                                                                                                         |
| An older build opens the file                           | It keeps `finishRegions` and the `finish-region` paint entries, says that a newer build wrote the file, and draws the layers under the regions (ADR-0178). If the user clears the last field of a room there, that build drops the room record, and the regions of that room draw nothing from then on. |
| A build opens a part kind or an anchor it does not know | It does not open the file, as with any finish kind it does not know (ADR-0178). The file is kept as it is. A build that knows no regions at all is the row above.                                                                                                                                       |
| A plan saved before regions existed                     | It opens with the picture it had and with no region. Nothing is migrated.                                                                                                                                                                                                                               |

### Layers

A piece of a surface draws the first of these that has an entry.

| Surface               | Order                                                                                                                                             |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| A wall face in a room | the regions of the room that cover the piece, topmost first; the wall's own finish; the walls of the room; the walls of the story; neutral        |
| An outdoor wall face  | the exterior regions of the story that cover the piece, topmost first; the wall's own cladding; the story cladding; the whole-side entry; neutral |
| A ceiling             | the regions of the room that cover the piece, topmost first; the ceiling of the room; the ceilings of the story                                   |

The rules that follow from this:

- A region is over a wall's own finish. A wainscot around the room therefore crosses an
  accent wall. To stop it there, leave that wall out of the band with `except`.
- The finishes of the room and of the story are the field. A region never changes their entries, and
  removing every region gives back the picture from before.
- Where two regions of one scope overlap, the one later in the list
  wins. The inspector shows the list topmost first and can move a row up or down.
- A region is cut around doors and windows. The reveal inside an opening, the
  casing, the sill, and the lintel keep what they draw today.
- Baseboards, rails, cornices, and paneling (#364) are parts with
  their own surfaces. A region does not paint them. A flat painted dado is a region. A paneled
  wainscot is a feature, and it hides the wall finish behind it. When trim exists, the edges of a
  region snap to its heights, and a rail can sit on the edge of a region.
- A gable wall keeps its own entry and its fallback list (ADR-0296). A region does
  not reach into a gable in this version, so an upper band of shingles ends at the top of the
  story's walls and the gable is finished by its own entry.
- The facets of a bay are walls. A run `all` covers them, and a run `faces` can name
  them. The band over the head of a bay is a piece of the host wall's side and is cut like the
  rest of it.
- The edge of the floor structure between stories draws what the outdoor face above it
  draws at its lowest edge, so a masonry base continues down over it.
- A span names one side of a wall. The other side is never touched.

### Pattern alignment across a division

Every finish is laid as if it covered the whole face. Texture coordinates come from the place in
the building (ADR-0250), and the cut changes the outline of a piece and not its coordinates. So
the courses of one finish line up on both sides of a region that interrupts it, and around a
corner as they do today. A band of brick under shingles starts its courses where the story
cladding would. The edge of a band can cut through a course. A user who wants whole courses
sets the height to a multiple of the course height. An option to start a pattern at the lower
edge of its region is left for later. So is a pattern that runs on without a break across the
fold from a wall to the ceiling.

### The 3D view

A region is never a second plane in front of the wall. This project has had depth fighting more
than once, and the fix was always to have one surface in one place.

The wall builder already makes each face as a list of triangles, cut around the openings. With
regions it cuts those triangles again along the edges of the regions that cover the face, and
sorts the pieces into one section for each finish.

1. `core/` derives the covers of each face: for every region that reaches the face, convex
   pieces in face coordinates (distance along the wall, height above the floor), topmost first. A
   piece runs to the visible end of the face at a corner.
2. A pure function in `core/` cuts a list of triangles by the boundary lines of the covers. Each
   line cuts across the whole face. Each cell is then given to the first cover that holds its
   center, or to none. Cutting by whole lines keeps the pieces meeting corner to corner, so no
   hairline opens between them. Whether a corner of a triangle lies on a line is decided for the
   corner and not for the triangle, so two triangles at one edge are cut alike. A cell is never
   dropped for being small, since that would leave a hole. This matters beside a curved
   head, where the triangles are thin before any region cuts them.
3. The engine turns each face triangle into face coordinates, calls that function, and builds
   sections from the cells. A cell of a region gets the region's ref as the surface it draws and
   as the ref that a click picks. The other cells keep the surface they have today.
4. Texture coordinates are computed from positions as before, so nothing shifts. They depend on
   the side of the wall, which is read from the ref of a section today. A region's ref names no
   side, so a section of a region also carries the wall face it lies on.
5. Ceilings are cut the same way in plan coordinates.

The scene view gets the regions of the project as an input beside the paint, because a height can
change with no change of any finish. The walls of a story are built as one group, and the check
that decides whether the group can be reused compares the covers by value. So such a change builds
the walls of one story again, as a moved wall does, and leaves the other stories alone. A plan
with no region takes the path of today and builds the same meshes. In a plan with regions, a wall
has one more material group, and so one more draw call, for each finish on each of its faces.

### The plan

The strip beside a wall face (ADR-0315) shows the finish at one height, 1200 mm above the floor,
which is about where a plan is cut. The strip is divided where that finish changes along the
wall, so an accent panel shows as a short strip of its color. A wainscot of 900 mm does not show
at that height. While an area is the active surface, its run is marked in brass along the wall
whatever its heights and also before it has a finish, and a ceiling part is drawn as a dashed
outline in the room.

### Exports and areas of materials

The plan export draws no finish today, and regions follow that rule until "finishes on the
exported plan" is built for all finishes. The `.building` file carries the records, so a plan
with regions goes through save, load, and exchange whole.

The area of each finish is computed in `core/` from the same covers that the 3D view cuts by:
the face with its openings taken out, then each region topmost first, each piece counted once.
A test compares these areas with the areas of the triangles that the engine builds. The readout
of the chosen region's area in the inspector is in group F of the build order. A list of
quantities for a whole house is separate work.

### How a user makes and edits an area

"An area" is the last option of "Applies to" wherever a wall or a ceiling takes
a finish. Nothing else in the interface needs to be learned first.

"Add an area" offers starting shapes. Each is an ordinary region that the user
can change afterwards in every respect.

| On              | Starting shape          | What it makes                                                                  |
| --------------- | ----------------------- | ------------------------------------------------------------------------------ |
| Walls of a room | Wainscot                | a band on all walls, from the floor to 900 mm                                  |
|                 | Frieze                  | a band on all walls, from 450 mm below the ceiling to the ceiling              |
|                 | Stripe                  | a band on all walls, from 900 to 1050 mm                                       |
|                 | Accent panel            | a full-height strip 1200 mm wide, centered on one wall                         |
|                 | Diagonal                | a triangle on one wall, from a lower corner to the opposite upper corner       |
|                 | Wrap around the corners | one whole wall and 600 mm of the wall on each side of it                       |
|                 | Wrap onto the ceiling   | one whole wall and a strip of ceiling 600 mm deep along it                     |
|                 | Custom shape            | a rectangle on one wall, with corners to move, add, and remove                 |
| Ceiling         | Border                  | a strip 450 mm deep along every wall                                           |
|                 | Divide the ceiling      | the part of the ceiling on one side of a line straight across from one wall    |
|                 | Panel                   | the outline of the room, 600 mm in from the walls; a rectangle in a plain room |
| Outside         | Base                    | a band on every outdoor face of the story, from the floor level to 900 mm      |
|                 | Upper band              | a band on every outdoor face, from 900 mm to the top of the walls              |
|                 | Band below the top      | a band on every outdoor face, 300 mm deep under the top of the walls           |
|                 | Turn the corner         | one whole wall and 600 mm of the wall on each side of it                       |
|                 | Diagonal, Custom shape  | as inside                                                                      |

A shape for one wall starts on the selected wall. With a room selected it starts on the first
wall of the room, and the field "Walls" changes that. A new area has no finish, the inspector
says "Choose a color or a covering for this area", and the pickers below apply to it.

The areas of the room, or of the outside of the story, are listed topmost first
with their name and a swatch. A row can be renamed, moved up or down, and removed. Choosing a
row makes that area the surface that the color and pattern pickers change. An area with a part on
a wall is listed under Walls and one with a part on the ceiling under Ceiling, so a color that
wraps from one to the other is in both lists.

Walls have no names of their own, so the lists of walls use the side of the room: "South wall", or
"South wall 1" and "South wall 2". They run in order around the room. A row that has the pointer
or the focus lights up its wall on the plan.

The fields depend on the part.

- Band: "Walls" (All walls, or Chosen walls with a checklist and an optional start and end on
  each wall), "From" and "To" as heights "above the floor", "below the ceiling", or "from the
  middle". Outdoors the first two are "above the floor level" and "below the top of the wall".
- Outline: "Wall", and a table of corners, each with a distance from the left, the right, or the middle, and
  a height. "Mirror" swaps left and right. "Flip" swaps top and bottom.
- Ceiling band: "Walls" and "Depth".
- Ceiling side: the two ends of the line, each a wall and a distance along it, and "Other side".
- Ceiling outline: a table of corners, each a wall, a distance along it, and a distance from it.
- "Add a part" adds another starting shape to the same area, so the parts share one finish. With
  more than one part, a group "Part" chooses the one that the fields show, and "Remove this part"
  takes it away.
- A part that names a wall outside the scope says so: "This part names a wall that is not in this
  room, so it is not drawn there." Choosing another wall repairs it.

Under the fields is a diagram: a small drawing of the wall face with its openings, or of the
ceiling in plan. It shows the other areas in faint lines and the chosen part with handles on its
edges and corners. A handle can be dragged. It snaps to the heads, sills, and sides of openings, to
the corners of the wall, to the edges of other areas, and later to the heights of trim. One drag
is one undo step. Buttons step to the next and the previous wall of the room.

Everything above is reachable from the keyboard with Tab. The fields take typed values. In the
diagram each handle takes focus, the arrow keys move it by 10 mm and with Shift by 100 mm, Enter
on an edge adds a corner, and Delete removes the focused corner. The diagram keeps the keys it
answers. Delete is a shortcut of the whole editor, and on a focused handle it would otherwise
delete the selected wall. Each handle says what it is and where: a corner reads "Corner 2 of 3, 1200 from
the left, 900 above the floor", and the edge of a band is a slider whose value is read in the
units of the project. The list reorders with buttons. After an area or a corner is added, moved,
or removed, the focus goes to it or to its neighbor, and the change is announced.

The left and the right are those of a person who faces the wall. On the stored `left` side of a
wall, that person has the end of the wall on the left.

In the 3D view, a click on a piece that an area draws selects the wall or the ceiling and
makes that area the paint target. A click on any other piece of the wall works as it does today.
Handles in the 3D view and on the plan strip come later; the diagram does that work until then.

Some examples, step by step:

- A stripe of wallpaper under the picture rail of a room: select the room, choose the surface
  Walls, choose "An area", add a Frieze, pick the paper, and set "From" to 600 and "To" to 300
  below the ceiling.
- A stripe of wallpaper centered on one wall: click the wall, choose "An area", add an Accent
  panel, pick the paper, and type the width.
- An accent color that starts on a diagonal: click the wall, choose "An area", add a Diagonal,
  pick the color, and use "Mirror" or "Flip", or drag a corner in the diagram.
- A color carried 450 mm onto the next walls and the ceiling: click the wall, choose "An area",
  add Wrap around the corners, pick the color, set the two strips to 450, then "Add a part" with
  Wrap onto the ceiling and a depth of 450.
- Brick below and shingles above: give the story its shingles as today, click an outdoor face,
  choose "An area", add a Base, and pick the brick.
- Shingles on the front that turn 600 mm around each corner: click the front wall, choose "An
  area", and add Turn the corner.

### Commands and the file format

- `finish-region/add` stores a region, and the room record if the room has none, in one undo
  step. It can carry a treatment, for a copy of an area.
- `finish-region/update` replaces the name or the parts of a region. The scope never changes.
- `finish-region/remove` removes a region and its paint entry.
- `finish-region/reorder` moves a region in the list.
- The finish of a region is set with `paint/assign` and removed with `paint/clear` on its ref.
  Assigning to a region that does not exist changes nothing, and `paint/set-entries` skips such an
  entry and stores the others. A choice made after an undo therefore cannot leave an entry that
  belongs to nothing.
  `surfaceKeyOwnerId` gives the id of the region for its key as it stands, and
  `paintableSurfaces` does not change. A selected wall or room owns the regions of its scope, so
  the paint target survives a change of selection.

`finishRegions` is a new optional field at the top of the project, so the change is additive and
raises the schema revision (ADR-0178). A later part kind or anchor raises it again, and a build
from before that kind does not open a file that uses it. This is why every part kind and anchor of
this design goes into the first schema, though the ceilings are built last. No stored plan is
migrated.

### What waits

These are not in the first design. The model leaves room for each: a new part kind is cut into
convex pieces before the same cutting step, and a new scope is one more member of a union.

- Arcs, circles, and ellipses, such as the ground of a ceiling medallion or an arched top.
- Freehand outlines.
- Regions on curved walls, on gable walls, on roof planes, and on floors (borders and inlays).
- A cove with a shape of its own between wall and ceiling.
- One exterior region across several stories, and one interior region for every room of a story.
- Copying an area to another room.
- A pattern that starts at the edge of its region, and a pattern that runs on from a wall onto
  the ceiling.
- Handles in the 3D view and on the plan strip.
- Regions on the exported plan, and a list of quantities.

### Build order

The plan is `docs/plans/2026-12-25-divide-finishes-on-walls-and-ceilings.md`. Each group leaves
something a user can use.

| Group | What it adds                                                                                         | Useful by itself because                                                             |
| ----- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| A     | The record, its ref and commands, the covers of a face, and the cutting function, all in `core/`     | a plan with regions loads, saves, and is tested without a view                       |
| B     | Bands in the 3D view, inside and outside                                                             | a file with a wainscot or a brick base draws it                                      |
| C     | "An area" in the inspectors, the list, every shape that is a band, and the plan strip                | wainscot, frieze, stripe, accent panel, wraps, base, and upper band are made by hand |
| D     | Outlines: the core covers, the face diagram, and the shapes Diagonal and Custom shape                | any straight division of one wall                                                    |
| E     | Ceilings: the core covers, the cut caps, and the ceiling shapes with their outline on the plan       | two finishes on one ceiling, and a wall color carried onto it                        |
| F     | Areas of materials, pattern origin, handles in 3D and on the plan, the exported plan, copy to a room | each is an addition to a complete feature                                            |

Groups A to C meet what #1790 asks, and they cover a stripe at a height, a stripe centered on a
wall, and a color carried onto the next wall. Group D adds the diagonal, and group E the
ceiling. The owner's requirement names all of these, so groups A to E belong in one release.
Group F can follow in a later one.

### Sources for finish regions

Read on 25 December 2026:

- Wikipedia, "Dado (architecture)". "The dado is the lower part of a wall, below the dado rail
  and above the skirting board." "This area is given a decorative treatment different from that
  for the upper part of the wall." "The dado rail itself is sometimes referred to as a chair
  rail."
- Wikipedia, "Panelling". "Today the term wainscot refers commonly to the different treatment of
  the lower part of the wall", roughly a meter, or 3 to 4 feet.
- Wikipedia, "Molding (decorative)". A picture rail is "functional molding" installed 2.1 to 2.7
  meters (7 to 9 feet) above the floor, "from which framed art is hung".
- Wikipedia, "Frieze". "In interiors, the frieze of a room is the section of wall above the
  picture rail and under the crown moldings or cornice."
- Wikipedia, "Belt course". "A continuous row or layer of stones or brick set in a wall." "Set
  between the floors of a house, it helps to make the separate floors distinguishable from the
  exterior of the building."
- Wikipedia, "Water table (architecture)". "A projection of masonry on the lower outside of a
  wall, slightly above the ground", or "at the top of a wainscot section of a wall". It can sit
  "at a transition between materials, such as from stone to brick."
- Wikipedia, "Coved ceiling". "A large concave curve at the wall-to-ceiling transition."
- Wikipedia, "Queen Anne style architecture in the United States". "Differing wall textures,
  such as patterned wood shingles shaped into varying designs."
- US National Park Service, Preservation Brief 49, "Historic Decorative Metal Ceilings and
  Walls: Use, Repair, and Replacement", by Kaaren R. Staveteig. A pressed-metal ceiling
  "generally consisted of four principal parts": "a field, molding around the field, filler, and
  cornice". "The fillers ... completed the overall design while compensating for irregular room
  sizes." Side walls "were commonly based on the traditional tripartite wall design of frieze,
  field, and wainscot. Walls could incorporate a chair rail." Wainscots used 30 inch panels.
- Trade and restoration articles, read for the usual sizes and not quoted: a dado rail at about
  900 to 1000 mm, a frieze 300 to 450 mm deep, a plate rail at about 1500 to 1800 mm, a picture
  rail at the door heads or 200 to 300 mm below the ceiling, and corner boards against shingles
  that wrap a corner.
- The accent wall, the color carried onto the next wall or the ceiling, and the diagonal have no
  period source. The owner's answer of 25 December 2026 is the source for them.

## Cross-cutting concerns

- core purity. All finish data is plain TypeScript in `core/`: registries, the treatment
  union, the resolver, the exterior-face derivation helper. No React and no Three.js in
  `core/`. The engine owns the Three.js material; the bridge wires selection; the editor owns
  the pickers.
- Project data drives both views. Every finish is a treatment in `project.paint`, which both
  the 2D plan and the 3D model read. There is no view-only finish state.
- Content-addressed assets. The `tiled-image` variant's `texture` reference is content-addressed
  (invariant 4), as ADR-0056 already specified. Image-backed cladding and wallpaper reuse the
  asset pipeline; they do not introduce a new asset path.
- Schema. The `pattern` variant already ships, so wall and cladding finishes that reuse it add
  no field; they are new registry entries and new treatments. Cladding adds two keys to the
  `paint` map and raises the schema revision with them (see "Where a cladding is stored").
  Building the `tiled-image` variant is additive to the union and needs no migration, because
  unpainted surfaces stay unpainted and existing treatments keep their shape. It is a new schema
  revision (version 18, revision 2).
- Registries. Floor, roofing, interior-wall, and cladding finishes are separate registries so
  each surface family lists only its own materials. They merge into `builtinSurfacePatterns`
  with unique ids, so one lookup and one provider draw all of them (ADR-0270).

## The `tiled-image` shared enabler

Photographic wallpaper (#378) and photographic stucco or siding and a brick photo texture
(#379) all want the `tiled-image` treatment variant. It is a shared enabler rather than a slice
of its own, and it is built (#1272). The shape is `{ kind: 'tiled-image'; texture: AssetReference;
rotation: number; tint: Color }`. `texture` names a pack texture by content-addressed reference,
`rotation` is in degrees, and `tint` is the color a surface shows while no image is drawn. The
tile size is the pack manifest's, so the document stores none. A wall face, a floor, and a
ceiling can carry it, and ADR-0250 records the shape, the schema revision, and how a point on a
surface maps to a texture coordinate. The wall slices reuse the variant and add their own
registries and entries.

## Sequencing and decomposition

- Floor finishes (#377): done. Proves the material-treatment seam.
- Interior wall finishes (#378): reuses the seam on the room-facing `wall-face` and adds the
  interior-wall-finish registry. The lookup across registries and the 3D drawing of a pattern
  are built (ADR-0270), so this slice no longer owns them. Resolves open question 1 as above.
- Exterior wall types and cladding (#379): independent of #378. Adds outdoor faces by
  derivation, the two cladding addresses, the cladding registry, and the brick bonds, in the
  order of "Build order" in the exterior section. Resolves open question 2 as above.
  Coordinates with #365 (the wall's construction-profile reference) and #364 (features).
- 3D renderings of the remaining old-house vocabulary (#380): a separate track, gated on its
  2D data counterparts (#364 trim and feature data, #365 construction profiles). Not part of
  the finishes seam; listed here because the wall slices touch the same surfaces.

## Open questions resolved

1. Wall covering versus paneling feature (#378). Distinct, and they compose. A covering is a
   finish (a `SurfaceTreatment`, no geometry); paneling and wainscot are modeled features
   (#364, geometry). Finishes apply to a feature's own surfaces and to the wall around it. A
   flat band with its own finish is a finish region (ADR-0326).
2. Exterior wall type (#379). A combination. Structure is the construction profile (#365);
   the visible cladding is a registry-backed `SurfaceTreatment` on the outdoor faces of a wall
   or on its story, reusing the floor seam's `pattern` and `tiled-image` variants. No new wall
   element type.

## Out of scope

- The wall and ceiling feature records of #364 (paneling, beadboard, coffers, beams,
  medallions). The finishes system composes with them but does not build them.
- The 3D renderings tracked by #380.
- Adding the construction-profile reference to the wall model, which #365 owns.
- A bay and bow window feature (noted in #380), unrelated to finishes.
