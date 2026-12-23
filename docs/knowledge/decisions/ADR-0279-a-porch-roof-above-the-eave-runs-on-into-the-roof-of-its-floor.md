---
slug: decisions/ADR-0279-a-porch-roof-above-the-eave-runs-on-into-the-roof-of-its-floor
title: 'ADR-0279: A porch roof above the eave runs on into the roof of its floor'
type: decision
tags: [roofs, porches, derived-geometry, public-beta]
related:
  [
    decisions/ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle,
    decisions/ADR-0259-the-porch-core-lands-as-pure-functions-and-its-roof-is-a-roof-body,
    decisions/ADR-0260-a-porch-is-one-element-kind-and-its-node-carries-its-roof,
    decisions/ADR-0256-a-roof-footprint-is-the-intersection-of-the-outset-half-planes,
    decisions/ADR-0284-a-roof-profile-gives-each-eave-a-lower-and-an-upper-plane,
  ]
sourceFiles:
  [
    docs/plans/2026-12-17-join-a-porch-roof-to-a-one-story-roof.md,
    core/roof/roof-edge-moved-out.ts,
    core/roof/run-on-distance.ts,
    core/roof/abutting-edge-run-on.ts,
    core/roof/placed-roof-bodies.ts,
  ]
status: current
updated: 2026-12-19
---

# ADR-0279: A porch roof above the eave runs on into the roof of its floor

## Status

Accepted on 18 December 2026 with the plan
`docs/plans/2026-12-17-join-a-porch-roof-to-a-one-story-roof.md`. It lands issue #1645, which was
split from #1556, and it meets acceptance item 4 of section 14.3 of the spec. It extends
[[ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle]]
and changes none of its rulings.

## Context

ADR-0259 makes a porch roof a roof body, and ADR-0267 joins it to the roofs of its floor in one
pass. The body of a porch roof ends at its wall: `porchRoof` turns an attached porch edge into an
`abutting` roof edge, and an abutting edge has no overhang. Under the eave of the house roof that is
right. The porch roof passes beneath the soffit and stops at the wall.

When the porch roof stands above the eave, it stops in midair. Take a floor with a ceiling of
2700 mm, a hip roof 10000 by 6000 at pitch 0.5 with an overhang of 400 and a plate of 2700, and a
porch from (2000, -2000) to (8000, 0) with its north edge attached, at pitch 0.25, an overhang of
300, and a plate left at the default 2700. The porch faces end on the line y = 0 at heights up to
3200, and the house plane there is at 2700. That leaves an open slot about 500 mm high. It has no
crease, and the south plane of the house shows again beneath nothing from y = 0 to about y = 1000.

Section 6.3 of the spec already names the join that belongs here: the one-sided valley of a
low-pitch porch roof against a steeper house plane. The roof body only has to reach far enough into
the house roof for the pass to find it.

## Decision

The body of a porch roof runs its abutting edge on into the roof it stands above. Only the placed
body changes. The pass then cuts the porch along valleys and hides the house plane under it, with no
change to the pass.

1. **The run-on moves the edge out.** The abutting edge of the body moves out, away from the inside
   of the roof, along the lines of its two neighbors (`roofWithEdgeMovedOut` in
   `core/roof/roof-edge-moved-out.ts`). The ids, kinds, pitch, overhangs, and plate stay. The
   result is undefined when a neighbor is parallel to the edge, when the moved edge turns around,
   or when `acceptedRoof` rejects the moved roof.
2. **How far.** Take one abutting edge `e` of a body `B` and one roof `H` of the same floor. The
   band is the footprint of `B` with the limit of `e` left out, cut to the far side of the line of
   `e`, and clipped to the footprint of `H`. For each plane `q` of `H`, the region `R_q` is the band
   clipped by `p >= q` for every plane `p` of `B`. That is a half-plane, because `p - q` is
   linear in plan. The planes of a roof are its eave planes and, when it has a profile (ADR-0284),
   the planes above each break, each with its own pitch and rise. `B` and `H` are read the same
   way. A porch roof has no profile today, so its planes are its eave planes. The surface of `H` is
   the lowest of its planes, so the
   union of the `R_q` is exactly where `B` stands above `H`. Heights are relative to the floor,
   since both bodies stand on it. For the sample, the region above the north plane begins 4500 mm
   from the line, so the porch stands above the house for 1500 mm and the valleys meet at
   (5000, 1500, 3450).
3. **The run-on reach.** Each non-degenerate `R_q` gives a span, from its nearest corner to its
   farthest corner, measured from the line of `e`. Spans rooted at the edge, which are those that
   begin within `LENGTH_TOLERANCE_MM` of the line, start the reach at their farthest corner, or at
   0 when there are none. A span then carries the reach on only if it straddles the current reach by
   more than `LENGTH_TOLERANCE_MM`: its near end lies short of the reach by more than the
   tolerance, and its far end lies beyond it. The reach moves to that far end, and this repeats
   until no span carries it on. A span that only touches the reach does not join. So a porch
   exactly as steep as the house, whose ridge only meets the house ridge, runs on to the house
   ridge, 3000 mm from the line in the sample, and stops there.
4. **When it runs on.** `runOnAbuttingEdge` returns the body's own roof unchanged unless all of
   these hold:
   - the roof has exactly one abutting edge;
   - some roof of the floor gives a run-on above `LENGTH_TOLERANCE_MM`;
   - the run-on stays short of the far side of that roof's band by more than
     `LENGTH_TOLERANCE_MM`, because a body that reaches the far side does not die into the roof and
     would show an open end;
   - the band out to the run-on lies inside the union of the outlines of the roofs of the floor,
     with no piece left by `subtractConvexPolygons` that is not degenerate;
   - the moved roof is accepted.

   The refusals are these five: no single abutting edge, no run-on above `LENGTH_TOLERANCE_MM`, a reach
   that would get to the far side of that roof, a run-on band that leaves the roofs of the floor, and a
   moved roof that is not accepted. A roof that is
   refused keeps today's body and today's slot. Under the eave every `R_q` is empty, so the 2150 mm
   porch of the existing samples keeps its body exactly.

   A porch of one body that is refused then takes the run-on body of
   [[ADR-0281-a-porch-outline-may-have-inside-corners-and-its-roof-is-one-body-for-each-maximal-rectangle]],
   decision 7, when that body dies into the roof.

5. **Two roofs on one floor.** The longest run-on wins. When two run-ons are within
   `LENGTH_TOLERANCE_MM` of each other, the roof whose far side lies farther from the line wins, so
   the result does not depend on the order of the roofs of the floor.
6. **Porches only, own floor only.** The run-on applies to porch roofs, against the roofs of the
   porch's own floor. The abutting edge of a roof, and a roof of another floor, are not run on.
   The functions take a `RoofBody`, so widening the rule later changes one call site.
7. **The footprint grows, the porch does not.** The placed body's footprint now reaches past the
   wall. The footprint feeds the bounds of the body, the height of the roof surface where a chimney top
   stands (`roofSurfaceHeightAt`), the hit bounds of the porch, and the check whether a new roof is
   covered on its floor (`isRoofCoveredOnFloor`, removed on 2026-12-23, see the note in ADR-0274).
   The plan drawing comes from the joined lines, and the deck, columns, beam, and ceiling come from
   the porch outline. The stored porch, its outline, and the schema do not change, and no command
   is added.

`placedRoofBodies` places each porch roof through `runOnAbuttingEdge`, against the bodies of the
roofs of its floor.

## Alternatives considered

- **Stop at the wall.** This is the behavior before this record, and the slot stays. Rejected.
- **Lower the plate under the eave for the user.** It closes the slot, but it changes the porch the
  user drew. Rejected.
- **Close the slot with a vertical cheek wall.** No real porch is built that way. Rejected.
- **Run every abutting edge on.** A porch in an inside corner has two abutting edges, and a roof
  with no single edge to move has no clear answer. Rejected for now. Such a porch keeps the slot,
  and the follow-up below for that case tracks it.

## Consequences

- Only the placed body changes. A porch roof under the eave is unchanged, and so are the existing
  porch scene baselines, which have no house roof.
- A porch with two abutting edges and a porch whose ridge stands above the house ridge keep the slot.
  The last would run through the roof to the far eave and show an open end. A porch whose ridge only
  meets the house ridge does run on, to that ridge. A porch past the corner of the house keeps the
  slot too when no run-on body of ADR-0281 can die into the roof.
- A porch whose roof clears the break of a two-plane house roof and is at least as steep as the
  upper plane never meets the house, so it keeps the slot too. Take a break 1000 mm in from the
  wall at 5000 mm, and a porch roof at pitch 1. At 4000 mm high at the wall the porch roof ends at
  the break, and at 4001 mm it clears the break and keeps the slot.
- The porch footprint box now reaches past the wall. The porch node sees the shape of the house roof
  through `sameRoofShape`, so a pitch change on the house roof gives a new porch node with its new
  run-on and no new cache key is needed. A neighboring roof node compares the placed roofs of its
  overlapping bodies, not their stored objects. A porch keeps its stored object while its placed
  roof changes with the house, so a comparison of stored objects would leave the neighbor with
  planes and lines of the old run-on. An edit that leaves the placed roof the same keeps the node.

## Known limits and follow-ups

- The abutting edge of a hand-drawn wing roof on the main eave line of the same floor has the same
  slot. It is not run on. File for `1.0` unless the owner ranks it higher.
- A porch roof whose ridge stands above the house ridge still stops at its wall. It needs a
  cross-gable treatment, and an issue waits until a user hits it.
- A porch in an inside corner with two abutting edges keeps the slot when it stands above the
  eave. File for `1.0`.
- A porch roof against a roof of another floor at the same height, as in a split level, is not run
  on. An issue waits until a user hits it.
- A porch with gable roof edges now has gable walls that run into the house solid. The pass raises
  their bottom as it does for any gable wall (ADR-0267, ruling 6). This is not pinned by a test.

## References

- `docs/specs/2026-12-04-roofs-and-porches.md`, sections 6.2, 6.3, and 14.3.
- `docs/plans/2026-12-17-join-a-porch-roof-to-a-one-story-roof.md`.
- [[ADR-0256-a-roof-footprint-is-the-intersection-of-the-outset-half-planes]]
- [[ADR-0259-the-porch-core-lands-as-pure-functions-and-its-roof-is-a-roof-body]]
- [[ADR-0260-a-porch-is-one-element-kind-and-its-node-carries-its-roof]]
- [[ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle]]
- [[ADR-0284-a-roof-profile-gives-each-eave-a-lower-and-an-upper-plane]]
- Issue #1645, split from #1556.
