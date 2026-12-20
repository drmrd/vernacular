# Plan: mansard and gambrel roofs (#1279)

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads
> implementation source and the implementer never reads test source. One pull request, or two if
> the orchestrator splits it after cycle 25 (core geometry, the deck, and the scene) and before
> cycle 26 (shape, presets, commands, editor).

Branch `feat/mansard-and-gambrel-roofs`, from `main` at e98dea8ab. Spec:
`docs/specs/2026-12-18-mansard-and-gambrel-roofs.md` (sections cited below as "spec 3.1" and so
on). It amends `docs/specs/2026-12-04-roofs-and-porches.md` (the roofs spec), sections 4.1, 5,
6.3, 9.1, 9.2, and 16. Decision record: ADR-0284. Prior rulings: ADR-0245 (roofs are authored
convex bodies), ADR-0267 (roof bodies join in one pass), ADR-0271 (the roof Finish section),
ADR-0279 (porch run-on), ADR-0178 (schema revisions). Later lane: #1649 (a mansard on a porch),
which this plan keeps open (spec 8).

## Goal

A roof with an optional `profile` gives each eave edge a steep lower plane and a shallower upper
plane, or, when the pitch above the break is 0, a steep lower plane on each eave edge and one
level deck. Mansard (a profile on a hip outline) and gambrel (a profile on a gable outline) work
in the single-body and the joined derivation, in the plan and 3D views, in finishes, in the
inspector, and on disk, with a scene baseline and an e2e journey. Every profile value (lower
pitch, break height, pitch above) is stored on the roof, filled in from period presets, and
edited in the inspector.

## What the code does today

Each point was read on this branch at e98dea8ab.

1. **One plane per eave edge.** `EavePlane` (`core/roof/roof-body.ts`; renamed `RoofBodyPlane` at the end of the lane, once the union held the deck) is
   `{ edgeId, origin, inward }`. Its height is `plateHeight + roof.pitch * dot(p - origin, inward)`
   (`eavePlaneHeightAt`). `eavePlanes(roof)` makes one plane for each eave edge in outline order.
   Only `roof-body.ts` builds these plane values, in production and in tests.
2. **The crease between two planes ignores pitch.** `halfPlaneBelow(plane, other)`
   (`core/roof/keyed-region-clip.ts`) returns `{ normal: other.inward - plane.inward, offset:
dot(other.origin, other.inward) - dot(plane.origin, plane.inward) }`, which holds only when the
   planes share pitch and plate height. The `HalfPlane` convention is `dot(p, normal) >= offset`.
3. **Consumers that read `eavePlanes` or `roof.pitch` for the surface:** `roof-faces.ts`
   (`regionLines`), `roofBodyHeightAt` in `roof-body.ts`, `gable-end-walls.ts` (line 57),
   `joined-gable-end-walls.ts` (line 48), `visible-roof-faces.ts` (line 59), `roof-line-surfaces.ts`
   (line 26), `roof-hidden-regions.ts` (`eaveHeightPlane` uses `roof.pitch`; `clipBelowBody` line
   76), `run-on-distance.ts` (`planeSlope` and `planeConstant` use `body.roof.pitch`;
   `standingAbovePlane` line 69 and `runOnDistance` line 112), `roof-corner-groups.ts` (through
   `eavePlaneHeightAt`). `roof-hidden-regions.ts` line 114 (`eaveBandRegion` per eave) means the
   eave, not the surface, and stays on `eavePlanes`.
4. **Sites keyed by edge id alone:** `roofEaves` (`roof-eaves.ts`, `faces.find` by edge id),
   `isCutBetweenPieces` (`roof-line-segments.ts`), `visibleRoofFaces` (filters by edge id),
   `roofPlanesOf` (`core/scene/roof-planes.ts`, groups faces by edge id), and the "Applies to"
   list of `roof-finish-section.tsx`.
5. **Line kinds.** `RoofLineKind` is `'eave' | 'rake' | 'abutment' | 'ridge' | 'hip' | 'valley'`
   (`core/roof/roof-lines.ts`). `creaseKind` tells a ridge from a hip by height alone, so a level
   break would read as a ridge. `kindAcross` (`joined-roof-lines.ts`) returns `valley` for a
   concave crease, else `creaseKind`. `STYLE_OF_LINE_KIND` in `core/scene/roof-plan-primitives.ts`
   is an exhaustive record.
6. **Paint.** `SurfaceRef` `roof-plane` is `{ kind, roofId, edgeId? }` (`core/model/paint.ts`).
   `surfaceKey` joins the parts with `:`. `RoofPlaneNode` (`core/scene/roof-scene-node.ts`) has
   `edgeId`, `surface`, `fallbackSurface`, `frame`, `pieces`. `planeFrame` uses `roof.pitch`.
7. **Memo.** `sameRoofShape` (`core/scene/overlapping-roof-bodies.ts`) compares id, pitch,
   overhang, rake overhang, and outline. A profile change would leave a neighbor stale.
8. **Commands.** `RoofParameters = Pick<Roof, 'pitch' | 'overhang' | 'rakeOverhang' |
'plateHeight'>`; `setRoofParameters(floorId, roofId, parameters)` coalesces;
   `setRoofEdgeKinds(floorId, roofId, kinds)`. The inspector's Form picker
   (`roof-inspector.tsx`) dispatches `setRoofEdgeKinds(floorId, roofId, edgeKindsForForm(outline,
form))`; `roofFormsFor(outline)` lists the forms an outline can take.
9. **Schema.** `CURRENT_SCHEMA_VERSION = 19`, `CURRENT_SCHEMA_REVISION = 1`
   (`core/model/factories.ts`). The last revision commit (da5f7d33f) touched
   `core/format/generated/current-schema-validator.js`,
   `core/format/generated/tolerant-schema-validator.js`, `core/model/factories.ts`, the model file,
   `schema/19/revision-1/vernacular.schema.json`, and `schema/README.md`.
10. **Engine.** `engine/` builds each `RoofPlaneNode` generically from its pieces and frame, so an
    upper plane needs no engine change. The scene baseline proves it.

## Global constraints

- Each numbered cycle except the pins and the e2e cycles: one `test:` commit with the failing
  test, one `feat:` commit that touches no test file, then one `refactor:` commit, or an empty
  `refactor: mark the <cycle> cycle blue` marker when the review finds nothing. `docs:` and
  `test(e2e):` commits stand outside the cycle.
- ESLint: functions at most 40 lines, files at most 300 lines, at most 3 parameters, no magic
  numbers outside `core/registries/` (tests and stories are exempt).
- `core/` imports no React or Three.js. All mutations go through `dispatch(command)`.
- **Bit-identical rule.** For a roof without a profile, every derived number must stay exactly
  as it is today, so no existing test, snapshot, or scene baseline changes. A cycle whose GREEN
  changes an existing test's expectation or an existing baseline has broken the design: stop and
  report to the orchestrator.
- Lower is the default: an upper plane, face, or scene plane carries `tier: 1` (the count of
  breaks below it), and a lower one leaves the field out (never `tier: 0`), so existing
  deep-equality tests keep passing.
- **No division by a pitch that may be 0.** The deck plane has pitch 0. Every formula that divides
  by a plane's pitch (`keyed-region-clip.ts`, `run-on-distance.ts`, `roof-hidden-regions.ts`,
  `roof-planes.ts`, `roof-body.ts`) must branch or multiply through for a level plane, and keep the old bits for a
  sloped one.
- Test buildings are invented. Pitch is rise over run. Heights are millimeters above the host
  floor's finished floor.
- US English. No em-dashes. No internal shorthand. No other product names.
- Put Node 22 first on `PATH` (`/Users/dan/.nvm/versions/node/v22.22.3/bin`) for tests and proof.
- Never use `git stash`.
- Files under `core/roof/` that another lane may own: `cover-story.ts`, `floor-story-cover.ts`.
  Nothing in this plan needs them.

## Decisions this plan makes

1. **One ADR, ADR-0284**, committed with the spec. No second ADR.
2. **Two plane lists.** `eavePlanes(roof)` stays one plane per eave edge and keeps meaning "the
   eave" (eaves, soffits, fascias, eave bands, the finish list's lower planes). A new
   `roofBodyPlanes(roof)` gives the surface planes: the lower planes in outline order, then the
   planes above each break (the upper planes in outline order, or the one deck plane). Each
   surface consumer moves to `roofBodyPlanes` in the cycle whose test needs it, so each cycle has
   a real RED.
3. **The stored profile is a list of breaks** (spec 2): `RoofProfile { breaks: RoofBreak[] }`,
   `RoofBreak { height: number; pitchAbove: number }`. The lower pitch stays `roof.pitch`. The
   rules accept exactly one break; the schema has `minItems: 1` and no `maxItems`. Geometry code
   loops over `breaks` rather than reading `breaks[0]`. Lifting the one-break rule also needs
   rules for strictly rising heights, each `pitchAbove` below the pitch under it, and a level
   break (pitch 0) only as the last break; without them the loop gives non-finite or misplaced
   origins.
4. **Planes carry their own pitch and rise.** `RoofBodyPlane` gains `pitch: number` and `rise: number`
   (the height above the plate at the origin line) and `tier?: number`. For a lower plane,
   `pitch = roof.pitch`, `rise = 0`, and no `tier`. For the upper plane above break `k` (counting
   from 1), the origin is on the break line (`breakRun = height / roof.pitch` in from the plate
   line along `inward`; with more breaks, the run adds up tier by tier), `pitch = pitchAbove`,
   `rise = height`, `tier = k`.
5. **The general crease, bit-identical for equal pitches.** With `c = dot(origin, inward)`, the
   two branches of `halfPlaneBelow(plane, other)` are:

   ```text
   plane.pitch > 0 (r = other.pitch / plane.pitch):
     normal = r * other.inward - plane.inward
     offset = r * c_other - c_plane - (other.rise - plane.rise) / plane.pitch
   plane.pitch === 0 (the deck; multiply through, never divide):
     normal = other.pitch * other.inward
     offset = other.pitch * c_other + plane.rise - other.rise
   ```

   When both pitches are equal, `r` is exactly 1 and `0 / pitch` is exactly 0, so the sloped
   branch gives the same bits as today (multiplication by 1 is exact in IEEE 754). If both
   pitches are 0, the normal is zero and the offset alone says "everywhere" or "nowhere".
   `eavePlaneHeightAt` becomes `plateHeight + plane.rise + plane.pitch * dot(p - origin, inward)`,
   which adds an exact 0 for a lower plane.

6. **One deck plane, never one per edge.** When a break's `pitchAbove` is 0, `roofBodyPlanes`
   emits one level plane in place of the upper planes: `pitch: 0`, `rise: height`, the break's
   `tier`, `deck: true`, and no edge id. Its `origin` and `inward` are never read by the formulas
   above; the implementer may give it any fixed values or model it as its own member of a
   `RoofBodyPlane` union. A deck face (`RoofFace`) and a deck scene plane (`RoofPlaneNode`) carry
   `deck: true` and no `edgeId`; making `edgeId` optional or splitting each type into a union is
   the implementer's choice, and `pnpm typecheck` lists every consumer. Eave consumers (eaves,
   soffits, fascias, eave ends, eave bands) never see the deck.
7. **Break lines by slope.** A convex crease is a ridge or a hip when the surface falls away from
   it on both sides, and `break` when one side falls away and the other rises or stays level. In
   the single-body pass that is the crease between the lower face of an edge and the upper face of
   the same edge or the deck. In the joined pass, `kindAcross` returns `break` by the same test.
   Across two bodies the visible surface is the upper envelope, so a convex crease there only
   comes from inside one body, and no existing line changes kind.
8. **Paint keys.** The `roof-plane` ref gains `tier?: number`, and `surfaceKeyParts` appends
   `upper-<tier>` after the edge id: `roof-plane:<roofId>:<edgeId>:upper-1`. The deck is a new
   ref kind, `{ kind: 'roof-deck'; roofId }`, keyed `roof-deck:<roofId>`. Both fall back to the
   whole roof. `ROOF_KEY_KINDS` in `core/paint/roof-paint-keys.ts` is checked with `satisfies`
   against every `RoofSurfaceRef` kind, so the new kind must be added there.
9. **The memo compares the profile** (cycle 12), by value, break by break.
10. **`floor/set-roof-form`** is a new command. Form buttons dispatch it, so a form change is one
    undo step (spec 6).

## Cycles

| #   | Behavior                                                                                 | Test file (new unless noted)                                                                         | Production files                                                                                                                                                     |
| --- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | A document with a roof profile validates and round-trips; an old one is unchanged        | `core/format/two-plane-roof-document.test.ts`                                                        | `core/model/roof.ts`, `core/model/factories.ts`, `core/roof/create-roof.ts`, `core/index.ts`, `schema/19/revision-2/`, `schema/README.md`, `core/format/generated/*` |
| 2   | The roof rules refuse a bad profile and accept a deck (pitch above 0)                    | `core/roof/roof-profile-rules.test.ts`                                                               | `core/roof/roof-rules.ts`                                                                                                                                            |
| 3   | A plane's height and its crease with another plane honor each plane's pitch and rise     | `core/roof/plane-pitch-and-rise.test.ts`                                                             | `core/roof/roof-body.ts`, `core/roof/keyed-region-clip.ts`                                                                                                           |
| 4   | `roofBodyPlanes` gives the lower planes, then the upper planes                           | `core/roof/roof-body-planes.test.ts`                                                                 | `core/roof/roof-body.ts`, `core/index.ts`                                                                                                                            |
| 5   | A mansard rectangle gives eight faces with tiers and eaves on the lower faces            | `core/roof/two-plane-roof-faces.test.ts`                                                             | `core/roof/roof-faces.ts`, `core/roof/roof-eaves.ts`, `core/roof/roof-corner-groups.ts`                                                                              |
| 6   | Pin: the faces of any two-plane roof tile the footprint and conform                      | `core/roof/two-plane-roof-faces-properties.test.ts`                                                  | none expected                                                                                                                                                        |
| 7   | The height of a two-plane body reads the upper plane above the break                     | `core/roof/two-plane-roof-height.test.ts`                                                            | `core/roof/roof-body.ts`                                                                                                                                             |
| 8   | A gambrel's gable-end wall has a five-corner top                                         | `core/roof/two-plane-gable-end-walls.test.ts`                                                        | `core/roof/gable-end-walls.ts`                                                                                                                                       |
| 9   | The crease between a lower and an upper plane is a break line                            | `core/roof/two-plane-roof-lines.test.ts`                                                             | `core/roof/roof-lines.ts`, `core/roof/roof-line-segments.ts`, `core/roof/joined-roof-lines.ts`, `core/scene/roof-plan-primitives.ts`                                 |
| 10  | A cross gable on a gambrel joins it along valleys and hides what it covers               | `core/roof/joined-two-plane-roofs.test.ts`                                                           | `core/roof/visible-roof-faces.ts`, `core/roof/roof-line-surfaces.ts`, `core/roof/roof-hidden-regions.ts`, `core/roof/joined-gable-end-walls.ts`                      |
| 11  | A porch roof runs on into the upper plane of a two-plane roof                            | `core/roof/two-plane-run-on.test.ts`                                                                 | `core/roof/run-on-distance.ts`                                                                                                                                       |
| 12  | A neighbor's joined geometry follows a profile edit                                      | `core/scene/overlapping-two-plane-roof.test.ts`                                                      | `core/scene/overlapping-roof-bodies.ts`                                                                                                                              |
| 13  | An upper roof plane has its own paint key                                                | `core/model/upper-roof-plane-key.test.ts`                                                            | `core/model/paint.ts`                                                                                                                                                |
| 14  | The roof scene node lists the upper planes with their own surface and the roof fallback  | `core/scene/two-plane-roof-scene-node.test.ts`                                                       | `core/scene/roof-planes.ts`, `core/scene/roof-scene-node.ts`                                                                                                         |
| 15  | An upper plane's texture frame runs on across the break                                  | `core/scene/two-plane-roof-frames.test.ts`                                                           | `core/scene/roof-planes.ts`                                                                                                                                          |
| 16  | A level plane's height and its creases with sloped planes, with no division by 0         | `core/roof/level-plane-crease.test.ts`                                                               | `core/roof/keyed-region-clip.ts`, `core/roof/roof-body.ts`                                                                                                           |
| 17  | `roofBodyPlanes` gives one deck plane above a break with pitch 0                         | `core/roof/roof-body-deck-plane.test.ts`                                                             | `core/roof/roof-body.ts`                                                                                                                                             |
| 18  | A decked mansard gives four lower faces and one deck face; decked faces tile and conform | `core/roof/roof-deck-faces.test.ts`                                                                  | `core/roof/roof-faces.ts`, `core/roof/roof-eaves.ts`, `core/roof/roof-corner-groups.ts`, `core/roof/roof-face-conformance.ts`                                        |
| 19  | Where a lower plane meets the deck is a break line                                       | `core/roof/roof-deck-lines.test.ts`                                                                  | `core/roof/roof-lines.ts`, `core/roof/roof-line-segments.ts`, `core/roof/joined-roof-lines.ts`                                                                       |
| 20  | The height over a deck is the break height, and a decked gambrel's gable top runs level  | `core/roof/roof-deck-height-and-gables.test.ts`                                                      | `core/roof/roof-body.ts`, `core/roof/gable-end-walls.ts`                                                                                                             |
| 21  | A wing that rises above a deck meets it along level valleys and hides the deck under it  | `core/roof/joined-roof-deck.test.ts`                                                                 | `core/roof/visible-roof-faces.ts`, `core/roof/roof-hidden-regions.ts`, `core/roof/joined-gable-end-walls.ts`                                                         |
| 22  | A porch roof against a deck: a high shed is refused, a low one ends below the deck       | `core/roof/roof-deck-run-on.test.ts`                                                                 | `core/roof/run-on-distance.ts`                                                                                                                                       |
| 23  | A deck has its own paint key, owned by the roof                                          | `core/model/roof-deck-key.test.ts`                                                                   | `core/model/paint.ts`, `core/paint/roof-paint-keys.ts`                                                                                                               |
| 24  | The roof scene node lists the deck with its own surface and the roof fallback            | `core/scene/roof-deck-scene-node.test.ts`                                                            | `core/scene/roof-planes.ts`, `core/scene/roof-scene-node.ts`                                                                                                         |
| 25  | A deck's texture frame lies level along the first eave edge                              | `core/scene/roof-deck-frame.test.ts`                                                                 | `core/scene/roof-planes.ts`                                                                                                                                          |
| 26  | `roofShapeOf` reads mansard, gambrel, a plain form, or mixed                             | `core/roof/roof-shape-of.test.ts`                                                                    | `core/roof/roof-form.ts`, `core/index.ts`                                                                                                                            |
| 27  | Each period has a starting mansard and gambrel pitch and profile                         | `core/registries/two-plane-roof-presets.test.ts`                                                     | `core/registries/two-plane-roof-presets.ts`, `core/index.ts`                                                                                                         |
| 28  | Setting roof parameters carries the profile, and parameters without one clear it         | `core/commands/handlers/set-roof-profile.test.ts`                                                    | `core/commands/handlers/roof-commands.ts`, `core/commands/handlers/roof-command-handlers.ts`                                                                         |
| 29  | `setRoofForm` sets edge kinds and parameters in one undo step                            | `core/commands/handlers/set-roof-form.test.ts` (+ coverage fixtures, see cycle)                      | `core/commands/handlers/roof-commands.ts`, `core/commands/handlers/roof-command-handlers.ts`, `core/index.ts`                                                        |
| 30  | The Form picker offers Mansard and Gambrel and switches in one step                      | `editor/elements/roof/roof-inspector-two-plane-forms.test.tsx`                                       | `editor/elements/roof/roof-inspector.tsx`                                                                                                                            |
| 31  | A two-plane roof shows Break height and Upper pitch fields, and Upper pitch accepts 0    | `editor/elements/roof/roof-profile-fields.test.tsx`                                                  | `editor/elements/roof/roof-parameter-fields.tsx` (or a new `roof-profile-fields.tsx`), `roof-inspector.tsx`, stories                                                 |
| 32  | The finish "Applies to" list names lower and upper planes                                | `editor/elements/roof/roof-finish-section-upper-planes.test.tsx`                                     | `editor/elements/roof/roof-finish-section.tsx`                                                                                                                       |
| 33  | The finish "Applies to" list offers the deck                                             | `editor/elements/roof/roof-finish-section-deck.test.tsx`                                             | `editor/elements/roof/roof-finish-section.tsx`                                                                                                                       |
| 34  | The scene harness has a two-plane roof house with a decked mansard                       | `bridge/react/two-plane-roof-harness-fixtures.test.ts`, `app/harness-environment.test.ts` (existing) | `bridge/react/two-plane-roof-harness-fixtures.ts`, `bridge/react/harness-fixtures.ts`, `app/harness-environment.ts`                                                  |
| 35  | The two-plane roof house is pinned to a darwin baseline                                  | `e2e/tests/scene-visual-regression.spec.ts` (existing)                                               | baseline PNG only                                                                                                                                                    |
| 36  | The two-plane roof house is pinned to a Linux baseline                                   | none                                                                                                 | baseline PNG only (orchestrator, after the first push)                                                                                                               |
| 37  | A user makes a mansard in the inspector, edits its break, gives it a deck, and undoes    | `e2e/tests/journeys/make-a-mansard-roof-in-the-inspector.spec.ts`                                    | none expected                                                                                                                                                        |

The rule for a deck (`pitchAbove` of 0 accepted) lands in cycle 2 with the other rules, so no
later cycle has to flip an expectation that cycle 2 pinned. Cycles 16 to 25 are the deck.

## Shared fixtures for the core cycles

The test author may put these in a new `core/roof/two-plane-roof-samples-test-support.ts`
(created in cycle 3 or 5, extended later). All built with `createRoof` from `core/index.ts`.

**Mansard** (`mansardRoof()`): id `mansard`, edges counterclockwise `south` (0, 0), `east` (10000,
0), `north` (10000, 8000), `west` (0, 8000), all `eave`; pitch 2, overhang 0, rake overhang 0, plate
height 3000, profile `{ breaks: [{ height: 2000, pitchAbove: 0.5 }] }`. So `breakRun` is 1000, the
break is level at 5000, and the upper hip has a ridge at 5000 + 0.5 \* 3000 = 6500.

**Gambrel** (`gambrelRoof()`): the same rectangle with `east` and `west` as `gable`, same pitch,
overhangs, plate, and profile. The break is at y = 1000 and y = 7000, height 5000; the ridge is at
y = 4000, height 6500.

**Overhang variant** (`mansardRoof({ overhang: 300 })`): the eave lines move out 300 mm and drop
to 3000 - 2 \* 300 = 2400; the break stays at the plate line + 1000 and 5000.

Exact corner lists for the mansard (point sets, any start, counterclockwise):

| Face          | Corners (x, y, height)                                                         |
| ------------- | ------------------------------------------------------------------------------ |
| lower `south` | (0, 0, 3000), (10000, 0, 3000), (9000, 1000, 5000), (1000, 1000, 5000)         |
| lower `east`  | (10000, 0, 3000), (10000, 8000, 3000), (9000, 7000, 5000), (9000, 1000, 5000)  |
| lower `north` | (10000, 8000, 3000), (0, 8000, 3000), (1000, 7000, 5000), (9000, 7000, 5000)   |
| lower `west`  | (0, 8000, 3000), (0, 0, 3000), (1000, 1000, 5000), (1000, 7000, 5000)          |
| upper `south` | (1000, 1000, 5000), (9000, 1000, 5000), (6000, 4000, 6500), (4000, 4000, 6500) |
| upper `east`  | (9000, 1000, 5000), (9000, 7000, 5000), (6000, 4000, 6500)                     |
| upper `north` | (9000, 7000, 5000), (1000, 7000, 5000), (4000, 4000, 6500), (6000, 4000, 6500) |
| upper `west`  | (1000, 7000, 5000), (1000, 1000, 5000), (4000, 4000, 6500)                     |

Gambrel faces: lower `south` (0, 0, 3000), (10000, 0, 3000), (10000, 1000, 5000), (0, 1000,
5000); upper `south` (0, 1000, 5000), (10000, 1000, 5000), (10000, 4000, 6500), (0, 4000, 6500);
`north` mirrored about y = 4000.

**Decked mansard** (`mansardDeckRoof()`): the mansard with `pitchAbove: 0`. Faces: the four lower
faces of the table above, unchanged, and one deck face (1000, 1000, 5000), (9000, 1000, 5000),
(9000, 7000, 5000), (1000, 7000, 5000) with `deck: true` and no `edgeId`. Lines: four eaves, four
lower hips, four breaks along the deck edge; no ridge.

**Decked gambrel** (`gambrelDeckRoof()`): the gambrel with `pitchAbove: 0`. Faces: lower `south`
and lower `north` as above, and a deck (0, 1000, 5000), (10000, 1000, 5000), (10000, 7000, 5000),
(0, 7000, 5000). The `east` gable-end wall top runs (0, 3000), (1000, 5000), (7000, 5000),
(8000, 3000) along the edge.

## Cycle details

Every cycle names its layer, the behavior in one sentence, and the public surface the test uses.
Unless a cycle says otherwise, the surface comes from `core/index.ts`, and `deriveRoofGeometry(roof:
Roof, floor: Pick<Floor, 'defaultCeilingHeight'>): RoofGeometry` returns `faces` (`RoofFace` with
`roofId`, `edgeId`, `tier?`, `corners`), `lines` (`RoofLine` with `kind`, `from`, `to`),
`gableEndWalls`, `soffits`, `fascias`, `eaveEnds`, and `footprint`. Point-set and line-set helpers
are in `core/roof/roof-samples-test-support.ts` (`isSamePointSet`, `isSameLineSet`) and
`core/roof/joined-roof-lines-test-support.ts` (`between`, `ofKind`).

### Cycle 1: a document with a roof profile validates and round-trips (core)

Behavior: a project whose roof has `profile: { breaks: [{ height, pitchAbove }] }` validates against
the current schema, encodes and decodes with the profile intact at `schemaRevision` 2, and a
document without a profile reads exactly as before.

Public surface: `RoofProfile` (`{ breaks: RoofBreak[] }`) and `RoofBreak` (`{ height: number;
pitchAbove: number }`) types and the
optional `Roof.profile`, `NewRoofOptions.profile?` on `createRoof`, `CURRENT_SCHEMA_REVISION`
(expected 2), and the codec and validation entry points the existing
`core/format/codec/encode-document*.test.ts` and `validate-document.test.ts` use (the test author
reads those tests for the call shape). Tests: a profile survives encode then decode; the encoded
document has `schemaRevision` 2; an unknown key in the profile or in a break fails strict
validation; a break missing `pitchAbove` fails; an empty `breaks` fails; a profile with two breaks
validates (the limit of one is a rule, not a schema bound); a roof without a profile encodes with
no `profile` key.

GREEN: add `RoofProfile`, `RoofBreak`, and `profile?` to `core/model/roof.ts` with a doc comment
citing ADR-0284; `createRoof` copies `profile` when given; bump `CURRENT_SCHEMA_REVISION` to 2; run
`pnpm schema:generate` to publish `schema/19/revision-2/vernacular.schema.json` and refresh the
generated validators; add the revision 2 line to `schema/README.md`; export `RoofProfile` and
`RoofBreak`.

Retrofit: a test that pins `CURRENT_SCHEMA_REVISION === 1` or a revision-1 schema path needs its
expectation moved by the test author in the RED commit (grep `CURRENT_SCHEMA_REVISION` and
`revision-1` under `core/` and `tests/`).

After the blue step: a `docs:` commit adds `profile` to the Roof entry of
`docs/specs/2026-06-10-vernacular-floor-plan-format.md` (around lines 129 to 150), with a
humanizer pass, citing ADR-0284. If a parallel lane has taken revision 2 by landing time, the
orchestrator renumbers to the next free revision in this cycle's files and the docs.

### Cycle 2: the roof rules refuse a bad profile and accept a deck (core)

Behavior: `checkedRoof` throws for a profile whose `breaks` is empty or holds more than one entry,
whose break `height <= 0`, whose `pitchAbove < 0`, or whose `pitchAbove >= pitch`; it accepts one
break with `height > 0` and `0 <= pitchAbove < pitch`, so a deck (`pitchAbove: 0`) is accepted.
`acceptedRoof` returns undefined for the same refused cases.

Public surface: `checkedRoof(roof: Roof): Roof`, `acceptedRoof(roof: Roof): Roof | undefined`
(`core/roof/roof-rules.ts`, `checkedRoof` exported from `core/index.ts`). Include the case of a
pitch change that leaves `pitch` equal to `pitchAbove`. Check the existing roof-rules tests for
the error type to assert.

### Cycle 3: planes honor their own pitch and rise (core)

Behavior: `eavePlaneHeightAt` adds the plane's rise and uses the plane's pitch, and
`halfPlaneBelow(plane, other)` gives the line where the two planes are level for planes of
different pitch and rise, while for two planes of one pitch and rise 0 it returns the same bits as
before.

Public surface: `RoofBodyPlane` gains `pitch: number`, `rise: number`, `tier?: number`;
`eavePlaneHeightAt(body: RoofBody, plane: RoofBodyPlane, point: Point): number`;
`halfPlaneBelow(plane: RoofBodyPlane, other: RoofBodyPlane): HalfPlane` from
`core/roof/keyed-region-clip.ts` (an internal module; the test imports it directly, as other
`core/roof` tests import internal modules). `eavePlanes(roof)` now fills `pitch: roof.pitch` and
`rise: 0`.

Tests: a lower plane at pitch 2 from y = 0 and an upper plane at pitch 0.5 with rise 2000 from
y = 1000, both `inward` (0, 1): heights at (0, 500) are plate + 1000 and plate + 2000 - 250, and
`halfPlaneBelow(lower, upper)` holds every point with y <= 1000 and no point with y > 1000
(check with `dot(p, normal) >= offset` at y = 999 and 1001). A bit-identity test: for the planes of
the existing hip sample (equal pitch, rise 0), `halfPlaneBelow` equals the old formula
`{ normal: other.inward - plane.inward, offset: dot(other.origin, other.inward) - dot(plane.origin,
plane.inward) }` with `toStrictEqual`, not a tolerance.

GREEN: the `plane.pitch > 0` branch of decision 5. No other file changes. The level branch is
cycle 16.

### Cycle 4: `roofBodyPlanes` gives lower then upper planes (core)

Behavior: for a roof without a profile, `roofBodyPlanes(roof)` equals `eavePlanes(roof)`; for the
mansard it returns the four lower planes in outline order, then four upper planes with origin on
the break line, `pitch` 0.5, `rise` 2000, and `tier: 1`.

Public surface: `roofBodyPlanes(roof: Roof): RoofBodyPlane[]`, exported from `core/index.ts`. Tests
check `edgeId`, `tier`, `pitch`, `rise`, and that each upper origin is 1000 mm from its edge's
plate line along `inward`, and that the upper plane's height at its origin is plate + 2000.

### Cycle 5: a mansard gives eight faces with tiers (core)

Behavior: `deriveRoofGeometry(mansardRoof(), floor)` gives four lower faces and four upper faces
with the corners of the fixture table, the upper ones with `tier: 1` and the lower ones
without a `tier` key; soffits, fascias, and eave ends exist only for the four eaves and match a
plain hip of the same outline, pitch, and overhang (the overhang variant).

Public surface: `deriveRoofGeometry`, `RoofFace.tier?: number`. Also assert the faces come lower
first, in outline order, then upper.

GREEN: `regionLines` in `roof-faces.ts` takes `roofBodyPlanes`; each face copies its plane's
`tier`; `roofEaves` picks the lower face of an edge; `roof-corner-groups.ts` must join the
degenerate four-plane corner where a lower hip meets the break (at (1000, 1000), every one of four
planes is at 5000) into one corner.

### Cycle 6: pin, two-plane faces tile and conform (core)

Behavior: for random convex outlines with random profiles (`pitchAbove` above 0 and below `pitch`;
decks join in cycle 18), the faces cover the footprint without overlap and every face corner lies on
a neighbor's edge, as `roof-faces-properties.test.ts` and `roof-face-conformance.test.ts` check for
plain roofs.

Public surface: as cycle 5, plus the arbitraries in `core/roof/roof-arbitraries-test-support.ts`
(extend there with a profile arbitrary, or add one in the two-plane samples file).

This may pass when written, since cycle 5 built the faces. A lone `test:` commit is legal (the PR
body says why). If a property fails, that is a real RED: the GREEN goes to the implementer in
`roof-faces.ts`, `roof-corner-groups.ts`, or `roof-face-conformance.ts`, with a blue step. Keep
the run count and seed policy of the existing property tests.

### Cycle 7: the height of a two-plane body (core)

Behavior: `roofBodyHeightAt(roofBody(mansardRoof(), floor), point)` is 4000 at (5000, 500), 5000 at
(5000, 1000), 5500 at (5000, 2000), and 6500 at (5000, 4000).

Public surface: `roofBody(roof, floor)`, `roofBodyHeightAt(body: RoofBody, point: Point): number |
undefined`. GREEN: `roofBodyHeightAt` uses `roofBodyPlanes`.

### Cycle 8: a gambrel's gable-end wall has a five-corner top (core)

Behavior: the gambrel's `east` gable-end wall top runs (0 along the edge, 3000), (1000, 5000),
(4000, 6500), (7000, 5000), (8000, 3000): its pieces have breaks at 1000, 4000, and 7000 mm along
the edge with those top heights, and its bottoms are the plate.

Public surface: `deriveRoofGeometry(gambrelRoof(), floor).gableEndWalls` (`GableEndWall` with
`pieces: GableWallPiece[]` of `fromMm`, `toMm`, `topAtFrom`, `topAtTo`, `bottomAtFrom`,
`bottomAtTo`). The test author reads `core/roof/gable-end-walls.test.ts` for how pieces are
compared. GREEN: `gable-end-walls.ts` reads `roofBodyPlanes`.

### Cycle 9: break lines (core, scene)

Behavior: the mansard's lines are four eaves, four lower hips (corner to break corner), four
`break` lines at 5000 along the inner rectangle, four upper hips, and one ridge (4000, 4000, 6500)
to (6000, 4000, 6500); no line between a lower and an upper face is a ridge, and the break lines
are not dropped as cuts between pieces. The gambrel's lines are two eaves, four rakes, two breaks,
and one ridge. The plan primitives draw a break line in the crease style.

Public surface: `deriveRoofGeometry(...).lines`, `RoofLineKind` gains `'break'`,
`roofPlanPrimitives` from `core/scene/roof-plan-primitives.ts` (the test author reads its existing
test for the call shape and asserts a break line's style equals a hip's).

GREEN: decision 7 for `roof-lines.ts` and `joined-roof-lines.ts` (`kindAcross`);
`isCutBetweenPieces` compares tier as well as edge id; `STYLE_OF_LINE_KIND.break =
CREASE_STYLE`. Check every exhaustive `switch` or `Record` over `RoofLineKind` (`pnpm typecheck`
finds them) and give `break` the crease treatment.

### Cycle 10: a cross gable on a gambrel (core)

Behavior: an invented gambrel main block with a plain gable wing whose ridge runs into the
gambrel's south slope: the joined pass gives valleys from the wing eaves up to where the wing
ridge meets the gambrel surface (on the lower plane, the upper plane, or across the break,
depending on the wing ridge height; pin one case where the wing ridge meets the upper plane, so
each valley crosses the break); the part of the gambrel under the wing is hidden; the gambrel's
break line stops at the valleys; and the wing's gable-end walls do not poke through the gambrel.

Public surface: `deriveJoinedRoofGeometry(placed: PlacedRoofBody, others: readonly
PlacedRoofBody[]): RoofGeometry` and `placedRoofBodies(project)` or `placedRoofBodyOf` (the test
author reads `core/roof/joined-roof-samples-test-support.ts` and `joined-roof-lines.test.ts` for
the setup). The test author fixes the numbers in the RED commit with a throwaway probe of the
expected planes (the planes are linear, so each valley end is a plane intersection).

GREEN: `visible-roof-faces.ts`, `roof-line-surfaces.ts`, `roof-hidden-regions.ts`
(`eaveHeightPlane` uses `plane.pitch` and `plane.rise`; `clipBelowBody` uses `roofBodyPlanes`;
`eaveBandRegion` keeps `eavePlanes`), and `joined-gable-end-walls.ts` read the body planes;
`visibleRoofFaces` keeps the face tier.

If this cycle grows past one behavior (for example, gable-end walls fail on their own), split it
into 10a (faces and lines) and 10b (gable-end walls) and tell the orchestrator.

### Cycle 11: a porch roof runs on into an upper plane (core)

Behavior: `runOnDistance(body, edgeId, other)` for a porch-like shed body whose top edge sits
above the break of a two-plane house roof reads the upper plane, so the distance matches the
point where the shed meets the upper plane, not where it would meet an extended lower plane. A
shed that clears the break and is steeper than the upper plane never meets the house. Its
distance is the far side of the house, and `runOnAbuttingEdge` then leaves the porch roof at its
wall.

Public surface: `runOnDistance(body: RoofBody, edgeId: string, other: RoofBody): number` from
`core/roof/run-on-distance.ts` (the test author reads `abutting-edge-run-on.test.ts` and
`joined-porch-run-on.test.ts` for the setup). GREEN: `planeSlope` and `planeConstant` use the
plane's pitch and rise, and `runOnDistance` reads the `roofBodyPlanes` of the house roof and of the
porch roof (they are the eave planes of the porch roof today, since it has no profile).

### Cycle 12: the neighbor memo sees a profile edit (core, scene)

Behavior: when the profile of one roof changes (a new object with equal other fields), the
derived scene of a neighboring roof that joins it changes too; when the profile is replaced by an
equal one, the neighbor's node is reused.

Public surface: the scene deriver as `core/scene/roof-node-joined-reuse.test.ts` uses it (the test
author reads that test, which pins node reuse for joined roofs). GREEN: `sameRoofShape` compares
`profile` by value (both absent, or both present with the same number of breaks and equal
`height` and `pitchAbove` in each).

### Cycle 13: the upper paint key (core)

Behavior: `surfaceKey({ kind: 'roof-plane', roofId: 'r', edgeId: 'e', tier: 1 })` is
`'roof-plane:r:e:upper-1'`; without `tier` it is `'roof-plane:r:e'`; `surfaceKeyOwnerId` of the
upper key is `'r'`; `isRoofPaintKey` holds for it, so removing the roof drops it.

Public surface: `SurfaceRef`, `surfaceKey`, `surfaceKeyOwnerId`, `isRoofPaintKey` from
`core/index.ts`. Also `wholeSurfaceOf` maps the upper ref to `{ kind: 'roof-plane', roofId }`.
GREEN: `core/model/paint.ts` only (the `roof-plane` member gains `tier?: number`, and
`surfaceKeyParts` appends `upper-<tier>` after the edge id). The `tier` is meaningful only with
`edgeId`; the type may say so with a union, at the implementer's choice.

Schema: `SurfaceRef` is not stored in the document (paint keys are strings), so no schema change.
The test author confirms this by reading the schema; if it is stored, stop and report.

### Cycle 14: scene planes split by tier (core, scene)

Behavior: `roofPlanesOf(roof, geometry)` for the mansard gives eight `RoofPlaneNode`s, the upper
ones with `tier: 1`, `surface` `{ kind: 'roof-plane', roofId, edgeId, tier: 1 }`, and
`fallbackSurface` `{ kind: 'roof-plane', roofId }`; a plain roof's nodes are unchanged.

Public surface: `roofPlanesOf(roof: Roof, geometry: RoofGeometry): RoofPlaneNode[]`,
`roofSceneNode(roof, floor, joined?)`, `RoofPlaneNode.tier?: number`. Assert through
`roofSceneNode(...).planes` too, so the node carries them.

### Cycle 15: the upper frame runs on across the break (core, scene)

Behavior: for the mansard's `south` planes, the upper frame's `uAxis` equals the lower one's, its
`vAxis` is the unit vector up the upper slope (`(inward, pitchAbove) / hypot(1, pitchAbove)`),
and the v coordinate of a point on the break line is the same in both frames (`1000 * hypot(1,
2)` mm).

Public surface: `RoofPlaneNode.frame` (`SurfaceFrame` with `origin`, `uAxis`, `vAxis`) and the
`SurfacePoint` helpers the existing `core/scene/roof-scene-node.test.ts` uses to read u and v. The
lower frame must not change. GREEN: `planeFrame` takes the plane (pitch, rise, origin) instead of
reading `roof.pitch`; an upper origin sits one lower slope length below the break line, down the
upper plane.

### Cycle 16: a level plane meets a sloped plane (core)

Behavior: for a level plane (`pitch: 0`, `rise: 2000`) and a sloped plane at pitch 2 from y = 0
with `inward` (0, 1) and rise 0, `eavePlaneHeightAt` of the level plane is plate + 2000 at every
point; `halfPlaneBelow(level, sloped)` holds every point with y >= 1000 and none with y < 1000;
`halfPlaneBelow(sloped, level)` holds y <= 1000; every number in both results is finite. For two
level planes of equal rise, `halfPlaneBelow` holds every point. The lower of two level planes
against the higher one holds every point, and the higher against the lower holds none. The cycle 3
bit-identity test still passes.

Public surface: as cycle 3. The level against sloped cases already passed before this cycle, because
the code divides by the larger pitch; GREEN is only the both-level branch of decision 5, a zero
normal and the offset `plane.rise - other.rise`.

### Cycle 17: one deck plane above a break with pitch 0 (core)

Behavior: for `mansardDeckRoof()`, `roofBodyPlanes` returns the four lower planes in outline
order, then exactly one plane with `deck: true`, `pitch` 0, `rise` 2000, `tier` 1, and no edge
id; for the decked gambrel, the two lower planes and one deck plane. `eavePlanes` is unchanged.

Public surface: `roofBodyPlanes(roof)` and the plane type of decision 6 (the test reads `deck`,
`pitch`, `rise`, `tier`, and `edgeId`).

GREEN: the loop in `roofBodyPlanes` ends at a break with `pitchAbove === 0`, since nothing lies
above a deck, so it never divides by a deck pitch. Today it does divide by `pitchBelow`: with
pitch 2 and breaks `[{ height: 2000, pitchAbove: 0 }, { height: 3000, pitchAbove: 0.5 }]` the
second run is `1000 + 1000 / 0 = Infinity` and the upper origins come out `NaN`.

### Cycle 18: deck faces (core)

Behavior: `deriveRoofGeometry(mansardDeckRoof(), floor)` gives the four lower faces of the fixture
and one deck face with `deck: true`, `tier: 1`, no `edgeId`, and the fixture corners; the decked
gambrel gives two lower faces and its deck strip; soffits, fascias, and eave ends match the plain
hip and gable of the same outline. Also extend the cycle 6 properties with a deck arbitrary
(`pitchAbove` of 0): the faces tile the footprint and conform.

Public surface: as cycle 5, plus `RoofFace.deck?: true`. GREEN: decision 6 through `roof-faces.ts`
(one face for the deck plane), `roofEaves` skipping the deck, and corner grouping at the three
planes that meet at each deck corner.

### Cycle 19: break lines at the deck (core)

Behavior: the decked mansard's lines are four eaves, four lower hips, and four `break` lines along
the deck edge at 5000, with no ridge and no line inside the deck; the decked gambrel's lines are
two eaves, the rakes along both gable edges (lower and deck pieces), and two breaks.

Public surface: as cycle 9. GREEN: decision 7, where "rises or stays level" covers the deck side;
`isCutBetweenPieces` treats the deck as its own face group.

### Cycle 20: height over a deck and a level gable top (core)

Behavior: `roofBodyHeightAt` of the decked mansard is 4000 at (5000, 500), 5000 at (5000, 1000),
and 5000 at (5000, 4000); the decked gambrel's `east` gable-end wall top runs (0, 3000),
(1000, 5000), (7000, 5000), (8000, 3000), so its middle piece is level.

Public surface: as cycles 7 and 8.

### Cycle 21: a wing above a deck (core)

Behavior: an invented decked mansard main block with a plain gable wing on its south side whose
ridge rises above the deck height: the wing planes that rise above the deck show, each meets the
deck along a level valley at the deck height, the part of the deck under the wing is hidden, the
deck's break line stops where the wing meets it, and every coordinate is finite.

Public surface: as cycle 10. The test author fixes the numbers in the RED commit with a probe, as
in cycle 10 (for example a 4000 wide wing at pitch 1.5 and plate 3000, ridge 6000, against a deck
at 5000). GREEN: whatever in `visible-roof-faces.ts`, `roof-hidden-regions.ts` (`eaveHeightPlane`
for a level plane), and `joined-gable-end-walls.ts` still assumes a sloped plane.

### Cycle 22: a porch roof runs on into a deck (core)

Behavior: pins of two results of `runOnDistance` for a porch-like shed body against a decked
roof, each a finite number. A shed that rises and stands at or above the deck height at the wall
never comes down to the deck, so its distance is the far side of the house. A lower shed ends on a
lower plane or at the break, never on the deck.

Public surface: as cycle 11. The cycle may start green, since `planeSlope` and `planeConstant`
already handle a level plane without dividing by its pitch; if the pins pass at once, say so in
the RED report.

### Cycle 23: the deck paint key (core)

Behavior: `surfaceKey({ kind: 'roof-deck', roofId: 'r' })` is `'roof-deck:r'`;
`surfaceKeyOwnerId` of it is `'r'`; `isRoofPaintKey('roof-deck:r', 'r')` holds, so removing the
roof drops the key; `wholeSurfaceOf` maps the deck ref to `{ kind: 'roof-plane', roofId }`.

Public surface: `SurfaceRef`, `surfaceKey`, `surfaceKeyOwnerId`, `isRoofPaintKey`, `wholeSurfaceOf`
from `core/index.ts`. GREEN: the new member in `core/model/paint.ts` and `ROOF_KEY_KINDS` (decision
8); `pnpm typecheck` finds any exhaustive switch over `SurfaceRef['kind']` (the resolver, editor
labels) that needs the new kind. Not stored in the schema, as cycle 13 confirmed.

### Cycle 24: the deck scene plane (core, scene)

Behavior: `roofPlanesOf(mansardDeckRoof(), geometry)` gives four lower `RoofPlaneNode`s, as for a
plain hip, and one deck node with `deck: true`, no `edgeId`, `surface` `{ kind: 'roof-deck', roofId
}`, `fallbackSurface` `{ kind: 'roof-plane', roofId }`, and pieces that cover the deck face.

Public surface: as cycle 14, plus `RoofPlaneNode.deck?: true`.

### Cycle 25: the deck frame (core, scene)

Behavior: the deck node's frame is level: `uAxis` is the unit direction of the roof's first eave
edge in outline order (for the fixture, `south`, along +x in plan), `vAxis` is that edge's inward
normal (+y in plan), neither has a height part, and the u and v of a deck point equal its plan
coordinates along those axes measured from the plan origin. The lower frames do not change.

Public surface: as cycle 15. GREEN: `planeFrame` gets a level branch that never divides by the
pitch.

### Cycle 26: `roofShapeOf` (core)

Behavior: `roofShapeOf(roof)` is `'mansard'` for a profile on edges that read as hip, `'gambrel'`
for a profile on edges that read as gable, `'mixed'` for a profile on any other outline, and
`roofFormOf(roof.outline)` when there is no profile. A decked mansard is still `'mansard'` and a
decked gambrel still `'gambrel'`.

Public surface: `type RoofShape = RoofForm | 'mansard' | 'gambrel' | 'mixed'`,
`roofShapeOf(roof: Roof): RoofShape`, both exported. `roofFormOf(outline)` does not change.

### Cycle 27: two-plane presets (core, registries)

Behavior: `twoPlaneRoofPresetFor(period, shape)` returns the pitch and profile of the spec 7 table
for every period id (each profile one break, `height` and `pitchAbove` from the table; the Victorian
mansard has `pitchAbove` 0, a flat deck, and the Edwardian mansard has 0.25), and the
`unknown` row for an unknown id. The values are first guesses (spec 7); the registry's doc
comment says so.

Public surface: `twoPlaneRoofPresetFor(period: PeriodId, shape: 'mansard' | 'gambrel'): {
pitch: number; profile: RoofProfile }`, `builtinTwoPlaneRoofPresets`,
`TWO_PLANE_ROOF_PRESET_REGISTRY_VERSION` (1), from `core/index.ts`. Every entry satisfies the
cycle 2 rules (assert with `checkedRoof` on a sample roof). Same registry pattern as
`core/registries/roof-presets.ts`, which is not in `registryVersions`; keep it that way.

### Cycle 28: parameters carry the profile (core, commands)

Behavior: `setRoofParameters` with a profile sets it, a deck included; with parameters that leave
`profile` out it clears it; undo restores the earlier profile; a profile that breaks the cycle 2
rules is refused and leaves the roof as it was; `roofParametersOf(roof)` copies the profile.

Public surface: `RoofParameters` gains `profile`; `setRoofParameters(floorId, roofId, parameters)`,
`roofParametersOf`, the dispatcher (the test author reads
`core/commands/handlers/set-roof-parameters.test.ts`, `roof-parameters-of.test.ts`, and
`roof-commands-test-support.ts` for the setup). GREEN: `withParameters` deletes `profile` when
absent, as it does `plateHeight`.

### Cycle 29: `setRoofForm` (core, commands)

Behavior: one `floor/set-roof-form` command sets named edge kinds and the parameters together,
undo restores both in one step, and a result the rules refuse leaves the roof unchanged.

Public surface: `SET_ROOF_FORM = 'floor/set-roof-form'`, `SetRoofFormParams { floorId; roofId;
kinds: Record<string, RoofEdgeKind>; parameters: RoofParameters }`, `setRoofForm(floorId: string,
roofId: string, form: { kinds; parameters }): Command<SetRoofFormParams>` (three parameters for the
lint limit). Retrofit in the RED commit: add the command's sample (with a one-break profile) to
`core/commands/testing/project-command-samples.ts` and raise the expected count in
`core/commands/handlers/register-all-project-commands.test.ts`; grep for other sweeps over
registered commands (`core/commands/entrance-every-command.test.ts`,
`core/commands/commands-keep-schema.test.ts`) and update them in the same commit.

### Cycle 30: Mansard and Gambrel in the Form picker (editor)

Behavior: the Form group offers Mansard after Hip when `roofFormsFor` includes `hip`, and Gambrel
after Gable when it includes `gable`; a click on Mansard dispatches one `setRoofForm` with the hip
edge kinds, the preset pitch, and the preset profile of the project's period; on a mansard, a
click on Hip dispatches one `setRoofForm` with the hip kinds, the plain preset pitch, and no
profile; the selected option reads Mansard or Gambrel from `roofShapeOf`.

Public surface: `RoofInspector(props: ElementInspectorProps)` rendered as in
`editor/elements/roof/roof-inspector.test.tsx`, with a spy `dispatch`; the expected commands built
from `setRoofForm`, `edgeKindsForForm`, `twoPlaneRoofPresetFor`, and `roofPresetFor`.

### Cycle 31: Break height and Upper pitch fields (editor)

Behavior: a two-plane roof shows a Break height length field and an Upper pitch field under
Pitch, filled from the roof's own profile (not the preset); a plain roof shows neither;
committing a value dispatches `setRoofParameters` with the new profile and the other parameters
unchanged; Upper pitch 0 is dispatched (a deck); a value the rules refuse (a negative upper pitch,
an upper pitch at or above Pitch, a break height of 0) is not dispatched and shows the field's
usual invalid state.

Public surface: `RoofInspector` as cycle 30, field labels "Break height" and "Upper pitch". Add a
story for a mansard roof in `roof-inspector.stories.tsx` or `roof-parameter-fields.stories.tsx`
(story coverage), and one for a decked mansard.

### Cycle 32: the finish list names lower and upper planes (editor)

Behavior: for a mansard, the "Applies to" options read "Whole roof", then "Plane 1 (lower)" to
"Plane 4 (lower)", then "Plane 1 (upper)" to "Plane 4 (upper)"; picking an upper plane targets
`{ kind: 'roof-plane', roofId, edgeId, tier: 1 }`; a plain roof's list is unchanged.

Public surface: `RoofFinishSection` rendered as in `roof-finish-section.test.tsx`.

### Cycle 33: the finish list offers the deck (editor)

Behavior: for a decked mansard, the "Applies to" options read "Whole roof", "Plane 1 (lower)" to
"Plane 4 (lower)", then "Deck"; picking Deck targets `{ kind: 'roof-deck', roofId }`; "Same as the
roof" on the deck clears its key.

Public surface: as cycle 32.

### Cycle 34: the harness house (bridge, app)

Behavior: scene key `two-plane-roof-house` resolves to an invented two-story house: a decked
mansard main block on the upper floor and a one-story gambrel wing on the south side whose ridge
runs into the main block, so the scene has a level break on both bodies, a deck, upper planes on
the wing, and valleys from the wing.

Public surface: the fixture factory pattern of `bridge/react/every-roof-harness-fixtures.ts` and its
test (`deriveSceneGraph`, roof node planes with tiers), `HARNESS_GEOMETRY_SCENE_KEYS` in
`app/harness-environment.ts` and its test. The fixture names its figures as constants. The contract
both roles read: main block 9000 by 7000 at elevation 3000 with plate 2700 above it, mansard pitch
and break height of the Victorian row with `pitchAbove` 0 (a deck); wing 4000 wide, 4000 deep,
gambrel at the Colonial row, on the south wall (the camera looks at low y). The test author may
adjust sizes in the RED commit if a probe shows the wing ridge misses the main roof; state the final
numbers in the commit body.

### Cycle 35: darwin baseline (test(e2e), outside the cycle)

Add `test('renders a mansard house with a gambrel wing to a stable canvas', ...)` to
`e2e/tests/scene-visual-regression.spec.ts`, calling `captureShell(page,
'&scene=two-plane-roof-house', 'scene-two-plane-roof-house-webgl.png')`. Render with the sandbox off
from a fresh build on its own port: `pnpm build && E2E_PORT=4184 pnpm exec playwright test
--project=scene-webgl e2e/tests/scene-visual-regression.spec.ts -g "mansard house"
--update-snapshots`. Look at the PNG (four steep lower planes, a level break, a flat deck, the
gambrel wing's upper planes and five-corner gable, valleys) before committing. Run the whole spec
once without `--update-snapshots`. Commit: `test(e2e): pin the mansard and gambrel house scene to a
baseline`.

### Cycle 36: Linux baseline (orchestrator, after the first push)

`gh workflow run refresh-scene-baselines.yml --repo drmrd/vernacular --ref
feat/mansard-and-gambrel-roofs`, download the `scene-baselines` artifact, look at the PNG, and
commit only `scene-two-plane-roof-house-webgl-scene-webgl-linux.png`: `test(e2e): add the Linux
baseline for the mansard and gambrel house scene`. Until then the CI scene job fails on the
missing snapshot. The off-hours windowing comes before the first push.

### Cycle 37: e2e journey (test(e2e))

`e2e/tests/journeys/make-a-mansard-roof-in-the-inspector.spec.ts`: draw a rectangle roof (as
`draw-a-roof.spec.ts` does), pick Mansard in the inspector, check Break height and Upper pitch
appear with the preset values, change Break height, set Upper pitch to 0 and check that the finish
"Applies to" list offers Deck. Break height and then Upper pitch join into one undo step, so the
journey makes two steps after the drawn roof: the form change and the two edits. Undo once and
check the fields show the preset values again, then undo a second time and check the Form reads Hip
again. A third undo would remove the drawn roof. Use the
helpers of `edit-a-roof-and-a-chimney-in-the-inspector.spec.ts`. Run it locally from a fresh build
on its own port. If the journey-coverage gate needs a registry entry, add it in the same commit.
Commit: `test(e2e): make a mansard roof in the inspector and undo it`.

## Review focus

1. **Bit identity.** Any change in an existing roof test or baseline is a defect in this lane.
   Run the full core roof suite after cycles 3, 5, 9, and 10 and confirm no existing test moved.
2. **The four-plane corner** at each lower hip's top (cycle 5): corner grouping must make one
   corner, not two a hair apart, or a sliver face or a short phantom line appears.
3. **A break above the apex** (a narrow roof with a tall break): no upper faces, no break lines,
   and no empty upper scene planes. Add this as a test case in cycle 5 or 9 (a 2000 mm wide
   gambrel at pitch 2 with a 3000 mm break).
4. **Tier in every edge-id lookup:** `roofEaves`, `isCutBetweenPieces`, `visibleRoofFaces`,
   `roofPlanesOf`, the finish list. A missed site shows as an eave on an upper face, a missing
   break line, or merged lower and upper scene planes.
5. **`eavePlanes` versus `roofBodyPlanes`.** Eaves, soffits, fascias, and eave bands use the eave;
   everything about the surface uses the body planes.
6. **Run-on and hidden regions** use each plane's own pitch, not the roof pitch.
7. **#1649 stays open:** nothing in `core/porch/` changes, and `RoofProfile` and `RoofBreak` are
   exported.
8. **The deck.** One deck plane, never one per edge; no division by a pitch of 0 anywhere
   (decision 5 and the global constraint); eave consumers skip the deck; a deck face and a deck
   scene plane have no `edgeId`. Run the core roof suite after cycles 16, 18, and 21.
9. **The profile list.** Geometry loops over `breaks` and never reads `breaks[0]` alone; only the
   rules and the inspector assume one break.

## Done when

| Issue #1279 acceptance (spec 10)                          | Proved by                         |
| --------------------------------------------------------- | --------------------------------- |
| Mansard: four steep planes, shallow top, level break      | Cycles 5, 9, 35                   |
| Gambrel: two-plane slopes, five-corner gable-end walls    | Cycles 5, 8, 35                   |
| A cross gable joins a gambrel along valleys               | Cycles 10, 35                     |
| Save and reload keep the profile; old documents unchanged | Cycle 1                           |
| Inspector presets; separate upper and lower finishes      | Cycles 13, 14, 27, 30, 31, 32, 37 |
| A decked mansard with its own deck finish                 | Cycles 2, 16 to 25, 33, 35, 37    |
| Profile values stored per roof and edited                 | Cycles 1, 28, 31, 37              |

## Gate

```sh
pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build
pnpm schema:check
pnpm rgb:audit
```

The orchestrating session runs `pnpm green:proof --commit HEAD` in the background after each
GREEN that touches more than 25 lines of `core/roof/` (ADR-0225), and at least after cycles 3, 5,
10, 16, 18, 21, and 29. Before landing, `/clean-code-review` and `/review`.

## Records

- ADR-0284 and the spec land in the first `docs:` commit with the roofs spec amendments.
- Cycle 1 is followed by the `docs:` commit for the format specification.
- After landing, the knowledge curator checks ADR-0245 and ADR-0271 for lines that say "one plane
  per eave" and adds a pointer to ADR-0284 if needed.

## Not in this plan

- **More than one break.** The schema and the geometry take it; lifting the rule, the inspector,
  and the finish list labels are later work (spec 9).
- **A bellcast eave** (a convex profile). It needs a different rule from the lowest plane.
- **A profile on each edge.** An optional override on the edge (spec 9). Planes carrying their
  own pitch make it a smaller step later.
- **A mansard on a porch** (#1649). Spec 8 lists what it needs.
- **Adding mansard and gambrel to the every-roof test building** (#1570 follow-up). Optional,
  after this lands.
- **An "All upper planes" finish scope.** It needs a second fallback step; adding it later changes
  no stored key.
