# Put a Mansard Roof on a Porch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review` with `pnpm green:proof --commit HEAD` in the background, then `/refactor` or an empty marker commit.

**Goal:** A user gives a porch a mansard roof from the porch inspector, edits its pitch, break height, upper pitch, and overhang, and sees the lower planes, the break line, and the upper planes or deck in the plan and in 3D; one undo reverses the change and save and reload keep it (issue #1649).

**Architecture:** `PorchRoof` gains the optional `profile` of ADR-0284, and `porchRoofOn` copies it onto every roof body of the porch, so the joined roof pass and the roof rules do the geometry. Three porch-side gaps that a probe found are fixed: the porch node merges planes by edge id and tier, run-on bodies give their break lines, and the upper planes and the deck get porch paint keys. One new command sets the edge kinds and the porch roof values in one undo step, and the inspector offers Mansard after Hip with the Break height and Upper pitch fields of the roof inspector.

**Tech Stack:** TypeScript, Vitest, React (editor), Playwright (journeys and scene baselines), Storybook (plan and inspector stories).

**Spec:** `docs/specs/2026-12-18-mansard-and-gambrel-roofs.md` section 8, with ADR-0284 (the profile) and ADR-0281 (porch bodies). Design decisions that those leave open are in `docs/knowledge/decisions/ADR-0290-a-porch-roof-takes-the-roof-profile-and-keeps-its-lower-and-upper-planes-apart.md`. Read the ADR first.

## Global Constraints

- `core/` imports no React and no Three.js; `engine/` is the only Three.js importer; this plan changes nothing in `engine/`.
- All mutations go through `dispatch(command)`. A form button press is one command and one undo step.
- No em-dashes in new text; US spelling (millimeter, meter, color); no names of other planner products.
- Conventional Commits, subject at most 100 characters, no milestone tags, no AI mentions, no `Co-Authored-By`. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Lane rules: commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand; never run `git stash`; node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`).
- A RED test that adds a registered command also adds its sample to `core/commands/testing/floor-command-samples.ts` and raises `REGISTERED_COMMAND_COUNT` in `core/commands/handlers/register-all-project-commands.test.ts` from 92 to 93, in the same RED commit.
- Spec edits named in ADR-0290 "Changes to existing specs" land with the cycle that makes them true, after a `humanizer` pass.
- ADR number: only ADR-0290. If a second record seems needed, stop and report.

## Probe results this plan relies on (2026-12-21)

A scratch build copied `profile` onto the porch bodies (not committed). With lower pitch 3:

- A rectangle alone, or against the 6000 by 4000 hip roof of the harness room: three lower planes, the deck or three upper planes, three break lines, no plan point on two faces, all numbers finite. Only the paint keys were wrong.
- `wrapAroundPorch()` and `insideCornerPorch()` from `core/porch/porch-inside-corner-samples-test-support.ts` with break 450 and upper pitch 0.25: four planes, all with `tier: 1`, where eight were expected (`planesMergedByEdge` merges by edge id only). Keyed by edge id and tier, eight planes come out.
- The run-on case of Task 4 (numbers there): without `'break'` in `LINE_KINDS_BETWEEN_PLANES` the break lines of the arm ends stop at the wall line; with it, segments `(5800, 0)` to `(5800, 200)` and `(0, 3800)` to `(200, 3800)` at height 2800 appear.

## Review Focus

1. A tall break on a narrow porch (break height above where the lower slopes meet): the porch keeps a plain-looking steep roof, no deck plane, no thrown error, finite numbers. Test in Task 2.
2. A mansard porch beside a mansard house roof (two two-plane bodies joined): no plan point on two faces, finite numbers. Test in Task 2.
3. A porch stored clockwise in a file: the shape reading and the form change give the same result as the counterclockwise porch. Test in Task 6 (`BOTH_WINDINGS`).
4. Undo after a Mansard press restores the edge kinds, the pitch, the overhang, and the absence of a profile exactly. Test in Task 7.
5. An Upper pitch at or above Pitch typed in the porch inspector: the field shows "Upper pitch must be at least 0 and below Pitch" and nothing is stored. Test in Task 10.

---

## Part A: the model and the geometry (core)

### Task 1: Store a profile on a porch roof (schema version 19, revision 4)

**Files:**

- Test: `core/format/codec/encode-document-porch-roof-profile.test.ts` (new), `tests/format/schema-drift.test.ts`
- Modify: `core/model/porch.ts`, `core/model/factories.ts` (`CURRENT_SCHEMA_REVISION` and its comment), `schema/README.md`, `docs/specs/2026-06-10-vernacular-floor-plan-format.md` (Porch entry)
- Generated by `pnpm schema:generate`: `schema/19/revision-4/vernacular.schema.json`, `core/model/known-keys.json`, `core/format/generated/current-schema-validator.js`, `core/format/generated/tolerant-schema-validator.js`

**Interfaces:**

- Produces: `PorchRoof.profile?: RoofProfile` (type from `core/model/roof.ts`), `CURRENT_SCHEMA_REVISION === 4`.

- [ ] **RED.** Mirror `core/format/codec/encode-document-roof-profile.test.ts` for a porch built with `samplePorch({ roof: { pitch: 3, overhang: 60, profile: { breaks: [{ height: 600, pitchAbove: 0 }] } } })`:
  - `it('survives an encode and a decode, written at the revision that adds it')`: decoded porch roof `toStrictEqual` the original; written `meta.schemaRevision` is `4`.
  - `it('writes no profile key for a porch roof without one, and reads it back without one')`.
  - `it('accepts a profile with two breaks, because the limit of one is a rule and not a schema bound')`.
  - `it('accepts a pitchAbove of 0, which is a flat deck')`.
  - In `tests/format/schema-drift.test.ts` change the reminder case to `it('is revision 4 while the version is 19')` with `expect(SCHEMA_REVISION).toBe(4)`.
- [ ] Run `pnpm exec vitest run core/format/codec/encode-document-porch-roof-profile.test.ts tests/format/schema-drift.test.ts`. Expected: FAIL (revision is 3; the schema refuses `profile` on `PorchRoof`). Commit `test: pin the profile of a porch roof in the schema and the document round trip`.
- [ ] **GREEN.** Add `profile?: RoofProfile` to `PorchRoof` with the doc comment "Where the slope changes with height, as on a roof (ADR-0284). Absent means one plane of `pitch` on each eave." Set `CURRENT_SCHEMA_REVISION = 4`; extend the comment: "Revision 4 adds the optional PorchRoof.profile field." Run `pnpm schema:generate`. Add the revision 4 row to `schema/README.md` as the revision 2 and 3 rows read. In the format spec Porch entry, after "`roof` has a `pitch` and an `overhang`", add that `roof` may also have a `profile` with the shape and the rules of the Roof `profile` (schema version 19, revision 4; ADR-0290); humanizer pass on the changed sentences. Check `createPorch` passes `roof` through whole (it copies the object); no change expected.
- [ ] Run the two test files, then `pnpm schema:check` and `pnpm typecheck`. Expected: PASS. Commit `feat: store an optional profile on a porch roof and publish schema version 19 revision 4`.
- [ ] **BLUE.** Review (Sonnet: under 25 lines of product code, no I/O change beyond generated files). Refactor or empty marker.

### Task 2: Every roof body of a porch carries its profile

**Files:**

- Test: `core/porch/porch-roof-profile.test.ts` (new), `core/scene/porch-roof-node-mansard.test.ts` (new)
- Modify: `core/porch/porch-roof.ts` (`porchRoofOn`)

**Interfaces:**

- Consumes: `PorchRoof.profile` (Task 1).
- Produces: bodies from `porchRoof`, `porchRoofBodies`, and run-ons carry `profile`; nothing else changes.

Shared values for the tests: `DECK_PROFILE = { breaks: [{ height: 600, pitchAbove: 0 }] }`, `UPPER_PROFILE = { breaks: [{ height: 450, pitchAbove: 0.25 }] }`, lower pitch `3`, overhang `60`.

- [ ] **RED**, `core/porch/porch-roof-profile.test.ts`:
  - `porchRoof(samplePorch({ roof: { pitch: 3, overhang: 60, profile: DECK_PROFILE } }))?.profile` `toStrictEqual(DECK_PROFILE)`.
  - Every body of `porchRoofBodies(insideCornerPorch({ roof: { pitch: 3, overhang: 60, profile: UPPER_PROFILE } }))` has `profile` equal to `UPPER_PROFILE`.
  - `porchRoof(samplePorch())` has no `profile` key (`not.toHaveProperty('profile')`).
  - `checkedPorch(samplePorch({ roof: { pitch: 0.25, overhang: 300, profile: { breaks: [{ height: 600, pitchAbove: 0.5 }] } } }))` throws `'Upper pitch must be at least 0 and below Pitch'`.
- [ ] **RED**, `core/scene/porch-roof-node-mansard.test.ts` (use `projectOf`, `porchNodesTwice`, `porchNodeOfId`, `roofNodesTwice`, `roofNodeOfId`, `withChanged` from `core/scene/porch-reuse-test-support.ts`):
  - `samplePorch` with `DECK_PROFILE`, alone: the roof node has three planes without `tier` and one plane with `deck: true` whose piece heights all equal `2700 + 600`; its lines include exactly three of kind `'break'`.
  - The same porch through `porchRoofPrimitives` (from `core/scene/porch-plan-lines.ts`): three primitives carry the crease style `{ stroke: 'lightHiddenLine', dash: 'hidden' }` along the break lines.
  - Review Focus 1: `samplePorch` cut to under 800 mm deep (the test uses 600 mm; edit the outline's y values) with `{ breaks: [{ height: 2400, pitchAbove: 0 }] }`. At pitch 3 the front slope reaches the 2400 break 800 mm in from the eave, so a deeper porch keeps a deck strip behind it; at 600 mm the slope meets the wall 1800 mm above the plate. Expected: no plane with `deck: true`, every number in the node finite (`numbersIn` from `core/roof/numbers-in-test-support.ts`).
  - Review Focus 2 and the house join: `wrapAroundPorch` with `UPPER_PROFILE` beside `mainRoof()` (from `core/roof/joined-roof-samples-test-support.ts`), and again beside `mainRoof()` given `profile: { breaks: [{ height: 1500, pitchAbove: 0 }] }` and `pitch: 2`: over a 250 mm grid that covers both footprints, no point lies strictly inside two pieces of the porch node and the roof node together (`liesStrictlyInside` from `core/roof/visible-roof-faces-test-support.ts`); every number finite. The porch node has at least one plane with `tier: 1`.
  - Node reuse: `it('gives the house roof a new node when the break height of the porch beside it changes')`: `roofNodesTwice(project, withChanged(project, { porch: higherBreak }))`, the `mainRoof` node is not the same object.
- [ ] Run both files. Expected: FAIL (no profile on the bodies: no deck, no break lines, no tier, same house node). Commit `test: pin that the roof bodies of a porch carry its profile into the plan, the 3D planes, and the joins`.
- [ ] **GREEN.** In `porchRoofOn`, set `roof.profile = values.profile` when it is defined, as `plateHeight` is set. Nothing else.
- [ ] Run both files and `pnpm exec vitest run core/porch core/scene core/roof`. Expected: PASS, and no existing porch test changes. Commit `feat: give every roof body of a porch the profile of its roof`.
- [ ] **BLUE.** Sonnet review; marker or refactor.

### Task 3: A porch of several bodies keeps its lower and upper planes apart

**Files:**

- Test: `core/scene/porch-roof-node-mansard-bodies.test.ts` (new)
- Modify: `core/scene/merged-porch-roof.ts` (`planesMergedByEdge`)

- [ ] **RED.** For `wrapAroundPorch` and `insideCornerPorch`, each with `{ pitch: 3, overhang: 60, profile: UPPER_PROFILE }` and alone (`projectOf([], [porch])`):
  - The planes with `tier === 1` and the planes without a tier each number one per roof slope: 4 and 4 for both samples (one per distinct `edgeId`).
  - Every piece corner of a lower plane is at most `plate + 450 + 1` high, and every piece corner of an upper plane at least `plate + 450 - 1` (plate 2400 for both samples).
  - The upper plane's `frame` differs from the lower plane's `frame` of the same edge.
  - With `DECK_PROFILE`: exactly one plane has `deck: true`, and it holds the deck pieces of every body (pieces count greater than 1 for `wrapAroundPorch`).
- [ ] Run the file. Expected: FAIL on the plane counts (4 planes, all `tier: 1`). Commit `test: pin one lower and one upper plane for each slope of a mansard porch of several roof bodies`.
- [ ] **GREEN.** `planesMergedByEdge` keys the map by edge id and tier (a deck plane, which has neither, keeps one key of its own). Update the doc comment: "One plane for each outline edge and tier, and one deck." Rename the function to `planesMergedByEdgeAndTier`.
- [ ] Run the file and `pnpm exec vitest run core/scene`. Expected: PASS; one-plane porch tests unchanged. Commit `fix: merge the planes of a porch roof by edge and tier so the upper planes stay apart from the lower ones`.
- [ ] **BLUE.** Sonnet review; marker or refactor.

### Task 4: A run-on body of a porch gives its break lines

**Files:**

- Test: `core/scene/porch-roof-node-mansard-run-on.test.ts` (new)
- Modify: `core/scene/merged-porch-roof.ts` (`LINE_KINDS_BETWEEN_PLANES`)

The probe case, built in the test with `createRoof` and `createPorch`:

- House roof `house`: eave edges `south (0, 0)`, `east (6000, 0)`, `north (6000, 4000)`, `west (0, 4000)`, pitch 0.5, overhang 400, rake overhang 300, plate height 2700.
- Porch `porch`: edges `south (-2000, -2000)`, `east-end (6000, -2000)`, `south-wall (6000, 0)` attached, `west-wall (0, 0)` attached, `north-end (0, 4000)`, `west (-2000, 4000)`; deck drop 150; plate height 2200; roof pitch 3, overhang 300, profile `{ breaks: [{ height: 600, pitchAbove: 0 }] }`.

- [ ] **RED.** In `projectOf([house], [porch])`:
  - `placedRoofBodies(project)` has at least one body with `runOnOf` set (a premise check, so a later change of the run-on rules fails here and not silently).
  - The porch node's `'break'` lines on `x = 5800` (within 1 mm) cover `y` from `-1800` to `200` as a union of spans, and those on `y = 3800` cover `x` from `-1800` to `200`; all at height 2800.
- [ ] Run the file. Expected: FAIL (coverage ends at 0). Commit `test: pin that the break lines of a mansard porch run on past the wall with its run-on bodies`.
- [ ] **GREEN.** Add `'break'` to `LINE_KINDS_BETWEEN_PLANES`; the comment of `mergedPorchRoof` lists "the lines between its planes" without naming kinds.
- [ ] Run the file and `pnpm exec vitest run core/scene`. Expected: PASS. Commit `fix: keep the break lines of the run-on bodies of a porch roof`.
- [ ] **BLUE.** Sonnet review; marker or refactor.

### Task 5: The upper planes and the deck of a porch roof have their own paint keys

**Files:**

- Test: `core/model/porch-roof-upper-and-deck-keys.test.ts` (new), `core/scene/porch-roof-node-mansard-surfaces.test.ts` (new); retrofit any exhaustive `Record<PorchSurfaceRef['kind'], ...>` in tests that the new kind breaks (grep `PorchSurfaceRef['kind']`).
- Modify: `core/model/paint.ts`, `core/paint/porch-paint-keys.ts`, `core/scene/porch-roof-node.ts`, `docs/specs/2026-12-04-roofs-and-porches.md` (section 9.1 table), `docs/specs/2026-12-11-porch-views.md` (section 4.2)

**Interfaces:**

- Produces: `SurfaceRef` members `{ kind: 'porch-roof'; porchId: string; edgeId?: string; tier?: number }` and `{ kind: 'porch-roof-deck'; porchId: string }`.

- [ ] **RED**, keys:
  - `surfaceKey({ kind: 'porch-roof', porchId: 'p', edgeId: 'south', tier: 1 })` is `'porch-roof:p:south:upper-1'`; `surfaceKey({ kind: 'porch-roof-deck', porchId: 'p' })` is `'porch-roof-deck:p'`; the deck key differs from `surfaceKey({ kind: 'porch-roof', porchId: 'p', edgeId: 'deck' })`.
  - `isPorchPaintKey` holds for both keys and porch `p`, and not for porch `p2`.
  - A `removePorch` dispatched on a project whose `paint` has both keys for the porch leaves neither (follow `core/commands/handlers/remove-porch.test.ts`).
- [ ] **RED**, node: for `samplePorch` with `UPPER_PROFILE`, each upper plane's `surface` is `{ kind: 'porch-roof', porchId: 'porch-sample', edgeId, tier: 1 }`; with `DECK_PROFILE`, the deck plane's `surface` is `{ kind: 'porch-roof-deck', porchId: 'porch-sample' }`; every plane's `fallbackSurface` is `{ kind: 'porch-roof', porchId: 'porch-sample' }`; a lower plane's `surface` has no `tier` key.
- [ ] Run both files. Expected: FAIL (type errors on the new members; wrong keys). Commit `test: pin the paint keys of the upper planes and the deck of a porch roof`.
- [ ] **GREEN.** Add the two `SurfaceRef` members; `porchSurfaceKeyParts` gives `porch-roof` parts with the optional edge id and then `upper-<tier>`, as `roofSurfaceKeyParts` does, and `porch-roof-deck` parts `[kind, porchId]`; add `'porch-roof-deck'` to `PORCH_KEY_KINDS`; `porchRoofPlane` maps a deck plane to the deck ref and passes `tier` through. Update the spec tables named in ADR-0290 (humanizer on the changed prose).
- [ ] Run both files and `pnpm exec vitest run core editor/paint`. Expected: PASS. Commit `feat: give the upper planes and the deck of a porch roof their own paint keys`.
- [ ] **BLUE.** Opus review (touches the paint model shared by storage); refactor or marker.

### Task 6: The shapes a porch roof can take and the values a shape press gives

**Files:**

- Test: `core/porch/porch-roof-shapes.test.ts` (new)
- Create: `core/porch/porch-mansard-roof.ts`
- Modify: `core/porch/porch-roof-form.ts`, `core/index.ts` (exports)

**Interfaces:**

- Consumes: `twoPlaneRoofPresetFor(period, 'mansard')`, `porchPresetFor(period)`, `DEFAULT_PORCH_ROOF`, `PORCH_BEAM_DEPTH_MM` (200), `porchOutlineForForm`, `porchRoofForms`, `porchRoofFormOf`.
- Produces:
  - `export const PORCH_MANSARD_BREAK_HEIGHT_MM = 600`
  - `export function porchMansardRoof(period: PeriodId, current: PorchRoof): PorchRoof`: pitch and `pitchAbove` from the period's mansard preset, break height 600, overhang `Math.min(current.overhang, floorTo10(PORCH_BEAM_DEPTH_MM / pitch))`.
  - `export function porchPlainRoof(period: PeriodId): PorchRoof`: pitch and overhang of `porchPresetFor(period).roof`, else `DEFAULT_PORCH_ROOF`; no profile.
  - `export type PorchRoofShape = RoofForm | 'mansard'`
  - `export function porchRoofShapes(porch: Porch): PorchRoofShape[]`: `porchRoofForms` with `'mansard'` right after `'hip'`.
  - `export function porchRoofShapeOf(porch: Porch): PorchRoofShape | 'mixed'`: `porchRoofFormOf`, then a profile turns `'hip'` into `'mansard'` and any other form into `'mixed'`.
  - `export interface PorchRoofFormChange { outline: PorchEdge[]; roof: PorchRoof }`
  - `export function porchRoofFormChange(porch: Porch, shape: PorchRoofShape, period: PeriodId): PorchRoofFormChange`: outline from `porchOutlineForForm(porch, shape === 'mansard' ? 'hip' : shape)`; roof from `porchMansardRoof` for mansard, `porchPlainRoof` for a plain shape on a porch with a profile, else `porch.roof` unchanged. Throws for a porch with no roof.

These values follow the owner's ruling on decision 1 (porch-sized values, which stay editable: Tasks 9 and 10).

- [ ] **RED**, with `victorian` (mansard preset 3, 2400, 0) and the inspector tests' unknown period (2, 1800, 0.25):
  - `porchRoofShapes(samplePorch())` is `['hip', 'mansard', 'gable', 'shed']`; `porchRoofShapes(insideCornerPorch())` is `['hip', 'mansard']`; a porch with no roof gives `[]`.
  - `porchRoofShapeOf` is `'mansard'` for `samplePorch` with a profile, `'hip'` without, `'mixed'` for a profile with the south edge set to gable (`porchOutlineWithSideKind`), and `'mansard'` for `wrapAroundPorch` with a profile.
  - `porchRoofFormChange(samplePorch(), 'mansard', 'victorian').roof` is `{ pitch: 3, overhang: 60, profile: { breaks: [{ height: 600, pitchAbove: 0 }] } }`; for `'interwar'` (2.5, 0.33) `{ pitch: 2.5, overhang: 80, profile: { breaks: [{ height: 600, pitchAbove: 0.33 }] } }`; for `'modern'` `{ pitch: 2, overhang: 100, profile: { breaks: [{ height: 600, pitchAbove: 0.25 }] } }`. A porch whose overhang is already 40 keeps 40.
  - Its `outline` has every open edge with roof edge kind `eave` and the attached edge unchanged.
  - `porchRoofFormChange(mansardPorch, 'hip', 'victorian').roof` is `{ pitch: 0.25, overhang: 300 }` (Victorian porch preset) with no `profile` key; `'postwar'` (no porch roof preset) gives `DEFAULT_PORCH_ROOF`.
  - `porchRoofFormChange(samplePorch(), 'gable', 'victorian').roof` is `samplePorch().roof` unchanged.
  - Review Focus 3: for each of `BOTH_WINDINGS` (from `core/porch/porch-samples-test-support.ts`), `porchRoofShapeOf` and the `roof` of `porchRoofFormChange` agree with the counterclockwise porch.
- [ ] Run the file. Expected: FAIL (functions missing). Commit `test: pin the shapes a porch roof offers and the values a press on Mansard or a plain form gives`.
- [ ] **GREEN.** Implement the interfaces above; export them from `core/index.ts`.
- [ ] Run the file and `pnpm exec vitest run core/porch`. Expected: PASS. Commit `feat: read a porch roof as a mansard and work out the outline and values of a change of shape`.
- [ ] **BLUE.** Opus review (over 25 lines); refactor or marker. `porchRoofForms` and `porchRoofFormOf` stay if anything else uses them after Task 8; otherwise the refactor of Task 8 may inline them.

### Task 7: One command sets the roof form of a porch

**Files:**

- Test: `core/commands/handlers/set-porch-roof-form.test.ts` (new), `core/commands/testing/floor-command-samples.ts`, `core/commands/handlers/register-all-project-commands.test.ts` (92 to 93)
- Modify: `core/commands/handlers/porch-commands.ts`, `core/commands/handlers/porch-command-handlers.ts`, `core/index.ts`

**Interfaces:**

- Consumes: `PorchRoofFormChange` (Task 6).
- Produces: `SET_PORCH_ROOF_FORM = 'floor/set-porch-roof-form'`, `SetPorchRoofFormParams { floorId: string; porchId: string; outline: PorchEdge[]; roof: PorchRoof }`, `setPorchRoofForm(floorId: string, porchId: string, change: PorchRoofFormChange): Command<SetPorchRoofFormParams>` with description `'Set porch roof form'` and no `coalesceWith`.

- [ ] **RED** (model on `core/commands/handlers/set-roof-form.test.ts`, with `createEditorSession` or the dispatcher the porch command tests use):
  - Dispatching the change of Task 6 for Mansard on `samplePorch` stores the eave kinds and the roof with the profile, in one history entry.
  - Review Focus 4: one undo gives back the stored porch `toStrictEqual` the porch before (edge kinds, pitch, overhang, no `profile` key); redo gives the mansard porch again.
  - A change whose roof breaks the roof rules (`pitchAbove` 4 with pitch 3) is refused with the sentence `'Upper pitch must be at least 0 and below Pitch'` and the document is unchanged.
  - A command naming a porch not on the floor is refused.
  - Two presses in a row are two undo steps.
  - Add the sample `[porches.SET_PORCH_ROOF_FORM]: () => porches.setPorchRoofForm(floor, ids.mainPorch, mansardChangeOfMainPorch()).params` and raise the count to 93.
- [ ] Run the file and `register-all-project-commands.test.ts`. Expected: FAIL. Commit `test: pin that one porch roof form command sets the edge kinds and the roof in one undo step`.
- [ ] **GREEN.** Add the creator and the handler: `replacePorchOnFloor(state, params, (porch) => porchWithOutline({ ...porch, roof: params.roof }, params.outline))`, so the porch rules check the porch once with both changes. Register it.
- [ ] Run the file, `pnpm exec vitest run core/commands`, and the schema, extension, and entrance sweeps (`core/commands/commands-keep-schema.test.ts`, `core/commands/extensions-survive.test.ts`, `core/commands/entrance-every-command.test.ts`). Expected: PASS. Commit `feat: set the edge kinds and the roof of a porch in one command and one undo step`.
- [ ] **BLUE.** Opus review (session-facing command); refactor or marker.

## Part B: the inspector

### Task 8: The porch inspector offers Mansard

**Files:**

- Test: `editor/elements/porch/porch-roof-form-mansard.test.tsx` (new); retrofit `editor/elements/porch/porch-roof-form.test.tsx` lines 42 and 158 (`['Hip', 'Mansard', 'Gable', 'Shed']`, `['Hip', 'Mansard']`) and the play function of `PorchWithInsideCorners` in `editor/elements/porch/porch-roof-form.stories.tsx` (two buttons, Hip and Mansard).
- Modify: `editor/elements/porch/porch-roof-form.tsx`, `editor/elements/porch/porch-roof-group.tsx`, `editor/elements/porch/porch-inspector.tsx`, `editor/elements/porch/porch-roof-form.stories.tsx` (args only)

**Interfaces:**

- Consumes: `porchRoofShapes`, `porchRoofShapeOf`, `porchRoofFormChange`, `setPorchRoofForm`, `resolvePeriod`.
- Produces: `PorchRoofForm` props `{ porch: Porch; period: PeriodId; onPressForm: (change: PorchRoofFormChange) => void }`; `PorchRoofGroup` gains `period` and `onPressForm`.

- [ ] **RED** (helpers from `porch-roof-controls-test-support.tsx` and `porch-inspector-test-support.tsx`):
  - `renderPorch(samplePorch())`: `roofFormButtonLabels()` is `['Hip', 'Mansard', 'Gable', 'Shed']`.
  - A click on Mansard: `pressedRoofForms()` is `['Mansard']`; `storedPorch(session)?.roof` is `{ pitch: 2, overhang: 100, profile: { breaks: [{ height: 600, pitchAbove: 0.25 }] } }` (the test project's period resolves to the unknown entry).
  - One `session.undo()` gives back Hip pressed and the stored roof `{ pitch: 0.25, overhang: 300 }` with no profile.
  - A click on Hip from Mansard stores `{ pitch: 0.2, overhang: 300 }` (the porch preset of the unknown period) and no profile.
  - `renderPorch(insideCornerPorch())`: labels `['Hip', 'Mansard']`; a click on Mansard stores the profile.
  - `renderPorchRefusingEveryChange(samplePorch(), sentence)` then a click on Mansard shows the sentence in the alert.
- [ ] Run the new and retrofitted files. Expected: FAIL. Commit `test: pin the Mansard button of the porch inspector and its one undo step`.
- [ ] **GREEN.** `PorchRoofForm` reads `porchRoofShapes` and `porchRoofShapeOf` and calls `onPressForm(porchRoofFormChange(porch, shape, period))` on a press of a shape other than the current one. `PorchInspector` passes `period={resolvePeriod(props.project, floor.id)}` to the body; the body sends `press(setPorchRoofForm(floor.id, porch.id, change))`. The roof side rows keep `onPressOutline`. Update the story args.
- [ ] Run `pnpm exec vitest run editor/elements/porch editor/elements/roof` and `pnpm storybook:test` for the porch stories. Expected: PASS. Commit `feat: offer a mansard roof among the roof forms of the porch inspector`.
- [ ] **BLUE.** Opus review; refactor or marker. Remove `porchRoofForms`/`porchRoofFormOf` from the public surface only if nothing uses them.

### Task 9: Break height for a mansard porch, with Pitch and Overhang kept editable

The owner ruled that the starting values of a porch mansard stay editable (decision 1). Pitch and Overhang are already fields of the porch roof group; this cycle adds Break height and pins that the existing two keep the profile. Every edit goes through `setPorchParameters`, the command the porch fields already use, and is checked by the same roof rules as a house mansard. An edit is one undo step; consecutive edits of one porch merge into one step, as the existing porch Pitch field (`undoes two pitch commits in a row in one step` in `porch-inspector-railing-roof.test.tsx`) and the house roof fields do.

**Files:**

- Test: `editor/elements/porch/porch-roof-break-height.test.tsx` (new)
- Modify: `editor/elements/porch/porch-roof-group.tsx`

**Interfaces:**

- Produces: a `LengthField` labeled `Break height`, input id `porch-roof-break-height-${porch.id}`, rendered after the Pitch field only when `porch.roof.profile` is defined; its commit sends `commitRoof({ profile: { breaks: [{ ...firstBreak, height }] } })`.

Test porch: `MANSARD_PORCH = samplePorch({ roof: { pitch: 3, overhang: 60, profile: { breaks: [{ height: 600, pitchAbove: 0.25 }] } } })`.

- [ ] **RED** (`enterLength`, `metersText`, `storedPorch` from the inspector test support):
  - `samplePorch()` shows no field labeled `Break height`.
  - `MANSARD_PORCH` shows `Break height` with `metersText(600)`, after `Pitch` and before `Overhang` in document order.
  - Entering 0.8 m stores `roof` `toStrictEqual({ pitch: 3, overhang: 60, profile: { breaks: [{ height: 800, pitchAbove: 0.25 }] } })`; one `session.undo()` gives back 600 and `canUndo()` is false.
  - Entering 0 shows "The break height must be above 0" in the field (`aria-invalid="true"`) and stores nothing.
  - Pins for the existing fields on a mansard porch: entering a new Pitch (2.5 as degrees through the field, as `enterPitch` does) stores the new pitch and keeps `profile` unchanged; entering 0.1 m in Overhang stores 100 and keeps `profile`; each is undone in one step.
- [ ] Run the file. Expected: FAIL (no Break height field). Commit `test: pin the break height field of a mansard porch and the pitch and overhang edits that keep its profile`.
- [ ] **GREEN.** Render the Break height `LengthField` in `RoofFields` of `porch-roof-group.tsx` as described. Nothing else.
- [ ] Run the file and `pnpm exec vitest run editor/elements/porch`. Expected: PASS. Commit `feat: edit the break height of a mansard porch roof in the porch inspector`.
- [ ] **BLUE.** Sonnet review (under 25 lines); marker or refactor.

### Task 10: Upper pitch for a mansard porch, and one shared profile field component

**Files:**

- Test: `editor/elements/porch/porch-roof-upper-pitch.test.tsx` (new)
- Modify: `editor/elements/porch/porch-roof-group.tsx`, `docs/specs/2026-12-11-porch-views.md` (section 3.4)
- BLUE creates: `editor/elements/roof/roof-profile-fields.tsx` (shared by both inspectors), and trims `editor/elements/roof/roof-parameter-fields.tsx` and `porch-roof-group.tsx`

**Interfaces:**

- Produces (GREEN): a `PitchField` labeled `Upper pitch`, `acceptsLevel`, input id `porch-roof-upper-pitch-${porch.id}`, after Break height.
- Produces (BLUE): `export function RoofProfileFields(props: { inputIds: { breakHeight: string; upperPitch: string }; profile: RoofProfile | undefined; units: UnitSystem; onChangeProfile: (profile: RoofProfile) => void }): ReactElement | null`. The roof inspector passes its current ids (`roof-break-height-${roof.id}`, `roof-upper-pitch-${roof.id}`); the porch passes the two ids above.

- [ ] **RED** (follow `editor/elements/roof/roof-profile-fields.test.tsx` and `roof-profile-field-retry.test.tsx`, with `MANSARD_PORCH`):
  - `samplePorch()` shows no `Upper pitch`; `MANSARD_PORCH` shows it after `Break height` and before `Overhang`.
  - Entering 0 stores `pitchAbove === 0` (a deck); in an imperial project (`renderPorch(porch, { units: 'imperial', ... })`) a rise of 0 in 12 stores 0 too.
  - Review Focus 5: entering an Upper pitch above Pitch shows "Upper pitch must be at least 0 and below Pitch" (`aria-invalid="true"`) and stores nothing.
  - Pitch and Upper pitch limit each other, as on a house mansard: a Pitch typed below the upper pitch is refused with the same sentence; after Upper pitch is lowered below it, Enter in Pitch stores it. The mirror case for a refused Upper pitch after Pitch is raised. Enter in a refused Pitch with no change elsewhere sends nothing.
  - An Upper pitch edit is one undo step.
- [ ] Run the file. Expected: FAIL (no Upper pitch field). Commit `test: pin the upper pitch field of a mansard porch and how it and Pitch limit each other`.
- [ ] **GREEN.** Render the Upper pitch `PitchField` after Break height in `porch-roof-group.tsx`, committing `commitRoof({ profile: { breaks: [{ ...firstBreak, pitchAbove }] } })`. The refusal and the retry come from `PitchField` and the thrown commit, as in the roof inspector. Update porch views 3.4 (the roof: on or off, form, pitch, break height and upper pitch on a mansard, overhang; all editable; humanizer).
- [ ] Run the file and `pnpm exec vitest run editor/elements/porch editor/elements/roof`. Expected: PASS. Commit `feat: edit the upper pitch of a mansard porch roof in the porch inspector`.
- [ ] **BLUE.** Opus review. The refactor moves the two profile fields of the roof inspector and of the porch roof group into `RoofProfileFields` with the props above, keeping every input id, label, and order; roof and porch tests stay unchanged and green. Run `pnpm green:proof --commit HEAD` beforehand as usual.

## Part C: scenes, stories, journey, docs

### Task 11: Scene fixtures, baselines, and stories

**Files:**

- Create: `bridge/react/porch-mansard-harness-fixtures.ts`, `bridge/react/porch-mansard-harness-fixtures.test.ts`
- Modify: `bridge/react/harness-fixtures.ts` (spread), `app/harness-environment.ts` (scene ids and doc comment), `e2e/tests/scene-visual-regression.spec.ts`, `editor/plan/porch-plan-symbol.stories.tsx`, `editor/elements/porch/porch-roof-group.stories.tsx`
- Baselines: `e2e/tests/scene-visual-regression.spec.ts-snapshots/scene-porch-mansard-webgl-scene-webgl-darwin.png`, `scene-porch-mansard-wrap-around-webgl-scene-webgl-darwin.png`

Scenes (export `roofedSouthWallPorch` and `roomHipRoof` are already public; export the wrap edges helper from `porch-harness-fixtures.ts` if needed, nothing else):

- `porch-mansard`: `roofedSouthWallPorch(1000, 4000, 2400)` with roof `{ pitch: 3, overhang: 60, profile: { breaks: [{ height: 600, pitchAbove: 0 }] } }`, under `roomHipRoof()`. A decked mansard porch whose deck meets the hip roof of the room.
- `porch-mansard-wrap-around`: the wrap-around outline of `porch-wrap-around`, plate 2000, roof `{ pitch: 3, overhang: 60, profile: { breaks: [{ height: 450, pitchAbove: 0.25 }] } }`, under `roomHipRoof()`. Upper planes that turn the corner and run on.

- [ ] Write the fixtures and `porch-mansard-harness-fixtures.test.ts`: the `porch-mansard` porch node has one deck plane and three break lines; the wrap-around node has four planes with `tier: 1` and four without, and the scene places at least one run-on body (if not, raise the plate in 100 mm steps until it does and record the value in the fixture comment).
- [ ] Add the two captures to `scene-visual-regression.spec.ts` after the inside-corner one, with comments in the style of their neighbors; add the scene ids to `app/harness-environment.ts`; add plan stories `MansardWithADeck` and `WrapAroundMansard` to `porch-plan-symbol.stories.tsx` and a `MansardRoof` story to `porch-roof-group.stories.tsx` (form buttons, Pitch, Break height, Upper pitch, and Overhang visible).
- [ ] Capture the darwin baselines (sandbox off): `pnpm build && pnpm exec playwright test e2e/tests/scene-visual-regression.spec.ts --project scene-webgl -g "mansard" --update-snapshots`. Look at both images: lower planes, break line, deck or upper planes, the join with the room roof. Then run the same command without `--update-snapshots` twice. Expected: PASS both times.
- [ ] Commit `test(e2e): render a decked mansard porch and a wrap-around mansard porch beside the harness room`.
- [ ] Linux scene baselines and all story baselines (the two plan stories, the roof group story, and every existing porch inspector or roof form story that now shows a Mansard button) come from the CI workflows after the push. Note this in the PR description.

### Task 12: Journey

**Files:**

- Create: `e2e/tests/journeys/put-a-mansard-roof-on-a-porch.spec.ts`
- Modify: `e2e/journey-coverage.json` (entry `put-a-mansard-roof-on-a-porch`, status `required`, the title below)

- [ ] Write `test('puts a mansard roof on a porch, edits its values, and keeps them after a reload', ...)`, skipped on WebKit like its neighbors: `gotoEditor`, `drawClosedRoom`, arm `Porch`, place a porch with two clicks as `draw-a-porch.spec.ts` does, then in the `Roof form` group click `Mansard`; expect it pressed and `Break height` and `Upper pitch` visible; fill Break height `0.8` and press Enter; fill Upper pitch `0` and press Enter (if the period of a new project already gives 0, use 10 degrees instead); fill Overhang `0.1` and press Enter (the three edits of one porch merge into one undo step); click Undo once and expect Break height, Upper pitch, and Overhang back at their preset values; click Undo again and expect `Mansard` not pressed and no Break height field; Redo twice; `editAndWaitForTheSave` around the last redo, `reloadByScript`, select `Porch 1`, expect `Mansard` pressed, Break height `0.8`, Overhang `0.1`, and the edited Upper pitch.
- [ ] `pnpm build`, then run the journey on chromium (sandbox off, own port per the e2e rules). Expected: PASS twice. Run `node scripts/integration-audit/integration-audit.mjs`. Expected: no missing capability.
- [ ] Commit `test(e2e): put a mansard roof on a porch, edit its values, and keep them across a reload`.

### Task 13: Records

**Files:**

- Modify: `docs/knowledge/decisions/ADR-0290-...md` (status Accepted once decision 2 is ruled; decision 8 as ruled), `docs/specs/2026-12-18-mansard-and-gambrel-roofs.md` (section 8 names `porch-roof-deck:<porchId>` and points to ADR-0290), ADR-0284 `related` gains ADR-0290

- [ ] Apply the owner's ruling on decision 2 to ADR-0290 (and run Task 6b if the ruling asks for Gambrel). Humanizer pass on the changed prose. `pnpm knowledge:index` must not abort.
- [ ] Commit `docs: accept the record of the mansard porch roof and name the porch deck key in the mansard spec`.

### Conditional Task 6b: Gambrel on a porch (only if the owner picks it in decision 2)

Not taken: the owner ruled for Mansard only (decision 2), and issue #1719 tracks a gambrel porch roof.

Add `'gambrel'` to `PorchRoofShape` after `'gable'`, a `porchGambrelRoof(period, current)` from the period's gambrel preset with the same 600 mm break and overhang cap, the button in Task 8, and a fixture. One more red-green-blue cycle in Part A and a retrofit of the label lists in Task 8.

---

## Decisions for the owner

1. **What a press on Mansard sets on a porch.** Ruled on 21 December 2026. The owner's answer, verbatim: "#1 but these values should be editable". The plan takes the porch-sized values below, and Tasks 9 and 10 make all four of them (pitch, break height, upper pitch, overhang) editable in the porch inspector under the house mansard rules. The question as it was put: A house mansard is sized for a story: the presets put the break 1800 to 2400 mm above the plate. A porch is about 2400 mm deep, so with those values most porches would show only a steep hip and no deck. The eave also drops by the pitch times the overhang: at the Victorian lower pitch of 3 and the porch overhang of 300 mm, the eave would hang 900 mm below the plate, well below the 200 mm porch beam and into the opening between the columns.
   - **(Recommended) Porch-sized values.** The period's mansard lower and upper pitch, a break 600 mm above the plate, and the overhang cut to at most the beam depth divided by the pitch (60 mm at a pitch of 3), so the steep skirt starts at the beam. Pressing Hip, Gable, or Shed later restores the period's normal porch pitch and overhang.
   - **The house mansard values unchanged.** Same numbers as a house roof, overhang kept. Simple and consistent with the roof inspector, but most porches look like a steep hip and the eave hangs below the beam until the user edits three fields.
   - **Porch-sized break, overhang kept.** The 600 mm break and the period pitches, but the overhang stays as it is (eave 900 mm below the plate at the defaults). Consistent with how a change of form keeps the overhang on a house roof.

2. **Offer Gambrel on porches too.** Ruled: Mansard only now. Conditional Task 6b was not taken, and issue #1719 tracks a gambrel porch roof. The issue asks for a mansard. A gambrel porch (a gable-front porch whose slopes break in two) is less common and needs its own starting values.
   - **(Recommended) Mansard only now, with a follow-up issue for a gambrel porch roof.** Nothing built now has to change later; the follow-up adds one button, one preset, and one fixture.
   - **Mansard and Gambrel now.** About one more cycle and one more scene baseline in this work; Gambrel appears after Gable on a porch whose outline takes a gable.
