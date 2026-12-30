# Keep a Ceiling Panel When a Bay Gets Fewer Sides Implementation Plan

> **For agentic workers:** each cycle runs as red-green-blue: `/test-first`, `/implement`, `/clean-code-review`, then `/refactor` or an empty marker commit. The coordinator runs the green proof.

**Goal:** A ceiling panel stays drawn when a bay loses facets, and the hint under "Type" counts the finish areas that are no longer drawn.

**Design:** `docs/knowledge/decisions/ADR-0306-paint-keeps-its-place-on-a-bay-when-the-bay-type-changes.md`, decision 9.

## Constraints

- No schema change, no new command, no new control. Do not move or rename existing functions in a `fix:` commit: a line that the RED tests do not run changes in the `refactor:` commit only.
- Commit with `--no-verify` after eslint, prettier, typecheck, and commitlint; no trailers; no `git stash`; no em-dashes; US spelling. Scoped test runs through `heavy.sh`.

## Facts checked against the code and with a probe (2026-12-29)

- `movedPart`, case `ceiling-outline`, renames each corner and drops none. One corner on a missing facet stops the whole outline (`problemOfPart`).
- With the rule below, "Panel" was drawn after every change to fewer facets: bows of 3 to 9 facets, three sizes, to a box bay, a canted bay, a bow, and each lower count.
- Each corner of a ceiling outline has its own wall choice in the inspector, so an outline kept with lost corners can be repaired there.
- The paint hint is in `use-bay-type-change.ts`, under "Type" only. "Number of facets" (the segments) has no hint, for paint either.

## Decisions taken

1. A corner with no place leaves while three or more stay. With fewer, every corner stays: those with a place move, the others name facet `now`, as today. The user loses no corner, the area reads "not drawn", and the hint counts it.
2. A corner that names a missing facet from an earlier change has no place either, so it leaves by the same rule, also when the bay gains facets. Otherwise one such corner would keep the outline undrawn after the user repairs another.
3. The hint counts an area when the change leaves it with no drawn part, as "not drawn" in the list of areas does. It counts by facet names, without deriving the scene.
4. "Number of facets" gets no hint here. It needs one for paint and areas together.

### Cycle 1: A ceiling outline drops the corners that have no place on the changed bay

- **Test files:** new `core/commands/handlers/bay-with-fewer-facets-keeps-ceiling-outlines.test.ts`. In `bay-shape-change-moves-area-outlines.test.ts` only the title of "put only the corner that has no place past the last facet" changes; add "when fewer than three corners would stay".
- **Implementer may touch:** `core/bay/bay-facet-areas.ts`.
- **Public signatures for the tests:** `setBayType(floorId, bayId, type)`, `setBay(floorId, bayId, { segments })`, `bayDispatcher(project)`; `houseProject(floor)`, `houseFloor(bays)`, `houseWalls()`, `HOUSE_FLOOR_ID`, `sampleBowBay({ side: 'negative', segments? })`; `recordOf(walls)` and `ROOM` (`finish-region-ceiling-covers-test-support.ts`); `inputOf(project)` (`finish-region-covers-test-support.ts`); `finishRegionProblems(input)`, `finishRegionCeiling(input, regionId): Point[][]` (`core/index.ts`); `polygonArea(points)`; `facetSide(facet, 'left')`.
- **Fixture, by hand:** `{ ...houseProject(houseFloor([bow])), roomRecords: [recordOf(houseWalls())], finishRegions: [panel] }`. The panel has scope `ROOM` and one `ceiling-outline`; each corner has side `left`, `inMm: 600`, and `along` from the start: south 600, facet 0 -177, facets 1 to 4 87 each, south 4926, east 600, north 600, west 600. It covers 31.48 m2 of a room of 46.61 m2.
- **RED cases**, each through the command, with the stored corners in order and their distances:
  1. Bow of five to box and to canted: the corners of facets 0, 2, 4 stand on 0, 1, 2; those of 1 and 3 are gone. No problem, and the drawn area is within 5 percent of the area before (32.62 and 31.73 m2).
  2. `segments` 5 to 4: only the corner of facet 4 is gone. Drawn, 31.47 m2.
  3. A panel without corners on facets 1 and 3, to box: all eight stay, on facets 0, 1, 2, and it is drawn.
  4. Exactly three stay: south, 1, 0, 3, east to box gives south, 0, east, drawn.
  5. Two would stay: south, 1, 0, 3 to box gives south, 3, 0, 3, with the problem `wall-not-in-scope`.
  6. One undo after case 1 (box), case 2, and case 5 gives a project equal to the copy from before. Box and back to a bow, without undo: eight corners, on facets 0, 2, 4, drawn.
  7. A box bay (`sampleBoxBay({ side: 'negative' })`) whose panel has a corner on facet 3, which is not there: south, 3, 0, east, north (both facet corners at 87 along), to a bow window gives south, 0, east, north. Before, the problem is `wall-not-in-scope`; after, there is none and the panel is drawn (16.18 m2). Code that drops corners only when the bay loses facets fails here.
- **Sweeps and fixtures:** none.
- **GREEN approach:** before the `map` in the `ceiling-outline` case, filter the corners that have a place (`movedWallId` does not give facet `now` of the bay), and use the filtered list when it has at least `MINIMUM_CORNERS`, else `part.corners`. Export that constant from `core/scene/finish-region-covers.ts` only in the refactor step; a local constant serves GREEN.
- **Checks:** both test files, `set-bay*finish-areas*`, typecheck, eslint and prettier on the changed files.
- **Commits:** `test: expect a ceiling panel to stay drawn when a bay gets fewer facets`, then `fix: drop the corners of a ceiling outline that have no place on a changed bay`.
- [ ] RED, GREEN, BLUE

### Cycle 2: The hint under Type counts the finish areas that are no longer drawn

- **Test files:** new `core/bay/areas-no-longer-drawn.test.ts` and `editor/elements/bay/bay-inspector-type-area-message.test.tsx`.
- **Implementer may touch:** `core/bay/bay-facet-areas.ts`, `core/index.ts` (the export), `editor/elements/bay/use-bay-type-change.ts`.
- **Public signature:** `areasNoLongerDrawn(project: Readonly<Pick<Project, 'floors' | 'finishRegions'>>, bay: Bay, typeId: string): number`, exported by `core/index.ts`; it changes nothing. The editor test renders as `bay-inspector-type-paint-message.test.tsx` does, with `finishRegions` in the project (`exteriorScope(HOUSE_FLOOR_ID)` from `core/commands/testing/finish-region-fixture.ts`).
- **RED cases, core** (bow of five to box unless said):
  1. Counts 1 each: an outline on facet 1; a band with spans on 1 and 3 only; a band with spans on 1 and on 5, which was not there before; a `ceiling-side` of two lines, where one line has one end on 1 and the other line stands on drawn walls only, once with the `from` end and once with the `to` end; a ceiling outline that falls under three corners; an area with outlines on 1 and 3; an area with outlines on 5, which was not there before, and on 1. Two such areas count 2.
  2. Counts 0 each: the panel of cycle 1; an outline on 0, 2, or 4; a band on `south` and 1; a band on all walls without 1; an area with an outline on 1 and one on `south`; an outline on facet 5, which was not there before; an outline on facet 4 of `bay-2`, which is past the three facets of the box bay.
  3. Counts 0: canted to box, box to bow, no `finishRegions`, two bays with one id (`bay-1` on the ground floor and on the upper floor) with an outline on facet 4. The project stays equal to its copy.
- **RED cases, editor** (outlines outdoors, "Box bay" chosen; the text has the `status` role and describes "Type"):
  1. One area: `1 finish area is no longer drawn because the bay has fewer facets now.` Two: `2 finish areas are no longer drawn because the bay has fewer facets now.`
  2. Paint lost on two facets and one area: `The paint of 2 facets was removed and 1 finish area is no longer drawn because the bay has fewer facets now.`, as the only status line with text.
  3. Undo, and a refused choice (`width: 1500, depth: 740` to "Canted bay"), show no such text.
- **Sweeps and fixtures:** none. The paint message tests stay green without an edit.
- **GREEN approach:** return 0 first when `isIdOfTwoBays(project.floors, bay.id)`, as `facetsLosingPaint` does: the command then moves nothing, and an outline on facet 4 would count as lost. Compute the moved regions with `finishRegionsAfterReshape`, `convertedToBayType`, and `facetsAtThePlaceOf`. Count the regions of which every part is lost at `now` and not every part was at `was`. A part is lost when its `outline`, any end of a line, any corner, or every span of a chosen run names a facet of the bay past the count; a run `all` never is. In the hook, count both before the command, join the clauses that apply with " and ", and end with " because the bay has fewer facets now.".
- **Checks:** both new files, `bay-inspector-type-paint-message`, `bay-inspector-status-lines`, `facets-losing-paint`, the files of cycle 1, typecheck, eslint and prettier.
- **Commits:** `test: expect the bay type hint to count finish areas that are no longer drawn`, then `fix: say how many finish areas a new bay type leaves undrawn`.
- [ ] RED, GREEN, BLUE

## After the cycles

No picture changes. `Editor/Elements/BayInspector` "PaintRemovedByATypeChange" shows this hint, but it has no finish area, so its text stays. No journey covers the change; none is needed.
