---
slug: decisions/ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity
title: 'ADR-0245: Roofs are authored convex bodies, and a porch is one parametric entity'
type: decision
tags: [roofs, porches, chimneys, model, schema, derived-geometry, finishes, public-beta]
related:
  [
    decisions/ADR-0006-registry-pattern,
    decisions/ADR-0034-future-direction-extensibility-seams,
    decisions/ADR-0056-surface-paint-selection-and-treatments,
    decisions/ADR-0062-three-dimensional-floor-slabs-and-ceilings,
    decisions/ADR-0130-finishes-system-architecture,
    decisions/ADR-0178-schema-version-and-revision,
    decisions/ADR-0179-domain-rules-in-command-handlers,
    decisions/ADR-0196-plan-space-daylight-field,
    decisions/ADR-0203-room-records-bind-to-rooms-by-wall-faces-and-an-anchor,
    decisions/ADR-0218-exterior-walls-follow-the-rooms-along-the-wall,
    decisions/ADR-0219-pack-assets-carry-textures,
    decisions/ADR-0222-public-beta-scope-of-stairs-and-the-cutaway,
    decisions/ADR-0237-a-layered-assembly-holds-structure-and-the-finish-stays-a-surface-treatment,
    decisions/ADR-0246-porches-and-chimney-stacks-join-the-public-beta,
  ]
sourceFiles:
  [
    docs/specs/2026-12-04-roofs-and-porches.md,
    docs/specs/2026-06-10-vernacular-floor-plan-format.md,
    core/model/types.ts,
    core/model/paint.ts,
    core/geometry/polygon.ts,
    core/scene/scene-graph-assembly.ts,
    core/scene/exterior-walls.ts,
    core/commands/inverse-capture.ts,
    core/commands/handlers/stair-commands.ts,
    core/roof/roof-rules.ts,
  ]
status: current
updated: 2026-12-12
---

# ADR-0245: Roofs are authored convex bodies, and a porch is one parametric entity

## Status

Accepted. Proposed on 4 December 2026 with the design in `docs/specs/2026-12-04-roofs-and-porches.md`,
and accepted by the owner the same day, who chose authored outlines over a roof bound to the
walls (question 1 in section 17 of the design). The core of slice 1 has landed ahead of the views
(ADR-0255). ADR-0246 records the beta scope that follows.

## Context

The model stops at the top of the wall. ADR-0222 calls the missing roof a placeholder, ADR-0237
leaves roofs for later, and ADR-0196 keeps skylights waiting for them. Issue #86 asks for roofs,
issue #1034 asks for a roof "derived from the top-floor outer wall outline", and issue #79 asks
for covered outdoor rooms such as porches.

The design was checked against a set of roof and porch cases: a cross gable on a hip roof, a
gable whose rectangular outline differs from the canted bay under it, a porch roof on columns, a
wing roof at a lower plate height than the main roof, and chimney stacks through a roof. Three
facts about these cases shape the decision:

- The cross gable is a rectangle in plan, and the bay under it is not. The roof outline and the
  wall outline differ.
- The porch roof stands on columns, so no wall outline exists for it.
- The wing roof and the main roof start at different heights.

Rooms are derived from walls and are never stored. ADR-0203 records how hard it was to bind
stored data to walls that split and merge while the user edits.

## Decision

### A roof is a stored convex outline whose edges have kinds

`Floor.roofs` holds roof bodies. A body has a closed convex outline on the wall plate, a pitch
stored as rise over run, an eave overhang, a rake overhang, and an optional plate height. Each
outline edge has an id and a kind: `eave` (a plane rises from it), `gable` (a wall rises to the
roof), or `abutting` (the roof stops against something taller).

The model stores no roof form. Hip, gable, and shed are sets of edge kinds, and the editor offers
them as buttons.

### Planes, lines, and gable-end walls are derived in `core/`

The surface of one body is the lowest of the planes that rise from its eave edges. Each plane's
face is the footprint clipped by half-planes, so it is convex.

Each body is also a solid: the volume under its surface inside the outline, and the boxed eave
between its level soffit and its surface. A part of one body's plane that lies inside another
body's solid is hidden. Every hidden region is convex. The whole derivation therefore needs two
polygon operations: clip a convex polygon by a half-plane, and subtract one convex polygon from
another. Valleys, a cross gable on a hip roof, a wing roof under a main eave, and a bay roof all
come from this one rule.

A gable-end wall fills the gap along a gable edge between the plate, or a higher roof below it,
and the body's surface. One query, `roofSurfaceHeightAt`, gives the roof height over a plan
point. Chimneys use it now. Attic walls, sloped ceilings, and skylights will use it later.

### The roof does not follow the walls; the editor refits it

An authored outline stays where it is when walls move. "Cover this story" builds bodies from the
floor's outer outline in one command. A notice in the roof inspector reports an edge that has
left its wall, and "Refit to walls" moves it back.

### A porch is one entity with parameters

`Floor.porches` holds porches. A porch has a convex outline whose edges are `attached` or
`open`, a deck drop, and optional supports, railing, steps, and roof. Columns, piers, the beam,
balusters, treads, and the ceiling are derived. The porch roof is a roof body and goes through
the same derivation as every other body.

### A chimney is a floor-spanning rectangle

`Project.chimneys` holds chimney stacks beside `stairs`. A stack has a plan rectangle, a base
floor, and a height above the roof. Its top is derived from `roofSurfaceHeightAt`. It does not
cut the roof or the rooms.

### Finishes stay surface treatments

`SurfaceRef` gains `roof-plane`, `gable-wall`, `roof-trim`, `porch-floor`, `porch-ceiling`,
`porch-roof`, `porch-part`, and `chimney`. A roof plane is addressed by the id of its eave edge,
which is stored, so a paint key never depends on a derived index. A plane with no treatment takes
the treatment of its roof, and a gable-end wall with none takes the treatment of the wall under
it. Removing an entity removes its paint keys in the same command.

Each derived surface carries a frame of two axes in the surface, and the engine writes UVs as
millimeters along those axes divided by the tile size. A roof plane measures up the slope from
the plate line in slope length. A gable-end wall measures world height.

### The schema change is additive

The three fields are optional, so `schemaRevision` goes up and `schemaVersion` stays at 18, with
no migration step (ADR-0178). Each slice bumps the revision when it adds its field. The reserved
name `roof` in the format specification is promoted to `floors[].roofs` by the first slice.

## Alternatives considered

- **Derive the roof from the wall outline** (a straight skeleton of the exterior outline, as
  #1034 words it). The user would draw nothing. It cannot make a cross gable over a flush or
  canted wall, a porch roof, or two plate heights, and the algorithm is much harder to get
  right than the two convex operations. Rejected as the model, and kept as the idea behind
  "Cover this story".
- **Bind each roof edge to a wall id.** The roof would follow wall edits. Walls split and merge
  during editing, which is the identity problem of ADR-0203. Rejected.
- **One roof for each building, or a roof property on the top floor.** Simple to store. It cannot
  hold a wing roof on a lower floor. Rejected.
- **A stored form field** (`hip`, `gable`, `shed`). It repeats what the edge kinds already say
  and cannot describe a roof with one gable end and one hip end. Rejected.
- **Stored roof planes, each drawn by the user** (#1035). The most general model, and the most
  work for the user, with nothing to keep the planes meeting. Left for later as a separate kind.
- **A porch as separate placed parts**: a deck, columns, and a roof, each on its own. Flexible,
  but a change in porch depth would mean moving every part. Rejected for the beta.
- **A porch as a room flagged as covered outdoor space** (`room.coveredOutdoor`). A porch has no
  walls for a room to be derived from. The name stays reserved.
- **A breaking schema version with a migration.** Nothing existing changes, so ADR-0178 calls for
  a revision.

## Consequences

- An L-shaped roof is two bodies. "Cover this story" makes them, and a user who draws by hand has
  to know it.
- A roof can go stale when walls move. The notice and the refit action must be easy to find.
- Three new kinds are wired into the scene assembly, the engine builders, the plan passes, the
  tool lists, and the export. Until element kind descriptors land (#688), that wiring is by hand.
- The plan drawing context gains dashed lines, and the SVG export gains the same.
- A roof hides the rooms in the 3D view from above, so the view needs a "Show roof" state.
- A project with no roof renders as before, and no existing baseline changes.
- Walls keep a flat top. A plate height below the wall height shows walls through the roof until
  wall height profiles exist.

## What stays open

The owner ruled on questions 1, 2, 5, 9, and 10 of section 17 of the design on 4 December 2026.
Attic floors and the mansard and gambrel profiles come after the beta (ADR-0246). Still open,
each with a default in the design: the default for "Show roof", how pitch is shown, eave shading
in the daylight field, porches and area totals, and who checks the preset values.

Two items left this list. ADR-0254 settles how a chimney stack is derived across floors: its
bottom, its height rule, the no-roof rule, and what happens when a floor is removed. The room area
a stack takes is tracked as public-beta issue #1311.

Dormers, skylights, attic rooms, mansard and gambrel profiles, a pitch for each edge, layered
roof assemblies, and porch detail beyond round and square columns are not decided here. Section
16 of the design says how each attaches to this model.

## References

- `docs/specs/2026-12-04-roofs-and-porches.md`: the design.
- `docs/specs/2026-06-10-vernacular-floor-plan-format.md`, sections 6.4 and 6.5: the preservation
  rule and the reserved names.
- `docs/specs/2026-06-29-finishes-system.md`: one treatment model with a registry for each
  surface family.
- [[ADR-0178-schema-version-and-revision]]
- [[ADR-0203-room-records-bind-to-rooms-by-wall-faces-and-an-anchor]]
- [[ADR-0222-public-beta-scope-of-stairs-and-the-cutaway]]
- [[ADR-0237-a-layered-assembly-holds-structure-and-the-finish-stays-a-surface-treatment]]
- [[ADR-0246-porches-and-chimney-stacks-join-the-public-beta]]
- Issues #86, #1034, #1035, #79, #790, #688, #689, #1275, #1278, #1279.

## Update, 2026-12-06: the format specification states the roof rules

The decision is unchanged. The Roof entry in section 4.1 of the format specification now lists
the rules that `checkedRoof` (`core/roof/roof-rules.ts`) enforces beyond the schema, because a
published revision cannot tighten its schema later and the prose is the only place a file author
can find them. It also states what a reader does with a roof that breaks them: the Document opens,
the roof is kept and written back as it is, and it gives no geometry and no roof surface height. A
clockwise outline is read as its counterclockwise form. Section 4.2 now says that a roof id is
unique in the whole Document, not only within its floor. `Floor.roofs` is revision 3 of schema
version 18 (ADR-0178), and sections 2 and 5 of the roofs design now name that revision. Section
4.4 of the roofs design now lists the same roof rules and points to the format specification.

## Update, 2026-12-06: the chimney items leave the open list

The decision is unchanged. ADR-0254 settles the chimney stack derivation across floors, and issue #1311 tracks the room area a stack takes. "What stays open" now points to both.

## Update, 2026-12-12: eave box ends

The decision is unchanged. The derived roof output gains `eaveEnds` (`RoofEaveEnd` in
`core/roof/roof-eaves.ts`). A boxed eave now closes with an `end` face where it meets a rake, and a
projecting rake adds a `return` face under it. A flush rake adds no return. Section 6.6 of the
roofs design lists the new output, and section 6.6 also now names the 3D builders that read the roof
node.
