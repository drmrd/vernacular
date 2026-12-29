# Porch views: the plan symbol, the 3D porch, and the Porch tool

Date: 2026-12-11
Status: proposed; the owner ruled on the seven decisions of section 12 on 2026-12-11
Issues: #79 (porches), which stays open until the last pull request of the plan lands. The work
uses the element kind descriptors (#688) and the scene view object (#689). It leaves finishes to
#1615 (ADR-0301). The choice of deck and step materials came later, with #1334, and stone steps
with cheek walls came with #1653 (ADR-0311).
Decision records: ADR-0260 (the porch is one element kind and its node carries its roof), written
with this document. It builds on ADR-0245, ADR-0246, ADR-0257, ADR-0258, and ADR-0259.
Revised 2026-12-18 for the Porch tool (#1515): ADR-0287 (the tool, the starting flight, and "Add
steps") and ADR-0289 (handles that an element editor defines) explain the edits to sections 3.3,
3.5, 8, 9.2, and decisions 4 and 5. Revised 2026-12-22 for the steps preview (#1714): ADR-0293
(the flight that follows the pointer and the keyboard path) and ADR-0292 (placing from the 3D
pane) explain the edits to sections 8 and 9.4. Revised 2026-12-23: ADR-0293 also explains what an
armed placement does while a measure is typed (section 8). After the owner's browser check of that
day it also explains why a new porch has no steps (section 9.2 and decision 4), and the sentences,
the legend, and the visible flight names (sections 3.4 and 8). Revised 2026-12-28: ADR-0333 explains
why steps keep clear of the bays, walls, and chimneys of the house (sections 3.4, 8, and 9.4).
Revised 2026-12-29: ADR-0302 and ADR-0328 explain the text for a material that the build does not
know, and ADR-0333 the message when the house runs into steps (section 3.4).

## 1. Purpose

A document can hold a porch today. The five porch commands edit it with undo, and `core/porch/`
derives its deck, aprons, columns, piers, beams, railing, steps, ceiling, and roof. Nothing draws
it, and no tool makes one, so the only document with a porch is one written outside the editor.

This document says how a porch reaches the user: the symbol in the plan, the porch in the 3D
view, the inspector, and the Porch tool. It is slice 11 of the element descriptor design
(`docs/specs/2026-12-07-element-descriptors-and-scene-view.md`, sections 9.3 and 14.3), and it
finishes slice 2 of the roofs and porches design
(`docs/specs/2026-12-04-roofs-and-porches.md`, section 14.2). The implementation plan is
`docs/plans/2026-12-11-porch-views.md`.

The porch is the first kind written entirely against the descriptors. It gets no assembly path
of its own. It is one core kind, one engine builder, and one editor entry, each added to a
registration list.

## 2. What exists and what this adds

| Piece                                                       | State                                   |
| ----------------------------------------------------------- | --------------------------------------- |
| `Floor.porches`, the porch rules, the five commands         | landed (ADR-0259)                       |
| `derivePorchGeometry`, `porchRoof`, `porchArea`             | landed (ADR-0259)                       |
| The porch surface references (`porch-floor` and the rest)   | landed; the finishes are in ADR-0301    |
| Element kinds, the element reference, `SceneGraph.elements` | landed with the roof and chimney kinds  |
| The scene view and the builder registry                     | element plan, pull request 3, not built |
| The roof builder, the three new roles, "Show roof"          | element plan, pull request 4, not built |
| Plan primitives, selection, shared commands, editor entries | element slices 5 to 9, outlined only    |
| The porch kind, builder, plan symbol, inspector, and tool   | this document                           |

## 3. What the user sees

### 3.1 In the 3D view

A porch stands against the house on its host floor:

- The deck is a slab at the deck drop below the floor. Where the deck sits above the ground, an
  apron closes each open side down to the grade.
- Columns stand on the open edges at the spacing the porch gives, round or square. With a pier
  height above 0, each column stands on a pier and the railing runs between the piers.
- A beam runs along each open edge on top of the columns.
- The railing has a top rail, a bottom rail, and balusters. It stops at each flight of steps.
- Each flight is a set of solid steps from the deck down to the grade. The number of risers
  follows the height of the deck above the grade.
- With a roof, a flat ceiling sits at the plate height and the roof body rises from it: planes,
  soffits, fascias, and gable ends, drawn by the same code that draws a house roof.

Every part casts and receives shadows, and the edge overlay applies to it as it does to walls.
A click on any part selects the porch (once selection by element reference has landed). The
camera framing counts the top of the porch.

A part with no finish draws in a neutral color. The top of a wood deck and a wood flight are a
gray-brown, the piers take the masonry color, the roof takes the roofing color, and every other
part takes the trim color (section 5.1).

The deck and each flight of steps are made of wood, masonry, or stone, in any combination (#1334,
ADR-0302). A stoop is a deck with no supports, so its material is the material of its deck. A deck
or a flight that names no material is wood. A flight does not follow its deck: a change to one
leaves the other as it is. A new flight starts in the material of the deck. The top and the base of
a masonry deck and every masonry flight take the masonry color, where the base is the sides of the
deck, its underside, and the aprons. A stone deck, its base, and every stone flight take a light
warm gray in the same way. A finish on a part shows in place of the neutral color and stays when the
material changes.

A stone flight has a shape of its own (#1653, ADR-0311). Each tread is a slab 75 mm thick over a
solid base, and the slab reaches 30 mm past the riser under it. The front edges of the slabs stand
where the front edges of wood treads would, so a change of material does not change the ground that
a flight covers.

A masonry or stone flight can have cheek walls: a low solid wall at each side, down to the grade.
They are off until the user turns them on. A sloped wall goes down with the treads, and a level wall
keeps its height out to the foot. No wall stands above the deck. The walls take their room from
inside the width of the flight, at most a quarter of it each, and the treads run between them. They
take the color or the finish of the flight.

With "Show roof" off, and in the one-floor view, the roof and the ceiling of a porch hide with
the house roofs. The deck, the supports, the railing, and the steps stay (section 5.4).

A porch roof and the main roof can pass through each other where they overlap. The pass that
hides one inside the other belongs to slice 3 of the roofs design and is not part of this work.

### 3.2 In the plan

The symbol follows section 10 of the roofs and porches spec:

- the deck outline, with a light fill, so the deck reads as a surface and not as bare ground;
- each column as a circle or a square, drawn as a cut element, because the plan's cut plane
  passes through it. A round column is a polygon of 16 sides until the plan can draw arcs;
- each pier that rises above the deck as a square outline around its column;
- each tread as an outline, so a flight reads as a row of tread lines, with one arrow along its
  middle that points up to the deck;
- on a stone flight, a dashed line for the face of each riser, which the slab above it hides;
- each cheek wall as an outline at the side of its flight;
- each railing run as a thin line;
- the roof lines, drawn as a house roof's lines are, which the "Roof lines" toggle shows and
  hides with those of house roofs.

The same symbol goes into the SVG export, because both drawers read the same primitives.

### 3.3 The Porch tool

The tools panel gains a Porch tool. The user draws a rectangle by two corners against the house.
The corners snap to the outer faces of walls, as the Roof tool's corners do. Each edge of the
rectangle that lies on a wall face becomes an attached edge, and the others are open. The new
porch takes its starting values from the effective period of the floor (section 9.2), is
selected as soon as it exists, and is one undo step. The live region says "Porch placed", and the
tool stays armed for the next porch.

The tool's chip sits in the Draw section, after Roof. The Roof tool and the Porch tool share one
two-corner input (ADR-0287).

The tool refuses a rectangle with no width or no depth, or one the porch rules refuse, with "No
porch fits that rectangle". It cuts a rectangle that reaches into the house at the outer wall faces,
and refuses it with "A porch cannot stand inside the house" where the cut leaves no single
right-angled outline (section 8.1 of the spec for L-shaped and wrap-around porches). After a refusal
nothing is added, and the first corner and the refused outline stay. A second corner on the first
one sets nothing and says nothing. Without an active floor the tool shows "Choose a floor to draw a
porch".

The tool draws only rectangles. Its corners go to one core function that takes any list of
corners (section 9.2) and gives an L-shaped or wrap-around porch for a rectangle across a corner of
the house.

The tool works from the keyboard (ADR-0115): the arrow keys move the corner candidate, the
activation key sets a corner, and the cancel key drops a half-drawn rectangle. A pointer move and a
press move the candidate too. ADR-0274 states the rule, which the Roof tool follows as well. The
porch has a proxy in the accessible overlay, so it can be selected without a pointer.

### 3.4 The inspector

A selected porch shows:

- the deck drop;
- the plate height, with a control that returns it to the wall height of the floor;
- the wall tie (a column at the wall, or a ledger on it);
- the deck material, a select that lists the porch materials;
- the supports: on or off, round or square, column width, largest spacing, pier height, pier
  width;
- the railing: on or off, and its height;
- the roof: on or off, its form, pitch (the lower pitch when the roof has a profile), break height
  and upper pitch when it has one, and overhang. A mansard has a profile, and so does a mixed roof
  that kept it after a side was set to gable. The pitch fields read as the roof inspector's do;
- the list of steps, each with its position along its edge, its width, its tread depth, and its
  material, a "Remove" button on each flight, and an "Add steps" button (section 8);
- on a masonry or stone flight, the cheek walls: on or off, their top (Sloped or Level), their
  height, and their thickness;
- the porch area, read only;
- the Finish section, with a list of the parts the porch draws, for the roof a list of its planes,
  and for the steps a list of the flights when there is more than one or one has been picked or
  finished (ADR-0301).

The two material fields are "Deck material" and, on each flight, "Material". A choice is one undo
step. A file can hold a material that the build does not know. The select then shows it after the
known ones, as "Unknown (made-up)" for a stored `made-up`, over the hint "Drawn as wood", and the
file keeps it until the user chooses another (ADR-0302, ADR-0328).

Cheek walls start sloped, 200 mm high and 200 mm thick. The height is measured from the front edges
of the treads, which for a level wall means from the top tread. A stored size can be larger than
what is drawn. The field then says "A level wall stands no higher than the deck" or "Each wall takes
at most a quarter of the width of the steps". A wood flight keeps the walls it stores, but it draws
none and shows no fields for them (ADR-0311).

Every field has a label. A value the porch rules refuse leaves the porch as it was, and the
field shows the rule's message, as the length fields do today. A checkbox, a choice, or a button
has no field, so the inspector shows the message in an alert that the next accepted change clears.

A part that is turned on starts with fixed values until the presets of the Porch tool choose them
by period. The supports are square, 150 mm wide, at most 2400 mm apart, with a pier height of 0
and a pier width of 300 mm. The railing is 900 mm high. The roof has a pitch of 0.2 and an
overhang of 300 mm. Turning a part off drops its values, and undo brings them back. Each flight
is named by the compass side its edge faces, as "South steps", and flights that share a side are
numbered in outline order and then by position: "South steps 1" and "South steps 2" (ADR-0276,
which applies ADR-0269). The name shows as text over the fields of the flight (ADR-0293).

The inspector also carries the notice of section 12.4 of the roofs and porches spec, for a porch
whose deck is at or below the grade. It stands with the deck fields, whether or not the porch has
steps: "The deck is at or below the ground, so the ground hides it. Lower the ground level in the
Site settings." For a porch with steps it ends with "The steps have no risers." (ADR-0323).

A position, a size, or cheek walls that would bring a flight into a bay window, a wall of the house,
or a chimney move the flight to the nearest free position on its edge. The Position field shows that
position, and a sentence under the fields says "Moved to the nearest place clear of a bay window."
When the edge has no free position the field shows the refusal: "The steps would run into a bay
window, and this edge has no other place for them". No later change of the house or of the porch
outline moves steps. If they then run into something, the sentence under their fields is "These steps
run into a bay window. Move or remove them." The edit that brings the two together also gives a short
message at once, wherever the user is working: "The porch steps now run into a bay window."
(ADR-0333).

### 3.5 Moving and resizing

A selected porch with a right-angled outline shows a handle at each corner and at the middle of each
edge. A convex porch that is not a rectangle has none. An edge handle moves its edge in or out. A
corner handle moves the two edges that meet at it. The corners stay square, and the handle snaps to
wall faces as the tool's corners do. A dragged edge handle also snaps to the line of a parallel side
of the porch within the snap radius (ADR-0289). The porch editor defines the handles, and one plan hook that
serves any element kind draws them and runs the drag (ADR-0289). A selected roof gets its handles
the same way (#1552).

A handle does not put the porch inside the house. A drag or an arrow key whose result overlaps a room
as 3.3 describes is refused with the same sentence, "A porch cannot stand inside the house", and the
porch keeps the last outline that held. A porch that already stands inside the house may change as
long as the overlap does not get larger (ADR-0289).

The handles work from the keyboard. While the porch is selected, the accessible overlay has a
button for each handle, such as "Northeast corner of Porch 1". An arrow key moves a focused
handle 100 mm, and Shift with an arrow moves it 1000 mm. When the rules refuse that step, an edge
handle goes on to the next line of a parallel side past it that they allow. Then the live region says the size of
the porch in the units of the project, for example "Porch 6.00 m by 2.50 m". The buttons stand in
one application element, "Handles of Porch 1", so that a screen reader passes the arrow keys to
them, and each says what the arrow keys do.

The roof of a porch has no outline and no handles of its own. Its plate outline is the porch
outline, so it is resized with the porch and reaches past it by the overhang.

A porch is moved as any other element is (section 7).

After a move or a resize the edges are marked again: an edge that now lies on a wall face is
attached, and the others are open (9.1). An edge that holds a flight is treated differently in
the two cases. A move keeps it open, so a move never drops steps. A resize that brings it onto a
wall face attaches it and drops the flight (9.3). A resize that leaves the edge on the line it had
keeps it open with its flight, even where a wall face lies on that line.

## 4. The porch kind in the scene graph

### 4.1 One kind, one node for each porch

`porchKind` is an `ElementKind` with the id `porch`. Its deriver gives one node for each porch
that passes `checkedPorch`, in floor order and then in the order of `floor.porches`. A porch the
rules reject gives no node.

```ts
export interface PorchSceneNode extends ElementSceneNode, Omit<PorchGeometry, 'roof'> {
  /** `porch:<porchId>` */
  id: string
  kind: 'porch'
  name?: string
  /** One reference for each part that takes a finish. */
  surfaces: PorchSurfaces
  /** Unit direction that square columns and piers are turned to. */
  axis: Point
  /** The roof of the porch as a roof node. Absent for a porch with no roof. */
  roof?: RoofSceneNode
  /** Highest point above the floor's finished floor, in millimeters. */
  top: number
  /** Highest point of the deck, railing, and beams, with the roof left out, in millimeters. */
  partsTop: number
}

export interface PorchSurfaces {
  floor: SurfaceRef // porch-floor:<id>
  ceiling: SurfaceRef // porch-ceiling:<id>
  columns: SurfaceRef // porch-part:<id>:columns
  piers: SurfaceRef // porch-part:<id>:piers
  steps: SurfaceRef // porch-part:<id>:steps
  railing: SurfaceRef // porch-part:<id>:railing
  trim: SurfaceRef // porch-part:<id>:trim (beam, soffit, fascia, gable end)
  base: SurfaceRef // porch-part:<id>:base (apron, deck sides, deck underside)
}
```

One flight of the steps has the reference `porch-part:<id>:steps:<stepsId>`, which the builder makes
from the id of the flight (ADR-0302).

The node's `element` is `{ kind: 'porch', id: porchId }`, so `elementKey(node.element)` equals
the node id. Heights on the node are above the host floor's finished floor, as
`derivePorchGeometry` gives them, and the floor group places them in the world.

The parts (`deck`, `aprons`, `columns`, `piers`, `beams`, `railings`, `flights`, `ceiling`,
`levels`, `area`) are the fields of `PorchGeometry` unchanged. The node adds what a view needs and
the geometry does not have: the element reference, the surface references, the axis, the roof as a
node, the top, and the top with the roof left out (`partsTop`). The axis is the direction of the
first attached edge, or of the first edge when none is attached.

### 4.2 The roof rides on the porch node

`node.roof` is a `RoofSceneNode` value. It is what `roofSceneNode(porchRoof(porch), floor)`
gives, with the references of a porch:

- each lower plane takes `porch-roof:<porchId>:<edgeId>` and falls back to `porch-roof:<porchId>`;
- on a porch roof with a profile, an upper plane takes `porch-roof:<porchId>:<edgeId>:upper-<tier>`
  and the deck takes `porch-roof-deck:<porchId>`, and both fall back to `porch-roof:<porchId>`
  (ADR-0290);
- the soffits, the fascias, and both faces of each gable end take `porch-part:<porchId>:trim`
  (ADR-0259);
- its `element` is the porch.

The roof node is not listed under the roof kind. A porch is one element (ADR-0245): one
selection, one label, one inspector, one entry in the overlay. The 3D builder and the plan symbol
read `node.roof` and hand it to the code that serves house roofs. ADR-0260 records this and the
alternative it rejects.

A porch gable end does not follow a house wall. The roof node is derived without the floor's
walls, so the gable end is 114 mm thick and centered on its roof edge. This keeps wall edits out
of what the porch node depends on.

### 4.3 Memoization

The deriver reads the project only: the porch, the host floor's id, elevation, and
`defaultCeilingHeight`, and the grade from `resolveGradeElevation(project.site)`. It keeps one
entry for each porch id. While those inputs are the same, it returns the same node object, and
while every node is the same it returns the same array. A wall edit, a paint edit, or an edit to
another porch rebuilds nothing.

### 4.4 Registration

The kind is exported from `core/` when it is written, and it joins `BUILTIN_ELEMENT_KINDS` in the
same commit that adds its builder to `BUILTIN_ELEMENT_BUILDERS`. Before that commit a document
with a porch derives no porch node, as today. The registration test of the element plan fails
for a core kind with no builder, and a registered kind with no builder would make the scene
report geometry that nothing draws (ADR-0260).

## 5. The 3D builder

### 5.1 One per-node builder

`porchBuilder` is `perNodeBuilder({ kind: 'porch', build, top })`. `build` returns one group for the
porch, and the helper sets `userData.element` on it. An unchanged node object keeps its group, and a
changed porch rebuilds only its own group. `top` is `node.top`. The builder also gives
`uncoveredTop`, which is `node.partsTop`.

Each part has its own pure build function in `engine/scene/`, so each stays small and has its
own tests:

| Function             | Builds                                  | Role and reference                                   |
| -------------------- | --------------------------------------- | ---------------------------------------------------- |
| `buildPorchDeck`     | the deck slab and the aprons            | top: by material, `floor`; rest: by material, `base` |
| `buildPorchSupports` | columns, piers, and beams               | trim, `columns`; masonry, `piers`; trim              |
| `buildPorchRailing`  | rails and balusters, one mesh for a run | trim, `railing`                                      |
| `buildPorchSteps`    | the steps of each flight                | by material, `steps` for each flight                 |
| `buildPorchCover`    | the ceiling and the roof                | trim, `ceiling`; the roof functions                  |

`buildPorchCover` calls `buildRoofPlanes`, `buildGableWalls`, and `buildRoofTrim` of the element
plan with `node.roof`. No roof file changes.

`decking` is a fourth neutral role beside the roofing, trim, and masonry roles of the element
plan (decision 2). It is a gray-brown, `0x9a8f80`, which is a first color that the owner may
change.

The build functions of the deck and the steps read their roles from two tables keyed by material
in `engine/scene/porch-material-roles.ts` (ADR-0302). The compiler rejects a material that has no
row.

| Material | Top of the deck, and a flight (`PORCH_MATERIAL_ROLES`) | Base of the deck (`PORCH_BASE_ROLES`) |
| -------- | ------------------------------------------------------ | ------------------------------------- |
| wood     | `decking`                                              | `trim`                                |
| masonry  | `masonry`                                              | `masonry`                             |
| stone    | `stone`                                                | `stone`                               |

The derived deck and each derived flight carry the material they resolve to, and an absent or
unknown id resolves to wood. The base is a part with a finish of its own. On a wood deck, a base
with no finish takes the finish of the trim. On a masonry or stone deck it does not. Each flight
has a surface of its own under the surface of the steps, and a flight with no finish takes the
finish of the steps.

### 5.2 Rules the parts follow

- Every mesh that takes a finish carries `userData.surface`. A pick on a column gives the
  `columns` reference, a pick on the deck top gives the `floor` reference, and a pick on an apron
  gives the `base` reference.
- A part with no height builds no mesh: a column clipped to nothing by a tall pier, a pier of
  height 0, an apron on a deck at the grade.
- A round column is a cylinder with a fixed number of sides. A square column and a pier are
  boxes turned to the axis of the porch.
- The deck is two meshes, so its top face can take the floor finish while its sides and
  underside take the finish of the base. An apron is an upright sheet that faces out, as a fascia
  is.
- Steps are solid. Each tread is a block from the bottom of the flight to the top of the tread, or in
  stone a slab over a block that is set back by the nosing. `flightBlocks` in
  `core/porch/porch-flight-blocks.ts` gives the blocks, and the ghost of a new flight draws the same
  ones (ADR-0311).
- The rails and balusters of one railing run share one mesh, and so do the treads and the cheek
  walls of one flight. A long railing then costs one draw call, where a mesh for each baluster
  would cost dozens.
- Flat faces take plan texture coordinates and upright faces take wall-face coordinates, both
  anchored to the world, so an image finish tiles without stretching. The deck top is turned so
  that the boards of a pattern run out from the first attached edge (ADR-0301).
- The sizes that the geometry does not carry (the rail section, the height of the bottom rail)
  are named constants in `core/porch/porch-dimensions.ts`, beside the placeholder sizes already
  there. The plan symbol and the 3D parts read the same constants.

### 5.3 Shadows, the overlay, and the top

The scene view applies shadows and the edge overlay to the porch group, as it does for every
kind. The builder calls neither. The building top counts `node.top` through `KindBuild.top`, so
the camera frames a porch roof that stands higher than the walls of a low wing. In the one-floor
view, with the cover hidden, the framing and the building top read `uncoveredTop` instead.

### 5.4 The roof cover and "Show roof"

The builder contract gains one tag, `ROOF_COVER` (decision 1). A builder sets it on an object
that covers the building from above. While "Show roof" is off, and in the one-floor view, the
scene view detaches every tagged object, and it attaches them again when roofs show. The view
does not name the roof kind. In the one-floor view a hidden cover counts toward neither the scene
framing nor the building top. In the whole-building view it still counts, so the toggle does not
move the camera there. A builder that tags a cover must give `uncoveredTop`, the top with every
tagged object left out; a kind with no cover leaves it out and its `top` stands.

The roof builder tags the group of each roof. The porch builder tags its cover group, which
holds the ceiling and the roof. A hidden cover keeps its meshes and materials, so showing it
again builds nothing. A pick straight down through a hidden porch roof lands on the deck.

## 6. The plan symbol

`porchKind.planPrimitives(node, context)` returns polygons and polylines. The canvas drawer and
the SVG writer draw them without knowing the kind.

| Part        | Primitive                                              | Layer           | Ink                   |
| ----------- | ------------------------------------------------------ | --------------- | --------------------- |
| Deck        | polygon on the deck outline                            | below the walls | outline, surface fill |
| Pier        | polygon, a square of the pier width, if above the deck | below the walls | outline               |
| Column      | polygon: a square, or 16 sides for a round column      | at the walls    | cut fill              |
| Railing run | polyline from end to end                               | below the walls | outline               |
| Tread       | polygon on the corners of the tread, with no fill      | below the walls | outline               |
| Riser       | polyline on the face of a riser under a stone slab     | below the walls | hidden line           |
| Cheek wall  | polygon on the footprint of the wall, with no fill     | below the walls | outline               |
| Flight      | polyline along the middle, arrowhead at the deck end   | below the walls | outline               |
| Roof lines  | `roofPlanPrimitives(node.roof, context)`               | above the walls | hidden line, lighter  |

The roof lines are the primitives a house roof draws: the eave, the rakes, and the abutments in
the hidden-line ink, and the ridge and the hips in the lighter one, all dashed. They carry the mark
that the "Roof lines" toggle filters (ADR-0303), so they follow that toggle with no code of its own. A pier
that ends under the deck is hidden by it and gives no primitive.

The owner ruled on three details (decision 3):

- **The deck is filled.** The fill is a new ink, the surface fill. An ink names a purpose, and
  each output resolves it against its own palette, so the new ink needs an entry in every
  palette: the plan canvas in each theme, and the SVG export. In each palette the color lies
  between the room fill and the cut fill of a wall, so a deck reads apart from a room and is
  never taken for a cut element. The treads carry no fill. On the plan canvas a deck with a finish
  takes a tint from it (ADR-0301), and a deck with none keeps the surface fill.
- **The arrow of a flight points up,** from the ground to the deck, as the arrow of the stair
  symbol runs up its flight.
- **A round column is a regular polygon of 16 sides** until the plan drawing model (#690)
  brings arcs.

The symbol draws on the porch's host floor only. Whether the roof of a porch on the floor below
shows in the plan of the floor above follows what the roof kind does for a house roof, and it is
added when a second kind needs it.

## 7. Selection, removal, and moving

The porch brings the fields of element slices 6 and 7:

- `bounds` is the box around the deck outline, the flights, and the roof lines.
- `hitTest` accepts a point inside the deck outline, a tread, or a cheek wall, within the tolerance.
- `hitPriority` puts a porch above a room and below furniture and openings, so a chair on the
  porch is picked before the porch.
- `label` is the porch's `name`, or "Porch" with its number on the floor.
- `remove` removes the porch and its paint entries, as `floor/remove-porch` does, so one undo
  restores the porch and its finishes.
- `translate` moves every corner of the outline by the delta. Steps keep their place, because a
  flight's position is a distance along its edge. A moved porch can leave its wall or reach
  another one, so `translate` then marks the edges again by the rule of 9.1 (decision 7). An
  edge that holds a flight stays open whatever it now lies on, so a move never drops steps. If the
  rules would refuse the newly marked porch, for example because every edge now lies on a wall
  face and a porch needs one open edge, the moved porch keeps the kinds it had, so a move never
  fails (ADR-0276).

Copy, paste, mirror, and rotation come with slice 13 of the element design, for every kind at
once.

## 8. The editor entry

`porchEditor` is the porch's `ElementEditor`: its `Inspector` is the section of 3.4, and its
`tool` is the Porch tool of 3.3. Both sit in the porch's own folder under `editor/elements/`.

The inspector sends `floor/set-porch-parameters` for a field edit, which is one command and one
undo step. A field edit of a flight sends `floor/set-porch-steps` with the whole
list. "Add steps" and "Remove" send `floor/add-porch-steps` and `floor/remove-porch-steps`, which
carry one flight and one flight id. Each press is one undo step
(ADR-0276).

"Add steps" is a button in the steps list (decision 6). Pressing it arms one placement. The
placement is a second tool of the porch, with no chip in the tools panel, that the porch editor
registers beside the Porch tool (ADR-0287). While it is armed, the plan marks the free open edges of
the selected porch, and a see-through flight of steps follows the pointer (ADR-0293). Within the
snap radius plus the run of a new flight of an open edge with room, the flight snaps to that edge
and shows whole, from the deck edge down to the ground. Elsewhere it floats at the pointer. A click
while it is snapped adds exactly that flight, moved into the nearest free stretch when the edge
already holds one (9.4). The live region says "Steps added", the Select tool returns, and the porch
stays selected. A click while the flight floats adds nothing, says "Place steps on an open edge of
the selected porch", and leaves the placement armed. The cancel key ends it in every view, except in
a field, where it takes back the typed value. One press adds one flight: a second press that arrives
before the Select tool returns adds nothing and says nothing (ADR-0293).

When the porch changes while the placement is armed, for example by a measure typed in the
inspector, the flight stays where it stands and is drawn again over the changed porch, and nothing is
spoken. A change of the ground level does the same. In the 3D-only view, a placement that found no
room shows its start, and says so, once a change makes room. The measure and the added flight are
two undo steps (ADR-0293).

The flight keeps clear of the bays, walls, and chimneys of the house (ADR-0333). Where one of them is
in the way, the flight snaps to the nearest free position on the edge. An edge with no free position
has no mark, and a click there gives the refusal of section 3.4 in place of "Place steps on an open
edge of the selected porch". The arrow keys say the same sentence. If a change of the house leaves no
open edge with room while the placement is armed, the flight and the marks go, and a click or an
arrow key says "No open edge has room for steps beside a bay window".

From the keyboard, Enter or Space on the button arms the placement with the flight snapped at the
starting place, the middle of the longest free stretch of any open edge. The arrow keys move it
100 mm per press, each press says where it stands, and Enter adds it. While no flight is on show,
because the pointer has left the plan, Enter shows it first and the next Enter adds it (ADR-0293).

The 3D pane shows the same flight in both camera modes. In walk mode it places the flight too
(ADR-0292). A click on the pane captures the pointer, as it does with no tool. While the pointer is
captured the mouse turns the head, W, A, S, and D walk, and the flight sits where the dot at the
center of the view aims: snapped to an open edge in reach, or floating. A click adds a snapped
flight, as a click on the plan does. Escape frees the pointer and leaves the placement armed, and
the cancel key then ends it. With the orbit camera the 3D pane only shows the flight. In the 3D-only
view the placement stays armed: arming there, or switching there while armed, puts the flight at the
starting place, and the live region speaks a sentence that names the keys. The sentence is not
visible. The legend of the pane names the steps in every view: "Click to aim steps" and then "Click
to place steps" in walk mode, and "Walk to place steps" with the orbit camera. A switch back to a
view with the plan keeps the flight where it stood. In the 3D-only view the arrow keys follow the
camera, so Up moves the flight away from the viewer (ADR-0293). They work together with W, A, S, and
D, which walk. The button never adds a flight at a place of its own choosing. When no open edge has
room for a flight, the button is unavailable and says why. If the house is the reason, it names what
is in the way: "No open edge has room for steps beside a bay window".

The entry also gives a selected porch the handles of 3.5 (decision 5) through the handles field of
its element editor (ADR-0289). Each step of a drag sends one command with the outline, its edges
marked again (9.1), and the steps fitted to it from the porch as it stood when the drag began
(9.3). The drag runs in a drag transaction, so the whole drag is one undo step.

## 9. What core gains for the tool

Core gains four pure functions, so that the tool and the inspector hold no geometry rule.

### 9.1 Attached edges

`withAttachedEdges(edges, walls)` takes the edges of an outline, each with its id and start corner,
and returns them with each edge marked `attached` or `open`. An edge is attached when it lies on a
face line of a straight wall of the host floor, within the join distance, and overlaps the wall
along its length. A face line lies half of `effectiveWallThickness` from the center line of the
wall, so a wall with a construction profile attaches at the thickness of its assembly. A rectangle
drawn away from every wall has four open edges and is a free-standing deck, which the model allows.

Only a wall attaches an edge. An edge that lies on the edge of another porch stays open
(section 11.1).

### 9.2 The starting porch

`startingPorch({ id, corners, walls, period })` returns the `Porch` that the tool adds. It marks
the edges (9.1), takes the supports, railing, roof, and deck drop from the porch preset of the
period, and sets the roof edge kinds for the preset's roof form with `edgeKindsForForm`, the
function the roof form buttons use. The presets live in `core/registries/porch-presets.ts`, beside
the roof presets, and the document stores the values and never the preset id. Decision 4 holds
the values. They are first guesses, and the owner took them as such.

`corners` is a list of any length, not four, so the input of an L-shaped or wrap-around porch can
use the same function. The porch has no steps. The user adds each flight with "Add steps" (section 8).

Note, 2026-12-23: until this date a new porch had one flight, on the longest open edge that shares
no corner with an attached edge (ADR-0287). The owner ruled that a porch must not start with steps
(ADR-0293).

`porchPlacement(project, floorId, corners)` wraps `startingPorch` for the tool. It reads the
floor's walls, rooms, and effective period, and it returns the porch or the reason none fits: no
floor, no porch fits, or inside the house (section 3.3).

### 9.3 Steps that follow an outline edit

The handlers refuse an outline that leaves a flight outside its edge or on an edge that is no
longer open (ADR-0259). `stepsFittedTo(porch, outline)` returns the steps list that the new
outline accepts. An editor that changes an outline sends one `floor/set-porch-outline` that
carries the outline and this list. The handler checks the porch as a whole, so neither the outline
nor the steps need to be valid alone, and one undo restores both. Two commands cannot do this,
because each order fails a check (ADR-0260).

- A flight keeps its place in plan. Its center is carried onto the line of the new edge.
- A flight that no longer fits moves the least distance, flush with the nearer end of the edge.
  A flight wider than its edge takes the edge length and is centered.
- A flight whose edge is gone, now attached, or `LENGTH_TOLERANCE_MM` long or shorter is dropped.
- A flight whose edge is new to the outline keeps its stored position.
- Flights on one edge are then pushed forward in order of position, so none starts before the one
  ahead ends, and slid back from the end of the edge. While the first flight still passes the
  start of the edge, the last flight on that edge is dropped.

Positions are measured along the outline wound counterclockwise. The function winds the stored
porch and the new outline itself, so a caller must not wind the steps again, for example through
`porchWithOutline`.

### 9.4 A new flight

`withNewPorchSteps(porch, at)` returns the steps list with one more flight. The place `at`, an
edge and a position along it, is required: the flight is centered there and moved into the nearest
gap between the flights already on the edge. The flight is 1200 mm wide, or as wide as a shorter
edge allows. The function returns nothing when the edge is unknown or attached, or when no gap
holds the flight. With a context that carries the solids of the house, the flight also keeps clear of
those, here and in the functions below (ADR-0333). `startingFlightPlace(porch)` gives the place where a keyboard placement starts,
the middle of the longest free stretch of any open edge, and nothing when no open edge has room,
which is when the button is unavailable.

`flightCandidate(porch, aim, context)` gives what the placement shows for an aim: a flight snapped
to the open edge within the aim's snap radius plus the run of a new flight, or the flight of the
nearest open edge with room, floating with its foot at the aim. The plan pointer, the keyboard, and
the center of the view of the 3D pane in walk mode each make an aim, and a placement adds the flight
of the candidate that is shown (ADR-0293). When a rule refuses that flight, the placement adds
nothing. The tool shows the rule's sentence as its notice and in the live region, and stays armed
with the flight where it was.

## 10. Tests and baselines

- **Core.** Unit tests for the node, the roof node's references, the memoization, the plan
  primitives, the hit fields, `remove` and `translate`, and the four functions of section 9.
- **Engine.** For each build function: the vertices against the node, the role and the
  reference each mesh asks the material provider for, `userData.surface`, and the texture
  coordinates. For the registered builder: reuse of an unchanged node, shadow flags, the top,
  and resource counts that return to their first value after a porch is added and removed.
- **Registration.** The element plan's test already fails when a core kind has no builder. A
  cross-layer test builds a project with a porch through the scene view and checks where the
  porch group sits, that a wall edit rebuilds no porch, and that a project with no porch builds
  the same scene as before.
- **Stories.** One for the inspector in each state (no supports, supports on piers, the notice),
  and one for the plan symbol.
- **Palettes.** For each output, a test that its palette holds the surface fill and that the
  color differs from the room fill and from the cut fill. On the plan canvas the test runs for
  each theme.
- **Scene harness.** Each fixture below has a baseline named `scene-<fixture>-webgl.png`, for macOS
  and for Linux:
  - `porch`: round columns on piers, a railing, steps, and a hip roof.
  - `porch-stoop`: a deck and steps, with no supports and no roof.
  - `porch-mixed-materials`: the stoop with a masonry deck, a masonry flight, and a wood flight.
  - `porch-stone-steps`: a stone deck with two stone flights, one between sloped cheek walls and
    one between level ones.
  - `porch-roof-join`: a porch roof that runs into the hip roof of a one-story house.
  - `porch-l-shaped`, `porch-wrap-around`, and `porch-inside-corner`: decks and roofs that turn a
    corner.
  - `porch-mansard` and `porch-mansard-wrap-around`: porch roofs with a profile.
  - `porch-steps-ghost`, `porch-steps-ghost-floating`, and `porch-steps-ghost-realistic`: the preview
    of a new flight.
  - `shed-roof-upper-porch`: a porch on each story, the upper one over the lower.

  The live view needs no porch baseline of its own, because it builds its scene with the same scene
  view as the harness.

- **Journeys.** Each has an entry in `e2e/journey-coverage.json`: `draw-a-porch`,
  `draw-a-wrap-around-porch`, `put-a-mansard-roof-on-a-porch`, `choose-porch-materials`,
  `build-stone-porch-steps`, and `add-porch-steps-where-the-ghost-shows`.
- **The check of the change itself.** Section 9.3 of the element spec asks that the porch touch
  only its own files and the registration lists. The pull request review lists every file
  outside the porch's own and names the list each one is. Three additions are not a list, and
  the owner agreed to each on 2026-12-11: the roof cover tag (decision 1), the `decking` role
  (decision 2), and the surface fill ink with its entry in each palette (decision 3).

The acceptance lines of section 14.2 of the roofs and porches spec map to this work as follows:

| Line                                                                | Covered by                               |
| ------------------------------------------------------------------- | ---------------------------------------- |
| 1. A drawn rectangle becomes a porch with an attached edge          | 9.1, 9.2, the tool, the journey          |
| 2. Column count follows the spacing; columns flank the steps        | core (landed); the harness baseline      |
| 3. A pier height above 0 puts the columns on piers                  | core (landed); the builder, the baseline |
| 4. The number of risers follows the deck height above grade         | core (landed); the steps builder         |
| 5. Each part takes a finish on its own                              | the surface references here; ADR-0301    |
| 6. The plan shows deck, columns, piers, treads, railing, roof lines | section 6                                |
| 7. Removing the porch and undoing restores it and its finishes      | section 7                                |

## 11. What waits

- **Finishes.** The paint entries exist. The Finish section, the tint of a finished
  deck in the plan, and the frame of the deck pattern are designed in ADR-0301 (#1615).
- **Other porch materials.** The owner expects more after wood, masonry, and stone. Each is a new
  entry in the registry of porch materials and a row in the tables of section 5.1 (ADR-0302).
- **Cheek walls with a finish of their own.** The walls share the finish of their flight. A wall on
  one side only, for steps along a house wall, waits too (ADR-0311).
- **The pass that hides overlapping roof parts** (roofs design, slice 3). Until then a porch
  roof passes through a house roof or a wall it meets.
- **Placing each pier, column, and flank station by hand (#1331).** The owner ruled on
  2026-12-11 that a later version needs it (ADR-0259). The node already carries each derived
  position, so that work changes the model and the tool and leaves the builder as it is.
- **The rule that refuses a largest spacing below the column or pier width (#1330).** The owner
  asked for it in the same rulings. It is a change to the porch rules in `core/`. The inspector
  here shows whatever message the rules give.
- **Copy, paste, mirror, and rotation** (element slice 13).
- **L-shaped and wrap-around porches.** Section 11.1.
- **Period detail.** Turned columns, brackets, balustrade patterns, lattice aprons, and
  handrails on the steps. The parts here are plain boxes and cylinders.
- **Attaching to a curved wall.** 9.1 reads straight walls only.
- **The roof of a lower porch in the plan of the floor above** (section 6).

### 11.1 L-shaped and wrap-around porches

This work drew and resized one rectangle at a time. L-shaped and wrap-around porches are designed
in `docs/specs/2026-12-18-l-shaped-and-wrap-around-porches.md`, with ADR-0281, under issue #1564,
and are built.

With the ruling on decision 5 the owner said: "Keep in mind for both the porch roof and porch
itself that L-shaped and all manner of other wrap-around porches are common and need to be
definable in the UI."

An earlier text of this section listed what two rectangles that touch cannot do, and set six
questions. It also made a claim that no test had checked: two pieces with the same depth, pitch,
overhang, and plate height, with the edge between them marked attached, should meet in one deck
surface and one roof surface. The claim was checked for #1564. It holds for the roof surface and
fails for the roof lines, because each piece lists an abutment line along the seam. With arms of
different depth it also depends on which piece owns the corner. Section 7 of the new spec has
the cases and the numbers.

The six questions have these answers. The new spec gives the reasons and the options not taken
in its section 12.

1. A wrap-around is one porch with one outline that may have inside corners. It is not a group
   of convex porches.
2. No edge between two parts is stored or marked, so a move, a resize, and a removal have
   nothing to maintain.
3. The user draws rectangle by rectangle. One rectangle across a corner of the house places the
   part outside the house, and "Add arm" in the inspector joins one more rectangle.
4. A right-angle outline has a handle at each corner and each edge, inside corners included.
   A drag keeps the corners square.
5. A porch has one pitch and one plate height. Arms of different depth meet in a hip that
   leaves the corner of the house, and arms that differ in pitch or height are two porches. No
   column stands at a seam. One column stands at an inside corner between two open edges.
6. The porch inspector gets the form buttons and a roof edge kind for each open edge, or for
   each run of open edges under one slope.

The node still carries the parts of one outline, and the builder and the plan symbol draw
whatever the node carries. The new design keeps that.

## 12. Owner rulings

The owner ruled on all seven decisions on 2026-12-11. The options are kept as they were
offered, so that the trade-offs stay on record. Each decision states the ruling first.

### Decision 1: whether "Show roof" hides the roof of a porch

Ruling: option 1. The roof and the ceiling of a porch follow "Show roof" through a shared roof
cover tag (section 5.4).

"Show roof" was designed to detach the groups of the roof kind (element plan, cycle 28). A porch
roof is part of the porch group, so that design leaves it standing.

1. **The porch roof and ceiling follow "Show roof" and the one-floor view.** Chosen. A builder
   tags an object as a roof cover, and the scene view detaches every tagged object in place of
   the groups of one kind. The roof builder tags its group and the porch builder tags its roof
   and ceiling. The user sees one rule: the toggle removes everything overhead. The cost is one
   shared tag in the builder contract, which is an addition beyond the registration lists.
2. **The porch always shows whole.** No shared code changes. With "Show roof" off, the house
   opens and the porch keeps its roof, which reads as a defect.
3. **Only the roof planes hide and the ceiling stays.** The deck stays covered from above, so
   the toggle does little for a porch.

### Decision 2: the neutral look of each part before finishes

Ruling: option 1, with one condition. The deck and the steps each pick the role through their
own entry (section 5.1).

The owner said: "We'll need to support wood and masonry decks, stoops, and stairs in any
combination eventually, so that should be part of the future plan. (And others, too, I'm sure.)
For now, whichever of #1 and #3 sets us up better for that end state is ok." Option 1 was taken
because it adds the role and leaves the choice for each part in one place. A later material
field on a part then maps wood to `decking` and masonry to `masonry`. That end state is #1334, and
section 5.1 describes it as ADR-0302 decided it.

The element plan adds three roles: roofing, trim, and masonry. A porch deck fits none of them.

1. **A fourth role, `decking`, for the deck and the steps.** Chosen. It is a neutral
   gray-brown, with `0x9a8f80` as a first color for the owner to change. The columns, railing,
   beam, apron, and ceiling take trim, the piers take masonry, and the roof takes roofing. The
   deck then reads apart from the white trim around it. The cost is one more name in the list
   of roles.
2. **No new role.** The deck and the steps take trim. Nothing changes outside the porch files,
   and a porch in the neutral view is one pale mass.
3. **The fourth role for the deck only, and masonry for the steps.** This suits a masonry stoop
   and suits a wood porch with wood steps less well.

### Decision 3: details of the plan symbol

Ruling: the deck takes a light surface fill now, the arrow of a flight points up to the deck,
and a round column is a polygon of 16 sides (section 6). On the fill the owner took (b) over
the recommended (a), so the new ink lands in the palette of each output with this work and does
not wait for #1272.

Section 10 of the roofs and porches spec fixes the parts of the symbol. Three details were new.

- **The deck fill before finishes exist.** (a) No fill, the outline only. The primitives carry
  no color, and the tint arrives with #1272. (b) A light surface ink, which needs a new ink in
  the palette of each output. Chosen: (b).
- **The direction of the arrow on a flight.** (a) Up, from the ground toward the deck, as the
  stair symbol's arrow runs up its flight. (b) Down, away from the house. Chosen: (a).
- **How a round column is drawn.** (a) A polygon of 16 sides until arcs arrive with #690. (b) A
  square until then. Chosen: (a).

### Decision 4: the starting porch of each period

Ruling: option 1. The table holds the first guesses.

Section 13 of the roofs and porches spec describes each period's porch in words, and its
question 11 (the values) is still open. The tool needs numbers. These are first guesses for the
owner to check against period sources. They are not claims about history. Lengths are in
millimeters.

| Period                   | Columns     | Spacing | Pier (height, width) | Railing | Roof form, pitch, overhang |
| ------------------------ | ----------- | ------- | -------------------- | ------- | -------------------------- |
| Antebellum               | square, 250 | 3000    | none                 | none    | hip, 0.2, 300              |
| Victorian, Edwardian     | round, 150  | 2400    | 750, 400             | 750     | hip, 0.25, 300             |
| Interwar                 | square, 300 | 3600    | 900, 500             | none    | hip, 0.33, 500             |
| Postwar                  | none        |         |                      | none    | none                       |
| Contemporary, Unknown    | square, 150 | 2400    | none                 | none    | shed, 0.2, 300             |
| Colonial, Early Republic | as Unknown  |         |                      |         |                            |

Every preset has a deck drop of 50 mm and no steps. A flight that "Add steps" adds is 1200 mm wide,
or as wide as a shorter edge, with treads 280 mm deep.

Note, 2026-12-18: the flight was first centered on the longest open edge. It now goes on the open
edge that faces away from the house (section 9.2, ADR-0287), as issue #1515 asks. The two rules
differ only on a porch deeper than it is wide.

Note, 2026-12-23: the owner tried the tool and ruled "The porch started with steps already placed by
default. This shouldn't be the case." Every preset now starts with no flight, which is option 3
below together with option 1 (ADR-0293). The table does not change.

1. **Take the table as the first guesses,** and correct the values when the period sources are
   checked. Chosen. The document stores values and never a preset id, so a later correction
   changes new porches only.
2. **One preset for every period until the sources are checked:** the Contemporary row.
3. **Start with no flight.** The spec has steps placed by a click, and a deck above the ground
   with no way up looks unfinished. This option could be combined with either of the others. It
   was not taken on 2026-12-11. The owner chose it on 2026-12-23 (the note above).

The spec gives Colonial and Early Republic "none by default". A user who picks the Porch tool in
such a project still needs a porch, and the table gives them the Unknown row.

### Decision 5: how a drawn porch is resized

Ruling: option 1. A selected porch has corner and edge handles, as a roof has (section 3.5).

The owner added: "Keep in mind for both the porch roof and porch itself that L-shaped and all
manner of other wrap-around porches are common and need to be definable in the UI." The handles
here resize a rectangle. Section 11.1 records what is missing for an L-shaped or wrap-around
porch and for its roof.

Option 1 came with a condition: if the roof's handle code could not serve a second kind, the plan
would stop and ask the owner before the handles moved to an issue of their own.

Note, 2026-12-18: no roof handle code existed when the Porch tool was planned, so the owner was
asked. He chose to build the handles with the Porch tool as one plan hook that serves any element
kind, which the roof then uses (ADR-0289).

The spec gives corner and edge handles to a selected roof and names none for a porch.

1. **Corner and edge handles, as the roof has.** Chosen. A drag sends the fitted steps and then
   the outline (9.3) in a drag transaction, which makes one step.
2. **No handles for the beta.** The user deletes the porch and draws it again, and loses its
   settings.

### Decision 6: how steps are added

Ruling: option 1. The inspector has an "Add steps" button that arms one click (section 8).

The spec says "Steps are placed by clicking an open edge" and that each tool works from the
keyboard.

1. **"Add steps" in the inspector.** Chosen. Pressing it arms one placement: a see-through flight
   follows the pointer, and a click on an open edge of the selected porch adds that flight where
   it snaps, moved to fit. The activation key arms the same placement with the flight at the
   starting place. The arrow keys move it and Enter adds it, so the keyboard places it too and no
   press adds a flight at once (ADR-0293, 9.4).
2. **A second mode of the Porch tool.** With a porch selected and the tool active, a click on an
   open edge adds a flight. This needs no button, and it is harder to find.

### Decision 7: what a move does to the attached edges

Ruling: option 1. A move marks the attached edges again, and an edge that holds a flight stays
open (section 7).

Element slice 7 moves an element with the shared `translate`. A porch that is moved can leave
its wall or reach another one.

1. **A move marks the edges again.** Chosen. After each move the edges that lie on a wall face
   are attached and the others are open, by the rule of 9.1. A porch dragged off the house
   becomes a free-standing deck with columns on every side, and one dragged to another wall
   attaches there. An edge that holds a flight stays open, so a move never drops steps.
2. **A move keeps the marks.** The shared function moves the corners and nothing else. A porch
   moved to another wall keeps a bare side toward the yard and columns against the house until
   the user resizes it (decision 5) or draws it again.

## 13. Risks

- **The contracts of slices 5 to 9 are outlines.** Sections 6 to 8 are written against sections
  5.3 to 5.7 of the element spec. Each later pull request of the plan starts by reading the
  contract that has landed, and it stops for a ruling if a field has another shape.
- **The roof build functions take a roof node.** If the roof builder of the element plan lands
  with a signature the nested node does not fit, the porch needs a change in a roof file. The
  plan checks this before the first engine cycle.
- **A gable end with wall roles.** `buildGableWalls` asks for the wall roles, so a porch gable
  end draws in the wall's neutral color and not in the trim color until finishes land. The
  baseline review looks at it.
- **Draw calls.** A long porch has many balusters. One mesh for a run holds this down, and the
  resource test pins it.
- **Two commands in one drag.** An outline drag that also refits the steps sends two command
  types. The drag transaction makes the two one undo step.
  Each step of the drag fits the steps to the outline of that step, so an edge that snaps to a
  wall face on its way drops its flight, and only undo brings it back.
- **The surface fill reaches past the porch's own files.** The ink joins the ink list of element
  slice 5 and needs a color in each palette. If slice 5 lands with palettes of another shape,
  the plan adjusts its ink cycle at the contract check of that pull request.
- **Wrap-around porches wait.** The owner called them common. Until the issue of section 11.1
  is settled, a user who needs one gets two porches with a railing between them.
