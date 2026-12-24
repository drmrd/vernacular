---
slug: decisions/ADR-0271-the-first-click-on-a-roof-targets-the-whole-roof-and-a-click-on-the-selected-roof-targets-one-plane
title: 'ADR-0271: The first click on a roof targets the whole roof, and a click on the selected roof targets one plane'
type: decision
tags: [paint, surface-selection, picking, roofs, inspector, finishes, bridge, editor, public-beta]
related:
  [
    decisions/ADR-0056-surface-paint-selection-and-treatments,
    decisions/ADR-0224-one-3d-pick-gives-the-selection-and-the-paint-target,
    decisions/ADR-0237-a-layered-assembly-holds-structure-and-the-finish-stays-a-surface-treatment,
    decisions/ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity,
    decisions/ADR-0270-a-pattern-finish-is-drawn-from-a-registry-motif-as-a-repeating-texture,
  ]
sourceFiles:
  [
    docs/plans/2026-12-16-roof-finishes.md,
    docs/specs/2026-12-04-roofs-and-porches.md,
    core/paint/whole-surface.ts,
    bridge/react/scene-selection.tsx,
    editor/paint/entity-surface.ts,
    editor/paint/pattern-picker.tsx,
    editor/elements/roof/roof-finish-section.tsx,
    editor/elements/roof/roof-inspector.tsx,
    bridge/react/roof-finish-acceptance.test.ts,
    e2e/tests/journeys/finish-a-roof.spec.ts,
  ]
status: current
updated: 2026-12-24
---

# ADR-0271: The first click on a roof targets the whole roof, and a click on the selected roof targets one plane

## Status

Current. Built for issue #1553. It amends [[ADR-0056-surface-paint-selection-and-treatments]],
which defined the paint target and listed the surfaces a click can name, and
[[ADR-0224-one-3d-pick-gives-the-selection-and-the-paint-target]], which made one 3D pick give the
selection and the paint target. Both carry a dated note that points here.

Note of 24 December 2026, for issue #1615: a porch roof follows this rule with one addition. A
porch has other parts, so a click on a plane of a selected porch targets that plane only when the
roof or one of its planes is already the target
([[ADR-0301-a-porch-takes-a-finish-for-each-part-and-its-roof-is-one-of-them]]). A house roof has
the same addition since its gable walls and its trim take a finish too, as the update at the end of
this record says.

## Context

A roof has a `roof-plane` surface ref in two forms. The ref with an edge id is one plane, and the
ref without one is the whole roof. A plane with no finish of its own takes the finish of the whole
roof (`docs/specs/2026-12-04-roofs-and-porches.md`, section 9.1). So the stored paint can already
say "shingles overall, slate on the south plane."

Before this change a click on a roof gave no paint target at all. `paintTargetForSelection` cleared
the target for any element that is not a wall or a room, and the 3D pick named a roof plane only
as a surface. Two questions were open.

1. A click in 3D lands on one plane. Should it finish that plane or the roof? Most clicks on a roof aim to change the whole roof. Finishing one plane is rarer and more deliberate.
2. The click cannot be the only way. A plane may be small, hidden behind a ridge, or one of many.
   The user needs a control that shows what is finished and lets them pick the scope.

## Decision

### The click

The first click on a roof that is not selected targets the whole roof. A click on a plane of the
roof that is already selected targets that plane. Selecting a roof in the plan targets the whole
roof.

The rule lives in the click path, not in the pick. `pickScene` still reports the plane it hit, as
ADR-0224 says. `commitSelectionAt` in `bridge/react/scene-selection.tsx` asks the shared selection
whether the picked element is already selected. If it is, the picked surface is the paint target.
If it is not, the target is `wholeSurfaceOf(surface)`, a pure function in `core/paint/` that drops
the edge id of a `roof-plane` ref and returns any other ref unchanged. A wall face and a floor are
unaffected.

`paintTargetForSelection` handles a selection made another way. One selected roof keeps a
`roof-plane` target of that roof if the active surface already is one, so a plane that the user chose
survives a selection change that names the same roof. Otherwise it takes the whole roof. A mixed
selection and a roof whose id only begins with another roof's id do not match, and tests pin both.

### The inspector

The roof inspector has a Finish section (`editor/elements/roof/roof-finish-section.tsx`).

- "Applies to" lists Whole roof and then Plane 1 to Plane n, one for each eave plane in outline
  order. It shows the active surface and sets it, so the click and the list are two views of one
  state, as ADR-0056 requires of the plan and the 3D view.
- The section offers the color picker and the roofing pattern list. It offers no installed-texture
  picker, because roofing image textures are not built yet.
- A plane with no finish of its own shows the finish of the whole roof, since that is what the plane
  draws with. Once the plane has its own finish, a "Same as the roof" button clears the override
  with `clearSurfacePaint`, and the plane goes back to the roof.
- If the active surface is a plane that is not an eave plane, such as the plane of a gable edge, or a
  plane of another roof, the list shows Whole roof. The list never shows a plane that it cannot
  change.

One `PatternPicker` serves floors and roofs. It lists the pattern family for the active surface
kind (ADR-0270) and dispatches `assignSurfaceTreatment`.

## Consequences

- One click finishes a whole roof, the common case, and a click on a plane of the selected roof finishes only that plane. A user who clicks a plane of an unselected roof and sees the whole
  roof change can read the scope in the "Applies to" list.
- The same click on a plane acts differently once the roof is selected, so the result depends on selection state. The list in the inspector is the way out when the click does the wrong thing.
- A plane that differs from its roof is easy to see and easy to undo: the list names it, and "Same
  as the roof" is one command and one undo step.
- Planes are named Plane 1 to n and not by compass side. A name by compass side, and a highlight of
  the active plane in 3D, are on the follow-up list.
- A gable-end wall, a roof's trim, a chimney, and a porch roof take no finish from the inspector yet.
  Their refs exist in the paint map, and their sections are follow-up work.

## Alternatives considered

- **A click always targets the plane it hits.** Rejected. Finishing a whole roof would take one click
  for every plane, and a hip roof has four or more.
- **A click always targets the whole roof, and only the inspector reaches a plane.** Rejected. A user
  who looks at a plane in 3D and wants it different would have to leave the view to say so. The
  click on the selected roof costs nothing for the user who never uses it.
- **A modifier key to reach a plane.** Rejected. A modifier key is not discoverable. The selection state is already
  visible, and ADR-0224 uses the selection and the paint target as one thing.
- **Decide in the pick.** Rejected. The pick should report what it hit. Whether that is the target
  depends on the selection, which the pick does not know, and keeping the rule in the click path
  keeps `pickScene` unchanged for every other element.

## References

- Issue #1553, and the plan `docs/plans/2026-12-16-roof-finishes.md`.
- [[ADR-0056-surface-paint-selection-and-treatments]]: the paint target, the active surface, and the
  rule that the plan and the 3D view share it.
- [[ADR-0224-one-3d-pick-gives-the-selection-and-the-paint-target]]: one pick for the selection and
  the target.
- [[ADR-0237-a-layered-assembly-holds-structure-and-the-finish-stays-a-surface-treatment]]: a finish
  stays a surface treatment in `Project.paint`.
- [[ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity]]: the roof and
  its planes.
- [[ADR-0270-a-pattern-finish-is-drawn-from-a-registry-motif-as-a-repeating-texture]]: what a pattern
  finish draws.
- `docs/specs/2026-12-04-roofs-and-porches.md`, section 9.1.

## Update, 2026-12-24: gable walls and trim join the Finish section of a roof

ADR-0314 lists the gable walls and the trim under "Applies to", after the planes, the deck, and the
gutter lining. A selected roof keeps any surface that carries its id as the paint target. The first
click on a gable wall or on the trim targets that part, because the finish of the whole roof does
not reach it. A click on the selected roof targets one plane only while the roof covering, or a part
of it, is the target. After a gable wall or the trim, the first click on a plane targets the whole
roof again.
