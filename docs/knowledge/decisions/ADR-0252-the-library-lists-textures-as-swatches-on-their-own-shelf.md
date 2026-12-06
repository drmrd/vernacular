---
slug: decisions/ADR-0252-the-library-lists-textures-as-swatches-on-their-own-shelf
title: 'ADR-0252: The library lists textures as swatches on a shelf of their own'
type: decision
tags: [architecture, library, assets, textures, paint, editor, accessibility, bridge]
related:
  [
    decisions/ADR-0007-content-addressed-assets,
    decisions/ADR-0093-in-app-asset-library,
    decisions/ADR-0130-finishes-system-architecture,
    decisions/ADR-0219-pack-assets-carry-textures,
    decisions/ADR-0229-one-library-over-a-shared-hash-addressed-asset-store,
    decisions/ADR-0230-vernacular-is-free-software-and-stays-free,
    decisions/ADR-0234-assets-are-classified-by-domain-and-tier-and-references-point-down,
    decisions/ADR-0236-asset-contracts-are-optional-manifest-fields-in-millimeters,
    decisions/ADR-0250-tiled-image-finishes-and-world-anchored-texture-coordinates,
  ]
sourceFiles:
  [
    docs/plans/2026-12-05-texture-swatches-in-the-library.md,
    storage/assets/asset-source.ts,
    storage/assets/pack-source.ts,
    session/assets/asset-service.ts,
    bridge/react/use-texture-listing.ts,
    editor/library/library-launcher.tsx,
    editor/library/library-launcher-panel.tsx,
    editor/library/texture-shelf.tsx,
    editor/library/texture-swatch.tsx,
    editor/library/use-swatch-image.ts,
    editor/library/rasterize-swatch.ts,
    editor/library/use-in-view.ts,
    editor/library/use-texture-apply.ts,
    editor/paint/texture-choice.ts,
  ]
status: current
updated: 2026-12-06
---

# ADR-0252: The library lists textures as swatches on a shelf of their own

## Status

Current, 2026-12-06. The three open questions of the plan
(`docs/plans/2026-12-05-texture-swatches-in-the-library.md`) are settled with the option the plan
recommends, and the branch builds those answers. The owner accepted them. A different ruling on one
of them changes only that item.

## Context

ADR-0219 let a pack carry texture assets and left open whether the library shows them once finishes
can use them. Until then the library hid them. ADR-0250 built the `tiled-image` finish, so a wall
face, a floor, or a ceiling can now draw a pack texture, and the finish controls list the installed
textures by name. A user who wants a texture still has to know which surface control to open. The
library, where users already look for things to use, shows none of them.

Issue #1277 asks for textures to appear in the library as swatches that show the name, the tile
size, and a picture, and for a swatch to apply its texture to the selected wall face, floor, or
ceiling. It must work from the keyboard, with accessible names.

## Decision

**Textures get a shelf, and the library gets one rail button.** The rail button that read
"Furniture" now reads "Library". The open panel starts with a "Shelf" switch with two options,
Furniture and Textures. The two shelves share the filter controls, and choosing the active era or style again
clears it on both. The launcher remembers the chosen shelf
and one search and filter state for each shelf, so all three survive closing and opening the
library. A texture never becomes a placeable library item: the registry's `list()` still returns
models only, and a texture is listed through its own `textures()` call.

**A swatch row carries what the swatch shows.** A listed texture carries its name, categories,
tile size, eras, styles, license, attribution, media type, and a thumbnail reference. The thumbnail
reference is present only when the manifest entry declares a thumbnail. A swatch shows the name, the
tile size in the project's units, and a line with the license and the attribution.

**The swatch image falls back in a fixed order.** The editor shows the declared thumbnail when
there is one. Otherwise it decodes the texture itself down to at most 128 pixels on its longer
edge. If neither decodes, it shows a neutral block. A swatch never shows an image that did not
decode, and a failing read or decode degrades to the next step and never to an error. The asset
service gained a `thumbnail` read for this, so the editor shows pack thumbnails without importing
anything from `storage/`. The swatch reports which step produced its image, which the end-to-end
test reads.

**Images load as they scroll into view.** A swatch asks for its image once its cell first enters
the viewport. Where the browser cannot observe visibility, it asks at once. A pack with many
textures and no thumbnails therefore costs one texture read per swatch that scrolls into view, and
not one per texture in the pack.

**Choosing a swatch assigns a `tiled-image` finish to the active surface in one command.** The
command keeps the surface's present tint and, when the surface already has an image, its rotation.
It does nothing when the surface already carries that texture, so choosing the same swatch twice
adds no undo step. It dispatches nothing when no surface is selected. Here "selected" means the active face, floor,
or ceiling of the one selected wall or room that still exists. With nothing selected, several
things selected, or the selected wall or room deleted, applying does nothing. One undo restores the
earlier finish. Choosing a swatch does not arm furniture and does not change the active tool. A
swatch whose texture is on the active surface reports itself as pressed.

**The closed library reads no pack.** The launcher takes the Textures shelf as one render function
and calls it only while the library is open on that shelf. The listing, the pack requests, and the
read of the surface selection start then, and not before. The plan sketched the launcher taking
the shelf's props. The render function replaced that so that a closed library stays as cheap as it
was before this change.

**The answers to the three open decisions.**

1. **One library, not a second rail button.** The asset taxonomy of ADR-0234 brings more kinds than
   two, and one library with shelves holds them without a rail button for each kind. The cost is
   that the button name changes, so the tests and end-to-end specs that clicked "Furniture" now
   click "Library", and one launcher story baseline moves.
2. **With no surface selected, the swatches stay visible and readable but cannot be chosen.** Each
   is marked `aria-disabled`, a line above the grid says "Select a wall, a floor, or a ceiling to
   apply a texture.", and nothing is dispatched. Arming a swatch for the next selected surface would
   need a new armed state that competes with the armed furniture item. If it is wanted, it is a new
   issue.
3. **One flat grid sorted by name.** A production build has one pack with textures, so a heading
   for each pack would add a line and no information. Ties break by pack scope. Revisit when a
   second listed pack carries textures.

## Alternatives considered

- **Textures as library items with a new kind.** Every consumer of `list()` would need a filter,
  and a texture has no footprint, height, or placement.
- **A thumbnail required for every texture.** That changes a format rule that ADR-0219 settled, to
  save a decode that costs little at 128 pixels.
- **A second rail button for textures.** Decision 1 above gives the reason.
- **Reading packs from the closed launcher so the shelf opens at once.** It spends requests on
  every session that never opens the Textures shelf.

## Consequences

- The optional thumbnail that the pack tool accepts for a texture now has a reader.
- The furniture panel and the texture shelf share one set of search and filter controls, so the two
  shelves filter the same way.
- The finish controls and the swatches assign the same kind of finish through the same command
  builder, so a texture picked in either place is the same stored finish.
- A pack that fails to list is skipped with a warning, as in the furniture list, so the shelf then
  shows the empty state. The "Textures could not be loaded" state covers only a texture service
  that rejects.
- The closed library does no new work. The Textures shelf costs requests only after the user opens
  it.

## What stays open

- Importing an image as a texture (tracked in #1307). It needs its own decisions, such as where the tile size comes
  from and which size limits of ADR-0219 apply to a user's file.
- A material that groups several images (tracked in #1131).
- The check of missing assets on import (tracked in #1310).
- Reuse of the swatch image by the texture picker in the finish controls (tracked in #1309).
- Arming a swatch for the next selected surface (tracked in #1308).

## References

- Plan: `docs/plans/2026-12-05-texture-swatches-in-the-library.md`. Issue #1277.
- ADR-0093 (the in-app library), ADR-0219 (textures in packs), ADR-0250 (the `tiled-image` finish),
  ADR-0130 (the finishes system), ADR-0234 (asset kinds and tiers), ADR-0236 (optional manifest
  fields), ADR-0007 (content-addressed assets).
