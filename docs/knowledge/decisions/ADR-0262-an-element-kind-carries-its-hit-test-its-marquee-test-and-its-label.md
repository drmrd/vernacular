---
slug: decisions/ADR-0262-an-element-kind-carries-its-hit-test-its-marquee-test-and-its-label
title: 'ADR-0262: An element kind carries its hit test, its marquee test, and its label'
type: decision
tags: [element-kinds, selection, hit-test, marquee, accessibility, plan-view, scene-pick, furniture]
related:
  [
    decisions/ADR-0224-one-3d-pick-gives-the-selection-and-the-paint-target,
    decisions/ADR-0257-element-kinds-are-described-once-per-layer-and-named-by-one-element-reference,
    decisions/ADR-0258-one-scene-view-object-builds-the-3d-scene-for-the-live-view-and-the-harness,
    decisions/ADR-0260-a-porch-is-one-element-kind-and-its-node-carries-its-roof,
    decisions/ADR-0261-a-plan-primitive-names-a-layer-and-an-ink-and-each-plan-output-owns-its-colors-and-weights,
  ]
sourceFiles:
  [
    docs/specs/2026-12-07-element-descriptors-and-scene-view.md,
    docs/plans/2026-12-13-element-selection-and-hit-test.md,
    docs/plans/2026-12-11-porch-views.md,
    core/elements/element-kind.ts,
    core/elements/element-hit.ts,
    core/elements/element-label.ts,
    core/geometry/plan-hit.ts,
    core/geometry/plan-bounds.ts,
    core/scene/element-labels.ts,
    core/scene/roof-kind.ts,
    core/elements/builtin-kinds.ts,
    core/elements/element-ref.ts,
    core/scene/scene-graph-of.ts,
    editor/plan/hit-test.ts,
    editor/plan/marquee.ts,
    editor/plan/overlay-label.ts,
    bridge/selection/selection-store.ts,
    core/scene/element-labels.ts,
    engine/scene/pick-scene.ts,
    engine/scene-view/per-node-builder.ts,
  ]
status: current
updated: 2026-12-25
---

# ADR-0262: An element kind carries its hit test, its marquee test, and its label

## Status

Accepted on 13 December 2026 as a project decision. It was proposed the same day with the plan
`docs/plans/2026-12-13-element-selection-and-hit-test.md`. The core part is built: the hit
fields, the labels, and the ten registered kinds. The editor, the engine, and the selection
store follow in later pull requests. This record fills in the hit fields and the label that
ADR-0257 gives a core descriptor, and leaves that decision as it is. The table in section 5.4 of
the element descriptor spec gains a `crossesRect(node, rect)` row and a note on what `hitTest`
returns, and this record is the reason for both changes. The four behavior changes for existing
kinds are listed below for the owner's review.

Note, 2026-12-13: the plan editor hit test and the selection store of element references are now built.

## Context

ADR-0257 says the selection holds element references and that a core descriptor grows by
`bounds`, `hitTest`, `hitPriority`, and `label`. Section 5.4 of the spec lists the four fields
for "every kind with a node". It gives the parameters of `hitTest` and `label` and stops there.
It does not say what `hitTest` returns, what the `context` of `label` holds, or how the order
between kinds is written down.

The code on `main` narrows the answers.

- The plan hit test is a fixed chain: opening, wall, dimension, stair, room. Furniture is
  tested before the chain and an underlay after it, each by its own function. A roof, a
  chimney stack, and a porch draw in the plan and cannot be clicked.
- Among walls the nearest one within the tolerance wins. An opening, a stair, a room, and a
  furniture piece are hit only inside their outline.
- The crossing marquee is exact. A diagonal wall is taken only when the rectangle touches the
  wall, not when it touches the wall's bounding box. The marquee knows only walls, rooms,
  openings, and dimensions.
- The registry holds three kinds: chimney, roof, and porch. The seven older kinds have no
  descriptor, and their nodes are derived by hand until a later slice.
- Labels are written twice. The 3D view says "Wall 1" and ignores a room's name. The plan says
  "Wall, 3000 mm" and has no number. A furniture piece is tagged with its raw id in the engine,
  so its 3D proxy can show the id as its label.
- The porch plan and the chimney plan each state where their kind sits in the hit order.

## Decision

### Every kind is registered, the older ones included

Wall, room, opening, dimension, stair, furniture, and underlay each get a core descriptor now,
so the hit fields are required and the shared code reads one list. Their derivation does not
move yet. Each of them names one shared helper whose deriver returns nothing, and the scene
graph keeps filling their arrays by hand. The named array already wins over a derived entry of
the same kind, so the graph does not change. The helper is deleted when the derivation moves.

### `hitTest` returns a distance

`hitTest(node, point, tolerance)` returns the distance from the point to the element in
millimeters, 0 inside an area, and `null` for a miss. Among the nodes that are hit, the highest
`hitPriority` wins, then the smallest distance, then the later node. This is today's behavior
for walls and for overlapping openings, written once.

A kind decides whether the tolerance applies to it. A wall, a dimension, and a roof use it.
An opening, a furniture piece, a stair, a stack, a room, and an underlay are hit only inside
their outline, as they are today. A porch is hit when the point lies inside or within the
tolerance outside the edge of the deck or of a tread.

### A kind states its own priority on one written scale

`hitPriority` is a number and higher wins. The scale is a comment beside the field: things
standing on the floor, things set in or through a wall, walls, annotations, lines above the
cut, built areas, rooms, the backdrop. The built-in values, from high to low, are furniture,
opening, chimney, wall, dimension, roof, stair, porch, room, underlay. A test pins that order
and that no two built-in kinds share a value. No file lists the kinds in hit order.

A porch's `hitTest` and `crossesRect` read the deck and the treads only. Its `bounds` also take
in the roof lines, so a window marquee that holds the whole porch selects it.

### `crossesRect` is a fifth required field

`crossesRect(node, rect)` is true when the element shares any part with the rectangle. The
crossing marquee calls it. With `bounds` alone the marquee would take every element whose box
overlaps, which is a loss against what it does today. The window marquee needs no field: an
element is inside when its `bounds` are inside the rectangle.

The four hit fields form one object for each kind, and the kind file spreads it. A later slice
then adds one line to a kind file.

### Every node has a place in the plan

`bounds` always returns a box. A kind's deriver gives no node for an element that has nothing to
place in the plan, so no shared operation has to decide what an empty element means. The
`NodeDeriver` doc in `core/elements/element-kind.ts` says so. The roof and porch derivers
already left out an element that their rules reject. The roof deriver now also leaves out a
roof that passes the rules but is too thin to derive a face, which used to give a node with no
lines (`core/scene/roof-kind.ts`). Note, 2026-12-14: the roof rules now refuse a roof too thin to
give a face (issue #1352), so only a loaded file can hold one, and the deriver guard stays for
that file. One test over the built-in registry
(`core/scene/older-kinds.test.ts`) checks that every node of every kind has a finite box, with
a rejected roof, a thin roof, and a rejected porch in the project.

### A roof is hit on its lines

In the plan a roof covers the whole house. If its area were hit, it would either win over
every room under it or never be reachable. So a roof is hit on the lines it draws: the eave,
the ridge, the hips, and the valleys, within the tolerance. Its `crossesRect` is true when a
line crosses the rectangle.

### What is not drawn is not hit

The hit test, the marquee, and the list of accessible proxies take a set of hidden node ids.
The plan view fills it from the view controls: the dimensions when they are hidden, and every
node whose plan primitives were all removed by a control such as "Roof lines". The shared code
does not know which control hid a node.

### `label` returns the element's name

`label(node, index, context)` returns the name a person would use: "Wall 1", "Room Kitchen",
"Double Hung Window 2", "Chimney 1", the porch's own name or "Porch 1". The `index` is the
position among the elements of the kind in graph order, and an element with several nodes
counts once, so a stack has one name on every floor. The context holds one node for each
element of the kind, so a kind can number within a type, and the catalog names by content
hash, so furniture can use them.

One function in `core/scene/` collects the label of every element by element key. The 3D
proxies show the label. The plan proxies show the label and then the measure they read today,
which stays editor code until the editor registry exists.

Note, 2026-12-13: this is built. The 3D proxies number their labels in the building graph, as the
plan proxies do, so an element has one name in both views. A position with no label belongs to no
element, and it gets no proxy.

### The selection store changes last

The key of every kind except furniture equals the id the selection holds today. The hit test,
the marquee, the proxies, and the 3D pick return references first. The store takes references
in the last step. It keeps keys inside and still hands out the key set, and it gains a list of
references.

Furniture changes its key in two adjacent steps, the plan first and the engine second. The
engine's `entityId` tag is removed in a pull request of its own after the pick reads
`userData.element`.

### Behavior that changes for kinds that exist today

The spec says the slice adds no element behavior. Four things change anyway, because each kind
now takes the shared path. They are listed here so the owner can rule on each.

- A plan proxy reads "Wall 1, 3000 mm" where it read "Wall, 3000 mm". Rooms, openings, and
  dimensions gain their name or number in the same way.
- A named room is announced by its name in the 3D view.
- A click inside a room that sits within another room selects the inner room. Today the first
  room in the list wins. A room now misses inside its holes.
- A marquee takes stairs, furniture, stacks, roofs, and porches. It does not take an underlay.

A hovered furniture piece or underlay also stops lighting up the room beneath it.

## Alternatives considered

- `hitTest` could return true or false. The nearest wall would then need a second field or a
  rule outside the kind.
- The order between kinds could be one list in core. Every new kind would then edit a shared
  file, which is what the registry exists to stop.
- The crossing marquee could use `bounds` only. That is simpler, but it takes too much: a
  marquee near a diagonal wall would select the wall.
- A roof could be hit over its area, with a low priority. A click on bare ground under the
  eave would select the roof, and inside the house it could never be reached.
- The older kinds could wait for the slice that moves their derivation. The hit test would then
  keep its fixed chain beside the registry for several slices, and the fields would have to be
  optional.
- The fields could be optional. The spec's first risk is a descriptor where every field is
  optional.
- `label` could return the full plan phrase with the measure. A measure needs the unit
  preferences, which core labels should not carry, and the 3D view does not read it.
- `bounds` could return `null` for a node with nothing in the plan. The hit test, both
  marquees, the proxies, zoom to fit, the labels, and the 3D view would each need their own
  answer, and "every point inside the rectangle" is true for no points.
- The store could change first. Every producer and about seventy-five test calls would then
  change in one step, and nothing a user can see would change with them.

## Consequences

- A new kind is clickable, takes part in a marquee, has a keyboard proxy in the plan and in
  3D, and is framed by zoom to fit once it has the five fields and a label. Nobody edits the
  hit test for it.
- Every kind file and every fake kind in a test supplies the fields. A test helper builds fake
  kinds from now on.
- Seven kind files exist whose deriver does nothing until the derivation moves.
- Four user-visible details change for existing kinds, as listed above. The proxy wording
  changes 26 anchored locators in 16 files under `e2e/`, which move from `/^Wall,/` to
  `/^Wall \d+,/` and the like, and eight unit test files under `editor/plan/`.
- A marquee can select elements that the move and delete commands do not handle yet. They stay
  where they are until the shared commands of the next slice.
- A roof with no lines has no node. It takes no number among the roof labels, has no proxy, and
  builds nothing in 3D, where it could leave a gable wall with no roof before.
- A roof is not selectable while "Roof lines" is off.
- A click in a room that sits inside another room selects the inner room, and a crossing
  marquee that lies wholly inside the hole of a room does not take that room. Both are pinned
  by tests.
- No release is cut between the pull request that widens the marquee and the pull request
  that lands the shared remove and translate commands of the next slice. Until then a marquee
  can select kinds that Delete and drag leave alone, and a release pull request stays
  unmerged over that span. Delete or drag on a selection of only such kinds dispatches no
  command, so no empty undo step appears.

## Known limits and follow-ups

- Delete, nudge, and drag for roofs, stacks, porches, stairs, and underlays come with the next
  slice of the element work.
  Note, 2026-12-13: the next slice closed this. Delete, nudge, and drag now cover those kinds
  (ADR-0263).
- The measure clause and the anchors of the plan proxies stay in editor code for four kinds
  until the editor registry.
  Note, 2026-12-14: the inspector part of the editor registry is built (ADR-0264). Each of the
  six kinds of before has an editor entry with its inspector section, and the inspector title is
  the label. The measure clause and the anchors move into the entries in the next pull request
  of that plan.
- Two finders stay for one tool each: the wall under an opening being placed, and the underlay
  being moved. They go with the tool entries.
- A label that numbers within a type reads its siblings, which costs more as a kind grows. A
  counter in the context can replace it if a measurement shows the need.
- The roof of the floor below, drawn in the plan of the floor above (#1034), will need its own
  hit rule.
- A stair has no 3D builder until #169, so it has no 3D proxy and no 3D pick.
- The roof rules accept a roof too thin to have a face. After the guard that roof is stored but
  cannot be seen, selected, or deleted, like a rejected roof in a loaded file. A stored-roof
  rule for it needs its own decision record. Issue #1352 tracks it.
  Note, 2026-12-14: the roof rules now refuse such a roof (issue #1352), so a command can no
  longer store one. Only a loaded file can still hold one, and it is kept as written.

## References

- `docs/plans/2026-12-13-element-selection-and-hit-test.md`
- `docs/specs/2026-12-07-element-descriptors-and-scene-view.md`, sections 4, 5.4, 8, and 14.2
- `docs/plans/2026-12-11-porch-views.md`, cycle 17
- `docs/plans/2026-12-05-chimney-stacks-across-floors.md`, cycles 10 and 12
- [[ADR-0257-element-kinds-are-described-once-per-layer-and-named-by-one-element-reference]]
- [[ADR-0224-one-3d-pick-gives-the-selection-and-the-paint-target]]
- [[ADR-0258-one-scene-view-object-builds-the-3d-scene-for-the-live-view-and-the-harness]]
- [[ADR-0260-a-porch-is-one-element-kind-and-its-node-carries-its-roof]]
- [[ADR-0261-a-plan-primitive-names-a-layer-and-an-ink-and-each-plan-output-owns-its-colors-and-weights]]

## Update (2026-12-25): the catch distance is in pixels

A pointer catches an element within 12 px, in place of 150 mm, and a wall anywhere between its faces.
See [[ADR-0324-a-plan-drawing-keeps-each-mark-at-its-true-place-and-size]], rule 8.
