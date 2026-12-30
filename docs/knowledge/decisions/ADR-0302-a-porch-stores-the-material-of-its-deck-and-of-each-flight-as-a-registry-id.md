---
slug: decisions/ADR-0302-a-porch-stores-the-material-of-its-deck-and-of-each-flight-as-a-registry-id
title: 'ADR-0302: A porch stores the material of its deck and of each flight as a registry id'
type: decision
tags: [porches, schema, registries, finishes, period-accuracy]
related:
  [
    decisions/ADR-0259-the-porch-core-lands-as-pure-functions-and-its-roof-is-a-roof-body,
    decisions/ADR-0260-a-porch-is-one-element-kind-and-its-node-carries-its-roof,
    decisions/ADR-0178-schema-version-and-revision,
    decisions/ADR-0291-a-box-gutter-is-a-lined-trough-set-into-the-top-of-a-roof-along-an-eave-edge,
    decisions/ADR-0047-published-floor-plan-data-format-standard,
  ]
sourceFiles:
  [
    docs/plans/2026-12-24-choose-porch-materials.md,
    docs/specs/2026-12-11-porch-views.md,
    docs/specs/2026-06-10-vernacular-floor-plan-format.md,
  ]
status: current
updated: 2026-12-29
---

# ADR-0302: A porch stores the material of its deck and of each flight as a registry id

## Status

Current. It was proposed on 24 December 2026 for issue #1334, and the owner has not reviewed it
yet. Each decision below states the default it takes, and the record is revised if a ruling
differs. The plan is `docs/plans/2026-12-24-choose-porch-materials.md`. The questions that are
still open for the owner are listed at the end of the plan.

It amends sections 3.1, 3.4, 5.1, and 11 of `docs/specs/2026-12-11-porch-views.md` (the porch
views spec) and the Porch entry of `docs/specs/2026-06-10-vernacular-floor-plan-format.md`. Both
spec edits land in the branch that builds the materials.

## Context

A porch deck and its steps draw in one neutral look today. The deck top and every flight ask
the material provider for the `decking` role, a gray-brown, and the sides of the deck and the
aprons below it ask for the `trim` role. The two builders read the role from `PORCH_PART_ROLES`,
a table with one entry for the deck and one for the steps. Section 5.1 of the porch views spec
put the table there so that a later material field could replace each entry with a lookup. The
owner's ruling on that section reads: "We'll need to support wood and masonry decks, stoops, and
stairs in any combination eventually, so that should be part of the future plan. (And others,
too, I'm sure.)"

Old houses mix these freely. A wood porch often has stone or concrete steps. A brick stoop can
have wood steps that replaced the first ones. A porch floor of tile sits on a masonry base.

The issue asks for a material field on the deck, on each flight of steps, and on a stoop, with
wood and masonry first and room for concrete, stone, and tile. The neutral view and the finishes
have to follow the material of each part, and a plan saved before the change has to open
unchanged. A second issue (#1653) builds stone steps on top of this one: a flight whose shape
depends on its material.

Three claims of the issue were checked against the code.

- The model has no stoop. ADR-0259 says that a stoop is a deck with no supports, and the harness
  fixture `porch-stoop` is a porch with a deck, one flight, and nothing above them. A stoop
  therefore needs no field of its own.
- All flights of a porch share one finish surface, `porch-part:<porchId>:steps`. A finish
  cannot follow the material of one flight while two flights of different materials share an
  entry.
- The sides of the deck, its underside, and the aprons take the trim finish. On a wood porch
  that is the skirt board and the lattice. On a masonry deck it would paint the base in the
  trim color.

Another branch builds the Finish section of the porch inspector (issue #1615) at the same time.
This record leaves that section to it and says in decision 12 what the two branches share.

## Decision

1. **The deck and each flight store a material, and a stoop is a deck.** `Porch.deckMaterial`
   holds the material of the deck, and `PorchSteps.material` holds the material of one flight.
   Both fields are optional. A porch or a flight without the field is wood, so a plan saved
   before the change means what it meant, derives the same geometry, and writes no new key. A
   stoop is a porch with no supports, and its material is its deck material.

   The field of the deck is flat, beside `deckDrop`, because the porch has no `deck` object and
   one field does not justify adding it.

2. **The stored value is a registry id, and the schema does not list the ids.** Both fields are
   strings, and the schema checks only that the value is a string. This follows section 5
   of the format specification, where a registry reference is an opaque id whose shape the schema
   checks and whose membership it does not, and it follows the `type` of a bay window.

   An id that a build does not know resolves to wood, and the build keeps the stored id when it
   saves. So a file with stone steps opens in a build that knows only wood and masonry. That
   build draws the steps as wood and writes `stone` back.

   The alternative was a closed list in the schema, the way a gutter stores its liner. A closed
   list refuses a mistyped id when the file opens, which the registry id does not: a mistyped id
   draws as wood, and only the inspector names it (decision 11). Against that, every new material
   would need a schema revision, and an older build would refuse the whole file for one value it
   does not know. The issue expects concrete, stone, and tile to follow, so we chose the id.

3. **A registry names the materials.** `core/registries/porch-materials.ts` holds one entry for
   each material: an id and a name. It starts with `wood` ("Wood") and `masonry` ("Masonry").
   One function resolves a stored value to an entry and gives the wood entry for an absent value
   and for an unknown id. Every reader goes through it, so the fallback lives in one place. Like
   the liner and preset registries, this one is not in `registryVersions`.

   A later material is a new entry and a new row in the engine table of decision 6. It needs no
   schema change. An entry can gain data when a part needs it, for example the shape of a flight
   (decision 13).

4. **Each part chooses for itself.** A flight without a material is wood, whatever the deck is.
   It does not follow the deck. Changing the deck material leaves the flights as they are, and
   changing a flight leaves the deck and the other flights as they are. That is the plain reading
   of "in any combination", and it keeps one meaning for an absent field.

   A new flight starts in the material of its deck, because the steps of a masonry stoop are
   masonry far more often than not. On a wood deck the new flight stores no material, as today.

   We considered a flight that follows the deck until it is given a material of its own. One
   choice would then change a whole stoop. It also adds a third state to every flight and an
   inherited value to the inspector, and a wood porch with stone steps would change when its
   deck does. The starting material of a new flight covers the common case without that.

5. **No new command.** The deck material is a porch parameter: it joins `PorchParameters`, so
   `floor/set-porch-parameters` sets it and clears it, and one undo step restores it. The
   material of a flight travels in the flight, so `floor/set-porch-steps` sets it. Every edit
   that copies flights (an outline edit, a fit, a slide, a new arm) already copies the whole
   flight and keeps the field.

   The porch rules do not check the id. They run again when the scene is derived, and a rule
   that refused an unknown id would leave a porch from a newer file with no geometry at all.

6. **The derived deck and flights carry the material, and the engine maps it to a neutral
   role.** `PorchDeck.material` and `PorchFlight.material` hold the resolved id, always present
   and always one that the build knows. The engine reads it and asks the material provider for
   a role from a table keyed by material: wood gives `decking` and masonry gives `masonry`. The
   table replaces `PORCH_PART_ROLES`, as section 5.1 of the porch views spec planned, and the
   compiler rejects a material that has no row. A wood porch draws exactly as before, so no
   existing baseline moves.

   The colors stay in the engine with the other neutral roles. We did not put a color in the
   core registry, as the gutter liners do, because the two looks already exist as roles and the
   other masonry parts (piers, chimneys) should keep matching a masonry deck.

7. **The base of the deck is a part with its own finish.** The base is the sides of the deck,
   its underside, and the aprons below it. `PorchPart` gains `base`, with the paint key
   `porch-part:<porchId>:base`. On a wood deck the base draws in the trim role, and a base with
   no finish of its own takes the trim finish, so every porch painted before the change looks
   the same. On a masonry deck the base draws in the masonry role and does not take the trim
   finish. Whether a base takes the trim finish is a field of the registry entry. The 3D view
   reads it, and so does the list of parts that the Finish section offers (decision 12).

   With a part of its own, a tiled deck can sit on a brick base, and the skirt of a wood porch
   can differ from its trim. The geometry of the base does not change here: the aprons keep their
   setback, and the deck keeps its thickness.

8. **Each flight has its own finish under the finish of the steps.** The `porch-part` surface
   gains an optional `stepsId`, which has meaning only with the part `steps`. Its paint key is
   `porch-part:<porchId>:steps:<stepsId>`. A flight with no finish of its own draws with the
   finish of the steps, the entry that exists today, and a flight with neither draws in the
   neutral look of its material. The whole of a flight surface is the steps surface, the way the
   whole of a roof plane is its roof. So the first click on a flight selects the porch and
   picks its steps, and a click on a flight of the selected porch picks that flight.

   Paint keys are free strings in the file, so this changes no schema. A paint entry saved for
   the steps before the change keeps finishing every flight. The finish of a removed flight
   stays in the file until the porch is removed, as the finish of a removed outline edge does,
   so undo brings it back.

9. **A finish wins over the material and outlives a change of material.** A part with no finish
   shows the neutral look of its material. A part with a finish shows the finish. Changing the
   material does not remove a finish, which matches the lining of a gutter. Clearing the finish
   returns the part to the look of its material.

   The patterns that the Finish section offers do not depend on the material yet. The only
   patterns that fit a deck today are the floor patterns, and no brick or stone pattern exists.
   When one does, an entry of the registry can name the pattern family of its material.

10. **The change is additive.** `schemaRevision` of version 19 goes up by one and nothing
    migrates. The plan names the number in one place, because another branch may publish the
    next revision first. A build at the earlier revision reads the new file tolerantly
    (ADR-0178), keeps the two keys, and draws wood.

11. **The inspector gets two fields of the kind it already has.** The deck fields gain "Deck
    material" after "Wall tie", and each flight gains "Material" after "Tread depth". Both are a
    select in a labeled field with one option for each registry entry, built like the "Liner"
    field of a gutter. A choice is one undo step. The select stores the id it shows, `wood`
    included.

    A stored id that the registry does not hold gets one more option, last in the list and
    selected. For a stored `slate` it reads "Unknown (slate)", as in every list (ADR-0328,
    decision 10), and a hint under the field reads "Drawn as wood". The option was first in the
    list and read "Unknown material (slate)" until the project owner ruled for one wording. The
    hint describes the select (`aria-describedby`), and a known or absent id has none. The value
    of the option is the stored id, so the file keeps the id until the user chooses. Choosing
    Wood or Masonry replaces the id, and the extra option and the hint go away.

    The hint is separate from the option because a closed select cuts off text that does not
    fit. As one sentence, the option was wider than the inspector, and the words about wood were
    the ones cut off.

    The alternative was to show "Wood" for such an id. That hides what the file holds. It also
    leaves the user stuck: a browser sends no change event when the user picks the option that
    is already selected, so Wood could not be stored without choosing Masonry first.

    A select was chosen over the segmented control beside it because the list grows with the
    registry.

12. **The Finish section belongs to the other branch.** This work adds the `base` surface and
    the flight surfaces, draws them, and makes them the target of a click in the 3D view. It adds
    no row to the Finish section. That section lists the drawn parts of a porch with one core
    function. It presses the part that owns the picked surface, or the first part, the deck,
    when no part does.

    Once both branches are merged, the section needs a "Base" part, a choice of flight under
    "Steps" the way a roof offers its planes, and a narrower rule for "Trim". The other branch
    lists Trim whenever there is a deck. After this work a masonry deck with no beams and no roof
    draws nothing in the trim finish, so Trim is listed only when the porch has beams or a roof,
    or when the base of its deck takes the trim finish. The branch that lands second makes these
    changes before its pull request opens, and the plan lists the step.

    Note of 27 December 2026: both branches are joined, and the plan
    `docs/plans/2026-12-24-finish-each-part-of-a-porch.md` adds the three rows. They follow the text
    above, with one point made exact: the base of a wood deck that has its own finish does not take
    the trim finish, so it does not keep Trim in the list. ADR-0301 has the rules of the lists.

    Decision 8 describes a click as this branch alone leaves it. The other branch narrows the
    rule: a click picks the exact surface only while the target already belongs to the same
    whole. With both merged, a click picks a flight once the steps are the target.

13. **Stone steps build on this.** Issue #1653 adds a `stone` entry and a row in the engine
    table. Neither needs a schema change. The flight derivation already knows the material of
    the flight it builds, so the stone shape (thicker treads, a nosing, a solid base to the
    grade, optional cheek walls) is a branch there, and a wood flight keeps its numbers. Stored
    dimensions for that shape are optional fields of the flight with a revision of their own.
    The plan symbol of a stone flight and its scene fixture are part of that issue too.

14. **What stays as it is.** The plan symbol of a deck and of a flight does not show the
    material. The deck of a masonry stoop keeps the shape of a wood deck, a slab over aprons that
    are set back, until a later change makes it solid to the grade. The period presets of the
    Porch tool name no material, so a new porch starts in wood.

## Consequences

- A file can describe a wood porch with masonry steps, a masonry stoop with wood steps, and
  every other pairing, for each flight separately.
- Adding concrete, stone, or tile is a registry entry and one row of an engine table. The
  compiler points at the table when the row is missing.
- A mistyped material id in a file edited by hand draws as wood, and nothing reports it when the
  file opens. The inspector lists it as "Unknown" with the id until a choice there replaces it.
- Two values mean wood: an absent field and `wood`. A porch that nobody edits writes no key.
- A click on the side of a deck or on an apron now picks the base, and a click on a flight of
  the selected porch picks that flight. The Finish section lists the base and the flights, so a
  color goes to the part that was picked (decision 12 and its note).
- A masonry deck drawn on a porch whose trim is painted no longer shows the trim color on its
  base. A wood deck is unchanged.
- The spec sentences that describe `PORCH_PART_ROLES`, the "later choice" of section 3.1, and
  the waiting item of section 11 go out of date and are rewritten in the building branch.

## References

- Issue #1334 (this work), issue #1653 (stone steps), issue #1615 (the Finish section).
- `docs/specs/2026-12-11-porch-views.md`, sections 3.1, 3.4, 5.1, and 11, and decision 2 of its
  owner rulings.
- `docs/specs/2026-06-10-vernacular-floor-plan-format.md`, section 4.1 (the Porch entry) and
  section 5 (registry references).
- ADR-0178 for what a schema revision is and how an older build reads a newer file.
- ADR-0259 for the stoop, and ADR-0260 for the porch kind and its node.
- ADR-0291 for the liner of a gutter: a stored material, a registry, and a finish that wins
  over it.
