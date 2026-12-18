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
spec). It extends ADR-0245 and treats that record's conventions as provisional.

## Context

ADR-0245 makes a roof an authored convex body. Each outline edge is an eave, a gable, or abutting,
and the surface is the lowest of the eave planes, one plane on each eave edge, all at one pitch.
The model stores no form. Hip, gable, and shed are read from the edge kinds.

Those conventions were meant as a first step. They are to be extended as Vernacular supports more
roof designs, and this record is the first extension. So it should not fix them in place: a later
design should be able to add to the profile without a migration.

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

A mansard often ends in a flat deck. An upper pitch of 0 would make every upper plane the same
level plane, and the face derivation has no line between two coincident planes.

## Decision

1. **The profile is a list of breaks, stored on each roof.** `Roof.profile?: RoofProfile` holds
   `breaks`, and each `RoofBreak` has a `height` above the plate and a `pitchAbove`. The lower
   pitch stays in `pitch`. All three values belong to the roof: period presets fill them in, and
   the inspector edits them. The model still stores no form: a mansard is a profile on a hip
   outline, and a gambrel is a profile on a gable outline. The rules accept exactly one break for
   now. The schema sets no upper limit, so a three-pitch roof later needs no schema change.

2. **The break is a height.** We store the break as a height above the plate, not as a horizontal
   inset, because a designer sizes a mansard by the story it holds, the height stays put when the
   lower pitch is edited, and it stays a usable number as the lower plane nears vertical, where an
   inset shrinks toward 0.

3. **Each eave edge gives a plane for each tier, and the body is the lowest of them all.** The
   upper plane starts at the break height, `height / pitch` in from the plate line, and rises at
   `pitchAbove`. A plane carries its own pitch and its height at its origin line, and the line
   where two planes meet is worked out from both. For a roof with no profile, every plane has the
   roof's pitch and a height of 0 at its origin, and the result must not change in any bit, so the
   existing faces and baselines stay as they are.

4. **A pitch of 0 above the break makes one deck plane.** The derivation then builds a single
   level plane for the whole roof in place of the upper planes, so no two planes coincide and no
   merge rule is needed. The deck face belongs to no edge. The crease formula handles a level
   plane without dividing by its pitch.

5. **Faces and scene planes carry a tier.** The tier counts the breaks below a plane. A lower face
   or scene plane leaves the field out, so the output for a roof with no profile is unchanged.
   Eaves, soffits, fascias, and eave ends belong to the lower plane.

6. **A new line kind, `break`.** A convex crease is a ridge or a hip when the surface falls away
   from it on both sides, and a break when one side falls away and the other rises or stays level.
   The plan draws it in the crease style. No line of a roof without a profile changes kind.

7. **The upper planes and the deck have their own paint keys.** An upper plane is
   `roof-plane:<roofId>:<edgeId>:upper-1`, from a `roof-plane` ref with `tier: 1`, and a later
   second break gives `upper-2`. The deck is a new kind, `roof-deck:<roofId>`, which cannot clash
   with an edge id. The lower plane keeps `roof-plane:<roofId>:<edgeId>`. An upper plane or a deck
   without a treatment falls back to the whole roof, not to the lower plane, because the two
   usually wear different roofing. A roof's removal drops these keys with the rest. A scope for
   "every upper plane" is left for later. It needs a second fallback step, and adding it later
   changes no stored key.

8. **The texture frames.** An upper plane's second axis follows `pitchAbove`, and its origin sits
   one lower slope length below the break line, down the upper plane, so courses run on across
   the break. A deck's frame lies level, along the roof's first eave edge and its inward normal,
   measured from the plan origin.

9. **The change is additive.** `schemaRevision` of version 19 goes from 1 to 2, with no migration
   (ADR-0178). The format specification gains `profile` in its Roof entry when the field lands.

10. **One command sets a form.** `floor/set-roof-form` sets the edge kinds and the roof parameters
    in one undo step, so a click on Mansard or Gambrel (edge kinds, pitch, profile) or back to a
    plain form (edge kinds, pitch, no profile) is one step. `floor/set-roof-parameters` carries
    the profile, and parameters without one clear it.

## Consequences

- A flat mansard deck ships with the two-plane roofs, and the scene baseline and the inspector
  cover it.
- A tall break on a narrow roof leaves the upper planes with no face, and the roof looks plain.
  That is allowed, and no notice is raised.
- A memo that compares roofs by their fields must compare `profile` too, or a neighbor roof keeps
  a stale join after a profile edit.
- A porch roof gets a mansard (#1649) by giving `PorchRoof` an optional profile that `porchRoof`
  copies onto the body, plus porch forms of the upper plane key and the deck key. The geometry
  needs nothing more.
- Later roof designs extend this profile. A second break lifts a rule, a different profile on
  each edge is an optional override on the edge, and a curved or bellcast profile adds a field
  beside `breaks` and a rule other than the lowest plane. Planes that carry their own pitch also
  make a different pitch on each edge a smaller step.
