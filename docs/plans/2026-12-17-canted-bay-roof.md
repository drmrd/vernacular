# Plan: a hip roof over a canted bay window (#1556)

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads
> implementation source and the implementer never reads test source. One pull request.

Branch `feat/roof-a-canted-bay-window`, from `main` at e1bcf5654. Spec:
`docs/specs/2026-12-04-roofs-and-porches.md`, sections 4.1 (the roof), 6.1 (one body), 6.2 (the
"Bay roof" case), and 14.3 (slice 3, acceptance 3). Prior rulings: ADR-0245 (roofs are authored
convex bodies), ADR-0267 (roof bodies join in one pass), ADR-0274 (the Roof tool). Related: #1554
(closed, the joined pass), #1645 (porch roof join, out of scope), #1570 (a test building with every
roof shape), #1552 and #1592 (corner handles and edge kinds in the inspector), #790 (drawing bay
walls).

## Goal

Pin, with the issue's numbers, that a trapezoid roof outline over a canted bay gives a hip roof
with three facets against the wall, and add a scene harness house with a canted bay under its own
roof, with darwin and Linux baselines.

## What the code does today

Each point was read on this branch at e1bcf5654, and the geometry was checked with a throwaway
probe that is not committed.

1. **The model already has a side against the wall.** `RoofEdgeKind` in `core/model/roof.ts` is
   `'eave' | 'gable' | 'abutting'`. An abutting edge has no overhang (`overhangAt` in
   `core/roof/roof-body.ts`), no eave plane (`eavePlanes` makes one plane for each eave edge only),
   and draws as an `abutment` line (`core/roof/roof-lines.ts`). The porch roof already maps an
   attached porch side to `abutting` (`core/porch/porch-roof.ts`). No schema change is needed.
2. **Any convex outline is accepted.** `checkedRoof` (`core/roof/roof-rules.ts`) asks for a convex
   loop of at least three edges (`woundConvexLoop`), at least one eave, a pitch above 0 and at most
   5, overhangs from 0 to 2000 mm, the supported extent, and at least one face. There is no
   rectangle rule in the roof rules. The rectangle rule lives only in the Roof tool
   (`rectangleRoof`, `core/roof/rectangle-roof.ts`) and in "Cover this story", which refuses a
   slanted side.
3. **Facets come from one rule for every outline.** `roofFaces` (`core/roof/roof-faces.ts`) gives
   each eave edge the part of the footprint where its plane is the lowest of all eave planes. It
   is not a straight skeleton and has no per-shape branch. `roofFormOf`
   (`core/roof/roof-form.ts`) reads three eaves plus one abutting edge as `'hip'`.
4. **A trapezoid with three eaves and one abutting edge already gives three facets.** The probe of
   the issue's bay (45 degrees, 2400 mm at the wall, 600 mm deep, 1200 mm front, pitch 0.5,
   overhang 300 mm, plate 2700 mm) gave exactly the corners listed in cycle 1, form `hip`, two
   hips, three abutment lines, three soffits and fascias, and no gable-end wall. So the issue's
   "Done when" holds in core today. What is missing is a test with the issue's numbers in the
   single-body path, the harness house, and its baselines.
5. **The joined pass already handles a bay.** `core/roof/joined-roof-samples-test-support.ts` has
   `bayRoof()` and `shallowBayRoof()`, and `visible-roof-faces-stories.test.ts`,
   `joined-roof-lines.test.ts`, and `joined-roof-lines-under-eave.test.ts` pin three faces, two
   hips, and three abutments for a bay under a main roof. A probe of the harness house of cycle 2
   gave the bay roof three planes of one piece each, with the main hip unchanged. No hidden-part
   work is needed.
6. **No user path reaches this roof.** The Roof tool places a rectangle of four eaves or covers a
   right-angle story (ADR-0274). The commands `floor/set-roof-outline` and
   `floor/set-roof-edge-kind` exist (`core/commands/handlers/roof-commands.ts`), but no editor
   control dispatches the outline command, and the inspector's form buttons
   (`edgeKindsForForm`) keep an abutting edge but never make one. A bay roof can only come from a
   project file or a fixture today.
7. **Harness fixtures.** Scenes are built through `deriveSceneGraph` from the public core
   factories in `bridge/react/*-harness-fixtures.ts`, spread into `HARNESS_FIXTURES`
   (`bridge/react/harness-fixtures.ts`), and named in `HARNESS_GEOMETRY_SCENE_KEYS`
   (`app/harness-environment.ts`) so that `?fixture=scene-harness&scene=<key>` resolves them.
   `bridge/react/roof-harness-fixtures.ts` is 255 lines, so a new house goes in a new file, as the
   porch fixtures did. The camera looks at the south (low y) side, which is why the porch and the
   bay stand on the south wall.
8. **Scene baselines.** `e2e/tests/scene-visual-regression.spec.ts` captures each scene with
   `captureShell(page, '&scene=<key>', '<name>-webgl.png')`. The darwin baseline renders locally on
   the Mac's GPU. The Linux baseline comes from the `refresh-scene-baselines.yml` workflow
   (artifact `scene-baselines`). Scene baselines live in
   `e2e/tests/scene-visual-regression.spec.ts-snapshots/` and are not under the `__screenshots__/`
   ignore rule (checked with `git check-ignore`), so a plain `git add` works. Only story baselines
   need `git add -f`.

## Global constraints

- Red, green, blue in cycle 2: one `test:` commit with the failing tests, one `feat:` commit that
  touches no test file, then one `refactor:` commit, or
  `git commit --allow-empty -m "refactor: mark the canted bay harness cycle blue"` when the review
  finds nothing. `test(e2e):` and `docs:` commits stand outside the cycle.
- ESLint: functions at most 40 lines, files at most 300 lines, at most 3 parameters, no magic
  numbers except -1, 0, 1, 2, 100 (tests and stories are exempt; the fixture file names its
  figures as constants, as `roof-harness-fixtures.ts` does).
- No schema change, no migration, no new command, no change to `core/roof/` production code.
- Do not touch `core/roof/cover-story.ts`, `core/roof/floor-story-cover.ts`,
  `core/geometry/maximal-rectangles.ts`, or `core/registries/room-purposes.ts`: another lane owns
  them. Nothing in this plan needs them.
- Test buildings are invented. Pitch is rise over run (0.5 is 6 in 12). Heights are millimeters
  above the host floor's finished floor.
- US English. No em-dashes. No internal shorthand. No other product names.
- Put Node 22 first on `PATH` (`/Users/dan/.nvm/versions/node/v22.22.3/bin`) for tests and proof.
- Never use `git stash`.

## Decisions this plan makes

1. **No new model.** "Against the wall" is the existing `abutting` edge kind.
2. **No ADR.** The change adds tests, a harness fixture, and baselines. It adds no type, pattern,
   invariant, or dependency direction, and the spec already states the bay case (sections 6.1 and
   6.2, acceptance 3 of 14.3). ADR-0278 stays unused by this lane; release the number.
3. **The user path is fixture data only.** "Done when" is a statement about derived geometry, and
   core meets it. A drawing path is a follow-up issue (see "Not in this plan").
4. **The harness house is two stories,** so the bay roof meets a wall that keeps rising above it,
   as on a real house. A one-story room would leave the roof's top edge (3000 mm) above a 2700 mm
   wall. The upper floor carries a plain hip roof, so the joined pass runs with both bodies.

## Cycles

| #   | Behavior                                                                 | Test file                                                                                   | Production files                                                                                                      |
| --- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 1   | A canted bay outline gives a hip roof with three facets against the wall | `core/roof/canted-bay-roof.test.ts` (new)                                                   | none expected (test-only pin)                                                                                         |
| 2   | The scene harness has a canted bay house whose bay roof has three planes | `bridge/react/canted-bay-harness-fixtures.test.ts` (new), `app/harness-environment.test.ts` | `bridge/react/canted-bay-harness-fixtures.ts` (new), `bridge/react/harness-fixtures.ts`, `app/harness-environment.ts` |
| 3   | The canted bay house is pinned to darwin and Linux baselines             | `e2e/tests/scene-visual-regression.spec.ts`                                                 | baseline PNGs only                                                                                                    |

### Cycle 1: a canted bay outline gives a hip roof with three facets against the wall

This is a test-only pin. The behavior exists, so the tests are expected to pass when written. The
change-control rules allow a lone `test:` commit ("a lone RED is legal"), and the PR body must
say why: the issue asks for this case with its numbers in the single-body path. If an assertion
fails, stop: that is a real RED, and the GREEN goes to the implementer in `core/roof/` (outside the
four files of the other lane) with its own blue step.

**Public surface the test author may use** (all from `core/index.ts` or the named test support):
`createRoof(options: NewRoofOptions): Roof`; `deriveRoofGeometry(roof: Roof, floor:
Pick<Floor, 'defaultCeilingHeight'>): RoofGeometry` (fields `faces` with `edgeId` and `corners` of
`{ x, y, height }`, `lines` with `kind`, `from`, `to`, `gableEndWalls`, `soffits`, `fascias`,
`footprint`); `roofFormOf(outline): RoofForm | 'mixed'`; `isSamePointSet` and `isSameLineSet` from
`core/roof/roof-samples-test-support.ts`, `between` and `ofKind` from
`core/roof/joined-roof-lines-test-support.ts`.

**Fixture (the issue's bay).** `createRoof` with id `bay`, pitch 0.5, overhang 300, rake overhang
300, no plate height (the floor's `defaultCeilingHeight` is 2700), edges counterclockwise:

| id      | start        | kind       |
| ------- | ------------ | ---------- |
| `left`  | (0, 0)       | `eave`     |
| `front` | (600, -600)  | `eave`     |
| `right` | (1800, -600) | `eave`     |
| `wall`  | (2400, 0)    | `abutting` |

The wall runs along y = 0 with the house at y > 0. Exact values: `600 * sqrt(2) = 848.528`,
`2400 - 600 * sqrt(2) = 1551.472`, `300 * sqrt(2) = 424.264`. Eave height `2700 - 0.5 * 300 = 2550`;
the top of the front facet at the wall is `2700 + 0.5 * 600 = 3000`.

**Tests** (`describe('a hip roof over a canted bay 2400 mm wide at the wall, 600 deep, with a 1200 mm front')`),
comparing corners as point sets to 3 decimals:

- `reads three eaves and one abutting edge as a hip roof`: `roofFormOf(outline)` is `'hip'`.
- `gives three facets: a triangle on each canted side and a trapezoid in front`: three faces with
  edge ids `left`, `front`, `right`, and corners
  - `left`: (-424.264, 0, 2550), (475.736, -900, 2550), (848.528, 0, 3000)
  - `front`: (475.736, -900, 2550), (1924.264, -900, 2550), (1551.472, 0, 3000), (848.528, 0, 3000)
  - `right`: (1924.264, -900, 2550), (2824.264, 0, 2550), (1551.472, 0, 3000)
- `gives no facet to the side against the wall`: no face has edge id `wall`.
- `meets the wall along three abutment lines, the middle one level at 3000 mm`: the abutment lines
  are (-424.264, 0, 2550) to (848.528, 0, 3000), (848.528, 0, 3000) to (1551.472, 0, 3000), and
  (1551.472, 0, 3000) to (2824.264, 0, 2550).
- `has two hips from the front corners to the wall, and no ridge, valley, or rake`: hips
  (475.736, -900, 2550) to (848.528, 0, 3000) and (1924.264, -900, 2550) to (1551.472, 0, 3000).
- `has a soffit and a fascia under each of the three eaves and no gable-end wall`: three soffits,
  three fascias, zero gable-end walls.
- `does not overhang the wall`: the footprint is (-424.264, 0), (475.736, -900), (1924.264, -900),
  (2824.264, 0); every footprint corner has y at most 0.

A second `describe('a canted bay with a front narrower than its hips reach')`: overhang 0, edges
`left` (0, 0), `front` (900, -900), `right` (1500, -900), `wall` (2400, 0) abutting, pitch 0.5,
plate 2700 from the floor.

- `still gives three facets, the front one a triangle`: corners
  - `left`: (0, 0, 2700), (900, -900, 2700), (1200, -175.736, 3062.132), (1200, 0, 3124.264)
  - `front`: (900, -900, 2700), (1500, -900, 2700), (1200, -175.736, 3062.132)
  - `right`: (1500, -900, 2700), (2400, 0, 2700), (1200, 0, 3124.264), (1200, -175.736, 3062.132)
- `runs a hip from the front apex to the wall`: the hip lines include (1200, -175.736, 3062.132) to
  (1200, 0, 3124.264), and there is no ridge.

**Commit.** `test: pin the three facets of a hip roof over a canted bay`. No implementer, no blue
step, unless a test fails.

### Cycle 2: the scene harness has a canted bay house whose bay roof has three planes

**The house** (the contract both roles read). Scene key `canted-bay-roof`. Ground floor id
`ground`, elevation 0, `defaultCeilingHeight` 2700; upper floor id `upper`, elevation 3000,
`defaultCeilingHeight` 2700. Walls are closed loops of `createWall` at the default thickness:

- Ground loop, counterclockwise: (0, 0), (1800, 0), (2400, -600), (3600, -600), (4200, 0),
  (6000, 0), (6000, 4000), (0, 4000).
- Upper loop: (0, 0), (6000, 0), (6000, 4000), (0, 4000).
- Ground roof `bay`: pitch 0.5, overhang 300, rake overhang 300, edges `bay-left` (1800, 0) eave,
  `bay-front` (2400, -600) eave, `bay-right` (3600, -600) eave, `bay-wall` (4200, 0) abutting.
- Upper roof `main`: pitch 0.5, overhang 400, rake overhang 300, four eave edges on the upper
  loop's corners, ids `main-0` to `main-3`.
- Project from `createEmptyProject({ name: 'Canted bay harness', units: 'metric', period: 'victorian', appVersion: 'harness' })`.

**RED tests.**

- `bridge/react/canted-bay-harness-fixtures.test.ts`, on `HARNESS_FIXTURES['canted-bay-roof']`
  (import from `./harness-fixtures`), reading roof nodes from `scene.elements.roof` (type
  `RoofSceneNode` from core):
  - `holds two roof nodes, the bay on the ground floor and the hip on the upper floor`: node ids
    `roof:bay` and `roof:main`.
  - `gives the bay roof three planes of one piece each, against the main wall`: plane edge ids
    `bay-left`, `bay-front`, `bay-right`, each with one piece; corners to 2 decimals as point sets:
    - `bay-left`: (1375.736, 0, 2550), (2275.736, -900, 2550), (2648.528, 0, 3000)
    - `bay-front`: (2275.736, -900, 2550), (3724.264, -900, 2550), (3351.472, 0, 3000), (2648.528, 0, 3000)
    - `bay-right`: (3724.264, -900, 2550), (4624.264, 0, 2550), (3351.472, 0, 3000)
  - `gives the bay roof no gable wall and a top of 3000 mm`: `gableWalls` empty, `top` 3000.
  - `draws the bay roof with three eaves, two hips, and three abutments`: line kinds counted.
  - `keeps the main hip roof whole above the bay`: `roof:main` has four planes of one piece each
    and `top` 3700.
- `app/harness-environment.test.ts`, in the `resolveHarnessScene` describe:
  `resolves canted-bay-roof to its own geometry fixture`:
  `expect(resolveHarnessScene('canted-bay-roof')).toBe('canted-bay-roof')`. The existing
  disjointness test covers the new key with no change.

**GREEN contract.**

- New `bridge/react/canted-bay-harness-fixtures.ts` exporting
  `CANTED_BAY_HARNESS_FIXTURES = { 'canted-bay-roof': SceneGraph } as const`, built with
  `deriveSceneGraph` from the house above, using only public `../../core` factories. Model it on
  `joinedRoofsProject` in `bridge/react/roof-harness-fixtures.ts`. Name every figure as a constant.
  The key needs the `@typescript-eslint/naming-convention` disable comment the other scene keys
  carry.
- `bridge/react/harness-fixtures.ts`: import it and spread `...CANTED_BAY_HARNESS_FIXTURES` after
  `...PORCH_HARNESS_FIXTURES`.
- `app/harness-environment.ts`: add `'canted-bay-roof'` to the end of
  `HARNESS_GEOMETRY_SCENE_KEYS`, and one sentence to its doc comment: the `canted-bay-roof` scene
  is a two-story test house whose ground-floor canted bay has its own hip roof against the main
  wall.
- The implementer may touch only these three files. Run
  `pnpm vitest run bridge app tests/architecture` and `pnpm lint`.

**Commits.** `test: pin the canted bay house of the scene harness`,
`feat: add a canted bay house to the scene harness`, then `refactor:` or
`refactor: mark the canted bay harness cycle blue`. Blue by risk: a Sonnet review is enough (no
storage, session, or I/O, and a short diff).

### Cycle 3: the canted bay house is pinned to darwin and Linux baselines

Outside the cycle (`test(e2e):`), done by the orchestrating session or the test author.

1. Add one case to `e2e/tests/scene-visual-regression.spec.ts`, after the joined-roofs case, with
   a two-line comment (the two-story house, the bay on the south wall under its own hip roof
   against the main wall, three facets):
   `test('renders a canted bay with its own hip roof against the house wall to a stable canvas', ...)`
   calling `captureShell(page, '&scene=canted-bay-roof', 'scene-canted-bay-roof-webgl.png')`.
2. Render the darwin baseline with the sandbox off (the GPU and the preview port need it), from a
   fresh build on its own port:
   `pnpm build && E2E_PORT=4183 pnpm exec playwright test --project=scene-webgl e2e/tests/scene-visual-regression.spec.ts -g "canted bay" --update-snapshots`.
   Open `scene-canted-bay-roof-webgl-scene-webgl-darwin.png` and check that the bay roof shows its
   three facets in front of the main wall, with nothing missing or floating, before committing.
   Then run the whole spec once without `--update-snapshots` to confirm the other scenes still
   match.
3. Commit the spec change and the darwin PNG:
   `test(e2e): pin the canted bay roof scene to a baseline`.
4. The Linux baseline needs the branch on GitHub, so it waits for the first push of the landing
   flow (the off-hours windowing comes first). Then run
   `gh workflow run refresh-scene-baselines.yml --repo drmrd/vernacular --ref feat/roof-a-canted-bay-window`,
   download the `scene-baselines` artifact, and commit only
   `scene-canted-bay-roof-webgl-scene-webgl-linux.png`, after looking at it:
   `test(e2e): add the Linux baseline for the canted bay roof scene`. Leave the other refreshed
   PNGs alone. Until it lands, the CI scene-visual job fails on the missing snapshot.

## Review focus

1. **A bay whose front is narrower than its hips reach.** The facets change shape (the front
   becomes a triangle and a hip runs to the wall). Pinned in cycle 1's second describe.
2. **The overhang at the wall.** An abutting edge must not overhang the wall it meets, or the roof
   would poke into the house. Pinned in cycle 1 (`does not overhang the wall`).
3. **The bay roof under the main eave.** The joined pass must not hide a bay plane under the main
   roof's overhang. Pinned in cycle 2 (three planes of one piece each) and by the existing
   `joined-roof-lines-under-eave.test.ts`.
4. **A clockwise outline.** `checkedRoof` rewinds it; the existing roof rule tests cover this, and
   the fixture is counterclockwise, so no new test.
5. **Scene framing.** A house 6000 mm wide with a 2400 mm bay could frame the bay too small to
   read at 320 by 240. Checked by eye on the darwin baseline in cycle 3; if it is too small,
   widen the bay in the fixture and both tests, not the camera.

## Done when

| Issue #1556                                              | Proved by                                               |
| -------------------------------------------------------- | ------------------------------------------------------- |
| A trapezoid outline over a canted bay gives three facets | Cycle 1 (single body) and cycle 2 (in the joined scene) |
| A harness fixture for a canted bay, with baselines       | Cycles 2 and 3 (darwin and Linux PNGs committed)        |

## Gate

```sh
pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build
pnpm rgb:audit
```

The orchestrating session runs `pnpm green:proof --commit HEAD` in the background after the GREEN
of cycle 2 (ADR-0225). Before landing, `/clean-code-review` and `/review`.

## Records

- No ADR, no spec change, no `ARCHITECTURE.md` change, no knowledge curation.
- ADR-0278 was set aside for this lane and is not used.

## Not in this plan

- **Drawing a bay roof in the editor.** Recommend a new issue: "Draw a hip roof over a canted bay
  with the Roof tool". The Roof tool draws rectangles only, and "Cover this story" refuses a
  slanted side with "Draw its roof by corners", which no tool can do yet. Options for that issue:
  a corners-by-click mode for any convex outline, or a press on a bay that roofs it and marks the
  side on the main wall abutting. It also needs a way to set an edge to abutting, which neither
  #1552 nor #1592 gives.
- "Cover this story" for a story with a canted bay (the other lane's files).
- The porch roof join (#1645) and the combined test building (#1570), which can reuse this bay.
- Drawing the bay walls themselves (#790).
