---
slug: decisions/ADR-0246-porches-and-chimney-stacks-join-the-public-beta
title: 'ADR-0246: Roofs, porches, and chimney stacks join the public beta, and attic floors, mansard, and gambrel move to 1.0'
type: decision
tags: [roofs, porches, chimneys, attics, finishes, textures, public-beta, scope]
related:
  [
    decisions/ADR-0178-schema-version-and-revision,
    decisions/ADR-0222-public-beta-scope-of-stairs-and-the-cutaway,
    decisions/ADR-0223-trim-wall-features-and-ceiling-features-in-the-public-beta,
    decisions/ADR-0229-one-library-over-a-shared-hash-addressed-asset-store,
    decisions/ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity,
  ]
sourceFiles:
  [
    docs/specs/2026-06-01-vernacular-design.md,
    docs/specs/2026-12-04-roofs-and-porches.md,
    docs/delivery-strategy.md,
    docs/plans/2026-06-27-public-beta-dependency-waves.md,
  ]
status: current
updated: 2026-12-04
---

# ADR-0246: Roofs, porches, and chimney stacks join the public beta, and attic floors, mansard, and gambrel move to 1.0

## Status

Current. The project owner decided this scope change on 2026-12-04, one issue at a time. No
build work has started. This record amends the public beta deliverables and acceptance lines of
the design specification, section "Phase 5: Multi-floor + stairs", and each changed line cites
this record.

## Context

Phase 5 of the design specification is the public beta. Its deliverables name no roof, porch,
or chimney. On GitHub the picture was mixed:

- #1034, in the public beta, asked for a roof derived from the outer wall outline in five forms
  (gable, hip, shed, mansard, and gambrel), and for attic floors with knee walls and sloped
  ceilings. It left chimneys to 1.0.
- #79, covered outdoor rooms such as porches, sat in 1.0.
- No issue covered a chimney stack.

The roof design (`docs/specs/2026-12-04-roofs-and-porches.md`, ADR-0245) splits the work into
three slices: a roof over one story; the porch; and cross gables, wing roofs, and chimneys. The
owner accepted its model, in which the user authors convex roof outlines and the editor offers
"Cover this story" and "Refit to walls", over a roof derived from the walls.

Checking the beta against the kind of house the audience owns showed more gaps, all in the
model and the 3D view:

- A wall, floor, or ceiling cannot show an image texture. A treatment is a solid color or a
  pattern tint (`core/model/paint.ts:16-24`), and the surface meshes carry no UVs.
- The library lists models only, so a texture asset in a pack never shows.
- A floor or ceiling finish applies to a whole story, though #205 asked for one room at a time.
- No command or control raises a placed model above its floor, and a model only fits its box
  uniformly.
- In development, the app reads only the bundled starter pack, and furniture models do not load
  under `pnpm dev` (#1151).

## Decision

### Roofs in the beta follow the authored-outline model

Roofs are built as ADR-0245 describes. #1034 carries slice 1 (a roof over one story: hip, gable,
and shed forms, gable-end walls, pitch and overhangs, the plan roof lines, and the roof finishes)
and the roof parts of slice 3 (cross gables with valleys, lower roofs over one-story wings, and
the roof over a canted bay).

### Porches join the beta

#79 moves from 1.0 to the public beta. Slice 2 of the design carries it: one porch entity with a
deck, columns, piers, a beam, a railing, steps, a roof, and a ceiling. A porch has its own name
and area and stays out of the floor area.

### Chimney stacks join the beta

#1275 is a new public beta issue for chimney stacks: a floor-spanning rectangle whose top is
derived from the roof height over it, drawn in the plan and in 3D, and taking finishes. #1034 had
left chimneys to 1.0.

### Attic floors, mansard, and gambrel move to 1.0

Attic floors, knee walls, and sloped ceilings move from #1034 to #1278 in 1.0. They need a height
profile for each wall and a room ceiling that reads the roof height, and both change walls and
rooms well beyond the roof. Mansard and gambrel roofs move to #1279 in 1.0. Each adds a second
plane to an eave, which is easier to build once the one-plane bodies are proven.

### The core work starts now, and the view wiring waits

The core model and derivation of each slice start now. The wiring in the 3D view and the editor
waits for the element kind descriptors (#688) and the scene view object (#689), so a new kind is
not wired by hand and then wired again. Slice 1 comes before slices 2 and 3.

### Supporting work joins the beta milestone

These issues join the public beta milestone so that the roofs, porches, and walls can show what
they are made of. They change the delivery plan, not the design specification:

- #1272: a `tiled-image` finish for wall, floor, and ceiling surfaces, with world-space UVs in
  millimeters, so brick courses run level and continuous across walls and gable ends. It
  includes a development-only interim path that is off by default.
- #1277: texture assets listed in the library as swatches. It needs #1272.
- #1276: a floor and ceiling finish for one room.
- #1274: an elevation command and field for placed models, and a fit mode that stretches a model
  to its box on each axis.
- #1273: a development-only list of extra packs. Distributing packs to users stays on its own
  schedule (`docs/specs/2026-11-21-asset-pack-distribution.md`, ADR-0229).
- #1151: furniture models that load under `pnpm dev`. It moves from 1.0.

The roof finishes of slice 1 and the porch and chimney finishes come after #1272, so that each
new surface takes an image texture from the start.

## The design specification after this record

The Phase 5 lines change as follows. Each cites ADR-0246.

- A new deliverable: roofs over a story from authored convex outlines, in hip, gable, and shed
  forms, with gable-end walls, cross gables, and lower roofs over wings (ADR-0245, #1034).
- A new deliverable: a porch entity with its deck, supports, railing, steps, roof, and ceiling
  (#79).
- A new deliverable: chimney stacks that span floors (#1275).
- A new line: attic floors with knee walls and sloped ceilings, and mansard and gambrel roofs,
  come after the beta (#1278, #1279).
- The acceptance line for the 4-story old house now says that the attic is drawn as a flat floor
  in the beta, and two acceptance lines are added for a roofed house with a porch and chimneys.

## Open points

Six questions of the roof design stay open, each with a default the build follows until the
owner rules (section 17.2 of the design): the default for "Show roof", how pitch is shown,
chimneys and room area, eave shading in the daylight field, porches and area totals, and the
check of the preset values against period sources.

## Consequences

- The beta grows by two new kinds, the porch and the chimney stack, besides the roof. Their view
  wiring is gated on #688 and #689, so those two epics now hold back more of the beta.
- A beta attic is a flat floor with full-height walls. A user drawing an attic sees the roof over
  it but no knee walls until #1278.
- A house with a mansard or gambrel roof cannot be roofed in the beta.
- The delivery strategy said finishes belong to 1.0, while the finishes issues sat in the public
  beta. It now puts image textures and per-room finishes in the beta and leaves the paint tool,
  the palettes, and the rest of the finishes in 1.0.
- Each new stored field is optional, so every slice raises the schema revision and needs no
  migration (ADR-0178).

## Alternatives considered

- **Roofs in the beta, porches in 1.0.** The beta would be smaller. But #79 found porches on most of the
  plans it surveyed, and the front of such a house looks wrong without one. The porch roof reuses
  the roof derivation, so the added cost is the porch parts.
- **Attic floors as a fourth beta slice.** Kept as #1034 first described it. It needs wall height
  profiles and a sloped room ceiling, which reach into walls, rooms, trim, and the stair well
  rule of ADR-0222. It moves to 1.0 as #1278.
- **Mansard and gambrel in the beta.** Both are common on old houses. A second plane on an eave
  changes the face formula, and the one-plane bodies should be proven first. They move to 1.0 as #1279.
- **Chimneys in 1.0, as #1034 had them.** A stack is a rectangle and one height query against
  the roof, and an old roof looks bare without one. Chimneys stay in the beta.
- **Wire the views by hand now.** This puts a roof on screen sooner, but the wiring would be
  redone when the descriptors land. Rejected for the beta.

## References

- Design specification `docs/specs/2026-06-01-vernacular-design.md`, section "Phase 5:
  Multi-floor + stairs".
- Roof design `docs/specs/2026-12-04-roofs-and-porches.md`, sections 14 and 17.
- `docs/delivery-strategy.md`, "Milestone composition".
- Issues #1034, #79, #1275, #1278, #1279, #1272, #1277, #1276, #1274, #1273, #1151, #688, #689.
- ADR-0245 (the roof and porch model), ADR-0222 and ADR-0223 (earlier beta scope records),
  ADR-0178 (optional stored fields), and ADR-0229 (the shared asset store).
