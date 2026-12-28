---
slug: decisions/ADR-0259-the-porch-core-lands-as-pure-functions-and-its-roof-is-a-roof-body
title: 'ADR-0259: The porch core lands as pure functions and its roof is a roof body'
type: decision
tags: [porches, roofs, model, schema, derived-geometry, commands, public-beta]
related:
  [
    decisions/ADR-0178-schema-version-and-revision,
    decisions/ADR-0179-domain-rules-in-command-handlers,
    decisions/ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity,
    decisions/ADR-0246-porches-and-chimney-stacks-join-the-public-beta,
    decisions/ADR-0254-a-chimney-stack-is-derived-as-one-segment-for-each-floor-it-crosses,
    decisions/ADR-0255-the-roof-core-lands-as-pure-functions-ahead-of-the-views,
    decisions/ADR-0256-a-roof-footprint-is-the-intersection-of-the-outset-half-planes,
  ]
sourceFiles:
  [
    docs/specs/2026-12-04-roofs-and-porches.md,
    docs/specs/2026-06-10-vernacular-floor-plan-format.md,
    docs/plans/2026-12-07-porch-core.md,
    core/model/porch.ts,
    core/porch/create-porch.ts,
    core/porch/porch-roof.ts,
    core/porch/porch-rules.ts,
    core/porch/porch-dimensions.ts,
    core/porch/porch-set-back-outline.ts,
    core/commands/handlers/porch-commands.ts,
    core/commands/handlers/porch-command-handlers.ts,
  ]
status: current
updated: 2026-12-23
---

# ADR-0259: The porch core lands as pure functions and its roof is a roof body

## Status

Accepted with the plan `docs/plans/2026-12-07-porch-core.md`. The model, rules, and commands of
slice 2 of the roofs and porches design have landed. The derived parts landed in the second pull
request of the plan. No view draws a porch yet.

This record changes sections 4.2, 4.4, 5, 8.1, 13, and 17 of
`docs/specs/2026-12-04-roofs-and-porches.md` (see "Spec changes"). The spec edits land in the same commit.

Note of 28 December 2026: the rules for steps below compare a flight with its own porch only.
[[ADR-0333-steps-of-a-porch-that-a-person-places-keep-clear-of-the-house]] adds a rule against the
house. It holds in the two commands that add and set steps, and `checkedPorch` does not know it.

## Context

ADR-0245 made the porch one parametric entity, and ADR-0246 put it in the public beta with the
view work waiting for the element kind descriptors (#688) and the scene view object (#689).
ADR-0255 did the same for roofs: pure functions in `core/` first, views later. The porch needs
the same split, plus answers to questions the spec left open: where the supports stand, what the
roof sits on, which rules the handlers hold, and which paint keys the derived parts take. On
2026-12-07 the owner also ruled on a set of open decisions, and those rulings changed the model
the spec describes.

## Decision

### The model and the schema

- The types sit in `core/model/porch.ts`, imported by `core/model/types.ts`, as `roof.ts` is. The
  factory `createPorch` sits in `core/porch/create-porch.ts` and writes no key for an absent
  option.
- `Floor.porches` is optional and lands as revision 5 of schema version 18. It is additive, so
  there is no migration step (ADR-0178). The revision was rewritten in place while it was
  unpublished: the porch fields below changed after the field first landed.
- `plateHeight?` sits on `Porch`, not on `PorchRoof`. Absent means the host floor's wall height
  (`defaultCeilingHeight`). It applies with a roof or without one.
- `Porch` gains `wallTie?: PorchWallTie`, with `PorchWallTie = 'column' | 'ledger'`. Absent means
  `column`. Both fields are optional because every other optional field of the lane gives an
  absent key a stated meaning. A required `wallTie` would make every file author and fixture
  write `column` for the common case.
- An empty `porches` list is written as an absent key, and so is an empty `roofs` list (ADR-0254).
  Removing the last porch of a floor removes the `porches` key. The encoder fix for the empty
  `roofs` list closes #1321.

### The porch roof is a roof body

`porchRoof(porch)` gives a `Roof` with the porch id, one edge for each porch edge with the same id
and start, the stored pitch and overhang, a rake overhang equal to the overhang, and the porch
`plateHeight` when there is one. An edge takes its `roofEdge`, or else `abutting` for an attached
edge and `eave` for an open one. A porch with no `roof` gives no roof body.

The result goes through `checkedRoof` and the existing roof derivation as it is, so the roof
rules hold for a porch roof with the same limits. `roofSurfaceHeightAt` counts the porch roofs of
a floor with its roofs. Only accepted porches count, so a porch that breaks a rule adds no
surface.
The porch roof therefore needs no geometry of its own. ADR-0256 supplies its footprint.

### Rules `checkedPorch` and the handlers hold (ADR-0179)

- A porch id is unique across every porch and every roof on every floor, because the porch roof
  carries the porch id as its roof id and a consumer keyed by roof id must never see two bodies
  with one id. `floor/add-porch` checks both lists, and `floor/add-roofs` refuses an id that a
  porch holds. No porch id, edge id, or steps id contains a colon, which separates the parts of a
  paint key.
- The outline follows the roof outline rules: at least three edges, none shorter than 1 mm,
  strictly convex, with unique edge ids. A porch has at least one `open` edge. Every outline
  corner lies within the supported extent, with a roof or without one.
- Every number is finite. `deckDrop` is 0 or more. In `supports`, `columnWidth`,
  `maximumSpacing`, and `pierWidth` are above 0, and `pierHeight` is 0 or more. `plateHeight`,
  when present, is above 0, with a roof or without one. `railing.height` is above 0. A flight's
  `width` and `treadDepth` are above 0.
- A flight stands on an open edge of the same porch and lies within it. Two flights on one edge do
  not overlap. Steps ids are unique within a porch.
- The column line (below) keeps every edge at least one pier width long, so a porch too small for
  its piers is refused.
- A porch whose roof breaks a roof rule is refused, because the roof body goes through
  `checkedRoof`.
- A pier top at or above the beam bottom is refused by `floor/add-porch` and
  `floor/set-porch-parameters`. The plate height is the porch's `plateHeight`, or the floor wall
  height when it is absent. The beam bottom is that height less the beam depth. The pier top is
  `pierHeight` less `deckDrop`. These handlers see the floor, and `checkedPorch` does not. When a
  later floor edit causes the same state, such as a lowered floor wall height, the derivation
  clips instead: the pier runs up to the beam bottom and no column is derived at that support.
- Every edit that breaks a rule throws, including an outline edit that leaves a flight outside its
  edge or on an edge that is no longer open. The tool clamps or moves the flight before it sends
  the outline.
- `checkedPorch` winds a clockwise outline counterclockwise. Edges keep their ids and kinds, each
  takes the start of the edge after it, and each flight's `position` becomes
  `edgeLength - position`, so a flight stays where it was in plan. An outline or steps edit winds
  the stored porch first, and an outline edit winds the new outline too, so the stored flights
  keep their place.
- A document with a porch that breaks a rule still opens. The application keeps the porch as it is
  and derives no geometry from it. The porch id rule is not checked on read, as with roofs.

### Where the supports stand

- The column line is the outline moved inward by half the pier width on every edge. Its corners
  are the intersections of neighboring moved lines.
- A station stands at each end of every open edge, on the column line, so a corner between two
  open edges has one station.
- Where an open edge meets an attached edge, `wallTie` decides. With `column`, the station is the
  column line corner, half a pier width from the wall line, and a column stands there. With
  `ledger`, the station is a wall end, where the open edge's column line meets the attached edge's
  own line. No column and no pier stand at a wall end. The beam bears on a ledger there, and the
  beam and the railing run to it.
- A flight splits its edge at two flank stations, `position` plus or minus half the flight width
  plus half the pier width, so the pier faces line up with the sides of the flight. A flank
  station closer than one pier width to another station of the same edge, a wall end included, is
  dropped.
- Close flights follow the flank rule of decision 6 of the plan, which the owner kept on
  2026-12-11. A flank that lies strictly within another flight's span, widened by half a pier
  width on each side, is dropped. When two flights stand closer than one pier width apart, both
  inner flanks go and the stretch between the outer flanks is one flight gap. At exactly one pier
  width apart the two inner flanks coincide and the flights share one pier.
- Each gap between neighboring stations, except the gap a flight runs through, is divided into
  `ceil(length / maximumSpacing)` equal bays, counted with the tolerant count below. Every
  station other than a wall end is a column.
- With no supports the stations stand on the railing line instead, and no station is a column.

### Each part comes from its own field

- `supports` alone gives the columns, the piers, and the beam. The columns rise to the beam
  bottom, and the beam top is at the plate height. A user can build the deck, then the columns
  and railing, and add the roof in a later sitting.
- Supports with no `roof` give an open frame: columns, piers, and beam, with no ceiling.
- With no `supports` there are no columns, piers, or beam, with a roof or without one. The
  railing then stands on a line 50 mm inside the deck edge. A stoop is a deck with no supports.
- The ceiling derives only with a roof, at the plate height. A roof with no supports still
  derives, as a door hood on brackets would.
- With no `railing` there is no railing.

### Steps

`riserCount = ceil((rise - LENGTH_TOLERANCE_MM) / 190)`, where the rise is the deck top above
grade, and `riserHeight = rise / riserCount`. The tolerance keeps a rise of exactly 190 mm, or a
multiple of it, from gaining a riser to rounding noise. The flight has `riserCount - 1` treads
outward from the deck edge, because the deck is the top tread. Tread `i`, counting from 1, covers
the band from `(i - 1) * treadDepth` to `i * treadDepth` out from the edge, has its top at
`deckTop - i * riserHeight`, and is solid down to grade. A rise of 0 or less gives a flight with
`riserCount` 0, `riserHeight` 0, and no tread.

### Derived geometry rules

- `derivePorchGeometry` checks the porch first. A porch that breaks a rule gives an empty
  geometry: area 0, no deck, ceiling, or roof key, and empty lists. It never throws. The levels of
  that empty geometry come from the candidate without the check, so a consumer must not trust them.
- These points snap to `DERIVED_COORDINATE_GRID_MM`, the same grid as the roof derivation: every
  station (so every column, pier, and beam end), every railing run end, every baluster center,
  and every tread corner. The deck outline, the apron ends, and the ceiling outline are the
  porch's own corners and are not snapped. The roof comes from the roof derivation and its own
  snapping. Note (2026-12-23): the apron ends are no longer the corners of a porch with supports.
  See the update below.
- Counts of balusters, risers, and bays use one tolerant count, `countToCover(length, step)`:
  the fewest steps that cover a length, ignoring float noise up to `LENGTH_TOLERANCE_MM`. A
  length that is an exact multiple of the step therefore gets the same count at every rotation.
  The snap alone does not give this.
- A railing run starts and ends at the face of the support that actually stands: the pier when
  the columns stand on piers, else the column. The face is half a pier width or half a column
  width from the station. At a wall end the run reaches the wall end itself. A run whose faces
  meet or cross, with a clear length no greater than `LENGTH_TOLERANCE_MM`, is left out. The
  railing does not fill a gap that two close supports leave.
- When a raised pier would end at or below grade, after it is clipped to the beam bottom, the
  code leaves the pier out and the column stands on the deck. No pier stands upside down when
  the deck bottom is below grade. The owner kept this fallback on 2026-12-11.

### Placeholder sizes

Named in `core/porch/porch-dimensions.ts`: deck thickness 150 mm, beam depth 200 mm, baluster
width 40 mm, a clear gap of at most 100 mm between balusters or a baluster and a post, the 50 mm
railing inset, and the largest riser of 190 mm. The railing height comes from `railing.height`.
The code has no constant for a bottom rail or a rail size. A railing run carries its two ends,
the deck top, the top, and the baluster centers, and nothing more. Those sizes arrive with the
railing view.

### Paint keys of derived parts

- The deck top takes `porch-floor`, and the ceiling takes `porch-ceiling`.
- Each roof plane takes `porch-roof:<porchId>:<eaveEdgeId>` and falls back to
  `porch-roof:<porchId>`.
- Columns, piers, steps, and railing take their own `porch-part` key.
- The beam, the apron, the deck sides, the soffit, the fascia, and any gable-end wall of the porch
  roof take `porch-part:<porchId>:trim`. A porch gable end does not take siding apart from the
  beam.
- Only removing a porch cleans its paint keys. Removing porch `p1` keeps the keys of porch `p10`
  and a `roof-plane:p1` key. An outline edit leaves the `porch-roof` key of an edge that left the
  outline, as roof edits do.

### The scene graph does not change yet

As ADR-0255 did for roofs, `derivePorchGeometry` will hold the content of the porch node.
`SceneGraph` and `assembleSceneGraph` stay as they are until the view wiring.

### Other rulings of 2026-12-07

- The porch presets of spec section 13 come with the Porch tool plan. This lane has no preset.
- Spec question 8: the porch entity settles #79 for the beta, and `room.coveredOutdoor` stays
  reserved. The question moves from section 17.2 to section 17.1 of the spec.

### Rulings of 2026-12-11

The owner kept the flank rule for close flights and the sunk-deck fallback. Both are defaults for
a porch that the user describes by its fields. No fixed rule for stations, piers, and flanks fits
every porch, so a later version has to let the user place and edit each pier, column, and flank
station by hand (#1331). The owner also wants the porch rules to refuse a `maximumSpacing` below the
column or pier width, because such a spacing can put two supports in one place (#1330).

## Spec changes

The roofs and porches spec changes in sections 4.2 (`plateHeight` moves to `Porch`, `wallTie` is
added, the supports stand without a roof), 4.4 (the porch rules above), 5 (the revision for
`Floor.porches`), 8.1 (columns follow the wall tie, parts come from their own fields, steps,
ceiling), 13 (the stoop, and the presets arriving with the tool), and 17 (question 8 becomes a
ruling). The format specification gains `porches[]` and a Porch entry.

## Update (2026-12-23): the apron and the deck edge stand behind the pier faces

The stations stand half a pier width inside the outline, so the outer face of each pier lies on the
outline. The aprons and the sides of the deck were on the outline too. The distance between the
planes was 0 mm, and the 3D view drew brick and trim in turn as the camera moved (#1755).

Masonry piers carry a porch, and the skirt fills the space between them. The derivation now follows
that:

- On a porch with supports, each apron stands 25 mm behind the pier faces, under the edge of the
  deck (`PORCH_APRON_SETBACK_MM`). At a corner it meets the next apron, and at the house it ends on
  the wall line.
- When the piers rise above the deck, their faces run unbroken from the grade to the pier top. The
  edge of the solid deck stands 10 mm behind them (`PORCH_DECK_SETBACK_MM`). When the piers stop
  under the deck, the deck edge stays on the outline, above the pier faces.
- A setback is at most half a pier width.
- With no supports there is nothing to clear, and the deck edge and the aprons stay on the outline.
- On an attached edge, the deck between raised piers runs 10 mm past the wall line
  (`PORCH_DECK_WALL_LAP_MM`). An edge counts as attached when it overlaps a wall for any part of its
  length, so the back of a 9 m porch on a 6 m house is one attached edge with 1.5 m in the open at
  each end. Out there the pier backs lie on the wall line, and the deck side stands 10 mm in front of
  them. Against the house, the extra 10 mm is inside the wall.

`PorchDeck.outline` is still the outline of the porch. The plan, the SVG export, and the hit test
read it, and they draw and answer as before. `PorchDeck.edge` is the new outline of the solid deck,
and `parts` tiles that. The moved corners snap to `DERIVED_COORDINATE_GRID_MM`.

The first tread of a flight still starts on the outline. Where the piers rise above the deck, that
leaves a gap of 10 mm between the tread and the deck. At an inside corner, 25 mm of the pier shows
between the two aprons.

The 10 mm inside the wall is hidden while the deck lies below the finished floor, because the floor
slab covers it. Two deck drops are exceptions, both with raised piers only. With a drop of 0, the
deck top and the floor slab top share a plane, and the slab's depth offset (ADR-0102) lets the deck
win. A doorway that opens down to the floor then shows 10 mm of deck at its outer edge. With a drop
of 100 mm, the deck and the slab have their undersides in one plane, and a strip 10 mm wide can
flicker for a camera below the floor. Ending the lap where the wall ends would remove both, but the
porch would then have to be derived again whenever a wall changes.

Three other fixes were rejected. Leaving the attached side on the wall line keeps the tie wherever
the porch is wider than the house. A depth offset on the material hides the tie for one pair of
materials and leaves two solids in one place. Moving the piers outward changes the plan.

## Alternatives considered

- **A required `wallTie` with a factory default.** It makes the stored value explicit. It also
  makes every author, fixture, and sample write `column` for the common case. Rejected.
- **A new kind of geometry for the porch roof.** It duplicates the roof derivation and its rules,
  and the porch roof would need its own height query. A derived `Roof` costs one id rule. Rejected.
- **Keep `plateHeight` on `PorchRoof`.** A user who builds columns before a roof would have no
  height to build them to. Rejected by the owner.
- **Refuse a floor edit that leaves a pier above the beam.** The floor handlers would need to know
  porches. The derivation clips instead. Rejected.
- **Add `SceneGraph.porches` now.** It touches every layer that builds a scene graph by hand, for
  wiring that #688 rewrites. Rejected, as for roofs in ADR-0255.

## Consequences

- A porch in a document is invisible until the view wiring lands. The only document with a porch
  is one written outside the editor or by a later build.
- Porch and roof ids share one space, and only the commands that add a porch or a roof check it.
- A flaw in the porch shape that the view work finds costs another schema revision.
- The porch roof and the main roof can overlap until slice 3 hides one inside the other.
- Paint keys of edges that left the outline can stay in a document. They are harmless and go with
  the porch.

## References

- `docs/specs/2026-12-04-roofs-and-porches.md`, sections 4.2, 4.4, 5, 8.1, 13, and 17.
- `docs/specs/2026-06-10-vernacular-floor-plan-format.md`, the Porch entry.
- [[ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity]]
- [[ADR-0246-porches-and-chimney-stacks-join-the-public-beta]]
- [[ADR-0254-a-chimney-stack-is-derived-as-one-segment-for-each-floor-it-crosses]]
- [[ADR-0255-the-roof-core-lands-as-pure-functions-ahead-of-the-views]]
- [[ADR-0256-a-roof-footprint-is-the-intersection-of-the-outset-half-planes]]
- Issues #79, #688, #689, #1321, #1755.
