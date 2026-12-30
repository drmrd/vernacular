# Roofs and porches

Date: 2026-12-04
Status: accepted on 2026-12-04; the owner's rulings and the questions still open are in section 17
Issues: #86 (roofs), #1034 (derived roofs and attic floors), #79 (covered outdoor rooms), #1035
(roof planes drawn one by one), #790 (bay and bow windows)
Decision records: ADR-0245 (the model) and ADR-0246 (the beta scope)

## 1. Purpose

A plan in Vernacular has walls, openings, stairs, and furniture, and stops at the top of the wall.
ADR-0222 calls the missing roof a placeholder, ADR-0237 says "Floors, roofs, and ground come
later", and ADR-0196 keeps skylights waiting for roofs. An old house without its roof and its
porch does not look like the house, so the exterior view cannot yet show what an old-house owner
wants to see.

This document designs roofs, porches, and chimney stacks for the public beta. It covers the data
model, the schema change, the derived geometry, finishes, the plan drawing, the tools, and three
delivery slices.

### 1.1 The cases the design is checked against

The design is checked against these roof and porch cases:

- A cross gable that meets a hip roof, with valleys where the two bodies cross.
- A gable whose rectangular outline differs from the walls of a canted bay under it.
- A porch roof that stands on columns, with no wall outline under it.
- A wing roof whose plate height is lower than the plate height of the main roof.
- Chimney stacks that rise through a roof.

### 1.2 In scope

- Gable, hip, and shed roofs over a story, with pitch and overhang.
- Gable-end walls.
- Box gutters set into the top of a roof along its eaves (ADR-0291).
- A cross gable that meets a hip or gable roof, with valleys.
- A lower roof over a one-story wing, and a roof over a canted bay.
- A porch: deck, roof on columns, piers, steps, railing, and ceiling.
- Chimney stacks.
- Roof planes, gable-end walls, the porch floor, and the porch ceiling as surfaces that take
  finishes, with a stated UV rule for the coming `tiled-image` treatment.

### 1.3 Out of scope

Dormers, skylights, attic floors, knee walls, sloped ceilings, mansard and gambrel profiles,
conical and curved roofs, hung gutters and downspouts, the fall and outlets of a gutter, layered
roof assemblies (ADR-0237), roofs with a different pitch on each edge, fireplaces, the
walls of a bay window (#790), and roof planes drawn one by one (#1035).
Section 16 says how each can be added to this model later.

## 2. What exists today

- **Layers.** `core/` holds types, commands, and derivations and imports nothing from React or
  Three.js. `engine/` is the only Three.js importer. Every change goes through
  `dispatch(command)`.
- **Model.** `Project` holds `floors`, the floor-spanning `stairs`, and optional root fields such
  as `paint`. A `Floor` holds `elevation`, `defaultCeilingHeight`, walls, openings, dimensions,
  and furniture (`core/model/types.ts`). Rooms are derived from walls and are never stored.
- **Heights.** A wall is as high as its floor's `defaultCeilingHeight`
  (`core/scene/wall-height.ts`). The slab of the lowest floor is a 250 mm placeholder (ADR-0062),
  and the slab of a higher floor reaches down to the wall tops below it, or keeps the placeholder
  where that gap is under 50 mm (ADR-0295). Plan
  millimeters map to the Y-up world through `planToWorld` (`core/scene/plan-to-world.ts`), and
  each floor's group sits at its `elevation`.
- **Scene graph.** `assembleSceneGraph` (`core/scene/scene-graph-assembly.ts`) is the one place
  that lists the node kinds. Rooms carry `outerPolygon`, and `exteriorWalls`
  (`core/scene/exterior-walls.ts`) gives the exterior runs with outward normals (ADR-0218).
- **Finishes.** `Project.paint` maps `surfaceKey(SurfaceRef)` to a `SurfaceTreatment`
  (`core/model/paint.ts`). The ref kinds are `wall-face`, `floor`, and `ceiling`. The treatment
  kinds are `solid`, `pattern`, and `tiled-image` (ADR-0056, ADR-0130, ADR-0250). A texture
  asset carries a `tileSize` in millimeters (ADR-0219), and the ground plane already writes
  world-space UVs from it. A `pattern` treatment names a registry motif, which the 3D view draws
  as a repeating texture at the treatment's `scale`, the motif unit size in millimeters
  (ADR-0270).
- **Schema.** The format is at `schemaVersion` 18. Revision 1 added the `fit` field of a placed
  model and revision 2 the `tiled-image` finish, so the roofs take revision 3. An additive
  optional field increments the revision and needs no migration step (ADR-0178). The format specification
  reserves the names `roof` and `room.coveredOutdoor` in its section 6.5.
- **Commands.** A command is data with a `type`, `params`, and a `description`. The
  inverse is captured by a proxy that records only the root's top-level keys, so a handler
  reassigns `state.floors` or `state.paint` whole (`core/commands/inverse-capture.ts`).
- **Editor.** Stairs are the closest precedent for a new placed kind: a tool, a placement hook, a
  draw pass, and an inspector. The plan drawing context has no dashed lines. The Chimney chip in
  the tools panel is available, with a tool of its own (ADR-0275).
- **Refactor round.** The plan geometry kernel has landed (#687), and so has the first stage of the
  scene view object (#689): one scene view in `engine/scene-view/` builds the 3D scene for the live
  pane and the harness, and a new kind registers its builder in
  `engine/scene-view/builtin-builders.ts` (ADR-0258). Element kind descriptors (#688) have not
  landed. Until they do, a new kind is wired by hand in the plan passes, the tool lists, and the
  export.

## 3. The model in one page

Three new stored kinds, all optional fields:

| Kind    | Stored at           | What it is                                                                |
| ------- | ------------------- | ------------------------------------------------------------------------- |
| Roof    | `Floor.roofs?`      | A convex outline on the wall plate, each edge an eave, gable, or abutment |
| Porch   | `Floor.porches?`    | A deck outline with parameters for supports, railing, steps, and roof     |
| Chimney | `Project.chimneys?` | A plan rectangle that rises through the floors and past the roof          |

Nothing else is stored. Roof planes, ridges, hips, valleys, gable-end walls, soffits, columns,
piers, treads, and the chimney top are derived in `core/` each time, as rooms are derived from
walls.

The user authors roof bodies. A body is one simple roof over one convex outline. A complex roof
is several bodies that overlap, and the derivation works out where they meet. The cases of
section 1.1 need five: a main hip, a cross gable, a wing roof, a bay roof, and a porch roof, which
belongs to the porch.

## 4. Data model

### 4.1 Roof

```ts
/** How one edge of a roof outline meets the roof. */
export type RoofEdgeKind = 'eave' | 'gable' | 'abutting'

export interface RoofEdge {
  id: string
  /** Start corner in plan millimeters. The edge runs to the next edge's start. */
  start: Point
  kind: RoofEdgeKind
  /** The gutter set into the top of the roof along this edge. An eave only. Absent means none. */
  gutter?: BoxGutter
}

export type GutterLiner = 'copper' | 'terne' | 'lead' | 'epdm' | 'roofing-felt' | 'asphalt'

export interface BoxGutter {
  kind: 'box'
  /** Across the trough in millimeters, from the eave line in toward the plate line. */
  width: number
  /** From the eave line down to the trough's floor, in millimeters. */
  depth: number
  liner: GutterLiner
}

export interface Roof {
  id: string
  name?: string
  /** Closed convex loop on the plate line, counterclockwise, at least three edges. */
  outline: RoofEdge[]
  /** Rise over run. 0.5 is a rise of 6 in 12. */
  pitch: number
  /** Horizontal overhang past each eave edge, in millimeters. */
  overhang: number
  /** Horizontal overhang past each gable edge, in millimeters. */
  rakeOverhang: number
  /** Plate height above the host floor's finished floor. Absent means the floor's `defaultCeilingHeight`. */
  plateHeight?: number
  /** Level breaks to a shallower pitch above each eave plane: a mansard or a gambrel (ADR-0284). */
  profile?: RoofProfile
  extensions?: Extensions
}
```

`RoofProfile` and its rules are in `docs/specs/2026-12-18-mansard-and-gambrel-roofs.md`. On a
roof with a profile, `pitch` is the pitch of the lower planes.

A roof lives on the floor whose walls carry it. A main roof over an upper story is on that upper
floor, and the roof of a one-story wing is on the ground floor.

The edge kinds:

- `eave`: a roof plane rises from this edge. The plane overhangs by `overhang`.
- `gable`: no plane rises here. The roof ends in a vertical wall that fills the space between the
  plate and the roof, and the roof overhangs that wall by `rakeOverhang`.
- `abutting`: the roof stops against something taller, such as the wall of a higher block. There
  is no wall and no overhang.

The model stores no roof form. The form is read from the edges that are not abutting. A shed
roof has one eave. A gable roof has four edges and two eaves, on opposite edges. A hip roof has
an eave on every edge that is not abutting. Where two of these fit, shed comes before gable and
gable before hip, and any other set of kinds reads as mixed. A roof with four edges, two opposite
eaves, one gable, and an eave on an end that joins another roof (section 7.1) also reads as a gable
roof. The inspector offers the forms as
buttons that set the edge kinds, and it shows the form it reads from them. A form button never
changes an abutting edge, so a porch, a bay, or a lean-to keeps its edge against the house. A
form that the outline cannot take with its abutting edges is not offered. A roof that reads as a form
that is not offered shows "Mixed".

The outline lies on the plate line, which is the outer face of the exterior walls. The roof
surface passes through the plate line at the plate height. The roof thickness is a placeholder
from an accessor, `roofThickness()`, as the floor slab thickness is today. A layered roof
assembly (ADR-0237) replaces the accessor later without a change to this model.

A box gutter is a lined trough set into the top of the roof along an eave, behind the fascia. The
edge of the roof keeps its shape, so the gutter does not show from the ground: the soffit, the
fascia, and the eave ends are the same with a gutter as without one. Only an eave can have one.
Each edge stores its own, so a roof can have gutters on some eaves and none on others, and a new
roof has none. `width` is above 0 and at most 600 mm. `depth` is above 0 and less than
`roofThickness()` (200 mm today), which keeps the floor of the trough above the soffit. The trough
never reaches in past the plate line. On an eave whose overhang is narrower than the stored width,
the trough is as wide as the overhang and the stored width does not change. An eave with no fascia
has no trough, which is the case with an overhang of 0 and with a truncated eave (section 6.1).
ADR-0291 records these choices and their sources.

### 4.2 Porch

```ts
export type PorchEdgeKind = 'attached' | 'open'

export interface PorchEdge {
  id: string
  start: Point
  /** `attached` runs along the house. `open` faces the yard. */
  kind: PorchEdgeKind
  /** Overrides the roof edge kind. Absent: `attached` gives `abutting`, `open` gives `eave`. */
  roofEdge?: RoofEdgeKind
  /** The gutter set into the top of the porch roof along this edge. An open eave only. */
  gutter?: BoxGutter
}

export interface PorchSupports {
  shape: 'round' | 'square'
  /** Column diameter or side, in millimeters. */
  columnWidth: number
  /** Largest center-to-center spacing along an open edge. */
  maximumSpacing: number
  /** Height of the pier top above the deck. 0 means the column stands on the deck. */
  pierHeight: number
  pierWidth: number
}

export interface PorchSteps {
  id: string
  edgeId: string
  /** Millimeters from the edge start to the center of the flight. */
  position: number
  width: number
  treadDepth: number
  /** Registry id of what the flight is made of. Absent: wood (ADR-0302). */
  material?: string
  /** The low walls at both sides of the flight. Absent means none (ADR-0311). */
  cheekWalls?: PorchCheekWalls
}

export interface PorchCheekWalls {
  /** `sloped` goes down with the treads. `level` keeps its height out to the foot. */
  top: 'sloped' | 'level'
  /** Millimeters above the front edges of the treads, or above the top tread for a level wall. */
  height: number
  /** Millimeters across a wall, inside the width of the flight. */
  thickness: number
}

export type PorchWallTie = 'column' | 'ledger'

export interface PorchRoof {
  pitch: number
  overhang: number
}

export interface Porch {
  id: string
  name?: string
  /** Closed convex loop, counterclockwise. */
  outline: PorchEdge[]
  /** How far the deck surface sits below the host floor's finished floor. */
  deckDrop: number
  /** Id of a porch material. Absent means wood. */
  deckMaterial?: string
  /** Beam top and roof plate above the host floor's finished floor. Absent: its wall height. */
  plateHeight?: number
  /** How an open edge meets the house: a column at the wall or a ledger on it. Absent: `column`. */
  wallTie?: PorchWallTie
  /** Absent means no columns, piers, or beam. */
  supports?: PorchSupports
  /** Absent means no railing. */
  railing?: { height: number }
  steps: PorchSteps[]
  /** Absent means an open deck with no roof. The supports still stand without it. */
  roof?: PorchRoof
  extensions?: Extensions
}
```

A porch is one entity with parameters, as a stair is. The user does not place each column. The
deck, the piers, the columns, the beam, the railing, the treads, the roof, and the ceiling are
derived from these fields (section 8). A porch that wraps a corner is one porch whose outline has
inside corners, as `docs/specs/2026-12-18-l-shaped-and-wrap-around-porches.md` and ADR-0281 lay
out. When this document was accepted it was two porches that touch, which stays valid and is
still the way to model arms that differ in pitch or height.

ADR-0259 moves `plateHeight` from `PorchRoof` to `Porch`, adds `wallTie`, and lets the supports
stand with no roof, so a user can build the deck, then the columns and railing, and add the roof
in a later sitting.

An open edge whose roof edge kind is `eave` can store a box gutter, the same object that a roof
edge stores (section 4.1), so a porch can have a gutter along its front and none along its ends.
Where several open edges lie under one slope, they form one roof side, and the first edge,
counted counterclockwise, gives the side its gutter. A gutter on a later edge of the side is not
read. A gutter on an attached edge, a gable edge, or an abutting edge is read as absent, also on
an attached edge that stores the kind `eave`. A porch whose roof is turned off keeps its gutters,
and they show again when the roof comes back. A new porch has none (ADR-0307).

### 4.3 Chimney

```ts
export interface Chimney {
  id: string
  /** Plan center in millimeters. */
  position: Point
  width: number
  depth: number
  /** Rotation in radians about `position`, as on a stair. */
  rotation: number
  /**
   * The stack starts at this floor's finished floor, or at grade when that is lower and the stack
   * stands on the lowest floor or outside the house (section 8.2, ADR-0254, ADR-0329).
   */
  baseFloorId: string
  /** Height of the top above the highest roof surface the stack passes through. */
  heightAboveRoof: number
  extensions?: Extensions
}
```

Chimneys sit at the root of the project beside `stairs`, because a stack passes through several
floors.

### 4.4 Rules a handler enforces

The command handlers hold the rules (ADR-0179). A handler throws on a command that breaks one.

- An outline has at least three edges, no edge shorter than 1 mm, and is strictly convex: it
  goes around once, and no corner lies on the line through its two neighbors. A handler
  normalizes the winding to counterclockwise.
- A roof has at least one eave edge.
- Edge ids are unique within a roof, and a roof id is unique across all floors. No roof id or
  edge id contains a colon, which separates the parts of a paint key.
- `pitch` is above 0 and at most 5. Overhangs are from 0 to 2,000 mm. A plate height, when
  present, is above 0.
- Every outline corner and every footprint corner lies within 1,000,000 mm of the origin on each
  axis (ADR-0256).
- A porch outline follows the same outline rules as a roof, and a porch has at least one `open`
  edge. A porch id is unique across every porch and every roof on every floor, because the porch
  roof carries the porch id. Edge ids and steps ids are unique within a porch, and no porch id,
  edge id, or steps id contains a colon (ADR-0259).
- Every number of a porch is finite. `deckDrop` is 0 or more. In `supports`, `columnWidth`,
  `maximumSpacing`, and `pierWidth` are above 0, and `pierHeight` is 0 or more. A porch
  `plateHeight`, when present, is above 0, whether the porch has a roof or not. `railing.height`
  is above 0. The outline moved inward by half the pier width keeps every edge at least one pier
  width long, so a porch too small for its piers is refused. Every porch corner lies within the
  supported extent, with a roof or without one (ADR-0259).
- Porch steps name an `open` edge of the same porch and fit inside it. A flight's `width` and
  `treadDepth` are above 0, and two flights on one edge do not overlap. In `cheekWalls`, `height` is
  0 or more and `thickness` is above 0, whatever the material of the flight (ADR-0311).
- A command that adds a porch or sets its parameters refuses a pier top at or above the bottom of
  the beam. An outline edit that leaves a flight outside its edge, or on an edge that is no
  longer open, is refused too (ADR-0259).
- The gutters of a porch roof have the size limits of section 4.1. The gutter command of a porch
  also checks each gutter it is given while the roof is off. It refuses an empty set of sides, an
  id that is not the first edge of a roof side, and a gutter on a side that is not an eave. No
  rule refuses a porch whose edges under one slope store different gutters (ADR-0307).
- A chimney's base floor exists, its width and depth are above 0, and its height above the roof is
  not negative (ADR-0254).
- A floor cannot be removed while a chimney stack stands on it. The command fails with "Cannot
  remove this floor: a chimney stack stands on it. Move the stack to another floor or remove the
  stack first." (ADR-0254).

The Roof entry of the format specification (section 4.1) states the same roof rules for file
authors. A document with a roof that breaks one still opens, and the roof is kept as it is but
gives no geometry and no roof surface height. The roof id rule is not checked on read (format
specification, section 4.1).

## 5. Schema change

All three fields are optional and no existing field changes, so this is an additive change:
`schemaRevision` goes up and `schemaVersion` stays at 18. There is no migration step
(ADR-0178). A document without the fields reads as before. The schema for each new revision is
generated by `pnpm schema:generate` and published under
`schema/18/revision-<n>/vernacular.schema.json`.

Each slice bumps the revision when it adds its field:

| Slice | Field              | Revision          |
| ----- | ------------------ | ----------------- |
| 1     | `Floor.roofs`      | 2 to 3            |
| 2     | `Floor.porches`    | 4 to 5 (ADR-0259) |
| 3     | `Project.chimneys` | 3 to 4 (ADR-0254) |

Revisions 1 and 2 went to other lanes first, so slice 1 took revision 3. The owner assigns the
later numbers when the lanes are dispatched, as with ADR numbers. `Project.chimneys` takes
revision 4 (ADR-0254), and `Floor.porches` takes revision 5, with `plateHeight` and `wallTie` on
the porch (ADR-0259).

Later, `Roof.profile` takes revision 2 of schema version 19, again with no migration step
(ADR-0284), `RoofEdge.gutter` takes revision 6 (ADR-0291), and `PorchEdge.gutter` takes revision
13 (ADR-0307).

A build at an older revision opens a newer document tolerantly and keeps the fields it does not
know (format specification, section 6.4), so a roof survives a round trip through an older build.

Slice 1 also edits the format specification: section 6.5 stops reserving `roof` and defines
`floors[].roofs`. The reserved name `room.coveredOutdoor` stays reserved (section 17, question 8).
New paint keys need no schema change, because `paint` is a map with free keys.

The rule that a schema change comes with a migration applies to a breaking change. This one is
additive, and ADR-0178 gives additive changes the revision instead.

## 6. Derived roof geometry

All of this is pure code in `core/roof/`. Heights in this section are in millimeters above the
host floor's finished floor unless they say "world".

### 6.1 One body

Take a body with plate height `h0` (the stored `plateHeight`, or the floor's `defaultCeilingHeight`) and
pitch `p`. For each eave edge `i`, from corner `a` to corner `b`, let `n` be the unit normal
that points into the outline. The plane over that edge has the height

```
plane_i(point) = h0 + p * dot(point - a, n)
```

The roof surface is the lowest of the eave planes:

```
surface(point) = min over eave edges i of plane_i(point)
```

It is defined over the footprint, which is the intersection of the outset half-planes (ADR-0256).
The intersection starts from the square of the supported extent (1,000,000 mm each way from the
origin), so a roof entirely beyond it derives to an empty geometry and a roof across it is cut at
it. The command that adds or edits a roof refuses such a roof.
Each outline edge gives the half-plane to its left, moved outward by `overhang` at an eave edge,
by `rakeOverhang` at a gable edge, and by nothing at an abutting edge. The footprint is the convex
polygon those half-planes share, counterclockwise. It does not come from offsetting the polygon
edge by edge, which turns a segment backwards when an overhang passes the point where the
neighbor lines meet, and bevels a near-straight corner between two different overhangs. An
overhang therefore never passes a neighbor's outset line. An outline edge can have a shorter
footprint edge or none, and footprint corners do not match outline corners by index. Each
footprint edge lies on the outset line of one outline edge and takes that edge's kind. Corners
that lie within 0.1 mm of each other, and that no eave plane tells apart in height, count as one
corner.

The known limits are these. Where the outset lines of an eave's neighbors meet before its own outset line, the
eave is truncated: it gets a level soffit, closed at its sides, and no fascia (ADR-0323). At a
near-straight corner between two different overhangs, the larger overhang is trimmed, because the
footprint stays convex. Issue #1297 tracks the limits of the roof geometry. The supported extent is a
limit too: geometry is derived only inside the square of 1,000,000 mm around the origin.

For a convex outline this one rule gives every simple form:

- Four eave edges on a rectangle give a hip roof. The ridge is as long as the rectangle's length
  minus its width, at the height `h0 + p * width / 2`.
- Two opposite eave edges give a gable roof.
- One eave edge gives a shed roof.
- Three eave edges and one abutting edge give the hipped roof of a porch or a canted bay.

The face of plane `i` is the part of the footprint where plane `i` is the lowest. For each other
eave edge `j`, the points where `plane_i` is at most `plane_j` form a half-plane, because the
difference of two planes is linear. So a face is the footprint clipped by one half-plane for each
other eave edge, and it is a convex polygon. The only primitive needed is "clip a convex polygon
by a half-plane".

The eave of a body is boxed. The soffit is level, at the height
`h0 - p * overhang - roofThickness()`, and a fascia closes the gap between the soffit and the roof
surface. The box is closed at its sides too. A side of the soffit gets an upright face up to the roof
surface where it lies on the outset line of a gable or an abutting edge, or on the plate line beyond
the ends of the eave's own edge. A hip that two eaves share stays open inside the box (ADR-0323). The
rake overhang is a plain sheet with a sloped underside.

An eave with a box gutter has a trough cut into the top of that box. The trough runs between the
eave line and a back line, which lies the smaller of the gutter's `width` and the overhang in from
the eave line. Its floor is level, `depth` below the eave line height, `h0 - p * overhang`. The
front side of the trough stands on the eave line behind the fascia. The back side rises to the
roof surface on the back line, and the lower roof face of that eave stops there. So the back edge
of a trough is higher than its front edge by the pitch times the trough's width, and a full trough
spills over its front. The floor has no fall and no outlet. The derivation gives the trough as a
level floor, upright front and back sides, and end faces. An eave without a gutter derives what it
derived before.

Two troughs that meet at a hip with the same width and the same depth are one gutter, and no end
face stands between them: they meet in a miter. Everywhere else a trough is closed by an end face,
which rises from the floor to the roof surface. That is so at a rake, at an edge against a wall,
and at a hip whose other eave has no trough or a trough of another width or depth. Widths and
depths that differ by at most 0.001 mm are the same.

### 6.2 Several bodies

Each body is treated as a solid:

- inside its plate outline, everything below its roof surface, down to the ground;
- in the overhang band of each eave edge, the wedge between the level soffit and the roof
  surface;
- nothing under a rake overhang, with one exception: where two bodies have gable sides on one line
  that face one way, everything below the higher rake along that line (ADR-0281). A rake and a slope
  of another body in the same plane are one surface, and the slope keeps it.

A point of one body's roof plane is hidden when it lies inside the solid of another body. The
visible roof is each body's faces with the hidden parts removed. The same solids cut the soffits,
the fascias, and the eave ends. An eave end is cut along its bottom edge by the regions at the
height halfway up its lower upright side. A part on the side of such a region goes too when the
other body covers the full height of the end near both ends of that part, because that body then
closes the box there from outside or has replaced it. Where it covers only the lower part of the
end, as when a lower wing is flush with a gable wall, or where its roof slopes across the end below
the top edge, the cut leaves the end, because the box is open above the other body. After the cut, an
end gives up each part where a fascia or a return that another body keeps lies on it, facing the same
way. The rest of the end stays, so no spot is
closed by both (ADR-0323). The cut also leaves the end where
the other body has its own eave end on the same line, facing the same way, and the two share some
height without being the same face, as when two roofs with slightly different plates stop on one
rake line. Both ends stay there, because neither covers the whole opening alone. When two bodies
have the same eave end, as at an outer corner of an L-shaped porch, the one that comes first in the
pass order keeps it (ADR-0323).
The bodies of all floors and all porches go into the same pass, with their heights turned into
world heights first. The pass order is the floor order, then the stored order of the roofs of a
floor, then the porches of that floor.

For a face of body A with plane `q`, and another body B, the hidden part is the union of these
sets:

1. inside B's plate outline, where `q` is below B's surface;
2. for each eave edge of B, inside B's footprint and outside that edge's line, where `q` is
   below B's surface and at or above B's soffit;
3. for each gable edge of B on one line with a gable edge of A that faces the same way, inside B's
   footprint and outside that line, between the plate lines of B's eaves, where `q` is below B's
   surface.

"`q` is below B's surface" means `q` is below every eave plane of B, and each of those conditions
is a half-plane. "`q` is at or above the soffit" is a half-plane too. A surface of A that is parallel
to one of B's and within `LENGTH_TOLERANCE_MM` of it is one surface with it, and at each point one of
the two bodies keeps it (ADR-0281). Where one body is past one of its own gable lines and the other
is not, the other keeps it. Where both are or neither is, the body that comes first in the pass order
keeps it. The surface of A counts as below B's only where B keeps it. This puts all bodies at a point
in one order, so however many share a surface, they never all lose it.

B's outline and footprint are convex, and the gable lines cut the shared part of a set into convex
parts. So each set is a union of convex parts, and removing them from a convex piece leaves convex
pieces. The second primitive is "subtract a convex polygon from a convex polygon", which cuts along
each edge of the subtracted polygon in turn.

What this rule gives on the cases of section 1.1:

- **Cross gable on a hip roof.** The gable body overlaps the main body. Inside the gable's
  outline the main roof's front plane is hidden where it is below the gable's planes. Inside the
  main outline the gable's planes are hidden where they are below the main roof. The two sets
  meet along the valleys. If the gable's ridge is lower than the main ridge, it dies into the
  main plane.
- **Eaves at an inside corner.** Where the gable's eave meets the main eave, both overhangs
  cover the same small square. Rule 2 hides the lower one, so the valley runs out to the corner
  of the eaves.
- **Wing roof.** The wing's roof is far below the soffit of the main roof. Rule 2 does not hide
  it, so it runs under the main eave to the wall, where its abutting edge ends it.
- **Bay roof.** A trapezoid body with three eaves and one abutting edge gives the three facets.
- **Porch roof.** The same as the bay, with a low pitch. Where the porch roof stands above the eave
  of a roof of its own floor, its abutting edge runs on into that roof as far as it stands above it,
  so it dies into the roof along valleys. Under the eave it runs to the wall as a wing roof does
  (ADR-0279).

The trough of a box gutter replaces a strip of roof face, so it shows where that strip would
show. Its floor is cut by the regions that hide that face, not by what hides a surface at the
floor's own height: at an inside corner that would remove the floors of both bodies and leave a
hole. The sides and end faces are then read from the outer edges of the cut floor. An edge on the
eave line carries the front side, and an edge on the back line the back side. Every other edge is
a place where the floor stops, and it carries an end face, except where the floor of an equal
trough lies just past it. Two troughs are equal here when their floors are at one height in the
world and their widths are the same, whatever their liners and whichever roof they belong to. The
test goes span by span along the edge, and a span shorter than 1 mm carries no end face. It gives
these results:

- At an inside corner the valley divides the square where the two eaves overlap. Equal troughs run
  around the corner. Two that differ are each closed on the valley, and a trough on one body only
  is closed against the face of the other.
- Equal troughs run through where two bodies butt on one line.
- A trough that runs into a gable wall of another roof, or under its boxed eave, is closed where
  its floor is cut.

Where two bodies share a roof plane, the one that keeps the surface shows its gutter with it.
With a trough on one of them only, the place where it closes depends on which body keeps the
surface.

Three limits are known. A trough counts as solid when it hides the faces of another body, so a
face that dips into an open trough stays hidden there. Under the boxed eave of another roof, the
end face of a trough lies in the plane of that roof's fascia, and the two overlap in a triangle at
most one trough wide. Where two joined roofs with equal gutters meet at a step along the eave that
is smaller than the gutter width, the eave at the step is not finished in the 3D view: the face
that should close it can be missing, or a line can cross it.

### 6.3 Lines

Each edge of each visible piece gets a kind, which the plan drawing and the 3D trim use:

- `eave`, `rake`, or `abutment`, when the edge lies on the footprint boundary, and `abutment` too
  for an edge inside the footprint where a piece stops against the wall, the fascia, or the soffit
  of another body;
- `ridge`, for a convex crease whose two ends are level and where the surface falls away on both
  sides;
- `hip`, for a convex crease that is sloped;
- `break`, for a convex crease where the surface falls away on one side and rises or stays level
  on the other, as between the lower and the upper plane of a mansard or a gambrel, or at the edge
  of a mansard's deck (ADR-0284);
- `valley`, for a concave crease, where the surface rises on both sides or, as with a low-pitch
  porch roof against a steeper house plane, on one side only.

The kind is found by sampling the visible surface a small distance to each side of the edge.

A box gutter adds a line of its own kind, `gutter`, along the top of the back side of each
trough. A trough that stops at a hip, a rake, or a wall needs no other line, because the line
there already closes it.

A crease between two bodies belongs to the pair of planes that make it. Its extent is the union of
the crease parts that the visible pieces of both bodies trace between those two planes, so the
order of the bodies decides which body lists the crease and never how far it runs.

### 6.4 Gable-end walls

Along a gable edge the roof leaves a gap between the plate and the roof surface. The gable-end
wall fills it. Along the edge, with `s` the distance from the edge start:

```
top(s)    = surface of this body at the point
bottom(s) = the larger of h0 and the surface of any other body whose outline holds the point
```

The wall exists where `top` is above `bottom`. `top` is piecewise linear with a break at each
ridge, so the wall is a row of trapezoids. On a gable roof it is the usual triangle. On the high
side of a shed roof it is a strip. For the inner end of a cross gable, `bottom` is the main roof,
and no wall is left when the main roof is the higher one.

The wall is as thick as the exterior wall that lies under the edge, when one does, and as thick
as the default wall otherwise. The front of a box bay is such a wall (ADR-0329). It has an outside face and an inside face. The two heights above say
where along the edge the wall stands. Across its thickness the top follows the roof planes and the
bottom follows the plate or the other body, so on the high side of a shed roof the inside face is
lower than the outside face (ADR-0322). At a corner of two gable edges, both walls run to the
miter (ADR-0323). Where the faces cross farther out than the miter limit of the walls below, both
walls end square instead. They end where the center lines of the walls below join, as those walls
do, or at the corner of the outline where the walls below do not join.

### 6.5 The height query

`roofSurfaceHeightAt(point)` returns the world height of the highest body surface over a plan
point, or nothing when no body covers it. The chimney will use it once the scene assembly passes
it in. Until then the assembly passes a query that finds no roof (ADR-0254). Attic wall profiles,
sloped ceilings, and skylights will use it later, so it is the one place those features attach.

### 6.6 Scene graph

The roof, porch, and chimney nodes live at `SceneGraph.elements`, a map from kind id to nodes.
No field is added to `SceneNodeDerivations`. ADR-0257 is the record for this change. A roof node
holds, for each plane, the visible convex pieces as points with heights, its `SurfaceRef`, and its
texture frame (section 9.2). It also holds the gable-end walls, the soffit and fascia pieces, the
eave ends, the lines, the floors, sides, and end faces of the box gutters, the liner of each edge
that has a trough, and the `SurfaceRef` of the lining. An eave end (`RoofEaveEnd`, in
`core/roof/roof-eaves.ts`) is `{roofId, edgeId, kind: 'end' | 'return', corners}`. An `end` face
stands on the outset line of a gable or an abutting edge, and a `return` face stands on the plate
line past the ends of the wall (section 6.1). A flush rake gets no return. Node heights are relative to the host floor, as wall
heights are, so the engine places them in the floor's group. The derivation reads every floor's
roofs, porches, elevation, and wall height, so it is memoized on those inputs.

Derived coordinates are snapped to `DERIVED_COORDINATE_GRID_MM`, and pieces that
`isDegenerateFace` rejects are dropped.

The roof kind derives the roof node into the scene graph under `elements` (ADR-0255, ADR-0257).
The 3D view builds each roof and chimney from that node (`engine/scene/roof-builder.ts`,
`roof-trim-builder.ts`, `roof-gable-builder.ts`, and `chimney-builder.ts`). The plan drawing comes
later.

A chimney stack crosses several floors, so it has one node for each floor it crosses, and each
node's heights are relative to that floor (ADR-0254). The segments follow floor elevation order,
not the order of the floor list. Of the floors above the base floor that share one elevation,
only the first in the project's floor list gets a segment. A stack whose base floor is missing
gets no nodes, and the rest of the scene is derived as usual.

## 7. Roofs and walls

### 7.1 Why the roof does not follow the walls

Issue #1034 describes a roof "derived from the top-floor outer wall outline". This design stores
an authored outline instead. The reasons:

- A cross gable can sit over a canted bay. Its outline is a rectangle, and the walls under it
  are not. A roof derived from the wall outline could not make it.
- The porch roof stands on columns. There is no wall outline to derive from.
- A wing roof and a main roof have different plate heights. One outline cannot say that.
- Binding a roof edge to wall ids would repeat the identity problem that ADR-0203 had to solve
  for rooms: walls split and merge during editing, and the binding breaks.

The cost is that a roof does not move when its walls move. Two things reduce that cost.

**Cover this story.** One action builds the roof from the walls. It reads the floor's outer
outline from the room `outerPolygon`s and proposes bodies. In slice 1 it handles a convex
outline and makes one body. In slice 3 it handles outlines with right-angle corners: each maximal
rectangle of the outline becomes a hip body with every edge an eave, the larger rectangles first,
and the joined pass of section 6.2 finds the valleys where the bodies cross. The convex case keeps
its place first: when the room sides cover every side of the convex hull and the rooms fill the
hull, the story gets one hip body over the hull. The rooms fill the hull when what is left of it
after the convex parts of the rooms are taken out is no wider than `OUTLINE_TOLERANCE_MM` on
average. A ring of rooms around a courtyard fails that test, so it gets one body for each
rectangle (four for a square ring) and no roof over the court.

A room whose purpose is open to the sky (Courtyard, Light Well) is never roofed. Its clear polygon
is left out of the rectangles, so the story gets one body for each rectangle around it, and a room
of any other purpose inside a larger room is roofed over with it. A rectangle narrower than
`MINIMUM_COVER_STORY_SIDE_MM` that the wider rectangles do not cover refuses the story (ADR-0277).
A court on the edge of the story has garden walls that no covered room touches. Before that check,
the cover drops each rectangle whose own part, what the other kept rectangles leave of it, has no
area inside the outer polygon of a covered room. The house then gets its bodies, and the court and
its garden walls stay open whatever their thickness (ADR-0286). A story whose rooms are all open
has no rooms to cover.

A story gets bodies only when the rectangles form one connected group, where two rectangles join
when they overlap with an area above zero, and every side of the outline of their union, courtyard
sides included, is at least `MINIMUM_COVER_STORY_SIDE_MM` (300 mm, with `LENGTH_TOLERANCE_MM` of
slack) long. A step of 50 mm in a wall would otherwise give a sliver body, and a gap of 50 mm
between rooms a long trough. Any other story gets none, and so does a story where the roof rules
refuse any one body. A story with a slanted side gets none either. The result is one command, so
one undo step removes it.

When a story gets no bodies, the button says why (ADR-0274). A story where one of the bodies would
have the outline of a roof that already stands is refused with "This story already has a roof",
because a second cover would stack equal bodies on the first. A story whose roofs all have other
outlines, such as one drawn by hand over a bay, is covered. The other reasons are a story with no
rooms ("This story has no rooms to cover"), a slanted side ("This story has a slanted side. Draw
its roof by corners"), rooms that do not form one outline ("The rooms of this story do not form one
outline"), a side shorter than the minimum ("A side of this story is too short to roof"), and a
body the roof rules refuse ("No roof fits this story"). The starting pitch and overhang come from
the floor's period (section 13).

**Gable ends of a covered story.** The bodies of a covered story run through one another, so an end
of a wing lies in the far slope of the roof it crosses. A gable there would stand on that slope. The
Gable and Gambrel buttons therefore leave an end that joins another roof of the floor an eave
(ADR-0303). An end joins another roof when it lies within the outline of that roof and the opposite
end does not, it runs past the middle of that roof and at least half its own length deep, the plate
is not above that roof, and a gable there would show along more than a quarter of the end. The other
roofs are taken as hips for this, each with its own pitch and profile. A press on a Form button that
changes the pitch or the profile of a roof, as Gable does on a mansard, judges the gable ends of the
other roofs of the floor again in the same undo step. The order of the presses on two roofs then
does not matter. A press on one roof never turns the ridge of another. On another gable or gambrel
only the two ends of the ridge it has can change, and only an end that still has the kind the old
joins gave (ADR-0303, decision 6). The only gutter that a press on another roof removes is one on a
joined end that becomes a gable. The inspector of the pressed roof names each roof that the press
changed, in a status region under the Form buttons and "Turn ridge", until the next command or a
change of the selection. A roof that laps another by less than half the length of its end keeps both
gables, and so does a cross gable that stops short of the main ridge. The inner end of a cross gable
that the main roof hides can take the gable. When each of two roofs ends inside the other, as in an
L, the one with the larger outline is the main roof and gables both ends; of two equal ones it is
the first in the floor's list. The ridge of a wing follows from the outlines alone. When one side of
a pair runs into another roof, that side and the one opposite are the ends, whatever the pitch, the
profile or the plate of either roof. The joins say only whether such an end takes an eave or a
gable. Otherwise the closer pair of sides takes the eaves (ADR-0303, decision 1).

**Refit.** When an eave or gable edge no longer lies on the outer face of an exterior wall, within
`OUTLINE_TOLERANCE_MM`, the roof inspector says so and offers "Refit to walls", which moves the
outline edges back onto the wall faces in one command.

### 7.2 Walls under a roof

A wall rises to the floor's wall height, or ends just under the roof surface over it where that
surface is lower (ADR-0297). The surface is the drawn roofing of the roofs and porch roofs, and the
floor of a box gutter trough. A roof cuts the walls of its own story and of the stories below it,
never a wall of a story above. A wall that the roof ends against keeps its flat top, and so does a
wall with no roof over it. The top-floor ceiling stays flat.

The roof starts at the plate, so by default it meets the wall top. With a plate height below the
wall height the roof cuts the walls off below their full height, and the inspector says so: "The
plate height is below the wall height, so the roof cuts the walls off below their full height." A
wall whose top follows the roof on purpose, such as a knee wall or the wall of a room with a sloped
ceiling, needs the wall height profile, which is future work (section 16).

## 8. Derived porch and chimney geometry

### 8.1 Porch

All heights come from the host floor and the site grade (`resolveGradeElevation`).

- **Deck.** The outline polygon at the floor's finished floor minus `deckDrop`, with a
  placeholder thickness. Below the deck a plain apron closes the sides down to grade. On a porch
  with supports the apron stands a little behind the pier faces, and so does the edge of the deck
  when the piers rise above it (ADR-0259, update of 2026-12-23). Over another story there is no
  apron and the edge of the deck is the outline.
- **Columns.** One at each corner between two open edges, and one at the end of an open edge
  that meets an attached edge, set in half a pier width from the wall line, when `wallTie` is
  `column`. With `ledger`, no column stands at the wall end of an open edge that meets an
  attached edge. Each open edge is then divided into equal bays no wider than `maximumSpacing`.
  An edge with a flight of steps is split at the two sides of the flight first, so columns flank the steps. Columns are set in from the deck edge by
  half the pier width: the stations stand on the outline moved inward by half the pier width, and
  a flank station closer than one pier width to another station of its edge is dropped
  (ADR-0259).
- **Piers.** A square pier under each column, from grade to `pierHeight` above the deck. With a
  pier height of 0 the pier stops under the deck. Over another story a raised pier is a pedestal
  that stands on the deck, and a pier height of 0 gives no pier.
- **Over another story.** A porch builds its own story only. The house, or a porch drawn on the
  story below, carries it. A porch is over another story when a lower floor has more than half of
  its ceiling height above grade and the host floor lies at least three quarters of that ceiling
  height above it (ADR-0322). A porch over a basement
  that is mostly below ground therefore keeps its apron.
- **Beam.** A beam of placeholder depth along the open edges, with its top at the porch plate
  height. With `ledger` the beam and the railing run to the wall line, where the beam bears on a
  ledger.
- **What each field gives.** Columns, piers, and beam come from `supports` alone, so supports with
  no roof give an open frame with no ceiling. A porch with no supports has no columns, piers, or
  beam, with a roof or without one, and its railing stands on a line 50 mm inside the deck edge. A
  stoop is a deck with no supports (ADR-0259).
- **Roof.** A roof body with the porch outline as its plate outline, the stored pitch and
  overhang, the porch plate height, and edge kinds from the porch edges. It goes through the
  derivation of section 6 with every other body, and the porch id is its roof id. A roof with no
  supports still derives, as a door hood on brackets would.
- **Box gutters.** The roof edge of an open eave carries the gutter of the porch edge, and the
  trough is derived as on a house roof (sections 6.1 and 6.2), among the bodies of the porch and
  between the porch and the house roofs. A porch trough and a house trough of the same width at
  the same height run on as one. The scene node of the porch roof holds the trough floors, sides,
  and end faces of all its bodies, and two sides of a trough that lie end to end on one line are
  one side (ADR-0307).
- **Ceiling.** The outline polygon at the plate height, facing down, derived only when the porch
  has a roof. It leaves out the ground of a bay window whose walls reach that height. The deck leaves
  that ground out when its top is level with the finished floor (ADR-0329).
- **Railing.** Along each open edge between neighboring columns or piers, except across a flight
  of steps: a top rail at `railing.height`, a bottom rail, and square balusters at a derived
  spacing, merged into one mesh for each run.
- **Steps.** The rise is the deck height above grade at the edge. The number of risers is the
  rise divided by a largest riser of 190 mm, rounded up, and each riser is the rise divided by
  that number. The deck is the top tread, so the flight has one tread fewer than it has risers,
  each as deep as `treadDepth` and solid down to grade. The flight runs outward from the deck
  edge as a solid stepped block. When the deck is at or below grade there are no steps. In stone,
  each tread is a slab 75 mm thick over a solid base, with a nosing of 30 mm inside its
  `treadDepth`. A masonry or stone flight with `cheekWalls` has a low wall at each side, inside its
  `width` and never above the deck (ADR-0311).

The porch has a name and a derived area, shown in its inspector.

### 8.2 Chimney

The stack is a rectangular prism. The bottom is the base floor's finished floor. When the base
floor is the lowest floor, the bottom is the lower of that floor and grade, so a stack on a raised
first floor still reaches the ground and a stack on a basement floor starts in the basement
(ADR-0254). A stack that stands at least in part outside the house does the same when only basements
lie under its base floor (ADR-0329). The top is `heightAboveRoof` above the highest value of `roofSurfaceHeightAt` over the
four corners and the center, and the height runs to the top of the cap. With no roof over any of
those five points, the top is `heightAboveRoof` above the highest wall top in the building, which
is the largest `elevation + defaultCeilingHeight` of any floor (ADR-0254). Until the scene
assembly passes `roofSurfaceHeightAt` to the chimney derivation, every stack takes this no-roof
rule, even one that stands under a stored roof.

The cap is the top 75 mm of the stack. It overhangs the shaft by 40 mm on each side. A last
segment shorter than 75 mm is all cap, so the cap is the smaller of 75 mm and the segment height,
and a segment of zero height has no cap (ADR-0254). If the top would fall at or below the bottom,
the top equals the bottom: the plan still draws the stack and the 3D view builds no mesh.

A new stack is 610 mm wide, 610 mm deep, and 914 mm above the roof, the same for every period
until the period presets are checked against sources (ADR-0254).

The stack does not cut the roof. It passes through, and the roof plane behind it is hidden by
depth. On each floor it crosses, the stack cuts its footprint out of the rooms it overlaps: out of
the plan fill, the area, and the floor and ceiling in 3D. The room topology, the room keys, and the
wall-derived outlines on the room node stay as they are, and the room stays one room. The rule is
in `docs/specs/2026-12-18-cut-chimney-breast-from-room.md` (ADR-0285, which amends ADR-0254 here).

The exported plan draws each stack with the plan's wall poche fill and wall-ink outline, in its own
layer, and the stack's corners count toward the drawing bounds. The PNG and PDF exports draw from
the same SVG (ADR-0254).

## 9. Finishes

### 9.1 Surfaces

Finishes stay surface treatments in `Project.paint` (ADR-0237). `SurfaceRef` gains these kinds:

| Kind              | Fields                        | Key                                              |
| ----------------- | ----------------------------- | ------------------------------------------------ |
| `roof-plane`      | `roofId`, `edgeId?`, `tier?`  | `roof-plane:<roofId>[:<edgeId>[:upper-<tier>]]`  |
| `roof-deck`       | `roofId`                      | `roof-deck:<roofId>`                             |
| `gable-wall`      | `roofId`, `edgeId`, `side`    | `gable-wall:<roofId>:<edgeId>:<side>`            |
| `roof-trim`       | `roofId`                      | `roof-trim:<roofId>`                             |
| `roof-gutter`     | `roofId`                      | `roof-gutter:<roofId>`                           |
| `porch-floor`     | `porchId`                     | `porch-floor:<porchId>`                          |
| `porch-ceiling`   | `porchId`                     | `porch-ceiling:<porchId>`                        |
| `porch-roof`      | `porchId`, `edgeId?`, `tier?` | `porch-roof:<porchId>[:<edgeId>[:upper-<tier>]]` |
| `porch-roof-deck` | `porchId`                     | `porch-roof-deck:<porchId>`                      |
| `porch-gutter`    | `porchId`                     | `porch-gutter:<porchId>`                         |
| `porch-part`      | `porchId`, `part`, `stepsId?` | `porch-part:<porchId>:<part>[:<stepsId>]`        |
| `chimney`         | `chimneyId`                   | `chimney:<chimneyId>`                            |

`side` is `outside` or `inside`. `tier` counts the breaks below a plane of a roof with a profile,
so it is 1 for the upper plane of a mansard or a gambrel, and it needs an `edgeId`. `roof-deck` is
the level deck of a profile whose top pitch is 0 (ADR-0284). On a porch roof with a profile,
`tier` on a `porch-roof` and the `porch-roof-deck` kind work as `tier` on a `roof-plane` and
`roof-deck` do (ADR-0290). `part` is `columns`, `piers`, `steps`, `railing`, `trim`, or `base`, and a
`steps` part with a `stepsId` is one flight (ADR-0302).

Fallbacks, applied by the resolver:

- A roof plane with no treatment of its own takes the treatment of the whole roof (the key without
  an edge id). So the first click on a roof finishes every plane of it, and a click on a plane of
  the roof that is already selected targets that plane alone, so it can override the roof. The roof
  inspector's Finish section does the same through its "Applies to" list, and "Same as the roof"
  clears a plane's override (ADR-0271). An upper plane or a deck with no treatment of its own takes
  the whole roof's treatment too, not the treatment of the lower plane below it (ADR-0284).
- A plane of a porch roof falls back to the whole porch roof in the same way. A click on a porch
  targets the part it hits, and the roof is one of those parts: the first click on it targets the
  whole roof, and a click on a plane while the roof or one of its planes is the target picks that
  plane. The porch inspector's Finish section lists the parts under "Applies to" and the planes
  under "Roof plane" (ADR-0301).
- One flight of porch steps falls back to the steps of the porch, and the section lists the flights
  under "Flight". The base of a wood porch deck falls back to the trim of the porch. The base of a
  masonry or stone deck gets its neutral material (ADR-0302).
- The outside of a gable-end wall with no treatment takes the treatment of the exterior face of
  the wall under it, so the wall finish continues up the gable until the user picks another one.
- A gutter lining with no treatment shows the color of its liner on each eave. It does not take
  the treatment of the whole roof, because the roofing and the lining are different materials.
- Anything else with no treatment gets the neutral material of its role.

The lining of all the gutters of a roof is one surface. While the roof has a gutter, the Finish
section lists "Gutter lining" under "Applies to", and "Same as the liner" clears its finish. The
lining takes a color, and roofing patterns do not apply to it. A click follows the rule for
planes: the first click on a roof targets the whole roof, also when it lands in a trough, and a
click on the lining of a roof that is already selected targets the lining. The paint key stays
when the last gutter of the roof is removed, so a gutter added later shows the same finish. It is
removed with the roof.

The Finish section also lists each gable wall by its compass side, and "Trim", under "Applies to"
(ADR-0314). A gable wall has an outside, which takes claddings, and an inside, which takes interior
wall coverings. The trim takes a color. The first click on a gable wall or on the trim targets that
part, because the treatment of the whole roof does not reach either of them. The inside of a gable
wall and the trim stay neutral until they have a treatment of their own.

The lining of all the gutters of a porch is one surface too, `porch-gutter`, apart from the lining
of the house roof even where the two troughs run on as one. It follows the same rules: with no
treatment each trough shows its liner, roofing patterns do not apply, and the paint key goes with
the porch and not with its last gutter. The click rule above holds for a porch trough. The Finish
section of the porch lists "Gutter lining" under "Applies to" too (ADR-0301, ADR-0307).

Roofing materials get their own registry, as the finishes specification sets out for each surface
family: wood shingles, slate, and standing-seam metal to start, built as `pattern` entries with a
motif each (`courses` for shingles and slate, `seams` for metal), and as `tiled-image` entries
when that treatment lands for roofs. The roofing and floor registries share one lookup by pattern
id (ADR-0270).

A plane is addressed by its edge id, which is stored, so the key survives edits to the outline
and never depends on a derived index. When a roof, porch, or chimney is removed, the handler
also removes its paint keys, and undo restores both.

### 9.2 Texture frames and UVs

For `tiled-image`, a texel must keep its physical size on every surface and must not stretch on a
slope. Each derived surface carries a frame from `core/`: an origin and two unit axes that lie in
the surface. The engine writes

```
u = distance along the first axis  / tileSize.width
v = distance along the second axis / tileSize.height
```

with distances in millimeters measured on the surface, the way the ground plane already writes
its UVs. The engine writes them for every new mesh, whatever its treatment, so a later change of
treatment needs no rebuild of the geometry.

| Surface        | First axis                           | Second axis                                        |
| -------------- | ------------------------------------ | -------------------------------------------------- |
| Roof plane     | along the eave, from the plan origin | up the slope, from the plate line, in slope length |
| Gable-end wall | along the edge, from the plan origin | world height                                       |
| Porch floor    | out from the first attached edge     | along it, both from the plan origin                |
| Porch ceiling  | along the plan x axis                | along the plan y axis                              |
| Chimney        | around the stack, from one corner    | world height                                       |
| Steps, piers   | along the face                       | world height                                       |

Notes on these choices:

- The second axis of a roof plane is the slope length, which is the plan distance from the plate
  line times the square root of `1 + pitch * pitch`. Every plane of a body starts at the same
  plate height with the same pitch, so courses of slate meet at the hips and valleys of one body.
  An upper plane of a mansard or a gambrel uses its own pitch, and its origin sits one lower slope
  length below the break line, so courses run on across the break. A deck's frame lies level,
  along the roof's first eave edge and its inward normal (ADR-0284).
- The first axis is measured from the plan origin, so the texture stays in place when the
  outline is resized.
- The first axis of a pattern is the way its boards run, so the boards of a porch floor run out
  from the house (ADR-0301).
- A gable-end wall uses world height so that brick courses line up with the wall below. This
  holds only if wall faces use the same rule. The lane that builds `tiled-image` for walls and
  this design must agree on it; whichever lands second follows the first.
- A treatment-level rotation, such as deck boards that run the other way, belongs to the
  `tiled-image` design and is not decided here.

## 10. The plan view

A new view toggle, "Roof lines", joins the existing toggles (`editor/shell/view-toggles.tsx`).

- **On the floor that hosts a roof**, the footprint (the eave line) is drawn dashed, the
  convention for something above the cut. Ridges, hips, and valleys are drawn dashed and lighter,
  and so is the back edge of each box gutter, just inside the eave line.
- **With the Roof tool active**, the lines are solid, each outline edge shows its kind, and the
  corners show handles. The first slice of the tool builds none of the three (ADR-0274): the
  handles are #1552, and the solid lines and edge kinds are #1633. It shows the
  rectangle in progress as an outline in the DOM overlay and the candidate, the point where Enter
  sets the next corner, as a dot, and
  a refusal as a notice over the plan. Arming the tool turns "Roof lines" on, so a new roof is
  drawn and has a proxy. The lines turn on whenever the plan mounts with the tool armed, which
  includes coming back to the plan view from another view mode; a toggle off holds until then.
- **On the floor above a lower roof** (the wing and porch roofs seen from the second floor), the
  lower roof is drawn with its pieces and its gutter floors in the `surfaceFill` ink and its lines
  in the `outline` ink, with no dash, in the `belowRooms` layer, under the rooms and the walls of
  the floor above (ADR-0261, ADR-0303). The plan
  inks do not follow a finish, so the tint is the one the porch deck uses. The "Roof lines" toggle
  and the `roofLines` export option hide lower roofs with the other roof lines. The floor above is
  the floor with the
  lowest elevation strictly above the host floor, and the first in the floor list when several
  share that elevation, as for chimney segments (ADR-0254). A porch roof is drawn on the floor
  above in the same way, without its deck, columns, or steps.
- **Porch.** The deck outline with a tint from its finish (ADR-0301), columns as circles or squares, piers
  as squares, treads as lines with a direction arrow, the railing as a thin line, and the
  roof lines, drawn as a house roof's are, with the back edges of its box gutters.
- **Chimney.** A filled rectangle on every floor the stack crosses. The room fill stops at it
  (ADR-0285).

`PlanDrawingContext` gains `setLineDash`. The SVG exporter (`core/export/svg`) is a separate
path and gains the same kinds with `stroke-dasharray`; PNG and PDF follow from it. The deck fill
goes after the room fills, and the roof lines go above furniture and below dimensions.

## 11. The 3D view

- New element builders, registered in `engine/scene-view/builtin-builders.ts`. The one scene view
  in `engine/scene-view/` builds the scene for the live pane and the harness from that registry
  (ADR-0258). Each mesh carries `userData.entityId` and its `SurfaceRef`, so picking and
  painting work as on walls.
- New surface roles in `engine/materials/role-appearance.ts` for roofing, trim, masonry, and
  wood, each with a neutral default.
- A box gutter has one role for each liner, `gutterLining-<liner>`, in the liner's color from
  `core/registries/gutter-liners.ts`. The front and back sides and the end faces of a lining
  stand 1 mm inside the trough, so they do not fight with the fascia or a wall, and the edge
  overlay draws no line on the front side, which would show through the fascia. The gutters of a
  porch roof are built the same way (ADR-0307).
- Roofs, porches, and chimneys cast and receive shadows through `markShadowCasters`. The eave
  then shades the windows in the rendered view.
- `buildingTopWorld` takes the ridges and chimney tops into account, so the camera framing and
  the outside test stay right.
- **Seeing inside.** A roof hides the rooms from above, and the 3D view has shown the rooms from
  above until now. A view state "Show roof" (session state, not stored in the document)
  controls it. The level cut of ADR-0222 hides a roof above the cut, as it hides the floors
  above. The default is question 3 in section 17.
- A project without a roof renders as it does today, so no existing baseline changes.

## 12. Tools and commands

### 12.1 Tools

Note (2026-12-15): the refit notice and "Refit to walls" are open as #1591, and the kind of the
selected edge is open as #1592.

- **Roof.** Three ways in: "Cover this story", drawing a rectangle by two corners, and drawing a
  convex outline corner by corner. The corners snap to the outer faces of walls, and the "Shape"
  option picks the rectangle or the corners (ADR-0286). A selected roof shows corner and edge
  handles. The inspector has the form buttons (hip, mansard, gable, gambrel, shed), "Turn ridge",
  the "Against a wall" checkbox for each side, the kind of the selected edge, pitch, both overhangs,
  plate height, and the refit notice. A mansard or a gambrel roof also shows its break height and
  upper pitch (`docs/specs/2026-12-18-mansard-and-gambrel-roofs.md`, section 6).
  The form buttons and "Turn ridge" leave abutting edges as they are. The gable button puts the
  eaves on the opposite pair of edges that lie closer together, so the ridge runs the long way. When
  one edge runs into another roof, that edge and the one opposite it are the ends instead, whatever
  their distance. An end that joins another roof stays an eave, for "Gable", "Gambrel", and "Turn
  ridge" (section 7.1).
  The shed button puts the eave on the edge that faces away from the abutting edges, or on the
  longest edge when there are none. "Turn ridge" swaps the eaves and gables of a gable roof that has
  no abutting edge, moves the eave of a shed roof to the next edge that is not abutting, and leaves
  any other roof as it is.
  A corner of the rectangle snaps, while snapping is on, to the corners and sides of the outer
  polygons of the active floor's rooms, which are the outer faces of the walls. A corner wins
  over a side. The rectangle's sides run parallel and square to the side the first corner snapped
  to, else the side the second corner snapped to, else the plan axes. The first press sets a
  corner and the second places a hip roof with the period's pitch and overhang. The tool stays
  armed and the new roof is selected. A rectangle that gives no valid roof, or that existing roofs
  would hide entirely, is refused, and the first corner stays (ADR-0274). A second corner on the
  first one sets nothing. Without an active floor the tool shows "Choose a floor to draw a roof".
  With the "Corners" shape each press sets a corner, and a corner set on the first corner or on
  the last corner again closes the outline and places a hip roof with every edge an eave. An
  outline with fewer than three corners, one that turns inward, one that existing roofs would hide,
  and one the roof rules refuse are each refused with their own notice, and the corners stay.
  When the tool places a roof, each side that runs along a wall rising above the roof becomes
  abutting by itself, as long as one eave is left. Checking or unchecking a side under "Against a
  wall" overrides that in one undo step, and the only eave left cannot be checked. A canted bay
  roof is four corners, and its back side goes against the wall by itself
  (`docs/specs/2026-12-18-edge-courtyards-and-canted-bay-hips.md`).
- **Porch.** Draw a rectangle against the house. Edges that lie on a wall face become
  `attached`. The inspector has the deck drop, supports, railing, roof, and the list of steps.
  Steps are placed by clicking an open edge.
- **Chimney.** One press places a stack, as furniture and stairs are placed, and the tool stays
  armed. The stack has the default size (610 by 610 mm, 914 mm above the roof) and the active floor
  as its base floor, and it becomes the selection. Within the snap radius of a wall face on the
  active floor, inner or outer, the stack snaps flush against the face on the pointer's side and
  turns so its width runs along the wall; near a corner it snaps into the corner. Held Alt, or
  Alt+Enter from the keyboard, places it at the raw point. A stack that does not snap keeps the
  tool's rotation, 0 when the tool is armed. R turns that rotation to the next direction square to
  a wall of the room around the stack, and Shift+R steps the other way; the options strip has an angle
  field for a typed rotation. R and Shift+R turn a selected stack the same way. The inspector has
  the size, rotation, base floor, height above the roof, and a Finish section with the color
  picker. A ghost, the outline of the stack a press would place, follows the last input:
  the pointer, or the keyboard candidate once an arrow key has moved it. A press whose stack would
  cut into a stack that already stands is refused with "A chimney already stands there". Two stacks
  that stand on a shared floor may touch and may not overlap, and the commands that add, change, or
  move a stack enforce that. Stacks that share no floor may overlap in plan.
  The tool handles no Escape, so Escape returns to Select. The chip is in the Period group between
  Fireplace and Stairs, and it is available (ADR-0275, ADR-0288).

Each tool works from the keyboard as well (ADR-0115), each inspector field has a label, and each
new entity has a proxy in the accessible overlay so it can be selected without a pointer.
Stairs have no click selection or delete path today; these kinds need both, so slice 1 builds
them for roofs in a form the later kinds reuse.

### 12.2 Commands

Names follow the existing ones (`floor/place-opening`, `project/add-stair`, `paint/assign`).

| Command                                         | Notes                                                      |
| ----------------------------------------------- | ---------------------------------------------------------- |
| `floor/add-roofs`                               | One or more bodies; "Cover this story" sends them together |
| `floor/remove-roof`                             | Also removes the roof's paint keys                         |
| `floor/set-roof-outline`                        | One drag is one undo step; also used by "Refit to walls"   |
| `floor/set-roof-edge-kind`                      | The form buttons send one command for all edges            |
| `floor/set-roof-parameters`                     | Pitch, overhangs, plate height; one command per field edit |
| `floor/set-roof-edge-gutters`                   | Sets or removes the gutter of the named eave edges         |
| `floor/add-porch`, `floor/remove-porch`         | Removal clears paint keys                                  |
| `floor/set-porch-outline`                       | One drag is one undo step; can carry the fitted steps      |
| `floor/set-porch-parameters`                    | Deck drop, supports, railing, roof                         |
| `floor/set-porch-roof-gutters`                  | Sets or removes the gutter of the named roof sides         |
| `floor/set-porch-steps`                         | Replaces the list of steps                                 |
| `project/add-chimney`, `project/remove-chimney` | Removal clears paint keys                                  |
| `project/set-chimney`                           | Position, size, rotation, base floor, height               |

"Cover this story" computes its bodies in a pure function in `core/` before the command is
built, so the command holds the finished bodies with their ids and replays the same way every
time.

A command that turns an eave into a gable or an abutting edge drops the gutter of that edge in
the same step. The "Gutters" group of the roof inspector sends `floor/set-roof-edge-gutters`. Its
checkbox, "Box gutters on all eaves", adds a gutter to each eave that has none, or removes them
all. While all the gutters of a roof are equal, "Gutter width", "Gutter depth", and "Liner" edit
them together, and "By side" turns each eave on or off and edits it alone. A notice says when the
overhang narrows a trough or leaves the eaves with none.

The Roof group of the porch inspector has the same "Gutters" group after Overhang, while the porch
has a roof with an open eave. It sends `floor/set-porch-roof-gutters`, which takes a gutter or
`null` for the id of each roof side it changes. The id of a side is the id of its first edge, and
the command writes the gutter to every edge of the side, so the side keeps it when a later outline
edit makes another edge the first. "By side" has one row for each eave side. The outline command,
the roof form command, and the gutter command of a porch drop a gutter from every edge that is not
an open eave (ADR-0307).

### 12.3 Undo

A field edit is one command and one undo step. A drag is one undo step through a drag
transaction, as stair and furniture drags are. Handlers reassign `state.floors`,
`state.chimneys`, and `state.paint`
whole, because the inverse capture records only the root's top-level keys. A removal that also
clears paint writes two root keys in one command, and one undo restores both.

### 12.4 Notices

The model accepts shapes that are valid and still look wrong. The inspector of the selected
entity lists these. There is no project-wide list of problems today, and this design does not
add one.

- A roof edge that has left its wall (section 7.1).
- A plate height below the wall height.
- A gable-end wall that shows above a roof it should die into, which means the inner end of a
  cross gable reaches too far. A gable that shares its line and its facing with the gable of another
  body is one wall with it and gives no notice (ADR-0323).
  The notice names the wall by the compass side it faces (ADR-0269).
- A porch whose deck is at or below grade, with or without steps (ADR-0323).
- A chimney with no roof over it.

## 13. Period presets

A new roof or porch takes its starting values from the effective period of its floor
(`floor.periodOverride ?? project.period`), through a registry in `core/registries/`
(ADR-0006). A preset is a starting point. The user changes any value afterward, and the document
stores the values and never the preset id.

The values below are first guesses for the owner to check against period sources before they
ship. They are not claims about history.

| Period                   | Roof pitch | Eave overhang | Porch                                             |
| ------------------------ | ---------- | ------------- | ------------------------------------------------- |
| Colonial, Early Republic | 0.75       | 150 mm        | none by default                                   |
| Antebellum               | 0.5        | 300 mm        | square columns, low hip roof                      |
| Victorian, Edwardian     | 0.75       | 400 mm        | round columns on piers, hip roof at 0.25, railing |
| Interwar                 | 0.4        | 600 mm        | square columns on tall piers, gable or hip roof   |
| Postwar                  | 0.33       | 500 mm        | a stoop: a deck and steps, no supports, no roof   |
| Contemporary, Not set    | 0.5        | 300 mm        | square columns, shed roof                         |

The porch presets come with the Porch tool, not with the porch core (ADR-0259).

Note, 2026-12-25: "Not set" is the label of the period id `unknown`, which means that no period is
given. With nothing selected, the inspector has a "Project period" select and a "Floor period"
select, and those set the period that a new roof or porch reads (ADR-0304).

Note, 2026-12-23: no preset places steps. A new porch has none until the user adds a flight, so a
new postwar porch is a bare deck and becomes the stoop of the table with its first flight
(ADR-0293).

A box gutter takes its starting width, depth, and liner from a second registry,
`core/registries/box-gutter-presets.ts`, by the same effective period. A gutter added to a roof
that already has one copies the size that all its gutters share and the liner that they share,
and takes the preset for whatever they do not. The names and colors of the liners are in
`core/registries/gutter-liners.ts`. The presets are starting points for the owner to check, and
ADR-0291 gives the table and its sources.

Pitch is stored as rise over run. The pitch field shows a rise in 12 for imperial projects and
degrees for metric ones (question 4).

## 14. Slices

Slice 1 comes first. Slices 2 and 3 share only the single-body derivation of slice 1, so they can
run as parallel lanes after it. The `abutting` edge kind and the shed form land in slice 1,
because the porch roof needs both.

### 14.1 Slice 1: a roof over one story

About three pull requests: the model and the core derivation; the 3D and plan drawing; the tool.

The roof's scene graph fields arrive with the view wiring. Until then `deriveRoofGeometry` holds
the content of the roof node (ADR-0255).

Contents: `Floor.roofs` and the revision; the roof commands; the single-body derivation with
faces, lines, gable-end walls, soffit, and fascia; the scene nodes; the engine builder, registered
in `engine/scene-view/builtin-builders.ts` (ADR-0258), the roles, and the "Show roof" view state;
the plan lines, `setLineDash`, and the SVG export; the Roof tool with "Cover this story" for a
convex outline; the `roof-plane`, `gable-wall`, and `roof-trim` surfaces with frames and UVs; the
roofing registry and the period presets.

Acceptance:

1. On a rectangular story, "Cover this story" adds a hip roof in one undo step.
2. The form buttons turn it into a gable roof and a shed roof, and "Turn ridge" swaps the gable
   ends.
3. Pitch, overhang, rake overhang, and plate height change the roof in the plan and in 3D, and a
   field edit is one undo step.
4. A gable roof has two gable-end walls that close the gap to the roof.
5. A roof plane and a gable-end wall each take a solid and a pattern finish by a click in 3D, and
   a plane can override the roof. A roof takes them from its inspector too: "Applies to" picks the
   whole roof or one plane.
6. The plan shows the eave line dashed and the ridge and hips, and the toggle hides them. The SVG
   export shows the same.
7. The project saves at the new revision, opens again unchanged, and passes `pnpm schema:check`.
   A document from before the change opens with no roof and renders as before.
8. The roof casts a shadow, and "Show roof" hides and shows it.
9. The tool works from the keyboard.

### 14.2 Slice 2: the porch

About three pull requests: the model and derivation; the drawing in both views; the tool.

Contents: `Floor.porches` and the revision; the porch commands; the derivation of deck, columns,
piers, beam, railing, steps, roof body, and ceiling; the builders and plan symbols; the Porch
tool; the porch surfaces.

Acceptance:

1. A rectangle drawn along the front wall becomes a porch whose wall edge is attached, with a
   hipped roof on columns.
2. Column count follows the spacing, and columns flank the steps.
3. A pier height above 0 puts the columns on piers, and the railing spans between the piers.
4. The number of risers follows the deck height above the site grade.
5. The porch floor, the ceiling, the roof, and each part take finishes on their own.
6. The plan shows the deck, columns, piers, treads, railing, and the dashed roof lines.
7. Removing the porch and undoing restores the porch and its finishes.

### 14.3 Slice 3: cross gables, wings, and chimneys

About two pull requests: combining bodies; chimneys.

Contents: the hidden-part pass of section 6.2 with valleys; "Cover this story" for outlines with
right-angle corners, limited to one outline whose sides are at least 300 mm; lower roofs drawn on
the floor above; the gable-end notice of section 12.4, with its inspector row (#1557; the roof-edge and porch
notices wait); `Project.chimneys`, the revision, the chimney commands, derivation, drawing, and tool.

Acceptance:

1. A gable body drawn across the front of a hip roof gives two valleys and one gable-end wall,
   with no roof plane showing inside another. The inner end of
   the gable body is a gable edge whose wall has no piece, and it gives no wall.
2. A one-story wing gets a lower roof that runs under the main eave to the wall.
3. A trapezoid outline over a canted bay gives a roof with three facets.
   An authored trapezoid body meets this. "Cover this story" gives no body to a story with a
   slanted side.
4. A porch roof and a one-story roof on the same floor join where they cross.
5. A chimney rises through the floors and ends at its set height above the roof under it, and it
   follows the roof when the pitch changes.
6. The cases of section 1.1 can be built together in an invented test building, from end to
   end, and a scene harness fixture of that building has a committed baseline.

### 14.4 Test strategy

- **Unit tests in `core/`** for the two polygon primitives, the single-body faces, the lines, the
  gable-end walls, the porch part placement, and the chimney top, with worked numbers such as the
  ridge length and height of a hip roof.
- **Property tests** with logged seeds over random convex outlines and parameters: the faces of
  one body cover the footprint with no overlap; the surface is continuous across face edges; the
  visible pieces of several bodies match a point-by-point check against the solids of
  section 6.2; a translation or rotation of the input moves the output and changes nothing else.
- **Command tests** for each handler's rules, for undo and redo, for one undo step per edit or
  drag, and for the
  paint cleanup on removal.
- **Schema tests**: the drift check, a round trip, and a tolerant read of the new revision by the
  previous validators.
- **Engine tests** for the UV attributes against the frames, the surface refs on meshes, and the
  shadow flags.
- **Visual tests**: stories for the inspectors and the plan symbols, and scene harness fixtures
  with baselines in `e2e/tests/scene-visual-regression.spec.ts` for a hip roof, a gable roof, a
  porch, and the invented test building.
- **Journeys**: one for each tool, added to `e2e/journey-coverage.json`, which the journey gate
  requires for a new tool.

## 15. Risks

- **Three kinds before the descriptors.** Each new kind is wired by hand in several places
  until element kind descriptors land (#688), and #86 is marked as waiting for them. The core
  model and derivation do not depend on the descriptors and can start now. The wiring in the
  engine and the editor is the part that would be redone (question 10).
- **Numerical edge cases.** Planes that meet at one point, bodies whose edges are collinear, and
  very small faces all occur in ordinary roofs. The derivation uses the shared tolerances and the
  derived coordinate grid, and the property tests aim at these cases.
- **The roof hides the plan.** If the default is wrong, a user who adds a roof loses sight of the
  rooms. The view state and the level cut cover this, and question 3 asks for the default.
- **Drift between roof and walls.** An authored outline can go stale. The notice and the refit
  action are the answer, and they must be easy to see.
- **Convex bodies only.** An L-shaped outline needs two bodies. "Cover this story" makes them,
  but a user who draws by hand must know to draw two.
- **Baseline cost.** New scene fixtures add screenshot baselines on each platform. Old fixtures
  have no roof and do not change.
- **Agreement on wall UVs.** Courses line up between a wall and its gable only if both use world
  height (section 9.2).
- **Daylight.** The rendered shadows include the roof at once. The plan-space daylight field of
  ADR-0196 does not know about eaves, so the two can disagree near a deep overhang until the
  field is taught (question 7).

## 16. Later work this model leaves room for

- **Attic rooms, knee walls, sloped ceilings.** A wall height profile (the reserved
  `wall.heightProfile`) and a room ceiling that read `roofSurfaceHeightAt`.
- **Dormers.** A small roof body with a host roof; the body rules already combine it.
- **Skylights.** An opening hosted by a roof plane, addressed by the plane's edge id.
- **Mansard and gambrel.** A profile on the roof that gives each eave two planes. The lowest
  plane rule and the clipping stay the same. Designed in
  `docs/specs/2026-12-18-mansard-and-gambrel-roofs.md` (ADR-0284).
- **Different pitch on each edge.** An optional `pitch` on `RoofEdge`; the face formula already
  allows it.
- **More of the box gutter.** Outlets with a fall toward them, for house roofs and porch roofs
  together. `depth` is the depth at the high end of the floor, so a saved gutter keeps its meaning.
  After those: a finish for one trough, hung gutters and downspouts as further kinds of gutter, a
  stepped junction between troughs of different sizes, a gutter on part of an edge, and gutters
  behind a parapet, in a valley, or at the break of a mansard.
- **Roof assemblies.** A layered assembly as in ADR-0237 replaces `roofThickness()`.
- **Roof planes drawn one by one** (#1035). A separate stored kind for cases the bodies cannot
  make.
- **Turned columns, brackets, and other porch detail.** Element types for the supports and
  railing, in place of the two shapes.
- **Fireplaces.** A fireplace that names a chimney as its flue.

## 17. Owner rulings and open questions

The owner ruled on five of the questions on 2026-12-04 and on question 6 when the chimney work
began. ADR-0246 records the scope change that follows from the first five. On 2026-12-07 the
owner ruled on question 8 and on the open decisions of the porch core plan, and ADR-0259 records
those rulings. On 2026-12-15 the owner ruled on the six open questions of the joined roof bodies
plan, and ADR-0267 records those rulings.

### 17.1 Rulings

- **Question 1: Authored bodies or a roof bound to the walls?** Authored bodies. A roof is a stored convex
  outline, with "Cover this story" and "Refit to walls" in the editor (section 7.1, ADR-0245).
- **Question 2: Attic floors in the beta?** No. Attic floors, knee walls, and sloped ceilings come after the
  beta, in #1278.
- **Question 5: Mansard and gambrel.** After the beta, in #1279.
- **Question 9: Milestones.** Slice 1 and the roof parts of slice 3 (cross gables, wing roofs, and the bay
  roof) are carried by #1034. Slice 2, the porch, is carried by #79, which moves to the public
  beta. Chimney stacks, the rest of slice 3, are carried by #1275 in the public beta.
- **Question 10: Wait for the descriptors?** The core model and derivation start now. The wiring in the 3D
  view and the editor waits for the element kind descriptors (#688) and the scene view object
  (#689).
- **Question 8: Porches and area.** The porch entity, with its own name and area, left out of the
  floor area, settles #79 for the beta. `room.coveredOutdoor` stays reserved (ADR-0259).
- **Question 6: Chimneys and rooms.** The beta default drew the stack over the rooms with no area
  taken (ADR-0254). It is replaced: the stack cuts its footprint out of each room it overlaps, on
  every floor it crosses, and the room stays one room (#1562, #1563, ADR-0285).
- **Joined roof bodies: six questions of the plan.** The owner accepted all six on 2026-12-15
  (ADR-0267). The same solids that hide planes hide soffits, fascias, and eave ends. Of two bodies
  that share a surface, the one first in the pass order keeps it. A crease is a `valley` when it is
  concave and a `ridge` or `hip` when it is convex, and a step against another body is an
  `abutment`. "Cover this story" on a right-angle outline makes one hip body with all-eave edges for
  each maximal rectangle, and the spec keeps this form in place of the main body with abutting lobes
  (section 7.1). A lower roof is drawn on the floor above with the `surfaceFill` ink. Only the
  gable-end notice of section 12.4 lands now, with its inspector row (#1557). Two other notices are already built: the plate height below the wall
  height and the chimney with no roof over it. The roof edge that has left its wall (#1591) still waits.
- **A porch roof above the eave.** The body of a porch roof whose surface stands above the eave of a roof
  of its floor runs its abutting edge on into that roof, and the joined pass cuts it along valleys
  (section 6.2, ADR-0279).

### 17.2 Still open

Each question below is open. Until the owner rules, the build follows the default given.

- **Question 3: The default for "Show roof".** Shown always, hidden in the view from above, or shown only
  from a low camera? Default: shown, and hidden while a floor view or a level cut is active.
- **Question 4: How pitch is shown.** A rise in 12 for imperial and degrees for metric, or a choice in the
  settings? Default: a rise in 12 for imperial projects and degrees for metric ones
  (section 13).
- **Question 7: Eave shading in the daylight field.** Should the plan-space field learn about roofs in the
  beta, or is the rendered shadow enough? Default: the rendered shadow is enough for the beta,
  and the field learns about eaves later (section 15).
- **Question 11: Preset values.** The table in section 13 needs a check against period sources. Who does it,
  and from which sources? Default: the table stands as written, and every preset value stays
  editable after it is applied, until the check is done.
