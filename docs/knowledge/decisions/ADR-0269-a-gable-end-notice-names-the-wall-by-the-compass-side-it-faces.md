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

Accepted on 16 December 2026, landed with issue #1557 (issue #1598 is a duplicate). It builds on
[[ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle]],
which added the pure check and left the inspector row for later.

## Context

Section 12.4 of the roofs and porches spec lists a gable-end wall that shows above a roof it should
end at. `gableEdgesAboveAnotherRoof` in `core/roof/roof-notices.ts` returns the edges concerned. A
roof can have several, so each row has to say which wall it means. Edge ids are internal, and an
index changes with the corner where the outline starts. Neither means anything to someone looking
at the plan.

## Decision

The roof inspector shows one row for each such wall: "The `<side>` gable-end wall shows above the
roof it should end at." The side is one of eight compass points.

`roofEdgeFacing(roof, edgeId, northBearing)` in `core/roof/roof-edge-facing.ts` finds it. It turns
the edge's outward normal by `site.northBearing` (zero when the site sets none) and rounds to the
nearest point. A tie goes to the next point clockwise. It works for an outline of either winding,
because it reads the winding from the signed area, and a loaded file can keep a clockwise outline. An unknown edge id gives no side, and the
row is left out.

`RoofSceneNode.edgesAboveAnotherRoof` carries the edge ids, and porch roof nodes inherit it through
the spread in `core/scene/porch-roof-node.ts`. The porch inspector does not show the notice yet; that
is a follow-up. The `isRoofSceneNode` guard lets the inspector find
the node, and `RoofGableNotices` renders the rows.

## Consequences

- The wording matches the compass on the plan. Changing the site north bearing changes the wording,
  never the check. With no stored bearing, daylight in the 3D view takes north from the front of the
  house, while the notice takes plan-up as north, so the two can differ.
- Two walls on one roof can round to the same point. They read the same and keep separate rows.
- Two other notices of section 12.4 are built: the plate height below the wall height and the
  chimney with no roof over it. The roof edge that has left its wall (#1591) and the porch whose deck
  is at or below grade while it has steps still wait. They can reuse `roofEdgeFacing`.

## Alternatives considered

- **The edge id.** Rejected: the interface never shows ids.
- **The position in the outline.** Rejected: the numbering depends on the starting corner.
- **Four points only.** Rejected: a roof turned 45 degrees from north would have no honest name.

## Changes to the spec

`docs/specs/2026-12-04-roofs-and-porches.md` now says the following.

- **Section 12.4.** The gable-end notice names the wall by the compass side it faces.
- **Section 14.3.** The inspector row of that notice is built (#1557). The roof-edge and porch notices wait.
- **Section 17.1.** The notice and its inspector row both land. The roof-edge and porch notices wait.

## References

- [[ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle]]:
  the pure check this record wires to the inspector.
- Issue #1557: warn when a gable-end wall shows above a roof.
