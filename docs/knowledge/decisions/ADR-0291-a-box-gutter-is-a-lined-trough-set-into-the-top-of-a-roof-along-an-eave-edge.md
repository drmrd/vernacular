---
slug: decisions/ADR-0291-a-box-gutter-is-a-lined-trough-set-into-the-top-of-a-roof-along-an-eave-edge
title: 'ADR-0291: A box gutter is a lined trough set into the top of a roof along an eave edge'
type: decision
tags: [roofs, derived-geometry, schema, registries, period-accuracy]
related:
  [
    decisions/ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity,
    decisions/ADR-0284-a-roof-profile-gives-each-eave-a-lower-and-an-upper-plane,
    decisions/ADR-0178-schema-version-and-revision,
    decisions/ADR-0282-undo-steps-record-replaced-slices-and-transactions-replace-coalescing,
  ]
sourceFiles:
  [
    docs/plans/2026-12-21-add-box-gutters-to-roof-eaves.md,
    docs/specs/2026-12-04-roofs-and-porches.md,
    docs/specs/2026-06-10-vernacular-floor-plan-format.md,
  ]
status: current
updated: 2026-12-23
---

# ADR-0291: A box gutter is a lined trough set into the top of a roof along an eave edge

## Status

Current, and in force with the branch that builds the gutters of roof bodies (issue #1650). It was
proposed on 21 December 2026 and revised on 22 December 2026 after the owner reviewed the first
version. That version gave a roof one gutter setting for all its eaves and placed the gutter at the
foot of the roof, where it would make the cornice look deeper. The owner corrected both points. It
was revised again the same day, because the owner's choice of a finish for the lining meant a
"Gutter lining" target in the roof's Finish section from the start (decision 8). A third revision
that day changed decision 5. The first joined rule cut a trough floor at its own height, which
leaves a hole where two guttered eaves meet at an inside corner. A fourth revision that day rewrote
decision 5 around one rule. A review of the first eleven cycles had found end faces across gutters
that run on, and open stops, among joined roofs. On 23 December 2026, decision 11 gained the rule
for a gutter that a file stores on an edge that is no eave.

The plan is `docs/plans/2026-12-21-add-box-gutters-to-roof-eaves.md`. Three questions at
its end are still open for the owner:

- when porch roofs get box gutters (question 1; working default: next, in a pull request of their
  own);
- when outlets and the fall come (question 3; working default: after porch roofs);
- whether the detailed way of editing gutters stays in the inspector or becomes a plan tool
  (question 4; working default: it stays in the inspector).

This record states the working defaults, and it is revised if a ruling differs.

It amends sections 1.3, 4.1, 6.1, 6.2, 6.3, 6.6, 9.1, 10, 11, 12.2, 13, and 16 of
`docs/specs/2026-12-04-roofs-and-porches.md` (the roofs spec) and the Roof entry of
`docs/specs/2026-06-10-vernacular-floor-plan-format.md`. Both spec edits land in the branch that
builds the gutter.

## Context

Section 1.3 of the roofs spec left gutters out. Every eave since then has been boxed: a level
soffit, and a fascia from the soffit up to the roof surface at the eave line (section 6.1).

A box gutter is also called an internal, parallel, trough, or built-in gutter. It is part of the
roof carpentry: a trough with a rectangular or four-sided cross-section, set into the top of the
roof along its edge. Designs vary. Because the trough is wood, it has a liner to keep it from rot.
Liners have been sheet metal (copper, terne or tin plate, lead), EPDM rubber, roofing felt, and
asphalt. The trough is open to the sky and is rarely, if ever, visible from the ground. From
below, an eave with a box gutter looks like an eave without one.

The trough is laid to a slight fall toward an outlet. The outlet is a downspout, or an opening
through a parapet into the head of a downspout. One continuous gutter can have several stretches
that fall in different directions to different outlets, and the gutter of one edge can drain
around a corner into the gutter of the next.

A roof does not have to carry a box gutter on every edge, although that is probably the common
case. A house can also mix gutter kinds: box gutters on one roof and hung half-round gutters on
another. A hung gutter is a separate trough fixed to the face of the fascia.

The issue asks for a box gutter on the eaves of a roof body, with a width, a depth, defaults from
a registry, a trough in the 3D view that ends where the eave ends and turns outside corners, an
inspector control, and a gutter line in the plan. Gable edges and edges against a wall never take
one. A plan saved before the change must open unchanged. The owner has ruled that the inspector
edits the width and the depth, that a new roof starts with no gutter, and that the lining gets a
finish choice from the start: a target in the roof's Finish section with its own saved finish.

## Decision

1. **A gutter belongs to one eave edge.** `RoofEdge.gutter?: RoofGutter` holds the gutter of that
   edge. An edge without the field has no gutter, so an old document means what it meant before.
   `RoofGutter` is a union on `kind` with one member today, `BoxGutter`: `kind: 'box'`, a `width`
   and a `depth` in millimeters, and a `liner`. A hung gutter can join the union later as another
   `kind`. A roof with box gutters on all its eaves is a roof whose eave edges each store one.

   We chose the edge over two other shapes. One setting for the whole roof cannot describe a roof
   with a gutter on some eaves. A list on the roof that names edges by id could describe it, but
   an entry could outlive its edge, and each outline edit would have to keep the list in step. A
   field on the edge travels with the edge through every edit that copies edges.

2. **The trough is cut into the top of the eave.** An eave edge has a trough when it stores a box
   gutter and has a fascia. The trough runs between the eave line and a back line. The back line
   lies `min(width, overhang)` in from the eave line, so the trough never reaches past the plate
   line. If the overhang is narrower than the stored width, the trough narrows to the overhang
   and the stored width does not change. An eave with no fascia gets no trough. That is the case
   with an overhang of 0, and with an eave cut short where its neighbors' outset lines meet first.

   The front of the trough stands on the eave line, behind the fascia, and its top edge is the
   eave line height. The floor is level, `depth` below that edge. The back of the trough rises to
   the roof surface on the back line, and the lower roof face of that eave stops there. The back
   edge stands the pitch times the trough's width above the front edge, so a full trough spills
   over its front and never toward the wall.

   The derivation gives the trough as flat parts, the way the soffit and fascia already come:
   level floors, upright `front` and `back` sides, and end quads. Each part faces into the trough.
   The soffit, the fascia, and the eave ends do not change. An eave without a gutter derives
   exactly the numbers it derives today, so no existing test or baseline moves.

   In the 3D view the edge overlay draws no line on the front side of a lining or on the edges of
   its floor, except across the floor at an open miter. The lining stands 1 mm behind the fascia,
   and a line that close behind another surface shows through it as dots, because a line pixel
   takes its depth from the line and the surface at that pixel can lie a little farther away.

   An end face at a gable rake stands 1 mm behind the eave end, so the overlay also draws no line up
   the back corner of the trough there. The end face and the back side share that line, and both
   leave it out. The sloped top of the end face keeps its line, because the eave end already has one
   along the same slope. An end face at a hip or against a wall keeps the line up its back corner.
   Where a flush roof without a gutter hides the eave end, the overlay still leaves the line out, and
   only the shading shows the corner.
   The derivation marks each end face that lies on the outset line of a rake (`atRake`), so the 3D
   builder does not have to work out which ones these are.

3. **Two equal troughs meet in a miter, and every other stop is closed.** At a hip, two troughs
   with the same trough width and the same depth are one gutter, and the hip stays open between
   them. Anywhere else the trough is closed by an end face: at a rake, at an edge against a wall,
   and at a hip whose other eave has no trough or a trough of another size. The end face rises
   from the floor to the roof surface along that line. The roof face of an eave without a trough
   stays whole, also when the next eave has one. Two troughs of different sizes at one corner are
   two gutters with a thin wall between them. A stepped junction between them is later work.
   Two widths or two depths count as the same when they differ by at most 0.001 mm, the length
   tolerance of the core. Decision 5 applies the same rule among joined roofs.

4. **The floor is level for now, and `depth` is the depth at the high point.** The owner quotes a
   fall between 1:200 and 1:400, which is 25 to 50 mm over a 10 m eave. The front edge and the
   fascia stay level, because the fall is made inside the trough by its bottom board. So the
   fall does not show from the ground or on an elevation, and in the 3D view it shows only to a
   camera that looks down into the trough. Roof drawings show it in the plan, with fall arrows
   and outlet symbols.

   The first stage therefore stores no outlet and no fall. `depth` is defined as the depth where
   the trough is shallowest. A later stage adds optional outlets to a gutter and slopes the floor
   down from the high point toward each outlet. A gutter with no outlet stays level, so a file
   saved by the first stage derives the same geometry afterward. At an outlet the trough is deeper
   by the run times the fall, which on a long run can reach the soffit: a 125 mm trough with 20 m
   at 1:200 would be 225 mm deep in a 200 mm eave. That stage will stop the floor above the soffit
   and tell the user to add an outlet. It will not refuse the roof, because a rule would then
   reject outline edits that lengthen an eave.

5. **Among joined roofs, every part of a trough follows its cut floor.** A trough replaces a strip
   of roof face, so it shows where that strip would show. The joined pass cuts the floor of a
   trough by the regions that hide that face. Cutting the floor at its own height would fail at an
   inside corner. There the floor of each roof lies inside the eave of the other, between its
   soffit and its roof surface, so both floors would go and the corner would show a hole one trough
   wide.

   The sides and the end faces are then read from the outer edges of the cut floor and from nothing
   else. An edge on the eave line carries the front side. An edge on the back line carries the back
   side. Every other edge is a place where the floor stops, and it carries an end face from the
   floor up to the trough's own roof surface, except where the gutter continues past it.

   The gutter continues at a point of an edge when the floor of an equal trough lies just past that
   point. The test is exact. The point 0.01 mm outside the edge, square to it, must lie on the cut
   floor of another trough, inside it or within 0.001 mm of its border. The two floors must be at
   the same height in the world, and the two trough widths the same, both within 0.001 mm. The
   other trough can belong to the same roof or to any roof joined to it, and the
   liner plays no part. The test runs along the edge span by span, so an edge can carry an end face
   on one part of its length and none on the rest. A span shorter than 1 mm carries no end face.
   The sample distance, and the rounding of two cuts on one border, leave spans of a few hundredths
   of a millimeter that are not real stops.

   Before the review, this decision put end faces on valleys only, and left out a pair when the end
   faces of two roofs had the same four corners. The review showed where that fails. A trough that
   stops at a hip of its own roof kept an end face across a gutter that the next roof carries on,
   or got none where the next roof has no gutter. Two roofs that butt on one line lost their end
   faces or doubled them. Walls a few millimeters out of line gave an end face across the run in
   some cases and a hole in others, because rounding decided where the cut fell and the corners no
   longer matched. The front side followed the cut fascia, which can stop short of the floor. The
   one rule has none of these failures. At every stop it checks only whether an equal floor lies
   on the other side.

   What follows from the rule:
   - At an inside corner the valley divides the square where the two eaves overlap. Each roof keeps
     the part on its own side, every point of the square has one floor, and equal troughs run on
     around the corner with no end face. Two troughs that differ keep their end faces on the
     valley, back to back. A trough on one roof only is closed against the face of the other roof.
   - Along one eave line, a trough that stops at a hip of its own roof runs on into an equal trough
     of the roof joined there. If that roof has no trough, or one of another size, the trough is
     closed on the hip.
   - Where two roofs butt on one line, equal troughs run through the joint. That covers two flush
     gable walls, two edges set against each other, and a rake overhang over such an edge. Any
     other trough is closed at the joint.
   - Walls a few millimeters out of line add no end face between equal troughs. A step of 1 mm or
     more across the run gets a short end face on each side, so the run stays closed.
   - A trough that runs into a gable wall of another roof, or under its boxed eave, is closed where
     its floor is cut. Earlier revisions left that stop open in the first stage. The one rule
     closes it, so that limit is gone.
   - On a roof with no neighbor, the rule gives decision 3.

   No roof owns a corner or a joint, and the rule never asks which roof is stored first. The stored
   order still shows in one place. Where two roofs have a roof plane in common, section 6.2 of the
   roofs spec gives that shared surface to the roof stored first. So that roof's face shows there,
   and its gutter with it. With equal troughs on both roofs the gutter has the same end faces in
   either order. Only the roof whose lining shows changes, which a viewer can see when the two
   liners or lining finishes differ. With a trough on one roof only, the trough is closed where the
   face of its roof stops, and that place depends on the order. We found no cheap rule that avoids
   this. Giving the shared surface to the roof that has a trough would change which face shows,
   which section 6.2 decides, and two roofs with troughs of two sizes would still need the order.

   The solid that one body uses to hide another stays as section 6.2 of the roofs spec defines it.
   An open trough counts as solid, so a face of another body that dips into it stays hidden, and
   the trough keeps its whole floor there. We accept that limit because the part hidden this way is
   a few centimeters wide. One more limit is left. Under the boxed eave of another roof, the end
   face of a trough lies in the plane of that roof's fascia, and the two overlap in a triangle at
   most one trough wide.

6. **A new line kind, `gutter`.** Each trough's back edge is a `gutter` line. The plan draws it in
   the crease style, light and dashed, just inside the eave line. A trough that stops on a hip, a
   rake, or a wall needs no line of its own, because the hip, rake, or abutment line already
   closes it. On the floor above, a lower roof fills its gutter floors along with its planes. No
   existing line changes kind, and the eave line stays where it is.

7. **The gutter stores its liner.** `liner` is one of `copper`, `terne`, `lead`, `epdm`,
   `roofing-felt`, and `asphalt`. `core/registries/gutter-liners.ts` gives each a name and a
   color, and that color is the default look of the trough in the 3D view. The roof scene node
   carries the liner of each edge beside the gutter parts, so the geometry itself knows nothing
   of liners.

   A stored liner tells a reader of the file what the gutter is lined with. A stored color would
   not, which is why the finish of decision 8 sits on top of the liner and does not replace it.

8. **The lining of a roof's gutters is one finish target.** `SurfaceRef` gains the kind
   `roof-gutter` with a `roofId`, and its paint key is `roof-gutter:<roofId>`. It is a roof paint
   key like the deck key of ADR-0284, so removing the roof removes it, and one undo brings back
   the roof and the finish. The target covers the floor, sides, and ends of every trough of the
   roof.

   We chose one target for each roof over one for each edge. The deck and the trim are each one
   key for a roof, and the simple way of the inspector edits all gutters of a roof together. A
   key for each edge would also be left behind every time a gutter is removed. A finish for one
   trough alone can come later as an optional edge id on the same kind, falling back to the
   roof's key the way a plane falls back to the whole roof.

   A lining with no saved finish shows each trough in its liner's color. A saved finish shows on
   every trough of the roof, whatever its liner, and the stored liner does not change. Clearing
   the finish brings the liner colors back. The lining does not fall back to the finish of the
   whole roof, because the roofing and the lining are different materials. It takes a plain color
   with a sheen. Roofing patterns do not apply to it, and image textures reach only walls and
   rooms today.

   The roof scene node carries the lining's surface ref beside the trim's, and every gutter mesh
   draws with it. In the 3D view the first click on a roof targets the whole roof, also when the
   click lands in a trough. A click on the lining of a roof that is already selected targets the
   lining, as a click on a plane or the deck does. The plan and the exports draw no roof finish,
   so a lining finish changes nothing there.

   The finish stays in the document when the last gutter of the roof is removed, as a deck's
   finish stays when its profile is removed. Nothing draws it, and it shows again if the roof
   gets a gutter later. Removing it with the last gutter would make every command that can remove
   a gutter also write paint. Today only the paint commands and the removal of an element do.

9. **Rules.** The roof rules accept a gutter whose `width` is above 0 and at most 600 mm and whose
   `depth` is above 0 and below the roof thickness of `roofThickness()` (200 mm today), so the
   trough floor stays above the soffit. Only an edge of kind `eave` may store a gutter. The schema
   refuses unknown keys in the gutter, any `kind` other than `box`, a liner outside the list, and
   a width or depth of 0 or less.

10. **Period defaults come from a registry.** `core/registries/box-gutter-presets.ts` gives a
    width, a depth, and a liner for each period. When the inspector adds a gutter, the preset of
    the period of the floor that holds the roof gives whatever the roof's other gutters do not
    settle (decision 13): the width and depth, the liner, or all of them.
    The document stores the values and never a preset id.

| Period                         | Width  | Depth  | Liner | Basis of the size                                                          |
| ------------------------------ | ------ | ------ | ----- | -------------------------------------------------------------------------- |
| Colonial, Early Republic       | 75 mm  | 40 mm  | Lead  | A Federal-era gutter (about 1812): a 3 in channel up to 1.5 in deep        |
| Antebellum                     | 150 mm | 100 mm | Terne | Kidder's smallest common wooden gutter, 4 by 6 in                          |
| Victorian, Edwardian           | 200 mm | 125 mm | Terne | Kidder's largest common size, 5 by 8 in; a Queen Anne box with a 2x6 front |
| Interwar                       | 175 mm | 125 mm | Terne | Kidder's middle size, 5 by 7 in                                            |
| Postwar, Contemporary, Unknown | 150 mm | 100 mm | EPDM  | The smallest common size; houses of these periods seldom had box gutters   |

These are starting values for the owner to check. They do not describe any one building.

11. **Commands.** `floor/set-roof-edge-gutters` takes a record from edge id to a gutter or `null`.
    A gutter sets or replaces the gutter of that edge, and `null` removes it. One command can name
    one edge or all of them. Each committed gutter edit is one command and one undo step, as
    [[ADR-0282-undo-steps-record-replaced-slices-and-transactions-replace-coalescing]] decides,
    even straight after a pitch edit of the same roof. The edge kind and form commands drop the
    gutter of an edge that stops being an eave, and one undo gives back the kind and the gutter
    together. The parameter and outline commands leave the gutters of eaves as they are.

    A file can still store a gutter on an edge that is no eave. A build that does not know gutters
    keeps the field when it turns a guttered eave into a gable. Every reader of a stored roof takes
    such a gutter as absent, so the roof is drawn and can be selected and edited. The next command
    that changes the roof in place removes the field, and one undo gives it back. Moving the roof
    leaves it there. An edge that a command turns back into an eave starts without a gutter. The
    rule of decision 9 still holds for what a command asks for: it refuses a gutter on a gable.
    Refusing such a stored roof instead would hide it in the plan and in the 3D view, and then no
    control could select it to repair it.

12. **The change is additive.** `schemaRevision` of version 19 goes up by one, with no migration
    (ADR-0178). That is revision 6. Revision 5 went to the bays of a floor and the projection of
    an opening (ADR-0280).

13. **The inspector has a simple way and a detailed way.** A "Gutters" group follows the roof's
    parameter fields. Its checkbox, "Box gutters on all eaves", adds a gutter to every eave
    that has none, or removes them all, in one step each. While all gutters of
    the roof agree, three controls edit them together: Gutter width, Gutter depth, and Liner. A
    "By side" part lists the eave sides. Each can be turned on or off and given its own width,
    depth, and liner.

    A new gutter, whether the checkbox or one side adds it, gets its size and its liner by two
    separate rules. If all gutters of the roof have the same width and depth, it copies both. If
    they all have the same liner, it copies that. Whatever they do not share comes from the preset
    of the floor's period, and so does everything on a roof with no gutter. Adding a gutter leaves
    the others as they are.

    The length fields show rounded values, so a width or depth typed for one side that is within
    half the last digit of its field (0.0005 ft in feet, 0.5 mm in metric units) of another gutter
    on the roof is stored as that gutter's exact value, or as the nearest one if several are that
    close.

    A value the rules refuse is not stored: the field keeps the entry, marks it
    invalid, and shows the rule sentence, as the profile fields do (ADR-0284). If the overhang
    narrows a trough or leaves the eaves with no fascia, a notice says so.

    The roof's Finish section lists "Gutter lining" under "Applies to" while the roof has a
    gutter. With it chosen, the color picker sets the finish of decision 8, and a button, "Same as
    the liner", clears it.

    Question 4 of the plan asks whether the detailed way should be a plan tool. Keeping both ways
    in the inspector is the working default.

14. **New roofs start without a gutter.** The Roof tool and "Cover this story" make no gutter.

15. **The work lands in stages.** The first stage is everything above, for roof bodies. The
    second gives porch roofs the same gutter, with a lining target the porch owns. The third adds
    outlets and the fall. That order is the working default of questions 1 and 3 of the plan.
    Each later stage adds optional fields, so no saved file needs a migration.

## Sources

Read on 22 December 2026:

- Wikipedia, "Box gutter". The names; "usually rectangular in shape"; lined with "EPDM rubber,
  metal, asphalt, or roofing felt"; concealed "behind a parapet or the eaves, or in a roof
  valley"; "a maximum slope of 1:200 and a minimum of 1:400". The article gives no citation for
  the slope sentence.
- Sarah M. Sweetser, _Preservation Brief 4: Roofing for Historic Buildings_ (National Park
  Service). Built-in gutters are "set within the perimeter of the roof", with downspouts inside
  the walls or drainage "through a parapet to exterior downspouts". On roofing metals in general:
  lead and copper came first, tin plate became the most common once rolling mills were
  established, and terne plate is often confused with tin plate.
- InspectAPedia, "Integral gutters". The gutter is built "into the roof structure itself as a
  trough" and is "virtually hidden from view from ground level"; it was lined with "terne metal,
  lead plated tin, or copper" and is relined today with metal, EPDM, or modified bitumen; a
  tapered bottom board "created the slope necessary for the gutter to drain properly".
- True Tales from Old Houses, "Built-in box gutter FAQs". Terne lined many American built-in
  gutters; restorers use copper, stainless steel, and zinc; EPDM is used to reline.
- Peter Watson, "Built-In Gutters", the restoration daybook of the Dr. Oliver Bronson House in
  Hudson, New York, 26 July 2011. The gutter is concealed "behind the cornice or made integral
  with it"; the earliest were cut from one piece of wood; later linings were paint, tar, lead,
  terne, or copper.
- New Zealand Metal Roofing Manufacturers, _Code of Practice_, section 5.6. A parapet outlet
  "should discharge into a rainwater head".
- roof.wiki, "Box gutter", a secondary page whose cited standards were not read. It reports
  modern rules that ask for steeper falls than the range above and at least two outlets on each
  run.

Carried over from the first version of this record and not read again for the revision:

- F. E. Kidder, _Building Construction and Superintendence, Part II: Carpenters' Work_ (New York:
  William T. Comstock, 1898, with later editions to 1929), the section on gutters: wooden gutters
  "worked out of solid pine or cypress," whose "more common sizes are 4x6, 5x7 and 5x8 inches,"
  tin "used principally for lining a wooden form," a fall of at least 1 inch in 20 feet (1:240),
  and a back turned up the roof at least 3 inches. The table reads the smaller figure as the
  depth and the larger as the width.
- Peter Watson, "Peeling Back The Roof," the same daybook, 6 August 2011: a Federal-period gutter
  of about 1812, built in under the sheathing, a 3 inch channel carved in a board about 8 inches
  wide and 3/4 to 1.5 inches deep.
- Dennis Sansiveri, "Building Gutters for a Victorian House," _Fine Homebuilding_ 90 (1994):
  built-in gutter boxes were an original detail of Queen Anne houses, with a 2x6 front member.

Two things are not verified. No source read here says which liner each period used in gutters, so
the liner column follows the general order in which roofing metals came into use and is a
starting value. The 1:200 to 1:400 range rests on one uncited sentence. It agrees with Kidder's
1:240 and is shallower than the modern rules on the secondary page, so the later fall setting must
be an editable value with no hard limits.

## Consequences

- From the ground, a roof with box gutters looks like the same roof without them. From above, it
  shows an open, lined trough along each eave that has one.
- A roof can have gutters on some eaves, of different sizes and liners. The same gutter on every
  eave, which is probably the common case, takes one checkbox.
- A saved lining finish hides the difference between the liners of that roof until it is
  cleared. The liner still shows in the inspector and in the file.
- A document can keep a lining finish for a roof that has no gutter any more. It costs one paint
  entry and comes back into view with the next gutter.
- Porch roofs get no gutter in the first stage. A porch roof is generated from `PorchRoof`, so it
  needs its own field, rules, 3D builder, inspector group, and lining target. The plan recommends
  that as the second pull request, because a porch roof is a common place for a box gutter. Until
  then the roof node of a porch carries a lining ref that nothing draws.
- The joined memo compares each edge's gutter by value, so a gutter edit on a joined roof never
  leaves a stale node.
- Where equal troughs of joined roofs meet, they show as one gutter with no wall across it: at
  an inside corner, along one eave line, and at a joint between two roofs on one line. Every
  other stop is closed. The end faces are the same whichever roof was drawn first, except on a
  roof plane that two roofs share. There the roof drawn first shows its gutter.
- Where a trough ends on a hip beside an eave cut short with no fascia, the short eave keeps its
  whole face and the trough is closed by an end face.
- Outlets, the fall, downspouts, hung gutters, a finish for one trough alone, and box gutters
  behind a parapet, in a valley, or at the break of a mansard each fit this model later without a
  change to what the first stage stores.
