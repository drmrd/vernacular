---
slug: decisions/ADR-0269-a-gable-end-notice-names-the-wall-by-the-compass-side-it-faces
title: 'ADR-0269: A gable-end notice names the wall by the compass side it faces'
type: decision
tags: [roofs, notices, inspector, compass, public-beta]
related:
  [
    decisions/ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle,
  ]
sourceFiles:
  [
    core/roof/roof-notices.ts,
    core/roof/roof-edge-facing.ts,
    core/scene/roof-scene-node.ts,
    core/scene/porch-roof-node.ts,
    editor/elements/roof/roof-gable-notices.tsx,
    editor/elements/roof/roof-inspector.tsx,
  ]
status: current
updated: 2026-12-16
---

# ADR-0269: A gable-end notice names the wall by the compass side it faces

## Status

Accepted on 16 December 2026 and landed with issue #1557. Issue #1598 asked for the same thing and
is a duplicate. This record builds on
[[ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle]],
which landed the pure check and left the inspector row for later.

## Context

Section 12.4 of the roofs and porches spec lists a gable-end wall that shows above a roof it should
end at. ADR-0267 added `gableEdgesAboveAnotherRoof` in `core/roof/roof-notices.ts`, which returns
the edges concerned, and said the inspector row waited. A roof can have several such edges, so the
row has to say which wall it means. The edge ids are internal, and an index depends on where the
outline starts. Neither means anything to someone looking at the plan.

## Decision

The roof inspector shows one row for each gable-end wall above another roof. The row reads "The
`<side>` gable-end wall shows above the roof it should end at." The side is one of eight compass
points: north, northeast, east, southeast, south, southwest, west, and northwest.

`roofEdgeFacing(roof, edgeId, northBearing)` in `core/roof/roof-edge-facing.ts` finds the side. It
takes the outward normal of the edge and turns it by `site.northBearing`, which is zero when the
site sets no bearing. It rounds to the nearest of the eight points. An exact tie between two points
goes to the next one clockwise. An unknown edge id gives no side, and the row is left out.

`RoofSceneNode.edgesAboveAnotherRoof` carries the edge ids, and porch roof nodes inherit it through
the spread in `core/scene/porch-roof-node.ts`. The `isRoofSceneNode` guard lets the inspector find
the node. `RoofGableNotices` in `editor/elements/roof/roof-gable-notices.tsx` renders the rows.

## Consequences

- The text matches what the user sees on the plan and in the 3D view. Turning the site north
  bearing changes the wording and never the check.
- Two gable-end walls on one roof can face the same compass point after rounding. They get the
  same wording, and each still has its own row.
- The other notices of section 12.4 still wait. They can reuse `roofEdgeFacing` when they name an
  edge.

## Alternatives considered

- **Name the edge by its id.** Rejected: ids are not shown anywhere in the interface.
- **Name it by its position in the outline.** Rejected: the numbering changes when the outline
  starts at another corner, and the user never sees it.
- **Use four points only.** Rejected: a roof turned 45 degrees from north would have no honest
  name for any of its walls.

## Changes to the spec

`docs/specs/2026-12-04-roofs-and-porches.md` now says the following.

- **Section 12.4, "Notices".** The gable-end notice names the wall by the compass side it faces.
- **Section 14.3, "Contents".** The inspector row of the gable-end notice is built (#1557). The
  other notices of section 12.4 still wait.
- **Section 17.1, "Acceptance".** The function and its inspector row both land. The other
  notices wait.

## References

- [[ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle]]:
  the pure check this record wires to the inspector.
- Issue #1557: warn when a gable-end wall shows above a roof. Issue #1598 is a duplicate.
