# Bay and bow windows

Date: 2026-12-18

Status: approved by the owner on 2026-12-18; section 16 records the rulings

Issues: #1542 (this design), #790 (the feature), #1543 to #1550 (the build), #688 (the host
relation), #687 (the geometric kernel), #364 (trim), #80 (curved walls), #1034 and #1556 (the roof
over a bay)

Decision records: ADR-0280 (this design); ADR-0006, ADR-0026, ADR-0121, ADR-0122, ADR-0178,
ADR-0179, ADR-0257, ADR-0262, ADR-0263, ADR-0264, ADR-0272 (what it builds on); ADR-0306 (paint
on a type change)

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
- **Canted bay.** A bay with a front facet and two side facets at an angle to the host wall, most
  often 45 or 30 degrees. The two sides can differ in angle and in depth. The front is parallel to
  the host wall when both sides have one depth.
- **Start side and end side.** The side facets nearer the start and the end of the host wall. The
  inspector calls them left and right, as seen from inside the room.
- **Face.** The outer or the inner surface of a wall. A tape measures along a face. The file
  stores centerlines.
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
2. The record stores a few numbers: width, one or two depths, one or two side angles or the facet
   count, and a window setting for each facet. It does not store facet walls or window openings.
   Derivation makes them.
3. Derivation expands each bay into facet walls, a window in each facet that has a setting, and an
   open stretch of the host wall. The facet walls and windows enter the same wall network and the
   same scene lists as drawn walls and placed openings. Rooms, area, wall joints, the plan, the
   export, and the 3D walls then read a bay with the code they already have.
4. Every derived part carries the element reference of the bay. A click on a facet or on one of
   its windows selects the bay.
5. The bay is the second kind that sits on a wall, so this work builds the shared host relation
   that the element descriptor design left open. Openings and bays both use it. Trim is the third
   user.
6. The side facets of a bay can differ in length, the front can be any length, each facet can have
   a different window, and a facet can have none.
7. The file stores a bay at wall centerlines. The inspector shows and accepts the width, the
   depth, and each facet length at the outer or the inner face of the walls, where a tape reaches.
8. A bow is a run of equal straight facets on an arc. It does not wait for curved walls.
9. An oriel is any bay with its support set to brackets. A garden window is a window type with a
   projection, placed with the Window tool, and it leaves the room alone.
10. A bay belongs to one floor. A bay through two stories is one bay on each floor.
11. The schema change is one optional field on the floor, published as a revision of version 19.
    It needs no migration.

## 4. The record

### 4.1 Fields

The record lives in `core/model/bay.ts` and a floor lists its bays in `Floor.bays`. The field is
absent when a floor has none, as `roofs` and `porches` are.

| Field           | Meaning                                                                                                                                                               |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`            | The id of the bay.                                                                                                                                                    |
| `type`          | An id in the bay type registry (section 4.2).                                                                                                                         |
| `hostWallId`    | The wall the bay stands on. It is a wall of the same floor.                                                                                                           |
| `position`      | Millimeters from the start of the host wall to the middle of the bay, along the wall. An opening stores the same value.                                               |
| `side`          | The side of the host wall the bay projects from: `positive` is the left of the wall from its start to its end.                                                        |
| `width`         | Millimeters between the two points where the bay meets the centerline of the host wall.                                                                               |
| `depth`         | Millimeters from the centerline of the host wall to the centerline of the front of the bay. With `endDepth`, the depth at the side nearer the start of the host wall. |
| `endDepth`      | Canted and box forms only, optional. The depth at the side nearer the end of the host wall, when it differs from the other side. A bow ignores it.                    |
| `sideAngle`     | Canted form only. Degrees between a side facet and the host wall, from 15 to 89. It holds for both sides unless `endSideAngle` is present.                            |
| `endSideAngle`  | Canted form only, optional. The angle of the side facet nearer the end of the host wall, when it differs from the other side.                                         |
| `segments`      | Bow form only. The count of facets, from 3 to 9.                                                                                                                      |
| `support`       | Optional. `bracket` marks an oriel. Absent means the bay stands on the ground or on the bay below it.                                                                 |
| `headHeight`    | Optional. Millimeters from the floor to the underside of the head. Absent means the opening runs to the ceiling.                                                      |
| `wallThickness` | Optional. The thickness of the facet walls. Absent means the thickness of the host wall.                                                                              |
| `glazing`       | Optional. The default window of the bay, which new facets take (section 4.4).                                                                                         |
| `facets`        | Optional. One entry for each facet, in facet order, with the window of that facet (section 4.4). Absent means blank facets.                                           |
| `extensions`    | Optional. Third-party data, as on every other record.                                                                                                                 |

Walls are stored by their centerlines, so width and depth are too. A user does not have to think
in centerlines. The inspector shows and accepts every length at the outer or the inner face of the
walls (section 9.2).

The record stores side angles and not facet lengths. A bay that is widened or deepened then keeps
its angles, which is what makes it a 45 degree bay or a 30 degree bay. The lengths of the facets
follow from the width, the depth, and the angles, and the inspector accepts each of them, so a bay
measured on site with a tape can be entered as measured.

The two side facets can differ. `sideAngle` alone gives a symmetric bay. With `endSideAngle` the
side nearer the end of the host wall has its own angle and so its own length. The front facet
takes what is left of the width, so it can be shorter or longer than the sides.

The two sides can also reach out by different amounts, as they often do on an old house. With
`endDepth` the front runs from `depth` at the start side to `endDepth` at the end side and stands
at a small angle to the host wall. That angle follows from the two depths and is not stored
(ADR-0300). Without `endDepth` the front is parallel to the host wall.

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

Changing the type of a placed bay keeps its host, position, side, width, depths, and default
window, and resets the values that define the type (the angles or the facet count) to the defaults
of the new type. Openings convert the same way (ADR-0121). A change between the canted form and
the box form keeps the facet windows, since both forms have three facets. A change to or from a
bow gives every facet the default window. A bay with two depths that changes between the canted
form and the box form keeps what both depths read at the face of "Measure at" (section 9.2). A
change to a bow keeps one depth, the greater of the two. A change from a bow keeps its `depth` and drops an `endDepth` that it carries.

Paint keeps its place on the bay (ADR-0306). The paint of the two end facets stays on the end facets,
and each facet of the new front takes the paint that was at its place on the old front. Paint that has
no place left is removed. The inspector then says under the Type field how many facets lost their
paint, and one undo brings back the type and the paint. A finish area that names a facet moves by the
same rule in the same step (ADR-0306, decision 9).

### 4.3 The facets

Facet geometry is a pure function of the record and the host wall. Take the point of the host wall
centerline at `position` as the origin, measure `u` along the wall and `v` outward on `side`. Let
`w` be the width, `ds` the depth at the start side (`depth`), and `de` the depth at the end side
(`endDepth`, or `depth` when the bay stores none):

- **Canted.** With `rs = ds / tan(sideAngle)` for the start side and `re = de / tan(endSideAngle)`
  for the end side, the corners are `(-w/2, 0)`, `(-w/2 + rs, ds)`, `(w/2 - re, de)`, and
  `(w/2, 0)`. Without `endSideAngle`, the end side has the angle `sideAngle`. The front facet runs
  `w - rs - re` along the wall. Its length is the distance between its two corners, and its angle
  to the host wall is `atan((de - ds) / (w - rs - re))`.
- **Box.** The canted layout with `rs` and `re` at 0.
- **Bow.** With `d` for `depth`, the corners lie on the arc through `(-w/2, 0)`, `(0, d)`, and
  `(w/2, 0)`, at equal angles. The radius is `(w²/4 + d²) / (2d)`. With an odd facet count the
  middle facet is a chord, so the built depth is a little less than `d`.

The sample bay of this document is canted, 2400 mm wide and 600 mm deep at 45 degrees. Its front
facet is 1200 mm long and each side facet is about 849 mm long. With an end side at 60 degrees
the same bay has an end side of about 693 mm and a front of about 1454 mm.

Facets are numbered from 0 at the end nearer the start of the host wall. Each facet has a stable
id, `bay:<bay id>:facet:<n>`. The id is used wherever a wall id is used: in the wall network, in
the scene, and in paint keys.

### 4.4 The windows

Each facet has its own window setting, and a facet can have none. `facets` lists one entry for
each facet. An entry holds an optional `window` and optional `extensions`. An entry with no
`window` is a blank facet. A `window` holds:

| Field        | Meaning                                                                                                                                                                                                                                                                       |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `type`       | A window type from the element type registry, such as `double-hung-window`.                                                                                                                                                                                                   |
| `width`      | Optional. The width of the window. Absent means the window fills the facet less the jamb at each end, and follows the facet when the bay is resized.                                                                                                                          |
| `height`     | The height of the window.                                                                                                                                                                                                                                                     |
| `sillHeight` | The height of the sill above the floor.                                                                                                                                                                                                                                       |
| `offset`     | Optional. Millimeters from the middle of the clear span between the posts of the facet to the middle of the window, along the facet centerline, positive toward the end of the host wall. Where both posts are equal, that is the middle of the facet. Absent means centered. |

`glazing` is the default window of the bay. It holds a `type`, a `height`, a `sillHeight`, and a
`jamb`, which is the least solid wall kept at each end of a facet of a canted or box bay. Where a
corner needs more wall than that to clear its miter, that end keeps the miter floor instead. A bow
sizes its posts by sash type. Section 11 gives both rules. New facets take the default:
every facet when a bay is placed, the added facets when the facet count of a bow rises, and every
facet after a change to or from a bow. The default is copied into the facet. A later change of the
default leaves the existing facets as they are, and the inspector has an action that applies the
default to all facets.

Derivation makes one window for each facet that has a setting. The window has the id
`bay:<bay id>:window:<n>`, where `n` is the number of its facet, and it is hosted on that facet. A
window that no longer fits its facet after the bay is resized is moved and then narrowed in
derivation, as an opening on a shortened wall is. A facet too short for the smallest opening width
gets no window, and its setting stays in the record.

The owner wants three ways to glaze a bay, though not all in this version. This version builds
the second:

1. One rule for the whole bay. The default window and the apply-to-all action give this.
2. A setting for each facet. This is `facets`.
3. Windows that the user places on a facet with the Window tool. This comes later and needs no
   change to the file format. A placed window will be an ordinary opening in `Floor.openings`
   whose `hostWallId` is the id of a facet, and the bay will be its host in the host relation
   (section 5). The facet ids are fixed by this design for that reason. This version skips an
   opening whose host it does not find and keeps the record. A pair of windows in one facet waits
   for placed windows.

### 4.5 Rules

The command handlers hold the rules (ADR-0179). Each refusal has its own message.

1. The host wall exists on the floor of the bay.
2. The bay fits on its wall: both ends lie on the wall, at least one wall thickness from each end.
3. The width is at least 600 mm, and each depth at least 150 mm. When only one side of a bay with
   two depths is too shallow, the message names it as the left or the right side.
4. The facets close. The front facet of a canted or box bay is at least 300 mm long. It stands
   within 30 degrees of the line of the host wall, and each side turns at least 15 degrees at its
   front corner. For a bow the depth is at most half the width.
5. Each side angle is from 15 to 89 degrees. The facet count of a bow is a whole number from 3
   to 9.
6. The span of the bay on its wall overlaps no opening and no other bay on that wall, each where
   it is drawn.
7. No other wall meets the host wall inside the span of the bay.
8. An oriel is not on the lowest floor.
9. A facet window that a command sets fits its facet: it is at least as wide as the smallest
   opening, and it leaves the jamb at each end, or the miter floor of that corner where the floor
   is larger (section 11). Only a window with its own `width` can be refused
   for its width. A window with no `width` on a facet too short for the smallest opening is kept
   in the record, and nothing is drawn for it (section 4.4).

A change to a bay is refused only for a rule that the change breaks or breaks further. A bay that
another edit left in a bad place can still be edited. The same holds for a facet window that a resize
left too wide or off its facet: its height, type, and sill can change, and it can be made narrower in
steps (ADR-0323).

The opening rules gain the mirror of rule 6: an opening cannot be placed, moved, or widened into
the span of a bay. A dragged opening stops at a bay as it stops at a neighboring opening, and one
given a wider width slides clear of it (ADR-0122).

### 4.6 Commands

- `floor/add-bay` adds a bay with all its values.
- `floor/set-bay` changes values of one bay, the default window among them. The inspector uses
  it.
- `floor/set-bay-facet-windows` sets or clears the window of one or more facets of a bay. The
  inspector uses it for one facet and for the apply-to-all action.
- `floor/move-bay` sets the position along the wall. A run of moves in one transaction is one undo
  step.
- `floor/set-bay-type` converts the type (section 4.2).
- Removal goes through the shared remove operation of the element kinds (ADR-0263).

Each command is one undo step, and each handler replaces the `floors` slice with new objects, as
every handler does.

### 4.7 Schema and file format

`Floor.bays` is a new optional field, so it is published as revision 5 of schema version 19
(ADR-0178). Revision 4 holds the profile of a porch roof. The bays need no migration step, and a file saved before this change opens as before. The
work on #1543 adds the bay, its facet entries, and its window settings to
`core/model/known-keys.json`, publishes
`schema/19/revision-5/vernacular.schema.json`, regenerates the validators, and adds the bay to
section 4.1 of the format specification with two invariants: `hostWallId` names a wall of the same
floor, and `facets` has one entry for each facet. A reader treats a missing entry as a blank facet
and keeps an entry beyond the facet count without using it.

`endDepth` is a later optional field, published as revision 13 of version 19 (ADR-0300). It needs no
migration step either.

The garden window adds one more optional field, `projection` on an opening, in the same revision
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

| Change to the host wall                         | What the bay does                                                                                                                                                                                              |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The wall moves                                  | The bay moves with it.                                                                                                                                                                                         |
| An end of the wall moves                        | The bay keeps its distance from the end that stays, as a door or a window does (ADR-0320). If the wall is now too short at that place, derivation slides the bay back onto the wall.                           |
| The wall becomes shorter than the bay           | The bay is set aside: derivation leaves the host wall whole and makes no facets. The record stays, and the bay returns when the wall is long enough.                                                           |
| The wall is removed                             | The bay is removed in the same undo step.                                                                                                                                                                      |
| Another wall is drawn to meet it inside the bay | The new wall ends in the open stretch and does not divide the room, which stays one room. Wall drawing has no rule that refuses this. Rule 7 stops a bay from being placed or moved onto an existing junction. |

The plan marks a set-aside bay with a short dashed mark on its wall so that it can still be
selected, changed, or deleted, and the plan geometry lists its id among the set-aside items.

Walls are not split by a command today. A wall that another wall crosses stays one record, so a
bay never has to choose between two halves of its host.

## 6. Derivation

### 6.1 Expansion

A pure function in `core/bay/` expands the bays of a floor. For each bay that fits, it returns:

- the facet walls, each with an id, a centerline, a thickness, and the construction profile of the
  host wall;
- the windows, each an opening record hosted on a facet, one for each facet that has a window
  setting;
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
that gains a bay still bears every face the record names, so the record stays bound. A record
names the faces of its room without the facets of its bays, so a bay that is added, changed, or
deleted leaves its faces as they were and the record stays bound when the bay is deleted.

Records written by the version 19 migration bind by their exact set of wall ids. A bay adds facet
ids to the room's set, which would unbind such a record. The binding therefore counts a facet as
its host wall when it compares wall sets. A record saved with facet faces still binds, and the
next wall edit rewrites it without them.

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
- Each window draws with the plan symbol of its window type, as a placed window does. A blank
  facet draws as plain wall.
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
two stories is two bays, one on each floor (section 16, ruling 6). The floor above a one-story
bay shows nothing of the bay. Its roof, when the user draws one, belongs to the roof element and
draws by the roof rules. The floor below an oriel shows nothing in the first version. A dashed
outline of an oriel overhead is a follow-up.

Stories cover a canted bay and a box bay in each theme, and the end-to-end export samples cover a
canted bay and a bow.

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

### 9.1 Select, move, and delete

- A click on a facet, on one of its windows, or on the open stretch selects the bay. A marquee
  that crosses any of them selects it.
- A drag slides the bay along its host wall. It stops at the ends of the wall, at a wall that meets
  the host wall, at openings, and at other bays. Bays of one wall that are moved together keep
  their spacing and stop together. The arrow keys nudge it along the wall. A drag never changes the depth and never
  moves the bay to another wall.
- Delete removes the bay. The host wall is whole again and the room shrinks back. One undo
  restores all of it.
- The accessible overlay has one proxy for a bay, with its size at the outer face spoken in the
  units of the project, such as "Bay window 1, 2.46 m wide, 60.0 cm deep". A bay with two depths
  speaks the greater one.
- Width and depth handles on the plan are a follow-up. The inspector covers both.

### 9.2 The inspector and measures at the wall faces

`editor/elements/bay/` holds the editor entry and the inspector section.

The owner ruled that what is stored and what is measured are two different things. A person
measures a bay with a tape along the outside or the inside of its walls, so the inspector shows
and accepts lengths there. A "Measure at" choice at the top of the size fields picks the outer
face or the inner face. It starts on the outer face and holds for the session. It is not saved in
the plan file.

The size fields come in this order:

1. The depth, from the chosen face of the host wall to the same face of the front. A bay with two
   depths shows the greater one.
2. The length of each facet along the chosen face. A canted or box bay shows the left side, a lock
   button, the right side, and then the front. Left and right are as seen from inside the room,
   facing the bay, and a line above the two side fields says so. A bow shows one length, which all
   its facets share, and it cannot be typed.
3. The width. At the outer face it is the distance between the two outside corners where the bay
   meets the wall. At the inner face it is the clear opening in the room wall.
4. On a canted bay, the left side angle and the right side angle. With the lock off, the left side
   depth and the right side depth follow. A bow shows the facet count here.

A pure function in `core/bay/` gives these measures from the record and the host wall. It uses the
mitered corners that the wall footprints use, so a measure in the inspector matches the drawn
wall. A second function turns a typed measure into stored values. Each typed value holds some
values and lets others follow:

| Typed value   | Stays                                            | Follows                                             |
| ------------- | ------------------------------------------------ | --------------------------------------------------- |
| Depth         | The width and both angles                        | The side lengths and the front length               |
| A side length | The depth, the width, and the other side         | The angle of that side, and the front length        |
| Front length  | The depth and both sides                         | The width. The middle of the bay stays where it is. |
| Width         | The depth and both sides                         | The front length                                    |
| A side angle  | The depth, the width, and the other side         | The length of that side, and the front length       |
| A side depth  | The other side depth, the width, and both angles | The length of that side, and the front length       |

A side of a box bay stands square to the wall, so a length typed for it is the depth of that side
and its angle stays. On a bay with two depths, "the depth" in this table means both of them: a
typed depth moves both by the same amount, and every other value but a side depth leaves both as
they read at the chosen face.

With the lock on, a left side length or a left side angle sets both sides, so the other side
follows too.

A depth change keeps the angles, so it changes the side lengths. A user who enters tape measurements
types the depth first, then the sides, then the front, which is why the fields stand in that order.

The lock button is labeled "Keep both sides equal". It is on for a canted or box bay that stores no
second angle and no second depth. While it is on, the right side and the right side angle are
read-only and say that they follow the left side. They still take focus. When the lock turns on, an
unfinished or refused entry in either field is dropped.

A press while the lock is on releases it. That stores nothing and makes all side fields editable.
The next typed side of a canted bay stores two angles, and that of a box bay stores two depths. A
bay that stores two angles or two depths shows the lock off, even when the two are equal, whether
they came from the file, a typed value, or an undo. A press then gives both sides the angle and the
depth of the left side, in one undo step. If the right side was different, a status line under the
button gives the new length, for example "Right side set to 0.693 m to match the left side." If a
rule refuses the press, the lock stays off and the inspector shows the message of the rule. On a
released bay that still stores one angle and one depth, a press turns the lock on and stores
nothing. That press also ends the message about a refused right side angle, whose entry it drops.
The message about any other refused entry stays.

The status line empties at the next change of the bay, undo and redo included, at the next press
of the lock, and when "Measure at" changes, because its length belongs to one face. A release
lasts while the bay stays selected. A change to a bow, which has no sides, also ends it. The lock is
not stored: the optional `endSideAngle` and `endDepth` (section 4.1) already say whether the sides
differ.

For the sample bay with walls 150 mm thick, the inspector shows a width of 2462 mm, a front of
1262 mm, and sides of 849 mm at the outer face, and a width of 2338 mm, a front of 1138 mm, and
sides of 849 mm at the inner face. The depth is 600 mm at both, because the facet walls are as
thick as the host wall.

The window fields follow. A facet picker names the facets as the size fields do (a bow numbers
them from the left). For the picked facet the inspector has a window switch, the window type, the
width (empty means the window fills the facet), the height, the sill height, and the position.
The position is the distance from the left end of the facet to the near edge of the window, along
the chosen face. It is read from the window as drawn, so a window that was moved or narrowed to fit
shows where it is. The stored width and offset stay. A typed position sets the offset of the drawn
window. One that the drawn window cannot take is refused. The field is blank when the facet draws no
window. A separate group holds the default window of the bay (type, height, sill height, and jamb)
with the action that applies it to all facets.

The last fields are the type, the support, and the head height. Lengths show in the units of the
project. A value that a rule refuses leaves the bay as it was and shows the message of the rule. A
length typed for a bow that no size of the bow reads within 1 mm is refused with "No bow window on
this wall can have that size".

A bay of a type that is not registered opens in the inspector as a canted bay, as it is laid out. A
side with no stored angle shows 90 degrees. The type list shows its stored id until another type is
chosen (ADR-0323).

## 10. The Bay window tool

The tools panel gains a Bay window tool in the period section, registered through the tool
registry (ADR-0272).

- The options of the tool hold the type and the preset. They start on a canted bay at 45 degrees
  and remember the last choice for the session.
- A preview follows the pointer along the nearest wall at the default size. It sits on the outer
  side of an outer wall. On a wall with a room on both sides it sits on the side of the pointer.
- A place where a rule refuses the bay shows the preview as refused, with the message of the rule.
- A click places the bay and selects it. That is one undo step, and the room grows at once. A
  placed bay has equal sides and the default window in every facet. The inspector changes both.
- The keyboard path follows ADR-0115: choose a wall, move the candidate along it, flip its side
  with `F`, place, and cancel. The flip holds while the candidate moves and ends when a bay is
  placed or the tool is left. While the tool is armed, `F` belongs to the tool and does not fit
  the view to the content. The Fit to content button still does.
- A journey test places a bay and reads the larger area.

## 11. The bow window

A bow is the `bow-window` type. Its facets lie on an arc (section 4.3) and are equal in length.
Each takes the default window, and each can then have a different window or none. Otherwise a bow
is a bay like any other: the host relation, the open stretch, rooms and area, the plan, the
export, selection, the inspector, and the tool are the same. The inspector shows the facet count
where a canted bay shows the side angles.

The width of the post between two facets of a bow depends on the sash type. The post is one
member, centered on the corner where the two facets meet, and each facet gives half of it. The
jamb of a facet (section 4.4) starts as half a post at a shared end and as a whole jamb at the
host wall, and the miter floor below can raise it:

- A post is 100 mm where either facet beside it has a hung sash, double-hung or single-hung. It is
  a box mullion that hides the sash weights, and each facet starts with 50 mm of it.
- A post is 50 mm where neither facet has a hung sash (fixed, casement, sliding, or blank). It is a
  slim solid mullion, and each facet starts with 25 mm of it.
- At the host wall the end facet starts with the whole jamb of its own sash: 100 mm for a hung
  sash and 50 mm otherwise. Nothing shares that member.
- No jamb is less than the miter floor of its corner, which is the miter setback plus 12.5 mm.
  Where two walls meet at an angle, the shorter of their two faces stops short of the corner of
  the centerlines, and the setback is that distance measured along the facet. A void that came
  closer to the corner than that would fold the wall face over in the 3D view. The 12.5 mm is a
  stout glazing bar of wall past the corner of the shorter face.
- A 100 mm post becomes a 50 mm post, both halves, where either facet beside it would have less
  than 100 mm of glass with the box post. The glass of a facet is its length on the centerline less
  its two jambs, and the check reads each jamb after the miter floor. An end facet that would have
  less than 100 mm also drops its jamb at the host wall from 100 to 50 mm. The check reads the
  posts before any drop, so one drop never causes another, and a dropped post still keeps the
  miter floor. Small bows, with facets under about 200 mm, reach this guard through the posts
  alone. A deep bow or a thick wall can reach it through the floor as well.

The setback depends on the corner. Take `t` as the thickness of the facet walls, which is the
`wallThickness` of the bay or else that of the host wall, and `h` as the thickness of the host
wall:

- Between two facets both walls are `t` thick and the room face is the shorter one. The setback
  is `(t / 2) * tan(turn / 2)`, where `turn` is the change of direction at the corner.
- At the host wall the end facet leaves the line of the host wall at the angle `a`. For a bow, `a`
  is half the angle of the arc less half the turn between facets. For a canted bay it is the side
  angle at that end, and for a box bay it is 90 degrees. The setback is
  `|h - t * cos(a)| / (2 * sin(a))`. The shorter face is the exterior face when `h` is greater
  than `t * cos(a)` and the room face otherwise. When `h` equals `t`, this comes to
  `(t / 2) * tan(a / 2)`, the same form as between facets.
- `h` is the effective thickness of the host wall: the total of its construction profile where it
  has one, as the wall footprint and the inspector read it. The stored `thickness` can differ.

Canted and box bays keep the miter floor too. Each end of a facet keeps the larger of the `jamb` of
the `glazing` and the floor of that corner. The two sides of a canted bay can stand at different
angles, so each corner takes the angle of its own side. Without the floor, the wall beside a window
of a thick-walled bay folds over into the window frame in the 3D view. A bay on 150 mm walls whose
facets take the thickness of the wall is not affected, because its floor stays under 150 mm at every
side angle.

On thick walls the floor narrows a window, and a facet can lose its window. Where less than the
smallest opening, 50 mm, is left between the two floors, nothing is drawn and the record keeps the
setting (section 4.4). A box bay 450 mm deep, the depth of its preset, draws no side windows once its
walls and the host wall pass 375 mm.

Every corner takes the floor, including one that would not fold. The wall footprint cuts a wall end
square where the mitered corner would lie farther from the corner of the centerlines than twice the
thickness of the thinner wall. That happens at the host wall when the two thicknesses are far apart
or the side is shallow, for example at a 30 degree side with 100 mm facet walls on a 316 mm host
wall. A window there is narrower than it has to be, and it can be lost. Only facet walls with a
`wallThickness` of their own reach this case, and no field in the app sets one. ADR-0280 records why
this is accepted.

On a 150 mm wall the three bow presets have setbacks of about 11 mm between facets and 17 to 28 mm
at the host wall. Each floor stays under its post jamb (23.5 against 25 mm, and at most 41 against
50 mm), so their windows are as the post rule gives them. A deep bow of few facets, a thick host
wall, or facet walls of a thickness other than the host wall's can raise a jamb past its post.

The owner chose this rule on 2026-12-21. A ruling of 2026-12-22 settled that the figure is the
whole post and not one jamb at each facet end. Period joinery texts support the rule but give no
figure for a bow in particular. A cyclopedia of carpentry and building of about 1907 calls a
casement mullion "much narrower" than a double-hung one, and a construction treatise of the same
era puts the space between pulley stiles at 4 to 5 inches (100 to 125 mm). Solid casement
mullions run from 50 to 95 mm in the sources, and 50 mm is the slim end of that range.
Confidence is low to moderate. The miter floor followed on 2026-12-22 (ADR-0280, note of that
date).

The width of a window here is the void in the wall, and its sash stiles, 60 mm each, stand inside
that width. Glass to glass across a post is the post plus two stiles: 220 mm across a box post and
170 mm across a solid one. The first draft kept 150 mm at each facet end, 300 mm of solid wall
between two windows. At that width the sample bow has 222 mm of clear span per light and an 8 or
9 facet bow has none. The 150 mm jamb stays for the canted and box bays, and the miter floor
raises it only where a corner needs more. A bow does not read the `jamb` of its `glazing`.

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
presets were first set. Lengths are in millimeters, as stored at wall centerlines. The inspector
shows them at a wall face (section 9.2), so the first preset reads as 2462 mm wide at the outer
face of walls 150 mm thick.

| Type and preset        | Width | Depth | Shape           | Window               | Sill | Height | Where it is typical                                                  |
| ---------------------- | ----- | ----- | --------------- | -------------------- | ---- | ------ | -------------------------------------------------------------------- |
| Canted bay, 45 degrees | 2400  | 600   | front 1200      | `double-hung-window` | 600  | 1500   | Victorian and Edwardian houses, on one or two stories                |
| Canted bay, 30 degrees | 2400  | 450   | front about 840 | `double-hung-window` | 600  | 1500   | Shallow bays of the interwar years and later                         |
| Canted bay, oriel      | 1800  | 450   | front 900       | `double-hung-window` | 600  | 1500   | Upper floors of Gothic Revival, Queen Anne, and Tudor Revival houses |
| Box bay                | 1800  | 450   | square          | `double-hung-window` | 600  | 1500   | Tudor Revival and postwar houses                                     |
| Box bay, on brackets   | 1800  | 450   | square          | `double-hung-window` | 600  | 1500   | Craftsman bungalows, often under a small roof of their own           |
| Bow window, 4 lights   | 2000  | 300   | 4 facets        | `casement-window`    | 750  | 1350   | Narrow bows of town houses and small parlors                         |
| Bow window, 5 lights   | 2400  | 450   | 5 facets        | `casement-window`    | 750  | 1350   | Early republic town houses, and Colonial Revival to postwar houses   |
| Bow window, 6 lights   | 2800  | 650   | 6 facets        | `casement-window`    | 750  | 1350   | Wide bows of larger town houses and Colonial Revival houses          |
| Garden window          | 900   | 350   | box             | `garden-window`      | 1050 | 900    | Postwar kitchens, above the counter                                  |

The jamb default is 150 mm for the canted and box bays, and the miter floor of section 11 can
raise it at a corner. A bow does not take it; its jamb follows the post rule of section 11, half a
post at a shared end. The three bow presets keep the width of
one light, about 520 to 530 mm on the centerline, so a bow of more lights is wider and deeper: a
period bow keeps one light size and one curve. Every bay default puts the window head at 2100 mm.
Every facet of a new bay takes the window of its preset, and the user can then change or remove
the window of any facet.

The tool starts on the canted bay at 45 degrees whatever the period of the project. Choosing the
first type from the period of the project is a follow-up.

## 15. The ten questions of #790

| #   | Question                                    | Answer                                                                                                                                                                                                   | Options not taken                                                                                                                                                                                               |
| --- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | What is it in the document?                 | A new kind of element, stored on its floor and tied to its host wall. It uses the host relation, which this work builds.                                                                                 | An opening type that carries a footprint: an opening would then hold walls and other openings. A group of real walls and openings: a move or a resize would have to rewrite several records and keep them true. |
| 2   | How is it made, and what does the user set? | Placed on a wall like a window. The user sets the type, the depth, the facet lengths or the side angles, the width, the facet count of a bow, the support, the head height, and a window for each facet. | Drawing the facets by hand and grouping them.                                                                                                                                                                   |
| 3   | Is a bow an arc or facets?                  | Equal straight facets on an arc.                                                                                                                                                                         | An arc, which waits for curved walls (#80).                                                                                                                                                                     |
| 4   | What happens to the host wall?              | It is open over the full width of the bay, in derivation only. An optional head keeps a band of wall above.                                                                                              | Keeping the wall with a cased opening, which makes the bay a room of its own. Splitting the stored wall in two.                                                                                                 |
| 5   | Do the room and the area grow?              | Yes. The facets are walls of the wall network, so the room walk and the thickness-aware area take them in unchanged.                                                                                     | A footprint polygon added to the room after derivation, which every reader of rooms would have to know about.                                                                                                   |
| 6   | What does the plan show?                    | Facets as walls, a window symbol in each, the host wall open, and dashed head lines. Other floors show nothing.                                                                                          | One special bay symbol. A hidden-line outline on the floors above and below, which is a follow-up for the oriel.                                                                                                |
| 7   | Are oriel and garden windows in?            | Yes, by the owner's decision. An oriel is a support setting of a bay. A garden window is a window type with a projection.                                                                                | Leaving both for 1.0.                                                                                                                                                                                           |
| 8   | Schema and registry?                        | One optional field, `Floor.bays`, as revision 5 of version 19, with no migration. A new bay type registry. The garden window is an entry of the element type registry.                                   | A new schema version with a migration step. Bay types as a closed list in the schema.                                                                                                                           |
| 9   | Floor slab, roof, and 3D wall?              | The slab and the ceiling follow the room. The walls are built by the wall builder from the facet nodes. The roof is a roof element that the user draws.                                                  | A bay builder in `engine/` that makes its own walls. A roof made by the bay.                                                                                                                                    |
| 10  | Does it wait for #687 or #688?              | No. It uses the descriptors and registries that have landed, and it builds the host relation itself. It passes the open stretch through the three wall graph builders of today.                          | Waiting for the unified kernel.                                                                                                                                                                                 |

A house that already has a bay drawn by hand as angled walls keeps working. Its
rooms, area, plan, and 3D view derive as they do today, and nothing converts it. A command that
turns three or more selected walls into a bay is possible, because the record is measured at
centerlines with an angle and a depth for each side, and so can describe such walls exactly while
their front is within the limits of section 4.5. It is not part of this work (section 16, ruling 8).

## 16. Owner rulings

The owner ruled on the eight open choices of this design on 2026-12-18. The sections above carry
the rulings.

| #   | Choice                             | Ruling                                                                                                                                                                                                                                                                         |
| --- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | How a bay is stored                | One bay record on the floor, with derived facets and windows. The record has to allow side facets of unequal size, a front facet of another size than the sides, windows that differ between facets, and facets with no window (sections 4.1, 4.3, and 4.4).                   |
| 2   | Who builds the host relation       | The bay work, in its first cycles (section 5).                                                                                                                                                                                                                                 |
| 3   | Windows in the facets              | All three forms are wanted eventually: one rule for the bay, a setting for each facet, and windows that the user places. This version stores a setting for each facet with a default for the bay. Placed windows can follow without a change to the file format (section 4.4). |
| 4   | The oriel                          | A support setting that any bay can have (section 12).                                                                                                                                                                                                                          |
| 5   | The garden window                  | A window type with a projection (section 13).                                                                                                                                                                                                                                  |
| 6   | A bay through several stories      | One bay record on each floor, with no link between them.                                                                                                                                                                                                                       |
| 7   | Where width and depth are measured | What is stored and what is measured are two different things. The inspector shows and accepts the facet lengths, the width, and the depth at the outer or the inner face, and the user picks the face. The file stores centerlines (section 9.2).                              |
| 8   | Bays drawn by hand                 | They stay as they are. A convert command is a follow-up issue.                                                                                                                                                                                                                 |

Two further questions were closed by later owner rulings. The front facet of a bay stayed parallel
to its host wall in the first release, and a skewed front was left to a follow-up issue (#1725).
ADR-0300 is the design of that follow-up, and sections 4 and 9.2 describe it. The "Measure at"
choice starts on the outer face, holds for the session only, and has no stored setting.

## 17. Changes to the sub-issues

- #1543 also builds the host relation (section 5), and does not wait for #688. It needs a schema
  revision, not a migration. Its record has an angle for each side and a window setting for each
  facet, and it adds the command that sets facet windows.
- #1544 takes over the facet walls, the windows, and the open stretch as derived wall and opening
  nodes. The 3D view shows the bay from this sub-issue on.
- #1545 becomes smaller. The facets and windows already draw. It adds the bay kind with its node,
  the dashed head lines, the set-aside mark, the open stretch in the SVG wall strokes, stories,
  and the export sample. Other floors show nothing.
- #1546 gains the measures at the wall faces and the window fields for each facet (section 9.2).
- #1547 stands as written. The tool gains `F` to flip the side (ADR-0280, note of 2026-12-21).
- #1548 is the bow form in the layout function, its rules, its inspector field, and its preset. It
  does not wait for #80.
- #1549 is the list in section 8, not a wall builder for bays.
- #1550 is the support setting with its rule and preset, and the garden window as an opening type
  with a projection. The `projection` field goes into the same schema revision as the bays.

## 18. Out of scope

- The roof over a bay (#1034, #1556), and any roof that a bay makes for itself.
- Brackets, corbels, and trim of a bay in 3D, and the glazed box of a garden window in 3D.
- Curved glass and true arcs (#80).
- Side facets that lean inward, and bow facets of unequal length.
- Bays at a corner of two walls, and turrets.
- Windows placed on a facet with the Window tool, and so a pair of windows in one facet. The file
  format is ready for them (section 4.4).
- A link between the bays of a bay that runs through several stories.
- A window seat, and a lower ceiling inside the bay.
- Width and depth handles on the plan, and a highlight of the picked facet.
- A dashed outline of an oriel on the floor below.
- A porch edge that attaches to a facet. Porch attachment reads drawn walls only.
- A convert command for bays drawn by hand.
- Choosing the starting type from the period of the project.

Each item that is not already tracked gets an issue now that the design is approved.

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
- The 3D wall build moves only the end columns of a wall face to the miter, and it assumes that the
  corners of a void lie inside the miter. Where the jamb of a facet is smaller than the setback of
  the miter, half the wall thickness times the tangent of half the turn at the corner, the void
  passes the face corner on the room face and the strip between them folds over. Halved bow posts
  bring this within reach on 150 mm walls: a 3 facet casement bow deeper than 0.26 of its width, a
  4 facet one deeper than 0.375, and the sample casement bow once its facet walls pass 346 mm.
  The three bow presets are clear, with setbacks of about 11 mm against 25 mm. The miter floor of
  section 11 keeps each facet end of every bay form at least 12.5 mm past the miter setback of its
  corner, at the host wall as well as between facets. It does not cover a corner where two bays
  touch. The floor there reads the host wall as the neighbor, but the end facet meets a facet of the
  other bay, so a window near that corner can still fold.
- A measure at a wall face depends on the wall thickness. When the facet walls and the host wall
  differ in thickness, a change of either thickness changes what the inspector shows and leaves
  the stored values alone. A test pins the sample numbers of section 9.2 at both faces.
