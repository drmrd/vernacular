---
slug: decisions/ADR-0284-a-roof-profile-gives-each-eave-a-lower-and-an-upper-plane
title: 'ADR-0284: A roof profile gives each eave a lower and an upper plane'
type: decision
tags: [roofs, derived-geometry, schema, finishes]
related:
  [
    decisions/ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity,
    decisions/ADR-0246-porches-and-chimney-stacks-join-the-public-beta,
    decisions/ADR-0178-schema-version-and-revision,
    decisions/ADR-0279-a-porch-roof-above-the-eave-runs-on-into-the-roof-of-its-floor,
  ]
sourceFiles:
  [
    docs/specs/2026-12-18-mansard-and-gambrel-roofs.md,
    docs/specs/2026-12-04-roofs-and-porches.md,
    docs/plans/2026-12-18-mansard-and-gambrel-roofs.md,
  ]
status: current
updated: 2026-12-18
---

# ADR-0284: A roof profile gives each eave a lower and an upper plane

## Status

Accepted on 18 December 2026 with the spec `docs/specs/2026-12-18-mansard-and-gambrel-roofs.md`
and the plan `docs/plans/2026-12-18-mansard-and-gambrel-roofs.md`, for issue #1279. It amends
sections 4.1, 5, 6.3, 9.1, 9.2, and 16 of `docs/specs/2026-12-04-roofs-and-porches.md` (the roofs
spec), and it extends ADR-0245 without changing its rulings.

## Context

ADR-0245 makes a roof an authored convex body. Each outline edge is an eave, a gable, or abutting,
and the surface is the lowest of the eave planes, one plane on each eave edge, all at one pitch.
The model stores no form. Hip, gable, and shed are read from the edge kinds.

ADR-0246 moved mansard and gambrel roofs to 1.0, since each adds a second plane to an eave and that
is easier to build once the one-plane bodies are proven. The one-plane bodies, their joins, and the
porch roofs have landed since. Section 16 of the roofs spec kept the door open with one sentence: a
profile on the roof gives each eave two planes, and the lowest plane rule and the clipping stay the
same.

That sentence holds, but only for a profile that is concave seen from above: a steep plane from
the eave and a shallower plane above the break. Then the surface over one eave is the lower of the
two planes, and the whole body is still the lowest of its planes. A bellcast eave, which flattens
toward the eave, is convex and would need a different rule.

Several parts of the roofs spec assume one plane per eave edge. Faces, scene planes, and paint
keys are named by the edge id. The line kinds tell a ridge from a hip by height alone, so a level
break line would read as a ridge. The texture frame of section 9.2 starts every plane at the plate
with one pitch.

## Decision

1. **The profile is one optional field on the roof.** `Roof.profile?: RoofProfile`, with
   `breakHeight` (millimeters above the plate, above 0) and `upperPitch` (above 0 and below
   `pitch`). `pitch` stays the pitch of the plane that rises from the eave. The model still stores
   no form: a mansard is a profile on a hip outline, and a gambrel is a profile on a gable outline.
   The break is a height, not a horizontal inset, because a designer sizes a mansard by the story
   it holds.

2. **Each eave edge gives two planes, and the body is the lowest of them all.** The upper plane
   starts at the break height, `breakHeight / pitch` in from the plate line, and rises at
   `upperPitch`. A plane carries its own pitch and its height at its origin line, and the line
   where two planes meet is worked out from both. For a roof with no profile, every plane has the
   roof's pitch and a height of 0 at its origin, and the result must not change in any bit, so the
   existing faces and baselines stay as they are.

3. **Faces and scene planes carry a tier.** A face or a scene plane of an upper plane carries
   `tier: 'upper'`. A lower one leaves the field out, so the output for a roof with no profile is
   unchanged. Eaves, soffits, fascias, and eave ends belong to the lower plane.

4. **A new line kind, `break`.** It names a convex crease where the surface falls the same way on
   both sides. The plan draws it in the crease style. A ridge is level too, but the surface falls
   away from it on both sides, so the kinds are told apart by slope, not by height. No line of a
   roof without a profile changes kind.

5. **An upper plane has its own paint key.** `roof-plane:<roofId>:<edgeId>:upper`, from a
   `roof-plane` ref with `tier: 'upper'`. The lower plane keeps `roof-plane:<roofId>:<edgeId>`. An
   upper plane without a treatment falls back to the whole roof, not to the lower plane, because
   the two usually wear different roofing. A roof's removal drops the upper keys with the rest,
   since they share the `roof-plane` kind. A scope for "every upper plane" is left for later. It
   needs a second fallback step, and adding it later changes no stored key.

6. **An upper plane's texture frame continues the lower one.** Its second axis follows
   `upperPitch`. Its origin sits one lower slope length below the break line, down the upper
   plane, so courses run on across the break.

7. **The change is additive.** `schemaRevision` of version 19 goes from 1 to 2, with no migration
   (ADR-0178). The format specification gains `profile` in its Roof entry when the field lands.

8. **One command sets a form.** `floor/set-roof-form` sets the edge kinds and the roof parameters
   in one undo step, so a click on Mansard or Gambrel (edge kinds, pitch, profile) or back to a
   plain form (edge kinds, pitch, no profile) is one step. `floor/set-roof-parameters` carries the
   profile, and parameters without one clear it.

## Consequences

- A flat mansard deck (an upper pitch of 0) is refused. Coincident planes would need a merge rule
  and their own finish key. A follow-up issue tracks it.
- A tall break on a narrow roof leaves the upper planes with no face, and the roof looks plain.
  That is allowed, and no notice is raised.
- A memo that compares roofs by their fields must compare `profile` too, or a neighbor roof keeps
  a stale join after a profile edit.
- A porch roof gets a mansard (#1649) by giving `PorchRoof` an optional profile that `porchRoof`
  copies onto the body, and a `porch-roof:<porchId>:<edgeId>:upper` key. The geometry needs
  nothing more.
- A different profile on each edge, and a different pitch on each edge, stay later work. Planes
  that carry their own pitch make both smaller steps.
