# Texture Swatches In The Library Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development
> (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use
> checkbox (`- [ ]`) syntax for tracking. Each cycle is one red-green-blue round: the
> `test-author` writes the failing test (RED), the `implementer` makes it pass (GREEN), and
> `/clean-code-review` plus `/refactor` close it (BLUE, with a `refactor:` commit even when empty).
> After each GREEN the main thread runs `pnpm green:proof --commit HEAD` (sandbox off, ADR-0225).

**Goal:** The library lists the texture assets of the installed packs as swatches, apart from the
placeable models, and choosing a swatch applies the texture to the selected wall face, floor, or
ceiling as one undo step.

**Architecture:** `storage/` widens the texture listing of #1272 with the fields a swatch shows
and adds a thumbnail read to the asset registry; `session/` passes both through `AssetService`,
so `editor/` never imports `storage/`. `editor/library/` gains a swatch, a texture shelf, a hook
that turns thumbnail or texture bytes into a small image, and a hook that applies a swatch to the
active surface through `dispatch(assignSurfaceTreatment(...))`. The furniture panel
(`editor/library/library-panel.tsx`, 293 lines of a 300-line cap) is not edited; the textures sit
in sibling files and the launcher switches between the two shelves.

**Tech Stack:** TypeScript, React (in `editor/` and `bridge/`), Vitest with Testing Library,
Storybook stories with linux visual baselines, Playwright against the preview of a production
build.

**Spec:** Issue #1277 is the specification. Read with it: ADR-0219 (texture assets in pack format
2, and its open question about the library), ADR-0093 (the in-app asset library), ADR-0229 (one
library over a pack catalog), ADR-0230 (free software: the library shows no paid item, price,
locked tile, or upsell), ADR-0111 and ADR-0117 (story coverage and story baselines), and the plan
of #1272, `docs/plans/2026-12-05-image-textures.md`, whose cycles 9, 12, and 13 this plan builds
on.

**ADR number:** ADR-0252 is reserved for this plan. ADR-0249 belongs to the extra packs plan and
ADR-0250 to the image textures plan. Check `docs/knowledge/decisions/` again before the ADR lands.

**Issue keywords:** every commit body carries `Refs #1277`. The slice 1 pull request body says
`Refs #1277` and uses no closing verb. The slice 2 pull request body carries `Closes #1277` once.
Check `closingIssuesReferences` on both before merge.

**Branches:** slice 1 on `feat/library-thumbnail-read-and-swatch-image`, slice 2 on
`feat/texture-swatches-in-the-library`. If #1272 has merged before work starts, both slices may
land from the second branch as one pull request.

## Open decisions

Each has a recommendation, and the plan below is written for the recommendation. A different
answer changes only the cycle named with it.

1. **Where the swatches live.** (a) One library: the rail button "Furniture" becomes "Library",
   and the open panel has a "Furniture / Textures" switch above the shelf. (b) A second rail
   button "Textures" beside "Furniture". **Recommendation: (a).** The asset taxonomy of ADR-0234
   will bring more kinds than two, and one library with shelves holds them without a rail button
   per kind. The true cost of (a): the button name changes, so the unit tests and the three
   end-to-end specs that click "Furniture" change with it, and one existing story baseline moves.
   With (b) only cycle 8 differs: it adds a `TextureLauncher` and renames nothing.
2. **Choosing a swatch with no surface selected.** (a) The swatches stay reachable and readable,
   are marked `aria-disabled`, and a line above the grid says "Select a wall, a floor, or a
   ceiling to apply a texture."; nothing is dispatched. (b) The swatch is armed and applies to the
   next surface the user selects. **Recommendation: (a).** It is what the issue asks for (choosing
   "while a wall face, floor, or ceiling is selected"), and (b) needs a new armed state that
   competes with the armed furniture item. If (b) is wanted later it is a new issue.
3. **Grouping by pack.** (a) One flat grid sorted by name. (b) A heading per pack. **Recommendation:
   (a) for now.** A production build has one pack with textures, so a heading adds a line and no
   information. Revisit when a second listed pack carries textures.
4. **Importing a texture.** The issue notes that the import control accepts models only, and asks
   for no texture import. **Recommendation:** leave it out, and with sign-off file "Import an image
   as a texture" on the `1.0` milestone. It needs its own decisions (where the tile size comes
   from, the size limits of ADR-0219 for a user file).

## What depends on #1272

| Part of this plan                       | Needs                                                                          |
| --------------------------------------- | ------------------------------------------------------------------------------ |
| Cycle 1 (thumbnail read)                | `main` only                                                                    |
| Cycle 2 (swatch image hook)             | Cycle 1                                                                        |
| Cycle 3 (listing carries swatch fields) | #1272 cycle 12: `TextureItem`, `textures()`                                    |
| Cycles 4, 5, 6 (swatch, shelf, filters) | Cycle 3                                                                        |
| Cycle 7 (choosing applies the finish)   | #1272 cycle 9: the `tiled-image` variant, `tiledImageTreatment`, `surfaceTint` |
| Cycle 8 (launcher), journey, documents  | Cycles 4 to 7, and so all of #1272 slice 2                                     |

Slice 1 is cycles 1 and 2 and can land before #1272. Slice 2 is everything else and starts when
#1272 slice 2 has merged. The 3D drawing of the finish (#1272 cycle 11) is not something this
plan tests; the journey here proves the listing and the assignment.

The extra packs of a development build (#1273, ADR-0249) are not a dependency. A production build
ships one texture, "Mown grass", with no thumbnail. Tests and stories use sample textures, and the
journey answers the pack requests itself. Extra packs only help a person see more than one swatch
by hand under `pnpm dev`.

## Global Constraints

- `editor/` imports `core/`, `session/`, and `bridge/` only. It reaches pack data through
  `AssetService` (`useAssetRegistry()`), never through `storage/`. `session/` uses no DOM global,
  so image decoding lives in `editor/`.
- Every mutation is one `dispatch(command)`, and one command is one undo step.
- `list()` keeps returning models only. No texture becomes a `LibraryItem`.
- Lint limits: 40-line functions (120 in tests and stories), 300-line files, 3 parameters, no
  magic numbers beyond -1, 0, 1, 2, and 100. Do not add lines to `library-panel.tsx`.
- Every component module under `editor/` has a co-located `<name>.stories.tsx` (ADR-0111). The
  implementer creates it in the GREEN commit, because the story coverage guard is part of
  `pnpm test`. Story baselines are linux only and come from
  `gh workflow run refresh-story-baselines.yml --ref <branch>` (artifact
  `story-baselines`); they land as `test(e2e):` commits.
- The `test-author` reads public signatures only and the `implementer` never edits a test. Each
  cycle names the files it may touch. When a cycle widens a shared type, its RED commit also
  updates every fixture that builds that type. Never `git stash`.
- US English, no em-dashes, Conventional Commits, no `Co-Authored-By` trailer and no session
  trailer or link.
- Public text describes app behavior and the pack format only.

## Review Focus

The issue is silent on these inputs. Each has a test in the cycle named.

1. A declared thumbnail whose bytes are not an image (a missing file can be answered with a page
   and status 200), or whose read fails: the swatch shows the decoded texture instead. Cycle 2.
2. A texture whose own bytes do not decode, or that no source holds: the swatch shows a neutral
   block and stays named and choosable. Cycles 2 and 4.
3. A pack with many textures and no thumbnails: only the swatches scrolled into view read
   bytes, and closing the panel mid-read leaves no object URL behind. Cycles 2 and 5.
4. A selection that changes, or is empty, while the shelf is open; and choosing the texture the
   surface already has, which must not add an undo step. Cycle 7.
5. A pack that fails to list, a pack with no texture, a texture with no styles, and the same
   image in two packs: the shelf says what happened, the furniture shelf is unaffected, and no
   two swatches share a React key. Cycles 5 and 6.

## Shared Design

**What a swatch shows.** A square image, the name, the tile size in the project's units written
as `<width> × <height>` (the form `editor/shell/overall-dimensions.tsx` uses, with
`formatAdaptiveLength` and `preferencesForUnits`), and one muted line `<license> · <attribution>`.
The source URL and the pixel size are not shown.

**Accessibility.** A swatch is a `Button` in a list item, like a furniture row. Its accessible
name is `<name>, <tile size>`; the license line is its description (`aria-describedby`).
`aria-pressed` is true when the active surface carries this texture. With no surface selected the
swatch has `aria-disabled="true"` (it stays focusable) and is also described by the hint line.
Tab reaches every swatch; Enter and Space choose.

**The image order.** (1) The pack thumbnail, when the manifest entry declares one and its bytes
decode. (2) The texture's own bytes, decoded and scaled down so the longer edge is 128 pixels.
(3) A neutral block. Every image goes through one rasterizer that decodes, scales (never up), and
returns a small blob, so a 2048 pixel image is never held at full size by a swatch and bytes that
are not an image are found out before they are shown.

**Types this plan adds or widens.**

```ts
// storage/assets/asset-source.ts (widens the TextureItem of #1272 cycle 12)
export interface TextureItem {
  reference: AssetReference
  name: string
  categories: string[]
  tileSize: { width: number; height: number } // millimeters
  eras: string[]
  styles?: string[]
  license: string
  attribution: string
  mediaType: TextureMediaType
  /** Present only when the manifest entry declares a thumbnail. Same scope, the asset's hash. */
  thumbnail?: AssetReference
}

// storage/assets/asset-registry.ts and session/assets/asset-service.ts (AssetService)
thumbnail(reference: AssetReference): Promise<Uint8Array | undefined>
```

`editor/` imports `TextureItem` from the module the texture picker of #1272 imports it from.

## Slice 1

### Cycle 1: a thumbnail read through the registry and the asset service (storage, session)

**Files:** modify `storage/assets/asset-registry.ts`, `session/assets/asset-service.ts`, and any
double under `session/testing/` or a test file that builds an `AssetService` by hand; tests
`storage/assets/asset-registry-thumbnail.test.ts`,
`session/assets/asset-service-thumbnail.test.ts`.

**Interfaces:** produces `thumbnail(reference)` as in Shared Design. It asks the source whose `id`
equals `reference.scope` first, then the other sources in precedence order, through the optional
`readThumbnail(contentHash)` of `AssetSource`. It never rejects.

- [ ] **RED**:
  - `'reads a thumbnail from the source of the requested scope'`.
  - `'asks the other sources in precedence order when the scoped source has none'`.
  - `'skips a source that has no thumbnail read'`.
  - `'answers undefined when no source holds the thumbnail'`.
  - `'answers undefined when a read rejects'`.
  - `'the empty asset service has no thumbnail'`.
  - Commit: `test: read an asset thumbnail through the asset service`.
- [ ] **GREEN**. Commit: `feat: read an asset thumbnail through the asset service`.
- [ ] **BLUE**. Opus review (storage and session).

Acceptance: `pnpm typecheck` passes with every `AssetService` double carrying the new member, and
no existing test changes its assertions.

### Cycle 2: a swatch image from a thumbnail or from the texture itself (editor)

**Files:** create `editor/library/use-swatch-image.ts`, `editor/library/rasterize-swatch.ts`; test
`editor/library/use-swatch-image.test.tsx`.

**Interfaces:**

```ts
// editor/library/use-swatch-image.ts
export interface SwatchImageSource {
  reference: AssetReference
  mediaType: TextureMediaType
  thumbnail?: AssetReference
}
export type SwatchImage =
  | { status: 'loading' }
  | { status: 'ready'; url: string; from: 'thumbnail' | 'texture' }
  | { status: 'none' }
export type SwatchRasterizer = (bytes: Uint8Array, mediaType: string) => Promise<Blob>
/** A null source reads nothing and reports 'loading'. */
export function useSwatchImage(
  source: SwatchImageSource | null,
  rasterize?: SwatchRasterizer,
): SwatchImage

// editor/library/rasterize-swatch.ts
export const SWATCH_EDGE_PIXELS = 128
export const rasterizeSwatch: SwatchRasterizer // createImageBitmap with resize, then a canvas blob
```

Consumes `useAssetRegistry()` with `thumbnail(reference)` from cycle 1 and `resolve(reference)`.
A thumbnail is rasterized as `image/webp`. `url` is an object URL that the hook revokes when the
source changes and on unmount. The tests pass a rasterizer double; `rasterizeSwatch` itself needs
a real browser and is pinned by the journey (the swatch image is at most 128 pixels on its longer
edge).

- [ ] **RED**:
  - `'shows the thumbnail when the item declares one and it rasterizes'`.
  - `'never reads the texture bytes when the thumbnail is good'`.
  - `'falls back to the texture bytes when the thumbnail bytes are not an image'`.
  - `'falls back to the texture bytes when the thumbnail read gives nothing'`.
  - `'uses the texture bytes when the item declares no thumbnail, and asks for no thumbnail'`.
  - `'reports none when the texture bytes do not rasterize'`.
  - `'reports none when no source holds the texture'`.
  - `'reads nothing for a null source'`.
  - `'revokes the object URL on unmount and when the source changes'`.
  - `'a read that settles after unmount leaves no object URL'`.
  - Commit: `test: derive a swatch image from a thumbnail or the texture`.
- [ ] **GREEN**. Commit: `feat: derive a swatch image from a thumbnail or the texture`.
- [ ] **BLUE**. Opus review (asset reads and object lifetimes).

Acceptance: no caller yet, so no story and no baseline. The slice 1 pull request changes no
committed baseline.

## Slice 2 (after #1272 slice 2 has merged)

### Cycle 3: the texture listing carries what a swatch shows (storage)

**Files:** modify `storage/assets/asset-source.ts`, `storage/assets/pack-source.ts` (the pack
asset shape gains `license` and `attribution`), `storage/assets/texture-pack-test-support.ts`,
and every fixture that builds a `TextureItem` (grep the type name; #1272 adds them in
`bridge/react/use-texture-choices.test.tsx`, `editor/paint/texture-picker.test.tsx`, and the
picker's stories); test `storage/assets/pack-source-texture-swatch-fields.test.ts`.

**Interfaces:** produces the widened `TextureItem` of Shared Design. `thumbnail` is
`{ scope: <the item's scope>, contentHash: <the asset's content hash> }`, set only when the
manifest entry has the `thumbnail` field.

- [ ] **RED**:
  - `'a listed texture carries its eras, license, attribution, and media type'`.
  - `'a texture with styles lists them, and a texture without styles has none'`.
  - `'a texture whose manifest entry declares a thumbnail carries a thumbnail reference'`.
  - `'a texture with no declared thumbnail carries no thumbnail reference'`.
  - `'the library list still holds models only'` (the test of #1272 stays green unchanged).
  - Commit: `test: list textures with the fields a swatch shows`.
- [ ] **GREEN**. Commit: `feat: list textures with the fields a swatch shows`.
- [ ] **BLUE**. Opus review (storage).

Acceptance: the texture picker of #1272 behaves as before; only its fixtures gained fields.

### Cycle 4: the texture swatch (editor)

**Files:** create `editor/library/texture-swatch.tsx`, `editor/library/texture-swatch.css`,
`editor/library/texture-swatch-text.ts`, `editor/library/texture-swatch.stories.tsx`,
`editor/library/texture-test-support.ts` (a `textureItem(overrides)` builder for tests and
stories); tests `editor/library/texture-swatch.test.tsx`,
`editor/library/texture-swatch-text.test.ts`.

**Interfaces:**

```ts
// editor/library/texture-swatch-text.ts
export function tileSizeLabel(
  tileSize: { width: number; height: number },
  units: UnitPreferences,
): string

// editor/library/texture-swatch.tsx
export interface TextureSwatchProps {
  item: TextureItem
  image: SwatchImage
  units: UnitPreferences
  /** True when the active surface carries this texture. */
  pressed: boolean
  /** False when no surface is selected. */
  canApply: boolean
  /** The id of the line that says why choosing is unavailable. */
  hintId?: string
  onChoose: (item: TextureItem) => void
}
export function TextureSwatch(props: TextureSwatchProps): ReactElement
```

The swatch is presentational: the image arrives as a prop, so stories are deterministic. The
button carries `data-swatch-image` with `thumbnail`, `texture`, `none`, or `loading`. The image
element is decorative (`alt=""`).

- [ ] **RED**:
  - `'writes the tile size as width × height in the project units'` (metric and imperial; the
    expected text is built with `formatAdaptiveLength`).
  - `'is a button named by the texture name and tile size'`.
  - `'is described by its license and attribution'`.
  - `'shows the image when one is ready'` and `'shows a neutral block while loading and when there is none'`.
  - `'is pressed when it is the texture of the active surface'`.
  - `'choosing calls onChoose with the item'` (click, Enter, and Space).
  - `'with no surface to apply to it is aria-disabled, described by the hint, and does not call onChoose'`.
  - `'stays focusable when it cannot apply'`.
  - Commit: `test: show a texture as a swatch`.
- [ ] **GREEN**, with stories titled `Editor/Texture Swatch`: `WithImage` (a small inline image
      as a data URL), `NoImage`, `Pressed`, `NoSurfaceSelected`, `LongText` (a long name and a
      long attribution, which wrap and do not widen the swatch). Commit:
      `feat: show a texture as a swatch`.
- [ ] **BLUE**. New baselines `editor-texture-swatch--*-linux.png` come from the refresh workflow.

### Cycle 5: the texture shelf lists the swatches (editor)

**Files:** create `editor/library/use-texture-listing.ts`, `editor/library/texture-shelf.tsx`,
`editor/library/texture-shelf.css`, `editor/library/use-in-view.ts`,
`editor/library/texture-shelf.stories.tsx`; tests `editor/library/use-texture-listing.test.tsx`,
`editor/library/texture-shelf.test.tsx`, `editor/library/use-in-view.test.tsx`.

**Interfaces:**

```ts
// editor/library/use-texture-listing.ts
export type TextureListing =
  | { status: 'loading' }
  | { status: 'ready'; items: TextureItem[] }
  | { status: 'failed' }
export function useTextureListing(): TextureListing // useAssetRegistry().textures()

// editor/library/use-in-view.ts
/** True once the element has been in view; true at once where IntersectionObserver is absent. */
export function useInView(ref: RefObject<Element | null>): boolean

// editor/library/texture-shelf.tsx
export interface TextureShelfProps {
  listing: TextureListing
  units: UnitPreferences
  activeTexture: AssetReference | null
  canApply: boolean
  onChoose: (item: TextureItem) => void
  filterState?: LibraryFilterState // the shape LibraryPanel takes; export it if it is private
}
export function TextureShelf(props: TextureShelfProps): ReactElement
```

The shelf is a `section` with `aria-label="Texture library"`. It renders one list of swatches
sorted by name (`localeCompare`, ties by scope), keyed by scope plus content hash. A private
wrapper in `texture-shelf.tsx` gives each swatch its image:
`useSwatchImage(inView ? item : null)`. Copy: "Loading textures...", "No textures in the installed
packs", "Textures could not be loaded", and the hint "Select a wall, a floor, or a ceiling to
apply a texture." shown while `canApply` is false.

- [ ] **RED**:
  - Hook: `'is loading, then ready with the textures of the registry'`,
    `'is failed when the listing rejects'`.
  - `'lists one swatch per texture, sorted by name'`.
  - `'says the library has no textures when the list is empty'` (a format 1 pack).
  - `'says the textures could not be loaded when the listing failed'`.
  - `'lists the same image from two packs as two swatches'`.
  - `'marks the swatch of the active texture as pressed, matching scope and hash'`.
  - `'shows the hint and disables every swatch when nothing can be applied'`.
  - `'every swatch is reachable with Tab in list order'`.
  - `'a swatch that is not in view reads no bytes, and reads them once it is'` (with a stubbed
    `IntersectionObserver`); `'without IntersectionObserver every swatch is in view'`.
  - Commit: `test: list textures as swatches on a library shelf`.
- [ ] **GREEN**, with stories titled `Editor/Texture Shelf`: `Success` (four sample textures),
      `Empty`, `Error`, `NoSurfaceSelected`. The stories use no registry provider, so every swatch
      settles on the neutral block and the baselines hold still. Commit:
      `feat: list textures as swatches on a library shelf`.
- [ ] **BLUE**. New baselines `editor-texture-shelf--*-linux.png`.

### Cycle 6: search, era, and style filters on the texture shelf (editor)

**Files:** modify `editor/library/library-filter.ts`, `editor/library/texture-shelf.tsx`; tests
`editor/library/library-filter.test.ts` (new cases), `editor/library/texture-shelf-filters.test.tsx`;
one story added to `editor/library/texture-shelf.stories.tsx`.

**Interfaces:**

```ts
// editor/library/library-filter.ts
export interface FilterableItem {
  reference: AssetReference
  name: string
  eras: string[]
  styles?: string[]
}
/** Every active filter applied, with no rule about the kind of item. */
export function matchingItems<T extends FilterableItem>(items: T[], filters: LibraryFilters): T[]
// distinctEras and distinctStyles accept FilterableItem[]; visibleLibraryItems keeps its
// furniture rule and its results.
```

The shelf shows a search box (`aria-label="Search textures"`), an Era control, and a Style
control, built from the textures on the shelf. It shows no Source control: textures come from
packs only, and the shelf leaves `source` at `all`. With no match it shows the live "No matches"
line, the active filters, and "Clear filters", as the furniture panel does.

- [ ] **RED**:
  - `'matchingItems applies the query, era, and style to items that are not library items'`.
  - `'distinctEras and distinctStyles read textures'`.
  - `'visibleLibraryItems gives the results it gave before'` (the existing cases stay unchanged).
  - `'typing in the search narrows the swatches by name'`.
  - `'choosing an era keeps the textures of that era, and choosing it again clears it'`.
  - `'choosing a style keeps the textures of that style'`.
  - `'offers no Style control when no texture has a style'`.
  - `'offers no Source control'`.
  - `'says No matches, names the active filters, and Clear filters brings the swatches back'`.
  - Commit: `test: filter the texture shelf by search, era, and style`.
- [ ] **GREEN**, with the story `NoMatches`. Commit:
      `feat: filter the texture shelf by search, era, and style`.
- [ ] **BLUE**.

### Cycle 7: choosing a swatch applies the finish (editor)

**Files:** create `editor/library/use-texture-apply.ts`; test
`editor/library/use-texture-apply.test.tsx` (a real session from `session/testing`, the surface
selection provider, no mocks of `dispatch`).

**Interfaces:**

```ts
export interface TextureApply {
  canApply: boolean
  /** The texture of the active surface when its finish is a tiled image, else null. */
  activeTexture: AssetReference | null
  apply: (item: TextureItem) => void
}
export function useTextureApply(): TextureApply
```

Consumes `useActiveSurface()`, `useEditorSession()`, `resolveSurfacePaint(project, surface)`, and
from #1272 cycle 9 `tiledImageTreatment` and `surfaceTint`. `apply` dispatches
`assignSurfaceTreatment(surface, tiledImageTreatment(item.reference, { tint: surfaceTint(current), rotation }))`,
where `rotation` is the rotation of the present finish when it is a tiled image and 0 otherwise.
The hook follows project changes, so undo updates `activeTexture`.

- [ ] **RED**:
  - `'with no surface selected it cannot apply, and apply dispatches nothing'`.
  - `'applies a tiled-image finish with the chosen texture to the selected wall face'`, and the
    same for a floor and for a ceiling.
  - `'one choice is exactly one undo step'`: after `apply`, one undo returns the surface to the
    treatment it had, and the undo history is then empty.
  - `'keeps the present color of the surface as the tint'`.
  - `'keeps the rotation of a surface that already has an image'`.
  - `'reports the texture of the selected surface as active, and none after undo'`.
  - `'choosing the texture the surface already has dispatches nothing'`.
  - `'follows the selection when it moves to another surface'`.
  - Commit: `test: apply a texture swatch to the selected surface`.
- [ ] **GREEN**. Commit: `feat: apply a texture swatch to the selected surface`.
- [ ] **BLUE**. Opus review (commands and undo).

### Cycle 8: the library shows a Textures shelf beside Furniture (editor)

Written for open decision 1 (a).

**Files:** modify `editor/library/library-launcher.tsx`, `editor/library/library-launcher.css`,
`editor/library/library-launcher-panel.tsx`, `editor/library/library-launcher.stories.tsx`; tests
`editor/library/library-launcher.test.tsx`, `editor/library/library-launcher-panel.test.tsx`, and
the retrofit of the tests that name the button: `editor/plan/use-plan-interaction-focused-button-enter.test.tsx`,
`editor/plan/use-plan-authoring-focused-button-enter.test.tsx`.

**Interfaces:**

```ts
export type LibraryShelf = 'furniture' | 'textures'
export interface LibraryLauncherProps {
  // existing members stay
  textures: Omit<TextureShelfProps, 'filterState'>
}
```

The button reads "Library" and keeps `aria-haspopup="dialog"` and `aria-expanded`. The open panel
starts with a `Segmented` control labeled "Shelf" with "Furniture" and "Textures", then the
furniture panel (unchanged, still the region "Furniture library") or the texture shelf. The
launcher holds the chosen shelf and one filter state per shelf, so all three survive a close.
`LibraryLauncherPanel` supplies `textures` from `useTextureListing()`, `useTextureApply()`, and
the project's units. Choosing a swatch does not arm furniture and does not change the tool.

- [ ] **RED**:
  - `'the launcher button is named Library'`.
  - `'opens on the Furniture shelf'`.
  - `'the Textures shelf shows the texture library and not the furniture library'`.
  - `'the Furniture shelf lists the models of a pack and none of its textures'`, and
    `'the Textures shelf lists the textures of that pack and none of its models'`.
  - `'the chosen shelf and the filters of each shelf survive a close'`.
  - `'choosing a swatch with a wall selected assigns the texture, and undo removes it'` (through
    the connected panel).
  - `'choosing a swatch does not arm furniture and keeps the active tool'`.
  - Retrofit: every unit test that opens the library by the name "Furniture" opens it by
    "Library".
  - Commit: `test: show a textures shelf in the library`.
- [ ] **GREEN**, with a `Textures` story in `Editor/Library Launcher`. Commit:
      `feat: show a textures shelf in the library`.
- [ ] **BLUE**. The baseline `editor-library-launcher--default-linux.png` moves (the button
      name); `editor-library-panel--*` must not move.

## End-to-end tests and baselines (`test(e2e):` commits)

- [ ] Update the specs that click "Furniture" to open the library: `e2e/tests/keyboard-authoring.spec.ts`,
      `e2e/tests/journeys/place-furniture.spec.ts`, `e2e/tests/scene-furniture-model-swap.spec.ts`.
      Commit: `test(e2e): open the library by its new name`.
- [ ] `e2e/tests/journeys/texture-swatches.spec.ts`, `'lists pack textures as swatches and applies one from the keyboard'`.
      The spec answers the starter pack's manifest request with the shipped manifest plus two
      sample textures, one with a declared thumbnail and one without, and answers their asset and
      thumbnail requests with sample bytes whose hashes are their true SHA-256 digests (the way
      the scene specs of #1272 do; nothing is added to `public/`). Steps: open "Library", choose
      "Textures"; see three swatches with their names and tile sizes, the declared one with
      `data-swatch-image="thumbnail"` and the others with `"texture"`; the preview image of a
      `"texture"` swatch has a natural size of at most 128 pixels; every swatch is `aria-disabled`
      and the hint shows; the "Furniture" shelf lists no texture name. Then draw a wall, select
      it, focus a swatch with Tab, press Enter, and see it pressed; press undo and see it not
      pressed. Add the row `texture-swatches` to `e2e/journey-coverage.json` with status
      `required`. Commit: `test(e2e): list texture swatches and apply one from the keyboard`.
- [ ] Refresh the story baselines on the branch and commit them:
      `test(e2e): add the linux story baselines for the texture swatches`. Review each image.
- [ ] Run the whole `e2e/tests` tree, not only the journeys, and read the job log for "flaky".

## Documents (`docs:` commits, last)

- [ ] `/adr` with number 0252:
      `docs/knowledge/decisions/ADR-0252-the-library-lists-textures-as-swatches-on-their-own-shelf.md`.
      Draft outline:
  - **Context.** ADR-0219 left open whether the library shows textures once finishes can use
    them, and the library hid them until then. #1272 made finishes use them.
  - **Decision.** (1) The library lists the textures of listed packs on a shelf of their own; a
    texture never becomes a placeable library item, and `list()` stays models only. (2) The
    listing carries name, tile size, eras, styles, license, attribution, media type, and a
    thumbnail reference only when the manifest declares one. (3) The asset service gains a
    thumbnail read, so the editor shows pack thumbnails without importing storage. (4) The swatch
    image order: declared thumbnail, then the texture decoded to at most 128 pixels, then a
    neutral block; nothing is shown that did not decode. (5) Choosing a swatch assigns a
    `tiled-image` finish to the active surface as one command, keeps the surface's tint and
    rotation, and does nothing without a surface. (6) The answers to open decisions 1 to 3.
  - **Alternatives considered.** Textures as `LibraryItem` with a new kind (every consumer of
    `list()` would need a filter, and a texture has no footprint); a thumbnail required for
    every texture (a format rule change against ADR-0219); a second rail button.
  - **Consequences.** The pack tool's optional thumbnail for a texture now has a reader. A pack
    with many textures and no thumbnails costs one texture read per swatch that scrolls into
    view.
  - **What stays open.** Importing a texture, a material that groups several images, the check
    of missing assets on import, and reuse of the swatch image by the texture picker.
- [ ] A dated note in ADR-0219 under "What stays open": the library question is answered by
      ADR-0252. A dated note in ADR-0093: the library has a textures shelf, and its launcher is
      named "Library".
- [ ] Run the `humanizer` skill over the new ADR and the two notes. Run `pnpm knowledge:index`.
      Dispatch the `knowledge-curator`.
- [ ] With sign-off on open decision 4, file the texture import issue on the `1.0` milestone.
- [ ] Commit: `docs: record the textures shelf of the library`.

## How To Verify

Run `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build`, then
`pnpm rgb:audit`, then the end-to-end tree. Against the issue:

1. **Textures appear as swatches and not among the models.** Cycle 3 (`list()` holds models
   only), cycle 8 (each shelf lists only its own kind), and the journey.
2. **Each swatch shows its name, tile size, and a thumbnail or a decoded preview.** Cycle 4 (name,
   tile size, license line), cycle 2 (the image order), and the journey (`data-swatch-image`).
3. **Choosing with a surface selected applies the texture, and undo removes it.** Cycle 7, cycle 8
   through the connected panel, and the journey.
4. **Reachable and choosable from the keyboard, with accessible names.** Cycle 4 (name,
   description, Enter and Space), cycle 5 (Tab order), and the journey, which chooses by keyboard.

By hand: `pnpm dev`, open "Library", choose "Textures", and see "Mown grass" with its tile size
and a decoded preview. Select a room and choose the swatch; the floor's texture picker shows
"Mown grass". Undo once.
