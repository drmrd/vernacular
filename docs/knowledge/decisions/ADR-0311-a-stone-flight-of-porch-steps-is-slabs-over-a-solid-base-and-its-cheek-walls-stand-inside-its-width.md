---
slug: decisions/ADR-0311-a-stone-flight-of-porch-steps-is-slabs-over-a-solid-base-and-its-cheek-walls-stand-inside-its-width
title: 'ADR-0311: A stone flight of porch steps is slabs over a solid base, and its cheek walls stand inside its width'
type: decision
tags: [porches, geometry, schema, registries, period-accuracy]
related:
  [
    decisions/ADR-0302-a-porch-stores-the-material-of-its-deck-and-of-each-flight-as-a-registry-id,
    decisions/ADR-0259-the-porch-core-lands-as-pure-functions-and-its-roof-is-a-roof-body,
    decisions/ADR-0260-a-porch-is-one-element-kind-and-its-node-carries-its-roof,
    decisions/ADR-0293-add-steps-previews-its-flight-at-the-pointer-and-the-keyboard-places-it-too,
    decisions/ADR-0178-schema-version-and-revision,
  ]
sourceFiles:
  [
    docs/plans/2026-12-24-build-stone-porch-steps.md,
    docs/specs/2026-12-11-porch-views.md,
    docs/specs/2026-12-04-roofs-and-porches.md,
    docs/specs/2026-06-10-vernacular-floor-plan-format.md,
  ]
status: current
updated: 2026-12-24
---

# ADR-0311: A stone flight of porch steps is slabs over a solid base, and its cheek walls stand inside its width

## Status

Current. It was proposed on 24 December 2026 for issue #1653, and the owner has not reviewed it
yet. Each decision states the default it takes, and the record is revised if a ruling differs.
The plan is `docs/plans/2026-12-24-build-stone-porch-steps.md`.

It builds on ADR-0302, which stores the material of each flight as an id of the porch material
registry. It amends the steps in `docs/specs/2026-12-11-porch-views.md` and
`docs/specs/2026-12-04-roofs-and-porches.md`, and the Porch entry of
`docs/specs/2026-06-10-vernacular-floor-plan-format.md`. The branch that builds the steps makes
those edits.

## Context

A flight of porch steps has one shape. Each tread is a block from the grade up to its top
(`porchFlights` in `core/porch/porch-steps.ts`, `prismFaces` in the steps builder), and the plan
draws a polygon for each tread and an arrow up to the deck. That shape fits a poured or a brick
flight. Stone steps look different: a thick slab on each step, its front edge carried a little
past the riser below it, on a solid masonry base. Low walls called cheek walls often close the
sides and hold the ends of the slabs.

Issue #1653 asks for that shape, its plan symbol, and a scene fixture, with a wood flight
unchanged and with the material and the shape kept across a save. ADR-0302 left the shape of a
stone flight to this work.

Checks against the code:

- A riser of a flight that has a tread is always taller than 95 mm, because the count of risers
  is the rise over 190 mm, rounded up. A slab thinner than that always leaves some base to see.
- The flight stands outside the outline of the porch, and the outer faces of the piers stand on
  that outline, so no part of the flight in front of it meets a pier. With raised piers the
  solid deck stands 10 mm behind the outline (`porchDeck` in `core/porch/porch-deck.ts`). A wall
  that ended at the outline would leave an open slit in front of the deck. The Victorian,
  Edwardian, and interwar presets all have raised piers.
- The width of a flight decides a lot: whether it fits its edge, whether two flights overlap,
  where the flank columns stand, where the railing stops, and how a new outline moves the
  flights. All of it reads the stored `width`.
- The 3D preview of a new flight has its own code (`flightGhostPrisms`), beside the code of the
  steps builder. A shape added to one of them alone would show a flight that is not the one
  placed.

## Decision

1. **Stone is an entry of the porch material registry.** The id is `stone` and the name is
   "Stone". It is listed after Wood and Masonry. The entry also serves a deck: a stone deck draws
   its top and its base in the stone look, and the base does not take the trim finish. Its shape
   is that of a masonry deck. Stone has a neutral role of its own, a light warm gray
   (`0xb8b4a8`), because the masonry role is a brick red.

2. **The registry entry holds the shape, and no code compares a material id.** An entry may have
   a `treadSlab` with a thickness and a nosing, and it says with `takesCheekWalls` whether its
   flights can have cheek walls. Stone has a slab 75 mm thick with a nosing of 30 mm (about 3
   inches and 1 1/4 inches). Wood and masonry have no slab and draw as before. Stone and masonry
   take cheek walls. Wood does not.

   Masonry takes them because brick steps between brick cheek walls are as common on old
   porches as stone ones, and the data costs one word. A masonry flight that stores no cheek
   walls does not change.

   The thickness and the nosing are not stored on the flight. A renovator can measure them, but
   at the scale of a porch the default reads right, and an optional field can follow without a
   change to a stored file.

3. **The tread depth runs from nosing to nosing.** The front edge of each slab stands where the
   front edge of a wood tread stands, and the base stands back from it by the nosing. A flight
   of the same tread depth then covers the same ground in every material. Changing the material
   moves no edge of the flight in the plan. The slab of a lower step reaches back to the face
   of the base above it, under the nosing. On treads shallower than twice the nosing, the nosing
   is half the tread depth.

   The alternative was to carry the slab past the tread depth. The flight would then grow by 30
   mm when its material changes, and the measured depth of a stone tread, which people take from
   edge to edge, would not be the number in the field.

4. **A flight stores its cheek walls, and none means none.** `PorchSteps.cheekWalls` is optional.
   It holds `top`, `height`, and `thickness`, like the `railing` and the `supports` of a porch.
   Both sides of the flight get a wall. The issue says "where the flight calls for them". Nothing
   in the geometry can tell whether a real flight has walls, so the user says it.

   `top` is `sloped` or `level`. A sloped wall goes down with the treads. A level wall keeps its
   height out to the foot, as the stone and brick blocks beside many Victorian and Craftsman
   steps do. The two values are a closed list, as `wallTie` is. A third kind of top would need a
   schema revision, and an earlier build would then refuse the file. We accept that for a choice
   of two shapes that cover the period examples we know.

   A wall on one side only (steps along a house wall) is left out. It would be one more optional
   field.

5. **The height is measured from the treads, and no wall stands above the deck.** `height` is how
   far the top of the wall is above the front edges of the treads. For a level wall that is the
   height above the top tread. Both kinds stop at the height of the deck, so a wall
   never stands in front of the railing. The default is a sloped
   wall, 200 mm high and 200 mm thick. Since a riser is at most 190 mm, a default wall reaches
   the deck, and a default level wall is flush with it. A height of 0 is allowed and gives a wall
   level with the front edges of the treads.

   The deck end of a wall reaches back to the solid deck. That is the outline on most porches. On
   a porch with raised piers it is 10 mm farther in, and the wall crosses that strip at the height
   it has at the outline. The treads start at the outline, as they do in wood. Where a flight
   reaches an open corner of the deck, the wall ends at the corner of the solid deck. Its last
   10 mm are inside the corner pier there. They turn in from the plane of the pier face, because
   two faces in one plane would flicker. Over another story the piers stand on the deck, so the
   solid deck and the walls start at the outline there, whatever the height of the piers.

   A level wall has one riser of room under the deck, so the default of 200 mm is always more than
   it can use. The inspector says so under the height field when the stored height is more than
   one riser.

6. **The walls stand inside the width of the flight.** `width` stays the whole width of the
   flight, walls included, and the treads run between the walls. No rule about edges, overlaps,
   columns, or railings changes, and turning the walls on is never refused for lack of room. Each
   wall takes at most a quarter of the width, so at least half is left for the treads when an
   outline edit narrows a flight. The inspector says so when the stored thickness is more than
   what is drawn.

   Walls outside the width would line up with the piers, which some porches have. A flight as
   wide as its side of the deck, the usual stoop, could then have no walls at all, and every
   function that places flights would need to know about them. The cost of our choice is that a
   wall stands beside the pier and not in front of it, because the flank columns follow the
   whole width.

7. **The rules check the numbers and not the material.** The height is 0 or more and the thickness
   is above 0. The rules check them on a flight of any material. A wood flight that stores cheek
   walls keeps them in the file and draws none, so changing a flight to wood and back loses
   nothing. The walls end at the foot of the lowest tread, and a flight with no tread draws no
   walls.

8. **The 3D view and the preview draw the same blocks.** One core function gives the upright
   blocks of a flight: one for each tread, or a slab and a base for each stone tread. The steps
   builder and the ghost of a new flight both read it. A flight, walls included, stays one mesh
   with one finish.

9. **The plan shows the slabs and the walls.** A stone flight draws the tread lines at the front
   edges and a dashed hidden line for the face of each riser under its nosing. Each cheek wall is
   an outline. The arrow is unchanged. A click on a cheek wall selects the porch, as a click on a
   tread does. The outline of a wall starts at the outline of the porch, also with raised piers,
   because the plan draws the deck that way. The preview in the plan draws the riser lines solid, because it has no dashes.

10. **The change to the file is additive.** `cheekWalls` is part of revision 13 of version 19, the
    revision that also adds the materials of the deck and of each flight (ADR-0302). Nothing
    migrates. Storing `stone` needs no revision. An earlier build keeps `stone` and the walls, and
    draws a plain flight.

## Consequences

- The material alone gives a flight the stone look. A user who only picks "Stone" gets slabs and
  a base with no further choice.
- A new flight on a stone deck starts in stone, and its preview already shows the slabs.
- A new material, such as concrete with a thin tread, is a registry entry with its own slab and
  one row in each engine table.
- The files that used `stone` as an example of an unknown id need another example in the tests.
- A finish set on a flight covers its slabs, base, and walls together. Walls with a finish of
  their own are later work.
- A deck of stone or masonry is still a slab over aprons that are set back (ADR-0302, decision 14).
- A stored thickness, or the stored height of a level wall, can be larger than what is drawn, and
  only the inspector says so. A sloped wall as high as the whole flight is flat at the deck height,
  and more height then changes nothing. The inspector gives no note for that.

## References

- Issue #1653 (this work) and issue #1334 (the materials it builds on).
- ADR-0302 for the registry, the fallback to wood, and the finish of each flight.
- ADR-0293 for the preview of a new flight.
- ADR-0178 for what a schema revision is and how an earlier build reads a newer file.
