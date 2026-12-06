# Image Textures On Wall, Floor, And Ceiling Surfaces Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development
> (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use
> checkbox (`- [ ]`) syntax for tracking. Each cycle is one red-green-blue round: the
> `test-author` writes the failing test (RED), the `implementer` makes it pass (GREEN), and
> `/clean-code-review` plus `/refactor` close it (BLUE, with a `refactor:` commit even when empty).
> After each GREEN the main thread runs `pnpm green:proof --commit HEAD` (sandbox off, ADR-0225).

**Goal:** A wall face, a floor, or a ceiling draws a tiled image from a pack texture at its
physical tile size, with courses that stay horizontal and continuous across walls and stories, and
the choice is a saved, undoable finish.

**Architecture:** `core/` owns the mapping from a world position to a texture coordinate and the
new `tiled-image` treatment. `engine/` writes that mapping into a `uv` attribute per surface and
draws a material with the image as its map. `bridge/` loads the textures through the texture
cache of ADR-0238, hands the engine only the images that are ready, and rebuilds a floor when
that set changes. The work lands in two pull request slices. Slice 1 is a marked, development-only
interim path that maps a surface role to a texture from a URL parameter; it touches no schema and
no picker and is off by default. Slice 2 is the complete feature: the treatment, the additive
schema change, the picker, baselines, and the decision record.

**Tech Stack:** TypeScript, Three.js (in `engine/` only), React (in `bridge/`, `editor/`, `app/`),
Vitest, Playwright against the preview of a production build.

**Spec:** Issue #1272 is the specification. Read with it:
`docs/specs/2026-06-29-finishes-system.md` (the `tiled-image` shared enabler), ADR-0056 (surface
treatments), ADR-0130, ADR-0178 (`schemaVersion` and `schemaRevision`), ADR-0219 (texture assets
in pack format 2), ADR-0226 and ADR-0238 (texture cache lifetime and release after the last
frame), and `docs/plans/2026-11-19-texture-assets-in-packs.md`.

**ADR number:** ADR-0250 is pre-assigned to this plan. ADR-0242 to ADR-0248 are taken on `main`
or on unmerged branches, and ADR-0249 belongs to the extra packs plan
(`docs/plans/2026-12-05-dev-server-extra-packs.md`). Check `docs/knowledge/decisions/` again
before the ADR lands.

**Issue keywords:** every commit body carries `Refs #1272`. The slice 1 pull request body says
`Refs #1272` and uses no closing verb. The slice 2 pull request body carries `Closes #1272` once.
Check `closingIssuesReferences` on both before merge.

**Branches:** `feat/surface-image-textures-interim` (slice 1), then `feat/tiled-image-finishes`
(slice 2), each from `origin/main`.

## Global Constraints

- Layering. `core/` imports no React, no Three.js, and no DOM. `engine/` is the only Three.js
  importer, and `engine/loaders/` is the only user of Three.js loaders. `bridge/` is the only
  layer that touches both React state and the Three.js scene. `editor/` reaches assets through
  `bridge/` and `session/`, never through `storage/`.
- Every change to the document goes through `dispatch(command)`. The interim path dispatches
  nothing and never changes `project.paint`.
- A texture is named by a content-addressed reference `(scope, contentHash)`. The tile size comes
  from the pack manifest's `tileSize` (millimeters; image width along the surface's first axis,
  image height along the second), never from the document.
- A texture is owned by the texture cache. A material that draws it never frees it, and a
  texture that a frame may still draw is freed only through the `retire` path of ADR-0238.
- The interim path runs only in a development build (`isDevelopmentBuild()` in
  `app/development-build.ts`, the gate rule of ADR-0249) and only when the address carries the
  `surfaceTextures` parameter.
- Schema: the new treatment raises `CURRENT_SCHEMA_REVISION` by one and leaves
  `CURRENT_SCHEMA_VERSION` at 18 (ADR-0178). No migration step. `pnpm schema:check` passes.
- ESLint limits: functions of at most 40 lines, files of at most 300 lines, at most 3 parameters,
  no magic numbers other than -1, 0, 1, 2, and 100, complexity at most 10.
- Public-file rules: text describes app behavior and the pack format only. It does not say where
  a pack comes from or how an asset was made, and it describes any house in generic terms. US
  English. No em-dashes. No internal shorthand.
- Role agents do not run the whole test suite. No `Co-Authored-By` and no session trailer. Never
  `git stash`, never `--no-verify`.

## Review Focus

Each line names an input the issue implies and the cycle whose tests pin it.

1. A texture turns ready after the scene is drawn: the surface changes from its tint to the image
   and nothing a frame can still draw is freed. Cycles 6 and 7.
2. A document names a texture that no installed pack holds, or its bytes fail to decode: the
   surface draws its tint, the scene builds, and one warning is written. Cycles 6 and 11.
3. A tile that is not square, and a rotation of 90 degrees: the image width follows the first
   axis and the two axes swap, with no stretch. Cycle 1.
4. Two collinear walls drawn in opposite directions, and the same wall line on an upper story:
   the pattern continues across both. Cycles 1 and 2.
5. A surface that has both a document finish and an interim role texture: the document finish
   wins, and the interim path leaves the undo history empty. Cycle 7.

## Shared Design

### The mapping from a surface point to a texture coordinate

World units are millimeters, and `planToWorld` maps a plan point `(x, y)` at height `h` to world
`(x, h, -y)`. Decoded textures have `flipY` false, so the first image row is at `v = 0` and `v`
grows down the image. Each surface defines two surface coordinates in millimeters, `a` (the first
axis) and `b` (the second axis, pointing to the top of the image):

| Surface                                | `a`                    | `b`                            |
| -------------------------------------- | ---------------------- | ------------------------------ |
| Wall face with plan outward normal `n` | `x * (-n.y) + y * n.x` | floor elevation + height on it |
| Floor (seen from above)                | `x`                    | `-y`                           |
| Ceiling (seen from below)              | `-x`                   | `-y`                           |

For a wall face, `a` grows to the right of a viewer who faces the surface, so an image is never
mirrored, and it is measured from the plan origin, so two collinear faces share it whatever
direction each wall was drawn in. `b` is the world height, so courses line up across walls and
stories, and across the gable-end walls of the roof work (#1034) when those arrive. The floor
mapping equals the one the ground plane uses today.

With rotation `r` degrees (the image turns counter-clockwise for a viewer who faces the surface)
and tile size `w` by `h`:

```
a' =  a * cos(r) + b * sin(r)
b' = -a * sin(r) + b * cos(r)
u  =  a' / w
v  = -b' / h
```

The coordinates are baked into the `uv` attribute when a floor is built. A decoded texture is
shared by every surface that uses it and carries no transform of its own.

### Data flow

```
document paint (slice 2)  -+
                           +-> image assignments by surface key -> texture cache -> ready images
interim role map (slice 1) +        (bridge, pure)                  (bridge hook)   by surface key
                                                                                        |
                              floor build key (bridge) <-- identity of the ready set ---+
                              material provider (engine): map + uv placement <----------+
```

The engine never sees a treatment kind or a role map. It receives
`Readonly<Record<string, SurfaceImage>>`, keyed by `surfaceKey(ref)`, holding only images that
are ready. A surface with no entry draws exactly as it does today, which for a `tiled-image`
treatment is its tint.

### What this plan does not texture

Window and door reveals, wall end caps, corner fills, slab sides, door leaves, glass, furniture,
and roofs keep their present material. Floors and ceilings stay one surface per story (#1276
covers per-room finishes). The library does not list textures (#1277).

---

# Slice 1: the development-only interim path (first pull request)

Slice 1 lands the mapping, the engine support, the texture loading, and the reconciler change
that slice 2 keeps, plus the URL parameter that slice 2 does not need. To show any texture other
than the starter pack's lawn tile under `pnpm dev`, slice 1 needs the extra packs work (#1273)
on `main`; its own tests need only sample bytes.

## Cycle 1: the texture coordinate of a surface point (core)

**Files:** create `core/scene/surface-uv.ts`; export from `core/index.ts`; test
`core/scene/surface-uv.test.ts`.

**Interfaces:**

```ts
export interface SurfaceTiling {
  tileSize: { width: number; height: number } // millimeters
  rotationDeg: number
}
export interface Uv {
  u: number
  v: number
}
export interface WallFacePoint {
  plan: Point
  /** Height above the world datum: the floor elevation plus the height on the wall. */
  height: number
}
export function wallFaceUv(point: WallFacePoint, outwardNormal: Point, tiling: SurfaceTiling): Uv
export function planSurfaceUv(plan: Point, facing: 'up' | 'down', tiling: SurfaceTiling): Uv
```

- [ ] **RED**: describe `'the texture coordinate of a surface point'`. All tiles are 600 x 600
      and rotation 0 unless a test says otherwise.
  - `'measures a wall face in tiles from the plan origin and the world datum'`: outward normal
    `(0, -1)`, plan `(1200, 0)`, height 300 gives `u = 2`, `v = -0.5`.
  - `'runs left to right for a viewer who faces the wall'`: outward normal `(0, 1)`, plan
    `(1200, 0)` gives `u = -2`.
  - `'continues across collinear walls'`: the end of one wall and the start of the next, both at
    plan `(4000, 0)` with normal `(0, -1)`, give the same `u`.
  - `'lines courses up across stories'`: height 3300 (elevation 3000 plus 300) gives `v = -5.5`.
  - `'spans a 2100 mm door in three and a half tiles'`: the `v` of height 0 minus the `v` of
    height 2100 is 3.5.
  - `'does not stretch on a short wall'`: two points 900 mm apart along the wall differ by 1.5
    in `u`.
  - `'uses the tile width along the wall and the tile height up the wall'`: tile 1200 x 600.
  - `'turns the image a quarter turn at rotation 90'`: moving up the wall changes `u` and not
    `v`; moving along it changes `v` and not `u`.
  - `'maps a floor like the ground plane'`: `planSurfaceUv({ x: 1200, y: 300 }, 'up', ...)`
    gives `u = 2`, `v = 0.5`.
  - `'mirrors the first axis on a ceiling'`: the same point facing `'down'` gives `u = -2`,
    `v = 0.5`.
  - Commit: `test: map a surface point to a texture coordinate`.
- [ ] **GREEN**. Commit: `feat: map a surface point to a texture coordinate`.
- [ ] **BLUE**.

## Cycle 2: wall faces carry texture coordinates (engine)

**Files:** modify `engine/materials/material-provider.ts`, `engine/scene/geometry-utils.ts`,
`engine/scene/wall-prism.ts`, `engine/scene/wall-builder.ts`; create
`engine/scene/surface-uvs.ts`; tests `engine/scene/surface-uvs.test.ts` and
`engine/scene/wall-face-uvs.test.ts`.

**Interfaces:**

```ts
// engine/materials/material-provider.ts
export interface SurfaceImagePlacement extends SurfaceTiling {
  /** World height of the floor datum that the surface's local heights start from. */
  floorElevation: number
}
export interface MaterialProvider {
  material(role: SurfaceRole, ref?: SurfaceRef): THREE.Material
  /** How the surface's image is laid out, or undefined when it draws no image. */
  placement?(role: SurfaceRole, ref?: SurfaceRef): SurfaceImagePlacement | undefined
}

// engine/scene/surface-uvs.ts
export function wallFaceUvs(
  positions: readonly number[],
  outwardNormal: Point,
  placement: SurfaceImagePlacement,
): number[]

// engine/scene/geometry-utils.ts
export interface WallSection {
  role: SurfaceRole
  positions: number[]
  ref?: SurfaceRef
  uvs?: number[] // two numbers per vertex
}
```

`geometryFromSections` writes a `uv` attribute only when at least one section has `uvs`, with
zeros for the sections that have none, so a scene with no image keeps today's geometry. The two
long faces of a plain wall (`wall-prism.ts`) and of a wall with openings (`wall-builder.ts`) ask
`materials.placement?.(role, ref)` and fill `uvs` from their own outward normal. The floor
elevation reaches the builders inside the placement, so no builder signature changes.

- [ ] **RED**: with a test provider whose `placement` returns 600 x 600, rotation 0:
  - `'a wall face with an image has one texture coordinate per vertex'`.
  - `'a wall with no image has no uv attribute'`.
  - `'the texture coordinates of a face follow its world position'`: each vertex of the left
    face equals `wallFaceUv` of its plan point and height.
  - `'adds the floor elevation to the height'`: placement `floorElevation: 3000` shifts every
    `v` by -5.
  - `'collinear walls share a coordinate where they meet'`.
  - `'a wall with a door keeps the same coordinates around the opening'`: every vertex of the
    face of a wall with a 2100 mm door equals `wallFaceUv` of its position.
  - `'only the face with an image gets coordinates'`: the provider answers for the right face
    only; the left face section has no `uvs`.
  - Commit: `test: write texture coordinates on wall faces`.
- [ ] **GREEN**. Commit: `feat: write texture coordinates on wall faces`.
- [ ] **BLUE**.

## Cycle 3: floors and ceilings carry texture coordinates (engine)

**Files:** modify `engine/scene/room-builder.ts`, `engine/scene/surface-uvs.ts`; test
`engine/scene/room-surface-uvs.test.ts`.

**Interfaces:** `planSurfaceUvs(positions: readonly number[], facing: 'up' | 'down', placement: SurfaceImagePlacement): number[]`
in `engine/scene/surface-uvs.ts`. The slab top (role `top`, surface `floor`) and the ceiling
plane (role `base`, surface `ceiling`) ask `materials.placement?.(...)`.

- [ ] **RED**: `'the floor top follows plan x and y in tiles'`,
      `'the ceiling mirrors the first axis'`, `'a room with a hole keeps the mapping'`,
      `'the slab sides and base get zero coordinates'`, `'a room with no image has no uv attribute'`.
      Commit: `test: write texture coordinates on floors and ceilings`.
- [ ] **GREEN**. Commit: `feat: write texture coordinates on floors and ceilings`.
- [ ] **BLUE**.

## Cycle 4: a surface with a ready image draws it (engine)

**Files:** create `engine/materials/surface-image.ts`; modify
`engine/materials/surface-material-provider.ts`, `engine/materials/physical-material-provider.ts`;
test `engine/materials/surface-image-material.test.ts`.

**Interfaces:**

```ts
// engine/materials/surface-image.ts
export interface SurfaceImage {
  appearance: TextureAppearance // { texture, tileSize } from engine/loaders/image-texture-loader
  rotationDeg: number
}
export type SurfaceImages = Readonly<Record<string, SurfaceImage>> // key: surfaceKey(ref)

// engine/materials/surface-material-provider.ts
export interface SurfaceMaterialOptions {
  lightColor: LinearRgb
  paint?: Record<string, SurfaceTreatment>
  images?: SurfaceImages
  floorElevation?: number // default 0
}
```

`material(role, ref)` returns, for a surface with an image, a material with `map` set to the
texture and a white base color (the ground plane's rule), with the matte finish parameters and
the slab-top depth bias that `basePaintedParameters` gives that role. `placement(role, ref)`
returns the image's tile size and rotation with the provider's `floorElevation`.

- [ ] **RED**: `'a surface with an image draws the image over a white base'`,
      `'a surface with an image and a paint treatment draws the image'`,
      `'a surface with no image draws as before'` (same material parameters as today for a solid
      treatment and for an unpainted role), `'the same surface gets the same material twice'`,
      `'disposing the provider frees the material and leaves the texture open'`,
      `'placement reports the tile size, rotation, and floor elevation'`,
      `'placement is undefined for a surface with no image'`.
      Commit: `test: draw a ready image on a surface material`.
- [ ] **GREEN**. Commit: `feat: draw a ready image on a surface material`.
- [ ] **BLUE**.

## Cycle 5: surface roles follow the plan's topology (core)

The engine roles `interiorFace` and `exteriorFace` are the left and right of a wall's drawn
direction, not inside and outside. The interim map needs the real exterior.

**Files:** create `core/scene/surface-roles.ts`; export from `core/index.ts`; test
`core/scene/surface-roles.test.ts`.

**Interfaces:**

```ts
export type SurfaceTextureRole = 'exterior' | 'interior' | 'floor' | 'ceiling'
export type SurfaceTextureRoleMap = Partial<Record<SurfaceTextureRole, AssetReference>>
/** The side of the wall that the outward normal of an exterior run points to. */
export function exteriorFaceSide(wall: WallSceneNode, outwardNormal: Point): 'left' | 'right'
export function surfaceRefsByRole(graph: SceneGraph): Record<SurfaceTextureRole, SurfaceRef[]>
```

`exterior` holds the `wall-face` ref on the outward side of every wall that `exteriorWalls`
(`core/scene/exterior-walls.ts`) reports. `interior` holds every other wall face. `floor` and
`ceiling` hold one ref per story.

- [ ] **RED**: `'a counter-clockwise room has its exterior on the right of each wall'`,
      `'a clockwise room has its exterior on the left'`,
      `'both faces of a partition between two rooms are interior'`,
      `'a wall that is exterior along any run counts its whole outward face as exterior'`,
      `'each story gives one floor and one ceiling surface'`,
      `'an empty graph gives four empty lists'`.
      Commit: `test: sort surfaces into exterior, interior, floor, and ceiling`.
- [ ] **GREEN**. Commit: `feat: sort surfaces into exterior, interior, floor, and ceiling`.
- [ ] **BLUE**.

## Cycle 6: one view loads many surface textures (bridge)

**Files:** create `bridge/react/surface-images.ts` (pure) and
`bridge/react/use-surface-textures.ts`; tests `bridge/react/surface-images.test.ts` and
`bridge/react/use-surface-textures.test.tsx` (decode with `stubImageDecoding()` as the ground
texture tests do).

**Interfaces:**

```ts
// bridge/react/surface-images.ts
export interface SurfaceImageAssignment {
  texture: AssetReference
  rotationDeg: number
}
export type SurfaceImageAssignments = Readonly<Record<string, SurfaceImageAssignment>>
/** The ready subset, as the engine takes it. */
export function readySurfaceImages(
  assignments: SurfaceImageAssignments,
  stateOf: (reference: AssetReference) => TextureState,
): SurfaceImages
/** 'none' with no assignment; else 'loading' while any loads; else 'failed' if any failed; else 'ready'. */
export function surfaceTextureStatus(
  assignments: SurfaceImageAssignments,
  stateOf: (reference: AssetReference) => TextureState,
): SurfaceTextureStatus // 'none' | 'loading' | 'ready' | 'failed'

// bridge/react/use-surface-textures.ts
export interface SurfaceTextures {
  images: SurfaceImages // a new object only when the ready set changes
  status: SurfaceTextureStatus
}
export function useSurfaceTextures(
  assignments: SurfaceImageAssignments,
  source: TextureSource,
  retire?: RetireTexture,
): SurfaceTextures
```

The hook builds one texture cache per effect run, and that effect depends on `source` only. A
second effect requests each reference that is new. A change of the assignments therefore decodes
only what is new and never drops a texture that is already drawn. A texture that no assignment
names any more stays in the cache until the view unmounts; ADR-0250 records that limit. Cleanup
frees the cache through `retire` when it is given, as `useGroundTexture` does.

- [ ] **RED**:
  - `'a surface draws nothing until its texture is ready'`: `images` is empty and `status` is
    `'loading'`, then holds the surface key with the decoded texture and `status` is `'ready'`.
  - `'two surfaces with one texture share one decode'`.
  - `'adding a second texture keeps the first one drawn'`: the first entry keeps the same
    texture object and no bitmap closes.
  - `'the images object is the same between renders when nothing changed'`.
  - `'a texture that fails leaves its surface out and reports failed'`, with one warning.
  - `'a texture that no source holds leaves its surface out'`.
  - `'with retire, unmount hands the free function over and closes no bitmap itself'`.
  - `'without retire, unmount frees every texture one time'`.
  - `'no assignment reports none and requests nothing'`.
  - Commit: `test: load the textures of many surfaces in one view`.
- [ ] **GREEN**. Commit: `feat: load the textures of many surfaces in one view`.
- [ ] **BLUE**.

## Cycle 7: the scene rebuilds a floor when its ready images change (bridge)

**Files:** modify `bridge/react/floor-build.ts`, `bridge/react/framed-scene-reconciler.ts`,
`bridge/react/framed-scene.ts`, `bridge/react/use-framed-scene.ts`; create
`bridge/react/surface-texture-overrides.tsx`; tests
`bridge/react/framed-scene-reconciler-images.test.ts` and
`bridge/react/use-framed-scene-surface-textures.test.tsx`.

**Interfaces:**

```ts
// bridge/react/floor-build.ts
export interface FloorRequest {
  floorNode: SceneNode
  paint: Record<string, SurfaceTreatment>
  images: SurfaceImages
  readySignature: string
}

// bridge/react/framed-scene-reconciler.ts
export interface FramedSceneReconciler {
  // existing members stay
  /** Set before reconcile, like setGroundAppearance. */
  setSurfaceImages(images: SurfaceImages): void
}

// bridge/react/framed-scene.ts: BuildSceneOptions gains `images?: SurfaceImages`

// bridge/react/surface-texture-overrides.tsx
export function SurfaceTextureOverridesProvider(props: {
  roles: SurfaceTextureRoleMap | undefined
  children: ReactNode
}): JSX.Element
export function useSurfaceTextureOverrides(): SurfaceTextureRoleMap | undefined
/** One assignment per surface of each mapped role, skipping every surface key in `paint`. */
export function overrideAssignments(
  graph: SceneGraph,
  roles: SurfaceTextureRoleMap | undefined,
  paint: Record<string, SurfaceTreatment>,
): SurfaceImageAssignments

// bridge/react/use-framed-scene.ts: FramedSceneState gains `surfaceTextures: SurfaceTextureStatus`
```

Rules:

- `isCachedBuildFresh`, the empty-graph reuse check, and every scene-level reuse check that
  compares `paint` by reference also compare `images` by reference.
- A change of `images` ends a floor's build lineage exactly as a change of `paint` does today: a
  new provider is built with `images` and `floorElevation: floorNode.elevation`, and the old
  provider retires through the existing path, so its materials are freed after the last frame
  that drew them.
- `useFramedScene` passes the same `retire` it gives the ground texture to
  `useSurfaceTextures`, and calls `reconciler.setSurfaceImages` before `reconcile`.
- The live view's root element reports `data-surface-textures` with the status.

- [ ] **RED**:
  - `'a floor is reused while paint and images are the same objects'`.
  - `'a floor is rebuilt when a texture turns ready'`: the wall face material then has the map
    and the geometry has a `uv` attribute.
  - `'the replaced floor is freed only after the new scene is reported attached'`.
  - `'the wall coordinates use the floor elevation'`: a floor at elevation 3000.
  - `'an override gives every exterior face the mapped texture'`, and the same for interior,
    floor, and ceiling.
  - `'a surface with a document finish keeps it over an override'`.
  - `'an override draws without dispatching a command'`: the session's undo history is empty
    and `project.paint` is unchanged.
  - `'with no override the scene is built as before'`: no texture request, status `'none'`.
  - Commit: `test: rebuild a floor when its surface images change`.
- [ ] **GREEN**. Commit: `feat: rebuild a floor when its surface images change`.
- [ ] **BLUE**. Split `use-framed-scene.ts` (the release-state helpers can move to
      `bridge/react/scene-release-state.ts`) if it would pass 300 lines.

## Cycle 8: the surfaceTextures parameter of a development build (app)

**Files:** create `app/surface-texture-overrides.ts`; modify `app/asset-providers.tsx`; create
`app/development-build.ts` if the extra packs plan has not landed it (same file, same
`isDevelopmentBuild(): boolean`); test `app/surface-texture-overrides.test.ts`.

**Interfaces:**

```ts
export const SURFACE_TEXTURES_PARAM = 'surfaceTextures'
export interface SurfaceTextureRequest {
  developmentBuild: boolean
  urlValue: string | null
}
export function surfaceTextureRoleMap(
  request: SurfaceTextureRequest,
): SurfaceTextureRoleMap | undefined
export function requestedSurfaceTextureRoleMap(): SurfaceTextureRoleMap | undefined
```

Grammar of the value: entries separated by commas; each entry is `<role>:<asset reference>`,
split at the first colon; `<role>` is `exterior`, `interior`, `floor`, or `ceiling`; the
reference is the text `formatAssetReference` writes (`<scope>#<contentHash>`), with `#` written
as `%23` in an address. Example:
`?surfaceTextures=exterior:pack:sample-pack@1.0.0%23<hash>,floor:pack:sample-pack@1.0.0%23<hash>`.
An entry with an unknown role or a content hash that is not 64 hexadecimal characters is skipped
with a warning `surfaceTextures: "<entry>" is not <role>:<asset reference>`. When the map is
active, one warning says
`surfaceTextures is a development-only interim path (issue #1272); it saves nothing to the project.`
`AssetProviders` wraps its children in `SurfaceTextureOverridesProvider`. The module's header
comment marks it as the interim path and names the condition for its removal (see the open
decisions).

- [ ] **RED**: `'maps each role to its texture reference'`,
      `'gives no map in a production build, whatever the address says'`,
      `'gives no map when the address has no parameter'`,
      `'skips an entry with an unknown role and warns'`,
      `'skips an entry whose reference has no content hash and warns'`,
      `'keeps a scope that itself contains a colon'`,
      `'says one time that the path is active and saves nothing'`.
      Commit: `test: read surface texture roles only in a development build`.
- [ ] **GREEN**. Commit: `feat: read surface texture roles only in a development build`.
- [ ] **BLUE**.

## Slice 1 end-to-end test and landing

- [ ] `e2e/tests/surface-textures-production-build.spec.ts`, one test,
      `'a production build ignores the surfaceTextures parameter'`: open the live view with
      `?surfaceTextures=floor:pack:vernacular-starter@1.1.1%23<the lawn tile hash>`; wait for the
      3D view; expect `data-surface-textures="none"` and no console warning that names
      `surfaceTextures` (acceptance 6). Commit:
      `test(e2e): prove a production build ignores the surfaceTextures parameter`.
- [ ] No committed baseline may move in slice 1: with no parameter no surface has an image, so
      no `uv` attribute and no new material exists. Run the scene baselines
      (`scene-visual-regression`, `scene-live-view-visual-regression`) and confirm zero diffs.
- [ ] By hand under `pnpm dev` with an extra pack that holds a 600 x 600 mm brick tile, a floor
      tile, and a ceiling tile: exterior courses are horizontal and continuous around a corner,
      a 2100 mm door spans three and a half tiles, a short wall shows no stretch, and the
      project's undo history and saved file are unchanged (acceptance 1, 2, 5, and 6).
- [ ] `pnpm typecheck && pnpm lint && pnpm format:check`, `pnpm rgb:audit`,
      `/clean-code-review`, `/review`. Pull request body: `Refs #1272`.

---

# Slice 2: the complete feature (second pull request)

Slice 2 may be split into two pull requests after cycle 11 if the review size asks for it; only
the last one carries `Closes #1272`.

## Cycle 9: the tiled-image treatment and the schema revision (core)

**Files:** modify `core/model/paint.ts`, `core/model/factories.ts`, `core/index.ts`; regenerate
`core/format/generated/*` and the published schema with `pnpm schema:generate` (a new
`schema/18/revision-<n>/vernacular.schema.json`, as `schema/17/revision-1/` shows; existing
schema files do not change); update `schema/README.md`; tests `core/model/paint.test.ts`,
`core/format/codec/encode-document-written.test.ts` (or a new sibling file),
`core/commands/commands-keep-schema.test.ts`.

**Interfaces:**

```ts
export type SurfaceTreatment =
  | { kind: 'solid'; color: Color; finishId: string }
  | { kind: 'pattern'; patternId: string; scale: number; colors: Color[] }
  | { kind: 'tiled-image'; texture: AssetReference; rotation: number; tint: Color }

export function tiledImageTreatment(
  texture: AssetReference,
  options: { tint: Color; rotation?: number }, // rotation in degrees, default 0
): SurfaceTreatment
/** The color a surface shows without an image: solid color, first pattern color, tint, or neutral. */
export function surfaceTint(treatment: SurfaceTreatment | undefined): Color
```

`surfaceTintHex` returns the tint's hex for a `tiled-image` treatment, so the 2D plan and a
surface whose texture is loading or missing draw the tint with no further change.
`CURRENT_SCHEMA_REVISION` goes up by one (0 to 1 today; take the next free number if another
branch has raised it first, and update the comment above the constant).

- [ ] **RED**:
  - `'a tiled-image treatment keeps its texture reference, rotation, and tint'`.
  - `'rotation defaults to zero'`.
  - `'the tint of a tiled-image treatment is the color it shows without the image'`.
  - `'a document with a tiled-image finish is written at the new revision and passes the strict check'`.
  - `'a document saved before the change opens with the same content'`: a version 18,
    revision 0 document decodes equal to its source.
  - `'a tiled-image finish survives a save and a reload'`.
  - `'assigning a tiled-image treatment keeps the document valid'` (in
    `commands-keep-schema.test.ts`).
  - Commit: `test: store a tiled-image finish as a schema revision`.
- [ ] **GREEN**. Commit: `feat: store a tiled-image finish as a schema revision`. Run
      `pnpm schema:check`.
- [ ] **BLUE**.
- [ ] Record what a build of the previous revision does with a file that uses the new variant:
      validate a `tiled-image` document against the tolerant form of
      `schema/18/vernacular.schema.json` in a scratch script and note the result for ADR-0250
      and the fourth open decision. Commit nothing from this step.

## Cycle 10: a finish's texture counts as a referenced asset (storage)

**Files:** modify `storage/project-files/referenced-assets.ts`; test
`storage/project-files/referenced-assets.test.ts` (new).

`collectReferencedAssets(project)` includes the `texture` of every `tiled-image` treatment in
`project.paint`, so the project facts, the export bundle (`storage/zip/needed-assets.ts`), and
the delete flow treat it like a furniture model reference.

- [ ] **RED**: `'the texture of a tiled-image finish is a referenced asset'`,
      `'two surfaces with one texture give one content hash in the project facts'`,
      `'a project with only solid finishes references no texture'`.
      Commit: `test: count the texture of a finish as a referenced asset`.
- [ ] **GREEN**. Commit: `feat: count the texture of a finish as a referenced asset`.
- [ ] **BLUE**.

## Cycle 11: a tiled-image finish draws in the 3D view (bridge)

**Files:** modify `bridge/react/surface-images.ts`, `bridge/react/use-framed-scene.ts`; tests
`bridge/react/surface-images.test.ts`, `bridge/react/use-framed-scene-tiled-image.test.tsx`.

**Interfaces:**
`paintAssignments(paint: Record<string, SurfaceTreatment>): SurfaceImageAssignments` (one entry
per `tiled-image` treatment, `rotationDeg` from `rotation`). `useFramedScene` merges
`paintAssignments(paint)` over `overrideAssignments(...)`; the document wins.

- [ ] **RED**:
  - `'a tiled-image finish draws its image once the texture is ready'`.
  - `'while the texture loads the surface draws its tint'`.
  - `'a texture that fails to decode leaves the tint and the scene still builds'`.
  - `'a texture that no source holds leaves the tint'`.
  - `'changing a surface from one texture to another keeps the old one open until the new scene is attached'`.
  - `'removing the finish returns the surface to its unpainted material'`.
  - `'undo of an assignment returns the surface to what it drew before'`: dispatch
    `assignSurfaceTreatment`, undo one step, and the surface has no image.
  - Commit: `test: draw a tiled-image finish in the 3D view`.
- [ ] **GREEN**. Commit: `feat: draw a tiled-image finish in the 3D view`.
- [ ] **BLUE**.

## Cycle 12: the asset service lists textures (storage, session, bridge)

**Files:** modify `storage/assets/asset-source.ts`, `storage/assets/pack-source.ts`,
`storage/assets/asset-registry.ts`, `session/assets/asset-service.ts`; create
`bridge/react/use-texture-choices.ts`; tests `storage/assets/pack-source-textures.test.ts`,
`storage/assets/asset-registry-textures.test.ts`, `bridge/react/use-texture-choices.test.tsx`.

**Interfaces:**

```ts
// storage/assets/asset-source.ts
export interface TextureItem {
  reference: AssetReference
  name: string
  categories: string[]
  tileSize: { width: number; height: number }
}
export interface AssetSource {
  // existing members stay
  textures?(): Promise<TextureItem[]>
}
// AssetRegistry and AssetService gain: textures(): Promise<TextureItem[]>  (listed sources only)
// bridge/react/use-texture-choices.ts
export function useTextureChoices(): TextureItem[]
```

`list()` keeps returning models only, so the library panel does not change. #1277 builds its
swatches on `textures()`.

- [ ] **RED**: `'a pack source lists its textures with name, categories, and tile size'`,
      `'a format 1 pack lists no texture'`, `'the registry lists the textures of listed sources only'`,
      `'the library list still holds models only'`,
      `'the hook gives the textures of the registry and an empty list before they load'`.
      Commit: `test: list the textures of the installed packs`.
- [ ] **GREEN**. Commit: `feat: list the textures of the installed packs`.
- [ ] **BLUE**.

## Cycle 13: the texture picker (editor)

**Files:** create `editor/paint/texture-picker.tsx`, `editor/paint/texture-picker.stories.tsx`;
modify `editor/paint/paint-panel.tsx`, `editor/plan/wall-finish-section.tsx`,
`editor/plan/room-finish-section.tsx`, `editor/index.ts`; tests
`editor/paint/texture-picker.test.tsx` and one new test in each host's test file.

**Interfaces:**

```ts
export interface TexturePickerProps {
  surface: SurfaceRef
  treatment: SurfaceTreatment | undefined
  textures: TextureItem[]
  dispatch: (command: Command) => void
}
export function TexturePicker(props: TexturePickerProps): JSX.Element
```

Behavior: a `fieldset` with the legend "Image texture"; one radio "No image" and one radio per
texture, labeled with its name; a "Rotation" select with 0 and 90 degrees, shown while an image
is chosen. Choosing a texture dispatches
`assignSurfaceTreatment(surface, tiledImageTreatment(item.reference, { tint: surfaceTint(treatment), rotation }))`.
Choosing "No image" on a `tiled-image` surface dispatches `assignSurfacePaint(surface, tint)`,
which keeps the color. Changing the rotation dispatches one assignment. Each choice is one
command and so one undo step. The hosts pass `useTextureChoices()` and show the picker for a wall
face, a floor, and a ceiling.

- [ ] **RED**:
  - `'lists the installed textures by name with a No image choice'`.
  - `'marks the texture of the current finish as chosen'`.
  - `'choosing a texture assigns a tiled-image finish with the surface's present color as tint'`.
  - `'choosing a texture dispatches exactly one command'`.
  - `'choosing No image returns the surface to a solid finish of its tint'`.
  - `'changing the rotation assigns the same texture at the new rotation'`.
  - `'shows only No image when no texture is installed'`.
  - Host tests: `'the paint panel offers image textures for the selected surface'`,
    `'the wall finish section offers image textures for the selected face'`,
    `'the room finish section offers image textures for the floor and for the ceiling'`.
  - Commit: `test: choose an image texture in the finish controls`.
- [ ] **GREEN**. Commit: `feat: choose an image texture in the finish controls`.
- [ ] **BLUE**. Story visual baselines for the new stories come from CI.

## Cycle 14: the scene harness draws tiled-image finishes (app, bridge)

**Files:** modify `app/harness-paint.ts`, `bridge/react/scene-harness-view.tsx`,
`bridge/react/harness-fixtures.ts` (`HARNESS_FIXTURES`), and `bridge/react/scene-harness-ready-frame.ts` if readiness lives
there; tests `app/harness-paint.test.ts`, `bridge/react/scene-harness-view-surface-textures.test.tsx`.

- `resolveHarnessPaint` accepts `tiled-image:<role entries>` with the entry grammar of cycle 8
  (reuse its parser) and returns real `tiled-image` treatments for the harness room: the outward
  face of each wall for `exterior`, the inward face for `interior`, the floor, and the ceiling,
  each with the neutral tint.
- The harness loads the textures with `useSurfaceTextures`, passes `images` to
  `buildFramedScene`, reports `data-surface-textures`, and does not report `data-harness-ready`
  while the status is `'loading'`.
- A new harness scene, `image-textures`, has one room of 6000 x 4000 mm with a 2100 mm door in
  one exterior wall and a 900 mm return wall beside it, so one frame shows a long face, a short
  face, a corner, and a door.

- [ ] **RED**: `'the harness paints the outward faces from the exterior entry'`,
      `'the harness paints the floor and the ceiling'`, `'an unknown paint value still gives no paint'`,
      `'the harness is not ready while a surface texture loads'`,
      `'the harness is ready, with status failed, when a surface texture cannot load'`.
      Commit: `test: draw tiled-image finishes in the scene harness`.
- [ ] **GREEN**. Commit: `feat: draw tiled-image finishes in the scene harness`.
- [ ] **BLUE**.

## Slice 2 end-to-end tests (`test(e2e):` commits, outside the cycle order)

The preview serves a production build, where the starter pack's one texture is the lawn tile. The
scene specs therefore answer the starter pack's manifest request with the shipped manifest plus
three sample textures, and answer the three asset requests with sample bytes whose content hashes
are their true SHA-256 digests. The spec builds the bytes with `scripts/pack/png-encoder.mjs`: a
two-course pattern with dark joints at tile size 600 x 600 mm, a strip pattern at 1200 x 600 mm,
and a plain light tile at 600 x 600 mm. Nothing is added to `public/`.

- [ ] `e2e/tests/scene-image-textures.spec.ts`:
  - `'an exterior face draws courses at tile size'`: harness scene `image-textures`, the course
    tile on `exterior`; wait for `data-harness-ready` and `data-surface-textures="ready"`;
    compare with the committed baseline `image-textures-exterior`.
  - `'a floor and a ceiling draw their tiles'`: the strip tile on `floor`, the plain tile on
    `ceiling`, an interior camera state; baseline `image-textures-interior`.
  - `'a texture that cannot load shows the tint'`: abort the course tile's asset request; the
    harness turns ready with `data-surface-textures="failed"`, and the sampled wall patch equals
    the patch of the same scene with no paint parameter, within the tolerance the scene helpers
    already use.
  - Commit: `test(e2e): draw image textures in the scene harness`.
- [ ] `e2e/tests/journeys/image-texture-finish.spec.ts`,
      `'apply, undo, and keep an image texture on a floor'`: in the live app draw a room, select
      its floor, choose "Mown grass" in the texture picker (the one texture a production build
      ships; the journey proves the flow and not the look), see `data-surface-textures="ready"`
      in the 3D view, undo once and see "No image" chosen, redo, reload the page, and see the
      texture still chosen. Register the journey wherever the journey-coverage gate keeps its
      list. Commit: `test(e2e): apply, undo, and keep an image texture finish`.
- [ ] Baselines: create the two new scene baselines on darwin with `--update-snapshots=all` for
      the new spec only, and the linux ones through the CI route the validation skill
      describes. Review each new image before it is committed. No existing baseline may change;
      a diff in one is a defect to fix.
- [ ] Read the end-to-end job log for the word "flaky" before landing.

## Slice 2 documents (`docs:` commits, last)

- [ ] `/adr` with number 0250:
      `docs/knowledge/decisions/ADR-0250-tiled-image-finishes-and-world-anchored-texture-coordinates.md`.
      It records:
  - the treatment shape `{ kind: 'tiled-image', texture, rotation, tint }` and why it differs
    from the shape ADR-0056 reserved (`assetRef`, `repeatMm`, `rotationDeg`): the tile size has
    one source, the pack manifest, and the tint is the fallback color;
  - the schema revision and what an earlier build does with a file that uses the variant (the
    result recorded after cycle 9);
  - the mapping table and formula of "Shared Design", including the image-up rule, the ceiling
    mirror, and the world anchoring;
  - that the engine takes ready images by surface key and never a treatment kind;
  - the cache rule that amends ADR-0238: one cache per view for many references, new references
    requested without a new cache, textures held until the view unmounts, release through
    `retire`;
  - the interim path, its gate (ADR-0249), and the condition for its removal;
  - what stays open: surfaces this plan does not texture, per-room finishes (#1276), swatches
    (#1277), gable-end walls (#1034), surface maps other than color, a tile offset.
- [ ] Dated notes in ADR-0056 (the reserved shape is replaced), ADR-0238 (the amended cache
      rule and the test that proves it), and ADR-0219 ("What stays open": surfaces now use
      textures; the library question moves to #1277).
- [ ] `docs/specs/2026-06-29-finishes-system.md`: the `tiled-image` enabler is built; name the
      shape and point at ADR-0250. `docs/specs/2026-06-10-vernacular-floor-plan-format.md`: the
      new variant and its revision path. `docs/specs/2026-06-01-vernacular-design.md`: only where
      it states which surfaces repeat a texture; ADR-0250 is the record that rule requires.
- [ ] Humanizer pass on the ADR and specification prose. `pnpm knowledge:index`. Dispatch the
      `knowledge-curator`.
- [ ] If the `image-textures-exterior` baseline shows a flat strip at the corner fill, the wall
      end caps, or the door reveal that reads as a defect, file an issue (milestone `public-beta`
      only if it blocks the beta, else `1.0`) and name it in ADR-0250. Do not widen this plan.

## How To Verify (slice 2)

- Vitest by path for each cycle's files; `pnpm schema:check`;
  `pnpm typecheck && pnpm lint && pnpm format:check && pnpm build`.
- `pnpm rgb:audit` over the branch; `/clean-code-review` and `/review` before landing.
- Acceptance of the issue: 1 and 2 by cycles 1 to 4 and the scene spec; 3 by cycles 9 and 10 and
  the journey; 4 by cycles 11 and 13 and the journey; 5 by cycles 6 and 11 and the scene spec;
  6 by cycle 8 and the slice 1 end-to-end test.

## Open Decisions

None of these blocks the work; each has a recommended option that the plan already follows.

1. **Field names of the treatment.** Options: (a) the issue's shape, `texture`, `rotation` (in
   degrees), and `tint`, with no repeat field because the pack's `tileSize` is the one source of
   physical size (recommended and planned; ADR-0250 replaces the reserved shape of ADR-0056);
   (b) the names ADR-0056 reserved, `assetRef` and `rotationDeg`, plus `tint`.
2. **Rotation values.** Options: (a) the document stores any number of degrees and the picker
   offers 0 and 90 (recommended and planned); (b) the schema allows only 0, 90, 180, and 270.
3. **How long the interim path lives.** Options: (a) keep it after slice 2 as a marked
   development aid until per-room finishes (#1276) and texture swatches (#1277) land, and file a
   removal issue with slice 1 so it is not lost (recommended); (b) remove it in the pull request
   that closes #1272.
4. **A new variant as a revision.** The issue asks for a `schemaRevision` step. ADR-0178 defines
   a revision as a new optional field that an earlier build reads tolerantly, and a new member of
   the treatment union may fail even the tolerant check of an earlier build, which would then
   refuse the file and keep its bytes (ADR-0190). Cycle 9 records the actual result. Options:
   (a) keep the revision step and state the refusal in ADR-0250 (recommended; no migration and no
   queue for a version number); (b) raise `schemaVersion` with a passthrough migration.
5. **Textures on a fresh install.** A production build ships one texture, the lawn tile, so the
   picker has little to offer until a pack with wall, floor, and ceiling tiles is installed.
   Options: (a) land #1272 with the picker listing whatever the installed packs hold, test with
   sample textures, and file a separate issue for surface tiles in the starter pack
   (recommended); (b) make a starter pack release with surface tiles part of #1272.
6. **The tint of a new finish.** Options: (a) the surface's present color, which the existing
   color control can then change (recommended and planned); (b) a mean color read from the image
   when it is chosen; (c) a new optional manifest field for a texture's mean color.
