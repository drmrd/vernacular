---
slug: decisions/ADR-0250-tiled-image-finishes-and-world-anchored-texture-coordinates
title: 'ADR-0250: Tiled-image finishes draw pack textures with world-anchored texture coordinates'
type: decision
tags: [architecture, paint, textures, schema, engine, bridge, assets, cache, formats]
related:
  [
    decisions/ADR-0270-a-pattern-finish-is-drawn-from-a-registry-motif-as-a-repeating-texture,
    decisions/ADR-0007-content-addressed-assets,
    decisions/ADR-0056-surface-paint-selection-and-treatments,
    decisions/ADR-0130-finishes-system-architecture,
    decisions/ADR-0178-schema-version-and-revision,
    decisions/ADR-0190-strict-check-refuses-and-two-classes-of-repair,
    decisions/ADR-0219-pack-assets-carry-textures,
    decisions/ADR-0226-a-replaced-scene-build-frees-what-it-owns-once-it-is-no-longer-drawn,
    decisions/ADR-0238-a-texture-cache-lives-for-one-effect-run-of-one-view,
    decisions/ADR-0249-development-aids-load-only-in-a-development-build,
    decisions/ADR-0295-the-floor-structure-of-a-story-reaches-down-to-the-wall-tops-of-the-story-below,
  ]
sourceFiles:
  [
    docs/plans/2026-12-05-image-textures.md,
    core/model/paint.ts,
    core/model/factories.ts,
    core/scene/surface-uv.ts,
    core/scene/surface-roles.ts,
    engine/scene/surface-uvs.ts,
    engine/materials/surface-image.ts,
    engine/materials/surface-material-provider.ts,
    bridge/react/surface-images.ts,
    bridge/react/use-surface-textures.ts,
    bridge/react/texture-cache.ts,
    bridge/react/texture-decode-store.ts,
    engine/scene-view/floor-build.ts,
    storage/project-files/referenced-assets.ts,
    editor/paint/texture-picker.tsx,
    app/harness-paint.ts,
    schema/18/revision-2/vernacular.schema.json,
    e2e/tests/scene-image-textures.spec.ts,
    e2e/tests/journeys/image-texture-finish.spec.ts,
  ]
status: current
updated: 2026-12-24
---

# ADR-0250: Tiled-image finishes draw pack textures with world-anchored texture coordinates

## Status

Current. Built for #1272. It replaces the shape that ADR-0056 reserved for the `tiled-image`
treatment, amends the cache rule of ADR-0238, and fulfills what ADR-0130 and ADR-0219 left for a
later change.

## Context

ADR-0219 let a pack carry a texture, and the ground plane draws one. A wall face, a floor, and a
ceiling could only be a solid color or a drawn pattern. ADR-0056 reserved a third treatment,
`tiled-image`, with the fields `assetRef`, `repeatMm`, and `rotationDeg`, and nothing built it.

Three things were open. What the stored treatment looks like, now that textures carry their own
tile size. Which texture coordinate each point of each surface gets, so that brick courses stay
level and continuous around a corner and from one story to the next. And how one 3D view loads and
frees many textures, where ADR-0238 describes one texture for the ground.

## Decision

### The treatment is `{ kind: 'tiled-image', texture, rotation, tint }`

```
{ kind: 'tiled-image'; texture: AssetReference; rotation: number; tint: Color }
```

`texture` is the content-addressed reference of ADR-0007. `rotation` is in degrees, and the picker
offers 0 and 90. `tint` is the color a surface shows when it has no image to draw.
`tiledImageTreatment(texture, { tint, rotation? })` builds one, with a rotation of 0 by default.
`surfaceTint(treatment)` gives the color a surface shows without an image: the solid color, the
first color of a pattern, the tint, or a neutral color for a surface with no treatment.
`surfaceTintHex` returns the tint's hex for this variant, so the 2D plan draws the tint with no
further change.

This differs from the shape ADR-0056 reserved in two ways.

- The tile size has one source: the `tileSize` in the pack manifest (ADR-0219), in millimeters.
  The reserved `repeatMm` would have stored a second copy in the project that could disagree with
  the manifest, and two packs that ship one image at different tile sizes would need two
  documents. The document stores no size.
- The tint is the fallback color, so a surface whose texture is loading, missing from every
  installed pack, or undecodable draws a flat color and keeps its place in the 2D plan. The
  reserved shape had no such color.

The field names follow the rest of the document: `texture` for an asset reference, `rotation` in
degrees as on a placed model, and `tint` as a color.

### The schema revision and an earlier build

The new variant raises `CURRENT_SCHEMA_REVISION` from 1 to 2 and leaves `CURRENT_SCHEMA_VERSION`
at 18 (ADR-0178). There is no migration step. The published schema is
`schema/18/revision-2/vernacular.schema.json`. A test pins that it differs from revision 1 only by
the added variant, whose keys are exactly `kind`, `texture`, `rotation`, and `tint`, with no
others allowed.

A document saved before the change, at revision 0 or 1, opens with the same content. A document
that holds a `tiled-image` finish is written at revision 2.

An earlier build, at revision 1, treats a revision 2 file as one a newer build wrote and checks it
tolerantly. That tolerance drops only the errors about unknown keys. A `tiled-image` entry is not
one of the two variants that build knows, so every variant fails on `kind` and the check reports
faults. The file does not open, and it is not repaired: the repairs of ADR-0190 apply only to a
document that does not come from a higher revision. The stored file is left as it is. Its backups
and recovery copies stay listed. The reader that lists a file's assets without checking it now
includes the texture of every finish (`collectFinishHashes` in `core/format/best-effort-read.ts`),
so the unchecked export of such a file still carries the texture bytes. The revision-1 and
revision-2 difference is pinned in `core/format/codec/encode-document-tiled-image.test.ts`, and the
reader change is in `core/format/best-effort-read.ts` and its test. Someone who saves a project with
an image finish and then opens it in an older build sees a refusal that reads "A part of the
project breaks the format rules." It does not say the file came from a newer version. Nothing is dropped
from the file, and the build does not show a flat-colored fallback in its place.

`collectReferencedAssets` in `storage/project-files` counts the texture of each finish as a
referenced asset, so the project facts, the export bundle, and the delete flow treat it like a
furniture model.

### Texture coordinates are anchored in the world

Each surface defines two coordinates in millimeters. `a` runs along the image width and `b`
toward the top of the image. World units are millimeters, and `planToWorld` maps a plan point
`(x, y)` at height `h` to `(x, h, -y)`.

| Surface                                | `a`                    | `b`                            |
| -------------------------------------- | ---------------------- | ------------------------------ |
| Wall face with plan outward normal `n` | `x * (-n.y) + y * n.x` | floor elevation + height on it |
| Floor (seen from above)                | `x`                    | `-y`                           |
| Ceiling (seen from below)              | `-x`                   | `-y`                           |

With rotation `r` degrees and a tile of `w` by `h` millimeters:

```
a' =  a * cos(r) + b * sin(r)
b' = -a * sin(r) + b * cos(r)
u  =  a' / w
v  = -b' / h
```

`wallFaceUv` and `planSurfaceUv` in `core/scene/surface-uv.ts` implement this. Three rules follow
from it.

- **The image is never mirrored or turned over.** On a wall face `a` grows to the right of a
  viewer who faces the face, and the top of the image points up. The rotation turns the image
  counter-clockwise for that viewer. On a floor, the image's top points toward decreasing plan
  `y`, which is the mapping the ground plane has always used. A decoded texture has `flipY` false,
  so `v` grows down the image, and that is why `v` is the negative of `b'`.
- **The ceiling mirrors the first axis.** A ceiling is seen from below, so `a` is `-x`. Without
  the mirror, the same image would read backward overhead.
- **The anchor is the plan origin and the world datum, never a wall's own start.** `a` is
  measured from the plan origin along the face, so two collinear faces share it whatever
  direction each wall was drawn in. `b` is the floor elevation plus the height on the wall, so
  courses line up across walls and across stories. A door of 2100 millimeters spans three and a
  half tiles of a 600 millimeter tile, and a short wall shows no stretch.

The engine bakes the result into a `uv` attribute when a floor is built (`wallFaceUvs` and
`planSurfaceUvs` in `engine/scene/surface-uvs.ts`). A decoded texture is shared by every surface
that uses it and carries no transform of its own. A floor with no image gets no `uv` attribute
and keeps today's geometry.

The surfaces that take an image are the two long faces of a wall, the floor top of a story, and
the ceiling of a story. A wall end cap, a corner fill, a door or window reveal, a slab side, a
door leaf, glass, furniture, and a roof keep their present material. The far baseline of the
exterior scene shows no visible strip at a corner, a wall end, or a door reveal, so no issue tracks
them.

### The engine takes ready images by surface key

The engine never sees a treatment kind. It receives `SurfaceImages`, a record keyed by
`surfaceKey(ref)` whose entries hold a decoded texture, its tile size, and a rotation, and only
for images that are ready (`engine/materials/surface-image.ts`). A surface with an entry draws
the texture as the color map over a white base, with the matte finish parameters of a painted
surface. A surface with no entry takes no texture. For a `tiled-image` treatment that means it
draws its tint with the matte finish, both while the image loads and when it is unavailable. The
material provider also reports each surface's tile size, rotation, and floor elevation as its
`placement`, which the builders turn into coordinates.

The bridge decides which surfaces have images. `paintAssignments` takes one assignment from each
`tiled-image` treatment in the document, and the ready subset goes to the engine. Because the
engine knows keys and not kinds, a source other than the document can supply images with no engine
change, and that is how the interim path below works.

A floor is rebuilt when its set of ready images changes, as when its paint changes. The new
provider is built with the images and the floor's elevation, and the old one retires through the
path of ADR-0226, so its materials are freed after the last frame that drew them.

### The cache rule of ADR-0238 changes for many references

ADR-0238 builds one cache per effect run for one reference. A view with many surfaces needs a
different rule, and `useSurfaceTextures` in `bridge/react/use-surface-textures.ts` follows it.

- One cache lives for each view and source, and it serves any number of references. The effect
  that builds the cache depends on the source alone.
- A new reference is requested from the existing cache. A change of paint decodes only what is
  new, and a texture that is already drawn is never dropped by it.
- Two references to one image in one color space share one decode, and a texture is freed only
  when no reference holds the decode (`TextureDecodeStore`).
- A reference that no surface names any more is released through the `retire` function, so the
  scene that replaces it is attached before the texture is freed. A texture that another surface
  still names stays open. Without a `retire` function the release is immediate.
- Cleanup frees the whole cache through `retire` when a function is given, and at once otherwise.
  The unmount path runs a microtask after the cleanup, and a remount cancels it.

An earlier design of this work held every texture until the view unmounted. The built rule
releases a texture that nothing names, because the decode store counts holders. That keeps a long
editing session from collecting textures that nothing draws.

The tests are `bridge/react/use-surface-textures.test.tsx` and
`bridge/react/use-framed-scene-surface-texture-release.test.tsx`. The second pins that a replaced
texture stays open until the new scene is attached, closes after it, and closes a microtask
after unmount.

### The development-only interim path stays until #1294

A marked path ahead of the saved treatment let a texture be tried on a role's surfaces from the
address, with `?surfaceTextures=<role>:<asset reference>,...`. It runs only in a development
build (ADR-0249), saves nothing, and dispatches no command. A finish in the document wins over it
for the same surface, and the scene harness reads the same entry grammar for its own paint.

The treatment is now saved, and the picker chooses it, so the condition for removing the
parameter is met. Removing the parameter is tracked in #1294. Until then it stays, gated as before.

### The choice is a command

The finish controls offer an image texture for a wall face, a floor, and a ceiling. Choosing a
texture dispatches `assignSurfaceTreatment` with a `tiled-image` treatment whose tint is the
surface's present color. Choosing "No image" returns the surface to a solid finish of that tint.
Each choice is one command and one undo step. A texture the installed packs no longer hold shows
as an unavailable image and draws the tint.

Choosing a color on a surface that has an image finish keeps the texture and its rotation and
makes the color the tint, again as one command and one undo step. While the image is drawn, the
tint does not show in 3D, so that choice changes only the 2D plan and the swatch in the paint
panel. The 2D plan draws a band for every finished wall face, whether solid, pattern, or image, in
`surfaceTintHex(treatment)`, and the paint panel lists each such surface in that same color.

## Consequences

- A document can hold an image finish, and it survives a save, a reload, and an undo.
- The mapping needs no stored size and no per-wall anchor, so a wall that is redrawn in the other
  direction, or moved along its line, keeps its courses in line with its neighbors.
- A saved image finish is refused by a build before revision 2, with the file untouched.
- The engine reads images by surface key and never a finish kind, so another source of images
  needs no engine change. The interim path is the first such source.

## What stays open

- Surfaces this work does not texture: wall end caps, corner fills, reveals, slab sides, door
  leaves, glass, furniture, and roofs. The gable-end walls of the roof work (#1034) will use the
  same height anchor, so their courses will line up with the wall below.
- A finish for one room. A floor and a ceiling are one surface for each story, so an image
  covers all of a story's floor. Per-room finishes are #1276.
- Texture swatches in the library. The asset service lists textures, and the picker names them,
  but the library shows models only. Swatches are #1277.
- Surface maps other than color: roughness, normal, and the like. A texture is a color map only.
- A tile offset. A pattern starts at the plan origin and the world datum, and nothing shifts it.
- Removal of the interim path (#1294).

## Alternatives considered

- Keeping `assetRef`, `repeatMm`, and `rotationDeg`. Rejected for the two reasons above.
- Anchoring each wall's coordinates at its start. A wall drawn in the other direction, or the next
  wall along the same line, would restart the pattern. World anchoring costs one dot product.
- Writing the coordinates in a shader from a surface's world position. That would need a custom
  material for every surface and would split the mapping across `core/` and the shaders. A baked
  `uv` attribute keeps the formula in one pure, tested place.
- A texture cache for the whole application. ADR-0238 considered and deferred it, and this change
  does not need it: one cache for each view with counted holders is enough.

## Update, 2026-12-14: the interim path is removed

#1294 removed the `surfaceTextures` parameter, so the section on the development-only interim path describes what existed until then. The scene harness is now the only reader of that grammar. The surface texture roles now come from one constant in `core/`, `SURFACE_TEXTURE_ROLES`.

The rebuild rule above now holds. A floor rebuilds only when the ready images its own surfaces use change. The owner of a surface is part of the image key, through `surfaceKeyOwnerId` in `core/`, and `sameSurfaceImages` in `engine/materials/surface-image.ts` compares two sets without regard to order. An image that turns ready on another floor leaves this floor alone.

## Update, 2026-12-16: roofs now draw pattern finishes

The list under "What stays open" says this work does not texture roofs. That holds for image
textures: a `tiled-image` finish on a roof still waits. A roof plane does draw a `pattern` finish
now, as a repeating texture from a registry motif
([[ADR-0270-a-pattern-finish-is-drawn-from-a-registry-motif-as-a-repeating-texture]]). The line that
`surfaceTint` gives the first color of a pattern is still true. It is the color of the 2D plan and
the 3D fallback for a pattern that cannot be drawn. A pattern that can be drawn no longer shows as
that flat color in 3D.

## Update, 2026-12-24: the band between two stories takes the image of the wall above

Over a story below, the sides of an upper floor slab along the room's outline are now the foot of the
walls above. Each part under a wall face draws that face's finish, an image or a pattern included,
with texture coordinates from the same world anchor. The statements above that a slab side takes no
image now hold only for the lowest slab, for the sides that a chimney cut adds, and for the parts of
the band under no wall face
([[ADR-0295-the-floor-structure-of-a-story-reaches-down-to-the-wall-tops-of-the-story-below]]).

The rule for a rebuild above now has one more case. A floor whose elevation changes is rebuilt whole
and gets a new material provider, as when its paint or its ready images change. The provider holds the
elevation that anchors the coordinates, so a kept provider left the image on a moved floor at its old
height and broke the line of the courses across stories
([[ADR-0295-the-floor-structure-of-a-story-reaches-down-to-the-wall-tops-of-the-story-below]], decision 18).
