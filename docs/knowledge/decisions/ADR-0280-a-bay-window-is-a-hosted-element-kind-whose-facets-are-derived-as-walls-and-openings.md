---
slug: decisions/ADR-0280-a-bay-window-is-a-hosted-element-kind-whose-facets-are-derived-as-walls-and-openings
title: 'ADR-0280: A bay window is a hosted element kind whose facets are derived as walls and openings'
type: decision
tags: [bay-windows, openings, walls, rooms, element-kinds, derived-geometry, schema, public-beta]
related:
  [
    decisions/ADR-0006-registry-pattern,
    decisions/ADR-0026-room-derivation-planar-face-enumeration,
    decisions/ADR-0121-opening-type-conversion-resets-type-defining-dimensions,
    decisions/ADR-0122-opening-edits-clamp-against-neighbors,
    decisions/ADR-0178-schema-version-and-revision,
    decisions/ADR-0179-domain-rules-in-command-handlers,
    decisions/ADR-0257-element-kinds-are-described-once-per-layer-and-named-by-one-element-reference,
    decisions/ADR-0263-an-element-kind-carries-its-remove-and-its-translate-and-two-commands-apply-them,
    decisions/ADR-0272-a-tool-is-one-entry-in-a-tool-registry-and-its-readers-name-no-tool,
  ]
sourceFiles:
  [
    docs/specs/2026-12-18-bay-and-bow-windows.md,
    docs/plans/2026-12-18-bay-and-bow-windows.md,
    docs/specs/2026-12-07-element-descriptors-and-scene-view.md,
    docs/specs/2026-06-07-openings-doors-and-windows.md,
    core/model/types.ts,
    core/elements/element-kind.ts,
    core/elements/element-edit.ts,
    core/scene/wall-edit.ts,
    core/topology/wall-graph.ts,
    core/topology/wall-network.ts,
    core/topology/room-records.ts,
  ]
status: proposed
updated: 2026-12-18
---

# ADR-0280: A bay window is a hosted element kind whose facets are derived as walls and openings

## Status

Proposed on 18 December 2026 with the design `docs/specs/2026-12-18-bay-and-bow-windows.md` and
the plan `docs/plans/2026-12-18-bay-and-bow-windows.md`, for issue #1542. No code has landed. The
owner decisions listed in section 16 of the design are open, and this record changes to match them
before it is accepted.

## Context

A bay window projects from a wall and changes the room, the floor, and the area. The openings
specification set projecting windows aside for that reason, and the main design specification asks
that elements on a wall share one host relation so that a bay can reuse it. Issue #790 asks ten
questions about the feature, and #1542 asks for a record that fixes the data model.

Four facts of the code matter here.

1. Rooms are derived from the wall network and never stored (ADR-0026). The room polygon, the
   clear polygon, the thickness-aware area, the mitered wall footprints, and the floor slab all
   come from the walls that enter the network.
2. Walls and openings reach the plan, the export, and the 3D view as lists of wall nodes and
   opening nodes. The plan drawer and the 3D wall builder each build a wall graph from the wall
   nodes. The unification of those graphs (#687) is not finished.
3. Hit tests, the marquee, and 3D picking return the element reference that a node carries
   (ADR-0257). They do not build one from the kind of the list a node sits in.
4. The element descriptor design left the host relation to be designed "when the second hosted
   kind arrives, so that it is drawn from two real cases". Openings are the first hosted kind. The
   wall kind removes them in its own remove function until then.

A wall is a straight segment today. Curved walls (#80) have not landed.

## Decision

1. **A bay is a new element kind, `bay`, with its record on the floor.** `Floor.bays` is an
   optional list. A record names its host with `hostWallId`, its place with `position` (millimeters
   from the start of the wall to the center of the bay, as an opening has it), and the `side` of
   the wall it projects from.

2. **The record stores numbers, not geometry.** It holds `type`, `width`, `depth`, `sideAngle` for
   a canted bay or `segments` for a bow, and the optional `support`, `headHeight`, `wallThickness`,
   `glazing`, and `extensions`. Width and depth are measured at wall centerlines. The record holds
   the side angle and not the front length, so that a resize keeps the angle. It holds no facet
   walls and no windows.

3. **Derivation expands a bay into walls and openings.** A pure function in `core/bay/` turns each
   bay into facet walls, one window for each facet under the `glazing` rule, and an open stretch of
   the host wall. The facet walls enter the wall network and the wall node list. The windows enter
   the opening list, hosted on their facets. Ids are stable: `bay:<bay id>:facet:<n>` and
   `bay:<bay id>:window:<n>`.

4. **The host wall is open in derivation only.** The stored wall is not split or changed. The wall
   graph takes open stretches for a wall and drops the edges inside them. The pieces on each side
   keep the id of the wall. The three places that build a wall graph today pass the stretches
   through.

5. **Room derivation does not know what a bay is.** With the facets in the network and the host
   wall open, the room walk finds one room that includes the projection, and the thickness-aware
   area counts it. The binding of room records counts a facet as its host wall when it compares
   exact wall sets, so a record from the version 19 migration keeps its room.

6. **Every derived part carries the element reference of the bay.** A facet node sits in the wall
   list and a window node in the opening list, and both name `{ kind: 'bay', id }`. Selection, the
   marquee, and 3D picking then select the bay with no change. A node whose reference names
   another kind is a part, and lists that show one row for each element skip parts. One node of
   the kind `bay` carries the outline, the stored values, and whether the bay fits.

7. **The bay work builds the host relation.** The relation is the stored fields of ruling 1 and
   two optional fields of an element kind: `hostOf(project, id)`, which the shared move operation
   reads so that an element selected with its host is not moved twice, and
   `withoutHosted(project, removed)`, which the shared remove operation calls so that a removed
   host takes its hosted elements along in the same undo step. The opening kind takes both first.
   The wall kind stops naming openings. A host that moves needs no rule, because the position is
   relative. A host that becomes too short is handled in derivation: the position is clamped, and
   a bay that still does not fit is set aside with its record kept.

8. **Bay types are registry data.** `core/registries/bay-types.ts` holds `canted-bay`, `box-bay`,
   and `bow-window`. An entry names a form (`canted`, `box`, or `bow`), default values, and
   presets. A preset fills fields at placement and is not stored. A type conversion resets the
   values that define the type, as ADR-0121 rules for openings.

9. **A bow is a run of equal straight facets on an arc.** It has three to nine facets and does not
   wait for curved walls.

10. **An oriel is a support setting.** `support: 'bracket'` on any bay marks it. It changes the 3D
    form and one rule, and nothing in room derivation.

11. **A garden window is a window type.** It is an entry of the element type registry with a
    projection, and an opening gains the optional field `projection`. It does not change the room.

12. **The rules hold in the command handlers** (ADR-0179): the host exists, the bay fits, the
    facets close, the span overlaps no opening and no other bay, and no other wall meets the host
    inside the span. Opening edits clamp against bays as they clamp against other openings
    (ADR-0122).

13. **The schema change is a revision.** `Floor.bays` is published as revision 2 of schema
    version 19 and `Opening.projection` as revision 3 (ADR-0178). Neither needs a migration step.

14. **A bay belongs to one floor.** A bay through two stories is one bay on each floor. Other
    floors draw nothing for a bay.

## Alternatives considered

- **An opening type that carries a footprint.** The openings specification leaned this way. A bay
  holds three or more windows and its own walls, so the opening record would have to hold other
  openings, and every reader of openings would have to learn the footprint.
- **A group of drawn walls and placed windows.** The parts would be real records, and the editor
  would keep them together. A move, a resize, or a change of angle would then rewrite several
  records in step, and a part edited on its own would break the bay. Nothing would hold the width
  or the depth.
- **A bay kind that draws and builds its own walls.** The kind would give plan primitives for the
  facets and an `engine/` builder for the 3D form. The joints with the host wall would then be
  made twice, once by the wall code and once by the bay code, and room derivation would still need
  the facets as walls. The 3D view would show a hole in the wall until the builder existed.
- **Splitting the stored host wall.** Two walls would replace one when a bay is placed. The
  openings, paint, and room records of the wall would have to be divided, and removing the bay
  would have to join them again.
- **Leaving the host relation for trim.** The bay would add its own cascade inside the wall kind.
  That puts a second special case into the wall code, and the relation would later be drawn from
  three kinds with two to rewrite.
- **A bow as an arc.** It waits for curved walls, which have no date. Most real bow windows are
  made of flat sashes, so the faceted form also matches how they are built.
- **An oriel as a type of its own.** An oriel can be canted, square, or bowed, so a type would
  have to repeat each form.

## Consequences

- Rooms, area, wall joints, the floor slab, the ceiling, wall voids, and window fills work for a
  bay through the code that draws walls and openings today. The 3D view shows the bay as soon as derivation lands, with no gap
  in the wall.
- The wall list now holds nodes that are not drawn walls. Code that takes a wall node and looks
  for a stored wall must accept a miss. A survey found that every such place does today. New code
  has to keep to that.
- The wall graph gains the idea of an open stretch, in three places until #687 joins them.
- The wall kind no longer names openings, and a third hosted kind needs no change to it.
- A facet has an id that is used as a wall id in paint keys and in room record faces. The id is
  stable while the bay keeps its facet count.
- A porch edge does not attach to a facet, because porch attachment reads drawn walls.
- Files gain an optional field, and older files open unchanged.

## Known limits and follow-ups

- The roof over a bay is a roof element that the user draws (#1034, #1556).
- Brackets and corbels of an oriel, the glazed box of a garden window in 3D, a window seat, and a
  lower ceiling in the bay are not built.
- One window rule covers all facets. A different window in each facet is a follow-up.
- Bays with unequal sides, bays at a corner, and turrets are out of scope.
- A wall drawn later to meet the host wall inside a bay is not refused.
- A bay drawn by hand as angled walls keeps working and is not converted.

## References

- `docs/specs/2026-12-18-bay-and-bow-windows.md`
- `docs/plans/2026-12-18-bay-and-bow-windows.md`
- `docs/specs/2026-12-07-element-descriptors-and-scene-view.md`, section 10.2
- `docs/specs/2026-06-07-openings-doors-and-windows.md`, sections 2, 4, and 13
- `docs/specs/2026-06-01-vernacular-design.md`, section 2.4
- [[ADR-0257-element-kinds-are-described-once-per-layer-and-named-by-one-element-reference]]
- [[ADR-0263-an-element-kind-carries-its-remove-and-its-translate-and-two-commands-apply-them]]
- [[ADR-0178-schema-version-and-revision]]
- Issues #1542, #790, #1543 to #1550, #688, #687, #364, #80
