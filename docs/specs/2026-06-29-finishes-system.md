# Finishes system: floor, interior wall, and exterior wall finishes

Status: ratified by the owner on 2026-08-14 (ADR-0130). The exterior section was settled on
2026-12-24 (ADR-0296).
Epic: #208. Children: #377 (floor, done), #378 (interior wall), #379 (exterior wall types and cladding).
Architecture decisions: ADR-0130, and ADR-0296 for exterior cladding.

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
- Per-room floor color and a 3D-selectable floor surface (#205, closed).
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

#205 (per-room floor color and texture, closed) and #377 (floor wearing-surface finishes,
closed) are one coherent floor-treatment flow, not two parallel features. #205 shipped the
`solid` treatment and the 3D-selectable floor surface. #377 added material finishes on that
same `floor` `SurfaceRef`, through the same `project.paint` store, as the `pattern` variant.
The finishes system is the generalization of #205's color-or-texture into the
`SurfaceTreatment` union: a solid color is one variant, a material finish is another, both on
the same surface and store. The wall slices follow the same rule. No surface gets two finish
mechanisms.

## Floor finishes (delivered)

Floor finishes are #377, shipped. This spec records them as the reference instance of the
seam and does not re-specify them. The only floor follow-up this spec names is the shared
`tiled-image` variant (photographic wood or stone), which is now built and is described under
cross-cutting work below.

## Interior wall finishes (#378)

Apply material finishes to interior wall faces: wallpaper, painted or stained surfaces,
flat coverings. The target is the room-facing `wall-face` `SurfaceRef`, which already exists
and is already paintable.

- Reuse the non-solid treatment variants built by the floor slice (`pattern`, and
  `tiled-image`, now built). A wallpaper is a `pattern` (a repeating drawn motif) or a
  `tiled-image` (a photographic repeat); a flat covering is `solid`.
- Add an interior-wall-finish registry (ADR-0006) where wall materials differ from floor
  materials. Wall and floor registries stay separate so a wall material list is not polluted
  by floor wearing surfaces and the reverse.
- Render on the 2D plan wall band and the 3D wall face, both of which already read
  `resolveSurfacePaint`. Expose the wall finish in the paint panel picker alongside color and
  sheen.
- Use the existing `region` seam on `wall-face` for banded treatments. A wall face split into
  a lower band and an upper band is two regions; each carries its own treatment. This is how
  a wainscoted wall composes with a finish above it (see open question 1).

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
  wall, and the wall area above it (its upper `region`) carries a wallpaper or paint finish.
  Second, by surface: a feature's own faces are surfaces that carry finishes, so paneling can
  be painted or stained, and a wainscot's panels can carry a different finish from the wall
  above. A finish never produces geometry, and a feature never replaces a finish; a feature is
  a host whose surfaces and surrounding regions take finishes.

This keeps a single rule: geometry lives in features, color and texture live in finishes. A
wall with a painted wainscot below and a papered wall above is a wainscot feature, a finish on
the wainscot's surfaces, and a finish on the upper face region. None of it is represented
twice.

## Exterior wall types and cladding finishes (#379)

ADR-0296 settled this section on 2026-12-24. It answers the open points of #1406, and it is what
#1407 to #1412, #1651, #1697, and the wall-pattern part of #378 build against. A file and line
named here refers to the code at the 0.5.0 release.

A cladding is what the outside of a wall is finished in: stucco, brick in a bond, clapboard,
shingles, board and batten. It is a finish, so it has no thickness and adds no geometry. The
section uses three terms.

- An outdoor face is a stretch of one side of a wall with no roofed room along it.
- The story cladding is the one finish that every outdoor face of a story draws unless the wall
  says otherwise.
- A wall's own cladding is a finish stored for the outdoor faces of one side of one wall.

### Outdoor faces

`exteriorWalls` (ADR-0218) lists a stretch of a wall as an exterior run when exactly one of its
sides has a room. Cladding needs a wider test, for two cases that the run leaves out. A wall that
faces a courtyard or a light well stands in the weather and is clad, but the courtyard is a room,
so the stretch has a room on both sides and is no run. A garden wall has no room on either side,
so it is no run either, and both of its faces are outdoors.

To find the outdoor faces of a wall, take the rooms of the wall's story that are not open to the
sky (the roofed rooms) and cut the wall with `wallStretches(wall, roofedRooms)`
(`core/scene/wall-room-sides.ts`). Each stretch then gives its outdoor sides:

| `sides` of the stretch | Roofed room on | Outdoor faces  |
| ---------------------- | -------------- | -------------- |
| `'positive'`           | the left side  | right          |
| `'negative'`           | the right side | left           |
| `'neither'`            | neither side   | left and right |
| `'both'`               | both sides     | none           |

The positive side of a wall is its left, the side `leftNormal(start, end)` points to. Stretches
that follow each other with the same outdoor side join into one outdoor face. #1407 adds this to
`core/scene/` beside `exteriorWalls`:

```ts
export interface OutdoorFace {
  /** The wall node id, with its `wall:` prefix, as `exteriorWalls` gives it. */
  wallId: string
  side: 'left' | 'right'
  /** Along the wall from its start, in millimeters. */
  fromMm: number
  toMm: number
}

export function outdoorFaces(walls: WallSceneNode[], rooms: RoomSceneNode[]): OutdoorFace[]
```

`exteriorWalls` does not change. The near-wall fade and the front direction keep reading it. The
facets of a bay window are walls of the network (ADR-0280), so they get outdoor faces by the same
rule and need no case of their own. `WallNetwork.faces` (`core/topology/wall-face-records.ts`)
answers a similar question from the face walk of the kernel. Cladding does not read it, because
`wallStretches` is the derivation that ADR-0218 tested against free-standing rings and linked
shafts, and the plan and the 3D view already hold the scene nodes it takes.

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
who clads a story expects. The part of a side that faces a room draws the whole-side entry and
nothing else, as today.

`core/paint/surface-drawn-as.ts` takes one fallback today. It changes to take the ordered list
above and to return the first ref that has an entry, or the first ref of the list when none has.

What happens to the entries when the building changes:

| Change                              | Result                                                                                           |
| ----------------------------------- | ------------------------------------------------------------------------------------------------ |
| A wall is drawn on a clad story     | Its outdoor faces draw the story cladding. Nothing is written.                                   |
| A room is added outside a clad wall | The face is no longer outdoors. Its own cladding stays in the store, undrawn and unlisted.       |
| That room is removed again          | The face is outdoors again and draws its own cladding as before.                                 |
| A wall is deleted                   | Its own cladding stays in the store with nothing to draw on, as its whole-side entries do today. |
| A story is deleted                  | Its `story-exterior` entry is removed in the same command, and undo restores it.                 |
| A story is added                    | It copies the story cladding of the story below it, or of the story above when none is below.    |

Deleting a wall or a story removes no paint entry today
(`core/commands/handlers/wall-commands.ts` and `removeFloorHandler` do not touch `paint`). A
leftover entry draws nothing. #1323 tracks the cleanup for roofs and porches, and it should grow
to cover wall faces with their regions. The story entry is new, so it is removed from the start.

The JSON schema of `paint` keys entries by any string, so no field changes and no migration is
needed. The first pull request that writes one of the two keys raises the schema revision and
rewords the description of `paint`, as earlier revisions of version 19 did for other
descriptions. An older build then says that a newer build wrote the file (ADR-0178). Without the
raise it would show the house bare and say nothing. It keeps both keys when it saves, because no
repair removes a paint key it does not know (`core/repairs/`). The same pull request names the
two keys in the `SurfaceTreatment` entry of
`docs/specs/2026-06-10-vernacular-floor-plan-format.md`.

### Which surfaces take a cladding

| Surface                                     | Address                                  | Entries it lists         | Draws when it has no entry                       |
| ------------------------------------------- | ---------------------------------------- | ------------------------ | ------------------------------------------------ |
| Outdoor face of a wall                      | exterior region of the side              | every cladding           | story cladding, then the whole side              |
| Outdoor face of a bay window facet          | exterior region of the facet's side      | every cladding           | story cladding, then the whole side              |
| Outside of a gable wall                     | `gable-wall`, side `outside` (unchanged) | every cladding           | what the outdoor face of the wall under it draws |
| Edge of the floor structure between stories | none (ADR-0295)                          | none                     | what the outdoor face of the wall above it draws |
| Chimney stack                               | `chimney` (unchanged)                    | brick, stone, and stucco | the masonry look of today                        |
| Porch piers                                 | `porch-part`, part `piers` (unchanged)   | brick, stone, and stucco | the look of today                                |
| Porch columns, railing, trim, and steps     | `porch-part` (unchanged)                 | none: a color only       | the look of today                                |
| Roof trim and gutters                       | unchanged                                | none: a color only       | the look of today                                |

A gable wall keeps its own address, so a shingled gable over a clapboard story is one entry on
the gable. Its fallback today is the whole side of the wall under it
(`core/scene/roof-gable-walls.ts:46`). That becomes the list of the outdoor face of that wall:
its own cladding, the story cladding, then the whole side.

A chimney stack and a porch pier are masonry, so they list the masonry entries and stucco and
never a siding. They read the same registry as the walls (#1697), so a bond is defined once. A
stack already has texture coordinates and draws a pattern as soon as a family lists one. Porch
piers have none yet (`engine/scene/porch-support-builder.ts`), so they come after the first
release as an issue of their own.

A face toward a courtyard is an outdoor face by the rule above and is clad like any other. A
wall with no room on either side has two outdoor faces, and both draw the story cladding.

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

| `material` | Second color                              | Size field    | Stone sill and lintel by default | Listed for chimney stacks and piers |
| ---------- | ----------------------------------------- | ------------- | -------------------------------- | ----------------------------------- |
| `brick`    | Mortar, chosen by the user                | Course height | yes                              | yes                                 |
| `stone`    | Mortar, chosen by the user                | Course height | yes                              | yes                                 |
| `stucco`   | none                                      | none          | no                               | yes                                 |
| `wood`     | Shadow line, derived from the first color | Exposure      | no                               | no                                  |

The starting entries follow. Sizes are in millimeters. The colors are starting values and a
matter of the picture, not a standard, so no test pins them.

| Id                   | Name             | Material | Motif                                                  | Starting colors      |
| -------------------- | ---------------- | -------- | ------------------------------------------------------ | -------------------- |
| `stucco`             | Stucco           | stucco   | `plain`                                                | `#d8d0c0`            |
| `clapboard`          | Clapboard siding | wood     | `laps`, exposure 114, shadow 6                         | `#e8e4da`            |
| `shingle-siding`     | Shingle siding   | wood     | `courses`, unit 150, course 140, stagger 0.5, joint 6  | `#7a5c42`            |
| `board-and-batten`   | Board and batten | wood     | `seams`, spacing 254, seam 76                          | `#e8e4da`            |
| `coursed-stone`      | Coursed stone    | stone    | `courses`, unit 700, course 350, stagger 0.5, joint 10 | `#9a968c`, `#c9c4b6` |
| `brick-running-bond` | Running bond     | brick    | `bond`, see below                                      | `#8e4a3a`, `#cfc8b8` |
| `brick-common-bond`  | Common bond      | brick    | `bond`, see below                                      | `#8e4a3a`, `#cfc8b8` |
| `brick-english-bond` | English bond     | brick    | `bond`, see below                                      | `#8e4a3a`, `#cfc8b8` |
| `brick-flemish-bond` | Flemish bond     | brick    | `bond`, see below                                      | `#8e4a3a`, `#cfc8b8` |
| `brick-stack-bond`   | Stack bond       | brick    | `bond`, see below                                      | `#8e4a3a`, `#cfc8b8` |

Where the sizes come from, and how far to trust them:

- Clapboard. The Western Red Cedar Lumber Association gives an exposed face of 4-1/2 inches
  (114 mm) for bevel siding of 6 inch nominal width, "assuming minimum one inch overlaps", and
  2-1/2 inches for 4 inch boards. Older houses often have a narrower exposure than new work, so
  the size field matters here.
- Board and batten. The same association calls 1 by 3 inch battens on 1 by 10 inch boards "a
  frequent combination". The entry draws the nominal sizes, 76 mm on a 254 mm spacing.
- Shingle siding. No source for the exposure of wall shingles was read. The entry starts from
  the wood shingles of the roofing registry (course 140, unit 150). Treat it as unverified. A
  check against a shingle trade manual may change it, and the change is one line of the registry.
- Coursed stone. Wikipedia's "Ashlar" gives a block height of "about 35 centimetres" and marks
  the sentence as needing a citation. The length of 700 is a drawing choice. Low confidence.
- Brick. The sizes are the modular brick of the United States; see the bond motif below.

Ids are unique across the three families, and the test that pins this for floors and roofing
covers claddings too. `builtinSurfacePatterns` merges the cladding registry in, so the one
lookup of ADR-0270 finds a cladding by id and the 3D view needs no new lookup.

`patternFamilyFor` takes the surface kind today, and a kind is no longer enough: a `wall-face`
lists claddings in its exterior region and interior wall patterns elsewhere. It changes to take
the `SurfaceRef`:

| Surface ref                                                                       | Family                                      |
| --------------------------------------------------------------------------------- | ------------------------------------------- |
| `floor`                                                                           | floor patterns                              |
| `roof-plane`, `roof-deck`                                                         | roofing                                     |
| `wall-face` with region `exterior`, `story-exterior`, `gable-wall` side `outside` | claddings                                   |
| `chimney`, `porch-part` with part `piers`                                         | claddings whose material is not `wood`      |
| `wall-face` with no region, `gable-wall` side `inside`                            | the interior wall family, once #378 adds it |
| any other                                                                         | none                                        |

#### A drawn pattern or an image

The starting entries are all `pattern` treatments. A drawn pattern needs no asset, works
offline, takes any color, and is laid out at the real size of the brick or board. An image
texture from an installed pack stays available on an outdoor face through the picker of
ADR-0250, as on any wall face: it is a `tiled-image` treatment in the same address. An image has
no `material`, so it gives no default sill and lintel, and the user sets those on the opening.
Rubble stone has no regular repeat to draw, so it is an image and not a starting entry.

### Three new motif kinds

`PatternMotif` (`core/patterns/pattern-motif.ts`) has `courses`, `seams`, and `blocks`. None of
them draws a surface with no lines, horizontal lines alone, or courses that differ from each
other. Three kinds are added. Each needs what ADR-0270 asks of a motif kind: its line test, its
repeat cell, its unit size in `pattern-shape.ts`, and a test that the cell is seamless.

```ts
| { kind: 'plain' }
| { kind: 'laps'; exposure: number; shadowWidth: number }
| {
    kind: 'bond'
    /** A stretcher plus one vertical joint. A header plus its joint is half of this. */
    stretcherModule: number
    /** A brick's height plus one bed joint. The unit size of the motif. */
    courseHeight: number
    jointWidth: number
    /** The courses of one repeat, from the bottom up. */
    courses: readonly BondCourse[]
  }

export interface BondCourse {
  /** The bricks of the course in order. The list repeats along the course. */
  units: readonly ('stretcher' | 'header')[]
  /** How far the course is moved along the wall, in quarters of a stretcher module. */
  shift: number
}
```

- `plain` has no line. Its cell is 1000 by 1000 and its unit size is 1000, so that `scale` stays
  a finite number. The entry still gives the surface its name, its roughness, and its
  `material`. The engine may draw it without a texture.
- `laps` draws one horizontal line, `shadowWidth` high, at the bottom of every `exposure`. The
  cell is `exposure` square and the unit size is `exposure`. It has no vertical joint: the butt
  joints of real boards fall at random and are left out.
- `bond` draws a bed joint at the bottom of every course and a vertical joint at the start of
  every brick. A stretcher is four quarters long and a header two. The cell is as wide as the
  least common multiple of the lengths of its courses' unit lists, and `courses.length` courses
  high. The unit size is `courseHeight`.

All five brick entries use `stretcherModule` 203.2, `courseHeight` 67.7, and `jointWidth` 9.5.
That is the modular brick of the United States, 7-5/8 by 3-5/8 by 2-1/4 inches (194 by 92 by
57 mm) with a 3/8 inch joint, which gives nominal sizes of 8 by 4 by 2-2/3 inches. A brick is as
long as two widths and a joint, so two headers fill the length of one stretcher and every bond
below closes on itself.

| Bond    | Courses of one repeat, bottom to top (units, shift)        | Cell width  | Cell height |
| ------- | ---------------------------------------------------------- | ----------- | ----------- |
| Running | stretcher, 0; stretcher, 2                                 | 1 module    | 2 courses   |
| Common  | stretcher, 0; stretcher, 2; the pair twice more; header, 1 | 1 module    | 7 courses   |
| English | stretcher, 0; header, 1                                    | 1 module    | 2 courses   |
| Flemish | stretcher then header, 0; stretcher then header, 3         | 1.5 modules | 2 courses   |
| Stack   | stretcher, 0                                               | 1 module    | 1 course    |

The shifts follow the layouts as Wikipedia's "Brickwork" describes them. Running bond is
"staggered by half a stretcher". English bond alternates stretching and heading courses "with
the headers centred over the midpoint of the stretchers", which a shift of one quarter gives.
Flemish bond "has one stretcher between headers, with the headers centred over the stretchers in
the courses below", which a shift of three quarters gives. Common bond "may have between three
and nine courses of stretchers between each course of headers", and "six is the most common
number", so the entry has six. A bond with another count is one more registry entry. The article
does not cover stack bond. Its layout is what the name says: every course is the same, so the
vertical joints line up.

The texture of a pattern is 256 pixels square (`core/patterns/pattern-raster.ts`), so a joint
thinner than the cell divided by 256 can vanish. The largest cell here is the common bond, 203.2
by 473.9, where the 9.5 joint is five pixels high.

The function that #1410 asks for, "the layout of one repeat of a bond", is the cell and the line
test of this motif. The swatch of #1618 draws the same raster, so the picker and the wall agree.

Not drawn in the first release: closers at corners and openings, the relief of lapped boards
(#1619), butt joints, and weathering.

### Colors and size on a clad face

A `pattern` treatment stores its own `colors` and `scale` for each surface, so two walls in the
same bond can differ in brick color. `colors[0]` is the brick, board, or stucco. `colors[1]` is
the line.

- A color pick on a surface that has a pattern keeps the pattern and sets `colors[0]`. Today it
  replaces the pattern with a solid color (`editor/paint/color-picker.tsx:30-36`). That would
  make painted clapboard impossible, and brick in any color but the first. The new rule holds
  for floors and roofs too, so the color control means one thing everywhere. The way back to a
  flat color is the "Plain color" choice of the pattern picker.
- For `brick` and `stone` a second control, labeled Mortar, sets `colors[1]`.
- For `wood` there is no second control. The line is the shadow under a board, so the command
  that sets `colors[0]` also sets `colors[1]` to that color with its lightness lowered by a fixed
  share. One function in `core/color/` does it, and the registry builder uses the same function,
  which is why the table above gives one color for wood.
- The size field sets `scale`, the unit size in millimeters (ADR-0270). It is labeled Exposure
  for wood and Course height for brick and stone, and stucco has none. The whole cell scales with
  it, so a larger course height draws a larger brick.

### How the user applies a cladding

The Finish section of the wall inspector (`editor/plan/wall-finish-section.tsx`) shows one group
for each kind of face the wall has. A side with an outdoor face gets a group named Outside. A
side that faces a room keeps the group it has today. A wall that is outdoors along a whole side,
which is the usual outside wall, shows Outside for that side and the room group for the other.

The Outside group holds, from the top:

1. "Applies to", a list with "This story" and "This wall", like "Applies to" in the roof's
   Finish section. It sets the active paint surface to the `story-exterior` ref or to the wall's
   exterior region, and the controls below show and set that surface.
2. The cladding picker: the entries of the family, each with a swatch (#1618), and "Plain
   color".
3. The color, the mortar color for brick and stone, and the size field.
4. The sheen picker, for a plain color only, and the installed texture picker, both as today.
5. With "This wall" active and no own cladding: a line that says the wall draws the cladding of
   its story. With an own cladding: a button "Use the story's cladding", which removes the own
   entry.
6. With "This story" active: a button "Apply to every story", and, when walls of the story have
   their own cladding, a line with their count and a button "Reset them".

"Applies to" starts on "This story", unless the wall has its own cladding, where it starts on
"This wall". Most houses have one cladding for a story, so the first choice clads the story and
not one wall of it. The 3D view follows: the first click of the paint tool on an outdoor face of
a wall that is not selected targets the story, and a click on the selected wall targets that
wall. This is the roof's rule (ADR-0271) applied to walls. It is a default that the owner may
turn around.

Setting the story cladding is the existing assign command on the `story-exterior` ref. It leaves
the walls that have their own cladding alone. "Apply to every story" writes the entry of every
story, and "Reset them" removes the own claddings of the story's walls. Each is one command and
one undo step (#1412). There is no entry for the whole building: a house with brick below and
shingles above is common, and the story is the largest unit that is usually uniform.

The list of paintable surfaces (`core/paint/paintable-surfaces.ts`) gains the `story-exterior`
ref of the story and the exterior region of each side that has an outdoor face.

### The 3D view

#### The wall face is already split where it needs to be

A wall is not one mesh for a whole side. `buildWalls` makes one mesh for each edge of the wall
graph (`engine/scene/wall-builder.ts:60-98`: "a split wall ... yields one mesh per edge"). Each
long face of that mesh is a section and a material group of its own
(`engine/scene/wall-builder.ts:360-361` with openings, `engine/scene/wall-prism.ts:109-110`
without). `wallStretches` cuts a wall only at the corners of room rings, and those corners are
vertices of the graph. Every edge therefore lies inside one stretch, and a face of an edge is
outdoors along all of its length or none of it. No geometry has to be cut.

What is missing is the address. The ref of a face section is always the whole side
(`wallFaceRef`, `engine/scene/wall-prism.ts:25-27`), and the material is found by
`surfaceKey(ref)` (`engine/materials/surface-material-provider.ts:62-75`). The work is:

1. In `core/`, give the outdoor sides of each graph edge. An edge belongs to the outdoor face
   that holds the middle of the edge, measured along the wall. `core/scene/junction-fade.ts`
   makes the same join for exterior runs.
2. `WallBuildInput` (`engine/scene/wall-builder.ts:53-58`) gains the rooms, or the outdoor sides
   by edge. The section of an outdoor face takes the exterior-region ref as the surface that a
   click picks, and draws the first painted ref of the list in "Where a cladding is stored".
   `surfaceDrawnAs` and the `pickRef` of a section do this for gable walls today.
3. The reuse check of the wall kind (`engine/scene-view/wall-element-builder.ts:26-55`) compares
   the materials, the walls, and the openings. It must also compare the rooms. If it does not, a
   room added outside a wall leaves the old cladding on the 3D wall until something else
   rebuilds it.
4. The strip of floor structure between two stories draws the wall face above it
   (`engine/scene/room-slab-band.ts:60-71`, ADR-0295). It takes the same list, so the cladding
   runs down over the strip with no seam. The pieces of wall above and below an opening are
   built in the same edge mesh and need nothing more.

This is two red-green-blue cycles, one in `core/` for the join and one in `engine/`. It changes
no geometry, so the baselines of unclad scenes do not move.

The fill of a junction where three or more walls meet keeps its neutral sides. At a tee on a
straight clad wall the two edges of the through wall meet at one corner on the outdoor face, so
the fill should have no side there. #1408 checks that with a 3D baseline of a tee on a clad
wall. The end face of a wall that stops free stays neutral.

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

The plan already draws a thin band along each painted wall face in the color of the finish, cut
at openings (`editor/plan/draw-surface-paint.ts`). Cladding uses that band (#1409). Along an
outdoor face the band is drawn on the outdoor side in the first color of whatever the face draws
by the list in "Where a cladding is stored". It ends where the outdoor face ends and breaks at
openings. The band layer reads `outdoorFaces`, so one side can show a cladding band along one
part and a room color along another.

The band is a stroke of a fixed width on the screen, so it stays legible at any zoom and there
is nothing to simplify at small scales. No hatch is drawn. A material hatch in a plan stands for
what the wall is built of, and that belongs to the wall's construction (ADR-0237), where a brick
veneer is a layer. A second hatch for the finish would draw one wall two ways.

The exported plan (`core/export/svg/svg-plan-exporter.ts`) draws no finish of any surface today,
and cladding does not change that. When the export gains finishes, cladding comes with them by
the same list.

### Sills and lintels on openings (#1651)

An opening gets a stone sill and lintel by default when the outdoor face that holds its center
draws a registered cladding whose `material` is `brick` or `stone`. The face is found the way
`exteriorWalls` assigns an opening to a run. What the face draws is the list above, so a brick
story cladding counts and a wall with its own clapboard on that story does not.

The setting on the opening has three states: absent, `none`, and `stone`. Absent means "follow
the cladding", so a plan from before the change opens unchanged and a window follows its wall
when the wall is re-clad. A choice in the opening inspector stores `none` or `stone` and holds
whatever the cladding is. Siding, stucco, and an image texture give no default. Sizes come from
the registry that #1651 adds and are not set here.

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

- The registry shape and the one lookup. An interior wall family is a third `Registry` of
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
  know what each side of each graph edge faces, so the join of step 1 under "The 3D view" should
  answer with the room as well as with "outdoors".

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

| Step | Issue                      | What it builds                                                                                                                                                  |
| ---- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | #1407                      | `outdoorFaces`, the outdoor sides of each graph edge, the `story-exterior` ref and the `exterior` region, and `surfaceDrawnAs` over a list.                     |
| 2    | new                        | The 3D view draws an outdoor face by the list: wall builder, reuse check, the strip between stories, and the gable fallback.                                    |
| 3    | #1408                      | The registry with its entries other than brick, the `plain` and `laps` motifs, `patternFamilyFor(surface)`, the Outside group for one wall, and the color rule. |
| 4    | #1410                      | The `bond` motif, the five brick entries, and the mortar color.                                                                                                 |
| 5    | #1409                      | The band on the plan.                                                                                                                                           |
| 6    | #1412                      | "Applies to" with the story, "Apply to every story", "Reset them", and the copy when a story is added.                                                          |
| 7    | #1411                      | Baselines of a clad building: a corner, a tee, two stories, a gable, and each motif kind.                                                                       |
| 8    | #1651, #1697, #1616, #1618 | Sills and lintels, the chimney family, the gable wall in the inspector, and the swatches. Each needs steps 1 to 4 at most.                                      |

Steps 2 and 3 can run side by side after step 1, and so can steps 4, 5, and 6 after step 3.

### Left for later

- Corner boards, a water table, and other trim of a sided wall. These are modeled parts with
  geometry of their own.
- A bond that turns a corner with closers.
- Claddings on porch piers, which need texture coordinates first.
- A cladding that is offset from the structural face, such as a rain screen. It would need an
  address of its own.
- Finishes on the exported plan.
- A suggested cladding from a construction profile, which waits for the command that applies a
  profile.
- Half-timbering and other claddings that are part pattern and part geometry.

### Sources

Read on 24 December 2026:

- Wikipedia, "Brickwork". The bond layouts quoted under "Three new motif kinds". Queen closers
  come "as the second brick, and the penultimate brick in heading courses". The leaves of a wall
  were historically held together by bricks laid across them. The article does not mention stack
  bond.
- Wikipedia, "Brick". The modular brick of the United States, "7+5⁄8 × 3+5⁄8 × 2+1⁄4 inches
  (194 × 92 × 57 mm)", and "with the standard 3⁄8 inch mortar joint, this gives the nominal
  dimensions of 8 x 4 x 2+2⁄3 inches"; "the length of a brick is twice its width plus the width
  of a mortar joint".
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
   (#364, geometry). Finishes apply to a feature's own surfaces and to the face regions around
   it.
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
