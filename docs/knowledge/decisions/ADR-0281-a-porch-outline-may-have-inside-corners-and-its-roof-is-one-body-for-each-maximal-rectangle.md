---
slug: decisions/ADR-0281-a-porch-outline-may-have-inside-corners-and-its-roof-is-one-body-for-each-maximal-rectangle
title: 'ADR-0281: A porch outline may have inside corners, and its roof is one body for each maximal rectangle'
type: decision
tags: [porches, roofs, document-model, derived-geometry, editor, public-beta]
related:
  [
    decisions/ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity,
    decisions/ADR-0259-the-porch-core-lands-as-pure-functions-and-its-roof-is-a-roof-body,
    decisions/ADR-0260-a-porch-is-one-element-kind-and-its-node-carries-its-roof,
    decisions/ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle,
    decisions/ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces,
    decisions/ADR-0276-the-porch-inspector-adds-and-removes-a-flight-with-its-own-commands-and-a-move-never-fails,
    decisions/ADR-0279-a-porch-roof-above-the-eave-runs-on-into-the-roof-of-its-floor,
    decisions/ADR-0287-the-porch-tool-draws-a-rectangle-against-the-house-and-add-steps-arms-a-second-porch-tool,
    decisions/ADR-0178-schema-version-and-revision,
  ]
sourceFiles:
  [
    docs/specs/2026-12-18-l-shaped-and-wrap-around-porches.md,
    docs/plans/2026-12-18-l-shaped-and-wrap-around-porches.md,
    docs/specs/2026-12-11-porch-views.md,
    docs/specs/2026-12-04-roofs-and-porches.md,
    core/model/porch.ts,
    core/porch/porch-rules.ts,
    core/porch/porch-roof.ts,
    core/porch/porch-roof-bodies.ts,
    core/porch/porch-roof-pieces.ts,
    core/porch/porch-roof-cover.ts,
    core/porch/porch-roof-form.ts,
    core/porch/porch-arm.ts,
    core/porch/porch-handles.ts,
    core/porch/porch-outline-carried-over.ts,
    core/porch/porch-placement.ts,
    core/porch/starting-porch.ts,
    core/geometry/right-angle-loop.ts,
    core/geometry/right-angle-region.ts,
    core/roof/joined-gable-end-walls.ts,
    core/roof/porch-run-on-bodies.ts,
    core/roof/run-on-distance.ts,
    core/roof/shared-gable-line.ts,
    core/roof/side-in-the-air.ts,
    core/scene/merged-porch-roof.ts,
    core/scene/porch-eave-boards.ts,
    core/scene/porch-roof-node.ts,
    core/roof/placed-roof-bodies.ts,
    core/geometry/maximal-rectangles.ts,
    core/scene/overlapping-roof-bodies.ts,
    editor/elements/porch/porch-arm-tool.ts,
    editor/elements/porch/porch-handle-names.ts,
  ]
status: current
updated: 2026-12-22
---

# ADR-0281: A porch outline may have inside corners, and its roof is one body for each maximal rectangle

## Status

Accepted on 18 December 2026 with the spec
`docs/specs/2026-12-18-l-shaped-and-wrap-around-porches.md` and the plan
`docs/plans/2026-12-18-l-shaped-and-wrap-around-porches.md`. It answers issue #1564. On the same
day the owner ruled on all six decisions listed in section 13 of the spec, and each ruling took
the option this record states. Decision 9 quotes the ruling on the cut at the walls, and "Add
arm" is accepted with it.

All five parts of the plan are built, with the scene fixtures of Parts 2 and 3
(`porch-l-shaped`, `porch-wrap-around`, and `porch-inside-corner`), their macOS baselines, and a
plan story for each. Their Linux baselines come from the CI workflows. That covers the document model, the porch rules, the convex parts of the deck and the ceiling, the
joined roof in the porch node, the roof controls in the inspector, the cut at the walls with its
preview in the Porch tool, "Add arm", and the handles of a right-angled outline with their names.

On 20 December 2026 decision 6 was extended with the division of a rectangle where a wall ends, the
slope id, and the rule for an edge with no roof, and decision 2 with the rule for a neck.
Decision 7 was corrected on the same day: the rule for the abutment lines, one board and one line
along each straight edge, and one rake along a gable line that two bodies share. The same day
added the run-on bodies, one end wall for any two roofs of a floor on one gable line, and the rule
for a slope that runs on past a gable side.

It amends
[[ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity]] and
[[ADR-0259-the-porch-core-lands-as-pure-functions-and-its-roof-is-a-roof-body]], which both hold
a porch outline to one strictly convex loop. It settles the point that
[[ADR-0260-a-porch-is-one-element-kind-and-its-node-carries-its-roof]] and section 11.1 of the
porch views spec left open. It builds on
[[ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle]]
and changes none of its rulings.

Note of 22 December 2026, for issue #1459: no command merges with the one before it, so the
inspector sends the outline command as it is, and a drag of the outline is one undo step through its
drag transaction.

## Context

A porch outline is one strictly convex loop. The porch rules refuse an L, and section 4.2 of the
roofs and porches spec says "A porch that wraps a corner is two porches that touch". Two
porches that touch do not read as one. Only a wall face attaches an edge, so the edge they share
is open on both. Each porch puts columns, a beam, a railing, and an apron along it, and each
keeps its own deck drop, supports, railing, pitch, and overhang.

With the ruling on resizing the owner said: "Keep in mind for both the porch roof and porch
itself that L-shaped and all manner of other wrap-around porches are common and need to be
definable in the UI." Section 11.1 of the porch views spec recorded the gap, set six questions,
and made a claim that no test had checked: two convex pieces with equal depth, pitch, overhang,
and plate height, with the edge between them marked attached, should give one deck surface and
one roof surface.

The claim was checked at commit e98dea8ab with roof bodies on an invented building 10000 by
6000 mm, through `placedRoofBodies` and `deriveJoinedRoofGeometry`:

- Two touching pieces of equal depth give a continuous roof surface and the right hip. Both
  pieces also list an abutment line along the seam, which the plan would draw.
- With unequal depths the result depends on which piece owns the corner. When the shallower
  piece owns it, the roof has a step at the seam.
- Two overlapping maximal rectangles give one surface in both cases. For arms 2000 deep at pitch
  0.25, overhang 300, and plate 2400, the hip runs from (-2300, -2300, 2325) to (0, 0, 2900).
- Two overlapping rectangles at an inside corner between open edges give a valley, from
  (2700, -2300, 2325) to (5000, 0, 2900) in the sample of the spec, with no change to the pass.

The roof surface is therefore not the problem: the joined roof pass of ADR-0267, which landed with
#1554, already makes hips and valleys between bodies of any source. A pair of porches still cannot
give one deck, one set of fields, one selection, or a plan without a line on the seam.

## Decision

1. **One porch, one outline.** A wrap-around porch is one `Porch` whose `outline` may have
   inside corners. `Porch` and `PorchEdge` get no new field. The document stores no arm and no
   seam, so no edit has a seam mark to maintain.
2. **The accepted outlines.** The porch rules accept a strictly convex loop at any angles, as
   before, and a right-angled loop with one or more inside corners that does not cross or touch
   itself. Both need at least three edges, no edge under 1 mm, and no straight corner. A
   right-angled loop may be turned to any angle in the plan. The other porch rules carry over
   unchanged. The column line of a porch with supports must also not cross or touch itself, so a
   neck between two parts of the porch must be wider than one pier width.
3. **Schema.** The change adds no field and needs no migration. Only the description of
   `Porch.outline` changes, so it lands as a new revision of schema version 19 under
   [[ADR-0178-schema-version-and-revision]]. An older build opens a file with such a porch, keeps
   it, and derives nothing from it, as it does for any porch that breaks a rule.
4. **No new command.** The eight porch commands, the shared move, and the shared remove work on
   the outline as a list of edges and accept the new outlines once the rules do.
5. **One derivation.** The porch stays one node. The deck and the ceiling keep the outline and
   also carry its convex parts, and the 3D builder draws one mesh from the parts. Stations,
   beams, railing runs, and aprons stay per open edge. One column stands at an inside corner
   between two open edges, where the two column lines cross. Nothing stands at an inside corner
   between two attached edges.
6. **The roof is one body for each maximal rectangle, divided where a wall ends.** The roof of a
   convex porch is one roof body, as before. The roof of a porch with inside corners starts from
   the maximal rectangles of the outline, from `maximalRectangles`. Along a side of a rectangle the
   outline edges follow each other with the mouth of an arm between any two of them. When a side
   lies along an attached edge and an open edge, the rectangle is divided into one piece for each
   run of edges of one kind. A piece keeps the depth of the rectangle and reaches from the end of
   the run before it to the start of the run after it, so two neighboring pieces overlap across the
   mouth between them. The end of a piece at such a cut takes the id and the roof edge kind of the
   arm edge that leaves the side at that corner. A piece that still has such a side is divided
   again, and a piece with a side along no outline edge, other than a cut end, is left out. After
   this no body side lies along both an attached and an open edge. A side along attached edges
   takes the id and the roof edge kind of the first of them. The open edges that body sides lie
   along form roof sides: two open edges belong to one roof side when one body side lies along
   both. The edges of a roof side must have the same roof edge kind. Every body side on a roof side
   takes that kind and the id of the first edge of the roof side. "First" is counted
   counterclockwise along the side, so it depends on no length and not on the corner the outline
   starts at. All bodies have the porch's pitch, overhang, and plate height, and each must meet the
   roof rules. With a roof, every outline edge must have a roof body along its whole length.

   The reason for the division is a porch whose front arm runs on past its side arm. The back of
   the front rectangle then lies partly against the house and partly in the open. One kind for the
   whole side is wrong on one of the two parts: an eave sheds water into the house wall, and an
   abutting side leaves a lean-to with no wall behind it and a bare end up to the full rise of the
   roof. Divided, the part along the wall is the lean-to of a plain wrap-around porch, and the part
   past the house corner is a double pitch with an eave at its back, joined by a valley from the
   inside corner and a hip to the house corner.

7. **The bodies join in the existing pass.** `placedRoofBodies` places every body of a porch after
   the roofs of its floor, the largest rectangle first. The pass changes for gable sides that lie
   on one line and face one way. Past such a line the two rakes cover the same strip, and the
   higher roof draws it alone, so the side has one rake and no small gable with its own eave box
   below it. The wall below is shared as well, between any two bodies of one floor. One of them
   draws it, and the other draws only what rises above it. Of two house roofs, or two bodies of
   porches, the one with the lower plate draws it, and the first in the pass where the plates are
   level. Of a house roof and a porch body the house roof draws it. Before, each hid the wall of the
   other, and a triangle stayed open.

   A gable side can also lie across a slope that another body carries on in the same plane. Which
   body keeps a shared plane is decided at each point. A body past one of its own gable lines has
   only a rake there, so it gives way to a body that is not past one of its own. Between two bodies
   that are equal in this, the first in the pass keeps the plane. A porch and its mirror image
   therefore get mirrored surfaces, and of three or more bodies on one plane there is always one that
   draws it. An earlier version chose one body of each pair for the whole plane. With three bodies
   each could then give way to another, and that left a hole in the roof. The rake begins where the
   two surfaces part. From there it hangs over the slope below, as a rake overhang over any lower
   roof does.

   The porch node merges the planes that share an outline edge id into one surface. It joins the
   fascias, the soffits, and the roof lines that run straight on from one body to the next, so a
   straight eave has one board and one line. Of an abutment line it drops the part where another
   body of the porch carries the roof on from the other side, at the same height. It keeps every
   other part: along a wall, and where the porch roof ends against the roof of the house or of the
   floor above. An earlier version of this decision kept an abutment line only along an outline
   edge whose roof edge kind is `abutting`, and that left two valleys with open ends under the
   overhang of a roof above.

   The bodies of a porch with an inside corner keep their abutting sides on the wall line. A body
   whose one abutting side lies along a wall also places a run-on body after the bodies of its
   porch: the same edges, pitch, and plate with no overhang, and the abutting side moved out until
   the body meets the roof of its floor. The reach is the reach of
   [[ADR-0279-a-porch-roof-above-the-eave-runs-on-into-the-roof-of-its-floor]], read against the
   slopes of that roof that rise away from the wall. A run-on whose far side would stand in the air
   is left out, and the others are checked again without it. "In the air" means over no other body,
   or more than 1 mm above the highest one. The check compares planes along the whole far side, so a
   gap between two roofs counts however narrow it is. A run-on is also left out when a part of it
   lies outside the footprints of the roofs of its floor and of the bodies of the porch, so a court
   between two wings stays open to the sky. The node takes the planes, the gable walls,
   and the hips, valleys, and ridges of a run-on, and no eave, soffit, fascia, or abutment line. A
   body that runs on has no abutment line.

8. **One pitch and one plate height for a porch.** Arms of different depth meet in a hip that
   leaves the corner of the house, and the deeper arm meets its wall higher. Arms that differ in
   pitch, plate height, or deck height are two porches that touch.
9. **Drawing is rectangle by rectangle.** A rectangle drawn with the Porch tool across a corner
   of the house is cut at the walls, and the part outside the house is placed as one porch in
   one command. The owner ruled: "Cut at the walls is good UX for construction, but internally
   it shouldn't be stored as that rectangle. It should be converted to a wrap-around porch." The
   stored porch therefore has the outline with inside corners, the L or the wrap-around shape.
   The drawn rectangle is never stored. A rectangle wholly inside the house is still refused.
   "Add arm" in the porch inspector joins one more rectangle to the selected porch in one
   command. A rectangle drawn with the Porch tool never joins a porch it touches.

   "Add arm" arms a porch tool with no chip, `add-porch-arm`, as "Add steps" arms
   `place-porch-steps` (ADR-0287). The tool keeps the selection. Its registry entry also sets a new
   flag, `takesPlanKeys`: while the tool is armed, the arrow keys, Enter, and Space on a plan proxy
   go to the two-corner placement instead of moving between the proxies or selecting. A keyboard
   press on the button arms the tool, moves the focus to the proxy of the porch, and starts the
   candidate at the middle of the longest open edge. The placement needs the plan, so in the 3D-only
   view the button is unavailable and says "Show the plan to add an arm".

10. **Resizing.** A right-angle outline has one handle at each corner and each edge, inside
    corners included. A drag keeps the corners square. A step that the rules refuse changes nothing,
    for a rectangle and for an outline with inside corners, so the porch stays at the last outline
    that held. It is not moved on to the limit of the rules. Folding an arm flat removes it. A drag
    never adds a corner. An edge that a drag, a move, or an arm changes from open to attached, or
    back, loses its stored roof edge kind and takes the default of its new state, so no eave stays
    against a wall. An edge that starts a roof side names its handle after its row in the roof
    group. The other edges and the corners are named by the side they face and numbered in outline
    order after those names. After a key moves a handle, the live region gives the box around the
    porch and, for a porch with an inside corner, its floor area.
11. **Inspector.** The roof group gains the form buttons of the roof inspector and a roof edge
    kind for each roof side, stored in `PorchEdge.roofEdge`. On a convex porch a roof side is one
    open edge. A porch with an inside corner offers "Hip" as its one named form. Each press is an
    undo step of its own. The outline command merges with the one before it, because a drag sends
    many, so the inspector sends it as a new step.

## Changes to existing specs

This record explains five edits.

- **`docs/specs/2026-12-04-roofs-and-porches.md`, section 4.2.** The sentence "A porch that
  wraps a corner is two porches that touch" is replaced by a pointer to the new spec. It lands
  with this record. Two porches that touch remain valid and remain the way to model arms that
  differ in pitch or height.
- **`docs/specs/2026-12-11-porch-views.md`, section 11.1.** The section listed the gap and six
  open questions. It now states that the design exists, gives the result of the check it asked
  for, and points to the new spec. It lands with this record.
- **`docs/specs/2026-06-10-vernacular-floor-plan-format.md`, the porch entry.** It says the
  outline follows the roof outline rules. Issue #1565 rewords it to the rule of decision 2 in
  the same change that makes the rules accept such an outline, so the format text never
  describes what the code refuses.
- **`docs/specs/2026-12-04-roofs-and-porches.md`, section 6.2.** It said that a body hides nothing
  under a rake overhang. It gains the two exceptions of decision 7: a gable line that two bodies
  share, and a slope that runs on past a gable line in the same plane.
- **`docs/specs/2026-12-11-porch-views.md`, sections 3.3 and 3.5.** They said that the tool refuses a
  rectangle that overlaps a room, and that the handles keep a rectangle. They now describe the cut of
  decision 9 and the square corners of decision 10.

## Alternatives considered

- **A group of convex porches that the editor joins.** It keeps the convex rule. It needs a group
  entity or a mark on each shared edge, fields kept equal across the members, and a rule for every
  move, resize, and removal that could break the group. The roof check also showed a line on every
  seam, and a step when the wrong piece owns the corner. This was rejected for all of that.
- **One porch that stores a list of convex pieces.** Rejected because the schema change is larger,
  the file stores seams that no user drew, and two files can describe one porch in different ways.
- **Any simple polygon with inside corners.** Canted and rounded wrap-around corners are real. A
  roof over a general polygon needs a new roof kernel, because `maximalRectangles` reads
  right-angle outlines only and a roof body is convex. Deferred to #1675. The stored shape would
  not change, so a later record can widen the rule without a migration.
- **Touching pieces for the roof, one per arm.** Rejected because the corner has to belong to one
  arm, and with unequal depths the wrong choice gives a step. Overlapping maximal rectangles need
  no choice.
- One kind for a side that lies along a wall and an open edge, taken from the longest stretch or
  always from the attached edge. Rejected for the reason given in decision 6. The longest stretch
  also changed the whole roof with a change of 1 mm and with the start corner.
- Refusing such an outline. Rejected because a front arm that runs past a side arm is a porch
  people build, and a drag or "Add arm" would stop without a reason the user can see.
- The slope id from the longest stretch, or from the first edge in stored order. Rejected because
  the first changes with a length and gives two ids to one slope, and the second changes with the
  start corner.
- **A limit on the number of corners.** It would bound the time of the rectangle search, which grows
  fast with the corners. Rejected because it refuses outlines that decision 2 accepts. A faster
  search is the better answer (#1703).
- **A pitch for each arm.** With it, arms of different depth meet the wall at one height and the
  hip lands on the corner of the house. It needs a pitch for each edge in the roof model and its
  rules, and it can be added without changing a stored porch. The owner chose one pitch for now
  and a pitch for each edge as a follow-up for a future milestone.
- **Drawing corner by corner.** An L takes six presses and a U eight, each square to the last,
  through a second input beside the rectangle of the Porch tool. The rectangle input covers the
  same outlines in fewer presses, so this was rejected too.
- **Joining any rectangle that touches a porch.** Rejected because it hides a rule in the tool and
  makes two porches that touch impossible to draw.

## Consequences

- Every existing porch is convex and derives exactly as before: one roof body, one deck part,
  the same stations. Existing baselines do not change.
- Two roofs of one floor, a porch roof included, change where they have gable sides on one line, or
  where a slope of one runs on in the same plane past a gable side of the other. Every other house
  roof derives as before. None of the scenes with a baseline has such a pair.
- On a one-story house a porch can place up to twice as many bodies as it has rectangles.
  `PlacedRoofBody.runOnOf` names the base roof of a run-on body.
- A porch that runs on adds bodies to the pass, and each body is joined with every body near it. The
  bodies that are joined with the same ones share one set of visible faces and named edges. One
  scene deriver places the bodies of a project once and gives them to both the roof kind and the
  porch kind. `createPlacedBodiesDeriver` keeps that one result while the project keeps the same
  floors array, which is all the bodies are read from, so the projects in the undo history hold
  none. On one machine, a drag step of a corner handle of a wrap-around porch beside a hip house 10
  by 6 m took a median of about 8 ms with the full scene derive, against 12 to 16 ms before the
  bodies were shared. The handle step alone took under 1 ms.
- One stored porch can place several roof bodies. Code that looks up the single body of a porch
  (`placedRoofBodies`, the lookup of a source's joined body, the surroundings a porch node is
  keyed on) has to handle a list.
- The bodies of one porch share the porch id as their roof id, and two bodies can each have an
  edge with the same id. Nothing in the pass keys on either, and the node merges by edge id on
  purpose, so paint on one slope covers every plane of that slope.
- When the arm at a wall end is narrower than half the depth of the divided rectangle, the open
  piece stands above the lean-to piece at the cut by up to the pitch times the difference, and
  nothing closes that end. This bare step is a known limit (#1704).
- Ids of a split edge stay on the part that comes first counterclockwise, so that a slope keeps
  its id and its paint when an arm is added.
- The rules find the roof bodies once for each check of a porch, and the cost still grows fast with
  the number of corners. An earlier measurement of a roofed porch with a stepped outline gave about
  0.1 s for each check at 62 corners and about half a minute at 242 (#1703).
- The hip of #1567 and the valley of #1572 come from one mechanism, and neither waits for new
  roof geometry. #1572 no longer waits for #1034. Its test scene, `porch-inside-corner`, puts the
  porch of the inside-corner sample in the angle of an L-shaped house, turned a quarter turn so
  that the angle faces the harness camera.
  Arms of different pitch leave #1572 and join the pitch for each edge follow-up.
- The Porch tool no longer refuses every rectangle that overlaps a room, as
  [[ADR-0287-the-porch-tool-draws-a-rectangle-against-the-house-and-add-steps-arms-a-second-porch-tool]]
  records in ruling 2. `porchPlacement` cuts the house out of the rectangle and refuses only when no
  single accepted outline is left. This replaces part of the owner's ruling
  for #1515 of 18 December 2026, by the later ruling of the same day that decision 9 quotes. The
  refusal "A porch cannot stand inside the house" stays for a rectangle wholly inside the house.
- `core/` gains pure functions only: the right-angle loop rule, the body list, the outline
  union and cut, the carried edge ids, and the handles of a right-angle outline. `engine/`
  changes in one place, the fan of the deck and the ceiling. `editor/` gains the "Add arm" tool,
  the handle names, and the `takesPlanKeys` flag of a tool entry.
- The shell, not the plan, drops the selection when the tool changes to one that does not keep it,
  and only on a change of tool. A porch that "Porch placed" selected therefore stays selected when
  the plan comes back from the 3D view.

## Known limits and follow-ups

Every follow-up has an issue, except the limit of the check at the end of the list.

- Canted or rounded corners on a porch with inside corners, and a porch that rings the whole
  house (#1675).
- A pitch for each open edge, so arms of different pitch or depth can meet at one height (#1685).
- Arms of one porch with different plate heights or deck heights (#1676).
- An arm above a one-story eave whose stretch of wall is shorter than its depth plus two reaches
  keeps the slot, on every arm that meets it at a corner of the house. With the plate at the wall
  height, a porch pitch of 0.25, and a house pitch of 0.5, the reach equals the depth, so the slot
  is up to 500 mm high for a porch 2000 mm deep and runs nearly the whole wall. Closing it needs one
  roof over the corner in place of two bodies (#1713).
- An arm with a gable at its free end keeps the slot when that end is closer to a hip corner of the
  house than the reach, because the gabled end of the run-on would stand over the falling hip slope.
  The arm that meets it at a corner of the house keeps the slot with it. An arm that ends flush with
  the corner of a hip house is such a case. On a gable house it closes (#1713).
- A porch roof that ends at the wall line past the corner of a house, above the eave of the house,
  leaves the end of its overhang open. At the pitches above, the opening is up to 75 mm high and
  300 mm wide. A gable at the free end of an arm that runs on leaves its rake overhang open there
  too (#1713).
- A run-on body has no wall under its sides. Where the plate of the porch stands above the plate of a
  gable house, the side of the run-on over the gable side of the house stays open. For a straight
  porch flush with both corners, with the porch plate at 3000, the house plate at 2700, a porch pitch
  of 0.25, and a house pitch of 0.5, the opening is a triangle about 300 mm high and 600 mm long at
  each corner. On a hip house such a porch has no run-on (#1713).
- With no overhang, a T with a gable on the open side of its stem has the same surfaces as its mirror
  image but not the same rake. On one of the two the rake line also crosses the front slope
  (#1713).
- Where two roofs share a plane and the first has the shorter overhang, it draws its eave line across
  the slope that the other roof carries on (#1713).
- A check that a flight does not run into another arm or another flight at an inside corner
  (#1678). The porch rules do not see the grade, which sets the length of a flight.
- The bare step at the end of an open piece beside a narrow arm, described under "Consequences"
  (#1704).
- A faster search for the maximal rectangles of an outline with many corners (#1703).
- A limit (#1705): where walls end at the same place on two opposite sides of one rectangle,
  two arm edges meet one cut, and only one of them can give it its kind. Which one it is can depend
  on the corner the outline is stored from.
- Where two edges that meet at an inside corner are both gables, their two rake overhangs cross in
  one plane, and the square where they cross is drawn twice. The same happens to two roofs on one
  plane whose gable lines are parallel and closer together than their rake overhangs reach (#1713).
- A limit of the check, with no issue: section 7 of the spec probed all eaves only. Tests pin
  gables at the ends of the arms, the entry gable, the open back of a front that runs on, and two
  gable sides on one line.

## References

- `docs/specs/2026-12-18-l-shaped-and-wrap-around-porches.md`: the design, with the table of
  the check in section 7.
- `docs/plans/2026-12-18-l-shaped-and-wrap-around-porches.md`: the cycles.
- `docs/specs/2026-12-11-porch-views.md`, section 11.1: the questions this record answers.
- [[ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity]]
- [[ADR-0259-the-porch-core-lands-as-pure-functions-and-its-roof-is-a-roof-body]]
- [[ADR-0260-a-porch-is-one-element-kind-and-its-node-carries-its-roof]]
- [[ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle]]
- [[ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces]]
- [[ADR-0276-the-porch-inspector-adds-and-removes-a-flight-with-its-own-commands-and-a-move-never-fails]]
- [[ADR-0279-a-porch-roof-above-the-eave-runs-on-into-the-roof-of-its-floor]]
