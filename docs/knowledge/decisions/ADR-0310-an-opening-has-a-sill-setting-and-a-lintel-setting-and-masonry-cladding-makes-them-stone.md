---
slug: decisions/ADR-0310-an-opening-has-a-sill-setting-and-a-lintel-setting-and-masonry-cladding-makes-them-stone
title: 'ADR-0310: An opening has a sill setting and a lintel setting, and masonry cladding makes them stone'
type: decision
tags:
  [openings, sills, lintels, masonry, cladding, finishes, registries, core, engine, editor, schema]
related:
  [
    decisions/ADR-0296-a-cladding-is-a-finish-on-the-outdoor-faces-of-a-wall-with-one-default-for-each-story,
    decisions/ADR-0130-finishes-system-architecture,
    decisions/ADR-0178-schema-version-and-revision,
    decisions/ADR-0006-registry-pattern,
    decisions/ADR-0218-exterior-walls-follow-the-rooms-along-the-wall,
    decisions/ADR-0297-the-top-of-a-wall-is-cut-to-the-roof-over-it,
    decisions/ADR-0280-a-bay-window-is-a-hosted-element-kind-whose-facets-are-derived-as-walls-and-openings,
  ]
sourceFiles:
  [
    docs/specs/2026-06-29-finishes-system.md,
    docs/specs/2026-06-10-vernacular-floor-plan-format.md,
    core/model/types.ts,
    core/model/factories.ts,
    core/registries/element-types.ts,
    core/registries/opening-kind.ts,
    core/scene/scene-graph.ts,
    core/scene/opening-void.ts,
    core/scene/opening-fill.ts,
    core/scene/opening-projection.ts,
    core/commands/handlers/opening-commands.ts,
    engine/scene/opening-fill-builder.ts,
    engine/scene/opening-stone-builder.ts,
    engine/scene/cut-top-edges.ts,
    engine/scene-view/opening-element-builder.ts,
    engine/materials/material-provider.ts,
    engine/materials/role-appearance.ts,
    editor/elements/opening/opening-inspector.tsx,
    editor/plan/draw-opening.ts,
    editor/plan/drawable-openings.ts,
  ]
status: current
updated: 2026-12-28
---

# ADR-0310: An opening has a sill setting and a lintel setting, and masonry cladding makes them stone

## Status

Current. It is the design of issue #1651 and was written before any of it was built. All eleven
decisions are built now. It refines decision 12 of
[[ADR-0296-a-cladding-is-a-finish-on-the-outdoor-faces-of-a-wall-with-one-default-for-each-story]]:
that record gave an opening one setting with three states, and this one gives the sill and the
lintel a setting each. The rule for the default is unchanged. The section "Sills and lintels on
openings (#1651)" of `docs/specs/2026-06-29-finishes-system.md` is edited to match.

Every choice below was taken without a ruling from the owner, as the best end state for someone
who models an old house. The sizes in decision 3 are starting values for the owner to check.

The build plan is `docs/plans/2026-12-24-add-stone-sills-and-lintels.md`.

## Context

A window in a brick or stone wall sits on a sill and under a lintel or an arch, and dressed
stone is a common material for both. Without them a brick house in the 3D view looks like a box
with holes cut in it. Issue
#1651 asks for both on the outward face of an opening, with a height, a projection, and an
extension past the jambs, defaults from a registry, and a way to turn them off.

ADR-0296 settled which openings get them by default: those whose outdoor face draws a registered
cladding of `brick` or `stone`. It left the sizes, the stored form, and the geometry to this
issue.

What the code offered when this was written:

- An `Opening` stores a type, a host wall, a position, a width, a height, a sill height
  (the bottom of the opening above the floor), and an optional projection for a window that
  stands out from its wall. It has no trim of any kind. The trim profile registry covers interior
  casings and baseboards only.
- The opening node of the scene graph is derived from the floor alone and cached by the
  `Opening` object and its host wall. The derivation does not see the paint store, so it cannot
  know the cladding.
- The 3D fill of an opening (leaf, sash, glass) is a group of boxes in the frame of the opening:
  along the wall, up from the floor line, and across the wall. A projecting window is drawn on
  the plan as an outline outside the outer face.
- A bay window is not stored as openings. Its facet windows are derived from the bay each time,
  so a setting cannot be stored on one of them.
- The exported plan draws no finish and gets no paint store.

## Decision

### 1. The sill and the lintel each have a setting

`Opening` gains two optional fields, `sill` and `lintel`. Each is absent, `{ kind: 'none' }`,
or `{ kind: 'stone' }` with three optional sizes. Absent means "follow the cladding". A stored
value holds whatever the cladding is.

One setting for both parts would have matched the issue text. It was rejected because the two
parts differ on real houses: a brick house often has stone lintels over brick or wood sills, and
a door has a lintel and no window sill. Two settings also leave room for the kinds that come
later. A brick jack arch is a kind of lintel and a brick rowlock is a kind of sill, and neither
fits a single switch.

The `kind` is a fixed list in the schema and not a registry id. A new kind brings its own fields
(an arch has a rise) and its own geometry, so it needs code and a schema revision anyway.

### 2. Sizes are optional on the opening and come from a registry when absent

A stored `stone` may carry `height`, `projection`, and `extension`, in millimeters:

- `height` is the vertical size of the stone.
- `projection` is how far it stands out from the outdoor face. It must be greater than 0, so
  the stone never lies in the plane of the wall face.
- `extension` is how far it runs past each jamb. It may be 0.

A size that is absent comes from the registry at the time of drawing. A plan therefore follows a
later correction of the registry unless the user typed a size.

### 3. The registry holds one entry for each part

`core/registries/sills-and-lintels.ts` has `stone-sill` and `stone-lintel`:

| Entry          | Height | Projection | Extension past each jamb |
| -------------- | ------ | ---------- | ------------------------ |
| `stone-sill`   | 135 mm | 40 mm      | 50 mm                    |
| `stone-lintel` | 203 mm | 20 mm      | 100 mm                   |

The heights are two and three courses of the starting brick of ADR-0296 (three courses are 8
inches). The lintel extension is a bearing of about 4 inches at each end. These are starting
values that read well at the scale of a house model. They are not taken from a cited source, and
the owner should check them.

The stones do not snap to the courses of the brick pattern. The pattern is anchored to the
world and the opening is wherever the user put it.

### 4. A part that follows the cladding is stone on a masonry face, with two rules by type

The default of ADR-0296 stands: a part with no stored setting is stone when the outdoor face
that holds the center of the opening draws a `pattern` treatment whose registered cladding has a
`material` of `brick` or `stone`. Siding, stucco, an image texture, and a bare face give nothing.

Two rules depend on the type of the opening:

- A door gets the lintel by default and no sill. A user can still set `stone` on the sill of a
  door, and it is drawn below the door as a threshold stone.
- An opening with a curved head (round, arched, or lancet) gets no lintel, stored or default. A
  flat stone across the spring of an arch is wrong, and the arch that belongs there is not built
  yet. The stored value stays in the plan and takes effect if the type changes.
- A change of type between a door and a window clears the stored setting of the sill, in both
  directions, together with the sill height and the height that the change resets. The sill of a
  window and the threshold stone of a door are different things, and a sill that was chosen for a
  window would otherwise show as a stone below the floor line of the new door. The opening then
  follows the cladding again, and one choice in the inspector brings the stone back. The stored
  lintel stays, because a lintel is the same thing over a door and over a window. A change from one
  door type to another, or from one window type to another, keeps both settings.

A type that the registry does not know counts as a window with a flat head, which is how its
void is cut.

### 5. The stones go on one outdoor face, or nowhere

The stones are drawn on the outdoor face that holds the center of the opening, found with
`outdoorFaces` and `outdoorFaceAt` of ADR-0296.

- One side of the wall is outdoors there: that side.
- Both sides are outdoors (a wall that stands free in a yard): the side away from the room side
  of the opening, or away from the side it faces when it has no room side.
- Neither side is outdoors (a door between two rooms): nothing is drawn. A stored `stone` stays
  in the plan and shows again if the wall becomes an outer wall.

A facet window of a bay follows the cladding of its facet with the registry sizes. It has no
setting of its own, because it is not stored.

### 6. A stone is a box in the frame of the opening

Each stone is one box. Across the wall it runs from the outdoor face outward by the projection.
Along the wall it spans the width of the opening plus the extension on each side. The sill has
its top at the bottom of the opening, and the lintel has its bottom at the head.

The box is then cut to what the wall allows:

- It stops at the ends of the outdoor face, so it never runs past a corner or onto a part of the
  wall that a neighbor room covers.
- Beside another opening of the same wall that is level with the stone, it stops halfway across the
  gap between the two voids. The neighbor is level when its void, its own sill below its bottom, or
  its own lintel above its head overlaps the band of the stone in height. Its stones count with
  their stored or registry height, and a part that follows the cladding counts as stone. A part that
  is stored as `none`, or that the type of the neighbor never gets, does not count. The test gives
  the same answer from both openings, so two stones that would share space both stop at the middle
  of the gap. Two windows that stand close together get stones that meet and read as one. The
  lintels of a door and a window with slightly different heads do not run into each other, and the
  lintel of a door stops short of the sill of a small high window beside it.
- A part is left out when the void of another opening lies directly above or below within the band
  of the stone, as with a transom over a door. Only the void counts here, and not the stones of the
  other opening. Two openings cannot share a stretch of a wall, so this happens only where a wall
  has no room left and one opening is drawn over another (ADR-0320).
- A lintel stops at the top of the wall above it, the cut top of ADR-0297 included. Where a roof
  leaves less than half of its height at an end of the lintel, that end is cut back to where half
  remains, or to where the roof ends, at most up to the jamb. The lintel is left out only when less
  than half remains over the opening itself. A sill is not shortened: when less than half of it
  remains, it is left out.
- The roof that cuts a wall goes on over the front of the stone, which is lower under an eave than
  the cut at the face. Each piece of the cut is carried out over the stone in its own plane, and the
  lowest height counts. A sill is held to the same height, so a window that stands above the cut has
  no sill in the air.

The geometry is computed in `core/`, like the fill parts, so the 3D view and the plan read the
same boxes. The 3D view differs from them in one case, a stone that a roof lowers, whose top is at
the height of the roofing itself. It follows decision 4 of
[[ADR-0297-the-top-of-a-wall-is-cut-to-the-roof-over-it]]: the view draws that top 0.1 mm lower
than the box, and it draws no line of the edge overlay where the roofing lies on the top. A stone
that no roof lowers keeps its height and all its lines.

The gap alone does not decide what shows at a distance, so depth has an order too. The roofing
and the floor of a box gutter must win over the top of a lowered stone. The gutter floor is
already one rung of depth bias back, so the top face of the stone goes one rung behind it. The
front and the ends of the stone take no bias, because the front could then lose to the wall face
behind it.

### 7. The stones are resolved outside the scene node

The opening node carries the stored `sill` and `lintel` and nothing derived from the cladding.
A `core/` function takes the walls and openings of a story, its outdoor faces, and the paint
store, and returns the stones of each opening. The engine calls it when it builds the openings
of a story, and the editor calls it for the inspector and the plan.

Resolving inside the node derivation was rejected. That derivation is cached by the `Opening`
object and does not see the paint store. Giving it the paint would rebuild every opening node on
every paint change, and a change of cladding would look like a change of the model.

### 8. In 3D the stones belong to the opening and have one fixed look

The stone meshes are in the object of the opening, beside the group that a door or sash motion
moves, so a click on one selects the opening and a door swings without its lintel. They use a
new material role, `stoneTrim`, with one pale limestone color. They are not paintable surfaces
in this change. The wall builder is not touched: the stones sit in front of the wall face and
hide the part of it behind them.

The opening builder rebuilds an opening when its stones change, so a new cladding on a wall
reaches the windows in it without rebuilding the others.

A roof edit works the same way. A wall node carries the roofs that go below its flat top
(`roofBelowTop`), whole, because the length and the side of a stone depend on the cladding and the
outdoor faces, which the node does not know. Nearly every roof with an overhang is in that field.
The wall builder does not draw it and leaves it out when it compares walls, so a roof edit rebuilds
an opening only when it changes one of its stones, and the walls only when it changes a `topCut`.

### 9. The inspector has one list for each part

The opening inspector shows a "Sill" list and a "Lintel" list when the opening has an outdoor
face. Each has three entries: "Follow the cladding", which also names what the cladding gives,
"None", and "Stone". Three size fields follow a part that is stone: "Sill thickness", "Sill
projection", and "Sill extension", and the same for the lintel with "Lintel height". The sill
field says "thickness" because "Sill height" already names the bottom of the opening above the
floor.

A size typed while the part follows the cladding stores `stone` with that size. Clearing a size
field removes the stored size, and the registry value shows again. Clearing a field whose size
is not stored changes nothing, so a part that follows the cladding keeps following it. The
"Lintel" list is hidden for an opening with a curved head.

A list was chosen over a checkbox because the setting has three states, and a checkbox cannot
show the difference between "off" and "follow the cladding".

### 10. The plan draws the sill

The plan canvas strokes the outline of the sill outside the outer face of the wall, in the way
it draws the box of a projecting window. The lintel lies above the cut plane and is not drawn.

### 11. The format gains two optional fields in a schema revision

`sill` and `lintel` are optional, so the change is a schema revision under ADR-0178 with no
migration. A plan from before opens unchanged, because absent means "follow the cladding" and no
cladding existed. The revision number is taken when the branch merges, since other branches of
the same release also raise it.

## What waits

- Brick jack arches and segmental arches over an opening, and any arch over a curved head.
- Brick rowlock sills and wood sills.
- The top of the sill sloped to shed water, a drip under it, and the stone carried back into the
  reveal to the window frame.
- A color or a finish for the stones, and stones as paintable surfaces.
- A setting for all openings of a story or a wall at once.
- A setting on the facet windows of a bay.
- Stones on both faces of a wall that stands free.
- The sill in the exported plan. The export draws no finish today, and the finishes specification
  says that finishes come to it together.
- Quoins, belt courses, and water tables, which are stone trim on the wall and not on an opening.

## Consequences

- A brick or stone house reads as masonry in 3D without any work by the user, and a house in
  siding is unchanged.
- The format has two more optional fields on an opening. Older readers of the same schema
  version keep them under the preservation rule.
- The stones depend on the outdoor faces and on the cladding registry, so the default cannot be
  built before those exist. The stored setting, the command, the registry, and the box geometry
  can.
- The engine computes the outdoor faces of a story once more for the openings. The wall builder
  computes them too. The two can share one result later if the cost shows up in a measurement.
- A stone hides the wall face behind it and does not cut it.
- The inspector shows the lists for any opening on an outdoor face, also in a sided wall. That
  is intended: a frame house can have a stone sill at a cellar window.

## References

- Issue #1651.
- `docs/specs/2026-06-29-finishes-system.md`, section "Sills and lintels on openings (#1651)".
- `docs/plans/2026-12-24-add-stone-sills-and-lintels.md`.
