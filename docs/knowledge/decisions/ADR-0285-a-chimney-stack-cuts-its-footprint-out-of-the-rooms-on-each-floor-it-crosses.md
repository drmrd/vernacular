---
slug: decisions/ADR-0285-a-chimney-stack-cuts-its-footprint-out-of-the-rooms-on-each-floor-it-crosses
title: 'ADR-0285: A chimney stack cuts its footprint out of the rooms on each floor it crosses'
type: decision
tags: [chimneys, rooms, derived-geometry, plan-view, export, public-beta]
related:
  [
    decisions/ADR-0254-a-chimney-stack-is-derived-as-one-segment-for-each-floor-it-crosses,
    decisions/ADR-0288-a-new-chimney-stack-snaps-flush-to-a-wall-face-and-r-turns-it-square-to-its-room,
    decisions/ADR-0026-room-derivation-planar-face-enumeration,
    decisions/ADR-0058-donut-and-courtyard-rooms-via-hole-rings,
    decisions/ADR-0150-slab-side-face-inset-off-shared-centerline,
    decisions/ADR-0257-element-kinds-are-described-once-per-layer-and-named-by-one-element-reference,
    decisions/ADR-0262-an-element-kind-carries-its-hit-test-its-marquee-test-and-its-label,
  ]
sourceFiles:
  [
    docs/specs/2026-12-18-cut-chimney-breast-from-room.md,
    docs/plans/2026-12-18-cut-chimney-breast-from-room.md,
    docs/specs/2026-12-04-roofs-and-porches.md,
    core/scene/scene-graph.ts,
    core/scene/scene-graph-assembly.ts,
    core/elements/element-kind.ts,
    core/scene/chimney-kind.ts,
    core/scene/room-cut.ts,
    engine/scene/room-builder.ts,
    engine/scene/chimney-builder.ts,
  ]
status: current
updated: 2026-12-19
---

# ADR-0285: A chimney stack cuts its footprint out of the rooms on each floor it crosses

## Status

Current. Decided on 18 December 2026 with the spec
`docs/specs/2026-12-18-cut-chimney-breast-from-room.md` and the plan
`docs/plans/2026-12-18-cut-chimney-breast-from-room.md`. It lands issues #1562 and #1563, which
carry the acceptance criteria of #1311. It amends section 8.2 and question 6 of section 17.1 of
`docs/specs/2026-12-04-roofs-and-porches.md`, and it reverses the "takes no room area" ruling of
[[ADR-0254-a-chimney-stack-is-derived-as-one-segment-for-each-floor-it-crosses]]. The rest of
ADR-0254 stands.

## Context

Section 8.2 of the roofs and porches spec says a stack "does not change room derivation either:
on each floor it crosses, the plan draws it over the room, and it takes no room area for now."
Question 6 of section 17.1 gave the same answer for the beta and pointed at #1311. Under that rule,
a 610 by 610 mm stack in a 6000 by 4000 mm room leaves the area readout at 22.87 square meters,
although the floor you can stand on is 22.50. The label can land on the stack, and in 3D the floor
and ceiling finishes run on under the masonry.

Several readers use the room outlines. The wall sides, the opening sides, the exterior wall test,
the near-wall fade, the roof cover check, and the Roof tool's corner snap all read `polygon`,
`clearPolygon`, or `outerPolygon` on the room node. The stack snap of #1654 reads the wall faces of
the wall network, not the room node, so it never sees a cut. Room records bind to the uncut
topology by the faces that bound each room.

## Decision

1. The cut is derived from the chimney segments. A room on a floor is cut by each chimney scene
   node on that floor whose top is above its bottom and whose footprint overlaps the room with
   positive area. Touching does not cut. The cut reaches only floors on which the plan draws the
   stack, so a floor that shares an elevation with an earlier floor is not cut. A stack of no
   height is still drawn on its base floor, so that a user can select and repair it, and it cuts
   no room. Nothing is stored, and the stack's own commands give the undo step.
2. The room topology and the room's outlines stay uncut. `polygon`, `clearPolygon`,
   `outerPolygon`, and `holes` keep the values the walls give them. Room keys, room ids, and the
   record binding do not change. Every reader of those fields is unaffected, and no snap sees a
   notch made by the stack it is placing.
3. One optional field carries the cut. `RoomSceneNode.cut` holds four regions: `plan`, cut from
   the centerline outline; `clear`, cut from the clear outline; `outer`, cut from the slab
   outline; and `ceiling`, cut from the clear outline by fewer stacks (point 8). Each region is a
   list of pieces, and each piece is an outline with holes. The room holes are part of each region
   before the cut. A room that is not cut has no `cut` key.
4. Area is the clear area after the cut. `area` is the area of the `clear` region. With no cut it
   is the clear outline less the room holes. A stack that stands only in the wall band leaves the
   area alone.
5. A room stays one room. A stack that reaches from wall to wall leaves two pieces in a region
   but one room, with one id and one label.
6. A footprint within tolerance of a room edge lies on it. The difference treats a footprint edge
   within `LENGTH_TOLERANCE_MM` of a room edge as lying on it, so a stack flush with a wall face
   leaves no sliver.
7. An element kind names its room cut. `ElementKind` has an optional member that returns the
   footprint a node takes out of rooms on its floor and the height of its top, or nothing. The
   scene assembly derives the element kinds before the room nodes and passes each floor's shapes
   to the room derivation, so the assembly names no kind. The chimney kind implements the member.
   A fireplace kind can use it later.
8. Readers. The plan fill, the selection and hover outline, and the SVG export draw `cut.plan`. A
   cut room is written to SVG as one `<path>` with `fill-rule="evenodd"`, and an uncut room is a
   `<polygon>`. One core function places the room label: the centroid of `polygon` unless the
   room is cut and that point is outside `cut.clear`, and then the interior point of the largest
   clear piece. The slab builds each piece of `cut.outer`, and the ceiling builds each piece of
   `cut.ceiling`. A stack opens the ceiling of a room only when its top is above that room's own
   ceiling, that is, when its segment on that floor ends more than `LENGTH_TOLERANCE_MM` above the
   ceiling height, with the room's ceiling height override counted. A stack that ends at the
   ceiling or below it leaves the ceiling whole, because an opening there would show a hole with
   no masonry in it. The floor, the plan, the label, and the area keep the cut either way. The
   live view's room equality compares `cut`.
   The slab gives each piece of a cut room side faces along its outline and its holes. A room that
   no stack cuts builds as it always has, so the void of an uncut room keeps no side faces.
9. Walls are not cut. The stack stands against a wall face. Masonry draws front faces only, so a
   stack face that lies on a wall face points away from it and they do not fight for depth.
10. Every segment of a stack with height is closed at its base. Each has a face at its bottom that
    looks down and covers the footprint. The slab of the base floor is open under the stack, so on
    a floor that overhangs the one below, a view from underneath would otherwise look through the
    slab into the hollow stack. A segment above the base floor needs the face too, because the
    view does not always draw the segment below it: a view of one floor alone and a building view
    with the underground floors hidden both leave it out, and from under such a segment one would
    look up into the shaft. Where both segments are drawn, the face lies inside the masonry and
    both of its neighbors cull it. The face lies 0.1 mm above the base of the segment, the inset
    of ADR-0150 (`SLAB_SIDE_FACE_INSET_MM`). Where the ceiling of the room below lies in the same
    plane, as when a stack is based on a floor whose elevation is that ceiling height, the ceiling
    wins and the two do not flicker. A segment with no height has no face. The chimney node
    carries no flag for this.

## Alternatives considered

- Cut `polygon`, `clearPolygon`, and `outerPolygon` in place. This needs no new field, but every
  reader of the wall-derived outline would see the notch. The roof corner snap and the stack snap
  would then snap to the stack's own sides. Rejected.
- Cut in the topology, before the room records bind. The stack would become part of the planar
  arrangement, and a stack that reaches from wall to wall would split one room into two with new
  keys. Records would move, and a nudge of the stack could rename a room. Rejected.
- Subtract the footprint area and change nothing else. This is cheap, but the fill, the label, and
  the finishes would still run under the stack. That fails criteria 1, 2, and 4. Rejected.
- Show the stack as a hole touching the outline, with no outline difference. The plan fill would
  work with the nonzero rule, but the 3D triangulation fails when a hole touches its outline.
  Rejected in favor of a true difference.

## Consequences

- No schema change and no migration. A document saved before this record opens unchanged.
- A room that no stack cuts derives as it always has, so its plan, export, and 3D output and their
  baselines stay as they are. The existing `chimney` harness scene has a stack in the middle of its
  room, so its scene baselines change by one line: the edge view draws the border of the ceiling
  opening, where the ceiling meets the stack, as it draws the ceiling's border at the walls.
- The room node cache depends on the floor's chimney footprints and tops as well as its walls. A
  roof, porch, or grade edit that moves the top of a stack derives the rooms on its floors again.
- The area readout, the label, and the inspector all follow the cut through `area`.
- The inset of ADR-0150 serves the bottom face of a chimney segment as well as the slab side
  faces, so its constant lives in `engine/scene/geometry-utils.ts`, where both builders import it.
- From below, a base floor that overhangs shows the stack's footprint as a shallow recess in the
  soffit, with the face of the stack at its end.

## Known limits and follow-ups

- The SVG export writes no holes for an uncut room that has holes. This is independent of the cut,
  and #1671 tracks it.
- A segment ends where the next floor starts. A room whose ceiling is raised above the next floor
  that the stack crosses therefore keeps a whole ceiling. Where the stack reaches that ceiling, the
  part over the footprint lies inside the masonry, so nobody sees it.
- A marquee drawn wholly inside a stack still crosses the room under it. The stack wins a press,
  so this waits for a user report.
- A fireplace opening in the breast is not modeled yet. It will use the same kind member.

## References

- `docs/specs/2026-12-18-cut-chimney-breast-from-room.md`.
- `docs/specs/2026-12-04-roofs-and-porches.md`, sections 6.6, 8.2, and 17.1.
- [[ADR-0254-a-chimney-stack-is-derived-as-one-segment-for-each-floor-it-crosses]]
- [[ADR-0288-a-new-chimney-stack-snaps-flush-to-a-wall-face-and-r-turns-it-square-to-its-room]]
- [[ADR-0026-room-derivation-planar-face-enumeration]]
- [[ADR-0058-donut-and-courtyard-rooms-via-hole-rings]]
- [[ADR-0150-slab-side-face-inset-off-shared-centerline]]
- [[ADR-0257-element-kinds-are-described-once-per-layer-and-named-by-one-element-reference]]
- [[ADR-0262-an-element-kind-carries-its-hit-test-its-marquee-test-and-its-label]]
- Issues #1562 and #1563, under #1275, with the criteria of #1311.
