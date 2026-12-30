---
slug: decisions/ADR-0303-the-gable-button-leaves-an-end-that-runs-into-another-roof-hipped-and-a-lower-roof-is-drawn-under-the-floor-above
title: 'ADR-0303: The gable button leaves an end that runs into another roof hipped, and a lower roof is drawn under the floor above'
type: decision
tags: [roofs, porches, editor, plan-view, inspector, public-beta]
related:
  [
    decisions/ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity,
    decisions/ADR-0261-a-plan-primitive-names-a-layer-and-an-ink-and-each-plan-output-owns-its-colors-and-weights,
    decisions/ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle,
    decisions/ADR-0276-the-porch-inspector-adds-and-removes-a-flight-with-its-own-commands-and-a-move-never-fails,
    decisions/ADR-0284-a-roof-profile-gives-each-eave-a-lower-and-an-upper-plane,
    decisions/ADR-0286-an-edge-courtyard-leaves-its-garden-walls-bare-and-the-roof-tool-draws-an-outline-by-its-corners,
  ]
sourceFiles:
  [
    docs/specs/2026-12-04-roofs-and-porches.md,
    docs/specs/2026-12-18-l-shaped-and-wrap-around-porches.md,
    docs/plans/2026-12-24-correct-gable-ends-and-roof-plan-fill.md,
    core/roof/roof-form.ts,
    core/roof/roof-shape-of.ts,
    core/roof/ends-joining-another-roof.ts,
    core/roof/gable-ends-beside-a-changed-roof.ts,
    core/roof/joined-gable-end-walls.ts,
    core/roof/cover-story.ts,
    core/roof/roof-rules.ts,
    core/porch/porch-rules.ts,
    core/elements/plan-primitive.ts,
    core/scene/roof-plan-primitives.ts,
    core/scene/bay-plan-primitives.ts,
    core/export/svg/svg-plan-exporter.ts,
    editor/plan/draw-plan.ts,
    editor/plan/plan-primitive-inks.ts,
    editor/elements/roof/roof-inspector.tsx,
    editor/elements/roof/roof-shape-change.ts,
    editor/elements/roof/roof-change-sentences.ts,
    editor/elements/roof/use-roof-press.ts,
    core/commands/handlers/roof-command-handlers.ts,
  ]
status: current
updated: 2026-12-28
---

# ADR-0303: The gable button leaves an end that runs into another roof hipped, and a lower roof is drawn under the floor above

## Status

Current. Built with the plan `docs/plans/2026-12-24-correct-gable-ends-and-roof-plan-fill.md`.

This record amends two rulings of
[[ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle]]:
the stray gable that its section on section 7.1 of the spec accepted, and the plan layer of a lower
roof in ruling 5. It also replaces the section "'Roof lines' filters the layer above the walls" of
[[ADR-0261-a-plan-primitive-names-a-layer-and-an-ink-and-each-plan-output-owns-its-colors-and-weights]].

Amended on 2026-12-26. The first rule for "joins" in decision 2 took any overlap, so the 100 mm lap
that the roof tool snaps to was enough to hip an end or turn a ridge, and the result changed with
the order of the presses. Decision 2 now says how far an end must run into the other roof, and
decision 6 says which roof a press reads the joins for.

Amended on 2026-12-28. The joins of a roof depend on the pitch and the profile of the roofs beside
it, so the order still mattered next to a mansard or a gambrel: "Gable" on that roof changed both
after the wing had been judged. Decision 6 now has a press judge the gable ends of the other roofs
again.

Amended again on 2026-12-28. That press gave a neighbor the whole result of the button, so a press on
the main roof could turn the ridge of a wide wing by 90 degrees and delete the box gutters of its
outer eaves. The ridge now follows from the outlines alone (decision 1), and a press on one roof
leaves the ridge of every other roof where it is (decision 6). The inspector names the roofs that a
press changed.

## Context

"Cover this story" gives a right-angle story one hip body for each maximal rectangle. A maximal
rectangle runs all the way through the rectangle it crosses. The stem of a T therefore ends on the
far wall of the bar, and its inner hip lies exactly in the far slope of the bar. Nothing shows
there while every edge is an eave.

The gable button puts gables on both ends. The inner end then stands up as a triangle on the far
slope of the bar (#1603). ADR-0267 accepted that until the user could change one edge. That
control was never built for a house roof, and the owner has since ruled that the roof inspector
offers the "Against a wall" checkboxes and not a kind for each side
([[ADR-0286-an-edge-courtyard-leaves-its-garden-walls-bare-and-the-roof-tool-draws-an-outline-by-its-corners]],
ruling 2). So the button has to do the right thing by itself.

Not every inner end is a stray gable. A cross gable drawn to the main ridge ends inside the main
roof, below its slope. Its gable there is hidden, and a hip in its place would cut a dent into the
ridge that shows outside.

In the plan, a lower roof is drawn on the floor above its own. It sits above the walls, so where
it runs along the center line of an upper wall it paints over half of that wall (#1600). It also
paints over the rooms, the stairs, and the furniture of that floor, and over the deck of an upper
porch. After "Cover this story" on a ground floor with a story over it, the ground roof covers the
whole upstairs plan. From above, all of that hides the roof.

## Decision

### The gable button

1. **An end that joins another roof stays an eave.** The ridge of a wing follows from the outlines
   alone. When one side of a pair runs into another roof, that side and the one opposite are the ends,
   whatever the pitch, the profile or the plate of either roof. The joins of decision 2 say only
   whether such an end takes an eave or a gable. A side runs into another roof when the first three
   conditions of decision 2 hold and decision 3 does not make its own roof the main one. "Gable" and
   "Gambrel" gable each end that does not join. Otherwise the closer pair of sides takes the eaves, as
   before. That also holds when both sides of a pair run into other roofs, when each pair has one such
   side, and when an abutting edge leaves one pair for the eaves. In all of these a joined end stays an
   eave, and an abutting edge stays abutting.
2. **What "joins" means.** An end joins another roof when it runs on into the far slope of that
   roof. A gable there would stand up out of the slope, and an eave gives a hip that lies on it. An
   end that stops in the near slope or under the ridge is free. Its gable is hidden or shows as the
   face of a cross gable, and a hip there would cut a dent into the ridge. A side of a roof with
   four sides joins another roof of its floor when all of these hold:
   - The side lies within the outline of the other roof, its boundary included, with
     `OUTLINE_TOLERANCE_MM` of slack, and the opposite side does not. The two outlines overlap with
     some area. Two roofs that only touch are two halves of one long roof or a roof beside a roof,
     and both keep their gables.
   - The roof runs past the middle of the other roof. Measured square to the side, the part that
     the two outlines share is deeper than what the other outline has left beyond the side, by more
     than `OUTLINE_TOLERANCE_MM`. A cross gable drawn to the main ridge, or to 10 mm short of it,
     stays free, however steep it is.
   - The shared part is at least half as deep as the side is long, within `OUTLINE_TOLERANCE_MM`.
     The hip that an eave gives is half as deep as the side is long, so it then lies wholly over
     the other roof. This keeps both gables on the two ranges of a double-pile house, on a house
     and an ell in line, on a house that ends in a narrow lean-to, and on any roof that laps
     another by the 100 mm the roof tool snaps to.
   - The plate of the roof at that side is not above the roof it would join. A tower whose eaves
     stand above the main slope keeps its gables.
   - A gable-end wall on that side would show along more than a quarter of the side. When the
     other roofs hide it, or leave only a tip at its top, as just past the main ridge, the side
     does not count as joined and can take the gable.

   Which sides are eaves and which are gables now plays no part in any of this. Every roof of the
   floor is taken with an eave on each side that is not abutting, and the roof in question is then
   tried with gables on the side and on the one opposite. The joined ends of a roof therefore
   follow from the outlines, the plates, the pitches, the profiles, and the abutting sides alone.

3. **When each of two roofs runs into the other, the larger one is the main roof.** In an L-shaped
   house each body ends inside the other. The body with the larger outline gables both ends and the
   smaller one only its free end. Of two bodies of equal area, the one that comes first in the
   floor's list is the main one, as in the joined pass. This gives the gable-front-and-wing
   farmhouse. Without this rule neither body of an L could gable the corner.
4. **The form reads what the button gives.** A roof with two eaves, one gable, and one eave on an
   end that joins another roof reads as gable, or as gambrel with a profile. Without this the
   picker would say "Mixed" after a press on "Gable". A roof with gables on both ends still reads
   as gable. A form that comes out as another form is not offered, so the middle body of an H, both
   of whose ends join and which is longer from wing to wing than it is wide, offers Hip, Mansard,
   and Shed. If that body already has two gables, the picker shows "Mixed", because it has no
   button for the form the body reads as.
5. **"Turn ridge" follows the same rule.** The two eaves become the ends, and an end that joins
   another roof stays an eave. A turn that would leave no gable is unavailable.
6. **The joins are derived when they are read.** Nothing is stored and the schema does not change.
   Only the press of a form button or of "Turn ridge" changes the kinds of a roof, and a form
   button also changes the gable ends of the roofs beside it when it gives its own roof another
   pitch or profile. Moving a roof, removing it, or typing a pitch changes no kinds. A press that
   changes the form reads the joins for the roof as the press leaves it, with the pitch and the
   profile of the new form. A mansard cross gable that becomes a plain gable is judged as the plain
   gable, so the picker shows the pressed form at once. A press on "Gable" or "Gambrel" while the
   picker already shows that form turns each gable on a joined end into an eave and changes nothing
   else. A roof with no gable on a joined end is left as it is. The exception is a roof whose gables
   all stand on joined ends, which can happen when three of its sides join. Turning them into eaves
   would leave no gable, so that press sets the kinds the button gives (decision 1) and keeps the
   pitch and the profile.

   A new pitch or profile can hide an end of another roof or lift it into the open. The command of
   the press (`floor/set-roof-form`) therefore reads the joins of each other gable or gambrel of the
   floor before and after the change, and one undo step takes all of it back. A press on one roof
   never turns the ridge of another. On another gable or gambrel only the two ends of the ridge it has
   can change, and only an end that still has the kind the old joins gave. Such an end becomes an eave
   when it now joins and a gable when it no longer does. An end that the user set otherwise keeps its
   kind. Hips, sheds, and roofs that read as "Mixed" are left alone. An eave on
   the inner end of a hip has the kind the old joins gave, too, but a gable there would undo the
   form the user chose. A roof also keeps its last gable. A wing with its other end against a wall
   would otherwise turn into a hip, and the notice names the gable that stays.

   The inspector of the pressed roof says what changed on the others, under the Form buttons and
   "Turn ridge", with one line for each roof: "Also changed: the north end of Roof 2 is now a gable,
   and its box gutter is gone." The lines stand until the next command or a change of the selection.
   They are in a status region that is there before the press, because some screen readers announce
   only a change inside a region that they already know.

"Shed" and the forms of a porch roof keep their rules.

### The plan of the floor above

7. **A lower roof is drawn under the rooms and the walls of the floor above.** The plan gains a
   layer, `belowRooms`, drawn first. The fill of a lower roof and its lines both go there. A line
   left above the walls would run down the middle of the wall that the fill no longer covers. The
   lines keep the light weight they have today. A room hides the roof under it when it is selected,
   too. The selection fill is translucent in most themes, so a selected room without a floor paint
   gets the room fill first and the selection fill over it.
8. **The fill hides with the roof lines.** While "Roof lines" is off, a lower roof is gone as a
   whole. The toggle asks for a plan without roofs, and a gray area with no edge would mean nothing
   to a reader. The `roofLines` export option does the same.
9. **A primitive says that it belongs to the roof lines.** `hidesWithRoofLines` marks the roof
   lines of the host floor and all of a lower roof. The toggle and the export option drop the
   marked primitives and read no layer. The older mark `staysWithoutRoofLines`, which kept the head
   lines of a bay, goes away.

### The sentences of the rules

10. **No sentence that a control can bring up holds an id** (#1767). The issue lists four
    sentences of the porch and roof rules. The five sentences about a flight of steps have the same
    fault, and the fields of the porch inspector show them, so they change too. They say "The
    steps". The field stands in the group of its flight, which has a name. Sentences about an
    element or a floor that the project lacks, or about an id that is taken, keep the id. No
    control can send those commands, and the id helps whoever reads such a fault.

## Alternatives considered

- **A kind for each side of a house roof**, as the porch inspector has. It would let a user make
  any mix. The owner ruled against it in ADR-0286. It would also leave every wing to a second step
  by hand.
- **Always take the closer pair for the eaves.** The ridge of a wide wing would then run along the
  main roof, with a gable on each flank of the wing. On a T whose stem is 8 m wide and 7 m deep,
  both of those gables stand on the slope of a 5 m bar.
- **Always gable only the free ends, for every body.** Both bodies of an L would then lose the gable
  at the corner, and the user could not get it back.
- **The inner end as an abutting edge.** The roof would stop there with an open end, and that end
  would stand above the far slope of the main roof.
- **Shorten the wing to the main ridge.** It changes an outline that the user drew or covered, and
  the ridge moves when the main roof changes.
- **A fixed depth of overlap as the threshold for a join.** Any one depth is too deep for a narrow
  dormer-like wing and too shallow for a wide range. Half the length of the side is the depth of the
  hip that the eave would give.
- **Judge an end against the other roofs as they are stored.** A gable on the main roof hides or
  shows the end of an ell in line with it, so the ell came out gabled or hipped by the order of the
  presses.
- **Joins that ignore the pitch and the profile**, as they ignore the kinds. Nothing would have to
  be judged twice. On a wing with a plate 1200 mm above that of a mansard, the inner gable would
  then stand up out of the mansard.
- **Set the button's kinds on every roof of the floor at each press.** The order would not matter,
  but a press on one roof would undo a turned ridge or a stray gable that the user kept on another.
- **Give a neighbor that still has the button's kinds the button's whole result.** Built first; the
  result can choose the other pair of sides, so a press on the main roof turned the ridge of a wide
  wing and deleted the gutters of its outer eaves.
- **A stored mark for "as the button left it".** It would tell a turned ridge from an untouched one,
  but it adds a field to the format for a fact that the ridge rule of decision 1 no longer needs.
- **The fill in the layer below the walls.** That layer comes after the rooms, so the roof would
  still cover the rooms, and it would share its order with porch decks.
- **The fill stays while "Roof lines" is off.** It would show the shape of the lower roof as a plain
  area. The user who wants to see the roof has the toggle.

## Consequences

- Pressing "Gable" on each body of an L, a T, a U, a cross, or an H gives the same roof in any
  order, with no gable on a slope of another roof. A probe of ten plans in both orders found no
  gable edge above another roof. A T and an L with a wing wider than it is deep were among them.
  With a mansard or a gambrel among the roofs the order still mattered, on 326 of 4320 plans of a main
  roof and a wing. Since the amendments of 28 December the two orders give the same roofs on all 4320,
  and on 400 plans with a wing that is wider than it is deep.
- The order can still matter among three or more roofs when one of them can take no gable beside the
  others as they stand. A press on "Gable" is not offered at that moment, or "Gambrel" leaves four
  eaves. That happened on 2 of 3000 random plans of three roofs. It can also matter after a pitch or
  a plate height was typed between the presses, because that judges no other roof.
- Nothing records who set the kind of an end. A gable that the user kept on a joined end stays while
  the main roof becomes a mansard that hides it, but it then looks like one the button gave. When the
  main roof becomes a hip again, that end gets an eave.
- The only gutter that a press on another roof removes is one on a joined end that becomes a gable. It
  lay under the other roof. Undo brings it back; a later press that makes the end an eave again does
  not.
- A roof that laps another by less than half the length of its end keeps both gables. A second
  press on "Gable" leaves such a roof alone.
- A short cross gable that stops in the near slope of the main roof now takes a gable on both ends.
  The inner one stands above the main slope, and the notice about a gable above another roof names
  it. Drawing the wing on to the main ridge hides that gable. Before the amendment the inner end
  was hipped, which dented the ridge of the wing. A stub that is wider than it is deep takes its
  ridge along the main roof, as a roof that stands alone would, and "Turn ridge" turns it.
- A raised wing whose side is in line with a gable edge of the main roof is judged against the main
  roof as a hip. Its plate stands above the hipped corner, so its inner end counts as free.
- A saved wing with an eave on an end that no longer counts as joined reads as "Mixed" until
  "Gable" is pressed. The roof itself is drawn as it was saved, because the joins only feed the
  Form picker and its buttons.
- A wing wider than it is deep that runs into a roof which hides its inner end takes its ridge toward
  that roof, with a gable on each end. When the tip of the inner gable still shows, over a quarter of
  the end at most, the notice names it. A raised wing takes the same ridge, and its inner gable can
  stand above the main roof along its whole length. The notice names that gable too. A saved wing
  with gables on its flanks keeps them until "Turn ridge".
- A wide, low roof that holds most of a taller block also takes its ridge toward the block, because
  only the outlines count. "Turn ridge" lays it along the block.
- Some gables can still stand on another roof, as when each pair of sides has one side that runs into
  another roof and the closer pair takes the eaves. The notice about a gable above another roof names
  these edges.
- The Form picker of a roof can change when another roof of the floor is moved or removed: a wing
  with one gable that no longer joins anything reads as "Mixed", and a press on "Gable" completes
  it.
- A gable on a joined end stays until the user presses "Gable" once more. Saved projects have such
  gables, and so does a wing that was gabled before the main roof was drawn over its end. A wide
  wing that already has gables on its flanks needs "Turn ridge" instead, because its joined side is
  an eave.
- An end that lies partly in one body and partly in another, as on an outline with a jog, counts as
  free.
- The upstairs plan shows a lower roof only where no room and no wall of that floor stands over it.
  In an export of all floors at once the ground rooms now cover the lower roofs too.
- In the themes with a translucent selection fill, the grid and an underlay no longer show through a selected room.
- A new kind that draws in the layer above the walls stays when the roof lines are off, unless it
  sets the mark.

## References

- Issues #1767, #1603, and #1600, and pull request #1597 for the joined bodies.
- `docs/specs/2026-12-04-roofs-and-porches.md`, sections 4.1, 7.1, 10, and 12.1.
- `docs/specs/2026-12-18-l-shaped-and-wrap-around-porches.md`, section 6.2.
- `docs/plans/2026-12-24-correct-gable-ends-and-roof-plan-fill.md`.
