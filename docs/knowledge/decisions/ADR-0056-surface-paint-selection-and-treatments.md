---
slug: decisions/ADR-0056-surface-paint-selection-and-treatments
title: 'ADR-0056: Surface selection, 2D paint rendering, and the surface-treatment union'
type: decision
tags:
  [
    architecture,
    editor,
    bridge,
    core,
    paint,
    surface-ref,
    surface-selection,
    cross-view-sync,
    surface-treatment,
    wallpaper,
    schema-migration,
    three-dimensional-seam,
    integration-acceptance,
  ]
related:
  [
    decisions/ADR-0296-a-cladding-is-a-finish-on-the-outdoor-faces-of-a-wall-with-one-default-for-each-story,
    decisions/ADR-0270-a-pattern-finish-is-drawn-from-a-registry-motif-as-a-repeating-texture,
    decisions/ADR-0271-the-first-click-on-a-roof-targets-the-whole-roof-and-a-click-on-the-selected-roof-targets-one-plane,
    decisions/ADR-0048-paint-color-palette-and-site-metadata,
    decisions/ADR-0044-mvp-delivery-tracks-and-parallel-resequencing,
    decisions/ADR-0045-three-dimensional-render-harness-and-conventions,
    decisions/ADR-0006-registry-pattern,
    decisions/ADR-0029-schema-registry-migration-framework,
    decisions/ADR-0049-integration-acceptance-gate,
    decisions/ADR-0086-near-wall-transparency,
    decisions/ADR-0224-one-3d-pick-gives-the-selection-and-the-paint-target,
    decisions/ADR-0220-wall-fade-by-camera-distance,
    decisions/ADR-0298-a-rooms-own-floor-and-ceiling-finish-is-a-paint-entry-keyed-by-its-room-record,
    decisions/ADR-0308-a-selected-room-is-finished-alone-or-with-every-room-of-its-story,
    decisions/ADR-0314-a-room-gives-its-walls-one-finish-and-a-gable-wall-and-the-roof-trim-are-parts-of-the-roof-finish,
    decisions/ADR-0326-a-finish-region-is-a-record-with-anchored-parts-that-lies-over-the-finishes-of-a-room-or-of-the-outside-of-a-story,
  ]
sourceFiles:
  [
    docs/specs/2026-06-11-surface-paint-selection-and-treatments.md,
    docs/specs/2026-06-10-editor-experience-makeover.md,
    core/model/paint.ts,
    core/paint/resolve-surface-paint.ts,
    core/paint/room-finish.ts,
    core/commands/handlers/paint-commands.ts,
    core/migrations/schema/add-surface-treatment.ts,
    bridge/selection/surface-selection-store.ts,
    editor/paint/paint-panel.tsx,
    editor/paint/color-picker.tsx,
    editor/paint/finish-picker.tsx,
    editor/paint/entity-surface.ts,
    editor/paint/use-entity-surface-bridge.ts,
    editor/plan/wall-finish-section.tsx,
    editor/plan/room-finish-section.tsx,
    engine/scene/wall-surface-table.ts,
    engine/scene/pick-scene.ts,
    engine/scene/faded-for-picking.ts,
    engine/scene/near-wall-transparency.ts,
    e2e/tests/journeys/edit-color.spec.ts,
  ]
status: current
updated: 2026-12-29
---

# ADR-0056: Surface selection, 2D paint rendering, and the surface-treatment union

## Status

Accepted. Slice 9 of the editor-experience makeover wires the paint pickers built in ADR-0048
into the assembled editor. Doing so required a producer of the "selected surface" the pickers
consume, a visible result on the plan, and a generalized paint model. This ADR records those
realized shapes and the two ADR-0048 deferrals it changes.

## Context

ADR-0048 shipped the paint foundation: the `SurfaceRef` addressing scheme and `surfaceKey`, the
`assignSurfacePaint` / `clearSurfacePaint` commands, `resolveSurfacePaint`, and the `ColorPicker`
/ `FinishPicker` components, with two empty shell seams reserved for them. Nothing in the
assembled editor produced a "currently chosen surface", so the pickers were mounted nowhere and
the `edit-color` journey stayed `pending`, the canonical built-but-unwired gap the makeover
(ADR-0049) exists to close.

Two constraints from ADR-0048 and ADR-0045 still hold: the scene graph has no surface nodes (a
wall has two faces; a floor and a ceiling are no entity at all), and the 3D scene is still empty
node-groups with no wall-face meshes and no painted preview. So surface selection cannot reuse the
entity-selection store, and the 3D-side pick and highlight cannot be built end to end yet.

## Decision

### Surface selection is its own view-agnostic store

A `SurfaceSelectionStore` in `bridge/` holds a single `activeSurface: SurfaceRef | null` with
`select` / `clear` / `isActive` (compared by `surfaceKey`) / `subscribe`, mirroring the existing
`SelectionStore` and exposed through `useSurfaceSelection`. It is deliberately separate from
entity selection. This one store is the cross-view sync mechanism: every view that can draw a
surface reads it and highlights the active surface, so selection stays in lock-step for free.

### The 2D Paint panel is the entry point that exists today

A `PaintPanel` (mounted in `PAINT_PICKER_SLOT`, with the bound pickers in `PAINT_INSPECTOR_SLOT`)
lists the active floor's paintable surfaces: each wall as its two room-facing faces (labelled by
the faced room when derivable, with stable neutral fallbacks), plus the floor and the ceiling.
Selecting a row sets `activeSurface`; the pickers bind to it and dispatch `assignSurfacePaint`.
Selecting a wall on the canvas scopes the panel to that wall's faces, giving a "select then paint"
flow in the view where the wall is clickable.

### The result is rendered on the 2D plan (supersedes an ADR-0048 deferral)

The plan renderer draws assigned paint: a color band along a wall's room-facing side and a
low-opacity floor fill, read from `resolveSurfacePaint`. The active surface also gets a selection
highlight distinct from its paint. This **supersedes ADR-0048's deferral of "a two-dimensional
swatch overlay of paint on the plan canvas"**; the rendering is pure-2D and does not depend on the
render seam. A painted ceiling has no distinct 2D representation and shows only in the panel and,
later, the 3D preview.

### The 3D pick and highlight are a documented drop-in seam

When the 3D render track adds surface meshes, a floor slab carries `userData.surface = SurfaceRef`
(mirroring `userData.entityId`) and a wall carries a table of surface refs by material group (see
the 2026-11-15 amendment); a click sets the same `activeSurface`, and the mesh reads it for
the highlight and reads `resolveSurfacePaint` for its material. No 3D code is written or stubbed
here beyond the contract. This keeps the painted 3D preview deferred behind the render seam
(ADR-0045) while making it drop-in.

### Stored paint is a `SurfaceTreatment` discriminated union

`PaintAssignment { color, finishId }` generalizes to a `SurfaceTreatment` union whose only built
variant is `{ kind: 'solid'; color; finishId }`. The `{ kind: 'tiled-image'; assetRef; repeatMm;
rotationDeg }` and `{ kind: 'pattern'; patternId; scale; colors }` variants are typed so the
store, schema, and `resolveSurfacePaint` admit them without reshaping; the `tiled-image` assetRef
is content-addressed (invariant 4). The store stays keyed by `surfaceKey`. `assignSurfacePaint`
keeps its `(ref, color, finishId)` sugar over a general `assignSurfaceTreatment(ref, treatment)`,
so the pickers are unchanged. A `SurfaceTreatmentRegistry` (ADR-0006 pattern) for per-kind editor,
projection, and material is a documented seam, not built. **This makes ADR-0048's
"solid-color-only" paint assignment a special case rather than the whole model.**

### One schema migration

`add-surface-treatment` advances `CURRENT_SCHEMA_VERSION` from 8 to 9, rewriting each
`Project.paint[key]` from `{ color, finishId }` to `{ kind: 'solid', color, finishId }`. It is a
structural pass in the ADR-0029 framework and appended to the existing migration chain; older
documents upgrade unchanged.

### Subdividing a wall face is an address-level seam

The `wall-face` `SurfaceRef` variant gains an optional `region`; `surfaceKey` serializes it into
the key, so a whole-face assignment is `region` absent and a subdivided face is several keys, with
the store, resolver, and commands unchanged. The subdivision UI and band geometry are deferred.

## Spec reconciliation

This realizes slice 9 of the makeover spec (`docs/specs/2026-06-10-editor-experience-makeover.md`)
with a scope wider than its "pure wiring" framing: a surface-selection store, 2D paint rendering,
and the treatment union. It is additive to the design specification (sections 6.8 and 7.4) and
edits no specification prose. The two changes to ADR-0048 are recorded above: the 2D paint overlay
is now built (was deferred), and solid-color paint becomes one variant of a treatment union.

## Consequences

- The pickers are reachable and wired in the assembled editor, and the `edit-color` journey and an
  integration-audit assertion make that a tracked, enforced fact.
- Selection and highlight share one store, so the 3D highlight is wiring, not redesign, when meshes
  land; no 3D code is faked in the interim.
- Paint is forward-compatible with wallpaper, tiled images, and pattern fills, and with per-region
  subdivision, without reshaping the store or the commands.
- `core/model/paint.ts`, the schema chain, and the `core/` and `bridge/` barrels are touched
  additively. The treatment union is a breaking in-memory shape for any direct
  `PaintAssignment` consumer; the migration and the `assignSurfacePaint` sugar contain the blast
  radius to the model edge.

## References

- Slice spec: `docs/specs/2026-06-11-surface-paint-selection-and-treatments.md`.
- ADR-0048 (the paint foundation this wires; the 2D-overlay and solid-only deferrals it changes).
- ADR-0045 and ADR-0044 (the render seam the 3D pick and highlight wait behind; selection sync).
- ADR-0006 (the registry pattern for the future treatment registry).
- ADR-0029 (the schema-migration framework the v8 to v9 migration uses).
- ADR-0049 (the integration-acceptance gate this slice flips and extends).

## Amendment 2026-11-15: a wall face can be picked in the 3D view

Issue #730 made a click on a wall face in the 3D view set the paint target. The sentence in
"The 3D pick and highlight are a documented drop-in seam" that gave every wall-face mesh a
`userData.surface` stamp is corrected in place: it is false for walls, and a floor slab is the only
mesh that still carries the stamp.

- **A wall mesh carries a surface table.** One wall mesh holds several faces, so one stamp for the
  mesh cannot name a face. Each wall mesh carries a table in `userData` (the key constant is
  `SURFACE_BY_MATERIAL_INDEX_KEY`) that gives a surface reference, or none, for each material group.
  `buildSectionMesh` builds the mesh, its materials, and the table from one list of wall sections,
  on both wall build paths (the plain wall and the wall with openings). The reference that a pick
  returns is therefore the reference whose paint the renderer shows. The surface picker reads the
  table with the material group of the triangle that the ray hit.
- **A wall decides at its first hit.** A long face gives that face and its side. A top cap, an end
  cap, or the reveal of an opening gives no surface, and nothing behind the wall is returned. An
  object with no table keeps the older behavior: a floor stamp decides, and an object with no
  surface is skipped.
- **A faded wall does not take a click.** The near-wall transparency (ADR-0086) fades each
  exterior wall that the camera sees from outside, often two of them in a diagonal view, with the
  openings in it, its junction fills, and furniture attached to it (ADR-0087, ADR-0103, ADR-0140,
  ADR-0145). The project owner decided on 2026-11-15 that a faded
  object does not take a click, for the selection (`pickEntityId`) and for the paint target
  (`pickSurface`) alike. The fade module marks each material that it fades in the one function that
  also writes the opacity (`applyFadeState`), and both pickers skip a hit on a faded object through
  one predicate (`isFadedForPicking`). A fill that is held opaque is not faded and behaves as before.
- **The editor keeps a picked face.** The hook that gives a newly selected entity its default
  surface keeps the active surface when it already is a surface of that entity
  (`isSurfaceOfEntity`). The wall finish section takes its side from the active surface and sets it
  when the user changes the side. Before, the hook reset each wall selection to the left face, and
  the section kept its own side. One effect is new: the chosen side of a wall now lasts. When the
  user selects another thing and then the same wall again, the section opens on the side that was
  active for that wall, because the hook never clears a face of the wall it selects. A click on a
  top cap names no face, so the wall then gets its default face unless one of its faces is active.

Not decided here:

- What a click on furniture, on a door leaf, on glass, or on a junction fill does to the paint
  target, and a line hit on the edge overlay of a faded wall. Issue #742 tracks these.
- Whether the fade itself should depend on the camera's distance from the wall. The owner proposed
  it, and issue #744 tracks it.

## Amendment 2026-11-20: the click on furniture, door parts, glass, and junction fills

ADR-0224 decides the click on furniture, on a door leaf or frame, on glass, and on a junction fill,
the first case in the list above. Every object that is not faded now stops the click, and one hit
gives both the selection and the paint target. Furniture and glass clear the paint
target, and so does a door leaf or frame, which has no paintable face. A junction fill gives
no paint target and no selection. The rule "a wall decides at its first hit" now holds for every object. A faded object still does not take a click.

Two points in the list above stay open: a line hit on the edge overlay of a faded wall (#742), and
the fade that depends on the camera's distance (#744).

## Amendment 2026-11-21: one scene pick is built

The rule of the 2026-11-20 amendment is built (ADR-0224). `pickScene` and `pickSceneAt` in
`engine/scene/pick-scene.ts` replace the two earlier picks. The nearest hit on an object that is
not faded gives both the entity to select and the surface to paint, so the two cannot differ.

- A wall face gives the wall and that face. A wall cap, end, or opening reveal gives the wall and
  no surface.
- A room floor and a ceiling give the room and their own surface. The ceiling mesh now carries its
  surface, which it did not before.
- Furniture, an opening, and glass in a wall that is not faded give that object and no surface.
- A junction fill gives neither, and a click on it clears the selection.
- A click that gives no surface also clears the perceived-color sample, so the readout never names
  a surface other than the one under the pointer.

The editor does the rest. When the selected object has no paintable face, the paint target is
cleared. When a room is selected, its floor becomes the paint target, unless its floor or ceiling
already is. The room finish section in the inspector follows the active surface, so after a click
on a ceiling it shows the ceiling, and choosing Floor or Ceiling there selects that surface.

The decided points are no longer open. A line hit on the edge overlay of a faded wall and the fade
that depends on the camera's distance (#744) stay open.

## Amendment 2026-11-23: the click in a gradual fade

The owner decided #744 on 23 November 2026 ([[ADR-0220-wall-fade-by-camera-distance]]). A run now
fades by the camera's distance from it, along a short ramp from solid to an opacity of 0.1, and the
openings, junction fills, and furniture that fade with it take its amount.

What a click hits follows that amount. An object is faded for picking when its fade amount is above
one half, which is an opacity below 0.55 for a wall with a solid baseline. Such an object does not
take a click, as before. At 0.55 or above it takes the click, for the selection and the paint target
alike. The fade still marks the material in `applyFadeState`, and `isFadedForPicking` still reads that
mark, so picking and drawing read one state.

The fade by distance is no longer open. A line hit on the edge overlay of a faded wall was settled
by ADR-0224 (#1070). The color readout can now sample through a part-faded wall, and issue #1120
tracks a flag for such samples.

## Update, 2026-12-06: the reserved `tiled-image` shape is replaced

ADR-0250 builds the `tiled-image` treatment, and its stored shape is not the one reserved in the
section "Stored paint is a `SurfaceTreatment` discriminated union". The fields `assetRef`,
`repeatMm`, and `rotationDeg` are replaced by `{ kind: 'tiled-image'; texture; rotation; tint }`.
The tile size comes from the pack manifest and is not stored, and `tint` is the color a surface
shows while its image is not drawn. The union has three built variants, `solid`, `pattern`, and
`tiled-image`. The reserved text above stays as the record of what was planned then.

## Amendment 2026-12-16: the first click on a roof targets the whole roof

[[ADR-0271-the-first-click-on-a-roof-targets-the-whole-roof-and-a-click-on-the-selected-roof-targets-one-plane]]
adds the roof to the surfaces a click can name. The first click on a roof that is not selected
makes the edge-less `roof-plane` ref the active surface, so it paints the whole roof. A click on a
plane of the selected roof makes that plane the active surface. The roof inspector's Finish section
shows and sets the same active surface through its "Applies to" list. The `pattern` variant is also
drawn now, and its `scale` is the motif unit size in millimeters
([[ADR-0270-a-pattern-finish-is-drawn-from-a-registry-motif-as-a-repeating-texture]]).

## Amendment 2026-12-24: the first region, a ref for a story, and the paint target of an outdoor face

[[ADR-0296-a-cladding-is-a-finish-on-the-outdoor-faces-of-a-wall-with-one-default-for-each-story]]
gives `region` on the `wall-face` ref its first value. `exterior` names the parts of one side of a
wall that face outdoors, and the entry under it is that wall's own cladding. The `SurfaceRef` union
also gains `{ kind: 'story-exterior', floorId }`, which holds the cladding of every outdoor face of
a story and belongs to no mesh.

The click is the select click of the 3D view; there is no paint tool. The rule reads the story.
When the story has no cladding, the target is the story. When it has, a 3D click targets the
exterior region of the clicked side, and a plan selection targets the first outdoor side or facet
that has its own cladding, or the first outdoor side or facet when none has. A story has cladding
when the paint map holds its story entry, an own cladding on an outdoor side of one of its walls
or bay facets, or an own entry on the outside of one of its gable walls. A click on an outdoor
face of the selected wall always makes the exterior region of that side active, as a second click
on a roof narrows to one plane in the amendment above. A click on a face toward a room is
unchanged. So is selecting a wall or bay with no outdoor face on the plan: the target is the whole
left side of the wall, or of the first facet. A wall or bay with an outdoor face owns the story
ref of its story at a selection change when the story has no cladding, or when it was already the
one selected entity. The target therefore survives the selection change after a click, and it
stays while the wall or bay stays selected, even after a choice has clad the story. An empty or
multiple selection clears the target, whatever its kind. That ends an effect which the amendment
of 2026-11-15 names: a wall selected again after Escape no longer opens on the side that was
active. The floor id
of the story ref comes from the scene node of the wall. The spec has the full table. These rules
were built with #1408 and #1412.

## Amendment 2026-12-24: a room's floor and ceiling are surfaces

[[ADR-0298-a-rooms-own-floor-and-ceiling-finish-is-a-paint-entry-keyed-by-its-room-record]]
adds two surface kinds, `room-floor` and `room-ceiling`, which name the floor and the ceiling of one
room. Their entries are stored under a key made from the room's record id. A room surface with no
entry of its own shows the entry of its story, under the `floor` or `ceiling` key.
`resolveSurfacePaint` applies that rule, and `ownSurfacePaint` gives only the entry of the surface
itself.

The paint target of a selected room does not change here. It is still the floor or the ceiling of the
whole story, until the views and the inspector take the new surfaces with #1561.

## Amendment 2026-12-26: a selected room targets its own floor or ceiling

The views and the inspector now use the surfaces of the amendment above. Selecting one room makes
that room's own floor the paint target. If a ceiling of the same story is already the target, the
target is the room's own ceiling. The whole story is the target only after a person chooses "All
rooms on this floor" in the inspector, and it lasts while the same room stays selected.
[[ADR-0308-a-selected-room-is-finished-alone-or-with-every-room-of-its-story]]
records the rule.

## Amendment 2026-12-25: a subdivided face is drawn from finish regions

This record foresaw a subdivided wall face as several keys of one `wall-face` ref, told apart by
`region`.
[[ADR-0326-a-finish-region-is-a-record-with-anchored-parts-that-lies-over-the-finishes-of-a-room-or-of-the-outside-of-a-story]]
adds the ref `finish-region`, whose key holds the id of a stored record, and draws the pieces of
a face from the regions that reach it. The face keeps its own key, with `exterior` as the one
value of `region`.

## Amendment 2026-12-29: a wall in a room starts on all walls of the room

The amendment on the first region said that a click on a face toward a room, and the selection of a wall
with no outdoor face, target the whole side of the wall.
[[ADR-0314-a-room-gives-its-walls-one-finish-and-a-gable-wall-and-the-roof-trim-are-parts-of-the-roof-finish]]
changes both. The target is the walls of the room, and a second click on the same wall narrows it to that
wall. A side with a finish of its own is the target at the first click. Under
[[ADR-0326-a-finish-region-is-a-record-with-anchored-parts-that-lies-over-the-finishes-of-a-room-or-of-the-outside-of-a-story]],
a click on a piece that an area draws targets that area.
