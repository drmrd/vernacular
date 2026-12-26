# Skew the Front of a Bay Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review` with `pnpm green:proof --commit HEAD` in the background, then `/refactor` or an empty marker commit.

**Goal:** A canted or box bay can store a second depth, so that its two sides reach out by different amounts and its front stands at a small angle to the host wall. The room, the plan symbol, the export, the 3D walls, and the inspector follow. A bay saved with one depth opens and behaves as before (issue #1725).

**Architecture:** The record gains the optional `endDepth`. One function in `core/bay/bay-facets.ts` lays out the corners of a bay, and everything drawn comes from those corners, so only that function learns the skew. The two modules that convert between stored centerline values and lengths at a wall face learn it next. The rules, the type change, and the inspector follow. The engine, the roof code, and the facet paint code are not edited.

**Tech Stack:** TypeScript, Vitest, React (the bay inspector), Three.js (one engine test, no engine code), Storybook and Playwright (pictures and a journey, after the cycles).

**Design:** `docs/knowledge/decisions/ADR-0300-a-canted-or-box-bay-stores-a-second-depth-and-its-front-stands-at-the-angle-the-two-depths-give.md`. Read it first; "decision N" below means its numbered decisions. Names in backticks that this plan introduces (`frontSkew`, `sideDepths`, `bayWithEqualSides`, the new measure names, `frontTooSkewed`, `frontCornerTooFlat`) may change in review; keep them the same across cycles.

## Global Constraints

- No file under `engine/` changes except the one new test file of Cycle 8. Another branch edits `engine/scene/wall-builder.ts` and the bay head band at the same time (#1342).
- `core/bay/bay-facet-paint.ts` and its tests are not edited. Another branch edits facet paint (#1730). That branch also reaches the inspector: it moves `useMessageOfOneChange` out of `editor/elements/bay/use-bay-side-lock.ts` into a module of its own, and it adds a line with the `status` role under the Type field. Cycle 9 edits `use-bay-side-lock.ts` too, so it leaves `useMessageOfOneChange` as it is (body and call) and changes only the lock function. Step 6 of "After the cycles" says how the two are joined.
- A bay that stores no `endDepth` gives the same corners, measures, rule results, and stored values as today. Every existing test stays green unless a cycle below names it under "Sweeps and fixtures".
- A bow ignores `endDepth` everywhere (decision 1). A bow can still carry the field, from a file or from `floor/set-bay`, so no code reads the second depth of a bow, and a type change from a bow drops the key (Cycle 7).
- `core/` imports no React and no Three.js. The editor reads the bay through the exports of `core/index.ts`; a new public function is added there in the cycle that creates it.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers. `editor/elements/bay/bay-size-fields.tsx` has 182 lines and `BaySizeFields` is near 40 lines, so new field groups are their own components. A new `.tsx` module falls under the story coverage gate (`scripts/story-coverage`); keep new components in `bay-size-fields.tsx` or `bay-side-lock.tsx`, and move pure helpers to `.ts` modules.
- Schema: never edit a published schema folder (`schema/19/revision-1` to `revision-6`). The new revision number is named in as few places as Cycle 1 lists.
- No em-dashes in new text; US spelling; no names of other planner products; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no milestone tags, no trailers of any kind, no mention of tools that wrote the change. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Lane rules: commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand; never run `git stash`; node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`); no push and no write to GitHub.
- `refactor:` commits never edit test bodies. A test fix from review lands as `test:`.
- ADR number: only ADR-0300. If a second record seems needed, stop and report.

## Terms and test buildings

- **Start side, end side:** the side of the bay nearer the start, or the end, of the host wall. `depth` is the start side depth when `endDepth` is present. Facet 0 is the start side, facet 1 the front, facet 2 the end side.
- **Left, right:** as the inspector names them, for a person in the room who faces the bay. `leftSideEnd(bay)` in `editor/elements/bay/bay-facet-names.ts` gives `'end'` for a bay on the negative side of its wall and `'start'` on the positive side.
- **Reading:** a length at the chosen wall face (`'outer'` or `'inner'`), as `bayFaceMeasures` gives it.
- **House:** `core/bay/bay-house-test-support.ts`. The south wall runs from (0, 0) to (8000, 0), 150 mm thick, and outside is negative y. `southBay(overrides)` is the canted sample bay on it: side negative, position 4000, width 2400, depth 600, side angle 45. `sampleBoxBay({ side: 'negative', ...overrides })` from `core/bay/bay-test-support.ts` is the box bay: width 1800, depth 450. Facet walls are as thick as the host wall unless a case sets `wallThickness`. `HOST` below is the host thickness 150.
- **The skewed box:** `sampleBoxBay({ side: 'negative', depth: 600, endDepth: 625 })`.
- **The skewed canted bay:** `southBay({ endDepth: 700 })`.

## Probe results this plan relies on (2026-12-24)

A throwaway change (not committed) made only the corner function read `endDepth`. With no other change:

| What                                    | The skewed box                                                                      | The skewed canted bay                            |
| --------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------ |
| Corners at the centerlines              | (3100, 0), (3100, -600), (4900, -625), (4900, 0)                                    | (2800, 0), (3400, -600), (4500, -700), (5200, 0) |
| Facet lengths at the centerlines        | 600, 1800.174, 625                                                                  | 848.528, 1104.536, 989.949                       |
| Angle of the front to the wall          | 0.796 degrees                                                                       | 5.194 degrees                                    |
| Room area (house alone: 45,922,500 mm²) | 46,933,113 (gain 1,010,613)                                                         | 47,021,785 (gain 1,099,285)                      |
| Facet wall nodes                        | `wall:bay:bay-1:facet:0` to `facet:2` on the corners above; host open 3100 to 4900  | on the corners above                             |
| Facet window widths                     | 300, 1500.17, 325                                                                   | 548.53, 804.54, 689.95                           |
| SVG export                              | room polygon and facet strokes on the skewed corners, each stroke cut at its window | not run                                          |

A second trial of the same kind, run for the review of this plan on the same day, gave the numbers below. Cycle 8 pins them.

- **SVG strokes of the skewed box.** Each facet has a window, so each facet is two strokes with the cap `butt`, one on each side of its window. For `wall:bay:bay-1:facet:1` they run in house coordinates from (3100, -600) to (3249.986, -602.083) and from (4750.014, -622.917) to (4900, -625). With `facets: []` the facet is one stroke with the cap `round`, from (3100, -600) to (4900, -625).
- **Outer corners.** The house with the skewed box has one room. Its `outerPolygon` is (-75, -75), (3025, -75), (3025, -673.966), (4975, -701.049), (4975, -75), (8075, -75), (8075, 6075), (-75, 6075). The four points with x between 3000 and 5000 are the outer corners of the bay.
- **Roof.** `outlineRoof` on those four corners with pitch 0.5 and overhang 300 gives a roof of form `hip`, and `deriveRoofGeometry(roof, { defaultCeilingHeight: 2700 })` gives four faces with 3, 4, 3, and 4 corners. The second argument is required; without it the call throws.
- **Head band.** With `headHeight: 2200` on the skewed box, the node `wall:south` has the open stretch `{ from: 3100, to: 4900, headHeight: 2200 }`. A ray going south from y 1000 at height 2400 hits `wall:south` first at x 3200, 4000, and 4800. At height 1300 it hits `wall:bay:bay-1:facet:1` at x 3200 and 4800 and no wall at x 4000, where the window is. With no head height the ray at 2400 hits the front facet at 3200, 4000, and 4800, at distances of 1526.38, 1537.49, and 1548.60.

`facetFaceSpans` was wrong for the skewed box in the probe (it gave 675 and -75 where the true face gives 673.966 and -73.966), so Cycle 4 is needed.

Readings worked out with a prototype of the face geometry (host 150, facet walls 150):

| Bay                   | Face  | Width    | Side depths (start, end) | Facet lengths              | Facet face spans (start, end)                              |
| --------------------- | ----- | -------- | ------------------------ | -------------------------- | ---------------------------------------------------------- |
| The skewed box        | outer | 1950     | 598.966, 626.049         | 598.966, 1950.188, 626.049 | (75, 673.966), (-73.966, 1876.223), (-76.049, 550)         |
| The skewed box        | inner | 1650     | 601.034, 623.951         | 601.034, 1650.159, 623.951 | (-75, 526.034), (73.966, 1724.125), (76.049, 700)          |
| The skewed canted bay | outer | 2462.132 | 597.234, 702.872         | 844.616, 1166.818, 994.012 | (31.066, 875.682), (-27.154, 1139.664), (-35.128, 958.883) |
| The skewed canted bay | inner | 2337.868 | 602.766, 697.128         | 852.440, 1042.254, 985.887 | (-31.066, 821.374), (27.154, 1069.408), (35.128, 1021.016) |

Further rows: the skewed box with `wallThickness: 100` reads width 1900, depths 574.310 and 600.699, facets 574.310, 1900.183, 600.699 at the outer face, and width 1700, depths 625.690 and 649.301 at the inner face. `southBay({ endSideAngle: 60, endDepth: 700 })` has centerline corners (2800, 0), (3400, -600), (4795.855, -700), (5200, 0), facet lengths 848.528, 1399.432, 808.290, a skew of 4.098 degrees, and reads width 2474.367, depths 597.810 and 703.164 at the outer face and width 2325.633, depths 602.190 and 696.836 at the inner face.

Compare numbers in tests with `toBeCloseTo(value, 2)` unless a cycle says otherwise.

## Review Focus

1. A bay with one depth takes the code of today in the measure solver, not the new solve with equal depths (Cycle 5). The existing tests of `bayFromFaceMeasure` are the proof; none of them changes except the two named in Cycle 5.
2. The readings at a face come from the true face outline, not from a constant offset (Cycle 4). The skewed box reads 598.966 and 626.049, not 600 and 625.
3. The front corner miter uses the real turn, `as - skew` at the start and `ae + skew` at the end, so the jamb rule of a facet window matches the drawn wall (Cycle 4).
4. Each rule gives a shortfall that grows with the break, because a stored bay that already breaks a rule may still take a change that does not make it worse (Cycle 3).
5. The schema revision number appears only where Cycle 1 lists it.
6. The lock is editor state. No cycle stores it (decision 7).
7. Cycle 8 adds tests only. If one of its cases fails, some reader other than the corner function assumes a parallel front: stop and report, do not patch the reader inside the pin.
8. No code reads `endDepth` of a bow. The type change reads the second depth only of a canted or box bay and drops the key whenever a bow is on either side of the change (Cycle 7).
9. The lock compares depth readings with `LENGTH_TOLERANCE_MM` and side angles, in radians, with `ANGLE_TOLERANCE_RAD`, never with `===`, because solved depths and angles solved from a typed side length carry noise far below what a field shows (Cycle 9).

---

## Part A: the record and its geometry (core)

### Cycle 1: A bay stores a second depth

- **Behavior:** a canted or box bay may store `endDepth`, a number of millimeters. A document with the field validates, survives an encode and a decode, and is written at the revision of this build. A bay without the field is written without it. `floor/set-bay` sets the field and removes it with `null` (decisions 1, 8, 9).
- **Test files:** new `core/format/codec/encode-document-bay-end-depth.test.ts` (model: `core/format/codec/encode-document-roof-gutter.test.ts`); `tests/format/schema-drift.test.ts` (the reminder case); new cases in `core/commands/handlers/set-and-move-bay.test.ts`.
- **Implementer may touch:** `core/model/bay.ts`; `core/model/factories.ts` (`CURRENT_SCHEMA_REVISION` and its comment); `core/commands/handlers/bay-commands.ts` (the `OptionalBayValue` union); generated by `pnpm schema:generate`: new `schema/19/revision-7/vernacular.schema.json`, `core/model/known-keys.json`, `core/format/generated/*`; `schema/README.md` (one sentence for the revision).
- **Public signatures:**

  ```ts
  // core/model/bay.ts, beside endSideAngle
  /**
   * Canted and box forms only. Millimeters from the host wall to the front at the side nearer the
   * host wall end. When present, `depth` is the depth at the side nearer the host wall start.
   * Absent means `depth` at both sides.
   */
  endDepth?: number

  // core/commands/handlers/bay-commands.ts
  type OptionalBayValue = 'sideAngle' | 'endSideAngle' | 'endDepth' | 'segments' | ...
  // setBay(floorId, bayId, { endDepth: 625 }) and setBay(floorId, bayId, { endDepth: null })
  ```

- **RED cases:**
  1. A project whose ground floor holds the skewed box encodes and decodes to an equal project, and the written bay has `endDepth: 625`.
  2. A box bay without the field is written with no `endDepth` key.
  3. `expect(CURRENT_SCHEMA_REVISION).toBeGreaterThanOrEqual(REVISION_WITH_THE_END_DEPTH)` with the constant 7 in this one test file, and the written `meta.schemaRevision` equals `CURRENT_SCHEMA_REVISION`.
  4. A written document whose bay has `endDepth: 'deep'` is refused (`failureKindOf` gives the kind that a wrong type gives today; read it from the gutter test).
  5. `tests/format/schema-drift.test.ts`: the reminder becomes "is revision 7 while the version is 19" with `toBe(7)`.
  6. `setBay` with `{ endDepth: 625 }` on a stored box bay stores it; `{ endDepth: null }` removes the key; one undo restores the bay. These pass at run time before GREEN, because the handler copies any key, and fail `pnpm typecheck` until the union is widened. The test author says so in the RED report.
- **Sweeps and fixtures:** none besides the reminder case. `tests/format/version-fixture-coverage.ts` covers versions, not revisions; confirm before the RED commit.
- **GREEN approach:** add the field, raise the revision, run `pnpm schema:generate`, then `pnpm schema:check`. The generated bay definition keeps `additionalProperties: false`. No migration (decision 9). If `schema/19/revision-7` exists on `main` by then, take the next free number and change the same places.
- **Commits:** `test: expect a bay to store a second depth under a new schema revision` then `feat: store an optional second depth on a bay and publish schema version 19 revision 7`.
- [ ] RED, GREEN, BLUE

### Cycle 2: The corners follow the two depths

- **Behavior:** decision 2. The front corners of a canted or box bay stand at `depth` on the start side and at `endDepth` on the end side, each along its own side line. The facet lines, the facet lengths, and the front length follow. `frontSkew` gives the angle of the front. A bow ignores the field.
- **Test file:** new `core/bay/bay-facets-two-depths.test.ts`.
- **Implementer may touch:** `core/bay/bay-facets.ts`; `core/index.ts` (export `frontSkew`).
- **Public signatures:**

  ```ts
  // core/bay/bay-facets.ts (unchanged signatures)
  export function bayFacets(bay: Bay, hostWall: Pick<Wall, 'start' | 'end'>): BayFacetLine[]
  export function facetLengths(bay: Bay): number[]
  /**
   * The distance between the two front corners. When the sides cross before the front, minus the
   * length by which they overlap along the wall.
   */
  export function frontLength(bay: Bay): number
  // new
  /**
   * Degrees between the front and the line of the host wall, positive when the end side is the
   * deeper one. The angle passes 90 degrees when the sides cross before the front. 0 for a bow, and
   * for a bay with one depth while its sides do not cross; when they cross, one depth gives 180.
   */
  export function frontSkew(bay: Bay): number
  ```

- **RED cases** (host wall `{ start: (0, 0), end: (8000, 0) }`):
  1. The skewed box: facet lines (3100, 0) to (3100, -600), (3100, -600) to (4900, -625), (4900, -625) to (4900, 0); `facetLengths` 600, 1800.174, 625; `frontLength` 1800.174; `frontSkew` 0.796.
  2. The skewed canted bay: corners (2800, 0), (3400, -600), (4500, -700), (5200, 0); lengths 848.528, 1104.536, 989.949; `frontSkew` 5.194.
  3. `southBay({ endSideAngle: 60, endDepth: 700 })`: corners (2800, 0), (3400, -600), (4795.855, -700), (5200, 0); lengths 848.528, 1399.432, 808.290; `frontSkew` 4.098.
  4. The same box on the positive side (`sampleBoxBay({ depth: 600, endDepth: 625 })`): (3100, 0), (3100, 600), (4900, 625), (4900, 0). The deeper side stays at the end of the host wall on either side of it.
  5. A shallower end side, `endDepth: 575` on the box with depth 600: lengths 600, 1800.174, 575; `frontSkew` -0.796.
  6. `endDepth` equal to `depth`: the same facet lines as the bay without the field, and `frontSkew` 0.
  7. `sampleBowBay({ side: 'negative', endDepth: 900 })`: `bayFacets` and `facetLengths` equal those of the bow without the field; `frontSkew` 0.
  8. `southBay({ width: 1500, endDepth: 1000 })` (the sides cross): `frontLength` is -100, minus the overlap of the sides along the wall.
- **Sweeps and fixtures:** none.
- **GREEN approach:** the private corner function takes the end depth as `bay.endDepth ?? bay.depth` for the end corner. The front length is the distance between the front corners while the run along the wall, `w - ds / tan(as) - de / tan(ae)`, is not below 0, and the run itself when it is. A bay with one depth keeps today's value in both cases. The distance with a minus sign would not do: it can grow while the overlap falls, so the front length rule would refuse a step toward a repair. `frontSkew` is `atan2(de - ds, run)` in degrees.
- **Commits:** `test: expect the front of a bay to run between the corners that two depths give` then `feat: lay out the corners of a canted or box bay from two depths`.
- [ ] RED, GREEN, BLUE

### Cycle 3: The rules cover the second depth

- **Behavior:** decision 6. `endDepth` on a canted or box bay is at least 150 mm, with the message of `depth`. The front is at least 300 mm by its real length, and crossing sides are refused as before. The front stands within 30 degrees of the wall line. Each side turns at least 15 degrees at its front corner (`as - skew` at the start, `ae + skew` at the end). A bow breaks none of these by its `endDepth`.
- **Test file:** new `core/bay/bay-rules-two-depths.test.ts`.
- **Implementer may touch:** `core/bay/bay-rules.ts`; `core/bay/bay-messages.ts`; `core/bay/bay-rejection.ts`; new `core/bay/bay-front-rules.ts` if `bay-rules.ts` grows past its limits.
- **Public signatures:**

  ```ts
  // core/bay/bay-messages.ts, new keys of BAY_MESSAGES
  frontTooSkewed: 'The front of a bay must stand within 30 degrees of the line of the wall'
  frontCornerTooFlat: 'Each side of a bay must turn at least 15 degrees from the front'
  // core/bay/bay-rules.ts (unchanged)
  export function checkBaySize(bay: Bay, hostWall: HostWall): BayMessage | undefined
  // rule name of both new messages: 'bay/front'
  ```

- **RED cases** (through `checkBaySize` on the south wall; a row gives the box or canted values and the message):
  1. Box 1800, depth 600: `endDepth` 149, `NaN`, `Infinity` give `depthTooSmall`; `endDepth` 150 gives none.
  2. Box 1800: depths 600 and 1600 give none (29.055 degrees); 600 and 1700 give `frontTooSkewed` (31.43); 1700 and 600 give `frontTooSkewed`.
  3. Canted 2400 at 45: depths 600 and 1000 give none (front 894.427, skew 26.565, turns 18.435 and 71.565); 600 and 1100 give `frontTooSkewed` (35.538; the skew rule is told before the turn rule).
  4. Canted 1500 at 45: depths 600 and 650 give `frontTooShort` (front 254.951); 555 and 655 give none (front 306.757); 600 and 1000 give `frontTooShort` (the sides cross).
  5. Canted 2400 with `sideAngle: 20`: depths 300 and 400 give `frontCornerTooFlat` (turns 8.154 and 31.846); 400 and 300 give `frontCornerTooFlat`; 300 and 330 give none (turns 17.433 and 22.567).
  6. `sampleBowBay({ side: 'negative', endDepth: 10 })` gives none.
  7. A command case: `setBay` with `{ endDepth: 1700 }` on the stored box 1800 by 600 is refused with rule `bay/front` and the cause `frontTooSkewed`, and the project is unchanged.
  8. Three command cases on a stored crossed canted bay, where `setBay` must allow each change:
     - width 1000, depth 600, `sideAngle: 80`, `endSideAngle: 30`, given `endDepth: 550` (the front length goes from about -145 to -58);
     - `sideAngle: 45`, width 1500, depth 1200, `endDepth: 1300`, given `width: 2400` (the front length goes from -1000 to -100);
     - `sideAngle: 45`, width 1000, depth 600, `endDepth: 1000`, given `endDepth: 600` (the front length goes from -600 to -200, while the skew goes from about 146 to 180, so a skew shortfall of `abs(frontSkew) - 30` alone would refuse it).
- **Sweeps and fixtures (same RED step):**
  - `core/commands/handlers/bay-values-out-of-range.test.ts`: rows `[{ endDepth: NaN }, /deep|depth/i]` and `[{ endDepth: Infinity }, /deep|depth/i]`.
  - `core/commands/handlers/bay-rule-of-each-value.test.ts`: rows for an end depth under the least (`bay/depth`), a front skewed past the limit, and a front corner too flat (both `bay/front`).
  - `core/model/stored-bay-breaks-test-support.ts`: `bayBreak('bay/depth', 'a bay whose second side is too shallow', ...)` and `bayBreak('bay/front', 'a bay whose front is skewed too far', ...)`. Read how the breaks are counted before adding them.
  - `core/bay/bay-rules.test.ts` checks that the messages are non-empty and unique; it needs no edit.
- **GREEN approach:** rule order: width, depth (one rule for each side with the same message, as the side angles have, so that a side that was too shallow already does not excuse a new break on the other; `Infinity` for a value that is not finite), side angles, front length, front skew (`abs(frontSkew) - 30`), front corner turn (`15 - min(turn)`), then the bow rules. The depth shortfalls subtract `LENGTH_TOLERANCE_MM`, and the skew and turn shortfalls subtract `ANGLE_TOLERANCE_RAD` in degrees, so a bay at a limit is not refused for rounding noise. One helper serves the skew rule and the turn rule: it gives `Infinity` when `frontLength(bay) < 0`, and the shortfall of the rule otherwise. Neither the skew nor the turns of a crossed bay measure how close it is to a repair: the skew rises toward 180 as the two depths become equal, it passes from 180 to a negative angle when the end side becomes the shallower one, and the smaller turn moves to the other corner. A new crossed bay is still told `frontTooShort` first, and neither rule refuses a change to a bay that was crossed already. The two new rules and the `endDepth` part of the depth rule apply to canted and box bays only (`sidedBayRule`). Limits are named constants. Add both messages to `RULE_OF_MESSAGE` under `'bay/front'`.
- **Commits:** `test: expect the rules of a bay to cover its second depth and the angle of its front` then `feat: refuse a bay whose second depth is too small or whose front is skewed too far`.
- [ ] RED, GREEN, BLUE

### Cycle 4: Measures at a face read the true corners

- **Behavior:** decision 4. `bayFaceMeasures` gives the two side depths at the face; `depth` is the greater. `bayAtFace` returns a bay of the same family whose centerlines run where the face runs: a width, two depths, and the same angles. `facetFaceSpans` miters each front corner by its real turn. One-depth bays and bows read as today.
- **Test files:** new `core/bay/bay-face-measures-two-depths.test.ts` and `core/bay/bay-facet-face-spans-two-depths.test.ts`.
- **Implementer may touch:** `core/bay/bay-face-measures.ts`; new `core/bay/bay-face-outline.ts`.
- **Public signatures:**

  ```ts
  export interface BayFaceMeasures {
    readonly width: number
    /** From the face of the host wall to the face of the front, at the deeper side. */
    readonly depth: number
    /** The same at each side. Equal for a bay with one depth; a bow gives its depth twice. */
    readonly sideDepths: { readonly start: number; readonly end: number }
    readonly facetLengths: number[]
  }
  export function bayFaceMeasures(bay: Bay, hostThickness: number, face: BayFace): BayFaceMeasures
  /** The result stores `endDepth` exactly when the given bay does. */
  export function bayAtFace(bay: Bay, hostThickness: number, face: BayFace): Bay
  export function facetFaceSpans(bay: Bay, hostThickness: number, face: BayFace): FacetFaceSpan[]
  ```

- **RED cases:**
  1. The four rows of the readings table above, for `bayFaceMeasures` (width, `sideDepths`, `depth` as the greater, facet lengths) and for `facetFaceSpans`.
  2. The rows with `wallThickness: 100` and with `endSideAngle: 60` from the paragraph below the table.
  3. `bayAtFace` of the skewed box at the outer face has width 1950, `depth` 598.966, `endDepth` 626.049; `bayAtFace` of a one-depth bay has no `endDepth` key and equals today's result.
  4. For each two-depth bay above and each face, the length of each span equals the facet length that `bayFaceMeasures` reads.
  5. `southBay()`, `sampleBoxBay({ side: 'negative' })`, and `sampleBowBay({ side: 'negative' })`: `sideDepths.start` and `sideDepths.end` both equal `depth`.
  6. A jamb case: on the skewed canted bay, the least jamb that a window keeps at the two front corners differs between the corners (the start corner turns 39.806 degrees, the end corner 50.194). Read `core/bay/bay-window-rules-corner-jamb.test.ts` for how a corner jamb is asserted, and assert the setbacks 27.154 and 35.128 through the same public path.
- **Sweeps and fixtures:** `sideDepths` is a required field of a returned value. No test compares a whole `BayFaceMeasures` with `toEqual` today (checked with grep); check again before the RED commit. `core/bay/bay-miter-test-support.ts` (`threeFacetMiterFloors`) assumes a parallel front; leave it, and compute the expected setbacks of case 6 in the new test.
- **GREEN approach:** for a canted or box bay, build the face outline: move each side line and the front line by half the facet wall thickness (outward at the outer face, inward at the inner face), put the base on the host wall face, and intersect. The four corners give the width, the two side depths (from the host face to each front corner), and the facet lengths. Front corner reach along a facet: `facetHalf * tan(turn / 2)` with the real turn. Keep today's closed forms for a bay with one depth so that its numbers do not move in the last digit.
- **Commits:** `test: expect the measures at a face of a bay with two depths to come from its true corners` then `feat: read the face measures and the facet spans of a bay from its skewed outline`.
- [ ] RED, GREEN, BLUE

### Cycle 5: A typed measure keeps both depth readings

- **Behavior:** decision 5. `bayFromFaceMeasure` returns the bay that reads the typed value at the face. On a bay with two depths, and for every new measure, the two depth readings stay unless one of them was typed. A bay with one depth takes today's code for the measures that exist today, with one change: a side typed on a box bay now sets a depth.
- **Test files:** new `core/bay/bay-from-face-measure-two-depths.test.ts` and `core/bay/bay-from-face-measure-side-depths.test.ts`.
- **Implementer may touch:** `core/bay/bay-from-face-measure.ts`; new `core/bay/bay-depth-solve.ts`.
- **Public signatures:**

  ```ts
  export interface TypedBayMeasure {
    readonly face: BayFace
    readonly measure:
      | 'depth'
      | 'width'
      | 'front'
      | 'startSide'
      | 'endSide'
      | 'sides' // existing
      | 'startDepth'
      | 'endDepth' // millimeters
      | 'startAngle'
      | 'endAngle'
      | 'angles' // degrees
    /** Millimeters, or degrees for the three angle measures. */
    readonly value: number
  }
  export function bayFromFaceMeasure(bay: Bay, hostThickness: number, typed: TypedBayMeasure): Bay
  ```

- **Meaning of each measure on a canted or box bay** (readings at the face):

  | Measure                  | What the result reads                                                                                                              | What it stores                                                                      |
  | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
  | `depth`                  | both side depths moved by `value - greater`                                                                                        | both depths; one depth stays one depth                                              |
  | `startDepth`, `endDepth` | that side depth is `value`; the other is kept                                                                                      | `depth` and `endDepth`, also when the two readings come out equal                   |
  | `width`                  | the width is `value`; depths and angles kept                                                                                       | the width; both depths solved again                                                 |
  | `front`                  | the front length is `value`; depths and angles kept. Its run is `sqrt(max(0, value² - (De - Ds)²))`                                | the width; both depths solved again                                                 |
  | `startSide`, `endSide`   | canted: that side is `value` long by its angle, `asin(side depth / value)`; depths kept. Box: the same as `startDepth`, `endDepth` | canted: both angles as today, the stored width as today; depths solved again        |
  | `sides`                  | a bay with equal sides. Canted: both sides `value` long at the greater depth. Box: both depths `value`                             | no `endSideAngle`, no `endDepth`                                                    |
  | `startAngle`, `endAngle` | canted: that angle is `value`; depths kept; the stored width kept. Box: the bay unchanged                                          | `sideAngle` and `endSideAngle` both, as the inspector stores them with the lock off |
  | `angles`                 | canted: both angles `value`; depths kept. Box: unchanged                                                                           | `sideAngle` only                                                                    |

  A bow takes `depth` and `width` as today and returns the bay unchanged for every other measure.

- **RED cases** (`HOST` 150; stored values to 2 places; after each case the result must also read the typed value through `bayFaceMeasures`):
  1. Box 1800 by 600, one depth, `endSide` 625: outer gives stored `depth` 600.955, `endDepth` 624.032, readings 600 and 625, front 1950.160; inner gives 598.872 and 626.145, front 1650.189.
  2. `sampleBoxBay({ side: 'negative' })`, outer, `startSide` 475: stored `depth` 474.032, `endDepth` 450.955; then `endSide` 500 on the result: 475.955 and 499.032; then `depth` 600: 575.955 and 599.032.
  3. The skewed box, outer: `depth` 650 gives stored 623.951 and 648.951 (readings 622.917 and 650); `front` 2000 gives width 1849.817, depths 599.974 and 625.026; `width` 2000 gives width 1850, depths 599.974 and 625.026, front reading 2000.183; `startDepth` 610 gives 610.615 and 625.429; `sides` 610 gives `depth` 610 and no `endDepth` key.
  4. Box 1800 by 450, inner, `startSide` 610 then `endSide` 635: stored 608.872 and 636.145. The same with `wallThickness: 200` at the outer face: 586.242 and 608.742.
  5. The skewed canted bay, outer (readings 597.234 and 702.872 stay in each row): `startSide` 900 gives `sideAngle` 41.574, `endSideAngle` 45, depths 599.953 and 699.788, facets 900, 1088.518, 994.012; `endSide` 1100 gives `endSideAngle` 39.715, depths 600.391 and 700.006; `startAngle` 60 gives depths 600.369 and 700.539, facets 689.626, 1430.588, 994.012; `front` 1200 gives width 2433.315, depths 599.925 and 700.081; `width` 2500 gives width 2437.868, depths 599.915 and 700.092; `depth` 750 gives depths 647.367 and 746.870 (readings 644.362 and 750).
  6. The skewed canted bay, outer, `sides` 900: `sideAngle` 51.349, `depth` 702.872, no `endSideAngle` key, no `endDepth` key.
  7. `southBay()`: `endDepth` 700 at the outer face gives stored 602.622 and 697.283; at the inner face 597.072 and 703.047. `startAngle` 60 gives `sideAngle` 60, `endSideAngle` 45, `depth` exactly 600, no `endDepth` key. `angles` 50 gives `sideAngle` 50 and no `endSideAngle` key.
  8. A bow with any of `startDepth`, `endDepth`, `startSide`, `startAngle`, `angles`, and a box with `startAngle` or `angles`: `toEqual` the given bay.
  9. For each two-depth bay of Cycle 4 and each face, a measure typed at the value it reads returns the stored width, depths, and angles to 2 places. The given bay is not changed in place.
- **Sweeps and fixtures (same RED step):**
  - `core/bay/bay-from-face-measure-edges.test.ts`: remove the case "a side typed on a box bay leaves the record as it was".
  - `core/bay/bay-from-face-measure-both-sides.test.ts`: the table of "leaves %s as it was at either face" keeps the bow row only.
- **GREEN approach:** keep the present function body as the path for a bay without `endDepth` and an existing measure, except a side on a box. For the rest: read the bay at the face (`bayAtFace`), change the typed measure there, set the stored width and angles as today's formulas do, then find the two stored depths that give the wanted depth readings. The readings move almost one for one with the stored depths, so a step solve that adds the two differences converges in 3 to 6 steps; stop under `DERIVED_COORDINATE_GRID_MM` and cap the steps as the bow solve does (`BOW_SOLVE_STEPS`).
- **Commits:** `test: expect a measure typed on a bay with two depths to keep both depth readings` then `feat: solve the two depths of a bay from a measure typed at a wall face`.
- [ ] RED, GREEN, BLUE

### Cycle 6: One side takes the angle and the depth of the other

- **Behavior:** decision 7, the core part. `bayWithEqualSides` returns the bay whose other side has the angle and the depth of the named side, as read at the face. The result stores no `endSideAngle` and no `endDepth`, and its stored width is unchanged.
- **Test file:** new `core/bay/bay-with-equal-sides.test.ts`.
- **Implementer may touch:** new `core/bay/bay-with-equal-sides.ts`; `core/index.ts` (export it).
- **Public signature:**

  ```ts
  export interface EqualSidesFrom {
    readonly face: BayFace
    /** The side whose angle and depth both sides take. */
    readonly side: 'start' | 'end'
  }
  export function bayWithEqualSides(bay: Bay, hostThickness: number, from: EqualSidesFrom): Bay
  ```

- **RED cases:**
  1. The skewed box, outer: from `start` gives `depth` 598.966; from `end` gives 626.049; neither result has an `endDepth` key. Inner: 601.034 and 623.951.
  2. The skewed box with `wallThickness: 100`, outer, from `start`: `depth` 599.310 (the reading 574.310 plus the 25 between the host face and the facet face).
  3. `southBay({ endSideAngle: 60, endDepth: 700 })`, outer: from `start` gives `sideAngle` 45, `depth` 597.810; from `end` gives `sideAngle` 60, `depth` 703.164; no `endSideAngle` key, no `endDepth` key, width 2400.
  4. `southBay({ endSideAngle: 60 })` (one depth): from `end` gives `sideAngle` 60, `depth` 600, no `endSideAngle` key.
  5. A bay with equal sides already (`southBay()`, the box without `endDepth`) and a bow: `toEqual` the given bay. `southBay({ endSideAngle: 45, endDepth: 600 })` loses both keys and keeps `depth` 600.
  6. The result of each case reads equal side depths and equal side lengths through `bayFaceMeasures`.
- **Sweeps and fixtures:** none.
- **GREEN approach:** read `sideDepths` at the face, take the named side's reading and angle, and build a one-depth bay through `bayFromFaceMeasure` with `depth` (after the keys are removed) so that the offset between reading and stored depth stays in one place.
- **Commits:** `test: expect one side of a bay to take the angle and the depth of the other` then `feat: give both sides of a bay the angle and the depth of one side`.
- [ ] RED, GREEN, BLUE

### Cycle 7: A type change keeps or folds the second depth

- **Behavior:** decision 8. A change between a canted bay and a box bay keeps `depth` and `endDepth`. A change from a canted or box bay to a bow removes `endDepth` and stores the greater of the two as `depth`. A bow ignores an `endDepth` that it carries, so a change from a bow, to any type, keeps its `depth` and drops the key. Otherwise a skew that nobody saw would appear on the new box or canted bay.
- **Test file:** new `core/commands/handlers/set-bay-type-two-depths.test.ts` (support: `bay-commands-test-support.ts`).
- **Implementer may touch:** `core/bay/convert-bay-type.ts`.
- **Public signatures:** unchanged: `convertedToBayType(bay: Bay, typeId: string): Bay`, `setBayType(floorId, bayId, type)`.
- **RED cases:**
  1. The skewed canted bay to `box-bay`: `depth` 600, `endDepth` 700. (Passes before GREEN; it pins the kept values.)
  2. The skewed box to `canted-bay`: `depth` 600, `endDepth` 625, `sideAngle` 45.
  3. The skewed box to `bow-window`: `depth` 625, no `endDepth` key. A box with `depth` 625 and `endDepth` 600 to `bow-window`: `depth` 625.
  4. A box 1800 wide with depths 600 and 1000 to `bow-window` is refused with the message `bowTooDeep` (1000 is more than half of 1800), and the stored bay is unchanged.
  5. One undo after case 3 restores both depths.
  6. A bow that carries the field: `sampleBowBay({ endDepth: 900 })` to `box-bay`, to `canted-bay`, and to `bow-window` each gives `depth` 450 and no `endDepth` key. (All three fail before GREEN: today the key is copied. With a GREEN that reads the field of any bay, the change to `bow-window` would store `depth` 900.)
- **Sweeps and fixtures:** none.
- **GREEN approach:** read the second depth only when the bay before the change is not a bow (`bayForm(bay)`). Drop `endDepth` when either form is a bow, beside the keys that the function deletes today. Store the greater depth only for a change from a canted or box bay to a bow. `setBayType` to the type that a bay already has runs the same function, so a bow changed to `bow-window` drops the key too.
- **Commits:** `test: expect a change of bay type to keep both depths or fold them for a bow` then `feat: keep the greater depth for a bow and drop a second depth that a bow carries`.
- [ ] RED, GREEN, BLUE

### Cycle 8 (pin): Everything drawn follows the corners

- **Behavior:** decision 3. No product code. The room, the bay node, the facet walls, the facet windows, the export, a roof drawn over the bay, the 3D walls, and the head band of the host wall follow the skewed corners.
- **Test files (all new):**
  - `core/scene/scene-graph-bays-skewed-front.test.ts`: for the skewed box, the room area is `HOUSE_CLEAR_AREA_MM2 + 1_010_613` (`toBeCloseTo(..., -1)`), the room ring is (0, 0), (3100, 0), (3100, -600), (4900, -625), (4900, 0), (8000, 0), (8000, 6000), (0, 6000), the bay node outline is the four centerline corners (read it as `core/scene/bay-scene-node.test.ts` does), the facet wall nodes run on those corners, the host wall is open from 3100 to 4900, and the facet windows are 300, 1500.17, and 325 wide (`toBeCloseTo(..., 1)`). For the skewed canted bay: area gain 1,099,285 and window widths 548.53, 804.54, 689.95. For the skewed box with `headHeight: 2200`: the node `wall:south` has `openStretches` equal to `[{ from: 3100, to: 4900, headHeight: 2200 }]`.
  - `core/export/svg/svg-plan-exporter-bays-skewed-front.test.ts` (model: `svg-plan-exporter-bays.test.ts`, `planToHouse`; compare points with `toBeCloseTo(..., 2)`): the exported plan of the skewed box has two strokes for `wall:bay:bay-1:facet:1`, one on each side of its window: (3100, -600) to (3249.986, -602.083) and (4750.014, -622.917) to (4900, -625). With `facets: []` it has one stroke, (3100, -600) to (4900, -625).
  - `core/roof/outline-roof-over-a-skewed-bay.test.ts`: derive the scene graph of the house with the skewed box (`deriveSceneGraph` from `core/scene/scene-graph`), take the four corners of the bay from `outerPolygon` of its one room (the points with x between 3000 and 5000), check them against the probe section, (3025, -75), (3025, -673.966), (4975, -701.049), (4975, -75), and pass those corners, not typed-in points, to `outlineRoof` with pitch 0.5 and overhang 300. It gives a roof (no refusal) of form `hip`, and `deriveRoofGeometry(roof, { defaultCeilingHeight: 2700 })` gives four faces with 3, 4, 3, and 4 corners. The second argument is required.
  - `engine/scene/wall-builder-bay-skewed-front.test.ts` (model: `wall-builder-bay-head.test.ts`), two groups of cases:
    - The skewed box with no head height: a ray going south from the room at height 2400, above the window heads, hits `wall:bay:bay-1:facet:1` at x 3200 and at x 4800, and the hit at 4800 is 22.2 mm farther than the hit at 3200 (1600 times 25 over 1800), measured with `worldAt`.
    - The skewed box with `headHeight: 2200`: the ray at height 2400 hits `wall:south` at x 3200, 4000, and 4800, and the ray at height 1300 hits `wall:bay:bay-1:facet:1` at x 3200 and 4800. These cases say which wall a ray meets and nothing about the height of the band, so they hold whatever #1342 does to the band.
- **Implementer may touch:** nothing. One `test:` commit that passes at once.
- **If a case fails:** stop and report which reader assumes a parallel front. Do not change the expected numbers to match and do not edit engine code.
- **Commit:** `test: pin the room, the walls, the head band, the export, and a roof over a bay with a skewed front`.
- [ ] Pin commit, then an empty BLUE marker if the audit asks for one

## Part B: the inspector (editor)

Both cycles test through `renderBayInspector(bay)` with `storedBay(session)`, `enter(label, entry)`, and `lockButton()` from `editor/elements/bay/bay-inspector-test-support.tsx`. Lengths are typed and shown in meters at the outer face unless a case presses "Inner face". A shown length has at most three places with the closing zeros cut (450 mm shows `0.45`, 626.049 mm shows `0.626`). Stored depths are compared to 2 places, not with `toEqual`.

### Cycle 9: A box bay has two side fields and the lock

- **Behavior:** decision 7. A box bay shows the hint, "Left side", the "Keep both sides equal" button with its status line, and "Right side", in the place where a canted bay shows them (between "Depth" and "Front"). With the lock on, the right field follows and is read-only with the notice of today, and a typed left side sets both. A bay that stores `endSideAngle` or `endDepth` shows the lock off. With the lock off each field sets its own side. A press with the lock off and unequal sides gives the right side the angle and the depth of the left, in one undo step, and says the status line of today. A press that changes nothing a field can show says nothing. A release ends only when the bay becomes a bow.
- **Test files:** new `editor/elements/bay/bay-inspector-box-sides.test.tsx`; edits to `bay-inspector.test.tsx` and `bay-inspector-side-lock-changes.test.tsx` (below).
- **Implementer may touch:** `editor/elements/bay/bay-size-fields.tsx`; `editor/elements/bay/use-bay-side-lock.ts`; `editor/elements/bay/bay-side-lock.tsx` (the doc comment of `BaySidePair` names a canted bay).
- **Public surface for the tests:** labels `Left side`, `Right side`, button name `Keep both sides equal` (`LOCK_NAME`) with `aria-pressed`, the status role, input ids `bay-<measure>-<bay id>`; `BayChanges` gains nothing new (Cycle 1 added `endDepth`). The size fields send `endDepth: bay.endDepth ?? null` with every size change.
- **RED cases** (`sampleBoxBay({ side: 'negative' })`, so left is the end side):
  1. Shown at first: `Left side` 0.45, `Right side` 0.45 read-only, the lock pressed, no angle fields, no side depth fields.
  2. Lock on, `Left side` typed 0.5: stored `depth` 500, no `endDepth` key; `Depth` shows 0.5.
  3. The lock clicked, then `Right side` typed 0.475: stored `depth` 474.03 and `endDepth` 450.96; `Left side` shows 0.45, `Right side` 0.475, `Depth` 0.475, `Front` 1.95.
  4. Then `Left side` typed 0.5: stored 475.96 and 499.03; then `Depth` typed 0.6: stored 575.96 and 599.03.
  5. `renderBayInspector` of the skewed box: the lock is not pressed, `Left side` shows 0.626, `Right side` 0.599, `Depth` 0.626, and `Right side` is not read-only.
  6. On the skewed box, the lock clicked: stored `depth` 626.05, no `endDepth` key, the lock pressed, status `Right side set to 0.626 m to match the left side.`, and one undo restores 600 and 625.
  7. A box that stores `endDepth` equal in reading to `depth` (`sampleBoxBay({ side: 'negative', endDepth: 450 })`): a click on the lock removes `endDepth` and says nothing.
  8. A released box changed to "Canted bay" keeps the lock off; changed to "Bow window" and back to "Box bay" shows the lock on.
  9. At the inner face the skewed box shows `Left side` 0.624 and `Right side` 0.601, and a click on the lock stores `depth` 623.95.
  10. A refused entry: on the box 1800 by 600 with the lock off, `Right side` typed 1.8 shows the message `frontTooSkewed` at the field, and the stored bay is unchanged.
  11. Noise in solved depths: release the lock, type `Right side` 0.475, type `Right side` 0.45 again, press the lock: `endDepth` is gone and the status line is empty. The two stored depths come from the solve of Cycle 5 and differ by about a millionth of a millimeter, so both fields show 0.45. Case 7 does not cover this, because its two depths are exactly equal.
- **Sweeps and fixtures (same RED step):**
  - `bay-size-fields.stories.tsx`, story `BoxBay`: the play function expects `queryByLabelText('Left side')` to be null today, and CI runs it (`pnpm storybook:test`, `.github/workflows/ci.yml`). The play function now expects `Left side` 0.45, `Right side` 0.45 read-only, the lock pressed, and no `Left side angle`; `Front` stays 1.95. A stories file counts as a test file in the audit, so the test author edits it. To run that one file: `pnpm exec vitest run --project storybook editor/elements/bay/bay-size-fields.stories.tsx` (a browser run; sandbox off). The new stories and the pictures stay after the cycles.
  - `bay-inspector.test.tsx`, "shows a box bay with no side length and no side angle": it becomes "shows a box bay with its two side lengths and no side angle" and expects the side fields and the lock, and still no angle fields.
  - `bay-inspector-side-lock-changes.test.tsx`, "keeps both sides equal again after the released bay was a box for a while": the box no longer ends a release. Rename it and route the change through "Bow window" instead of "Box bay".
  - `bay-inspector-default-window.test.tsx` compares a converted bay with `toEqual`; it needs no edit because no `endDepth` is stored there. Run it.
- **GREEN approach:** show `BaySidePair` for every bay that is not a bow. `locked` is `!released && endSideAngle === undefined && endDepth === undefined`. The release ends when `bayForm(bay) === 'bow'`. A press with the lock off and both keys absent only ends the release; otherwise it sends `sizeChanges(bayWithEqualSides(bay, hostThickness, { face, side: leftSideEnd(bay) }))` and says the status line when the two side angles differ, or when the two depth readings at the face (`sideDepths` of `bayFaceMeasures`) differ by more than `LENGTH_TOLERANCE_MM`. An exact comparison is wrong here: the solve of Cycle 5 stops under `DERIVED_COORDINATE_GRID_MM`, so two depths that show the same number can differ in the last digits. `useMessageOfOneChange` is not changed (see the Global Constraints). The left field uses `sides` when locked and the side measure of its end when not, as today.
- **Commits:** `test: expect a box bay to show its two side lengths with the lock between them` then `feat: give a box bay a left and a right side length with the lock of a canted bay`.
- [ ] RED, GREEN, BLUE

### Cycle 10: A canted bay with the lock off takes a depth for each side

- **Behavior:** decisions 5 and 7. A canted bay with the lock off shows "Left side depth" and "Right side depth" below "Right side angle". Each sets the depth reading of its side and keeps the other. With the lock on the two fields are absent. An angle typed on a bay with two depths keeps both depth readings.
- **Test file:** new `editor/elements/bay/bay-inspector-side-depths.test.tsx`.
- **Implementer may touch:** `editor/elements/bay/bay-size-fields.tsx`; `editor/elements/bay/use-bay-side-lock.ts` if the lock needs to expose more.
- **Public surface for the tests:** labels `Left side depth`, `Right side depth`; input ids `bay-startDepth-<bay id>` and `bay-endDepth-<bay id>`; measures `startDepth`, `endDepth`, `startAngle`, `endAngle`, `angles` of Cycle 5.
- **RED cases** (`southBay()`, so left is the end side):
  1. Lock on: no `Left side depth` and no `Right side depth` field. A box bay never shows them.
  2. The lock clicked: both fields show 0.6. `Left side depth` typed 0.7: stored `depth` 602.62 and `endDepth` 697.28; `Depth` shows 0.7, `Left side` 0.99, `Right side` 0.849, `Front` 1.166, `Width` 2.462.
  3. Then `Right side depth` typed 0.65: stored 651.38 and 698.59; `Left side depth` still shows 0.7.
  4. On the bay of case 2, `Left side angle` typed 60: stored `endSideAngle` 60, `sideAngle` 45, depths 602.08 and 697.00; `Left side depth` shows 0.7 and `Right side depth` 0.6.
  5. `renderBayInspector(southBay({ endDepth: 700 }))`: the lock is not pressed and both fields show (`Left side depth` 0.703, `Right side depth` 0.597).
  6. On the bay of case 2 a click on the lock removes `endDepth`, stores `depth` 700, hides both fields, and says `Right side set to 0.99 m to match the left side.`
  7. With the lock on, `Left side angle` typed 60 stores `sideAngle` 60 and no `endSideAngle`, as today (the existing angle tests stay green).
  8. A refused entry: `Left side depth` typed 0.1 shows the message `depthTooSmall` at the field.
- **Sweeps and fixtures:** none expected. Run every `bay-inspector*.test.tsx`; the refused-angle tests (`bay-inspector-refused-side-angle.test.tsx`) must stay green with the angle fields on the new path.
- **GREEN approach:** a small component after `BaySideAngleFields`, shown when the bay is canted and the lock is off, with two `LengthField`s from `measuredLengthFields` (`startDepth` or `endDepth` by `leftSideEnd` and `rightSideEnd`, values from `sideDepths`). The angle fields commit `sizeChanges(bayFromFaceMeasure(bay, hostThickness, { face, measure, value: degrees }))` with `angles` when locked and `startAngle` or `endAngle` when not, after the rounding to `STORED_DEGREE_PLACES` that they do today.
- **Commits:** `test: expect a canted bay with its sides released to take a depth for each side` then `feat: show a depth field for each side of a canted bay whose sides are released`.
- [ ] RED, GREEN, BLUE

---

## After the cycles

The coordinator does these; they are not cycles.

1. **Stories and their pictures** (a `test:` commit). `editor/elements/bay/bay-size-fields.stories.tsx`: the `BoxBay` story shows the side pair since Cycle 9, which also changed its play function, so its baseline moves; add `BoxBayReleased` (the skewed box) and `CantedBayWithTwoDepths` (the skewed canted bay). `editor/plan/bay-plan-symbol.stories.tsx`: add `SkewedBoxBay` with `shownStory`, light and dark. Refresh the baselines of `bay-inspector.stories.tsx` that show a box bay. Baselines come from CI.
2. **Journey.** Extend `e2e/tests/journeys/place-a-bay-window.spec.ts`, or add a journey beside it, in which a user places a box bay, releases the lock, types two side lengths, and sees the room area change. Register it in `e2e/journey-coverage.json` and `e2e/JOURNEYS.md`. Run `pnpm build` before a local run.
3. **Export check.** Export the plan of that journey's building as SVG and look at the bay by eye.
4. **Documents** (a `docs:` commit, with the humanizer pass). `docs/specs/2026-12-18-bay-and-bow-windows.md` sections 4.1, 4.3, 9.2, 16, and 18; `docs/specs/2026-06-10-vernacular-floor-plan-format.md` section 4.1 and the bay entry; a dated note in ADR-0280 at ruling 2 and at the known limit, pointing to ADR-0300. ADR-0300 is the record that the spec change needs.
5. **Whole chain.** `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build`, `pnpm schema:check`, `pnpm rgb:audit`, then the review of the whole branch.
6. **If the other branches land first:** rebase, run Cycle 8's engine test against the new wall builder, and take the next schema revision number if 7 is taken. #1730 edits `use-bay-side-lock.ts` and tests a status line under Type for a box bay (Task 6 of its plan, `docs/plans/2026-12-24-keep-paint-on-its-bay-facet.md` on its branch). On the rebase keep its moved hook (`use-message-of-one-change.ts`, called with `[bay, face]`) and put the lock change of Cycle 9 on top. After Cycle 9 a box bay always has the status element of the lock, so a lookup by the `status` role alone finds two elements once the Type line shows: look up both status lines by their text, and run `bay-inspector-type-paint-message.test.tsx` with the box lock in place. Both branches also add export lines beside the `./bay/` exports of `core/index.ts` and a note to ADR-0280; keep both. If this branch lands first, the same repair falls to #1730 on its rebase.

Left out on purpose, each a follow-up to file if wanted: a scene harness fixture and picture of a skewed bay (it needs its own test and fixture pair); a spoken measure that names both depths; a handle in the plan that drags one side depth; a second depth on a bow.

## Open questions and their defaults

1. **What is stored:** a second depth, `endDepth`, not an angle and not a front length. A tape gives two side lengths.
2. **The `Depth` field of a bay with two depths:** it shows the greater one and moves both by the same amount.
3. **Limits:** the front within 30 degrees of the wall line; each side turning at least 15 degrees at its front corner. Both messages use the rule name `bay/front`.
4. **Where the side depths are typed:** a box bay through "Left side" and "Right side"; a canted bay through two extra fields that show only with the lock off.
5. **`sides`:** a left side typed with the lock on always gives a bay with equal sides.
6. **To a bow:** the greater depth is kept. **From a bow:** its `depth` is kept and an `endDepth` that it carries is dropped unread.
7. **Equal values are kept:** an `endDepth` equal to `depth` stays stored until the lock is pressed, as an equal `endSideAngle` does today.
8. **Schema:** revision 7 of version 19, no migration; the next free number if another branch takes 7.
9. **The roof over a bay:** not changed. It is drawn by its corners and does not move when the bay is edited later, as today.
10. **No engine change and no scene harness picture.** One engine test pins the 3D walls and the head band.
11. **The status line of the lock:** it speaks only when the two side angles differ by more than the angle tolerance (1e-8 radians), or the two depth readings differ by more than the length tolerance (0.001 mm).
