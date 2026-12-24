---
slug: decisions/ADR-0290-a-porch-roof-takes-the-roof-profile-and-keeps-its-lower-and-upper-planes-apart
title: 'ADR-0290: A porch roof takes the roof profile and keeps its lower and upper planes apart'
type: decision
tags: [porches, roofs, derived-geometry, schema, finishes, editor]
related:
  [
    decisions/ADR-0284-a-roof-profile-gives-each-eave-a-lower-and-an-upper-plane,
    decisions/ADR-0281-a-porch-outline-may-have-inside-corners-and-its-roof-is-one-body-for-each-maximal-rectangle,
    decisions/ADR-0260-a-porch-is-one-element-kind-and-its-node-carries-its-roof,
    decisions/ADR-0279-a-porch-roof-above-the-eave-runs-on-into-the-roof-of-its-floor,
    decisions/ADR-0178-schema-version-and-revision,
  ]
sourceFiles:
  [
    docs/plans/2026-12-21-put-a-mansard-roof-on-a-porch.md,
    docs/specs/2026-12-18-mansard-and-gambrel-roofs.md,
    docs/specs/2026-12-04-roofs-and-porches.md,
    docs/specs/2026-12-11-porch-views.md,
    docs/specs/2026-06-10-vernacular-floor-plan-format.md,
    core/model/porch.ts,
    core/porch/porch-roof.ts,
    core/porch/porch-roof-form.ts,
    core/scene/merged-porch-roof.ts,
    core/scene/porch-roof-node.ts,
  ]
status: current
updated: 2026-12-22
---

# ADR-0290: A porch roof takes the roof profile and keeps its lower and upper planes apart

## Status

Accepted on 22 December 2026, for issue #1649. It was proposed on 21 December 2026 with the plan
`docs/plans/2026-12-21-put-a-mansard-roof-on-a-porch.md`. On that day the owner ruled on the
starting values: "#1 but these values should be editable". Option 1 was the porch-sized values,
so decision 7 takes them and decision 6 makes each of them editable. Decision 8 holds for this
release: the porch roof offers Mansard and no Gambrel, and issue #1719 tracks a gambrel porch roof.

What was built matches the decisions. `PorchRoof` has an optional `profile` that `porchRoofOn`
copies onto every body. The porch node keeps the lower and upper planes apart and has one deck
plane, with the keys of decision 4. The command `floor/set-porch-roof-form` sets the edge kinds and
the roof values in one undo step, and every press of a form button sends it. The porch inspector
offers Mansard, starts a mansard at porch size, and lets the user edit Pitch, Break height, Upper
pitch, and Overhang. Break height and Upper pitch come from `RoofProfileFields`, the component
that the roof inspector and the porch roof group share.

The record builds on
[[ADR-0284-a-roof-profile-gives-each-eave-a-lower-and-an-upper-plane]], whose consequences say that
a porch gets a mansard from an optional profile on `PorchRoof` and from porch forms of the upper
plane key and the deck key. It settles what that record left to #1649, and it fixes the problems found
when the profile was tried on the porches of
[[ADR-0281-a-porch-outline-may-have-inside-corners-and-its-roof-is-one-body-for-each-maximal-rectangle]].

Note of 22 December 2026, for issue #1459: no command merges with the one before it, so each
committed edit of a porch roof value is its own undo step. The session now has transactions (see
[[ADR-0282-undo-steps-record-replaced-slices-and-transactions-replace-coalescing]]). A press of a
form button still sends the one command of decision 5, because that command checks the porch once,
with both changes in place.

## Context

A porch roof is made of `Roof` bodies that `porchRoofOn` builds from the porch: one body for a
convex porch, one for each maximal rectangle of a porch with inside corners, and a run-on body
where a body carries on over the roof of its floor. All bodies go through the joined roof pass and
the roof rules. A profile on those bodies therefore gives lower planes, a break line, and upper
planes or a deck with no new geometry.

On 21 December 2026 the profile was copied onto the bodies in a scratch build and the porch nodes
were derived for a rectangle, a wrap-around porch, and a porch with an inside corner, alone and
beside a hip roof. The rectangles were right except for their paint keys. The porches of several bodies
were not:

- `planesMergedByEdge` in `core/scene/merged-porch-roof.ts` merges the planes of all bodies by
  edge id. The lower and the upper plane of one edge share that id, so the wrap-around porch and
  the inside-corner porch each came out with four planes, all marked as upper planes, where eight
  were expected. The lower pieces took the frame and the paint key of the upper plane.
- A run-on body gives only hips, valleys, and ridges. On the wrap-around porch at a plate of 2200
  mm beside a hip roof 6000 by 4000 mm, the break lines of the arm ends stopped at the wall line
  while the planes ran on for another 200 mm.
- `porchRoofPlane` in `core/scene/porch-roof-node.ts` names a plane by its edge id alone, so an
  upper plane had the key of its lower plane, and the deck had the key of the whole porch roof.

No point of the plan lay on two faces in any of the cases, and every coordinate was finite.

The house mansard presets size the break for a story, from 1800 to 2400 mm. A porch is about 2400
mm deep. A Victorian mansard has a lower pitch of 3, so a break at 2400 mm sits 800 mm in from each
eave. On most porches the break would then lie above the point where the slopes meet, and the roof
would look like a steep hip. The eave also drops by the pitch times the overhang. At a pitch of 3
and the porch overhang of 300 mm that is 900 mm, well below the 200 mm beam of the porch.

## Decision

1. **A porch roof stores a profile.** `PorchRoof.profile?: RoofProfile`, with the meaning and the
   rules of `Roof.profile`. `porchRoofOn` copies it onto every body of the porch, so the convex
   body, the body of each maximal rectangle, and each run-on body (which copies its base) all have
   it. The roof rules check it through the bodies, so a porch whose upper pitch is not below its
   pitch is refused with the sentence of the roof rules. The field is additive: schema version 19
   goes to revision 4 with no migration (ADR-0178).

2. **A porch reads its shape as a roof does.** A profile on a porch whose roof edges read as hip is
   a mansard. A profile on any other edges reads as mixed. A porch with inside corners whose open
   edges are all eaves reads as hip, so with a profile it is a mansard.

3. **The porch node keeps the tiers apart.** The planes of the bodies merge by edge id and tier, and
   the deck pieces of every body merge into one deck plane. A run-on body gives its break lines as
   well as its hips, valleys, and ridges. A porch without a profile has no tier on any plane and no
   deck, so its node is unchanged.

4. **The upper planes and the deck have porch keys.** A `porch-roof` reference gains an optional
   `tier`, so an upper plane is `porch-roof:<porchId>:<edgeId>:upper-1`. The deck is a new kind,
   `porch-roof-deck:<porchId>`, which cannot clash with an edge whose id is `deck`. Both fall back
   to the whole porch roof, `porch-roof:<porchId>`, and not to the lower plane, for the reason
   ADR-0284 gives. Removing the porch drops these keys with its other keys.

5. **One command sets a porch roof form.** `floor/set-porch-roof-form` takes the outline, which
   carries the roof edge kinds, and the porch roof values, and applies both in one undo step. It
   checks the porch once, with both changes in place. Every press of a form button in the porch
   inspector sends it. A command for the outline followed by a command for the parameters would be
   two undo steps, because the session has no transactions yet.

6. **The inspector offers Mansard, and every value of a mansard porch is editable.** The Roof form
   group offers Mansard after Hip wherever it offers Hip, which includes a porch with inside
   corners. On a porch with a profile the roof group shows Pitch (the lower pitch), Break height,
   Upper pitch, and Overhang, in that order. Break height and Upper pitch come from the component
   the roof inspector uses. Each edit is a `floor/set-porch-parameters` command, the command the
   porch fields already send, and the roof rules check it through the bodies. The field shows the
   rule sentence and keeps the entry, as a house mansard field does. Pitch and Upper pitch each
   limit the other, so Enter in a refused field stores the entry once the other field has made it
   valid. An edit is one undo step, and consecutive edits of one porch merge into one step, as the
   porch Pitch field and the house roof fields already do.

7. **A porch mansard starts at porch size (ruled 21 December 2026).** A press on Mansard takes the lower pitch
   and the upper pitch of the mansard preset of the period of the floor, a break height of 600 mm,
   and an overhang no larger than the 200 mm beam depth divided by the lower pitch, rounded down
   to 10 mm. That overhang is 60 mm at a pitch of 3, so the eave stays within the depth of the
   beam. An overhang that is already smaller stays. A press on a plain form while the porch has a
   profile drops the profile and takes the pitch and overhang of the starting porch roof of the
   period, or the default porch roof when the period has none. A press on a plain form while the
   porch has no profile changes only the edge kinds, as before. These are starting values only:
   the user can change each of them afterwards (decision 6), and a later edit of the pitch does not
   cap the overhang again.

8. **No gambrel on a porch for this release.** The Roof form group does not offer Gambrel. A
   porch with a profile whose side is set to a gable keeps the profile and reads as mixed. A gambrel
   porch roof needs presets of its own. Issue #1719 tracks it, and it can land without changing a
   stored porch.

## Changes to existing specs

This record explains four edits. Each one lands with the code that makes it true.

- **`docs/specs/2026-06-10-vernacular-floor-plan-format.md`, the Porch entry.** `roof` gains an
  optional `profile`, as on a Roof (schema version 19, revision 4).
- **`docs/specs/2026-12-04-roofs-and-porches.md`, section 9.1.** The `porch-roof` row gains
  `tier?` and the key `porch-roof:<porchId>[:<edgeId>[:upper-<tier>]]`. A new row lists
  `porch-roof-deck` with the key `porch-roof-deck:<porchId>`.
- **`docs/specs/2026-12-11-porch-views.md`, sections 3.4 and 4.2.** The inspector's roof list
  gains the form buttons, Break height, and Upper pitch. The plane keys gain the upper plane key and
  the deck key.
- **`docs/specs/2026-12-18-mansard-and-gambrel-roofs.md`, section 8.** It said that #1649 would
  name the deck key. It now names it and points here.

## Alternatives considered

- **Merge by edge id and give upper planes their own edge id.** This would change the keys of
  every plane and the meaning of an edge id. Merging by edge id and tier changes nothing for a
  porch without a profile.
- **A deck key of `porch-roof:<porchId>:deck`.** It clashes with an edge whose id is `deck`, which
  the porch rules allow. ADR-0284 chose a separate kind for the house deck for the same reason.
- **Two commands for a change of form.** That gives two undo steps, against the issue, which asks
  for one undo to reverse the change.
- **The house presets unchanged.** On most porches the break sits above the point where the slopes
  meet, and the eave hangs far below the beam. The owner chose the porch-sized values
  over this.
- **Keep the overhang on a press on Mansard.** The roof inspector does this for a house roof. A porch
  has a beam under its eave and a house roof does not, and on a porch the same overhang drops the
  eave into the opening between the columns.

## Consequences

- Every existing porch derives as before: no profile, no tier, no deck, and the same keys. The
  existing scene baselines do not change. The porch inspector stories that show the Roof form group
  get a Mansard button, so their baselines change.
- `engine/` does not change. The 3D builder already draws planes by their frames and keys.
- The keys of the upper planes and the deck are the references a pick in the 3D view returns. The
  porch had no finish list of its own when this was written;
  [[ADR-0301-a-porch-takes-a-finish-for-each-part-and-its-roof-is-one-of-them]] adds one.
- A node cache that compares roof bodies compares the profile already (ADR-0284), so a change of
  break height on a porch also rebuilds the roofs that it joins.
- At the wall line, the break line of a base body and the break line of its run-on are two lines
  that meet end to end, as the hips of a base and its run-on are today.

## References

- `docs/plans/2026-12-21-put-a-mansard-roof-on-a-porch.md`: the cycles.
- `docs/specs/2026-12-18-mansard-and-gambrel-roofs.md`, section 8.
- [[ADR-0284-a-roof-profile-gives-each-eave-a-lower-and-an-upper-plane]]
- [[ADR-0281-a-porch-outline-may-have-inside-corners-and-its-roof-is-one-body-for-each-maximal-rectangle]]
- [[ADR-0260-a-porch-is-one-element-kind-and-its-node-carries-its-roof]]
- [[ADR-0279-a-porch-roof-above-the-eave-runs-on-into-the-roof-of-its-floor]]
- [[ADR-0178-schema-version-and-revision]]
