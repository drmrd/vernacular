# Keep Paint on Its Bay Facet Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review` with `pnpm green:proof --commit HEAD` in the background, then `/refactor` or an empty marker commit.

**Goal:** When the type of a bay changes, the paint of the end facets stays on the end facets and the paint of the front stays on the front. Paint with no facet left is removed and the inspector says so. One undo step brings back the type and the paint (issue #1730).

**Architecture:** One pure function in `core/bay/` says which old facets lie at the place of a new facet. A second one gives the paint map after a bay takes a new shape, and the handler of `floor/set-bay-type` stores its result in the same command. A third counts the facets that lose paint; the bay inspector reads it before it sends the command and shows the count as a status hint under the Type field.

**Tech Stack:** TypeScript, Vitest, React, Testing Library, Storybook (one new story).

**Design:** `docs/knowledge/decisions/ADR-0306-paint-keeps-its-place-on-a-bay-when-the-bay-type-changes.md`. Read it first; "decision N" below means its numbered decisions.

## Global Constraints

- Paint and the type change command only. Another branch (#1725) edits bay geometry at the same time. Do not touch `core/bay/bay-facets.ts`, `core/bay/bow-arc.ts`, `core/bay/bay-face-measures.ts`, `core/bay/bay-from-face-measure.ts`, `core/bay/convert-bay-type.ts`, `core/model/bay.ts`, `editor/elements/bay/bay-size-fields.tsx`, or `editor/elements/bay/bay-side-lock.tsx`.
- No schema change, no new command, and no new field on a command. `core/model/known-keys.json` and `schema/` stay as they are, so there is no command sample or revision to add.
- `floor/set-bay` with a new `segments` keeps its present rule (ADR-0306, known limits). `core/commands/handlers/set-bay-segments-with-facet-paint.test.ts` stays green without an edit.
- `core/` imports no React and no Three.js. The facet number in every signature is the stored one: 0 is nearest the start of the host wall.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers other than -1, 0, 1, 2, and 100. `BayInspectorBody` in `bay-inspector.tsx` is at 40 lines now, so new inspector logic goes into a hook file and the body must not grow.
- No em-dashes in new text; US spelling; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no trailers. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Lane rules: commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand; never run `git stash`; node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`).
- `refactor:` commits never edit test bodies. A test fix from review lands as `test:`.

## Facts checked against the code (2026-12-24)

- The issue is right. `setBayTypeHandler` calls `reshapeBay`, which removes the paint keys of facets past the new count (`isPaintOfLostFacet`) and leaves the others under their old number. Nothing reports the removal.
- A paint key of a facet is `wall-face:bay:<bay id>:facet:<n>:<side>`, with an optional `:<region>` at the end. No code writes a region today, but the key format allows one.
- `convertedToBayType` gives a bow 5 facets and drops `segments` for the other types. So the counts that a type change can meet are 3 to 9 before, and 3 or 5 after. All of these changes were run on `sampleBowBay` with 3 to 9 `segments` to `box-bay`, `canted-bay`, and `bow-window`, and on `sampleBay()` and `sampleBoxBay()` to `bow-window`; every one was applied (`unchanged` for a bow of 5 to `bow-window`).
- `sampleBowBay({ width: 1500, depth: 740 })` to `canted-bay` is refused with `BAY_MESSAGES.frontTooShort`.
- Undo and redo restore replaced slices of the document (ADR-0282), so a handler that assigns `state.paint` needs nothing more for undo.
- `setBayType` is dispatched from one place, `BayInspectorBody`. The select shows a refused change through `usePressRefusal`.
- `Field` has `hint` and `hintRole`. With `hintRole="status"` the hint is announced when it appears and describes the control. An absent hint renders nothing, so the inspector pictures and the tests that call `getByRole('status')` for the side lock do not change.
- `useMessageOfOneChange` in `use-bay-side-lock.ts` holds a message until the next change of the bay. The new message needs the same behavior.

## The places, worked out

Source facet for each new facet. `a|b` means the middle falls between two facets: `a` first, `b` when `a` is bare.

| Old count | New count 3 | New count 5            |
| --------- | ----------- | ---------------------- |
| 3         | 0, 1, 2     | 0, 1, 1, 1, 2          |
| 4         | 0, 1\|2, 3  | 0, 1, 1\|2, 2, 3       |
| 5         | 0, 2, 4     | 0, 1, 2, 3, 4          |
| 6         | 0, 2\|3, 5  | 0, 1, 2\|3, 4, 5       |
| 7         | 0, 3, 6     | 0, 1, 3, 5, 6          |
| 8         | 0, 3\|4, 7  | 0, 1\|2, 3\|4, 5\|6, 7 |
| 9         | 0, 4, 8     | 0, 2, 4, 6, 8          |

With `was` and `now` as the counts and `j` from 1 to `now - 2`, the middle of front facet `j` lies at `m = (2j - 1)(was - 2) / (2(now - 2))` front facets from the start of the old front. A whole `m` is a tie between facets `m` and `m + 1`; any other `m` lies in facet `floor(m) + 1`. Test the tie on the whole-number numerator and denominator (`%`), not on the quotient.

## Review Focus

1. A treatment object moves whole, and entries of other bays and drawn walls keep their keys. A bay with the id `b1` must not take the paint of `b10`, and facet 1 must not match a key of facet 10.
2. The inspector reads the count before it sends the command, because the project it was given may be the live document.
3. The command and the message use the same function for the new paint.
4. The handler still refuses in the same order and with the same rules (`floor/missing`, `bay/not-on-floor`, `bay/front`), and a refused change leaves the paint as it was.

---

## Part A: the paint moves with the type (core)

### Task 1: Which old facets lie at the place of a new facet

- **Behavior:** `facetsAtThePlaceOf(facet, counts)` gives the numbers of the old facets at the place of one new facet, the preferred one first. It gives one number, or two when the middle falls between two old facets (decisions 1 to 3).
- **Test file:** new `core/bay/bay-facet-place.test.ts`.
- **Implementer may touch:** new `core/bay/bay-facet-place.ts`.
- **Public signatures:**

  ```ts
  /** How many facets a bay has before and after a change of its shape. Each is 3 or more. */
  export interface FacetCounts {
    readonly was: number
    readonly now: number
  }

  /** The old facets at the place of facet `facet` of the new shape, the preferred one first. */
  export function facetsAtThePlaceOf(facet: number, counts: FacetCounts): number[]
  ```

- **RED cases:** `it.each` over the rows of the table above, both columns, with the result for every new facet in order (for example 6 to 3 gives `[[0], [2, 3], [5]]`, 3 to 5 gives `[[0], [1], [1], [1], [2]]`, 8 to 5 gives `[[0], [1, 2], [3, 4], [5, 6], [7]]`). A second case: for every count from 3 to 9 the same count gives `[n]` for facet `n`.
- **Sweeps and fixtures (RED step):** none.
- **GREEN approach:** the formula above. The first and the last facet return early.
- **Commits:** `test: find the old facets at the place of a facet when a bay changes its count` / `feat: find the old facets at the place of a facet when a bay changes its count`
- [ ] RED, GREEN, BLUE

### Task 2: A type change moves the paint to the same place

- **Behavior:** `floor/set-bay-type` gives each face of each new facet the treatment of the same face of the old facet at its place, and removes the rest of the bay's facet paint (decisions 2 to 4 and 7).
- **Test files:** new `core/commands/handlers/set-bay-type-moves-facet-paint.test.ts`; new test support `core/bay/bay-facet-paint-test-support.ts`.
- **Implementer may touch:** `core/bay/bay-facet-paint.ts`, `core/commands/handlers/bay-command-handlers.ts`.
- **Public signatures:** the command is unchanged: `setBayType(floorId: string, bayId: string, type: string)`. Test helpers that exist: `projectWithBays`, `bayDispatcher`, `GROUND_FLOOR_ID` in `bay-commands-test-support.ts`; `sampleBay`, `sampleBoxBay`, `sampleBowBay` in `core/bay/bay-test-support.ts`. The new test support, which Tasks 4 to 6 use too:

  ```ts
  export type FacetFaces = Partial<Record<'left' | 'right', SurfaceTreatment>>
  export const SAGE: SurfaceTreatment // solidTreatment(colorFromHex('#9aa583'), 'satin')
  export const CREAM: SurfaceTreatment // solidTreatment(colorFromHex('#efe6cf'), 'satin')
  export const BRICK: SurfaceTreatment // solidTreatment(colorFromHex('#8a4b3a'), 'satin')
  /** The same treatment on both faces of a facet. Import it; do not define it again in a test. */
  export const both: (treatment: SurfaceTreatment) => FacetFaces
  /** Paint entries of a bay: the faces of facet n stand at place n, and `undefined` is a bare facet. */
  export function facetPaint(
    bayId: string,
    facets: readonly (FacetFaces | undefined)[],
  ): Record<string, SurfaceTreatment>
  ```

  Build the keys with `surfaceKey({ kind: 'wall-face', wallId: facetWallId(bayId, n), side })`. The new signature that the implementer adds and Task 5 reads:

  ```ts
  type PaintedProject = Readonly<Pick<Project, 'floors' | 'paint'>>
  /** The paint of the project after `before`, a bay of it, takes the shape of `after`. */
  export function paintAfterReshape(
    project: PaintedProject,
    before: Bay,
    after: Bay,
  ): Project['paint']
  ```

- **RED cases** (each compares the whole paint map with `toEqual`):
  1. The issue: a bow of 5 with SAGE on facet 0, CREAM on 2, BRICK on 4, both faces, to `box-bay`: facets 0, 1, 2 hold SAGE, CREAM, BRICK. The same to `canted-bay`, and with `side: 'negative'`.
  2. The same bow with SAGE on facet 1 and BRICK on facet 3 as well: both are gone.
  3. A canted bay with SAGE, CREAM, BRICK to `bow-window`: facets 0 to 4 hold SAGE, CREAM, CREAM, CREAM, BRICK.
  4. A bow of 6 to `box-bay` with SAGE on facet 2 and CREAM on facet 3: the front holds SAGE. With facet 2 bare it holds CREAM. With facet 2 painted on the left face only and facet 3 on both, the front holds SAGE left and CREAM right.
  5. A `pattern` and a `tiled-image` treatment on the last facet arrive with every field.
  6. A key with a region (`surfaceKey({ kind: 'wall-face', wallId, side: 'left', region: 'dado' })`) on facet 4 arrives on facet 2 with its region.
  7. The bays `b1` (converted) and `b10` (positioned clear of it, as in `remove-a-bay-with-its-facet-paint.test.ts`), and the drawn wall `south`: the paint of `b10` and of the wall does not change.
  8. A canted bay to `box-bay`: `project.paint` is the same object as before.
  9. A project with no paint has none after the change.
- **Sweeps and fixtures (RED step):** `core/commands/handlers/set-bay-type-with-facet-paint.test.ts` paints every facet with one treatment and stays green as it is. No command, kind, or registry is added, so no sweep changes.
- **GREEN approach:** `paintAfterReshape` returns `project.paint` itself when the counts are equal or the paint is absent. Otherwise it splits the entries by the key prefix `wall-face:<facet wall id>:` of each old facet; what follows the prefix (side and region) names the face. For each new facet and each face it takes the first of `facetsAtThePlaceOf` that has an entry. Entries of the bay's old facets that nobody takes are left out, and an empty result is `undefined`, as `withoutPaintKeys` does. The handler assigns the result to `state.paint` only when it differs. It must read the paint before `reshapeBay` removes keys past the new count, and it must not run before the floor and the bay are known to exist. One way is to do it inside the reshape callback, which gets the stored bay: `paintAfterReshape(state, bay, converted)`. The dispatcher takes the assignment back when a rule refuses the change after it. `reshapeBay` keeps its own removal step for `floor/set-bay`.
- **Commits:** `test: keep the paint of a bay at its place when the bay type changes` / `fix: keep the paint of a bay at its place when the bay type changes`
- [ ] RED, GREEN, BLUE

### Task 3 (pin): One undo step brings back the type and the paint

- **Behavior:** after a type change that moves and removes paint, one `undo()` gives a project equal to the one before, and one `redo()` gives the changed one again (issue, third point).
- **Test file:** `core/commands/handlers/set-bay-type-moves-facet-paint.test.ts` (a new `describe`).
- **Implementer may touch:** nothing. A pin passes at once.
- **Public signatures:** `Dispatcher.undo()`, `Dispatcher.redo()`, `Dispatcher.canUndo()`.
- **Cases:** a bow of 5 with a different treatment on each of SAGE, CREAM, BRICK, SAGE, CREAM to `box-bay`; compare `structuredClone` copies of the project before and after. After one undo `canUndo()` is `false`. A refused change (`sampleBowBay({ width: 1500, depth: 740 })` with the same paint to `canted-bay`) leaves the project equal to its copy.
- **Sweeps and fixtures:** none.
- **Commit:** `test: pin that one undo brings back the type and the paint of a bay`
- [ ] Pin

### Task 4: Two bays with one id keep their paint

- **Behavior:** when another bay of the project, on any floor, has the id of the converted bay, no paint moves, and an entry goes only when neither bay has the facet (decision 8).
- **Test file:** new `core/commands/handlers/set-bay-type-of-two-bays-with-one-id.test.ts`.
- **Implementer may touch:** `core/bay/bay-facet-paint.ts`.
- **Public signatures:** as in Task 2. `core/commands/handlers/two-bays-with-one-id.test.ts` shows how to build such a project (a second wall `north`, and the second bay on it at position 2000).
- **RED cases:** two bows of 5 with the id `bay-1`, paint SAGE, CREAM, BRICK, CREAM, SAGE; the first becomes `box-bay`; the paint map equals the one before. A bow of 5 and a canted bay with one id and the same paint: the entries of facets 0 to 2 stay under their own numbers and those of 3 and 4 are gone. The second bay on the upper floor: the paint map equals the one before.
- **Sweeps and fixtures (RED step):** none.
- **GREEN approach:** in `paintAfterReshape`, count the bays with the id over `project.floors`. With more than one, return `project.paint` itself. The removal step of `reshapeBay` (`isPaintOfLostFacet`) already keeps an entry while either bay has the facet. Give the check a name of its own, because Task 5 asks the same question.
- **Commits:** `test: leave the paint of two bays with one id where it is when a type changes` / `fix: leave the paint of two bays with one id where it is when a type changes`
- [ ] RED, GREEN, BLUE

## Part B: the user is told

### Task 5: How many facets lose their paint

- **Behavior:** `facetsLosingPaint(project, bay, typeId)` gives the number of facets with paint that the same part of the bay no longer shows after the bay takes the type (decision 6). It changes nothing.
- **Test file:** new `core/bay/facets-losing-paint.test.ts`.
- **Implementer may touch:** `core/bay/bay-facet-paint.ts`, `core/index.ts` (one export line beside the other `./bay/` exports).
- **Public signatures:**

  ```ts
  /**
   * How many facets of a bay of the project have paint that the same part of the bay, its start end,
   * its front, or its other end, no longer shows once the bay takes the type.
   */
  export function facetsLosingPaint(project: PaintedProject, bay: Bay, typeId: string): number
  ```

- **RED cases** (paint through `facetPaint`, projects through `projectWithBays`):
  - A bow of 5 to `box-bay`: all SAGE gives 0; CREAM, CREAM, SAGE, CREAM, CREAM gives 2; a bare middle with SAGE on facets 1 and 3 gives 2; the first, middle, and last painted alone gives 0; facet 1 painted on both faces and the rest bare gives 1.
  - Face by face: SAGE on the left of facet 1 and on the right of facet 2 only gives 1.
  - Two equal treatments that are separate objects count as the same paint (`structuredClone(SAGE)` on facets 1 and 3 beside SAGE on facet 2 gives 0).
  - A bow of 6 with SAGE on facet 2 and CREAM on facet 3 gives 1.
  - A canted bay with three treatments gives 0 to `bow-window` and to `box-bay`.
  - A project with no paint gives 0, and so does paint on another bay.
  - Two bows of 5 with one id, and SAGE, CREAM, BRICK, CREAM, SAGE: 0 (decision 8).
  - The project equals a copy taken before the call.
- **Sweeps and fixtures (RED step):** none. If a test lists the exports of `core/index.ts`, extend it (grep `Object.keys(core)` first; none was found on 2026-12-24).
- **GREEN approach:** 0 when another bay has the id. Otherwise `const after = convertedToBayType(bay, typeId)`, then `paintAfterReshape(project, bay, after)`. For each old facet, each entry counts as kept when a new facet of the same part has the same face with equal content (`sameContentAtEveryDepth` in `core/commands/same-content.ts`, which imports nothing). A facet with an entry that is not kept counts once.
- **Commits:** `test: count the facets that lose their paint when a bay type changes` / `feat: count the facets that lose their paint when a bay type changes`
- [ ] RED, GREEN, BLUE

### Task 6: The Type field says how many facets lost their paint

- **Behavior:** a type choice that removes paint shows a hint with the `status` role under the Type field, and the hint describes the select (decision 5).
- **Test file:** new `editor/elements/bay/bay-inspector-type-paint-message.test.tsx`.
- **Implementer may touch:** `editor/elements/bay/bay-inspector.tsx`; new `editor/elements/bay/use-bay-type-change.ts`; new `editor/elements/bay/use-message-of-one-change.ts`; `editor/elements/bay/use-bay-side-lock.ts` (only to take `useMessageOfOneChange` out and import it).
- **Public signatures:** none new for the test, which works through the inspector. Render with `renderElementInspector(bayEditor, { project, element: BAY_REF, activeFloorId: HOUSE_FLOOR_ID })`, where `project` is `{ ...houseProject(houseFloor([bay])), paint: facetPaint('bay-1', ...) }` and `bay` is `sampleBowBay({ side: 'negative' })`. The select is `screen.getByLabelText('Type')`; its options are `Canted bay`, `Box bay`, `Bow window`. The texts, exactly:
  - `The paint of 1 facet was removed because the bay has fewer facets now.`
  - `The paint of 2 facets was removed because the bay has fewer facets now.`
- **RED cases:** a bow with SAGE on facet 1 only, to `Box bay`, shows the first text; with SAGE on 1, CREAM on 2, BRICK on 3 it shows the second. The element with the text has the `status` role, and the Type select has it as its accessible description (`toHaveAccessibleDescription`). The same bow to `Canted bay` shows it too; look it up by text there, because the side lock has a `status` element of its own. The stored paint of the session holds CREAM on facet 1.
- **Sweeps and fixtures (RED step):** none. The hint is absent until there is something to say, so the four existing `getByRole('status')` calls in `editor/elements/bay/` still find one element.
- **GREEN approach:**

  ```ts
  // use-message-of-one-change.ts: moved from use-bay-side-lock.ts, with the bay and the face as a list
  export function useMessageOfOneChange(records: readonly unknown[]): {
    message: string
    say: (message: string) => void
  }

  // use-bay-type-change.ts
  export function useBayTypeChange(
    { node, project }: { node: BaySceneNode; project: Readonly<Project> },
    press: PressRefusal['press'],
  ): { notice: string; choose: (type: string) => void }
  ```

  `choose` reads `facetsLosingPaint(project, bay, type)` first, then presses `setBayType` with an `onApplied` that says the text when the count is above 0. `BayTypeField` passes the notice to `Field` as `hint` with `hintRole="status"`. The side lock passes `[bay, face]` and the type field passes `[bay]`. `BayInspectorBody` takes `project` in place of `units` and must stay within 40 lines. `BayTypeField` stays in `bay-inspector.tsx`, so no new component needs a story of its own.

- **Commits:** `test: say how many facets of a bay lost their paint in a type change` / `feat: say how many facets of a bay lost their paint in a type change`
- [ ] RED, GREEN, BLUE

### Task 7 (pin): The message stands for one change

- **Behavior:** the hint goes at the next change of the bay, undo included, and does not appear when nothing is lost or the change is refused.
- **Test file:** `editor/elements/bay/bay-inspector-type-paint-message.test.tsx` (a new `describe`).
- **Implementer may touch:** nothing. If a case fails, stop: the gap belongs to Task 6.
- **Public signatures:** `enter(label, entry)` and `storedBay(session)` in `bay-inspector-test-support.tsx`; `session.undo()` inside `act`.
- **Cases:** after the message of Task 6, each of these removes it: `act(() => void session.undo())`, `enter('Depth', '500 mm')`, and the choice of `Bow window`. After the undo the stored type is `bow-window` and the paint equals the one before. A bow with SAGE on every facet to `Box bay` shows no text that starts with "The paint of". A bow 1500 wide and 740 deep with paint on facet 1, to `Canted bay`, shows `BAY_MESSAGES.frontTooShort` in the `alert` and no such text.
- **Sweeps and fixtures:** none.
- **Commit:** `test: pin that the message about removed bay paint stands for one change`
- [ ] Pin

---

## After the cycles (coordinator)

- [ ] Add the story `PaintRemovedByATypeChange` to `editor/elements/bay/bay-inspector.stories.tsx`. `sceneOf` does not fit: it gives the inspector a mock `dispatch` and fixed nodes, so a choice changes nothing. Build a live session in its place:

  ```tsx
  // `both`, `facetPaint`, SAGE, CREAM, and BRICK come from `core/bay/bay-facet-paint-test-support`.
  const BAY_REF = { kind: BAY_KIND_ID, id: 'bay-1' }
  const PAINTED_BOW_SESSION = createEditorSession({
    ...houseProject(houseFloor([sampleBowBay({ side: 'negative' })])),
    paint: facetPaint('bay-1', [undefined, both(SAGE), both(CREAM), both(BRICK)]),
  })
  const PAINTED_BOW = inspectorStoryScene(PAINTED_BOW_SESSION, BAY_REF, HOUSE_FLOOR_ID)
  ```

  Take `decorators` and `args` from `PAINTED_BOW` (`args` only satisfies the story type), and set `render`, which sends commands to the session and reads the nodes again after each change:

  ```tsx
  render: () => (
    <ElementInspectorScene
      editor={bayEditor}
      session={PAINTED_BOW_SESSION}
      element={BAY_REF}
      activeFloorId={HOUSE_FLOOR_ID}
    />
  )
  ```

  `ElementInspectorScene` is in `editor/elements/element-inspector-scene-test-support.tsx` and `bayEditor` in `./bay-editor`. The `play` function chooses `Box bay` with `userEvent.selectOptions`, expects the Type select to show `Box bay`, and expects the text for 2 facets. Run it with `pnpm exec vitest run --project storybook editor/elements/bay/bay-inspector.stories.tsx`. Commit as `test:`; it changes no component.

- [ ] Refresh the linux story baselines through `.github/workflows/refresh-story-baselines.yml` before the pull request opens. One new file is expected: `e2e/stories/__screenshots__/editor-elements-bayinspector--paint-removed-by-a-type-change-linux.png`. Look at it: the select shows `Box bay` and the hint is there. No existing story, scene, or live view picture may move: no harness fixture changes the type of a bay, and the hint takes no room while it is absent.
- [ ] No new browser journey. The Type field is an existing control, the tests of Tasks 6 and 7 run it on a live session, and picking a front facet to paint needs a press in the 3D pane.
- [ ] The specification and ADR-0280 already carry the rule (committed with this plan). Check them against the code if a review changes the wording or the counts.
- [ ] After a rebase over the branch for #1725, run the bay tests of both. The likely conflict is `use-bay-side-lock.ts`, where this plan only takes one hook out.
- [ ] File the follow-up issue for the facet count of a bow (first open question below).

## Open questions and their defaults

1. The Number of facets field of a bow has the same fault and also gives no message. Its facet windows stay by number, so paint and windows should move together. Default: leave it out of this work and file an issue.
2. A front that was painted on a box or canted bay covers all three middle facets of the new bow. Default: yes, so the front does not come back partly bare.
3. Paint that the front still shows is not reported as removed. Default: count only paint that the part no longer shows.
4. A tie on an even bow takes the facet nearer the start of the host wall, so it depends on the direction in which the wall was drawn. Default: accept; it matters only when the two middle facets differ.
