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
    decisions/ADR-0290-a-porch-roof-takes-the-roof-profile-and-keeps-its-lower-and-upper-planes-apart,
  ]
sourceFiles:
  [
    docs/specs/2026-12-18-mansard-and-gambrel-roofs.md,
    docs/specs/2026-12-04-roofs-and-porches.md,
    docs/plans/2026-12-18-mansard-and-gambrel-roofs.md,
  ]
status: current
updated: 2026-12-22
---

# ADR-0284: A roof profile gives each eave a lower and an upper plane

## Status

Accepted on 18 December 2026 with the spec `docs/specs/2026-12-18-mansard-and-gambrel-roofs.md`
and the plan `docs/plans/2026-12-18-mansard-and-gambrel-roofs.md`, for issues #1279 and #1689. It
amends sections 4.1, 5, 6.3, 9.1, 9.2, and 16 of `docs/specs/2026-12-04-roofs-and-porches.md` (the
roofs spec). It extends ADR-0245 and treats that record's conventions as provisional.

Note of 22 December 2026, for issue #1459: no command merges with the one before it, so each
committed edit of `Break height` or `Upper pitch` is its own undo step.

## Context

ADR-0245 makes a roof an authored convex body. Each outline edge is an eave, a gable, or abutting,
and the surface is the lowest of the eave planes, one plane on each eave edge, all at one pitch.
The model stores no form. Hip, gable, and shed are read from the edge kinds.

Those conventions were a first step, to be extended as Vernacular supports more roof designs. This
record is the first extension, so it leaves them open: a later design can add to the profile
without a migration.

ADR-0246 moved mansard and gambrel roofs to 1.0, since each adds a second plane to an eave and that
is easier to build once the one-plane bodies are proven. The one-plane bodies, their joins, and the
porch roofs have landed since. Section 16 of the roofs spec left the door open with one sentence: a
profile on the roof gives each eave two planes, and the lowest plane rule and the clipping stay the
same.

That sentence holds only for a profile that is concave seen from above: a steep plane from the
eave and a shallower plane above the break. The surface over one eave is then the lower of the two
planes, and the whole body is still the lowest of its planes. A bellcast eave, which flattens
toward the eave, is convex and needs a different rule.

Several parts of the roofs spec assume one plane per eave edge. Faces, scene planes, and paint
keys are named by the edge id. The line kinds tell a ridge from a hip by height alone, so a level
break line would read as a ridge. The texture frame of section 9.2 starts every plane at the plate
with one pitch.

A mansard often ends in a flat deck. An upper pitch of 0 makes every upper plane the same level
plane, and the face derivation has no line between two coincident planes.

## Decision

1. **The profile is a list of breaks, stored on each roof.** `Roof.profile?: RoofProfile` holds
   `breaks`, and each `RoofBreak` has a `height` above the plate and a `pitchAbove`. The lower
   pitch stays in `pitch`. All three values belong to the roof: period presets fill them in, and
   the inspector edits them. The model stores no form. A profile on hip edges is a mansard, a
   profile on gable edges is a gambrel, and a profile on any other outline reads as mixed; a deck
   does not change the reading. The rules accept exactly one break for now, with a height above 0
   and a pitch above the break of at least 0 and below the lower pitch. The schema sets no upper
   limit, so a three-pitch roof later needs no schema change. The Victorian mansard preset starts
   with a flat deck, a pitch above the break of 0.

2. **The break is a height.** The break is stored as a height above the plate, not as a horizontal
   inset. A mansard is sized by the story it holds, the height stays put when the lower pitch is
   edited, and it stays a usable number as the lower plane nears vertical, where an inset shrinks
   toward 0.

3. **Each eave edge gives a plane for each tier, and the body is the lowest of them all.** The
   upper plane starts at the break height, `height / pitch` in from the plate line, and rises at
   `pitchAbove`. A plane carries its own pitch and its height at its origin line, and the line
   where two planes meet is worked out from both. For a roof with no profile, every plane has the
   roof's pitch and a height of 0 at its origin, and the result is bit for bit the same, so the
   existing faces and baselines do not change.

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
   with an edge id, and it is a paint target like any plane: the finish list offers it as `Deck`
   and keeps a treatment assigned to it. The lower plane keeps `roof-plane:<roofId>:<edgeId>`. An
   upper plane or a deck without a treatment falls back to the whole roof, not to the lower plane,
   because the two usually wear different roofing. A roof's removal drops these keys with the
   rest. A scope for "every upper plane" is left for later. It needs a second fallback step, and
   adding it later changes no stored key.

8. **The texture frames.** An upper plane's second axis follows `pitchAbove`, and its origin sits
   one lower slope length below the break line, down the upper plane, so courses run on across
   the break. A deck's frame lies level, along the roof's first eave edge and its inward normal,
   measured from the plan origin. The deck's scene node sits at the plate height plus the rise of
   its plane.

9. **The change is additive.** `schemaRevision` of version 19 goes from 1 to 2, with no migration
   (ADR-0178). The format specification gains `profile` in its Roof entry when the field lands.

10. **One command sets a form.** `SET_ROOF_FORM` (`floor/set-roof-form`) sets the edge kinds and
    the roof parameters in one undo step, so a click on Mansard or Gambrel (edge kinds, pitch,
    profile) or back to a plain form (edge kinds, pitch, no profile) is one step. The handler
    applies the parameters first and then the edge kinds, so the roof rules check the roof with
    both changes, and it refuses a command that names no edge. `floor/set-roof-parameters`
    carries the profile, and parameters without one clear it, as they clear the plate height.

11. **The inspector edits the profile.** The Form picker offers Mansard after Hip and Gambrel after
    Gable wherever the outline can take the plain form. Mansard and Gambrel take the pitch and
    profile preset of the period of the floor that holds the roof, and a plain form on a roof with a
    profile takes the plain pitch of that period and drops the profile. A change of form keeps the
    overhang and every other parameter of the roof. Two number fields follow Pitch: `Break height`,
    a length, and `Upper pitch`, which accepts 0. An entry that prints as 0 in the unit of the field
    is stored as 0, a level deck. A value the roof rules refuse is not stored. The field keeps the
    entry, marks it invalid, and shows the rule sentence "Upper pitch must be at least 0 and below
    Pitch". Pitch and Upper pitch each limit the other, so pressing Enter in that field again, after
    a change to Pitch has made the entry valid, stores it. Edits of the two fields are
    `floor/set-roof-parameters` commands, and successive edits of one roof share one undo step. The
    Form picker and the `Applies to` list of the finish section are groups of buttons that wrap onto
    further lines inside the inspector panel.

12. **The finish list names only the planes the roof has.** `Applies to` lists `Whole roof`, then
    the lower planes in outline order, then the planes above each break, ending in `Deck` when
    the roof has one. On a roof with a profile the planes read `Plane 2 (lower)` and
    `Plane 2 (upper)`; on a roof without one they read `Plane 2`. A lower plane is always listed.
    A plane above a break, and the deck, are listed only when the roof alone has a face on that
    plane. A break above the ridge, or slopes that meet below it, leave a plane with no face and
    no button.

## Consequences

- A flat mansard deck ships with the two-plane roofs, and the scene baseline and the inspector
  cover it.
- A tall break on a narrow roof leaves the upper planes with no face, and the roof looks plain.
  That is allowed, and no notice is raised. The finish list does not offer the planes that have
  no face.
- A finish on an upper plane or on the deck stays in the project when the form changes to a plain
  form, and applies again when the form changes back to Mansard.
- A memo that compares roofs by their fields must compare `profile` too, or a neighbor roof keeps
  a stale join after a profile edit.
- A porch roof gets a mansard (#1649) by giving `PorchRoof` an optional profile that `porchRoof`
  copies onto the body, plus porch forms of the upper plane key and the deck key. The geometry
  needs nothing more.
- Later roof designs extend this profile. A second break lifts a rule, a different profile on
  each edge is an optional override on the edge, and a curved or bellcast profile adds a field
  beside `breaks` and a rule other than the lowest plane. Planes that carry their own pitch also
  make a different pitch on each edge a smaller step.
