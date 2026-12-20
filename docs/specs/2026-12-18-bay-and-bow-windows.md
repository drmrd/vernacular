# Bay and bow windows

Date: 2026-12-18

Status: proposed; the owner decisions in section 16 are open

Issues: #1542 (this design), #790 (the feature), #1543 to #1550 (the build), #688 (the host
relation), #687 (the geometric kernel), #364 (trim), #80 (curved walls), #1034 and #1556 (the roof
over a bay)

Decision records: ADR-0280 (this design); ADR-0006, ADR-0026, ADR-0121, ADR-0122, ADR-0178,
ADR-0179, ADR-0257, ADR-0262, ADR-0263, ADR-0264, ADR-0272 (what it builds on)

## 1. Purpose

A bay window projects out from a wall. It changes the shape of the room behind it, the floor, and
the area. Bays are common on Victorian and Edwardian houses, and a plan that leaves one out gets
the shape and the area of the room wrong. Today a user can only draw short angled walls and put a
window in each. The plan then holds a few unrelated walls. They do not stay together when the main
wall moves, and no field holds the width or the depth of the bay.

This design says what a bay is in the document, how rooms and area read it, what the plan, the SVG
export, and the 3D view show, and how a user places and edits one. It covers the canted bay, the
box bay, the bow window, the oriel, and the garden window. Section 15 answers the ten questions of
#790 one by one.

No code changes with this document. The build follows the plan in
`docs/plans/2026-12-18-bay-and-bow-windows.md`.

## 2. Terms

- **Host wall.** The wall a bay stands on.
- **Facet.** One straight wall of a bay. A canted bay has three, a box bay has three, and a bow has
  three to nine.
- **Width.** The length of the host wall that the bay opens, measured along the wall.
- **Depth.** How far the bay projects from the host wall.
- **Canted bay.** A bay with a front facet parallel to the host wall and two side facets at an
  angle, most often 45 or 30 degrees.
- **Box bay.** A bay whose side facets stand square to the host wall.
- **Bow window.** A bay with a curved front. This design builds the curve from equal straight
  facets.
- **Oriel.** A bay that does not reach the ground. Brackets or corbels carry it.
- **Garden window.** A small glazed box that projects from a window opening above the sill. It adds
  no floor.
- **Head.** The band of host wall that may remain above the opening between the room and the bay.

## 3. The design in brief

1. A bay is a new kind of element. Its record lives on its floor in `Floor.bays` and names its
   host wall, its position along that wall, and the side it projects from.
2. The record stores a few numbers: width, depth, and the side angle or the facet count. It does
   not store facet walls or windows. Derivation makes them.
3. Derivation expands each bay into facet walls, a window in each facet, and an open stretch of
   the host wall. The facet walls and windows enter the same wall network and the same scene lists
   as drawn walls and placed openings. Rooms, area, wall joints, the plan, the export, and the 3D
   walls then read a bay with the code they already have.
4. Every derived part carries the element reference of the bay. A click on a facet or on one of
   its windows selects the bay.
5. The bay is the second kind that sits on a wall, so this work builds the shared host relation
   that the element descriptor design left open. Openings and bays both use it. Trim is the third
   user.
6. A bow is a run of equal straight facets on an arc. It does not wait for curved walls.
7. An oriel is any bay with its support set to brackets. A garden window is a window type with a
   projection, placed with the Window tool, and it leaves the room alone.
8. The schema change is one optional field on the floor, published as a revision of version 19.
   It needs no migration.

## 4. The record

### 4.1 Fields

The record lives in `core/model/bay.ts` and a floor lists its bays in `Floor.bays`. The field is
absent when a floor has none, as `roofs` and `porches` are.

| Field           | Meaning                                                                                                                 |
| --------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `id`            | The id of the bay.                                                                                                      |
| `type`          | An id in the bay type registry (section 4.2).                                                                           |
| `hostWallId`    | The wall the bay stands on. It is a wall of the same floor.                                                             |
| `position`      | Millimeters from the start of the host wall to the center of the bay, along the wall. An opening stores the same value. |
| `side`          | The side of the host wall the bay projects from: `positive` is the left of the wall from its start to its end.          |
| `width`         | Millimeters between the two points where the bay meets the centerline of the host wall.                                 |
| `depth`         | Millimeters from the centerline of the host wall to the centerline of the front of the bay.                             |
| `sideAngle`     | Canted form only. Degrees between a side facet and the host wall, from 15 to 89.                                        |
| `segments`      | Bow form only. The count of facets, from 3 to 9.                                                                        |
| `support`       | Optional. `bracket` marks an oriel. Absent means the bay stands on the ground or on the bay below it.                   |
| `headHeight`    | Optional. Millimeters from the floor to the underside of the head. Absent means the opening runs to the ceiling.        |
| `wallThickness` | Optional. The thickness of the facet walls. Absent means the thickness of the host wall.                                |
| `glazing`       | Optional. The rule for the window in each facet (section 4.4). Absent means blank facets.                               |
| `extensions`    | Optional. Third-party data, as on every other record.                                                                   |

Width and depth are measured at wall centerlines because walls are stored by their centerlines.
When the facet walls have the thickness of the host wall, the depth equals the distance from the
outer face of the host wall to the outer face of the front of the bay, which is the number a tape
gives outside. Section 16 lists the other reference lines as an owner decision.

The record stores the side angle and not the length of the front facet. A bay that is widened or
deepened then keeps its angle, which is what makes it a 45 degree bay or a 30 degree bay. The
inspector also accepts the front length and sets the angle from it, so a bay measured on site with
a tape can be entered as measured.

A bay is symmetric about its center. A bay with unequal sides is out of scope.

### 4.2 The bay type registry

Bay types are registry data in `core/registries/bay-types.ts` (ADR-0006), so a pack can add a type
without a schema change. An entry has an id, a label, a form, default values, and a list of
presets.

| Type id      | Form     | Notes                                                           |
| ------------ | -------- | --------------------------------------------------------------- |
| `canted-bay` | `canted` | Reads `sideAngle`. Presets: 45 degrees, 30 degrees, oriel.      |
| `box-bay`    | `box`    | Side facets at 90 degrees. Presets: on the ground, on brackets. |
| `bow-window` | `bow`    | Reads `segments`. Presets: 4, 5, and 6 lights.                  |

The form selects the function that lays out the facets. There are three forms, and a new form
needs code. A file that names a type the registry does not know opens with that bay laid out in
the canted form from its stored numbers, so no data is lost.

A preset is a named set of starting values: an angle with a matching depth, a facet count, or a
support. The tool offers the presets of the chosen type. A preset only fills fields when a bay is
placed. It is not stored, so a bay that the user later changes does not carry a label that has
become wrong.

Changing the type of a placed bay keeps its host, position, side, width, depth, and glazing, and
resets the values that define the type (the angle or the facet count) to the defaults of the new
type. Openings convert the same way (ADR-0121).

### 4.3 The facets

Facet geometry is a pure function of the record and the host wall. Take the point of the host wall
centerline at `position` as the origin, measure `u` along the wall and `v` outward on `side`. With
`w` for width and `d` for depth:

- **Canted.** With `r = d / tan(sideAngle)`, the corners are `(-w/2, 0)`, `(-w/2 + r, d)`,
  `(w/2 - r, d)`, and `(w/2, 0)`. The front facet is `w - 2r` long.
- **Box.** The canted layout with `r = 0`.
- **Bow.** The corners lie on the arc through `(-w/2, 0)`, `(0, d)`, and `(w/2, 0)`, at equal
  angles. The radius is `(w²/4 + d²) / (2d)`. With an odd facet count the middle facet is a chord,
  so the built depth is a little less than `d`.

The sample bay of this document is canted, 2400 mm wide and 600 mm deep at 45 degrees. Its front
facet is 1200 mm long and each side facet is about 849 mm long.

Facets are numbered from 0 at the end nearer the start of the host wall. Each facet has a stable
id, `bay:<bay id>:facet:<n>`. The id is used wherever a wall id is used: in the wall network, in
the scene, and in paint keys.

### 4.4 The windows

One rule gives every facet its window. `glazing` holds:

| Field        | Meaning                                                                     |
| ------------ | --------------------------------------------------------------------------- |
| `type`       | A window type from the element type registry, such as `double-hung-window`. |
| `height`     | The height of each window.                                                  |
| `sillHeight` | The height of each sill above the floor.                                    |
| `jamb`       | The solid wall kept at each end of a facet, along its centerline.           |

Each facet gets one window, centered, as wide as the facet less two jambs. A facet too short for a
window of the smallest opening width stays blank. All windows of a bay share a sill and a head,
which is how bays were built.

The windows are derived, as the facets are. Each has the id `bay:<bay id>:window:<n>` and is
hosted on its facet. A front facet with a pair of windows, a blank side facet by choice, and a
different window in each facet are out of scope for the first version. Section 16 lists the
alternatives.

### 4.5 Rules

The command handlers hold the rules (ADR-0179). Each refusal has its own message.

1. The host wall exists on the floor of the bay.
2. The bay fits on its wall: both ends lie on the wall, at least one wall thickness from each end.
3. The width is at least 600 mm and the depth at least 150 mm.
4. The facets close. For a canted bay the front facet is at least 300 mm long. For a bow the depth
   is at most half the width.
5. The side angle is from 15 to 89 degrees. The facet count of a bow is a whole number from 3
   to 9.
6. The span of the bay on its wall overlaps no opening and no other bay on that wall.
7. No other wall meets the host wall inside the span of the bay.
8. An oriel is not on the lowest floor.

The opening rules gain the mirror of rule 6: an opening cannot be placed, moved, or widened into
the span of a bay. Opening edits clamp against bays as they clamp against neighboring openings
(ADR-0122).

### 4.6 Commands

- `floor/add-bay` adds a bay with all its values.
- `floor/set-bay` changes values of one bay. The inspector uses it.
- `floor/move-bay` sets the position along the wall. Moves of one drag collapse into one undo
  step.
- `floor/set-bay-type` converts the type (section 4.2).
- Removal goes through the shared remove operation of the element kinds (ADR-0263).

Each command is one undo step, and each handler replaces the `floors` slice with new objects, as
every handler does.

### 4.7 Schema and file format

`Floor.bays` is a new optional field, so it is published as revision 2 of schema version 19
(ADR-0178). It needs no migration step, and a file saved before this change opens as before. The
work on #1543 adds the bay to `core/model/known-keys.json`, publishes
`schema/19/revision-2/vernacular.schema.json`, regenerates the validators, and adds the bay to
section 4.1 of the format specification with one invariant: `hostWallId` names a wall of the same
floor.

The garden window adds one more optional field, `projection` on an opening, as revision 3
(section 13).

## 5. The host relation

### 5.1 What it is

The element descriptor design left the host relation open until a second kind sits on a wall
(`docs/specs/2026-12-07-element-descriptors-and-scene-view.md`, section 10.2). The bay is that
kind. With openings and bays side by side, the relation is small:

1. Stored fields. A hosted record names its host with `hostWallId` and its place with
   `position`, in millimeters from the start of the wall to its center. A kind that sits on one
   side adds `side`.
2. Reading the host. An element kind may declare `hostOf(project, id)`, which returns the
   element reference of the host. The shared move operation uses it: when an element and its host
   are both selected, only the host moves, because the hosted element follows on its own.
3. Removal. An element kind may declare `withoutHosted(project, removed)`, which returns the
   project without the elements of that kind whose host was removed. The shared remove operation
   calls it for every kind after the removal, in the same undo step. The wall kind stops naming
   openings in its remove function.
4. A host that moves. This needs no code. The position is relative to the wall, so the hosted
   element follows.
5. A host that becomes too short. Derivation clamps the position so the element stays on the
   wall, as it does for openings today. Section 5.3 says what happens when a bay still does not
   fit.

Both fields live in `core/elements/` beside the remove and translate fields.

### 5.2 Who builds it, and when

The work on #1543 builds the relation in its first cycles. The opening kind takes it first, as a
change that leaves behavior as it is. The bay kind then uses it from its first commit. Trim (#364)
uses it as the third kind and does not wait for anything here, nor does this work wait for trim.

The alternative is for the bay to copy the opening cascade inside the wall code and to leave the
relation for trim. That would add a second special case to the wall kind and a third when trim
lands, and the relation would then be drawn from three cases with two of them to rewrite.

### 5.3 What happens to a bay when its wall changes

| Change to the host wall                         | What the bay does                                                                                                                                           |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The wall moves                                  | The bay moves with it.                                                                                                                                      |
| An end of the wall moves                        | The bay keeps its distance from the start of the wall. If the wall is now too short at that place, derivation slides the bay back onto the wall.            |
| The wall becomes shorter than the bay           | The bay is set aside: derivation leaves the host wall whole and makes no facets. The record stays, and the bay returns when the wall is long enough.        |
| The wall is removed                             | The bay is removed in the same undo step.                                                                                                                   |
| Another wall is drawn to meet it inside the bay | The new wall ends in the open stretch. Wall drawing has no rule that refuses this. Rule 7 stops a bay from being placed or moved onto an existing junction. |

The plan marks a set-aside bay with a short dashed mark on its wall so that it can still be
selected, changed, or deleted, and the plan geometry lists its id among the set-aside items.

Walls are not split by a command today. A wall that another wall crosses stays one record, so a
bay never has to choose between two halves of its host.

## 6. Derivation

### 6.1 Expansion

A pure function in `core/bay/` expands the bays of a floor. For each bay that fits, it returns:

- the facet walls, each with an id, a centerline, a thickness, and the construction profile of the
  host wall;
- the windows, each an opening record hosted on a facet;
- the open stretch of the host wall, as a pair of distances from the start of the wall.

A bay that does not fit is listed as set aside and contributes nothing else.

### 6.2 The open stretch of the host wall

The host wall is cut over the full width of the bay. The stored wall is not changed. The wall graph
accepts open stretches on a wall and drops the edges of that wall that lie inside one. The pieces
of the host wall on each side keep the id of the wall, so its openings, its paint, and its
selection work as before.

Each end facet meets a cut end of the host wall at a corner of two walls. The wall footprints
miter that corner as they miter any other, so the joint is clean in the plan and in 3D with no
code of its own.

Three places build a wall graph today: the wall network of the plan geometry, the plan drawer, and
the 3D wall builder. Each passes the open stretches through. The unification of those three
(#687) removes two of them later and does not change this design.

### 6.3 Rooms and area

The facet walls enter the wall network with the drawn walls. The room walk then finds one room
that runs from the main room into the bay, because the host wall is open between them. Nothing in
room derivation knows what a bay is.

- The room polygon follows the centerlines of the facets.
- The clear polygon follows their inner faces.
- The thickness-aware area counts the floor of the bay inside those faces.
- The outer polygon, which the floor slab uses, follows the outer faces.

For the sample bay with walls 150 mm thick, the room gains the trapezoid between the inner face
line of the host wall and the inner faces of the facets: 2338 mm wide at the wall, 1138 mm wide at
the front, and 600 mm deep, which is about 1.04 square meters.

A floor with no bay does the same work as before. The expansion returns one shared empty result,
and the cached room nodes of a floor are kept until its walls or its bays change.

### 6.4 Room records

A room record binds to its room by the wall faces that bound it and by an anchor point. A room
that gains a bay still bears every face the record names, so the record stays bound.

Records written by the version 19 migration bind by their exact set of wall ids. A bay adds facet
ids to the room's set, which would unbind such a record. The binding therefore counts a facet as
its host wall when it compares wall sets. A new binding of a room with a bay may name facet faces.
Their ids are stable while the bay keeps its facet count.

### 6.5 Scene nodes

Each bay yields four kinds of node:

- Facet wall nodes in the wall list, with ids of the form `wall:bay:<bay id>:facet:<n>`.
- Window nodes in the opening list, hosted on the facet ids.
- One bay node of the kind `bay`, which carries the outline of the projection, the span on the
  host wall, the stored values, and whether the bay fits.
- The open stretch, a new optional field on the wall node of the host.

The facet and window nodes carry the element reference of the bay, not one of their own. The plan
hit test, the marquee, and 3D picking all return the reference of the node they hit, so each of
them selects the bay with no change. A node whose reference names another kind is a part. Lists
that show one row for each element, such as the accessible overlay, skip parts.

The bay kind joins the built-in kinds after the wall kind and the opening kind.

## 7. The plan and the SVG export

On its own floor a bay draws as what it is made of:

- The facets draw as walls, with the wall inks, mitered into the host wall at both ends. The host
  wall stops at the bay.
- Each window draws with the plan symbol of its window type, as a placed window does.
- The room fill and the room label area reach into the bay.
- The bay kind adds one mark of its own: two dashed lines across the open stretch, on the two face
  lines of the host wall. They show the head overhead, in the usual way a plan shows something
  above the cut. They are drawn when the bay has a head height and left out when the opening runs
  to the ceiling.
- A selected bay highlights its facets, its windows, and the open stretch together.

The SVG export draws the same. Its wall strokes leave out the open stretch of the host wall as
they leave out an opening, and the facets and windows come through the wall and opening groups.
The dashed head lines come through the plan primitives of the bay kind.

A bay belongs to one floor and draws on that floor only. A bay that runs through
two stories is two bays, one on each floor (section 16, decision 6). The floor above a one-story
bay shows nothing of the bay. Its roof, when the user draws one, belongs to the roof element and
draws by the roof rules. The floor below an oriel shows nothing in the first version. A dashed
outline of an oriel overhead is a follow-up.

Stories cover a canted bay and a box bay in each theme, and an export sample holds both.

## 8. The 3D view

Because the facets are wall nodes and the windows are opening nodes, the 3D view shows a bay on
the day room derivation lands (#1544), before any bay code exists in `engine/`:

- the wall builder builds the facets with their window voids and mitered corners, and builds no
  wall across the open stretch;
- the opening builder fills the windows;
- the floor slab follows the outer polygon of the room and so reaches under the bay;
- the ceiling follows the clear polygon and so covers the bay at the ceiling height of the room.

The wall never shows a gap, which was the condition #1542 set for the time before the 3D work.
The live pane and the reference scene build read the same wall list, so they agree.

That leaves five things for the 3D work of #1549:

1. The head: a band of host wall from `headHeight` to the top of the wall, across the open
   stretch.
2. The underside of an oriel: a soffit under its floor, and facet walls that start at the floor of
   the bay and not at the ground. Brackets and corbels are a follow-up.
3. Paint: the faces of the facets join the paintable surfaces, under their facet ids.
4. The near-wall fade treats facets as the outer walls they are.
5. A harness state with a bay and a bow, with baselines on both platforms.

The roof over a bay is not built here. A user draws it with the roof tool, and the three-facet
roof of #1556 fits a canted bay. Until a roof is drawn, the ceiling of the room closes the bay
from above.

## 9. Editing

- **Select.** A click on a facet, on one of its windows, or on the open stretch selects the bay. A
  marquee that crosses any of them selects it.
- **Move.** A drag slides the bay along its host wall. It stops at the ends of the wall, at
  openings, and at other bays. The arrow keys nudge it along the wall. A drag never changes the
  depth and never moves the bay to another wall.
- **Delete.** The bay goes, the host wall is whole again, and the room shrinks back. One undo
  restores all of it.
- **Inspector.** `editor/elements/bay/` holds the editor entry and the inspector section. The
  fields are the type, the width, the depth, the side angle with the front length beside it (or
  the facet count for a bow), the support, the head height, and the glazing: window type, height,
  sill height, and jamb. Lengths show in the units of the project. A value that a rule refuses
  leaves the bay as it was and shows the message of the rule.
- **Overlay.** The accessible overlay has one proxy for a bay, with a spoken size such as "Bay
  window, 2400 millimeters wide, 600 millimeters deep".
- **Handles.** Width and depth handles on the plan are a follow-up. The inspector covers both.

## 10. The Bay window tool

The tools panel gains a Bay window tool in the period section, registered through the tool
registry (ADR-0272).

- The options of the tool hold the type and the preset. They start on a canted bay at 45 degrees
  and remember the last choice for the session.
- A preview follows the pointer along the nearest wall at the default size. It sits on the outer
  side of an outer wall. On a wall with a room on both sides it sits on the side of the pointer.
- A place where a rule refuses the bay shows the preview as refused, with the message of the rule.
- A click places the bay and selects it. That is one undo step, and the room grows at once.
- The keyboard path follows ADR-0115: choose a wall, move the candidate along it, flip its side,
  place, and cancel.
- A journey test places a bay and reads the larger area.

## 11. The bow window

A bow is the `bow-window` type. Its facets lie on an arc (section 4.3), each with one window, and
everything else is the bay: the host relation, the open stretch, rooms and area, the plan, the
export, selection, the inspector, and the tool. The inspector shows the facet count where a canted
bay shows the angle.

Most real bow windows are built from flat sashes set at small angles, so the faceted form matches
how they are made. A bow with curved glass waits for
curved walls (#80) and is out of scope. When curved walls exist, a true arc can be added as a
fourth form without a change to stored bows.

## 12. The oriel

An oriel is a bay with `support` set to `bracket`. Any form can be an oriel. On its own floor it
behaves as every bay does: the room grows into it and the area counts it. The floors below do not
change, because a bay belongs to one floor.

The support changes two things. In 3D the bay has a soffit and does not reach the ground
(section 8). In the rules an oriel is refused on the lowest floor. The tool offers the oriel as a
preset of the canted bay and "on brackets" as a preset of the box bay.

## 13. The garden window

A garden window does not change the room, so it is not a bay. It is a window: a new element type,
`garden-window`, in the element type registry, with a default projection. It is placed, moved, and
edited as any window, with the Window tool and the opening inspector.

An opening gains one optional field, `projection`, in millimeters from the outer face of the wall.
Absent means the default of the type, and the field has no effect on a type that does not project.
The plan draws the projecting box outside the wall with thin glass lines. The room polygon and the
area do not change. In 3D the window fills its opening in the wall plane until the glazed box is
built, which is a follow-up to file.

## 14. Defaults by period

These are starting values for the owner to check against period sources, in the way the roof
presets were first set. Lengths are in millimeters.

| Type and preset        | Width | Depth | Shape           | Window               | Sill | Height | Where it is typical                                                  |
| ---------------------- | ----- | ----- | --------------- | -------------------- | ---- | ------ | -------------------------------------------------------------------- |
| Canted bay, 45 degrees | 2400  | 600   | front 1200      | `double-hung-window` | 600  | 1500   | Victorian and Edwardian houses, on one or two stories                |
| Canted bay, 30 degrees | 2400  | 450   | front about 840 | `double-hung-window` | 600  | 1500   | Shallow bays of the interwar years and later                         |
| Canted bay, oriel      | 1800  | 450   | front 900       | `double-hung-window` | 600  | 1500   | Upper floors of Gothic Revival, Queen Anne, and Tudor Revival houses |
| Box bay                | 1800  | 450   | square          | `double-hung-window` | 600  | 1500   | Tudor Revival and postwar houses                                     |
| Box bay, on brackets   | 1800  | 450   | square          | `double-hung-window` | 600  | 1500   | Craftsman bungalows, often under a small roof of their own           |
| Bow window, 5 lights   | 2400  | 450   | 5 facets        | `casement-window`    | 750  | 1350   | Early republic town houses, and Colonial Revival to postwar houses   |
| Garden window          | 900   | 350   | box             | `garden-window`      | 1050 | 900    | Postwar kitchens, above the counter                                  |

The jamb default is 150 mm. Every bay default puts the window head at 2100 mm.

The tool starts on the canted bay at 45 degrees whatever the period of the project. Choosing the
first type from the period of the project is a follow-up.

## 15. The ten questions of #790

| #   | Question                                    | Answer                                                                                                                                                                          | Options not taken                                                                                                                                                                                               |
| --- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | What is it in the document?                 | A new kind of element, stored on its floor and tied to its host wall. It uses the host relation, which this work builds.                                                        | An opening type that carries a footprint: an opening would then hold walls and other openings. A group of real walls and openings: a move or a resize would have to rewrite several records and keep them true. |
| 2   | How is it made, and what does the user set? | Placed on a wall like a window. The user sets the type, width, depth, side angle or facet count, support, head height, and one window rule.                                     | Drawing the facets by hand and grouping them.                                                                                                                                                                   |
| 3   | Is a bow an arc or facets?                  | Equal straight facets on an arc.                                                                                                                                                | An arc, which waits for curved walls (#80).                                                                                                                                                                     |
| 4   | What happens to the host wall?              | It is open over the full width of the bay, in derivation only. An optional head keeps a band of wall above.                                                                     | Keeping the wall with a cased opening, which makes the bay a room of its own. Splitting the stored wall in two.                                                                                                 |
| 5   | Do the room and the area grow?              | Yes. The facets are walls of the wall network, so the room walk and the thickness-aware area take them in unchanged.                                                            | A footprint polygon added to the room after derivation, which every reader of rooms would have to know about.                                                                                                   |
| 6   | What does the plan show?                    | Facets as walls, a window symbol in each, the host wall open, and dashed head lines. Other floors show nothing.                                                                 | One special bay symbol. A hidden-line outline on the floors above and below, which is a follow-up for the oriel.                                                                                                |
| 7   | Are oriel and garden windows in?            | Yes, by the owner's decision. An oriel is a support setting of a bay. A garden window is a window type with a projection.                                                       | Leaving both for 1.0.                                                                                                                                                                                           |
| 8   | Schema and registry?                        | One optional field, `Floor.bays`, as revision 2 of version 19, with no migration. A new bay type registry. The garden window is an entry of the element type registry.          | A new schema version with a migration step. Bay types as a closed list in the schema.                                                                                                                           |
| 9   | Floor slab, roof, and 3D wall?              | The slab and the ceiling follow the room. The walls are built by the wall builder from the facet nodes. The roof is a roof element that the user draws.                         | A bay builder in `engine/` that makes its own walls. A roof made by the bay.                                                                                                                                    |
| 10  | Does it wait for #687 or #688?              | No. It uses the descriptors and registries that have landed, and it builds the host relation itself. It passes the open stretch through the three wall graph builders of today. | Waiting for the unified kernel.                                                                                                                                                                                 |

A house that already has a bay drawn by hand as angled walls keeps working. Its
rooms, area, plan, and 3D view derive as they do today, and nothing converts it. A command that
turns three or more selected walls into a bay is possible, because the record is measured at
centerlines and so can describe such walls exactly. It is not part of this work (section 16,
decision 8).

## 16. Owner decisions

Each of these is a choice that practice does not settle. The recommendation is the first option.
The short brief for the owner lists them with their trades.

1. **How a bay is stored.** A new element on the floor whose facets and windows are derived; or an
   opening type with a footprint; or a group of drawn walls and placed windows.
2. **Who builds the host relation.** The bay work, in its first cycles, from openings and bays; or
   a separate change under #688 first; or nobody yet, with the bay copying the opening cascade
   until trim arrives.
3. **Windows in the facets.** One rule for all facets; or a window record for each facet; or
   ordinary openings that the user places on the facets.
4. **The oriel.** A support setting that any bay can have; or a bay type of its own.
5. **The garden window.** A window type in the Window tool; or a bay type with no floor in the Bay
   window tool.
6. **A bay through two stories.** One bay on each floor, with no link; or one bay that names a
   range of floors, as a chimney stack does.
7. **Where width and depth are measured.** At wall centerlines; or at the outer faces; or at the
   inner faces.
8. **Bays drawn by hand.** Leave them and file a follow-up for a convert command; or build the
   command in this work.

The leanings that #1542 recorded stand: the bay is stored against its host wall, and a bow is a
run of straight facets.

## 17. Changes to the sub-issues

- #1543 also builds the host relation (section 5), and does not wait for #688. It needs a
  schema revision, not a migration.
- #1544 takes over the facet walls, the windows, and the open stretch as derived wall and
  opening nodes. The 3D view shows the bay from this sub-issue on.
- #1545 becomes smaller. The facets and windows already draw. It adds the bay kind with its
  node, the dashed head lines, the set-aside mark, the open stretch in the SVG wall strokes,
  stories, and the export sample. Other floors show nothing.
- #1546 and #1547 stand as written. The tool gains a key to flip the side.
- #1548 is the bow form in the layout function, its rules, its inspector field, and its
  preset. It does not wait for #80.
- #1549 is the list in section 8, not a wall builder for bays.
- #1550 is the support setting with its rule and preset, and the garden window as an opening
  type with a projection. Its second schema revision is the `projection` field.

## 18. Out of scope

- The roof over a bay (#1034, #1556), and any roof that a bay makes for itself.
- Brackets, corbels, and trim of a bay in 3D, and the glazed box of a garden window in 3D.
- Curved glass and true arcs (#80).
- Bays with unequal sides, bays at a corner of two walls, and turrets.
- A window seat, and a lower ceiling inside the bay.
- Width and depth handles on the plan.
- A dashed outline of an oriel on the floor below.
- A porch edge that attaches to a facet. Porch attachment reads drawn walls only.
- A convert command for bays drawn by hand.
- Choosing the starting type from the period of the project.

Each item that is not already tracked gets an issue when this design is approved.

## 19. Risks

- A facet node sits in the wall list but belongs to a bay. Code
  that takes a wall node and looks for a stored wall finds none. A survey of those places found
  that each one skips a miss, and none throws. The plan for #1544 adds a test that selects, paints,
  copies, and measures across a bay.
- The open stretch has to pass through all three wall graph builders until #687 joins them. A cross-layer test compares the plan joints and the 3D joints of the sample bay.
- Several places cut the `wall:` prefix from a node id by length. Facet ids
  keep that prefix first, so those places keep working, and the plan moves them to the one shared
  helper where it touches them.
- Room records written by the version 19 migration bind by exact wall sets. Section 6.4 covers
  them, and a test opens a migrated file, adds a bay, and checks that the room keeps its name.
- The default values in section 14 are first guesses and need the owner's check.
