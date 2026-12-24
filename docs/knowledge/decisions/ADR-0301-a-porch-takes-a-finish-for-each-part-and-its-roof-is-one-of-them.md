---
slug: decisions/ADR-0301-a-porch-takes-a-finish-for-each-part-and-its-roof-is-one-of-them
title: 'ADR-0301: A porch takes a finish for each part, and its roof is one of them'
type: decision
tags: [paint, surface-selection, picking, porches, roofs, inspector, finishes, plan-view, editor]
related:
  [
    decisions/ADR-0056-surface-paint-selection-and-treatments,
    decisions/ADR-0260-a-porch-is-one-element-kind-and-its-node-carries-its-roof,
    decisions/ADR-0270-a-pattern-finish-is-drawn-from-a-registry-motif-as-a-repeating-texture,
    decisions/ADR-0271-the-first-click-on-a-roof-targets-the-whole-roof-and-a-click-on-the-selected-roof-targets-one-plane,
    decisions/ADR-0290-a-porch-roof-takes-the-roof-profile-and-keeps-its-lower-and-upper-planes-apart,
  ]
sourceFiles:
  [
    docs/plans/2026-12-24-finish-a-porch-from-the-inspector.md,
    docs/specs/2026-12-04-roofs-and-porches.md,
    docs/specs/2026-12-11-porch-views.md,
    core/paint/whole-surface.ts,
    core/registries/surface-patterns.ts,
    core/scene/porch-plan-primitives.ts,
    bridge/react/scene-selection.tsx,
    editor/paint/entity-surface.ts,
    editor/elements/porch/porch-inspector.tsx,
    engine/scene/porch-deck-builder.ts,
  ]
status: current
updated: 2026-12-24
---

# ADR-0301: A porch takes a finish for each part, and its roof is one of them

## Status

Current. Written for issue #1615. It extends the click rule of
[[ADR-0271-the-first-click-on-a-roof-targets-the-whole-roof-and-a-click-on-the-selected-roof-targets-one-plane]]
to porch roofs and gives the porch the finish list that
[[ADR-0290-a-porch-roof-takes-the-roof-profile-and-keeps-its-lower-and-upper-planes-apart]] said
was missing.

## Context

The paint map has had keys for a porch since the porch was modeled: its floor, its ceiling, its
roof, and five parts (columns, piers, steps, railing, and trim). The 3D view draws a finish on
each of them, removing a porch removes its keys, and a saved file keeps them. Nothing in the
editor could write one. A click on a porch in 3D named a surface, and the selection then cleared
it, because a porch had no paint target.

A porch differs from a roof or a chimney in how many surfaces it has. A wrap-around porch with a
mansard roof can draw eight parts and a dozen roof planes. It is also mostly painted woodwork, and
on an old house each part often has its own color and sheen.

## Decision

1. **The click.** A click in 3D targets the part it hits, such as the deck, a column, or the
   railing. The roof is one of those parts, so the first click on it targets the whole porch roof.
   A click on a plane while the roof or one of its planes is the target picks that plane. The
   rule reads the active surface as well as the selection. A porch is often already selected by
   its deck when the user reaches for the roof, and the rule of ADR-0271 alone would then finish
   one plane.
2. **The selection.** Selecting a porch in the plan targets its deck, which is the part the plan
   shows. A surface of the same porch that is already the target stays.
3. **Two short lists.** The Finish section is the last part of the porch inspector, as on a roof.
   "Applies to" lists the parts the porch draws now: Deck, Steps, Columns, Piers, Railing, Trim,
   Ceiling, Roof. While Roof is chosen, a second list, "Roof plane", offers Whole roof, each
   plane, and the roof deck. A finish on a part that the porch stops drawing stays in the project
   and shows again when the part comes back.
4. **Names.** A plane is named by the compass side it faces, "South plane", with "(lower)" and
   "(upper)" on a roof with a profile. The porch inspector already names its edges and steps this
   way. A plane with no finish of its own shows the roof's, and "Same as the roof" clears its own.
5. **Patterns.** The deck offers the floor patterns and the roof offers the roofing. The ceiling
   and the five parts take a color only.
6. **Sheen.** A part with a solid color offers the sheen control that walls and rooms have.
7. **Deck boards run out from the house.** The deck pattern is turned so that its boards are
   square to the first attached edge. One direction covers the whole deck, also where the porch
   turns a corner.
8. **The plan shows the deck's finish.** A plan primitive can name the surface whose finish tints
   its fill, and the plan canvas fills the deck with that tint. The SVG export leaves the deck in
   its surface fill for now, because it leaves the floors of rooms untinted too.

The file format does not change, and neither does its revision.

## Consequences

- Every surface that a porch draws can be finished from the inspector and from the 3D view.
- The same active surface drives the lists and the click, as ADR-0056 asks.
- A porch roof names its planes by compass side while a house roof still says "Plane 1". Issue
  #1617 brings the compass names to house roofs.
- On a wrap-around porch the boards of one leg run along the house. Builders often miter the
  boards at the corner or turn them there, and one direction for each leg would need a second
  frame on the deck.
- A box gutter on a porch roof (#1745) adds its lining to the "Roof plane" list. As on a house roof, a
  lining with no finish shows the color of its liner and not the roof's finish. Materials for the
  deck and the steps (#1334) stay in the fields of those parts, and the finish lies over them.

## Alternatives considered

- **One flat list, as on a roof.** Rejected. A wrap-around porch with a mansard roof would show
  about twenty buttons, most of them planes.
- **A finish control inside each group** (columns under Supports, treads under Steps). Rejected.
  The trim, the ceiling, and the deck have no group, and the user would lose the one place that
  shows what a click in 3D chose.
- **Keep the click rule of ADR-0271 unchanged.** Rejected for the reason in decision 1.
- **Boards along the house.** Rejected as the default. Porch floors are normally laid with the
  boards running away from the wall, so that water drains along them.

## References

- Issue #1615, and the plan `docs/plans/2026-12-24-finish-a-porch-from-the-inspector.md`.
- `docs/specs/2026-12-04-roofs-and-porches.md`, sections 9 and 10.
- `docs/specs/2026-12-11-porch-views.md`, sections 3.4, 6, and 11.
- [[ADR-0260-a-porch-is-one-element-kind-and-its-node-carries-its-roof]]
- [[ADR-0270-a-pattern-finish-is-drawn-from-a-registry-motif-as-a-repeating-texture]]
