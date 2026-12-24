# Cut Wall Tops to the Roof Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review` with `pnpm green:proof --commit HEAD` in the background, then `/refactor` or an empty marker commit.

**Goal:** In the 3D view no wall stands above the roofing over it. The top of each wall, junction fill, and bay head band is cut to the roof surface, and the roof, the eaves, the trim, and the room ceilings stay where they are (issue #1342).

**Architecture:** A roof node gives the surface it puts over walls: its drawn roofing pieces and box gutter floors, cut back at the walls it ends against. The scene graph derives the walls after the elements and gives a wall node an optional `topCut` where that surface is below its flat top. One core function returns the top over a piece of ground, and the four engine wall builders use it. The engine lowers cut tops by 0.1 mm.

**Tech Stack:** TypeScript, Vitest, Three.js (engine only), React (one notice text), Playwright (scene baselines), Storybook (two story baselines).

**Design:** `docs/knowledge/decisions/ADR-0297-the-top-of-a-wall-is-cut-to-the-roof-over-it.md`. Read it first; "decision N" below means its numbered decisions. Names in backticks that the ADR calls working names (`topCut`, `wallCover`, `wallTopOver`) may change in review; keep them the same across tasks.

## Global Constraints

- The roof does not move (decision 1). No task changes a roof height, an eave, trim, a ceiling, or a harness fixture's project.
- `core/` imports no React and no Three.js; `engine/` is the only Three.js importer; `core/` cannot import `engine/`.
- `wallHeight(node)` and `WallSceneNode.height` keep their meaning (the flat height). `core/roof/sides-against-walls.ts` must keep reading the flat height.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers. `engine/scene/wall-builder.ts` is already over 300 lines, so new engine code goes into new modules and `wall-builder.ts` only shrinks or delegates.
- No em-dashes in new text; US spelling; no names of other planner products; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no milestone tags, no trailers, no AI mentions. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Lane rules: commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand; never run `git stash`; node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`).
- `refactor:` commits never edit test bodies. A test fix from review lands as `test:`.
- ADR number: only ADR-0297. If a second record seems needed, stop and report.

## Probe results this plan relies on (2026-12-24)

A throwaway test (not committed) compared the flat wall top with the lowest drawn roofing piece over the wall, for every harness fixture with a roof. Millimeters the wall stands above the roofing at the worst sampled point (corner miters were not sampled):

| Fixture                                                                                                | Walls that must be cut                                                                     | Walls that must keep the flat top                                                           |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| `hip-roof`, `hip-roof-finishes`, `chimney-roof`, `porch-roof-join`, `porch-mansard`                    | all four house walls, 28.5                                                                 | none                                                                                        |
| `gable-roof`                                                                                           | south and north (eave walls), 28.5                                                         | none (gable walls are separate meshes)                                                      |
| `joined-roofs`                                                                                         | `wing-south`, `wing-north`, seven upper walls, 28.5                                        | `ground-5` (200, the wing roof ends against it); upper walls over the wing roof             |
| `porch-wrap-around`, `porch-mansard-wrap-around`                                                       | east and north, 28.5                                                                       | south and west (700, attached porch edges)                                                  |
| `canted-bay-roof`                                                                                      | `ground-1` to `ground-3`, `upper-0` to `upper-3`, 28.5                                     | `ground-0`, `ground-4` (141.42, the bay eave runs into them); upper walls over the bay roof |
| `every-roof-building`, `every-roof-building-rear`                                                      | `wing-1` (300, garden wall under the eave), `wing-back-0` (75, outline on its center line) | every other wall                                                                            |
| `edge-courtyard-roof`                                                                                  | `yard-west`, `yard-east`, 300                                                              | every other wall                                                                            |
| `story-joint`, `story-joint-interior`, `story-joint-painted`                                           | none                                                                                       | `main-0` (243, attached porch edge)                                                         |
| `porch`, `porch-steps-ghost` (both), `porch-inside-corner`, `two-plane-roof-house`, `box-gutter-house` | none (0)                                                                                   | all                                                                                         |

28.5 is half of the 114 mm wall times the pitch 0.5. Outlines on outer wall faces give 0.

## Review Focus

1. Clause B is a geometric clip, not a per-wall exemption: at the corner of a wrap-around porch the end of the neighbor wall inside the attached wall keeps its flat top (Task 3).
2. A cap piece must not span a valley: the invariant test checks edge midpoints and centroids of top triangles, not only corners (Task 9).
3. The cap and the faces share corners: no T-junction along a long face, on the prism path and on the opening path (Tasks 5 and 6).
4. A wall that no roof cuts yields a node without `topCut` and a mesh equal to today's, vertex for vertex (Tasks 4, 5, 9).
5. A furniture move or an edit to a roof that covers no part of a wall keeps that wall node object, so the floor's wall group is not rebuilt (Task 10).

---

## Part A: the surface and the cut (core)

### Task 1: The top over a piece of ground

- **Behavior:** `wallTopOver(polygon, flatHeight, pieces)` returns convex parts that tile `polygon`, each with a height at every corner: the flat height where no piece is lower, else the lowest piece. Pieces that overlap give the lower one. Two equal pieces in one plane give one layer. A piece whose surface crosses the flat height is split on the crossing line. A piece below the flat height by `LENGTH_TOLERANCE_MM` or less cuts nothing. No pieces gives one flat part equal to the polygon.
- **Test file:** `core/scene/wall-top.test.ts`.
- **Implementer may touch:** new `core/scene/wall-top.ts`; may read and reuse `core/geometry/convex-clip.ts`, `core/geometry/convex-subtract.ts`, `core/geometry/convex-parts.ts`, `core/roof/keyed-region-clip.ts` (`halfPlaneBelow`), `core/geometry/tolerance.ts`.
- **Fixtures to update:** none.
- [ ] RED, GREEN, BLUE

### Task 2: A roof node gives the surface it puts over walls

- **Behavior:** a roof node carries `wallCover`: its drawn roofing pieces (`planes[].pieces`, after the bodies are joined) and its gutter floors (`gutters.floors`), as convex pieces with heights above the host floor. Soffits, fascias, gable walls, and trough sides are not in it. A porch node gives the cover of each of its roof nodes. Cases: one hip roof; two joined roofs (the hidden region of one is absent); a roof with a box gutter (the trough floor is there, below the roofing).
- **Test file:** `core/scene/roof-wall-cover.test.ts`.
- **Implementer may touch:** new `core/roof/wall-cover.ts`; `core/scene/roof-scene-node.ts` (the field and its derivation); `core/scene/porch-roof-node.ts`.
- **Fixtures to update:** any hand-built `RoofSceneNode` literal in tests and test-support files if the field is required. Prefer an optional field so that hand-built literals stay valid; grep `kind: 'roof'` in `core`, `engine`, `bridge`, `editor` before the RED step.
- [ ] RED, GREEN, BLUE

### Task 3: The surface stops at the wall the roof ends against

- **Behavior:** decision 6. For each `abutting` edge (attached porch edges included), the cover is clipped by the half-plane on the roof's side of the nearest face of each host-story wall that is parallel to the edge, holds the edge line in its body or on a face, and overlaps the extent of the roof's eave footprint along that line. Cases: edge on the wall face (cover unchanged); edge on the center line (the half thickness inside the wall is gone); a wrap-around porch corner (the end of the neighbor wall inside the attached wall is not covered); a bay roof whose eave overhang runs into the house wall beside the bay (no cover over the house wall); a non-parallel wall or a wall of another story (no clip); the cached roof kind and porch kind derive the node again when the thickness or path of such a wall changes.
- **Test file:** `core/scene/roof-wall-cover-at-abutted-walls.test.ts`.
- **Implementer may touch:** `core/roof/wall-cover.ts`, `core/scene/roof-scene-node.ts`, `core/scene/roof-kind.ts` (`floorKeyOf`), `core/scene/porch-roof-node.ts` (it derives the porch roof with `walls: []` today; the cover needs the real walls of the floor), `core/scene/porch-kind.ts` (cache key).
- **Fixtures to update:** none expected. If the porch cache key has a sweep test, extend it in the RED step.
- [ ] RED, GREEN, BLUE

### Task 4: The cut of one wall

- **Behavior:** `wallTopCut(wall, covers)` returns the `topCut` of a flat wall node, or `undefined`. It reads covers of roofs on the wall's story and on stories above it only (decision 5; a cover carries the elevation of its host floor, and heights are converted to the wall's floor). The region is the wall's center-line rectangle at full thickness, lengthened at each end by `MITER_LIMIT` times half the thickness. The result is the cut parts of `wallTopOver` over that region, with exact roof heights (no 0.1 mm). `undefined` when no part is cut. `WallSceneNode` gains the optional field `topCut`.
- **Test file:** `core/scene/wall-top-cut.test.ts`.
- **Implementer may touch:** new `core/scene/wall-top-cut.ts`; `core/scene/scene-graph.ts` (the type and the optional field only).
- **Fixtures to update:** none (the field is optional).
- [ ] RED, GREEN, BLUE

## Part B: the meshes (engine)

Tests in this part build wall nodes by hand with a `topCut`. The scene graph does not set the field until Task 9, so no screenshot moves in this part.

### Task 5: A wall without openings is built to its cut

- **Behavior:** `buildWallPrism` on a node with `topCut` builds a cap of one flat piece for each part of `wallTopOver` over the mitered footprint, role `top`, with cut parts lowered by `SLAB_SIDE_FACE_INSET_MM`. Each long face and end face ends at the cap edge above it and shares its corners. A node without `topCut` gives the same positions as before. Cases: one sloped plane across the outer half; a hip corner (two planes); a cut that ends partway along the wall (a vertical step face of role matching the wall face).
- **Test file:** `engine/scene/wall-prism-top-cut.test.ts`.
- **Implementer may touch:** new `engine/scene/wall-cut-top.ts` (shared by Tasks 5 to 8); `engine/scene/wall-prism.ts`.
- **Fixtures to update:** none.
- [ ] RED, GREEN, BLUE

### Task 6: A wall with openings is built to its cut

- **Behavior:** `buildOpeningWallMesh` on a node with `topCut`: each long face follows its own top line; a void that reaches above the top line of a face is clipped by it (decision 13); reveals line only the part of a void under the lower of the two top lines; the cap is as in Task 5. A node without `topCut` gives the same positions as before.
- **Test file:** `engine/scene/wall-builder-top-cut.test.ts`.
- **Implementer may touch:** new `engine/scene/wall-opening-cut-top.ts`; `engine/scene/wall-cut-top.ts`; `engine/scene/wall-builder.ts` (delegation only; the file must not grow); `engine/scene/wall-aperture-union.ts` only if `wallOutsideApertures` needs a polygonal outline case it does not already take.
- **Fixtures to update:** none.
- [ ] RED, GREEN, BLUE

### Task 7: A junction fill is built to the cuts of its walls

- **Behavior:** the fill where three or more walls meet takes the `topCut` pieces of all its incident walls and builds its cap and sides like Task 5. With no cut wall it is unchanged.
- **Test file:** `engine/scene/junction-fill-top-cut.test.ts`.
- **Implementer may touch:** `engine/scene/junction-fill-builder.ts`, `engine/scene/wall-cut-top.ts`, `engine/scene/wall-builder.ts` (`buildJunctionFills`, `fillHeight` call site only).
- **Fixtures to update:** none.
- [ ] RED, GREEN, BLUE

### Task 8: A bay head band is built to the cut of its wall

- **Behavior:** the band over the head of a bay is cut like the wall it belongs to and never ends below the head height (a band that would have no height is not built).
- **Test file:** `engine/scene/wall-head-band-top-cut.test.ts`.
- **Implementer may touch:** `engine/scene/wall-head-band.ts`, `engine/scene/wall-cut-top.ts`.
- **Fixtures to update:** none.
- [ ] RED, GREEN, BLUE

## Part C: the scene graph and the proof

### Task 9: No wall stands above the roof over it, in any fixture

- **Behavior:** `assembleSceneGraph` gathers the covers of the element nodes through a new optional kind hook `wallCover` (modeled on `roomCut`; the roof kind and the porch kind supply it) and gives each wall node its `topCut` (Task 4). Both the pure projection and the cached deriver do this, and the parity test stays green.
- **Test file:** `bridge/react/wall-tops-under-roofs.test.ts`. For every entry of `HARNESS_FIXTURES` whose graph holds a roof node or a porch with a roof (assert the list is not empty and names `hip-roof`, `joined-roofs`, `canted-bay-roof`, `porch-wrap-around`, `every-roof-building`, `edge-courtyard-roof`, `box-gutter-house`, `story-joint`):
  1. build the walls of each floor with `buildFloorWalls` and collect every mesh (walls, fills, head bands);
  2. for every corner, edge midpoint, and centroid of every triangle, no point is above the lowest `wallCover` piece over it (covers of the same story and of stories above), within `LENGTH_TOLERANCE_MM`;
  3. the walls in the "must be cut" column of the probe table have their highest point at the outer face lowered by the listed amount plus 0.1 mm;
  4. the walls in the "must keep the flat top" column have every top corner at the flat height, and their nodes have no `topCut`;
  5. the fixtures of the last table row have no wall node with `topCut`.
- **Implementer may touch:** `core/elements/element-kind.ts` (the hook), `core/scene/roof-kind.ts`, `core/scene/porch-kind.ts`, `core/scene/scene-graph-assembly.ts`, `core/scene/scene-graph.ts` (`PURE_NODE_DERIVATIONS`), `core/scene/scene-graph-deriver.ts`, `core/scene/wall-node.ts`. New code that would push `scene-graph-assembly.ts` or `scene-graph-deriver.ts` over 300 lines goes into a new module beside `core/scene/room-cut.ts`.
- **Fixtures to update (same RED step):** tests that read walls of roofed fixtures or projects and compare whole nodes or vertex counts. Known candidates: `bridge/react/every-roof-harness-fixtures.test.ts`, `bridge/react/harness-fixtures.test.ts`, `bridge/react/bay-and-bow-harness-fixtures.test.ts`, `core/scene/scene-graph-deriver-parity.test.ts`, and any sweep over `ElementKind` members in `core/elements/element-kind.test.ts` and `core/elements/builtin-kinds.test.ts`. Grep `roomCut` for kind sweeps before writing the test. No fixture project changes.
- [ ] RED, GREEN, BLUE

### Task 10: A wall node keeps its identity while the wall and its cut are the same

- **Behavior:** with the cached deriver, an edit that changes neither a wall nor the cover over it (a furniture move; an edit to a roof that covers no part of the wall) returns the same wall node object. An edit that changes the cut returns a new node. Cuts are compared by value.
- **Test file:** `core/scene/scene-graph-deriver-wall-top-cut.test.ts`.
- **Implementer may touch:** `core/scene/scene-graph-deriver.ts` (`cachedWallNodes`), `core/scene/wall-top-cut.ts` (a value key).
- **Fixtures to update:** none.
- [ ] RED, GREEN, BLUE

### Task 11: The low-plate notice names the ceilings, and the spec follows

- **Behavior:** the notice for a plate below the wall height reads "The plate height is below the wall height, so the room ceilings show through the roof." (decision 14).
- **Test file:** `editor/elements/roof/roof-inspector-plate-height.test.tsx` (the expected text at line 30).
- **Implementer may touch:** `editor/elements/roof/roof-plate-height.tsx`, the comment at `core/roof/roof-body.ts:63`.
- **Fixtures to update (RED step):** the play assertion in `editor/elements/roof/roof-inspector.stories.tsx:82`.
- **Then one `docs:` commit (coordinator, after a `humanizer` pass):** `docs/specs/2026-12-04-roofs-and-porches.md` section 7.2. Replace "Walls keep their flat top at the floor's wall height ... the wall height profile that would fix it is future work (section 16)" with the rule of ADR-0297: a wall ends under the roof surface over it; with a low plate the flat room ceilings show through and the inspector says so; the wall height profile of section 16 stays later work for knee walls and sloped ceilings.
- [ ] RED, GREEN, BLUE, spec commit

## Part D: screenshot baselines

### Task 12: Refresh the baselines that move

No red-green-blue cycle; `test(e2e):` commits are exempt from the commit-sequence audit. Both platform families land in one change (ADR-0152), before the pull request opens.

**Scene baselines expected to move** (`e2e/tests/scene-visual-regression.spec.ts-snapshots/scene-<name>-webgl-scene-webgl-darwin.png` and `-linux.png`, 13 names, 26 files): `hip-roof`, `hip-roof-finishes`, `gable-roof`, `chimney-roof`, `joined-roofs`, `canted-bay-roof`, `porch-roof-join`, `porch-wrap-around`, `porch-mansard`, `porch-mansard-wrap-around`, `every-roof-building`, `every-roof-building-rear`, `edge-courtyard-roof`.

**Live view baseline expected to move** (darwin only, 1 file): `e2e/tests/scene-live-view-visual-regression.spec.ts-snapshots/live-view-roof-webgpu-scene-webgl-darwin.png`. This is the picture in the issue.

**Story baselines expected to move** (linux only, 2 files, from Task 11): `e2e/stories/__screenshots__/editor-elements-roofinspector--plate-below-the-wall-height-linux.png`, `e2e/stories/__screenshots__/editor-elements-roofplateheight--below-the-wall-height-linux.png`.

**Expected not to move:** `story-joint`, `story-joint-interior`, `story-joint-painted`, `porch`, `porch-inside-corner`, `porch-l-shaped`, `porch-stoop`, `two-plane-roof-house`, `box-gutter-house`, `chimney`, `chimney-breasts`, `chimney-breasts-interior`, `adjacent-rooms`, `bay-and-bow`, `furniture`, `junctions`, `shell`, `shell-painted`; the three other live view pictures; the porch steps ghost, solar, and image texture specs. A file outside the expected lists that moves must be explained before it is committed. The corner miters were not sampled by the probe, so a small move at a wall corner under a roof in a "not expected" scene is the likely surprise; check it against decision 8.

**How to refresh:**

- [ ] darwin, on the development Mac with its real GPU (ADR-0149), one playwright run at a time: `pnpm build && pnpm e2e --project=scene-webgl --update-snapshots=all`. Review `git status` against the lists above and restore any file that is not listed and only differs by noise.
- [ ] linux scene baselines: the coordinator dispatches `.github/workflows/refresh-scene-baselines.yml` (`workflow_dispatch`) on the pushed branch, downloads the artifact `scene-baselines`, and copies the listed `-linux.png` files in.
- [ ] linux story baselines: the coordinator dispatches `.github/workflows/refresh-story-baselines.yml` on the pushed branch and copies the two listed files in.
- [ ] Commit as `test(e2e): refresh the scene pictures of walls under roofs` (and the story pictures with it or in a second `test(e2e):` commit).

## Open questions and their defaults

1. The older fixtures keep their outlines on wall center lines and become the regression case. Default: keep them.
2. Gable wall caps stay in the roof plane with the depth bias only (decision 12). Default: leave them.
3. A garden wall under an eave is notched and stands at full height past the eave line (decision 7). Default: accept.
4. The notice text changes and moves two story baselines (Task 11). Default: change it in this work.
