---
slug: decisions/ADR-0202-overlapping-walls-share-one-edge-and-drawing-over-a-wall-merges
title: 'ADR-0202: Overlapping walls share one edge that the first wall owns, and a wall drawn over a wall merges with it'
type: decision
tags: [geometry, kernel, topology, walls, rooms, overlap, degenerate-input, commands, wall-tool]
related:
  [
    decisions/ADR-0026-room-derivation-planar-face-enumeration,
    decisions/ADR-0179-domain-rules-in-command-handlers,
    decisions/ADR-0097-evaluate-doubly-connected-edge-list-for-plan-geometry,
    decisions/ADR-0199-derived-tolerances-exact-junctions-and-lengths-that-read-back,
    decisions/ADR-0201-wall-path-accessor-and-the-arc-wall-made-by-bending,
    decisions/ADR-0203-room-records-bind-to-rooms-by-wall-faces-and-an-anchor,
  ]
sourceFiles:
  [
    core/topology/wall-graph.ts,
    core/topology/wall-network.ts,
    core/topology/floor-plan-geometry.ts,
    core/topology/opening-edge.ts,
    core/topology/rooms.ts,
    core/topology/uncovered-parts.ts,
    core/topology/register-wall-stretches.ts,
    core/geometry/segment.ts,
    core/commands/handlers/wall-commands.ts,
    editor/plan/wall-tool.ts,
    editor/plan/dispatch-wall-vertex.ts,
    editor/plan/use-plan-interaction.ts,
    docs/specs/2026-11-18-geometric-kernel-and-first-arc-wall.md,
  ]
status: current
updated: 2026-11-28
---

# ADR-0202: Overlapping walls share one edge that the first wall owns, and a wall drawn over a wall merges with it

## Status

Current. The owner approved the kernel specification
(`docs/specs/2026-11-18-geometric-kernel-and-first-arc-wall.md`) on 2026-11-18, including its
decision of 2026-11-17 that a wall drawn over part of another wall merges with it. Room derivation
handles straight collinear overlaps as described in ADR-0026. Overlapping arcs and the ordering
of tangent arcs at a junction belong to the arc-wall work in ADR-0201.

## Context

On 2026-11-14 the architecture review compared a plain square with three versions of the same
room. One had a second wall along part of an edge, another had that wall run past the corner, and
the third had an exact copy of an edge. All three lost the room. The graph split the walls at
junctions but kept two edges along the shared stretch. Both left a junction at the same angle,
and the face walk joined the room to the outer face. [Issue #681](https://github.com/drmrd/vernacular/issues/681)

## Decision

### The derivation

1. The derivation is total. For any list of walls it returns a plan geometry, and no input makes a
   room disappear that the walls enclose.
2. Two walls overlap when they lie on the same line or the same circle, under the test of ADR-0199,
   and share a stretch longer than the length tolerance. The graph makes one edge for the shared
   stretch.
3. The earliest wall in the floor's wall list that contains the shared stretch owns its edge.
   The edge follows the owner's direction. Its thickness comes from that wall, as do the footprint,
   3D solid, and wall faces along the room boundary. The edge lists each later wall id as covered,
   in floor order. Each later wall owns the stretches that extend beyond all earlier walls.
4. When earlier walls cover a wall over its whole length, the floor plan geometry includes its id
   in `setAside.coveredWallIds`.
5. A wall shorter than the length tolerance is set aside and listed, as today.
6. The fan around a junction is ordered by direction first and by curvature second, so the order is
   always defined, also for a straight wall and an arc that starts tangent to it
   ([[ADR-0201-wall-path-accessor-and-the-arc-wall-made-by-bending]]).

Old documents, a move, and a paste can hold an overlap whatever the drawing rule is, so these points
hold for every input.

### Saved openings on a shared stretch

A saved door or window on a covered wall cuts the owning wall on the shared stretch. The
document keeps the authored host wall id, position along that wall, and handing. For example,
a door keeps its hinge and swing when its host runs opposite to the owner. The plan and 3D
opening use the owner's wall thickness at the cut. On an exposed part of its host, the opening
uses that wall's thickness. [Issue #681](https://github.com/drmrd/vernacular/issues/681)

### Drawing over a wall merges

7. The add-wall command keeps the parts of the drawn wall that no existing wall covers and adds each
   as a wall. The existing wall does not change: it keeps its id, thickness, construction, openings,
   and paint. Where an existing wall covers some of the drawn wall, a remaining part no longer than
   the 1 mm join distance is not added. If nothing is left, no wall is added.
8. In both cases the plan says so in one line. The plan fixes the texts: "Part of this wall was
   already there." and, when nothing is added, "This wall was already there." A draw that adds
   walls is one undo step. A draw that adds nothing records no undo step and keeps redo, and
   Backspace in the wall run steps back over it without undoing anything. Where the line shows is left to the builder; if the command layer has built a place
   for notes on commands by then, the line goes there.
9. "Merge" does not join two walls into one longer wall. Joining would give the result a new extent,
   and every opening on it is measured from the wall's start.
10. One kernel function computes the parts. The handler calls it, and the wall tool calls it for the
    preview, so the user sees what will be added before the click.

For a straight wall draw, the first wall supplies the derived line used to test overlap on each
shared stretch. Clipping preserves the stretch's original extent along the wall at its saved
endpoints. If two continuing stretches share a saved endpoint and both qualify as overlaps, they
cover the draw continuously through that endpoint. A gap between saved endpoints that is longer
than the 1 mm join distance stays uncovered, even if the graph registers the two endpoints as one
junction, and becomes a wall. A gap no longer than that adds nothing.

### Moving, pasting, and dragging walls

Moving a wall, pasting one, or dragging an endpoint can also produce an overlap. The same ownership
rule applies to the resulting geometry. The command policy for merging or refusing those edits is
tracked in [issue #1195](https://github.com/drmrd/vernacular/issues/1195).

## Alternatives considered

Refuse a wall drawn over a wall. Points 7 to 10 would become a rule that rejects the wall: the editor
checks it first and shows the reason, a chained run of walls ends at the refused segment, and the
handler throws on a direct dispatch until the command layer brings typed rejections. Points 1 to 6
stay. Its cost: tracing over an underlay stops in the middle of a run, and the user has to find where
the existing wall ends and start again from there.

Keep both walls in the document and let the derivation show one. Points 1 to 6 already do that for
every overlap that does not come from drawing. As the rule for drawing it has a cost that grows:
covered walls pile up where nobody can see or select them, and one reappears when its owner is moved
or deleted.

## Consequences

- The four cases of #681 each yield one room with the area of the square, and a property test adds a
  wall along any stretch of an existing wall and finds the same rooms with the same areas.
- A document that already holds two overlapping walls opens, shows each stretch once in the plan and
  in 3D, and lists the covered wall.
- The document can hold less than the user drew. A user who draws over a wall to give that stretch
  another thickness gets no change and one line of text.

## References

- `docs/specs/2026-11-18-geometric-kernel-and-first-arc-wall.md`, sections 5.1 (point 4) and 5.5.
- `docs/plans/2026-11-19-geometric-kernel-and-first-arc-wall.md`, "Decisions this plan makes".
- Issues #681 and #687.
