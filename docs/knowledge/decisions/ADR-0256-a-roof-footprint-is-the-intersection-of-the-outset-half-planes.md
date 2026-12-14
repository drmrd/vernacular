---
slug: decisions/ADR-0256-a-roof-footprint-is-the-intersection-of-the-outset-half-planes
title: 'ADR-0256: A roof footprint is the intersection of the outset half-planes'
type: decision
tags: [roofs, geometry, derived-geometry, convexity, tolerance]
related:
  [
    decisions/ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity,
    decisions/ADR-0246-porches-and-chimney-stacks-join-the-public-beta,
  ]
sourceFiles:
  [
    docs/specs/2026-12-04-roofs-and-porches.md,
    docs/plans/2026-12-05-derived-roofs-core.md,
    core/roof/roof-body.ts,
    core/roof/roof-geometry.ts,
    core/roof/roof-eaves.ts,
    core/roof/roof-corner-groups.ts,
    core/geometry/convex-clip.ts,
    core/roof/roof-rules.ts,
  ]
status: current
updated: 2026-12-14
---

# ADR-0256: A roof footprint is the intersection of the outset half-planes

## Status

Current, 2026-12-06. This record changes section 6.1 of the roofs and porches design
(`docs/specs/2026-12-04-roofs-and-porches.md`), which named the polygon offset for the footprint. The
spec edit lands in the same commit.

## Context

A roof is a stored convex outline whose edges are eave, gable, or abutting. Its surface is defined
over a footprint: the outline moved outward by the eave overhang, the rake overhang, or nothing,
depending on each edge's kind. The design said the existing polygon offset in `core/geometry`
already did that, and the first version of the derivation used it.

The offset does not work for this. It moves each edge and rejoins neighbors at the new corners. When an
overhang is large enough to pass the point where the neighboring lines meet, a segment turns
backwards. When two neighbors have different overhangs and the corner between them is nearly
straight, the offset adds a bevel. Neither result is convex. A property test over 20,000 generated
roofs found a reversed, non-convex footprint in 14.5 percent of them, and the area property caught 40
of those. Every later piece (faces, lines, gable-end walls, soffits, fascias) is a clip of a convex
polygon, and the design requires a convex footprint (sections 6.1 and 6.2), so a footprint that is
not convex breaks them all.

## Decision

**The footprint is the intersection of the outset half-planes.** Each outline edge gives the
half-plane to the left of its line, moved outward by `overhang` at an eave edge, `rakeOverhang` at a
gable edge, and 0 at an abutting edge. `roofFootprint` starts from a square of the supported extent
and clips it with each of these half-planes in turn, using the convex clip that every other roof
piece already uses. The result is the convex polygon they share, counterclockwise.

The rule has these consequences, all intended:

- An overhang never passes a neighbor's outset line. Where it would, the neighbor's line cuts it off.
- An outline edge can have a shorter footprint edge, or none.
- Footprint corners do not match outline corners by index. Code that needs the outline edge for a
  footprint edge cannot use an index.
- Every footprint edge lies on the outset line of exactly one outline edge and takes that edge's
  kind. It is found as the outline edge whose outset line is nearest to the footprint edge's
  midpoint. The same rule covers every edge.

**There is no refusal rule.** The derivation does not reject a roof whose overhang is too large for
its outline. A user scrubbing the overhang field would see the roof flicker between accepted and
refused values, and the point where it flips depends on every edge, so it is not predictable. The
footprint trims the overhang that does not fit, so a roof inside the supported extent has a
footprint, though it can be a sliver. Note, 2026-12-14: a sliver with no face is now refused by
the roof rules, with a message that names the thin outline (issue #1352). The footprint starts from the square of the supported extent
(`SUPPORTED_EXTENT_MM`, 1,000,000 mm, in `core/geometry/tolerance.ts`). `checkedRoof`
(`core/roof/roof-rules.ts`) refuses a roof unless its footprint, taken before that square cuts it,
lies inside or on the square, so a command never stores a roof that the square would cut. A roof
read from a file that breaks this rule is kept as it is and gives no geometry (format
specification, section 4.1). This is not the refusal rule rejected above. The footprint only grows as an overhang grows, so a scrub crosses one
threshold. The check clips from a square twice the supported extent and compares with `<=`, so a
footprint that ends exactly on the edge may be refused by a rounding step of about a nanometer but is
never wrongly accepted.

**Corners join within 0.1 mm.** Where the clips leave two region corners almost on top of each other, they are
treated as one corner when every eave plane at either corner is at the same height within the length
tolerance at both. The reach is 100 length tolerances, 0.1 mm (`JOINING_REACH_MM` in
`core/roof/roof-corner-groups.ts`). Farther corners stay apart, and a real crease shorter than the
reach collapses. A corner at a near-straight bend is poorly conditioned along the line: the region is
exact to about 6e-6 mm, but the corner itself can sit about 2 mm from the matching face or fascia
corner. Callers compare regions, not corners.

## Alternatives considered

- **Keep the polygon offset and repair its output.** Detecting a reversed segment and removing it
  needs the same neighbor-line test as the half-plane rule, with more cases. Rejected.
- **Refuse a roof whose overhang passes a neighbor's outset line.** Rejected for the reason above: the
  boundary is unpredictable while the user scrubs a value, and an error in the middle of a drag is
  worse than a trimmed overhang.
- **A true non-convex footprint.** It would keep the larger overhang at a near-straight corner between
  two different overhangs. It would also break the convex-clip primitive under every derived piece,
  and the design scopes non-convex roofs to a later slice. Deferred, not rejected: see the issues
  below.

## Consequences

- The footprint is always convex, so the faces, lines, gable-end walls, and eaves stay clips of
  convex polygons.
- At a near-straight corner between two different overhangs, the larger overhang is trimmed. Staying convex has that cost.
- An eave whose neighbors' outset lines meet before its own is truncated. Its face never reaches
  its eave line, so it gets a level soffit and no fascia. The limit is recorded in
  `core/roof/roof-eaves.ts`.
- Tests compare footprints as regions, with a tolerance, and not corner by corner.

## Known limits and follow-ups

- Issue #1297 tracks the limits of the roof geometry, including the trimmed overhang at a
  near-straight corner and a possible true non-convex footprint for 1.0.
- Issue #1298 tracks the design of the truncated eave.
- An acute corner has no miter limit. Its footprint corner lies `overhang / sin(angle / 2)` from the
  outline corner, 7.7 m for a 30 degree corner at the largest overhang, and only the supported
  extent bounds it. Issue #1301 tracks the miter at an acute corner and a flat outline that derives
  no footprint.

## References

- Issue #1034, the roof geometry in core.
- Spec: `docs/specs/2026-12-04-roofs-and-porches.md`, section 6.1.
- Plan: `docs/plans/2026-12-05-derived-roofs-core.md`, decision 12 and cycles 4 and 8.
- ADR-0245 (roofs are authored convex bodies), ADR-0246 (porches and chimney stacks join the beta).
