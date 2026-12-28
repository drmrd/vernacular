---
slug: decisions/ADR-0307-a-porch-edge-stores-the-box-gutter-of-its-eave-and-the-porch-owns-the-lining-finish
title: 'ADR-0307: A porch edge stores the box gutter of its eave, and the porch owns the lining finish'
type: decision
tags: [porches, roofs, derived-geometry, schema, finishes]
related:
  [
    decisions/ADR-0291-a-box-gutter-is-a-lined-trough-set-into-the-top-of-a-roof-along-an-eave-edge,
    decisions/ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity,
    decisions/ADR-0259-the-porch-core-lands-as-pure-functions-and-its-roof-is-a-roof-body,
    decisions/ADR-0281-a-porch-outline-may-have-inside-corners-and-its-roof-is-one-body-for-each-maximal-rectangle,
    decisions/ADR-0290-a-porch-roof-takes-the-roof-profile-and-keeps-its-lower-and-upper-planes-apart,
    decisions/ADR-0178-schema-version-and-revision,
    decisions/ADR-0282-undo-steps-record-replaced-slices-and-transactions-replace-coalescing,
  ]
sourceFiles:
  [
    docs/plans/2026-12-24-add-box-gutters-to-porch-roofs.md,
    docs/specs/2026-12-04-roofs-and-porches.md,
    docs/specs/2026-06-10-vernacular-floor-plan-format.md,
  ]
status: current
updated: 2026-12-27
---

# ADR-0307: A porch edge stores the box gutter of its eave, and the porch owns the lining finish

## Status

Proposed on 24 December 2026 for issue #1745, the second stage that decision 15 of
[[ADR-0291-a-box-gutter-is-a-lined-trough-set-into-the-top-of-a-roof-along-an-eave-edge]] names.
The plan is `docs/plans/2026-12-24-add-box-gutters-to-porch-roofs.md`. The owner was not asked
during the design. Each choice below that the issue does not settle is a default, and the plan
lists those defaults at its end so the owner can rule on them. This record is revised if a ruling
differs.

It amends sections 1.3, 4.2, 4.4, 5, 8.1, 9.1, 10, 11, 12.2, and 16 of
`docs/specs/2026-12-04-roofs-and-porches.md` (the roofs spec) and the Porch entry of
`docs/specs/2026-06-10-vernacular-floor-plan-format.md`. Both spec edits land in the branch that
builds the gutter.

## Context

ADR-0291 gave the eaves of a house roof a box gutter: a lined trough cut into the top of the roof
along an eave, behind the fascia, which does not show from the ground. A roof edge stores it as
`RoofEdge.gutter`. The trough, its sides, its end faces, and its plan line are derived geometry,
and the lining of all the gutters of one roof is one finish target.

A porch roof was left out, because nobody draws it edge by edge. The porch stores an outline of
attached and open edges and a `roof` with a pitch and an overhang. From those, the core derives
roof bodies with the porch id as their roof id: one body for a convex outline, and one body for
each maximal rectangle of a right-angled outline with inside corners (ADR-0281). An open edge is
an eave unless the porch says otherwise, and an attached edge abuts the house. Where a porch has
several bodies, the open edges that lie under one slope form one roof side. The side takes the id
and the kind of its first edge, and a porch rule holds the other edges to that kind.

A trial on 24 December 2026 put a gutter on the derived roof edges of the sample porches and ran
the house roof code on them unchanged. For a convex porch the result was already right: the
troughs met in a miter at the hips, closed with end faces at the house wall, ran rake to rake
between gable ends, and narrowed to the overhang on a mansard porch. For a porch of several
bodies, the joined-roof rule of ADR-0291 cut the troughs where the bodies overlap. It put no end
face between two parts of one trough, and it formed the valley miter at an inside corner. The
same rule left no wall between a porch trough and a house trough of the same width at the same
height, and it closed both where they differed. Two things were wrong. The scene node of a porch
with several bodies kept the gutter parts of its first body only, and the lining pointed at a
finish key that belongs to a house roof.

A second run on the same day found two more. With the roof of a porch off, the core divides
nothing, so every open edge counts as a roof side of its own, and the two front edges on either
side of an entry bay are two sides. And an attached edge can store the roof edge kind `eave`. No porch
rule refuses that, and a porch drawn with a roof stores a kind on every edge. The house roof code
then cuts a trough along the house wall, which no roof side names.

## Decision

1. **A porch edge stores the gutter of its eave.** `PorchEdge.gutter?: BoxGutter` holds the same
   object that a roof edge holds: a `kind` of `box`, a `width`, a `depth`, and a `liner`. Absent
   means no gutter. The gutter sits on the edge and not on `PorchRoof`, so one porch can have a
   gutter along its front and none along its ends, as a house roof can.

2. **The derived roof carries the gutter, and the geometry of a house roof applies to it.** The
   roof edge that the core derives from a porch edge takes the gutter when the porch edge is open
   and the kind of the roof edge is `eave`.
   From there decisions 2 to 6 of ADR-0291 apply without change: the trough between the eave line
   and the back line, the level floor, the miter where equal troughs meet, the end faces, the
   joined rule among the bodies of one porch and between a porch and the house roofs, and the
   `gutter` plan line. The size rules of ADR-0291 check the derived bodies, so a porch gutter has
   the same limits and the same refusal sentences. A run-on body has no overhang and so no
   trough. On a mansard porch the trough is cut into the eave of the lower plane, and the upper
   plane and the deck are unchanged.

3. **Edges under one slope share the gutter of the first edge.** The first edge of a roof side
   gives the side its gutter, as it gives the side its id and its kind. The gutter command writes
   the gutter to every edge of the side, so the side keeps it whichever edge is first after a
   later outline edit. An outline edit that splits an edge copies the gutter to both parts, as it
   copies the rest of the edge. A gutter on a later edge of a side is not read. No rule refuses a
   porch whose later edges disagree with the first: an outline drag that brings two sides under
   one slope goes through, and the side shows the gutter of its first edge.

4. **Only an eave has a gutter.** A gutter on an attached edge, a gable edge, or an abutting edge
   is read as absent, as decision 11 of ADR-0291 reads one on a house roof. That holds for an
   attached edge that stores the roof edge kind `eave` as well: the roof sides of a porch are its
   open edges, so no row of the inspector and no command could reach a gutter there. The outline command
   and the roof form command drop the gutter of an edge that stops being an eave, whether the
   user changes a side to a gable, picks another roof form, or moves an edge onto a wall. One
   undo gives back the kind and the gutter together. The gutter command also drops a gutter that
   a file left on an edge that is no eave. A command that adds a porch stores the edges as it is
   given them. A porch whose roof is turned off keeps its gutters, as it keeps its roof edge
   kinds, and they show again when the roof comes back.

5. **The scene node of a porch roof has the gutters of all its bodies.** The merged roof node of a
   porch gathers the trough floors, sides, and end faces of every body, and the liner of each side.
   Two sides of one trough that lie end to end on one line become one side, so the 3D view draws
   no upright line in the middle of a straight trough. The plan lines were already joined.

6. **The porch owns the finish of its gutter lining.** `SurfaceRef` gains the kind `porch-gutter`
   with a `porchId`, keyed `porch-gutter:<porchId>`. It is the lining of every gutter of that
   porch. With no finish saved, each trough shows its liner, as on a house roof. The key has no
   pattern family. Removing the porch removes the finish. Removing the last gutter does not, so
   a gutter added later shows the saved finish again. A porch trough that runs on into a house
   trough can therefore have another finish than the house trough. The user sets each.

7. **One command sets the gutters.** `floor/set-porch-roof-gutters` takes a record from the id of
   a roof side to a gutter or `null`. A gutter sets or replaces the gutter of that side, and
   `null` removes it. The id of a side is the id of its first edge. The command refuses an empty
   record, an id that names no roof side of the porch, and a side that is not an eave. For the
   last it gives the sentence that a house roof gives, "Only an eave can have a gutter". It works
   on a porch whose roof is off as well, and it holds each gutter it is given to the size rules
   of decision 2 there too, so the roof can come back. The roof sides come from the outline
   alone, so a porch whose roof is off has the sides that it has with a roof. The two front edges
   on either side of an entry bay stay one side, and the command writes to both. Each committed edit is one undo step
   (ADR-0282).

8. **The change is additive.** `schemaRevision` of version 19 goes up by one, with no migration
   (ADR-0178). The field is part of revision 13, which also adds the materials of the deck and of
   each flight (ADR-0302), the cheek walls (ADR-0311), and the second depth of a bay (ADR-0300). A
   plan file written before it has no
   `gutter` on a porch edge and opens unchanged. The schema refuses in a porch gutter what it
   refuses in a roof gutter.

9. **The porch inspector gets the "Gutters" group of the roof inspector.** It follows Overhang in
   the Roof group and shows while the porch has a roof with an open eave. It has the same hint, the same
   "Box gutters on all eaves" checkbox, the same Gutter width, Gutter depth, and Liner fields,
   the same "By side" list, and the same two notices. Both inspectors render one shared group.
   The rows of "By side" carry the names that the roof sides of a porch already have, such as
   "South edge". A new gutter takes its size and liner by the rule of decision 13 of ADR-0291,
   from the other gutters of the porch and then from the period preset of the floor.

10. **The lining finish is picked in the porch's Finish section.** That section is built for issue
    #1615. It gains a "Gutter lining" target while the porch has a gutter on an eave, with the
    "Same as the liner" button of the roof's section. A first click on a trough in the 3D view
    targets the whole porch roof, as a first click on a house trough targets the whole roof, and
    a second click targets the lining. The target stands under "Applies to", after Roof, as it does
    on a house roof, and not in the "Roof plane" list. (Note of 27 December 2026: the row was not
    part of the plan of this record. `docs/plans/2026-12-24-finish-each-part-of-a-porch.md` adds it.)

11. **New porches start without a gutter.** The Porch tool makes none, as the Roof tool makes none
    (decision 14 of ADR-0291).

12. **Outlets and the fall stay the next stage.** They come for house roofs and porch roofs
    together and add optional fields only.

## Sources

No source was read for this record. The building facts are those of ADR-0291 and its sources. No
source read there gives a separate gutter size for a porch, so a porch takes the period preset of
the house roofs. The size is a starting value that the user edits.

## Consequences

- A porch roof with box gutters looks from the ground like the same roof without them. From
  above, and in the plan, it shows a lined trough along each eave side that has one.
- A porch can have gutters on some sides, with different sizes and liners.
- A wrap-around porch has one trough around its outside corner and one valley miter at each
  inside corner, with no wall across a trough where two bodies of its roof meet.
- Where a porch roof runs on into a house roof, a porch trough and a house trough of the same
  width at the same height are one gutter. Any other porch trough is closed where the house roof
  begins.
- A porch whose plate sits below the house eave has its troughs closed at the house wall.
- A porch trough that runs on over the house wall into the house roof cuts that wall down to the
  floor of the trough
  ([[ADR-0297-the-top-of-a-wall-is-cut-to-the-roof-over-it]], decision 6). A trough that is closed
  at the house wall leaves that wall at its height.
- A file can hold a gutter on a porch edge that shows none: on a later edge of a roof side, on a
  porch with no roof, or, from an older application or another writer, on an edge that is not an
  open eave. The first two are kept. The third goes with the next outline, roof form, or gutter
  command on that porch.
- A file can keep a lining finish for a porch that has no gutter any more. It costs one paint
  entry.
- An application at revision 12 or lower reads a porch edge with a gutter tolerantly, draws the
  porch without it, and keeps the field when it saves.
- The gutter fields of the two inspectors cannot drift apart, because they are one component.
