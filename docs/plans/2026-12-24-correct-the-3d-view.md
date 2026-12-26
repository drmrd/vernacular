# Correct the 3D View Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review`, then `/refactor` or an empty marker commit. The coordinator runs `pnpm green:proof`.

**Goal:** Ten confirmed defects of the 3D view are corrected at their cause: the underside of a finished roof, the gable wall that comes through a shed roof, the skirt of an upper-story porch, the tilted camera after "Top down", the fixed depth range, the near plane in a walk, rigged furniture, the outline of an open door, the walk keys in text fields, and furniture models that stay failed.

**Architecture:** Core gets the shape of a gable wall across its thickness, the level a porch stands on, and the depth range of the camera. Engine draws the parts, keeps the role's appearance under a finish, bakes rigged models at load, and lets the outline follow its mesh. Bridge owns the camera effects, the walk keyboard, and the model cache. The user library reports a new file through one new method.

**Tech Stack:** TypeScript, Vitest, Three.js (engine only), React Three Fiber (bridge), Playwright (scene baselines and journeys, coordinator only).

**Design:** `docs/knowledge/decisions/ADR-0322-how-the-3d-view-draws-gable-walls-upper-porches-rigged-models-and-its-camera.md`. Read it first; "decision N" below means its numbered decisions. The spec edits (sections 6.4 and 8.1 of `docs/specs/2026-12-04-roofs-and-porches.md`) and the note in ADR-0083 are committed with it.

## Global Constraints

- No schema change, no new command, no new control, no stored value.
- `core/` imports no React and no Three.js. `engine/` is the only importer of `three`; a bridge test takes Three.js classes from `engine/testing`. `bridge/` cannot import `editor/` or `storage/`.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers.
- No em-dashes in new text; US spelling; no names of other planner products; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no milestone tags, no trailers. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand; never run `git stash`; node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`). Heavy commands go through the script that the lane brief names. Never run green:proof.
- `refactor:` commits never edit test bodies. A test fix from review lands as `test:`.
- ADR number: only ADR-0322. If a second record seems needed, stop and report.
- The test author works from the signatures, the cases, and the facts in this plan, and does not read the implementation.

## Order and base

This plan is built on `main` at 3ccbd79c9 and ships in version 0.5.1, before the 0.6.0 work. No cycle waits for another branch, and nothing named here exists only on a 0.6.0 branch. What those branches have to do later is in "For the 0.6.0 branches" near the end.

Task 3 follows Task 2. The other tasks do not depend on each other; build them in their order.

`docs/plans/2026-12-24-correct-walls-and-openings.md` is built at the same time in another worktree, and both end in one pull request.

- The only source file that both change is `core/index.ts`. Here it is Tasks 2, 3, 4, and 6; there it is Tasks 3, 4, 7, and 8. Put each new export beside the other exports of its module, so the lines stay apart.
- Both change what the scene pictures show. Take the pictures in `e2e/tests/scene-visual-regression.spec.ts-snapshots/` once, after both are in the joint branch.
- Task 9 there (the walker at a door in a thick wall) goes into the joint branch before Task 6 here. Task 6 puts the near plane inside the 250 mm that the walker keeps, and only that task makes 250 mm certain at every jamb. No other cycle of one plan waits for the other. If in doubt, merge the plan of walls and openings first.

One more file meets another correction of 0.5.1: `editor/plan/keyboard-guard.ts`, Task 9 here and the Space key that pans (`2026-12-24-correct-selection-and-drawing-tools.md`). Here the two guards move to `bridge/react/text-entry.ts`; the later one merges by hand.

## Facts this plan relies on (from reading `main` at 3ccbd79c9; nothing was run)

- All ten drafts are right about the code. None is left out.
- `basePaintedParameters` (`engine/materials/surface-material-provider.ts`) takes the depth bias of the `top` role from the role table and nothing else, so a finished roof is one-sided. Both material providers use it.
- `buildGableWalls` (`engine/scene/roof-gable-builder.ts`) uses one top height for the outside and the inside line. With a wall 114 mm thick on a gable edge at pitch 0.5, the roof is 28.5 mm lower at the inside face of a shed's high side.
- A gable wall stands on the strip from `centerOffset - thickness / 2` to `centerOffset + thickness / 2`, measured from the edge line toward the inside of the roof. The outline is counterclockwise, so the inside is on the left of `from` to `to`. A porch roof is derived on a floor with no walls, so its gable walls have the default thickness and offset 0.
- `applyCameraPose` (`bridge/react/fit-camera.ts`) leaves the up of the pose on the camera. The orbit controls fixed their own axis when they were made, but they and the walk step turn the camera with `lookAt`, which reads the camera's up.
- `FrameCamera` returns early once the user steers, and it is the only code that sets the near and far planes afterward. The walker stops 250 mm from a wall (`WALK_RADIUS_MM`).
- `Object3D.clone` shares the skeleton of a skinned mesh between the copies.
- `AssetRegistry.resolve` keeps no failed result, so asking again is enough. The furniture cache never does: `request` returns when any entry exists.
- `SceneCameraRig` has a unit test that replaces `./scene-camera-effects` with a mock of two names. A new component goes into its own module and needs its own mock there.

## Review Focus

1. A square gable keeps today's vertices, one mesh for each piece (Tasks 2 and 3).
2. The parts of a gable wall tile its strip: no gap and no overlap in plan, and every top corner lies in the lowest roof plane over it (Task 2).
3. A porch on the lowest story, over a basement, or beside a split level derives exactly as today (Task 4).
4. The depth range never moves the camera, and an empty model leaves it alone (Task 6).
5. The baked model frees what it replaces, and a model with no skeleton passes through untouched (Task 7).
6. No path asks for a broken model file on every edit or every floor switch (Task 10).

---

### Task 1: The underside of a finished roof shows

- **Behavior:** a roof with a solid, pattern, or image finish is drawn and picked from below as the unfinished roof is. Decision 9: a finish keeps the whole role appearance except the color.
- **Test files:** `engine/scene/finished-roof-from-below.test.ts` (new), `engine/materials/painted-role-appearance.test.ts` (new).
- **Implementer may touch:** `engine/materials/surface-material-provider.ts`.
- **Public signatures (all exist):** `buildRoofPlanes(node: RoofSceneNode, materials: MaterialProvider, paint: Project['paint']): THREE.Group`; `new SurfaceMaterialProvider(...)` and `new PhysicalMaterialProvider(...)` with `material(role: SurfaceRole, ref?: SurfaceRef)`, set up as in `surface-material-provider.test.ts` and `physical-material-provider.test.ts`; `pickScene(raycaster, root)`; `sampleGableRoofNode()` and `paintOf(...refs)` from `engine/scene/roof-node-test-support.ts`; `roleMaterialParameters(role)`.
- **RED cases:**
  - Build the sample gable roof with a finish on the whole roof. A ray straight up from inside the attic hits the roof plane and gives its surface. The same for a finish on one plane. Run each with both providers.
  - For a solid, a registered pattern, and a tiled image, the material of a finished `roofing` surface has the same `side` as the unfinished one. The same for `leaf`. A finished `exteriorFace` stays front-sided.
  - A finished surface of role `reveal`, `slabBase`, and `top` has the depth bias of its role (`polygonOffset`, factor, and units equal to the unfinished material).
  - The color and `name` of the finished material are as today: the finish color, and the role as the name.
- **Sweeps and fixtures in the same RED step:** none expected. Grep `polygonOffset` and `side` in `engine/materials/*.test.ts` for an assertion that a painted material lacks them.
- **GREEN approach:** `basePaintedParameters` starts from `roleMaterialParameters(role)` and puts the finish color and the name over it. Remove the special case for `top`. The finish parameters are spread after it, so roughness and sheen still win. If the slab depth helper has no other caller in the file, drop its import. Finished materials are cached by surface and not by role, and the comment on `imageMaterial` says that the roles of one surface differ only in name. That stays true on `main`: the roles that share a surface (the linings of a gutter; the trim of a porch with its beams and gable walls) set neither sides nor a bias. Correct the comment: they also have to agree in sides, bias, and blending.
- **Commits:** `test: expect a finished roof to show and to be picked from below` / `fix: draw a finished surface on the sides and at the depth its role asks for`
- [ ] RED, GREEN, BLUE

### Task 2: A gable wall has its shape across the thickness

- **Behavior:** decision 1. A gable wall node lists convex parts of its ground strip, each corner with its own bottom and top.
- **Test file:** `core/scene/roof-gable-wall-parts.test.ts` (new).
- **Implementer may touch:** new `core/roof/gable-wall-parts.ts`; `core/scene/roof-gable-walls.ts`; `core/scene/roof-scene-node.ts` (pass the bodies on); `core/roof/roof-hidden-regions.ts` only to export `clipBelow` and its `HeightComparison`, and to add `heightPlaneAt` (`eaveHeightPlane` and `HeightPlane` are exported already); `core/roof/joined-gable-end-walls.ts` only to export `leavesWallTo` and `holds`; `core/index.ts` (type exports).
- **Public signatures:**

  ```ts
  // core/scene/roof-gable-walls.ts, exported from core
  export interface GableWallCorner {
    point: Point
    /** Millimeters above the host floor. */
    bottom: number
    top: number
  }
  export type GableWallSide = 'outside' | 'inside' | 'end'
  export interface GableWallPart {
    /** Convex, counterclockwise from above. */
    corners: readonly GableWallCorner[]
    /** sides[i] is the side from corners[i] to the next corner. */
    sides: readonly GableWallSide[]
  }
  export interface GableWallNode {
    // every field of today, `pieces` included, and:
    parts: readonly GableWallPart[]
  }
  ```

  `outsideFallback?: SurfaceRef` stays as it is on `main`. The node comes from `roofSceneNode(roof, floor, joined?)`, from `createSceneGraphDeriver()(project)`, and for a porch from `porchRoofNode(porch, floor)`. Samples: `sampleRoof(kinds, overrides)`, `SHED_KINDS`, `GABLE_KINDS` in `core/roof/roof-samples-test-support.ts` (10000 by 6000 mm, plate 2700, pitch 0.5).

- **RED cases:**
  - Shed roof, no wall under it (114 mm, centered). The wall on the high side `north` has one part. Its outside corners (y = 6057) have top 5728.5, its inside corners (y = 5943) top 5671.5, every bottom is 2700. The parts under the sloping sides `east` and `west` have equal tops across the thickness.
  - The same with a house wall whose outer face is on the north edge: the outside corners have top 5700, and the inside corners are lower by the thickness times the pitch.
  - Square gable roof: each piece gives one part of four corners. Both faces have the heights of the piece's ends, so the outside and inside corner at one distance along the edge are equal.
  - Skewed gable: outline (0,0), (10000,0), (10000,6000), (0,4000), eaves on the first and third side. Every corner of every part has as its top the lower of the two planes, each `2700 + 0.5 * distance` from its eave line. Some part has an outside and an inside top that differ.
  - Tiling, for each case above: the areas of the parts add up to the strip where the elevation has pieces, less the ground of the skewed case where the roof is not above the plate; no two parts overlap, and `outside` and `inside` sides lie on the two face lines and every other side is `end`.
  - Gable that ends on another roof: main roof 10000 by 6000 with gables east and west; cross gable with x from 3000 to 7000, y from -1000 to 1000, gables on the sides y = -1000 and y = 1000, eaves on x = 3000 and x = 7000, both on one floor with plates at 2700. The wall at y = 1000 has bottom 3171.5 at its inside face and 3228.5 at its outside face where the main roof forms the bottom. No corner has its top below its bottom.
  - The same pair with the plate of the cross gable at 3000: the bottoms at y = 1000 stay 3171.5 and 3228.5, and each top is `3000 + 0.5 * distance` from the eave line of the cross gable.
  - The same pair with both plates at 2700, the main roof on a floor at elevation 0 and the cross gable on a floor at elevation 300: the bottoms are 2871.5 and 2928.5 above the floor of the cross gable.
  - A gable end with no piece in the elevation (hidden by the other roof, or left to the other body of a shared line) still gives no wall.
  - Porch with a gable roof: parts of 114 mm on the edge line.
- **Sweeps and fixtures in the same RED step:** hand-built `GableWallNode` objects; grep `centerOffset:` and `gableWalls:` in `core`, `engine`, `bridge`, `editor`. Tests that spread a derived node need nothing.
- **GREEN approach:** for each piece of the elevation, take the rectangle from `fromMm` to `toMm` over the strip. Collect the own planes, and the bodies whose outline holds the middle of the piece on the edge line, less those that leave the wall (`holds` and `leavesWallTo` from `joined-gable-end-walls.ts`; do not copy the rule). The bottom surface is the plate or the lowest plane of such a body, whichever is highest; the planes run on past the other outline, so half of a wall never drops to the plate. Cut the rectangle by the lines where one surface passes another. Do this on world `HeightPlane`s with `clipBelow` from `roof-hidden-regions.ts`: each plane through `eaveHeightPlane`, the plate as a level plane at the floor elevation plus the plate height, and the host elevation taken off the finished corner heights. `heightPlaneAt(plane: HeightPlane, point: Point): number` gives the height of a plane at a point, `plane.base + dot(point, plane.gradient)`; put it right below `HeightPlane`. `roofSceneNode` hands `joined` on to `gableWallNodesOf`. Without it a roof has only its own planes and the plate, which come from `roofBody(roof, floor)`. Do not use `halfPlaneBelow` between bodies: it knows neither plate height nor floor elevation. `clipBelow` also handles two parallel planes, which `clipConvexPolygon` alone cannot. Where two surfaces are the same plane, own planes included, the first one takes the ground (`sharedIsBelow` is true only for the earlier one), so no part is made twice. Cut away the ground where the top is below the bottom, drop a part that nowhere rises above its bottom by more than `LENGTH_TOLERANCE_MM`, and name the sides by their distance from the edge line. Restricting the parts to the pieces keeps the rule for where a wall stands in one place.
- **Commits:** `test: expect a gable wall to follow the roof planes across its thickness` / `fix: derive the shape of a gable wall across its thickness from the roof planes over it`
- [ ] RED, GREEN, BLUE

### Task 3: The gable wall is drawn under the roofing

- **Behavior:** the mesh of a gable wall is built from its parts, so nothing of it stands above the roof. The node no longer has `pieces` (decision 2).
- **Test files:** `engine/scene/roof-gable-builder.test.ts`; `engine/scene/gable-wall-under-roof.test.ts` (new).
- **Implementer may touch:** `engine/scene/roof-gable-builder.ts`; `core/scene/roof-gable-walls.ts` (remove `pieces`); `core/index.ts` when the export of `GableWallPiece` has no reader left.
- **Public signatures:** `buildGableWalls(node: RoofSceneNode, materials: MaterialProvider, paint: Project['paint']): THREE.Group` as today: one mesh for each part, with the four groups `exteriorFace`, `interiorFace`, `junction`, `top` in this order. `GableWallNode` of Task 2 without `pieces`.
- **RED cases:**
  - Shed roof of Task 2: no vertex of the high gable wall is above the roof plane at its plan position, within `LENGTH_TOLERANCE_MM`, and the highest vertex of the inside face is at 5671.5.
  - The skewed gable and the gable that ends on another roof: the same two rules.
  - Square gable: the corners of each mesh, taken as a set, equal those of today for the sample roof (write the expected numbers out). The group count and the index counts that the file pins stay valid.
  - The outside and the inside face still give their surface when picked, the outside takes the finish of the wall under it, and the texture coordinates still come from the frame.
  - The top keeps the depth bias of its role. A wall with an empty `parts` list builds no mesh.
  - Each part is a closed solid: every edge of its triangles is used twice, compared by position and without the triangles that have no area.
- **Sweeps and fixtures in the same RED step:** every reader of `pieces` on a node moves to `parts`: the override helper and the flat-piece test in `engine/scene/roof-gable-builder.test.ts` (an empty `parts` list replaces the flat piece), "puts the faces of a 230 mm wall under the edge 115 mm on each side of the edge line" and "moves the wall to the inside of the edge by its center offset" in the same file, `middleOfGableWall` in `engine/scene/porch-cover-builder.test.ts`, `core/scene/roof-gable-walls.test.ts`, `heightAt` and `wallsHolding` in `core/scene/roof-node-gable-wall-on-shared-line.test.ts`, the five corner tops in `bridge/react/two-plane-roof-harness-fixtures.test.ts`. The two named tests override only `thickness` and `centerOffset` on a derived node, which changes nothing once the mesh comes from `parts`. They derive the node instead from a floor with a 230 mm wall under the east edge, centered on the edge in the first and with its outer face on the edge in the second; the expected x ranges stay. Grep `gableWalls` in tests for others. Tests of `GableEndWall.pieces` in `core/roof/` stay as they are.
- **GREEN approach:** replace the face lines by a walk over the corners and sides of a part: the cap is the polygon at the tops, `outside` and `inside` sides give the two faces, `end` sides and the polygon at the bottoms (facing down) give `junction`. Keep the corner order of the part, which starts at the outside of `from`. A part without an outside or inside side gives an empty section; check that an empty section keeps the group numbers.
- **Commits:** `test: expect no part of a gable wall to stand above the roof` / `fix: cut the top of a gable wall to the roof slope across its thickness`
- [ ] RED, GREEN, BLUE

### Task 4: An upper-story porch stops at the story below

- **Behavior:** decisions 3 to 5.
- **Test files:** `core/scene/porch-over-another-story.test.ts` (new), `core/porch/porch-deck.test.ts`, `core/model/story-below.test.ts` (new).
- **Implementer may touch:** new `core/model/story-below.ts`; `core/porch/porch-levels.ts`; `core/porch/porch-supports.ts`; `core/porch/porch-deck.ts`; `core/scene/porch-scene-node.ts` (context); `core/scene/porch-kind.ts` (context and cache entry); `core/index.ts`.
- **Public signatures:**

  ```ts
  // core/model/story-below.ts
  /** Whether a lower floor stands above ground and lies under `floor` (decision 5). */
  export function standsOverStory(
    floors: readonly Floor[],
    floor: Floor,
    gradeElevation: number,
  ): boolean

  // core/porch/porch-levels.ts
  export interface PorchContext {
    // as today, and:
    /** Whether the host floor stands over another story; left out means no. */
    overStory?: boolean
  }
  export interface PorchLevels {
    // as today, and:
    /** Where the piers start and the apron ends: grade, or the deck top over another story. */
    base: number
  }
  // core/scene/porch-scene-node.ts: PorchNodeContext gets the same optional `overStory`.
  ```

- **RED cases:**
  - Command route: a project with floors at 0 and 3000 mm (ceilings 2700), grade -500, and a porch of 8000 by 2400 mm on the upper floor with piers 750 mm high and a railing, derived with `createSceneGraphDeriver`. The porch node has no aprons; each pier runs from the deck top to 750 mm above the finished floor as today; the deck edge is the outline; the columns, railing, beam, ceiling, and roof equal those of the same porch derived at grade with `overStory` left out.
  - The same porch with `pierHeight` 0 has no piers and no aprons, and its columns start at the deck.
  - With a second porch on the ground floor under it, the lower porch keeps its apron and piers to grade, and the upper one has none.
  - The porch on the ground floor of a project with a basement (elevation -2400, ceiling 2200) and grade -500 keeps its apron and piers to grade. With the lower floor more than half out of the ground (ground floor at 1600, lower floor at -800 with ceiling 2300, grade 0) it has none.
  - `standsOverStory`: false for the only floor and for the lowest; true for floors at 0 and 3000; false for a split level at 0 and 1400; the two limits (exactly half above grade is false, exactly three quarters up is true); true for a third story; the order of the floors in the list does not matter.
  - A flight on the upper porch has the same treads as today, down to grade.
  - Warm deriver: change grade, the elevation of the lower floor, or its ceiling height across a limit, or delete the lower floor. The warm graph equals a fresh one each time. An edit to a wall of the lower floor keeps the porch node object.
- **Sweeps and fixtures in the same RED step:** the `toEqual` of `porchLevels` in `core/porch/porch-deck.test.ts` gets `base`; `core/scene/overlapping-roof-bodies-reference-test-support.ts` builds porch contexts for all floors and must pass `overStory`; the cache sweep in `core/scene/porch-kind.test.ts`. The contexts in `editor/elements/porch/` and `bridge/react/porch-ghost-harness-fixtures.ts` read only the grade and stay as they are.
- **GREEN approach:** `base` is `deckTop` over a story and grade otherwise. In `porch-supports.ts` and `porchAprons`, the question "above grade" becomes "above `base`". That alone removes the apron and the short piers, because the deck bottom is below the deck top. `porchDeck` sets the edge back only for piers that rise through the deck, not for pedestals on it. Steps keep `grade`. Add `overStory` to the cache entry and to `isCurrent`. The two fractions are named constants.
- **Commits:** `test: expect an upper-story porch to have no skirt and no piers over the story below` / `fix: stop the skirt and piers of an upper-story porch at its deck`
- [ ] RED, GREEN, BLUE

### Task 5: The horizon is level after Top down

- **Behavior:** decision 6.
- **Test files:** `bridge/react/level-camera-after-a-view.test.ts` (new), `bridge/react/fit-camera.test.ts`.
- **Implementer may touch:** `bridge/react/fit-camera.ts`.
- **Public signatures (all exist):** `applyCameraPose(camera: FittableCamera, pose: CameraPose): void`; `cameraPresetPose(preset, bounds, viewport)` from core; `createOrbitController(camera, element)` from `engine`; `PerspectiveCamera` from `engine/testing`; `seedWalkState(camera, floorElevationMm)` and `stepWalkFrame(ctx, delta)` from `./walk-session`. The pane and the drag events are set up as in `engine/scene/orbit-controls.test.ts` (that file uses the secondary button; an orbit uses the primary one).
- **RED cases:** with a real camera, apply the `top` pose, aim the orbit controls at its target, then
  - drag to the side and up. The camera's right direction has no vertical part, and its up direction points upward. Repeat for each quarter turn.
  - before any drag, plan north is at the top of the picture (the camera's up direction points along world -Z), and it still is after the first update of the controls, within 0.001.
  - start a walk from it: the seeded heading is north, and after a step the horizon is level. After a look of a quarter turn it is still level.
  - apply `top`, then `front`: level, as today.
- **Sweeps and fixtures in the same RED step:** "snaps the camera to the explicit pose" in `fit-camera.test.ts` expects one call of `up.set`. It now expects the pose's up before `lookAt` and world up as the last call. The two tests for a pose without its own up stay.
- **GREEN approach:** after `lookAt`, set `camera.up` back to world up when the pose had its own. The quaternion stays. Update the comment on the function.
- **Commits:** `test: expect a level horizon in an orbit and a walk after Top down` / `fix: put the camera's up direction back after a view with its own up`
- [ ] RED, GREEN, BLUE

### Task 6: The depth range follows the model and the walker

- **Behavior:** decisions 7 and 8. Two drafts share this cause.
- **Test files:** `core/scene/camera-framing.test.ts`, `bridge/react/scene-depth-range.test.tsx` (new).
- **Implementer may touch:** `core/scene/camera-framing.ts`; `core/index.ts`; new `bridge/react/scene-depth-range.tsx`; `bridge/react/scene-camera-rig.tsx`; `bridge/react/walk-session.ts` and `bridge/react/walk-camera-controls.tsx` (only to share the stop distance as an exported constant).
- **Public signatures:**

  ```ts
  // core/scene/camera-framing.ts
  /** How close the eye can come to a surface, and the picture it looks through. */
  export interface EyeClearance {
    distance: number
    viewport: CameraViewport
  }
  /** The planes for a scene box; null for no box or one with no size. */
  export function sceneDepthRange(
    bounds: Bounds3 | null,
    clearance?: EyeClearance,
  ): { near: number; far: number } | null

  // bridge/react/scene-depth-range.tsx
  /** Keeps the near and far planes of the live camera on `bounds`; never moves the camera. */
  export function SceneDepthRange(props: { bounds: Bounds3 | null; walking: boolean }): null

  // bridge/react/walk-session.ts
  export const WALK_RADIUS_MM = 250
  ```

- **RED cases:**
  - Core, no clearance: `cameraDepthRange` of the diagonal. Null or zero-size box: null.
  - Core, clearance 250, field of view 50 degrees, aspect 2: for a diagonal of 40000 the near plane is about 155.7 and `far` is 160000; for a diagonal of 5000 it stays 50. For aspects 0.5, 1, 2, and 3, the corner of the near plane is closer to the eye than 250.
  - Component, with the mocked `useThree` and the recording camera of `scene-camera-effects.test.tsx`: the user has steered, and `bounds` grows from the box of one floor to a box ten times as long. `near` and `far` are those of the new box, `updateProjectionMatrix` ran, a frame was requested, and `position.set`, `lookAt`, and `up.set` were not called.
  - `walking` turned on over a large box lowers `near`; turned off gives the framing value again. A resize to a wide pane during a walk lowers it further.
  - Null bounds change nothing. A render with the same box requests no frame.
  - With `PresetCamera` before it in one tree, a preset request during a walk leaves the walk's near plane.
  - Rig: `SceneCameraRig` gives it the box of everything drawn (`framed.bounds`, not `framingBounds`) and `walking` true only in walk mode.
- **Sweeps and fixtures in the same RED step:** `bridge/react/scene-camera-rig.test.tsx` mocks `./scene-depth-range` like the other camera modules. Grep `scene-camera-effects` in tests for another mount of the rig.
- **GREEN approach:** a layout effect without a dependency list in the new component, mounted after `PresetCamera`: compute the range, return when both planes are equal to the camera's, else set them, update the projection, and request a frame. Near is the smaller of the framing value and `0.9 * distance / sqrt(1 + tan(fov / 2)^2 * (1 + aspect^2))`. `withDepthRangeOf` uses `sceneDepthRange`, so one function decides the range. `FrameCamera` and `PresetCamera` keep setting it with the pose.
- **Commits:** `test: expect the depth range to follow the model and the walker` / `fix: keep the near and far planes on the drawn model whoever steers the camera`
- [ ] RED, GREEN, BLUE

### Task 7: Every copy of a rigged model is drawn in its place

- **Behavior:** decision 10.
- **Test files:** `engine/scene/rigged-furniture-model.test.ts` (new), with its glTF builder in `engine/scene/rigged-model-test-support.ts` (new).
- **Implementer may touch:** new `engine/scene/bake-rest-pose.ts`; `engine/scene/furniture-model.ts`.
- **Public signatures (all exist):** `parseFurnitureModel(bytes: Uint8Array): Promise<THREE.Object3D>`; `buildFurnitureModelGroup(model: THREE.Object3D, node: FurnitureSceneNode): THREE.Group`; `reconcileSelectionOutline(root, selectedIds, group)`; `pickScene(raycaster, root)`. The furniture builder places `template.clone(true)` for each piece, and the test does the same.
- **Test data:** an in-memory glTF as in `bridge/react/furniture-model-unusable-geometry.test.ts`: a box of 1 by 2 by 1 m, two joints, all vertices weighted to the second joint, whose pose moves the box 3 m along x and turns it a quarter turn, so the posed shape differs from the stored one. Add normals and one material. A second mesh in the file has no skin.
- **RED cases:**
  - Two pieces from one parsed model, 5 m apart, one turned by 30 degrees. The drawn vertices of each (through `getVertexPosition` and `matrixWorld`) fill its own footprint and height, not the other's.
  - Moving one piece does not move the other.
  - A ray down on each piece hits it, and a ray at the place of the stored, unposed box hits nothing.
  - The selection outline of a piece lies on its drawn box.
  - The normals turn with the pose: a face that points along world x after the turn has a normal along x.
  - The parsed model holds no skinned mesh, and its meshes keep names and materials. The mesh without a skin is the same object with the same geometry. Parsing a model with no skin gives the same tree as today.
  - The same rigged box with its positions stored as normalized 16-bit integers (`KHR_mesh_quantization`) fills its footprint and height. Stored values run from -1 to 1 and a skinned mesh ignores the transform of its own node, so the scale back to meters goes into the inverse bind matrices. The pose moves the box past 1, where a value written back as an integer would wrap.
  - The replaced geometry and the skeleton are disposed. A model whose posed shape is flat still rejects with `UnusableFurnitureModelError`.
- **Sweeps and fixtures in the same RED step:** none. A model with bare morph targets and no skin is outside this task.
- **GREEN approach:** in `parseFurnitureModel`, before `hasUsableGeometry`: update the world matrices, and for each skinned mesh make a plain mesh with a cloned geometry whose positions come from `getVertexPosition` and whose normals and tangents take the blended bone matrix, normalized. Write the posed positions, normals, and tangents into new `Float32BufferAttribute`s. Do not write into the cloned attributes, which can be normalized integers or interleaved. Drop the skin and morph attributes, compute the box and sphere again, move over name, transform, children, `userData`, and material, put it in the place of the old one, and dispose the old geometry and the skeleton once all meshes are done, since meshes can share both. Bones stay as empty nodes.
- **Commits:** `test: expect every copy of a rigged furniture model in its own place` / `fix: fix a rigged furniture model in its rest pose when it is read`
- [ ] RED, GREEN, BLUE

### Task 8: The outline follows an open door

- **Behavior:** decision 11.
- **Test file:** `engine/scene/selection-outline-of-moving-parts.test.ts` (new).
- **Implementer may touch:** `engine/scene/selection-outline.ts`.
- **Public signatures (all exist):** `createSelectionOutlineGroup()`, `reconcileSelectionOutline(root, selectedIds, group)`, `applyOpeningPose(root, node, pose)`; support in `engine/scene/opening-motion-test-support.ts` (`singleSwingDoor`, `doubleHungWindow`, `rootWith`, `fillOf`, `worldBoxOf`, `expectSameBox`).
- **RED cases:** put the root and the outline group in one scene, group first and then root first. After each step call `scene.updateMatrixWorld()` once, as the renderer does for a frame. Then read the outline from the `matrixWorld` that each line has at that moment, applied to its positions, as `outlineOf` in `selection-outline-band.test.ts` does, but without the `group.updateMatrixWorld(true)` of that helper. Do not use `worldBoxOf` or `Box3.setFromObject` on the outline: both update its matrices, so they would hide an outline that is one frame late. Read the outline before the box of the door; `worldBoxOf` is right for the door's meshes.
  - Select the shut door, then swing it open: the world box of the outline equals that of the door's meshes. Swing it shut: again.
  - Stop halfway through: equal. This is the last frame of a movement, so an outline one frame late fails.
  - Select a door that is already open: equal.
  - Double-hung window, one sash raised: equal, and the outline of the fixed parts has not moved.
  - Clearing the selection removes the lines and disposes their geometry. A selected wall has the outline of today.
- **Sweeps and fixtures in the same RED step:** none.
- **GREEN approach:** each line keeps its source mesh and takes its world matrix when its own is updated: bring the source up to date with `updateWorldMatrix(true, false)`, then copy `matrixWorld`. Override both `updateMatrixWorld` and `updateWorldMatrix` of the line: the renderer calls the first, and measuring code calls the second, which would otherwise write the line's own stale matrix over the copy. No frame callback in the bridge, so the order of the callbacks does not matter. The aim outline stays as it is.
- **Commits:** `test: expect the selection outline to follow a door that opens` / `fix: move the selection outline with the part that it traces`
- [ ] RED, GREEN, BLUE

### Task 9: Walk keys leave text fields and shortcuts alone

- **Behavior:** decision 12.
- **Test files:** `bridge/react/walk-keys-and-fields.test.tsx` (new), `bridge/react/text-entry.test.ts` (new).
- **Implementer may touch:** new `bridge/react/text-entry.ts`; `bridge/index.ts`; `bridge/react/walk-session.ts`; `bridge/react/walk-camera-controls.tsx`; `editor/plan/keyboard-guard.ts` (it imports the moved functions and exports `isTextEntry` as before).
- **Public signatures:**

  ```ts
  // bridge/react/text-entry.ts, moved from editor/plan/keyboard-guard.ts
  export function isTextEntry(target: EventTarget | null): boolean
  export function isToggleInput(target: EventTarget | null): target is HTMLInputElement
  // new, for the walk keys
  /** Whether the target is a field that takes letters: a text entry, and not a radio, checkbox, or range input. */
  export function takesLetters(target: EventTarget | null): boolean
  ```

  `walkKeyHandlers(session): { onKeyDown, onKeyUp }` as today. `WalkCameraControls` is mounted as in `bridge/react/walk-frame-step.test.tsx`.

- **RED cases:** walk mode on, a text field beside the view. The events are real `KeyboardEvent`s that bubble from the focused element.
  - W, A, S, D, E, and R typed in a text field, a text area, a list, and an editable region: the walker does not move over the next frames, no door toggles, none closes, and the event is not prevented. After focus returns to the page, W walks.
  - With a checkbox, a radio button, a range slider, or an ordinary button in focus, W walks. The Time of day and Cloud cover sliders keep the focus after a drag, and a user can change the light during a walk.
  - Command+S, Control+R, and Alt+D do nothing. Shift+W walks.
  - W held, then Command pressed: the walk stops. Browsers send no key release for W while Command is held, so the test sends none. The walk stays stopped after Command is released.
  - W held, then a click puts the focus in a field and W is released there: the walk stops.
  - Losing the window focus still stops the walk.
- **Sweeps and fixtures in the same RED step:** `editor/plan/keyboard-guard.test.ts` keeps its cases and import path. The handler tests in `walk-camera-controls.test.ts` pass event objects; give them a `target` if they lack one.
- **GREEN approach:** `onKeyDown` first clears the movement flags when the pressed key is Meta, Control, or Alt, then returns when a modifier is held or `takesLetters(target)` is true. `isTextEntry` and `isToggleInput` keep their answers for the editor, where a slider still owns its keys. `onKeyUp` always clears its flag. The frame request in `startWalk` may stay. Do not copy the guard: the editor imports it from `bridge`.
- **Commits:** `test: expect walk keys to do nothing in text fields and with a modifier held` / `fix: keep walk keys away from text fields and browser shortcuts`
- [ ] RED, GREEN, BLUE

### Task 10: A failed furniture model is asked for again

- **Behavior:** decision 13.
- **Test files:** `bridge/react/furniture-model-cache.test.ts`, `bridge/react/use-furniture-model-cache-retry.test.tsx` (new), `storage/assets/user-source.test.ts`.
- **Implementer may touch:** `bridge/react/furniture-model-cache.ts`; `bridge/react/use-furniture-model-cache.ts`; `session/assets/user-library.ts`; `storage/assets/user-source.ts`.
- **Public signatures:**

  ```ts
  // session/assets/user-library.ts
  export interface UserLibrary {
    put(bytes: Uint8Array, meta: UserAssetMeta): Promise<LibraryItem>
    /** Calls the listener with the content hash of each file once it is stored; returns the unsubscribe. */
    onAdded(listener: (contentHash: string) => void): () => void
  }
  // bridge/react/furniture-model-cache.ts, in FurnitureModelCache
  /** Loads a failed model once more; for one still loading, once more if that load fails. */
  retry(contentHash: string): void
  /** The same for every model that has failed. */
  retryFailed(): void
  ```

  `useFurnitureModelCache(graph)` keeps its signature and reads the library from `useUserAssetSource()`, which is null without a provider.

- **RED cases:**
  - Cache: a failed model that is retried goes to `loading`, then `ready`, with a notice each time the status settles. It can fail again and be retried again. `retry` of an unknown or ready hash does nothing. `retry` during a load that fails runs one more load; during a load that succeeds, none. `request` of a failed hash still loads nothing. `retryFailed` keeps the limit on loads at one time. Nothing happens after `dispose`.
  - Source: `put` calls the listeners after the file can be read and the item is listed, also when the same file is put again. An unsubscribed listener is not called. A `put` that fails calls nobody.
  - Hook, with a stand-in registry that first misses and then has the bytes: two pieces of one missing model fail; the library reports the hash; both get the model, with one load. A report of another hash loads nothing.
  - Hook: a new piece with a failed model asks once more; two new pieces of that model ask once together. A new piece whose model has no entry yet, or is still loading, causes one load and not two, also when that load fails. Moving, renaming, or removing a piece, and a render with the same graph, ask nothing. The same after the first graph of a project.
  - Hook: showing another floor and coming back, or switching to the whole building and back, asks nothing for a model that failed before. In these cases the other floor has pieces of other models only. When a floor that was never shown has a piece of the failed model, its first showing asks once and later ones ask nothing.
  - Hook: the window event `online` asks again for the failed models in the project.
  - Hook: a file that cannot be parsed is read once for each such event, never in a loop.
  - Unmounting removes both subscriptions. Without a library provider the hook works as today.
- **Sweeps and fixtures in the same RED step:** objects typed as `UserLibrary` (grep `UserLibrary` and `useUserAssetSource` in tests, stories, and `app/`). Most tests use the real `UserSource` and need nothing. `use-furniture-model-cache.test.tsx` renders without a provider and stays.
- **GREEN approach:** a failed entry keeps its reference, so `retry` needs only the hash. A small set in the cache state holds the hashes to try again after the load in flight. The hook subscribes in the effect that makes the cache. The graph it receives holds only the shown floor or the whole building (`use-framed-scene.ts`), so comparing with the last graph would ask again on every floor switch. Keep the set of every piece id seen since the cache was made, start it again with a new cache, and never take an id out. In the graph effect, first retry the model of each id that is not in the set, and only when its entry is `failed` at that moment, then add the ids, then `request` as today, which loads a model that has no entry. A model in flight gets no retry here, or a broken file would be read twice. `UserSource` calls the listeners as the last step of `put`.
- **Commits:** `test: expect a failed furniture model to load after its file arrives` / `fix: load a failed furniture model again when its file or the connection comes back`
- [ ] RED, GREEN, BLUE

---

## After the cycles (coordinator)

**Pictures.** Refresh for darwin and linux only what moves, after looking at each difference. Expected, not run: `scene-every-roof-building`, `scene-every-roof-building-rear`, and `scene-joined-roofs` (a gable that ends on another roof), and porch scenes with a gable end that ends on the house roof. No fixture has a porch on an upper story, a high shed gable, or a visible underside of a finished roof, so no baseline guards Tasks 1, 3, and 4. Add one scene for them: an invented two-story house with a finished shed roof seen from below the eave, one gable that is not square, and a porch on each story, `scene-shed-roof-upper-porch-webgl.png`, with its fixture in `bridge/react/` and its entry in `e2e/tests/scene-visual-regression.spec.ts`. Porch floors, story pictures, and the plan do not change.

**Browser journeys.** `e2e/tests/scene-camera-presets.spec.ts`: Top down, then an orbit drag, then a walk, has a level horizon. `e2e/tests/scene-navigation.spec.ts`: in split view during a walk, type a room name with the letters w, a, s, d, e, r; the walker and the doors stay, and the name is complete. A second journey imports a missing model file and sees the gray box of the failed model replaced without a reload (a file made for the test). Run `scene-camera-fit`, `scene-camera-controls`, `scene-orbit-pivot-holds`, `scene-furniture-model-swap`, and `journeys/scene-view-switch-keeps-state` as they are.

## For the 0.6.0 branches

They are rebased onto this work later. Read from their commits of 2026-12-25. Each rebase takes these files with care and then runs the new tests of this plan.

- `core/scene/roof-gable-walls.ts`, branch `feat/draw-the-outdoor-faces-of-a-wall`. It replaces `outsideFallback` with the required list `outsideFallbacks` and builds the node in one `return`. Keep that, add `parts`, and leave `pieces` out.
- `engine/scene/roof-gable-builder.ts`, same branch. Its one changed line, `surfaceDrawnAs(context.paint, [wall.outside, ...wall.outsideFallbacks])`, goes into the new section code. In the tests, `eastWallOnly`, `groupOfRole`, `nameOfGroup`, and `pickFrom` moved to `engine/scene/roof-node-test-support.ts` and two cases to `roof-gable-cladding.test.ts`; carry the changes that Task 3 made to them over there.
- `core/scene/roof-scene-node.ts`, branches `fix/cut-wall-tops-to-the-roof` (adds `wallCover`) and `feat/add-box-gutters-to-porch-roofs` (a comment). Keep both, and keep `joined` in the call of `gableWallNodesOf`.
- `core/roof/roof-hidden-regions.ts` and `core/roof/joined-gable-end-walls.ts`, branch `fix/cut-wall-tops-to-the-roof`. It adds the same `heightPlaneAt` in the same place, so one copy goes, and uses it in `otherAlongEdge`. The exports of `clipBelow`, `leavesWallTo`, and `holds` stay.
- `core/scene/porch-kind.ts`, same branch. It adds `roofLimits` to the cache entry, the context, `isCurrent`, and the call in the deriver. `overStory` goes into the same four places. Keep both.
- The record of that branch (ADR-0297) says in decision 12 that gable walls do not change because their top lies in the roof plane. That is not so on the high side of a shed and under a gable that is not square. Correct the sentence there and name ADR-0322. After the rebase the top of a gable wall is right, so the planned test that no wall stands above the roof can include gable walls.
- `core/porch/porch-deck.ts` and `core/porch/porch-deck.test.ts`, branch `feat/choose-porch-materials`. It adds `material` to `PorchDeck`; Task 4 changes the setback of the edge in the same function and the levels in the same test file. The plan for stone steps works on the steps, which keep `grade` and not `base`.
- `core/scene/porch-scene-node.ts`, branch `feat/finish-a-porch-from-the-inspector`. It changes the types of the surfaces only; `overStory` stays in `PorchNodeContext`. That branch lists a part only when the porch draws it, so an upper porch without piers offers no Piers row.
- `engine/materials/surface-material-provider.ts`, branch `feat/give-a-room-its-own-finish`. It looks finishes up with `shownSurfaceKey` and rewrites the comments that Task 1 corrects; `basePaintedParameters` is not touched there. Any branch that draws one surface in two roles has to check that they agree in sides, bias, and blending, or put the role into the cache key. The branch of the outdoor faces draws the finish of a story on `exteriorFace` and `interiorFace`, which agree.
- `fix/correct-gable-ends-and-roof-plan-fill` changes which edges are gables and shares only `core/index.ts` with this plan.
- Pictures of a 0.6.0 branch are taken again after the rebase. None from before it can be kept for a scene that this plan moves.

## Open questions and their defaults

1. What carries an upper porch? Default: the house or the porch drawn below it. No posts to the ground.
2. Do raised piers stay on an upper porch? Default: yes, as pedestals on the deck.
3. Does an upper porch over a basement that is mostly above ground count as over a story? Default: yes, from more than half its ceiling height above grade.
4. When is a failed model asked for again? Default: file added, new piece placed, browser online again.

## Left out

- Textures that failed to load: #1149.
- Grade that slopes: #1423. A house on a slope still has one grade for every porch.
- The flicker of the corner of a shed roof has a draft of its own and another cause.
- Posing or animating a rigged model, and models with morph targets but no skeleton.
- The near plane in front of an open door leaf, through which the walker can pass today.
- Moving the walk keys to the keyboard router: #1520 and #1521.
- A field for what carries an upper porch, and steps from it to the ground in more than one flight.
