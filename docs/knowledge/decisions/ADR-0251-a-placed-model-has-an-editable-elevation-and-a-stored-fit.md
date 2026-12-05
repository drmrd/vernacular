---
slug: decisions/ADR-0251-a-placed-model-has-an-editable-elevation-and-a-stored-fit
title: 'ADR-0251: A placed model has an editable elevation and a stored fit, contain or stretch'
type: decision
tags: [architecture, furniture, model, schema, commands, three-d-preview, walk-mode, formats]
related:
  [
    decisions/ADR-0092-furniture-instance-model,
    decisions/ADR-0094-furniture-massing-in-3d,
    decisions/ADR-0095-furniture-3d-mesh-loader,
    decisions/ADR-0108-validate-dimension-commands-in-core,
    decisions/ADR-0178-schema-version-and-revision,
    decisions/ADR-0179-domain-rules-in-command-handlers,
    decisions/ADR-0184-known-keys-from-the-schema-for-the-save-time-graft,
    decisions/ADR-0236-asset-contracts-are-optional-manifest-fields-in-millimeters,
  ]
sourceFiles:
  [
    docs/specs/2026-06-10-vernacular-floor-plan-format.md,
    docs/plans/2026-12-05-model-elevation-and-stretch-fit.md,
    core/model/types.ts,
    core/model/factories.ts,
    core/commands/handlers/furniture-elevation-and-fit-commands.ts,
    core/model/furniture-fit.ts,
    editor/plan/furniture-inspector.tsx,
    core/units/length-bounds.ts,
    engine/scene/furniture-model.ts,
    engine/scene/furniture-builder.ts,
  ]
status: proposed
updated: 2026-12-05
---

# ADR-0251: A placed model has an editable elevation and a stored fit, contain or stretch

## Status

Proposed, 2026-12-05. Every open question in the plan
(`docs/plans/2026-12-05-model-elevation-and-stretch-fit.md`) was settled with the option the plan
recommends. The owner has not reviewed them yet. The record stays proposed until the owner does, and a
different ruling on any item below changes only that item.

This record changes the format specification (`docs/specs/2026-06-10-vernacular-floor-plan-format.md`).
Section 4.1 gains the furniture entities, including the new optional `fit` field, and the
reserved-name table in section 6.5 stops listing `floor.furniture` as reserved. The furniture array
has been part of the CORE schema since schema version 10 (ADR-0092), so the old row was already
wrong. Both edits land in the same commit as this record.

## Context

A placed piece of furniture or a fixture has stored an `elevationZ` since ADR-0092, and both
renderers honor it (ADR-0094 for the massing box, ADR-0095 for a loaded model). Nothing in the
application edits it. Every piece sits on the floor, so a ceiling light, a wall-mounted shelf, or a
model standing in for a roof or a porch cannot be placed where it belongs.

A loaded model has one fit today. ADR-0095 scales it uniformly so it stays inside the footprint
width, the footprint depth, and the height, and the limiting axis decides the scale. The model keeps
its proportions and usually leaves a gap on the other axes. A user who has set a width, a depth, and
a height wants the model to fill that box, even when that changes its proportions.

Issue #1274 asks for both edits. They must be stored, undoable, and reachable from the keyboard.

## Decision

**Elevation has its own command.** `setFurnitureElevation` sets `elevationZ`. The rule lives in the
handler, as ADR-0108 and ADR-0179 require for dimension commands. A value from 0 through 100 000 mm
is accepted, and anything else is refused with the shared length message and leaves the project
unchanged. Zero is valid because it puts the piece back on the floor. The value is measured from the
piece's own floor, and it is not clamped to the ceiling height. A model placed above the walls of the
top story, such as a stand-in roof, must be possible.

**`fit` is an optional field of `FurnitureInstance`.** Its values are `contain` and `stretch`. A
missing key means `contain`, which is today's uniform fit. The application writes the key only for
`stretch`, and a cleared field removes the key (ADR-0184). A reader accepts an explicit `contain`,
and it refuses any other value it does not know. The engine treats everything other than `stretch`
as the uniform fit. The name is `fit` and not `fitMode` because it is short, reads well in the
stored JSON, and leaves room for a later value.

**The format change is one additive revision.** `schemaVersion` stays at 18 and `schemaRevision`
rises by one, with no migration (ADR-0178). A document without the field opens unchanged and
renders with the uniform fit. A build older than that revision reads a document with a `fit` key
tolerantly, keeps the key through a save, and says that a newer build wrote the file. A document that
claims the revision of the build or an earlier one is checked strictly, so a `fit` key in it with an
unknown value is refused (ADR-0178 and ADR-0184). The pack format does not change, and a pack entry cannot declare
an elevation or a fit.

**`stretch` scales each axis on its own.** The model's width goes to the footprint width, its depth
to the footprint depth, and its height to the piece's height. The scale follows the footprint's own
axes, so a piece turned by 30 degrees stretches along its own edges and not along the world axes.
This changes the proportions of the model, and it shears any part that sits rotated inside the
model. That is the stated cost, and it is why `contain` stays the default.

**A model that is flat on one axis still falls back to the box.** This is unchanged from ADR-0095. A
zero extent leaves nothing to scale.

**Walk mode ignores a raised piece.** A piece whose base is at or above 2000 mm no longer blocks the
walker. The value sits above the 1700 mm eye height with room for the head. Without this rule a
model raised over a room, such as a ceiling light, would wall off its whole footprint in walk mode.

**The Fit switch reads Keep proportions and Stretch.** `Contain` is a word of the format, not a word
a user would choose.

## Deferred

- A mark in the 2D plan for a raised piece, such as a dashed outline. The footprint is still right
  for selection and moving, so the plan stays as it is and a follow-up issue tracks the mark.
- A default elevation or fit that a pack entry declares for its model. The user sets both in the
  inspector. ADR-0236 keeps the pack manifest as it is for this change.
- Other fit modes, such as filling one axis only or cropping.

## Consequences

- A raised or stretched piece is a plain stored edit. Undo comes from the dispatcher's captured
  inverse, so neither command writes its own.
- A changed instance gets a new derived scene node, so the group rebuilds with no change to the
  bridge. Every furniture mesh already casts a shadow, so the shadow follows the model.
- `stretch` can distort a model badly when the footprint and the model's own proportions differ a
  lot. The user chooses it, and the inspector shows which fit is on.

## References

- Plan: `docs/plans/2026-12-05-model-elevation-and-stretch-fit.md`.
- Format specification: `docs/specs/2026-06-10-vernacular-floor-plan-format.md`, sections 4.1, 6.5,
  and 7.
- ADR-0092 (furniture instance model), ADR-0094 (massing box), ADR-0095 (model loader and the
  uniform fit), ADR-0108 and ADR-0179 (rules in the command handler), ADR-0178 (schema version and
  revision), ADR-0184 (cleared optional fields), ADR-0236 (the pack manifest).
