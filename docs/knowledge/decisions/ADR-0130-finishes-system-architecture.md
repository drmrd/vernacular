---
slug: decisions/ADR-0130-finishes-system-architecture
title: 'ADR-0130: Finishes system architecture: one treatment seam for floor, interior wall, and exterior cladding finishes'
type: decision
tags:
  [
    architecture,
    core,
    engine,
    paint,
    finishes,
    surface-ref,
    surface-treatment,
    registries,
    cladding,
    exterior-walls,
    construction-profiles,
    old-house-vocabulary,
  ]
related:
  [
    decisions/ADR-0296-a-cladding-is-a-finish-on-the-outdoor-faces-of-a-wall-with-one-default-for-each-story,
    decisions/ADR-0270-a-pattern-finish-is-drawn-from-a-registry-motif-as-a-repeating-texture,
    decisions/ADR-0056-surface-paint-selection-and-treatments,
    decisions/ADR-0048-paint-color-palette-and-site-metadata,
    decisions/ADR-0067-three-dimensional-painted-preview,
    decisions/ADR-0156-luminance-calibration-convention,
    decisions/ADR-0006-registry-pattern,
    decisions/ADR-0044-mvp-delivery-tracks-and-parallel-resequencing,
    decisions/ADR-0029-schema-registry-migration-framework,
    decisions/ADR-0157-color-accuracy-gate,
    decisions/ADR-0314-a-room-gives-its-walls-one-finish-and-a-gable-wall-and-the-roof-trim-are-parts-of-the-roof-finish,
    decisions/ADR-0326-a-finish-region-is-a-record-with-anchored-parts-that-lies-over-the-finishes-of-a-room-or-of-the-outside-of-a-story,
  ]
sourceFiles:
  [
    docs/specs/2026-06-29-finishes-system.md,
    core/model/paint.ts,
    core/paint/resolve-surface-paint.ts,
    core/paint/paintable-surfaces.ts,
    core/registries/floor-patterns.ts,
    core/registries/finishes.ts,
    core/registries/construction-profiles.ts,
    core/registries/trim-profiles.ts,
    core/scene/exterior-walls.ts,
    core/scene/construction-profile.ts,
    engine/materials/surface-material-provider.ts,
    engine/materials/physical-material-provider.ts,
    editor/plan/room-finish-section.tsx,
    engine/scene-view/framed-scene.ts,
    engine/scene-view/floor-build.ts,
  ]
status: current
updated: 2026-12-29
---

# ADR-0130: Finishes system architecture

## Status

Current. Ratified by the owner on 2026-08-14. Proposed on 2026-06-29, from the finishes epic
(#208) and its children (#377 floor, #378 interior wall, #379 exterior wall types and cladding),
it records the architecture of the finishes system: the seam reuse, the exterior-face addressing
decision, the floor-first sequencing already realized, and the two cross-cutting open questions,
resolved. The full design is in `docs/specs/2026-06-29-finishes-system.md`.

## Context

The model carries geometry but not surface materials. The epic asks for a finishes system in
three slices: floor finishes, interior wall finishes, and exterior wall types and cladding
finishes, kept as project data so they drive both the 2D plan and the 3D model.

The paint foundation this builds on already exists. ADR-0048 shipped the `SurfaceRef`
addressing scheme, the `project.paint` store keyed by `surfaceKey`, and `resolveSurfacePaint`.
ADR-0056 generalized stored paint into a `SurfaceTreatment` discriminated union and reserved
two non-solid variants, `pattern` and `tiled-image`, for material finishes. ADR-0067 rendered
treatments in 3D through a surface-keyed material provider.

The floor slice of this epic has already landed (#377, PR #385). It built the floor-pattern
registry (`core/registries/floor-patterns.ts`) and wired the `pattern` variant end to end:
resolved through `resolveSurfacePaint`, drawn on the 2D floor fill and the 3D floor surface,
and exposed in the floor finish picker. So the foundational material-treatment slice the two
wall children declare a dependency on is delivered, not pending.

Two adjacent tracks supply structure the exterior slice coordinates with. Wall construction
profiles (#365) already exist as registry data (`core/registries/construction-profiles.ts`):
a profile is the layered structural assembly of a wall, framing system plus ordered material
layers from interior face to exterior face. Period trim profiles (#364) exist as registry data
(`core/registries/trim-profiles.ts`); the wall and ceiling feature records of #364 (paneling,
beadboard, coffers, beams, medallions) are not built yet. Exterior walls are already derived
topologically (`core/scene/exterior-walls.ts`), each paired with the unit `outwardNormal`
toward the building outside.

## Decision

### One treatment seam, several registries

A finish is a `SurfaceTreatment` placed on a `SurfaceRef` in `project.paint`. A material
finish is a non-solid variant whose `patternId` (or, later, `assetRef`) names a registry entry
carrying the material parameters and the colors or image the surface is drawn in. Every
surface family reuses the same four parts: a registry of its materials (ADR-0006), a treatment
variant that names a registry entry (`pattern` for drawn materials, `tiled-image` for
photographic ones), the unchanged `resolveSurfacePaint`, and the existing 2D and 3D rendering
plus a picker. The floor slice is the first instance. Interior wall finishes and exterior
cladding are the second and third instances of the same shape on different surfaces and
registries. The store, the key, the resolver, and the schema do not change between instances.
We reuse the paint model; we do not build a parallel finishes mechanism.

The floor color-or-texture feature (#205) and the floor wearing-surface finishes (#377) are
one coherent floor-treatment flow on the `floor` `SurfaceRef`: solid color is the `solid`
variant, a material finish is the `pattern` variant, both on the same surface and store. The
wall slices follow the same rule, so no surface gets two finish mechanisms.

### Exterior-face addressing reuses the existing `wall-face` ref

The `wall-face` `SurfaceRef` already addresses both faces of every wall by geometric `side`
(`left` and `right`), so addressing the outermost exterior face needs no new `SurfaceRef`
variant or member. The gap is semantic: nothing identifies which side of an exterior wall is
the outside or presents it as a cladding target. The decision is to address the exterior face
as the `wall-face` ref whose `side` faces outward, and to derive that side from the existing
`exteriorWalls` derivation (map its `outwardNormal` to the wall's `left` or `right`). Cladding
is then a `SurfaceTreatment` on that ref, stored and resolved like any other finish, with no
change to `SurfaceRef`, `surfaceKey`, the store, or the schema. This is the address-level reuse
posture ADR-0056 took when it added `region`. The store stays keyed by the derivation-independent
geometric side; exterior-ness is recomputed at render and edit time, so a topology edit that
reclassifies a wall does not rewrite stored keys. Interior partitions have a room on both faces,
so they have no exterior face and take no cladding.

This deliberately reads the literal "extend the `wall-face` `SurfaceRef`" framing of #379 as
satisfied by derivation rather than by a new type member, because the type already addresses
both faces. A genuinely new address (a cladding plane offset from the structural face, a rain
screen) is deferred until something needs it.

### The 3D material lookup becomes registry-aware

The 3D material provider resolves a `pattern` treatment's `patternId` against the floor-pattern
registry directly (`engine/materials/paint-material-provider.ts`). To render wall and cladding
patterns, the provider must resolve a `patternId` against the right registry: a single
registry-aware lookup across the floor, interior-wall, and cladding registries (merged with the
existing `mergeRegistries`, or namespaced), or the per-kind `SurfaceTreatmentRegistry` ADR-0056
reserved. The interior-wall slice owns this change, since it is the first to need a non-floor
`pattern`.

### Floor-first sequencing

Floor finishes (#377) are delivered and prove the seam. Interior wall finishes (#378) come
next, reusing the seam on the room-facing `wall-face`, adding the interior-wall-finish
registry, and generalizing the material lookup. Exterior wall types and cladding (#379) follow,
adding exterior-face addressing by derivation, the cladding registry, and brick-bond pattern
data, and coordinating with #365 and #364. The 3D renderings of the remaining old-house
vocabulary (#380) are a separate track gated on #364 and #365, not part of this seam.

### Open question 1: wall covering finish versus paneling feature (#378)

Resolved: distinct representations on different axes that compose. A covering (wallpaper, a
painted or flat surface) is a `SurfaceTreatment` on a `wall-face` ref, with no geometry.
Paneling, beadboard, wainscot, coffers, and beams are modeled features (#364) that carry
profile geometry and stand proud of the wall. They compose by region (a wainscot occupies the
lower band; the upper `region` of the face carries a paper or paint finish) and by surface (a
feature's own faces take finishes, so paneling can be painted or stained). One rule: geometry
lives in features, color and texture live in finishes, and neither is represented twice.

### Open question 2: exterior wall type (#379)

Resolved: a combination split along the structure-versus-surface seam, not a new wall element
type. The structural wall type is the construction profile (#365), which already describes the
framing system and the layered assembly. The visible cladding (stucco, siding, brick veneer,
board and batten) is a registry-backed `SurfaceTreatment` on the exterior `wall-face`; brick
bonds are `pattern` data, and photographic claddings are `tiled-image`. The two combine to
describe both a solid brick bearing wall (a masonry profile with an exposed-brick or stucco
cladding finish) and a framed wall with brick veneer (a framed profile with a brick-bond
cladding finish). Each stores the structural truth and the visible finish once. Walls stay
bare geometry; the construction-profile reference is #365's to add, and the finish lives in the
paint store.

## Alternatives considered

- A new `SurfaceRef` variant or member for the exterior face. Rejected. The `wall-face` ref
  already addresses both geometric faces, so a new address would duplicate a face that is
  already reachable and would split exterior cladding off the store and key that already serve
  it. Derivation from `exteriorWalls` gives the same result without reshaping the model.
- A wall element type that owns "wall type" (mirroring how an opening references an
  `ElementType`). Rejected. It would re-store data the construction profile (structure) and the
  cladding finish (surface) already hold. That makes a third home for the same facts and a
  reconciliation burden between them.
- Modeling wallpaper as a thin paneling-style feature, or modeling paneling as a finish.
  Rejected. Collapsing geometry and surface color onto one axis either gives a covering a false
  thickness or strips a feature of its profile. Keeping them distinct and composable is the
  rule that lets a papered wall above a painted wainscot exist without representing anything
  twice.
- Filing the floor-finishes slice as a new foundational issue. Not done. It is already filed and
  completed (#377, PR #385); filing it again would duplicate a closed issue.
- A standalone `tiled-image` enabler issue. Deferred to the owner. The variant is a shared
  enabler for photographic wallpaper and cladding; the spec recommends building it inside the
  first wall slice that needs it rather than pre-committing a slice boundary.

## Consequences

- The two wall slices are reuse, not redesign: a registry, a treatment variant already typed,
  and the existing store, resolver, 2D and 3D rendering, and pickers. The one genuinely new
  core or engine change is the registry-aware material lookup.
- No schema change for `pattern`-based wall and cladding finishes, because the variant already
  ships. Building `tiled-image` is additive to the union and needs no migration.
- Exterior cladding rides the existing paint store and exterior-wall derivation, so an edit that
  changes which walls are exterior reclassifies cladding targets without rewriting stored keys.
- The finishes system composes with the old-house vocabulary track (#364 features, #365
  profiles, #380 renderings) without absorbing it. Finishes own color and texture; features and
  profiles own geometry and structure.
- This ADR is `current`. The floor slice it describes is already accepted in code, and the
  interior and exterior decisions are ratified as the architecture the wall slices build against.

## References

- `docs/specs/2026-06-29-finishes-system.md`, the full design.
- [[ADR-0056-surface-paint-selection-and-treatments]], the treatment union and the `SurfaceRef`
  address-level seams this reuses.
- [[ADR-0048-paint-color-palette-and-site-metadata]], the paint foundation and the registry of
  finishes.
- [[ADR-0067-three-dimensional-painted-preview]], the 3D material seam this extends to
  registry-aware lookup.
- [[ADR-0006-registry-pattern]], the registry pattern each finish family follows.
- [[ADR-0044-mvp-delivery-tracks-and-parallel-resequencing]], the old-house vocabulary track the
  exterior slice coordinates with.
- [[ADR-0029-schema-registry-migration-framework]], the migration framework no `pattern`-based
  finish needs and the `tiled-image` variant will not need.
- Issues #208 (epic), #377 (floor, done), #378 (interior wall), #379 (exterior cladding), and
  the coordinating #205, #364, #365, #380.

## Update (2026-07-14): the finish registry goes live for solid paints

Slice 3 of the realistic-environmental-lighting epic (#449) makes the finish registry
(`core/registries/finishes.ts`) render-affecting. `PhysicalMaterialProvider` resolves a
solid paint's `finishId` against the registry and renders the surface as a
`MeshPhysicalMaterial` whose roughness, sheen, and specular come from that entry, so a
flat wall and a gloss wall of the same color separate by finish instead of sharing one
default roughness. An unregistered `finishId` falls back to the matte entry, so an
unknown finish inherits real wall-paint parameters rather than three.js's glossy material
defaults.

This is the finish-parameter counterpart to the registry-aware `pattern` lookup this
decision reserved, on a separate axis. A `finishId` on a `solid` treatment drives the
physically based material parameters; a `patternId` on a `pattern` treatment names a drawn
or photographic material. The solid-finish path is delivered here; the merged
`pattern`-registry lookup this decision describes for wall and cladding materials is still
the interior-wall slice's to add. The provider swaps in at the material seam
([[ADR-0067-three-dimensional-painted-preview]]) without touching the geometry builders or
the store, so no schema, model, or migration change rides along, and the appearance is
read under the luminance convention of [[ADR-0156-luminance-calibration-convention]].

This decision is now `current`. The solid-finish slice is now realized in code, as the
floor slice already was, and the interior and exterior wall decisions are ratified as the
architecture the wall slices build against.

## Update (2026-08-14): PaintMaterialProvider is removed

The Decision section above names `engine/materials/paint-material-provider.ts` as the
file that resolves a `pattern` treatment's `patternId` against the floor-pattern
registry. That file is gone: `PaintMaterialProvider` had no production callers once the
prior update wired `PhysicalMaterialProvider` into the live view, and issue #513 tracked
the resulting retire-or-reserve call, which the owner resolved as retirement. The
pattern-resolution behavior described here was shared dispatch even before the removal,
not code specific to `PaintMaterialProvider`; it lives in
`engine/materials/surface-material-provider.ts` and is exercised today through
`PhysicalMaterialProvider`, which the registry-aware `pattern` lookup this decision
reserves for the wall slices will extend.

## Update (2026-11-20): the sheen lobe takes the paint color

The 2026-07-14 update says a solid paint's sheen comes from its finish entry. That held for the
amount of sheen but not its color. three's `MeshPhysicalMaterial` leaves `sheenColor` black, and
the renderer scales the lobe by `sheenColor * sheen`, so the registry's sheen did nothing for any
finish (issue #629). `PhysicalMaterialProvider` now copies the surface's resolved paint color,
the material's `color`, into `sheenColor`. Each surface's sheen follows its own paint, and a later
change to how the color resolves keeps the two in step.

The tint is the paint color and not white. Either tint darkens the base a little for energy
conservation, but a white sheen also adds a gray haze at grazing angles, which washes out the
paint. A sheen in the paint's own color keeps the hue and gives the surface a soft lift near grazing angles. The
colorless gloss of the paint's binder is already carried by the specular lobe
(`specularIntensity`).

`sheenRoughness` is pinned at 1 in the engine (`SHEEN_ROUGHNESS`). That is three's default and
its broadest lobe, the closest to a diffuse haze and the least likely to read as a cloth
highlight. Pinning it means a three upgrade that changes the default cannot move the picture
unnoticed. It stays out of the finish registry until a measured per-finish grazing response
exists.

Finishes with `sheen: 0` (flat, matte, and the matte fallback for an unregistered `finishId`)
render as before. The color-accuracy gate ([[ADR-0157-color-accuracy-gate]]) does not move,
because its swatches are matte.

The finish-contrast state paints the floor semi-gloss, so its gates were re-derived by the
two-probe midpoint method of ADR-0157's 2026-09-06 amendment. In
`e2e/tests/scene-finish-contrast.spec.ts` the shipped reading rose from 0.010278 to 0.023911
and the collapsed probe still reads 0, so `FINISH_CONTRAST_MINIMUM` rose from 0.0051 to 0.0119.
These readings were measured on macOS. The Linux pixel baseline is refreshed on the CI runner
([[ADR-0152-linux-scene-baseline-lane]]). The roughness-only probe (semi-gloss roughness set to
0.9, sheen and specular kept) now reads 0.017105 and passes this gate, because the tinted sheen
alone keeps the floor apart from the wall. The pixel-ratio gate in
`e2e/tests/scene-solar.spec.ts` still catches that probe: re-derived against the new frame, it
stays at threshold 0 with a ratio of 0.304.

## Update, 2026-12-06: image textures on surfaces

ADR-0250 builds the `tiled-image` surface finish. A wall face, floor, or ceiling can now draw a pack texture with world-anchored texture coordinates, with the tile size taken from the pack manifest.

## Update, 2026-12-16: pattern finishes are drawn, and one lookup finds any family

[[ADR-0270-a-pattern-finish-is-drawn-from-a-registry-motif-as-a-repeating-texture]] built the
registry-aware lookup that the section "The 3D material lookup becomes registry-aware" left to the
interior-wall slice. The roof finishes needed a non-floor `pattern` first, so that slice built it.
`builtinSurfacePatterns` merges the floor and roofing registries, and `getEntry` finds a pattern of
either family by id. A pattern entry now carries a `motif`, and the 3D view draws it as a repeating
texture instead of one flat color. The
`scale` of a `pattern` treatment is the motif unit size in millimeters, and no schema revision was
needed.

## Update, 2026-12-24: cladding is stored for the outdoor faces of a wall and for a story

[[ADR-0296-a-cladding-is-a-finish-on-the-outdoor-faces-of-a-wall-with-one-default-for-each-story]]
amends the section "Exterior-face addressing reuses the existing `wall-face` ref". That section
took a wall to be exterior or not as a whole, and it kept `SurfaceRef` and the key unchanged.
Since ADR-0218 one side of a wall can be outside along part of its length, so the whole-side ref
would put a cladding into a room. A wall's own cladding is now stored under the `exterior` region
of the side, and a new `story-exterior` ref holds one cladding for every outdoor face of a story.
An outdoor face draws its own cladding, then the story cladding, then the whole-side entry, so a
project painted before the change looks the same.

What this record said about the rest still holds: cladding is a `SurfaceTreatment` in the paint
store, outside-ness is derived and never stored, the structure is the construction profile, and
there is no wall element type for cladding. The section "Floor-first sequencing" put cladding
after the interior wall finishes. The two no longer depend on each other, because ADR-0270 built
the lookup and the drawing that both were to share.

## Update, 2026-12-25: a band of a wall is a finish region

This record said that a wainscot and the finish above it compose through the upper `region` of
the face.
[[ADR-0326-a-finish-region-is-a-record-with-anchored-parts-that-lies-over-the-finishes-of-a-room-or-of-the-outside-of-a-story]]
gives a part of a wall or a ceiling its own finish through a finish region, a stored record with
anchored parts. The `region` part of a `wall-face` ref keeps `exterior` as its one value. The
rule that geometry lives in features and color and texture live in finishes still holds.

## Update, 2026-12-29: interior wall finishes and areas are built

The interior slice is built.
[[ADR-0314-a-room-gives-its-walls-one-finish-and-a-gable-wall-and-the-roof-trim-are-parts-of-the-roof-finish]]
gives the walls of a room one finish and brings the interior coverings, and the finish regions of the
update above are built as "areas". The two files of the scene build that this record lists have moved from
`bridge/react/` to `engine/scene-view/`.
