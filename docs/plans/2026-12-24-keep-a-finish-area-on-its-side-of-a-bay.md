# Keep a Finish Area on Its Side of a Bay Implementation Plan

> **For agentic workers:** each cycle runs as red-green-blue: `/test-first`, `/implement`, `/clean-code-review`, then `/refactor` or an empty marker commit. The coordinator runs the green proof.

**Goal:** When a bay changes its type or its number of facets, a finish area that names a facet moves with the paint of that facet. One undo step brings back the bay, the paint, and the areas.

**Architecture:** `facetsAtThePlaceOf` (`core/bay/bay-facet-place.ts`) says today which old facets lie at the place of a new facet, and the paint uses it. A new pure function in `core/bay/` rewrites the facet names in `project.finishRegions` with the same function. The handlers of `floor/set-bay-type` and `floor/set-bay` store its result in the same command.

**Design:** `docs/knowledge/decisions/ADR-0306-paint-keeps-its-place-on-a-bay-when-the-bay-type-changes.md`, decision 9. Read it first, with decisions 2, 3, and 8.

## Global Constraints

- No schema change, no new command, no new command field, no change in `editor/`, `engine/`, or `bridge/`. No sweep, sample, or count changes.
- Another branch is moved onto this one. Keep the change local: do not move or rename existing functions of `core/bay/bay-facet-paint.ts` or `bay-command-handlers.ts`.
- `core/` imports no React and no Three.js. ESLint: 40-line functions, 300-line files, 3 parameters, no magic numbers other than -1, 0, 1, 2, and 100.
- A line that the RED tests do not run does not change in the `fix:` commit. A tidying of such lines goes into the `refactor:` commit.
- Lane rules: `git commit --no-verify` after eslint, prettier, typecheck, and commitlint; no trailers; no `git stash`; node v22 first on PATH; scoped test runs through `heavy.sh`. No em-dashes, US spelling.

## Facts checked against the code (2026-12-29)

- A finish region names a wall side in five places: `spans` and `except` of a run (`band`, `ceiling-band`), `wallId` of an `outline`, the ends of the lines of a `ceiling-side`, and the corners of a `ceiling-outline`. A facet is there as `facetWallId(bayId, n)`. No bay command reads `finishRegions` today.
- `setBayTypeHandler` moves the paint with `paintAfterReshape`. `setBayHandler` does not move paint: it stays under its facet number, and `reshapeBay` removes the paint past the new count. `floor/move-bay` never changes the count.
- Undo and redo restore replaced slices, and the dispatcher rolls a refused command back. So assigning `state.finishRegions` is enough. Leave the slice alone when nothing changed: `finish-regions-beside-other-commands.test.ts` expects the same list object, and a project without areas must not get the key.
- The editor can show a name with no facet: a run on a wall that is not in the scope gives the problem `wall-not-in-scope`, the list says "not drawn", and the user can choose another wall. A run with no spans at all gives no problem and is shown by nothing, so a command must not leave one. This is why the last name of a part is kept on a facet number that the bay does not have.
- A list of chosen walls can hold several stretches of one side of one wall: `spansOnFace` takes all of them, and the inspector shows the ends of each.
- When the count does not change, `facetsAtThePlaceOf` and the facet number both give each facet itself. Only the condition on equal counts then keeps a name that has no facet.
- A part has no id. The editor addresses it by its index, so the number and the order of the parts must stay.
- `bandPieces` and `outlinePieces` clip to the visible stretches of the face, so typed ends need no change on a shorter facet.
- After a type change a bay has 3 or 5 facets; before it, 3 to 9. The changes used below are applied by the existing paint tests.

## Which facet takes what

Source facets of the new facets on a type change (from the paint plan); `a|b` means `a` first, `b` when `a` is not named:

| Old count | New count 3 | New count 5      |
| --------- | ----------- | ---------------- |
| 3         | 0, 1, 2     | 0, 1, 1, 1, 2    |
| 4         | 0, 1\|2, 3  | 0, 1, 1\|2, 2, 3 |
| 5         | 0, 2, 4     | 0, 1, 2, 3, 4    |
| 6         | 0, 2\|3, 5  | 0, 1, 2\|3, 4, 5 |

On a change of `segments`, new facet `n` takes old facet `n`, and a facet past the old count takes none.

## Decisions taken

1. **A facet that spreads** is listed once for each new facet, at the place in the list where the old one stood.
2. **Facets that fall together** are listed once. Where a middle falls between two facets, the nearer one gives its stretches, and the farther one only when the list does not name that side of the nearer one. Each side of a facet is read apart. "Once" is about the old facet that is taken, not about its stretches: every stretch of that side of the facet goes along, in the order of the list.
3. **Typed ends** (`from`, `to`) are copied as they are, also onto each facet of a spread. A bow made from a box bay and changed back then has the same stretch again.
4. **Walls left out** (`except`): a new facet is left out when all old facets at its place were, and there is one at least. A list that becomes empty loses its key, as the editor writes it.
5. **An outline or a ceiling point** goes to the middle one of the new facets that take its facet; of two middle ones, to the one nearer the start of the host wall.
6. **No place left:** the facet leaves the list. A list of chosen walls that would be empty keeps its first entry, on facet number `now`, the first one that the bay does not have. An outline or a ceiling point goes there too. An entry on such a number has no place at the next change of the count either and goes to the new `now`, so it never lands on a real facet by itself.
7. **Unchanged:** `side`, distances, heights, the paint entry, id, name, scope, extensions, and place of the region, and the number, order, and kinds of parts. A region that names no facet of the bay stays the same object.
8. **Two bays with one id:** no area changes (`isIdOfTwoBays`).
9. **The same count before and after:** no area changes, also not one that names a facet number the bay does not have. Without this rule such a name would leave a list that also names another wall.

## Other edits, looked at

| Edit                                            | Paint                | Areas                                           | Action                                                                         |
| ----------------------------------------------- | -------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------ |
| Deleting the bay, its host wall                 | removed              | kept on the deleted facet, shown as "not drawn" | none: ADR-0326 decision 5 keeps the names of a deleted wall. Named difference. |
| Moving the bay along its wall, turning the wall | stays by facet       | the same                                        | none                                                                           |
| `side` of the bay in `floor/set-bay`            | stays by facet       | the same                                        | none                                                                           |
| Moving a bay to another wall, mirroring         | no such command      | no such command                                 | none                                                                           |
| Copying and pasting a wall with its bay         | new bay id, no paint | new bay id, not in "Chosen walls"               | none                                                                           |
| Removing the story                              | wall entries stay    | exterior and room regions of the story go       | none: a rule of the region, not of the facet                                   |

---

### Cycle 1: The walls that an area lists follow the facets of a bay

- **Test files:** new `core/commands/handlers/set-bay-type-moves-finish-areas.test.ts` and `core/commands/handlers/set-bay-segments-with-finish-areas.test.ts`. A shared builder may go into new `core/commands/testing/bay-area-fixture.ts`.
- **Implementer may touch:** new `core/bay/bay-facet-areas.ts`; `core/bay/bay-facet-place.ts` (add); `core/bay/bay-facet-paint.ts` (only the word `export` on `facetCounts` and `isIdOfTwoBays`); `core/commands/handlers/bay-command-handlers.ts`.
- **Public signatures for the tests** (all exist; the tests go through the dispatcher only):

  ```ts
  // core/commands/handlers/bay-commands.ts
  setBayType(floorId: string, bayId: string, type: string) // 'canted-bay' | 'box-bay' | 'bow-window'
  setBay(floorId: string, bayId: string, changes: BayChanges) // { segments: 3 }
  // core/commands/handlers/bay-commands-test-support.ts
  projectWithBays({ ground, upper }): Project; bayDispatcher(project); GROUND_FLOOR_ID; refusalOf
  // core/bay/bay-test-support.ts
  sampleBay(overrides); sampleBoxBay(overrides); sampleBowBay(overrides) // 3, 3, and `segments` (5) facets, id 'bay-1'
  // core/scene/bay-node-id.ts
  facetWallId(bayId: string, index: number): string
  // core/model/finish-regions.ts: FinishRegion, FinishRegionPart, FaceRun, FaceSpan, WallFaceId
  // core/commands/testing/finish-region-fixture.ts: exteriorScope(floorId), regionKey(id)
  ```

- **RED cases, type change** (one area outside the story, one band, faces on side `right` unless said; each checks the stored `project.finishRegions`):
  1. Box to bow: spans on `south`, 0, 1, 2 become `south`, 0, 1, 2, 3, 4 in that order. A span on 1 alone becomes 1, 2, 3.
  2. Bow of 5 to box: spans on 0 to 4 become 0, 1, 2. Spans on 1, 2, 3 become 1, once. A span on 4 becomes 2.
  3. Bow of 6 to box: spans on 2 and 3 with different ends give one span on 1 with the ends of 2. A span on 3 alone gives 1 with its own ends. The left side of 2 and the right side of 3 give both sides of 1.
  4. Typed ends `from: { from: 'start', mm: 100 }`, `to: { from: 'end', mm: 200 }` on facet 1 of a box bay stand on 1, 2, and 3 of the bow. After a change back to a box bay the list is as it was first. Two stretches on the same side of facet 1 of a box bay (0 to 300 from the start, and 300 from the end to the end) stand on the bow as the first stretch on 1, 2, 3 and then the second on 1, 2, 3. After a change back to a box bay both are on facet 1 as they were. Bow of 6 to box: two stretches on 2 and one on 3 give the two of 2 on facet 1.
  5. Run `all`: box to bow, `except` 1 becomes 1, 2, 3. Bow of 5 to box, `except` 1 becomes `{ kind: 'all' }` with no `except` key. Bow of 6 to box, `except` 2 alone becomes `{ kind: 'all' }`, and `except` 2 and 3 becomes 1. An `except` that also holds `south` keeps it.
  6. No place: bow of 5 to box, a span on 1 beside `south` leaves `south` alone. Spans on 1 (with typed ends) and 3 alone leave one span, on facet 3, with the ends of the first. A change back to a bow puts it on facet 5.
  7. A `ceiling-band` in the scope of a room (`roomScope('record')`) moves its run in the same way.
  8. Beside it: with bays `b1` and `b10`, only the names of `b1` change. Id, name, scope, extensions, heights, order of regions and parts, and the paint entry of the region stay. A region that names no facet of the bay is the same object as before.
  9. Nothing to do: canted to box keeps the same list object, for an area with spans on 0, 1, 2 and for one with spans on `south` and on facet 3, which the bay does not have. So does a type change when no region names the bay. A project without `finishRegions` has no such key after the change.
  10. One undo step: with paint on every facet and an area on 1, 2, 3, a change of a bow to a box bay, then undo, gives a project equal to the copy from before, and `canUndo()` is false. Redo gives the changed project.
  11. A refused change (`sampleBowBay({ width: 1500, depth: 740 })` to `canted-bay`, rule `bay/front`) leaves the areas as they were.
  12. Two bays with the id `bay-1` on the ground floor (see `set-bay-type-of-two-bays-with-one-id.test.ts`): the list is the same object.
- **RED cases, `segments`:**
  1. 5 to 3: spans on 0 to 4 become 0, 1, 2; `except` 1 and 4 becomes 1. Undo brings both back.
  2. 3 to 5: spans on 0, 1, 2 and an `except` of 2 stay as they are, so the list is the same or equal.
  3. 5 to 3: a span on 4 alone goes to facet 3. Then 3 to 5: it goes to facet 5.
  4. A change of `width` alone keeps the same list object, also for an area with spans on `south` and on facet 5 of a bow of five.
- **Sweeps and fixtures:** none. The existing paint and command tests stay green without an edit.
- **GREEN approach:**

  ```ts
  // bay-facet-place.ts
  /** The old facets that a facet of the new shape takes, the preferred one first. */
  export type FacetPlaces = (facet: number, counts: FacetCounts) => number[]

  /** The old facet with the same number, or none for a facet that the bay gained. */
  export function facetsWithTheNumberOf(facet: number, { was }: FacetCounts): number[] {
    return facet < was ? [facet] : []
  }

  // bay-facet-areas.ts
  type AreasOfProject = Readonly<Pick<Project, 'floors' | 'finishRegions'>>

  /**
   * The finish regions of the project after `before`, a bay of it, takes the shape of `after`
   * (ADR-0306). The same list when no region changes.
   */
  export function finishRegionsAfterReshape(
    { floors, finishRegions }: AreasOfProject,
    { before, after }: Readonly<Record<'before' | 'after', Bay>>,
    placesOf: FacetPlaces,
  ): Project['finishRegions']
  ```

  Return early when there is no list, when the counts are equal, or when the id is of two bays. The condition on equal counts is needed for the result and is not only a shortcut (decision 9). One helper serves both lists of a run. For each new facet and side it asks which old facet stands for it, and puts the new names where the old one stood:
  - chosen walls: `placesOf(n).find(isListed)`. Go through the entries of the list and not through a map by facet: each entry whose facet stands for `n` gives a copy on `n`, so two stretches of one side both go along.
  - walls left out: `placesOf(n).every(isListed) ? placesOf(n)[0] : undefined`. This also gives nothing for a gained facet, whose places are empty.

  An entry of another wall passes as the same object. Compare after the mapping, or look first whether a run names the bay, so that a region without a facet stays the same object. In the handlers, one small function assigns the slice only when the list is another object. Call it in the closure of `setBayTypeHandler` beside the paint, with `facetsAtThePlaceOf`, and in that of `setBayHandler`, with `facetsWithTheNumberOf`. The slide back on the wall that follows changes no count.

- **Checks:** the two new files, `core/commands/handlers/set-bay*`, `set-and-move-bay`, `two-bays-with-one-id`, `finish-regions-beside-other-commands`, `core/bay/*paint*`, `core/bay/bay-facet-place`; typecheck; eslint and prettier on the changed files.
- **Commits:** `test: expect the walls of a finish area to follow the facets of a changed bay`, then `fix: move the walls that a finish area lists with the facets of a bay`.
- [ ] RED, GREEN, BLUE

### Cycle 2: Shapes on a wall and points on a ceiling follow the facets of a bay

- **Test file:** new `core/commands/handlers/bay-shape-change-moves-area-outlines.test.ts`.
- **Implementer may touch:** `core/bay/bay-facet-areas.ts` only.
- **Public signatures for the tests:** those of cycle 1. `FinishRegionPart` of the kinds `outline` (`wallId`, `side`, `corners`), `ceiling-side` (`lines` of `from` and `to`), and `ceiling-outline` (`corners`); a ceiling point is `{ wallId, side, along, inMm? }`.
- **RED cases:**
  1. An outline, by type change: box to bow, 1 goes to 2. Bow of 5 to box: 2 goes to 1, 4 to 2. Bow of 6 to box: 3 goes to 1. Bow of 4 to `bow-window` (5 facets): 1 stays 1, the nearer of its two facets. `side` and `corners` stay as they were.
  2. An outline with no place: bow of 5 to box, 1 goes to facet 3, and a change back to a bow puts it on facet 5. The part is still there, at its index between two other parts.
  3. `segments`: 5 to 3, an outline on 4 goes to facet 3; 3 to 5, one on 2 stays on 2.
  4. A `ceiling-outline` with corners on `south`, facet 0, and facet 1 of a box bay: after the change to a bow they are on `south`, 0, and 2, each with its `along` and `inMm`.
  5. A `ceiling-side` with a line from facet 2 to facet 1 of a box bay: from 4 to 2 on the bow.
  6. Bow of 5 to box with a ceiling corner on facet 1: only that corner goes to facet 3.
  7. An outline on `south` or on a facet of another bay keeps the same region object.
  8. Undo after case 1 (box to bow) and after case 2 gives the project from before.
- **Sweeps and fixtures:** none.
- **GREEN approach:** one function gives the wall id for a single name: collect the new facets whose `placesOf` holds the old facet and take the one at `Math.floor((count - 1) / 2)`, or facet `now` when there is none. Apply it to the outline and to each ceiling point. Branch on `part.kind`, so that a new kind of part does not pass the type check unread.
- **Checks:** the new file and the two of cycle 1, typecheck, eslint and prettier on the changed files.
- **Commits:** `test: expect the shapes and ceiling points of a finish area to follow the facets of a changed bay`, then `fix: move the shapes and ceiling points of a finish area with the facets of a bay`.
- [ ] RED, GREEN, BLUE

## After the cycles

No pictures and no browser journey. No fixture of a picture changes the shape of a bay that an area names.

Left out on purpose: the message under the Type field counts lost paint and not areas, and changing the number of facets still keeps windows, paint, and areas by number (ADR-0306, known limits).
