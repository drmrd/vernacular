# Keep the Focus and One Status Line in Finish Sections Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review`, then `/refactor` or an empty marker commit. The coordinator runs `pnpm green:proof`.

**Goal:** A keyboard user who takes a cladding off a wall, a bay facet, or a story stays in the Finish section, and each Finish section of a wall, a bay, and a room says what holds through one status line that never leaves the page.

**Architecture:** `useTakeOff` already hands the focus to the pressed option of "Applies to" in the room and the roof section. The wall and the bay section use it too, and it now moves the focus after the change is on screen. A new component `FinishStatus` is the one `role="status"` element of a section. The wall and the bay section place it between "Applies to" and the pickers, so the two "Applies to" switches are placed by the section and not by the controls.

**Tech Stack:** TypeScript, React 19 (`react-dom` `flushSync`), Vitest with Testing Library, Storybook.

**Design:** this document. The rule for the focus is default 22 of `docs/plans/2026-12-24-finish-interior-walls-gables-and-trim.md`: after a button that clears a finish and then leaves the inspector, the focus goes to the pressed option of "Applies to". There is no new decision record. ADR-0296 (cladding), ADR-0314 (room walls), and ADR-0326 (areas) hold as they are.

## Global Constraints

- Another branch still builds finish areas and changes `inside-finish-controls.tsx`, `outside-finish-controls.tsx`, `wall-finish-section.tsx`, `room-finish-section.tsx`, `finish-area*.tsx`, and the wall and room inspectors. Make only the changes named here. Reorder nothing, and rename nothing else.
- Another branch extends `useTakeOff` so that an inner group of options can take the focus. The hook keeps returning `{ sectionRef, takeOff }`, with `takeOff(clearFinish)`.
- ESLint limits: 40-line functions, 300-line files, 3 parameters. A `.tsx` file exports components and types only (`react-refresh/only-export-components`), so the functions that build the lines are in a `.ts` file.
- No em-dashes in new text; US spelling; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no trailers. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand. Never run `git stash`. Node v22 comes first on PATH.
- `refactor:` commits never edit test bodies. Stories and test support files land in the RED commit.
- A line that no RED test of the cycle runs belongs in the refactor commit, because the green proof blocks a `fix:` commit with such a line.
- Test runs stay scoped and go through `heavy.sh`.

## Facts this plan rests on (checked in the code and with a throwaway build, 2026-12-29)

1. In the wall section the buttons of S1 have no code for the focus, and `BayFinishSection` uses the same `OutsideFinishControls`. `RoomFinishSection` and `RoofFinishSection` use `useTakeOff`. `SameAsRoomButton` finds the first option of "Applies to" with a selector of its own.
2. `takeOff` looks for the pressed option before React has put the change on the page. That is right only while the pressed option stays the same. Two buttons change it: "Same as the room" under "This wall" (the option for all walls of the room is pressed afterwards), and "Remove this wall's cladding" when nothing is the active surface and no other wall of the story is clad (the section goes back to "This story"). A switch to `useTakeOff` as it is would give the focus to the option that is no longer pressed. `flushSync(clearFinish)` corrects both, and the 888 tests of the finish sections, the wall, room, and bay inspectors passed with it.
3. The lines of the inside controls are `<p key={line} role="status">`, one element for each text. The wall section also replaces `InsideFinishControls` by `OutsideFinishControls` when another face is chosen, so an element inside either of them leaves the page with that press. The status element must therefore be a child of the section, or of one component that both kinds of face share.
4. In the room section the line sits inside `OwnWallFaces`, which is on the page only for the walls and not for "An area".
5. An empty child of `.finish-section` still takes the gap of the flex column. `display: none` would remove the gap and the live region with it. `position: absolute` removes the gap and leaves the element available to a screen reader.
6. React leaves no text node in an element whose only child is an empty text, so `:empty` matches it.
7. The side "A" of the south wall of `storyProject()` runs along two rooms, so a press on "A" goes from the outside line to an inside line in one test.

## Review Focus

1. The status element is the same DOM node before and after a press on another "Wall face", on "This story", on "An area", and on "Surface" of a room.
2. The focus goes to the option that is pressed after the change, not to the one that was pressed before it.
3. Nothing in the picture moves while the status line is empty.
4. The live fields of a cladding still start anew after "Use the story's cladding" (`valuesKey`), because `onGiveUp` runs inside `takeOff`.

---

### Cycle 1: A button that takes a cladding off hands on the focus

- **Behavior:** after each of these buttons the focus is on the option of "Applies to" that is pressed after the change: "Use the story's cladding", "Remove this wall's cladding", "Remove this facet's cladding", "Remove the story's cladding", "Reset the walls to the story's cladding", and "Remove the walls' own cladding". "Apply to every story" stays on screen and keeps the focus, as now.
- **Kind:** red-green-blue. Standard.
- **Test files:** `editor/elements/wall/wall-inspector-take-off-focus.test.tsx` (new), `editor/elements/bay/bay-finish-section-take-off-focus.test.tsx` (new).
- **Public signatures:**

  ```ts
  // editor/plan/use-take-off.ts
  export const SCOPE_LABEL = 'Applies to'
  /** Runs what takes a finish off, and then moves the focus. */
  export type TakeOff = (clearFinish: () => void) => void // new
  export function useTakeOff(): {
    sectionRef: RefObject<HTMLElement | null>
    takeOff: TakeOff
  }

  // editor/plan/outside-finish-controls.tsx: one new required prop
  export interface OutsideFinishControlsProps {
    // ...as now
    takeOff: TakeOff
  }
  ```

  `WallFinishSection` and `BayFinishSection` keep their props.

- **RED cases.** Each test renders the inspector over a live session, focuses the button, presses Enter with `user.keyboard('{Enter}')`, and then expects three things: the button is gone, `pressedScope()` is the option of the last column, and `scopeOption(<that option>)` has the focus. The walls are those of `storyProject()` through `inspect('south', ...)`. "Story", "south", and "north" stand for `{ kind: 'story-exterior', floorId: HOUSE_FLOOR_ID }`, `exteriorRegionRef('south', 'right')`, and `exteriorRegionRef('north', 'right')`.

  | #   | Paint                   | Before the button                        | Button                                    | Pressed and focused after |
  | --- | ----------------------- | ---------------------------------------- | ----------------------------------------- | ------------------------- |
  | 1   | story, south            | nothing                                  | "Use the story's cladding"                | "This wall"               |
  | 2   | south                   | a press on "This wall", so it is active  | "Remove this wall's cladding"             | "This wall"               |
  | 3   | south                   | nothing; "This wall" is shown as pressed | "Remove this wall's cladding"             | "This story"              |
  | 4   | story                   | a press on "This story"                  | "Remove the story's cladding"             | "This story"              |
  | 5   | story, north            | a press on "This story"                  | "Reset the walls to the story's cladding" | "This story"              |
  | 6   | north                   | a press on "This story"                  | "Remove the walls' own cladding"          | "This story"              |
  | 7   | bay: story, right facet | `renderSelected(paint)`                  | "Use the story's cladding"                | "This facet"              |
  | 8   | bay: right facet        | `renderSelected(paint)`                  | "Remove this facet's cladding"            | "This facet"              |

  Case 3 is the one that a `takeOff` without `flushSync` fails. Add no test for "Same as the room": `wall-inspector-coverings-own.test.tsx` and `wall-inspector-coverings-two-rooms.test.tsx` already pin the focus after it, under both options.

- **Sweeps and fixtures in the same RED step:** `editor/plan/outside-finish-controls.test.tsx` gets `takeOff={(clearFinish) => clearFinish()}` where it renders the controls, and `editor/plan/outside-finish-controls.stories.tsx` gets `takeOff: fn()` in the args of its first story. Nothing else renders these controls directly.
- **Implementer may touch:** `editor/plan/use-take-off.ts`, `editor/plan/outside-finish-controls.tsx`, `editor/plan/story-cladding-actions.tsx`, `editor/plan/wall-finish-section.tsx`, `editor/elements/bay/bay-finish-section.tsx`. In the refactor commit also `editor/plan/inside-finish-controls.tsx`.
- **GREEN approach:**
  1. `takeOff` calls `flushSync(clearFinish)` from `react-dom` and then focuses, so that it finds the pressed option of the changed section. It runs only in a click handler, where `flushSync` is allowed.
  2. Both sections call `useTakeOff()`, put `sectionRef` on their `<section>`, and give `takeOff` to `OutsideFinishControls`. In `BayFinishSection` the hook comes before the early `return null`.
     - `WallFinishSection` has 40 lines now, which is the limit. Take the props in the body (`function WallFinishSection(props: WallFinishSectionProps) { const { wallId, outdoor, indoor, areas, ...controls } = props`), as `FaceCladding` does, and put `takeOff` into the `target` object that both kinds of controls get by spread. Do not write it as a prop of its own on `<OutsideFinishControls>`.
     - Extract no component in this commit. The RED tests of this cycle stay on "Outside", so no test of the cycle would run new lines for the inside branch.
  3. `FaceCladding` and `StoryCladdingActions` get `takeOff` and wrap the three handlers: `onClick={() => takeOff(giveUpOwnCladding)}` (which holds the dispatch and `onGiveUp`), `onClick={() => takeOff(() => dispatch(clearSurfacePaint(surface)))}`, and `onClick={() => takeOff(() => dispatch(resetWalls(ownCladdingRefs)))}`.
  4. The "Applies to" switch of the outside controls takes its label from `SCOPE_LABEL`, which the selector of the hook uses.
- **BLUE, whatever else the review finds:** `SameAsRoomButton` uses the helper. `InsideFinishControlsProps` gets `takeOff: TakeOff`, the wall section passes it already, through `target`, the button calls `takeOff(takeOwnFinishOff)`, and `APPLIES_TO_LABEL`, `FIRST_SCOPE_SELECTOR`, and the `MouseEvent` import go away in favor of `SCOPE_LABEL`. Its behavior stays the same, so it is a refactoring and stays out of the `fix:` commit. Run `wall-inspector-coverings-own`, `wall-inspector-coverings-two-rooms`, and the `wall-finish-section-indoor` tests after it.
- **Commits:** `test: expect the focus on the pressed option after a cladding is taken off`, `fix: keep the keyboard focus in the Finish section after a cladding is taken off`, then `refactor: hand on the focus after "Same as the room" with the shared helper`.
- [ ] RED, GREEN, BLUE

### Cycle 2: One status line stays in each Finish section

- **Behavior:** the Finish section of a wall, a bay, and a room holds exactly one line with `role="status"`. It stays on the page as long as the section does, and only its text changes. An empty line takes no visible room.
  - Wall and bay: the line is below "Applies to" and above the pickers. The inside lines are there today. The count of the walls with their own cladding moves up from beside its button to this place.
  - Room: the line stays where it is, between "For one wall, select the wall and choose This wall." and "Reset them", because "them" means the wall faces that the line counts.
- **Kind:** red-green-blue. Standard.
- **Test files:** `editor/plan/finish-section-status.test.tsx` (new), `editor/plan/finish-section.css.test.ts`.
- **Public signatures:**

  ```ts
  // editor/plan/finish-status.tsx (new)
  /** The status line of a Finish section. An empty text leaves the element on the page. */
  export function FinishStatus(props: { text: string }): ReactElement
  // <p role="status" className="finish-section__hint finish-section__status">

  // editor/plan/finish-status-lines.ts (new)
  export interface SideOnScreen {
    face: Pick<DrawnIndoorFace, 'wallId' | 'side'>
    /** The stretches of the side toward rooms. */
    stretches: readonly DrawnIndoorFace[]
    surface: SurfaceRef
    treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined
  }
  export interface SideFinish {
    isWholeSide: boolean
    hasOwnFinish: boolean
    /** The finish that the pressed option shows. */
    treatment: SurfaceTreatment | undefined
    /** Whether the side has no finish of its own and its stretches draw different ones. */
    roomsDiffer: boolean
  }
  export function sideFinishOf(side: SideOnScreen): SideFinish
  export function insideFinishStatus(side: SideOnScreen): string
  export function outsideFinishStatus(surface: SurfaceRef, story: StoryCladding): string

  // editor/plan/outside-finish-controls.tsx
  /** The switch "Applies to" of an outdoor face, which the section now places itself. */
  export function OutsideAppliesTo(
    props: Pick<OutsideFinishControlsProps, 'part' | 'face' | 'outdoor' | 'areas' | 'surface'> & {
      onSelectSurface: (surface: SurfaceRef) => void
    },
  ): ReactElement
  // OutsideFinishControlsProps loses onSelectSurface, and OutsideFinishControls no longer draws the
  // switch or the count.

  // editor/plan/inside-finish-controls.tsx
  export function InsideAppliesTo(
    props: Pick<InsideFinishControlsProps, 'stretch' | 'areas' | 'surface' | 'onSelectSurface'>,
  ): ReactElement | null // null without a stretch

  // editor/plan/own-wall-faces.tsx
  export interface OwnWallFacesProps {
    /** The whole wall sides that have a finish of their own. Absent while no walls are shown. */
    faces: readonly SurfaceRef[] | undefined
    onReset: (faces: readonly SurfaceRef[]) => void
  }
  ```

  `WallFinishSection`, `BayFinishSection`, and `RoomFinishSection` keep their props.

- **RED cases.** Find the section through its label (`screen.getByText('Finish', { selector: '.ds-section-label' }).closest('section')`) and the line with `within(section).getByRole('status')`. Take that element once at the start and use the same reference to the end of the test. After each step expect its whole text, and at the end that `within(section).getAllByRole('status')` is `[line]`.
  1. Wall, outside. `inspect('south', ...)` with the story, the south face, and the north face clad: empty. "This story": "2 walls have their own cladding." "Reset the walls to the story's cladding": empty. Undo: the count again.
  2. Wall, from outside to inside. From the state after the undo, press "A": the same element says "This side runs along 2 rooms. Click the wall inside a room to choose that room." Press "This wall": empty. Press "Outside": still empty, because on a clad story it starts on "This wall". Press "This story": the count again.
  3. Wall, inside. The partition of `twoRoomProject()` with a color on the walls of the left room and one on `LEFT_SIDE`, under "A" and "This wall": empty. "All walls of the room": "This wall keeps its own finish." "Same as the room": empty. "This wall": "This wall shows the finish of its room."
  4. Two lines at once are one text. The south wall of `storyProject()` with its own finish on the side "A", under "All walls of the room": "This wall keeps its own finish. This side runs along 2 rooms. Click the wall inside a room to choose that room."
  5. Rooms that differ. The same side with no finish of its own and a different color on the walls of each of its two rooms (`wall-inspector-coverings-two-rooms.test.tsx` has such a house), under "This wall": "This wall runs along rooms with different finishes." With one color on both rooms: "This wall shows the finish of its rooms."
  6. Wall with areas. The side "A" of case 4 without its own finish says that it runs along 2 rooms. Press "An area": the same element is on the page and empty. Press "All walls of the room": the text is there again. Use the live wall inspector; do not look for the element again while areas are shown, because the diagram of a face has a status element of its own.
  7. Bay. `renderBayInspector` with the story and the north wall clad: "1 wall has its own cladding." "This facet": empty, and the same element.
  8. Room. The live inspector of a room with one wall face of its own: the line is on the page and empty while "Floor" is chosen. "Walls": "1 wall face keeps its own finish." "Reset them": empty. Undo: the text again. "An area": empty. "Ceiling": empty.
  9. Style sheet: the rule `.finish-section__status:empty` has `position: absolute` and no `display`.
- **Sweeps and fixtures in the same RED step.** A trial build found every one of these:
  - `editor/plan/outside-finish-controls.test.tsx`: `HeldControls` renders `OutsideAppliesTo`, `<FinishStatus text={outsideFinishStatus(surface, props.outdoor.story)} />`, and `OutsideFinishControls`, in that order, as the sections do. No test body changes.
  - `editor/plan/outside-finish-controls.stories.tsx`: a `render` with the switch above the controls, and no `onSelectSurface` in the args.
  - `editor/plan/room-finish-section-test-support.tsx`: `hintLines()` reads `.finish-section__hint:not(:empty)`. Six tests of `room-finish-section.test.tsx` count the lines.
  - The lock of a bay has a status line too, so `getByRole('status')` finds two elements in the bay inspector. Add `lockStatus()` to `editor/elements/bay/bay-inspector-test-support.tsx`, as `within(lockButton().parentElement!).getByRole('status')`, and use it in `bay-inspector-side-lock.test.tsx`, `bay-inspector-side-lock-status.test.tsx`, and `bay-inspector-side-lock-changes.test.tsx` (nine cases).
- **Implementer may touch:** `editor/plan/finish-status.tsx` (new), `editor/plan/finish-status-lines.ts` (new), `editor/plan/finish-section.css`, `editor/plan/inside-finish-controls.tsx`, `editor/plan/outside-finish-controls.tsx`, `editor/plan/story-cladding-actions.tsx`, `editor/plan/own-wall-faces.tsx`, `editor/plan/room-finish-section.tsx`, `editor/plan/wall-finish-section.tsx`, `editor/elements/bay/bay-finish-section.tsx`, `scripts/story-coverage/uncovered-components.ts`.
- **GREEN approach:**
  1. `FinishStatus` is one `<p>` whose only child is `text`. The style rule for the empty element is `position: absolute`, with a comment that says why it is not hidden.
  2. Move the texts, with no change of a word, to `finish-status-lines.ts`: `sideFinishLines` becomes `insideFinishStatus`, which joins two lines with a space, and `ownCladdingsLine` becomes `outsideFinishStatus`, which is empty for any surface but the story and for a count of 0. `SideFinishControls` takes `isWholeSide`, `hasOwnFinish`, `treatment`, and `roomsDiffer` from `sideFinishOf`, so the line and the pickers cannot disagree. `SideFinishLines` goes away.
  3. The two private `AppliesToSwitch` functions stay in their files and become `InsideAppliesTo` and `OutsideAppliesTo`.
  4. In `wall-finish-section.tsx`, one component `ShownFaceControls` draws the switch, `FinishStatus`, and the controls of the shown face. The status element is the second child of its fragment for both kinds of face, so React keeps it. Its text is empty while areas are shown. `WallFinishSection` keeps the label, the hint, and "Wall face", and stays below 40 lines.
  5. `BayFinishSection` places the same three below "Bay facet". `StoryCladdingActions` keeps its buttons only. Build the shared props once, so that `BayFinishSection` stays within 40 lines:

     ```tsx
     const face = { wallId: facet.wallId, side }
     const target = { part: 'facet' as const, face, outdoor, surface }
     // ...below "Bay facet":
     <OutsideAppliesTo {...target} onSelectSurface={selectSurface} />
     <FinishStatus text={outsideFinishStatus(surface, outdoor.story)} />
     <OutsideFinishControls
       {...{ ...target, dispatch, takeOff }}
       treatmentFor={(ref) => resolveSurfacePaint(project, ref)}
       recent={[]}
     />
     ```

  6. `RoomFinishSection` always renders `WholeSurfaceActions`, and that always renders `OwnWallFaces`, with `faces` absent unless the walls are shown and "An area" is not chosen. `OwnWallFaces` always renders `FinishStatus`, and the sentence and the button on their conditions.
  7. `FinishStatus` gets an entry in `uncovered-components.ts` that names the stories `StoryWithWallsOfTheirOwn`, `WallThatFollowsItsRoom`, and `WallsWithFacesOfTheirOwn`.

- **Commits:** `test: expect one status line that stays in the Finish section of a wall, a bay, and a room`, `fix: keep one status line in each Finish section and change only its text`.
- [ ] RED, GREEN, BLUE

---

## The list of journeys

`e2e/JOURNEYS.md` had no row for `finish-one-room` and `finish-a-floor-in-strip-wood`, which `e2e/journey-coverage.json` requires. A docs commit beside this plan adds both, with the titles of the JSON file. They stand above `draw-a-roof` and not at the end of the table, because other branches add their rows at the end.

## After the cycles

**Story pictures.** Baselines come from CI.

- `Editor/WallFinishSection` / `StoryWithWallsOfTheirOwn`: changes. "3 walls have their own cladding." is below "Applies to", and the last press leaves the focus on "This story".
- These show a status line or an empty one and must not change. Look at one of each kind: `Editor/WallFinishSection` / `WallThatFollowsItsRoom` and `Default`; `Editor/RoomFinishSection` / `Default` and `WallsWithFacesOfTheirOwn`; `Editor/OutsideFinishControls` / `FacetThatShowsItsStory`; `Editor/Elements/BayFinishSection` / `CantedBayOnABareStory` and `FacetWithItsOwnCladding`. In the last one the story is not chosen, so it shows no count.
- No scene picture changes.

**Browser journeys.** No new one. Run `finish-one-room`. After the merge with the branch that has them, run `clad-a-story-and-a-wall` and `paper-a-room`: they look for the two counts by their text, which stays the same.

**By hand, in a browser:**

- Take a cladding off with the keyboard in the wall and in the bay inspector, and press Tab: the next stop is beside "Applies to".
- With a screen reader, choose "This story" on a house with a wall of its own cladding, and then press "A": each line is read once.
- Watch the pickers below the line while it goes from empty to a text and back: they move by the height of the text and one gap, and an empty line leaves no double gap.

**Merges.**

- The branch with the finish areas changes some of the same files. If it adds a line to `sideFinishLines`, the line goes into `insideFinishStatus`.
- The porches branch (`feat/complete-porches-roofs-and-bays-on-all-finishes`) gives `useTakeOff` a parameter `groupLabel`, so `use-take-off.ts` conflicts. Keep the parameter, and keep `flushSync` around `clearFinish`.
- The porches branch has `statusText()` in `bay-inspector-test-support.tsx`, which reads the only status element of the bay inspector. After the merge it must read the one of the lock: `return lockStatus().textContent`. Without that, 18 cases fail with "Found multiple elements" in a trial merge, and not only the nine of this branch. They are in the three lock test files and also in `bay-inspector-box-sides.test.tsx` and `bay-inspector-side-depths.test.tsx`.
- Both branches edit the three lock test files. Keep the shared `statusText` and `pressLock` of the porches branch, and use `lockStatus()` where a test still reads `screen.getByRole('status')` itself. Run all `bay-inspector-*` tests after the merge.

**Checks:** `pnpm typecheck && pnpm lint && pnpm format:check`, the full test run, `pnpm build`, `pnpm rgb:audit`, and `pnpm green:proof` for both `fix:` commits, all by the coordinator.

## Defaults taken

1. The focus goes to the option that is pressed after the change, in every section (default 22 of the plan for interior walls). `takeOff` therefore waits for the change to be on the page.
2. The status line of a wall and a bay is below "Applies to". There it says what the pressed option means, for the inside and the outside alike. Above the switch it would push the switch away under the pointer, and at the end of the section it would be out of sight.
3. The count of walls with their own cladding is no longer beside its button. The button names the walls itself ("Reset the walls to the story's cladding"), so it needs no line above it. In a room the button is "Reset them", so there the line stays beside it.
4. Two inside lines at once are one text with a space between them. Before they were two lines with a gap.
5. The status line is the visible line, and there is no second, hidden copy of it. A copy would be read twice by someone who goes through the page line by line.
6. The roof section gets no status element, because it has no line to say.
7. "This side shows the cladding of its story." and the hints of the room section stay plain text. The review names the lines to change, and these are not among them.
8. "Same as the room" keeps its behavior, so its switch to the helper is a refactoring with no new test.

There is no open question for the owner in this plan.

## Left out

- A check in CI that `JOURNEYS.md` and `journey-coverage.json` name the same journeys, and the other rows that the list lacked before the finishes (follow-up F1 of the review).
- A control for the room along a side with two rooms (follow-up F2).
- The status element of the face diagram in the area fields. It announces corners that come and go, and it belongs to the work on areas.
- One "Applies to" switch for the inside and the outside controls. The two are alike, but the other branch works in both files.
