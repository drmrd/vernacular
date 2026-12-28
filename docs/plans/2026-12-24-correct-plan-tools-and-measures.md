# Correct Plan Tools and Measures Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: a `test:` commit, a `fix:` commit, a clean-code review, then a `refactor:` commit or an empty marker commit. The coordinator runs the green proof of each `fix:` commit.

**Goal:** Correct eleven confirmed defects of the plan tools and of the measures they show or speak: calibration of a tracing image, the in-app clipboard, the selection after an undo, handles and porch buttons of another floor, the known distance, the fraction chips, a tracing image that stays blank, the spoken length of a dimension, and a bearing of 360 degrees. Issue #1380 is one of them; the others have no issue yet. (`main` corrected one of the eleven first, in `07259c48d`; see cycle 8.)

**Architecture:** Most of the defects come from state that outlives what the plan shows. The calibration tool keeps its first point in image pixels and ends after a scale. The clipboard moves from the plan view to a provider in the application. The bridge drops selected references whose element is gone. The rest are local corrections in `editor/`.

**Tech Stack:** TypeScript, React, Vitest with Testing Library, Playwright (one journey line), Storybook.

**Design:** `docs/knowledge/decisions/ADR-0327-the-plan-tools-act-on-what-the-plan-shows.md`. Read it first; "decision N" below means its numbered decisions.

## Global Constraints

- No schema change, no new command, no change of a stored field. Published schema folders are not touched.
- Layers: `core/` imports no React; `editor/` and `app/` import from the entry point of a layer (`../../bridge`, `../../core`), not from files inside it.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers. `editor/plan/use-underlay.ts` is close to 300 lines: move code out before adding code.
- No em-dashes in new text; US spelling; no names of other planner products; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no milestone tags, no issue numbers in the subject, no trailers. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Lane rules: commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand; never `git stash`; delete nothing; node v22 first on PATH.
- A `refactor:` commit never edits test bodies. A test fix from review lands as `test:`.
- ADR number: only ADR-0327.
- Story coverage: `scripts/story-coverage/story-coverage.test.ts` refuses each `.tsx` file under `app/`, `editor/`, and `bridge/` that exports a component (a capital first letter) and has no story beside it and no entry in `scripts/story-coverage/uncovered-components.ts`. Files named `*-test-support.tsx` count too. The list is not a test file, so an entry goes into the `fix:` commit with its component. A story is a test asset, so it goes into the RED commit.
- "Sweep" below means: run these existing tests after GREEN. A test there that fails because it states the old behavior is corrected in the RED commit of the same cycle, never in the `fix:` commit.

## Probe results this plan relies on (2026-12-26)

A throwaway version of cycles 3 and 4 (not committed) ran against 861 test files: `bridge/selection`, `app/`, `tests/cross-layer`, and `commands`, `elements`, `plan`, `shell`, `library`, and `paint` of `editor/`. Two cases failed because of it, and both are named in cycle 4. No other test depends on handles of another floor or on a reference that outlives its element. The rest of `bridge/react` was not in the run.

A second probe (not committed) ran two cases against the code as it is. RED case 1 of cycle 1 gives a wrong scale with a first click at pixel (100, 100) and the right one with a first click at pixel (0, 0). RED case 6 of cycle 3 fails: with the roof lines hidden the dots of the test roof are still painted and a drag still moves its corner, while a click on a line of that roof no longer selects it.

## Review Focus

1. Cycle 1: the second click reads the placement of that moment from the scene graph, not one that a closure kept from the first click.
2. Cycle 4: nothing is dropped while a transaction is open. A drag that takes a room apart and puts it back keeps the room selected.
3. Cycle 4: the room follower runs before the drop, so a room with a new id is followed and not lost.
4. Cycle 5: an entry that cannot be read never leaves an older distance in force.
5. Cycle 7: the change of floor clears the selection inside its own notification. The porch is selected after it, in the same update, or the tool ends at once.

---

## Part A: calibration, clipboard, and selection

### Cycle 1: A calibration measures on the image, and ends after it sets the scale

- **Defects:** undo between the calibration clicks; a second calibration does nothing.
- **Behavior:** decisions 1 and 2. The first click is kept in image pixels. The second click gives the scale from the pixels under both clicks, with the placement of the image at that moment. After a scale is stored the active tool is Select and the entered distance stays. When the image is gone, the next click shows the existing sentence and the tool returns to Select. A blank or unusable distance, or the same point twice, keeps the tool active, with its sentence, and the next click is a first click.
- **Test files:** new `editor/plan/calibration-after-an-undo.test.tsx` (user level); `editor/plan/calibration-tool.test.ts`; `editor/plan/use-calibration-arming.test.ts`.
- **Test support:** `mountDragPlan('furniture', { beside: <ShellProbe shell={shell} /> })` and `armCalibration` as in `editor/plan/plan-press-with-another-button.test.tsx`. Move `ShellProbe`, `mountPlanWith`, and `armCalibration` into a new `editor/plan/calibration-test-support.tsx` if both files need them. Do not export `ShellProbe` from it, only the functions with a lower-case name: an exported component would need a story or an entry (see "Story coverage").
- **Public signatures** (`editor/plan/calibration-tool.ts` unless noted):

```ts
export type CalibrationToolState =
  | { phase: 'idle' }
  /** `start` is in pixels of the image, not in plan millimeters. */
  | { phase: 'measuring'; start: Point }

export function worldToPixel(world: Point, placement: UnderlayPlacement): Point
export function pixelToWorld(pixel: Point, placement: UnderlayPlacement): Point

/** `point` is in pixels of the image. A `segment` in the result is in pixels too. */
export function advanceCalibrationTool(
  state: CalibrationToolState,
  point: Point,
): CalibrationToolResult

/** The line on the plan, in plan millimeters: from where the first pixel is now to the pointer. */
export function calibrationPreviewSegment(
  state: CalibrationToolState,
  pointer: Point,
  placement: UnderlayPlacement | undefined,
): PreviewSegment | undefined

// editor/plan/use-underlay.ts: the segment is now in pixels of the image.
export function commitCalibration(
  segment: { start: Point; end: Point },
  commit: CalibrationCommit,
): boolean

// editor/plan/use-calibration-arming.ts: also returns the active tool to Select when it is 'calibrate'.
stopCalibration: () => void
```

- **RED cases, user level** (image 400 by 400 pixels, known distance `3 m`):
  1. A new image has a scale of 1 mm per pixel, so store 10 and then 5 with two `calibrateUnderlay` commands. Arm. Click pixel (100, 100). Undo, so the scale is 10 again. Click where pixel (400, 100) is now. The scale is 10. (Today the first click is then read as pixel (50, 50), and the scale is about 8.5. Pixel (0, 0) stays in its place when the scale changes, so a first click there would not fail.)
  2. Move the image with `moveUnderlay`, arm, click pixel (100, 100), undo the move, click pixel (400, 100). The scale is 10.
  3. The same with a redo between the clicks.
  4. The line of the measurement starts at the place of the first pixel after the undo. Test it through `calibrationPreviewSegment` if the canvas is hard to read.
  5. Undo takes the image itself away between the clicks. The next click shows the sentence that begins "The underlay being calibrated is no longer on this floor", the project does not change, and the active tool is Select.
  6. After a finished calibration the active tool is Select, the second click has selected nothing, and a click on the chair of the invented plan selects it.
  7. Two calibrations in a row, each armed from the panel, give two scales. The distance of the first is still there for the second.
  8. A calibration, an undo, and another calibration give the scale of the last one.
  9. A blank distance keeps the tool active with its sentence; after a distance is entered, two more clicks give the scale.
- **RED cases, unit:** `pixelToWorld(worldToPixel(p, placement), placement)` is `p` for an offset and a scale; the preview is `undefined` when idle or without a placement; `stopCalibration` sets the tool to Select and clears the armed image; `stopCalibration` under another tool leaves that tool.
- **Fixtures and tests to update in RED:** `editor/plan/use-underlay.test.tsx` (its segment is in plan millimeters: 1200 to 1700 at offset 1000 and scale 10 becomes pixels 20 to 70, and `mountArmedCalibration` has a fixed tool, which needs a `setTool` spy); `editor/plan/calibration-tool.test.ts` (the third argument); `editor/plan/use-calibration-arming.test.ts` (cases that expect the tool to stay after `stopCalibration`); `editor/plan/plan-press-with-another-button.test.tsx` ("takes no end of a calibration").
- **Implementer may touch:** `editor/plan/calibration-tool.ts`, `editor/plan/use-calibration-arming.ts`, `editor/plan/use-underlay.ts`, new `editor/plan/use-calibration-interaction.ts`.
- **GREEN approach:** move `commitCalibration`, its sentences, and `useCalibrationInteraction` to the new module and export `commitCalibration` from `use-underlay.ts` as before. Look the armed image up in the current graph at every click and at every render of the preview. The effect that disarms when the user leaves the tool must only disarm; it must not set a tool, or a change to another tool would end in Select.
- **Sweep:** `editor/plan/*calibration*`, `editor/plan/*underlay*`, `editor/plan/plan-press-with-another-button.test.tsx`, `scripts/story-coverage`.
- **Commits:** `test: a calibration keeps its first point on the image and ends after the scale is set` / `fix: measure a calibration on the image and return to Select after it`
- [x] RED, GREEN, BLUE

### Cycle 2: A copy lasts through a change of view, and an empty paste says so

- **Behavior:** decision 3. The in-app clipboard is provided by the application, above the workspace. A copy or a cut made in one view mode can be pasted after a change to the 3D-only view and back, after a visit to the Projects page, and in another project of the same tab. A paste that finds nothing in either clipboard shows "There is nothing to paste. Copy walls or dimensions first."
- **Test files:** new `bridge/react/clipboard-provider.test.tsx`; new `editor/plan/clipboard-across-views.test.tsx`; new `app/app-clipboard.test.tsx`; `editor/plan/use-selection-keyboard-clipboard.test.ts`.
- **Test support:** `switchToView`, `mountSelectedPorch` of `editor/elements/porch/porch-steps-test-support.tsx`, `pressKey` and `settlePendingPaste` from `editor/plan/selection-keyboard-test-support.ts`, and in `app/` `projectWithWalls`, `renderAppAt`, `findTheProjectsPage`, and `backToTheProject` from `app/app-test-support.tsx`. Refuse the system clipboard with a `navigator.clipboard` whose `read` and `readText` reject. Give `mountSelectedPorch` an optional `wrapper` (a component that takes `children`), by default none, and pass `ClipboardProvider` only from `clipboard-across-views.test.tsx`. Do not wrap the shell for every caller: most porch tests use that file, and `ClipboardProvider` does not exist at the RED commit, so all of them would fail.
- **Public signatures** (exported from `bridge/index.ts`):

```ts
export interface ClipboardProviderProps {
  /** Absent makes one store that lasts as long as the provider is mounted. */
  store?: ClipboardStore
  children: ReactNode
}
export function ClipboardProvider(props: ClipboardProviderProps): ReactElement
/** The store of the provider, or without one a store that lasts as long as the calling component. */
export function useClipboard(): ClipboardStore
```

- **RED cases:**
  1. With the system clipboard refused: copy a wall, show "3D", show the plan again, paste. The floor has one wall more.
  2. The same with a cut: the wall is back after the paste.
  3. In the application: copy a wall, open the Projects page, go back, paste.
  4. In the application: copy a wall, open a second project, paste. The second project has the wall.
  5. A paste with both clipboards empty shows the sentence and changes nothing.
  6. A paste with an empty in-app clipboard and other text in the system clipboard shows the same sentence.
  7. `useClipboard` without a provider gives a store that stays the same across renders.
- **Fixtures and tests to update in RED:** the case "dispatches nothing when the clipboard store is empty" stays and gains the sentence. Mounts without a provider need no change.
- **Implementer may touch:** new `bridge/react/clipboard-context.ts` and `bridge/react/clipboard-provider.tsx` (two files, as for the selection), `bridge/index.ts`, `app/app.tsx`, `editor/plan/plan-view.tsx` (`useClipboardStore` goes), `editor/plan/selection-key-actions.ts`, `scripts/story-coverage/uncovered-components.ts` (an entry for `ClipboardProvider` in `bridge/react/clipboard-provider.tsx`, with a reason like that of `bridge/react/selection-provider.tsx`).
- **GREEN approach:** mount the provider in `App` inside `NotificationProvider`, around `AppWorkspace`. Show the sentence through the `showRefusal` that the other clipboard notices use.
- **Sweep:** `editor/plan/*clipboard*`, `editor/plan/refused-paste.test.tsx`, `app/app-projects-page.test.tsx`, `scripts/story-coverage`.
- **Commits:** `test: a copy outlives the plan view and an empty paste gives a reason` / `fix: keep the copied elements while the view, the page, or the project changes`
- [x] RED, GREEN, BLUE

### Cycle 3: Handles show only for an element that the plan draws

- **Behavior:** decision 5. With an element of another floor selected, the plan paints no handle and a press at the place of one does not grab it; the press acts on what the plan shows there. The same holds for an element that the plan hides. A return to the floor of the element brings the handles back.
- **Test files:** new `editor/plan/element-handles-of-another-floor.test.tsx`; one case with a real porch in new `editor/elements/porch/porch-handles-on-another-floor.test.tsx`.
- **Test support:** `mountRoofsWithTestHandles({ upperFloor: true })` (`paintedDots`, `pressDown`, `dragTo`, `release`, `select`, `changeActiveFloor`, `dispatched`, `roofOutline`) in `editor/plan/element-handles-test-support.tsx`; `mountSelectedPorch(undefined, { upperFloor: true })` for the porch. The change of floor clears the selection, so change the floor first and select after it. For case 6 give `mountRoofsWithTestHandles` an optional `beside`, by default none, drawn beside the plan inside `ShellProviders`, and pass a probe that calls `useViewOverlay()` and hands out `setShowRoofLines`.
- **Public signatures:** none change for a test. `useElementHandles` may take one more field in its deps.
- **RED cases:**
  1. Upper floor active, roof of the ground floor selected: `paintedDots()` is empty.
  2. A press, a move of 1000 mm, and a release at a handle's place dispatch nothing and leave the outline as it was.
  3. After a change to the ground floor and a new selection, the dots are there and a drag moves the corner.
  4. A real porch on the ground floor, with the upper floor active: the same drag leaves `storedPorch()` unchanged.
  5. A wall of the upper floor that lies under the place of a handle is selected by the press.
  6. On the ground floor, with the first roof selected, hide the roof lines (`setShowRoofLines(false)`, which is what the "Roof lines" toggle does): `paintedDots()` is empty, and a press at the place of a handle with a drag of 1000 mm dispatches nothing. Show them again: the dots are back. (Drag, do not click: a click where the plan shows nothing clears the selection.)
- **Fixtures to update:** none expected.
- **Implementer may touch:** `editor/plan/use-element-handles.ts`, `editor/plan/plan-view.tsx` (what it passes), `editor/plan/plan-hit-test.ts` (reuse `drawnNodes`).
- **GREEN approach:** use the rule of the handle buttons: the active-floor graph has a node of the element whose id is not in `hiddenNodeIds`. In `usePlanLayers` both exist before `useElementHandles` is called. Do not write a second rule.
- **Sweep:** `editor/plan/element-handles*.test.tsx`, `editor/elements/porch/porch-handle*.test.ts*`.
- **Commits:** `test: the plan offers no handles of an element on another floor` / `fix: show and grab handles only of an element that the plan draws`
- [x] RED, GREEN, BLUE

### Cycle 4: The selection drops what a change removed

- **Defect:** issue #1380.
- **Behavior:** decision 4. After a complete change of the project the selection holds only references to elements that exist. The other references keep their order.
- **Test files:** new `bridge/selection/drop-missing-elements.test.ts`; new `editor/plan/selection-after-an-undo.test.tsx`.
- **Public signature** (`bridge/selection/drop-missing-elements.ts`, not exported from the entry point of the bridge):

```ts
/** Takes the references of removed elements out of the selection. Returns the unsubscribe function. */
export function dropMissingElements(session: EditorSession, selection: SelectionStore): () => void
```

- **RED cases, store level** (a session from `createEditorSession`, both followers attached in the order of the provider where a room is concerned):
  1. A selected room is gone after a command that removes one of its walls.
  2. A room drawn and selected is gone after an undo of its last wall.
  3. A selected chimney is gone after an undo of its placement; a wall and a chair the same (`it.each`).
  4. Two selected walls, one removed by a command that does not come from the selection: the other stays selected.
  5. A redo that brings the element back does not select it.
  6. Within a transaction from `session.beginTransaction`: a step that removes a selected element keeps the reference; the commit drops it. A step that removes it and a later step that brings it back keep it to the end.
  7. A discarded transaction keeps the reference of an element that exists again.
  8. A selected room whose id moves between its faces and its record stays selected under its new id.
  9. A change that removes nothing selected does not notify the listeners of the selection.
  10. After the unsubscribe nothing is dropped.
- **RED cases, user level:** place a wall, undo, Shift-click another wall: the selection has one reference and the inspector shows the wall section, not the several-elements section. Undo a floor that held the selected wall: the selection is empty.
- **Fixtures and tests to update in RED:** the unit case "keeps the reference of a selected room that no longer exists" in `bridge/selection/room-selection-follower.test.ts` stays, because that function still does not drop. In `editor/elements/porch/porch-tool-sentence-end.test.tsx`, "does not come back when undo and redo bring the porch selection back" expects the redo to select the porch again; it becomes a case where "Porch placed" stays away and the region does not say "Selected Porch 1" after the redo. Other tests that mount `SelectionProvider` and undo with something selected are the risk; see the sweep.
- **Implementer may touch:** new `bridge/selection/drop-missing-elements.ts`; `bridge/react/selection-provider.tsx`; `bridge/selection/room-selection-follower.ts` (only to share its two small helpers); the comments that describe the old state in `editor/plan/selection-key-actions.ts` (`takeSelection`), `editor/elements/porch/use-selected-porch.ts`, and `editor/plan/use-tool-speech.ts`.
- **GREEN approach:** `withoutMissingElements(project, BUILTIN_ELEMENT_KINDS, elements)` of `core` for stored kinds; it keeps rooms, so drop a room when no room node of the scene graph has its id. No transaction is open exactly when `session.getProject() === session.getCommittedProject()`. A commit notifies with an empty `working` change, so remember in a flag that an earlier step touched elements or room records, and check when the transaction is over. Attach it in the effect of the provider after `followSelectedRooms`, because listeners run in the order in which they subscribed.
- **Sweep:** `bridge/selection`, `bridge/react`, `editor/commands`, `editor/elements`, `editor/plan`, `editor/shell`, `editor/library`, `editor/paint`, `tests/cross-layer`.
- **Commits:** `test: the selection drops an element that a command or an undo removed` / `fix: drop removed elements from the selection when a change is complete`
- [x] RED, GREEN, BLUE

## Part B: measures and units

### Cycle 5: The known distance shows its unit and has a limit

- **Behavior:** the field has the same unit picker as the other length fields, on m / cm / mm or ft / in, and a bare number is read in the picked unit. A unit typed in the text wins over the picker, as in the other fields. A change of the unit rewrites a readable length in the new unit and keeps the exact length. On Enter and on leaving the field, a text that cannot be read or a length outside the common limits shows its sentence under the field and marks the input invalid. A second click with such an entry is refused with the same sentence. A blank entry is not an error in the field, and the click keeps its sentence.
- **Test files:** new `editor/plan/known-distance.test.ts`; new `editor/plan/known-distance-field.test.tsx`; `editor/plan/calibration-after-an-undo.test.tsx` gets no case, new `editor/plan/calibration-known-distance.test.tsx` does.
- **Public signatures:**

```ts
// editor/plan/known-distance.ts
export interface KnownDistance {
  readonly text: string
  /** The unit that the user picked. Absent, or of the other unit system, gives the default of the project. */
  readonly pickedUnit?: AssumedUnit
  /**
   * The exact length behind a text that a change of unit rounded. It counts only while `pickedUnit`
   * is of the current unit system.
   */
  readonly exactMm?: number
}
export const NO_KNOWN_DISTANCE: KnownDistance // { text: '' }
export function entryUnitOf(distance: KnownDistance, system: UnitSystem): AssumedUnit
export type KnownDistanceReading =
  | { readonly status: 'blank' }
  | { readonly status: 'read'; readonly mm: number }
  | { readonly status: 'refused'; readonly sentence: string }
export function readKnownDistance(distance: KnownDistance, system: UnitSystem): KnownDistanceReading
export function inUnit(
  distance: KnownDistance,
  system: UnitSystem,
  unit: AssumedUnit,
): KnownDistance

// editor/plan/known-distance-field.tsx
export interface KnownDistanceEntry {
  value: KnownDistance
  units: UnitSystem
  onChange: (next: KnownDistance) => void
}
export function KnownDistanceField(props: KnownDistanceEntry & { inputId: string }): ReactElement
```

In `CalibrationArming` and `UnderlayContextValue`, `knownDistance: KnownDistance` and `setKnownDistance(next)` replace `knownDistanceText` and `setKnownDistanceText`. `CalibrationCommit` takes `knownDistance` in place of `knownDistanceText`. `UnderlayPanel`, `UnderlayRow`, and `UnderlayMenu` take one optional prop `knownDistance?: KnownDistanceEntry` in place of `knownDistance` and `onKnownDistanceChange`.

- **RED cases:**
  1. Metric project: `3` reads as 3000 mm, and `m` is the picked unit of the group "Known distance unit". Imperial: `10` reads as 3048 mm with `ft`.
  2. Picker on `cm`: `250` reads as 2500 mm. `8 ft 6 in` reads as 2590.8 mm in either system.
  3. A change from `m` to `cm` turns `2.5` into `250`. A change from `ft` to `in` and back returns `10`. A length that the text rounds keeps its exact millimeters.
  4. A change of unit with a blank or unreadable text keeps the text.
  5. `150 m` is refused with "Known distance must be a positive length up to 100 m"; so are `0` and `-2`.
  6. `abc` is refused with "Enter a number, or a length such as 2.4 m or 8 ft 6 in."
  7. In the field: the sentence shows on blur and on Enter, not while the user types; the input is then `aria-invalid`; the hint "Set a known distance to scale the image" comes back when the text changes.
  8. On the plan: with `150 m` the second click shows the limit sentence and stores no scale; with `cm` picked first and `250` typed after it, it stores the scale for 2500 mm. (The other order is case 3: a pick of `cm` after `250` keeps the 250 m, writes `25000`, and the click is refused for the limit.)
  9. A project that changes from metric to imperial shows `ft` in the picker, and the field reads the number as feet. The same after a change from `m` to `cm` that set `exactMm`: `{ text: '250', pickedUnit: 'cm', exactMm: 2500 }` reads as 76200 mm (250 ft) in the imperial system and not as the kept 2500 mm, and `inUnit` to `in` gives the text `3000`.
- **Fixtures and tests to update in RED:** `editor/plan/underlay-panel.test.tsx` (cases near lines 154 to 187), `editor/plan/underlay-menu.test.tsx` (141, 217, 244), `editor/plan/underlay-menu-composing.test.tsx` (23), `editor/plan/underlay-menu-panel.test.tsx` (its stand-in for `useUnderlay`), `editor/plan/use-calibration-arming.test.ts`, `editor/plan/use-underlay.test.tsx` (`attemptCalibration`, `mountArmedCalibration`; the case with the text `abc` matches `/known distance/i` today and now expects the sentence of RED case 6; add a case where `0` gives "Known distance must be a positive length up to 100 m"), `editor/plan/plan-press-with-another-button.test.tsx`, and the support file of cycle 1. Grep `knownDistance` first. Add `editor/plan/known-distance-field.stories.tsx` with one story, `Metric`.
- **Implementer may touch:** the two new modules; `editor/plan/length-field.tsx` (export `UnitPicker` from there, because that file has a story; a new `unit-picker.tsx` would need its own); `editor/plan/use-length-entry.ts` (export the sentence); `editor/plan/underlay-panel.tsx`, `underlay-menu.tsx`, `underlay-menu-panel.tsx`; `editor/plan/use-calibration-arming.ts`, `use-underlay.ts`, `use-calibration-interaction.ts`; `core/index.ts` and `core/units/index.ts` (export `assertPositiveLength`).
- **GREEN approach:** do not reuse `LengthField` itself. It keeps the last accepted value when an entry is refused, and the plan would then calibrate with a distance that the field no longer shows. Use its picker, its classes, and its rule that a press on the picker does not take the focus from the input. `readKnownDistance` and `inUnit` both ask one helper for the length, and that helper drops `exactMm` when `pickedUnit` is absent or of the other unit system. A change of the text by typing removes `exactMm`.
- **Sweep:** `editor/plan/*calibration*`, `editor/plan/*underlay*`, `editor/plan/length-field*`, `scripts/story-coverage`.
- **Commits:** `test: the known distance shows its unit and refuses a length over the limit` / `fix: let the known distance of a calibration pick its unit and keep the length limits`
- [x] RED, GREEN, BLUE

### Cycle 6: A fraction chip starts from the inches that the field shows

- **Behavior:** a chip keeps the whole inches of the value rounded to the nearest 1/16 inch, which is the finest chip, and sets the fraction. The pressed chip follows the same rounding.
- **Test file:** `editor/plan/opening-inspector-fraction-chips.test.tsx`.
- **Test support:** `renderInspector(dispatch, 'imperial', { opening: buildOpeningOfWidth(mm) })`, `expectDispatchedWidth`.
- **Public signatures:** none change.
- **RED cases** (width in mm, chip, result in inches): 711 with 1/2 gives 28 1/2 (today 27 1/2); 2.333 ft typed, then 1/2, gives 28 1/2; 1.333 ft with 1/4 gives 16 1/4; 3.333 ft with 1/4 gives 40 1/4; 30.25 in with 1/2 stays 30 1/2; exactly 28 in with 1/2 gives 28 1/2. No chip is pressed at 711 mm. The chip 1/2 is pressed at 723.9 mm and at 723.8 mm. One case each for the height and the sill of an opening.
- **Fixtures to update:** none expected; `-chip-refusal` and `-head-above-the-wall` are the sweep, with `scripts/story-coverage`.
- **Implementer may touch:** `editor/plan/opening-inspector.tsx`; new `editor/plan/fraction-chips.ts` for the table of the chips and the two functions `withFractionSetMm` and `activeFractionLabel`. ESLint counts 299 lines in `opening-inspector.tsx` today, with a limit of 300, so move them before the correction. The component `FractionChips` stays in `opening-inspector.tsx`; a `.tsx` file that exports it would need a story or an entry in `uncovered-components.ts`.
- **GREEN approach:** `roundToNearestFraction(inches, 16)` of `core` gives `{ whole, numerator, denominator }`; use it for both functions.
- **Commits:** `test: a fraction chip keeps the whole inches that the field shows` / `fix: round to the nearest sixteenth before a fraction chip takes the whole inches`
- [x] RED, GREEN, BLUE

## Part C: buttons, images, and spoken text

### Cycle 7: "Add steps" and "Add arm" show the floor of the porch

- **Behavior:** decision 6. With a porch of another floor selected, a press on either button makes the floor of the porch active, keeps the porch selected, and starts the tool. On the active floor the buttons act as before. "Add arm" stays unavailable while the plan is hidden, with its reason.
- **Test files:** new `editor/elements/porch/porch-steps-from-another-floor.test.tsx`; new `editor/elements/porch/porch-arm-from-another-floor.test.tsx`.
- **Test support:** `mountSelectedPorch(undefined, { upperFloor: true })`, then `changeActiveFloor(UPPER_FLOOR_ID)` and `selection.setSelection(...)` again; `clickAddSteps`, `clickAddArm`, `activeToolName`, `switchToView`. Expose the active floor id from `mountSelectedPorch` as `activeFloorId()`.
- **Public signatures:**

```ts
// editor/elements/porch/use-steps-placement.ts
export function useStepsPlacement(hosted: { floorId: string; porch: Porch }): StepsPlacement
// editor/elements/porch/use-arm-porch-tool.ts
export function useArmPorchTool(
  tool: ToolId,
  hosted: { floorId: string; porch: Porch },
): (() => void) | undefined
```

- **RED cases:** for each button, by pointer: the ground floor is active, the porch is the whole selection, the tool is active, and it is still active after effects have run. Then a click on a free side adds a flight, and two clicks add an arm, to the porch of the ground floor. By keyboard (`Enter` on the button): the same. For "Add steps" the ghost stands at its starting place and the focus stays on "Add steps", so a second `Enter` adds the flight to the porch of the ground floor. For "Add arm" the focus is on the porch in the plan. "Add steps" in the 3D-only view: the same, and the plan stays hidden. On the active floor: no change of floor is sent. Escape afterwards returns to Select on the floor of the porch.
- **Fixtures and tests to update in RED:** none expected. `porch-steps-keyboard-ghost.test.tsx` and `porch-steps-keyboard-place.test.tsx` hold the focus on "Add steps" and stay green. The case "ends when another floor becomes the active one" must stay green. Stories of the inspector have no floor or selection provider, so the hooks read the two contexts and do not throw without them.
- **Implementer may touch:** the two hooks, a new `editor/elements/porch/use-floor-of-porch.ts` that both use, `editor/elements/porch/porch-inspector.tsx`, `editor/elements/porch/porch-steps-props.ts`.
- **GREEN approach:** in one event: set the active floor, then set the selection to the porch, then start the tool. Only "Add arm" moves the focus: for its press from the keyboard the plan must have drawn the porch before `focusSelectedProxy()` runs, so wrap the three in one `flushSync` or move the focus in an effect. "Add steps" must not call `focusSelectedProxy()`. Do not let React render between the change of floor and the new selection: the selection is empty there, the inspector would unmount, and "Add steps" would lose the focus.
- **Commits:** `test: adding steps or an arm to a porch of another floor opens that floor` / `fix: show the floor of a porch before a tool adds steps or an arm to it`
- [x] RED, GREEN, BLUE

### Cycle 8: A tracing image appears as soon as it is decoded

**Changed on 2026-12-28:** `main` got this correction first, in `07259c48d`, so the cases below are not part of this branch. The branch adds what `main` does not do: after an unmount no further image is read, and an image whose bytes arrive after the unmount is not decoded.

- **Behavior:** an image whose decode began before an edit is painted when the decode ends, without another edit.
- **Test file:** `editor/plan/use-resolve-underlays.test.ts`.
- **Public signature** (unchanged): `useResolveUnderlaysOnOpen({ graph, assets, cache, notify }): number`. The number goes up when an image is ready.
- **RED cases:**
  1. Render with a graph of one saved image and a decoder that waits. Render again with a new graph (an edit). Finish the decode. The number goes up and the cache holds the image. It was decoded once.
  2. Two images; an edit after the first; both are reported.
  3. An edit removes the image while it decodes and an undo brings it back: the number goes up, with one decode.
  4. After an unmount, a finished decode causes no error and no state change.
  5. A decode that fails after an edit is reported once.
- **Fixtures to update:** none.
- **Implementer may touch:** `editor/plan/use-resolve-underlays.ts`.
- **GREEN approach:** the reducer or state setter of React may be called after an effect was cleaned up; only an unmount must stop it. Remove the flag of the single effect run. If a flag for the unmount stays, it must be set again on mount, because Strict Mode mounts twice. Correct the comment that names the flag.
- **Siblings checked:** `use-surface-textures`, `use-ground-texture`, and `use-swatch-image` start their request again in each run, so they do not have this fault.
- **Commits:** `test: a tracing image appears when an edit comes before the end of its decode` / `fix: paint a tracing image as soon as it is decoded, whatever was edited meanwhile`
- [x] RED, GREEN, BLUE

### Cycle 9: A measured dimension is spoken as the plan writes it

- **Behavior:** after a dimension from the keyboard the live region says "Dimension measured" and the length in the format of the dimension label, in the units of the project.
- **Test file:** new `editor/plan/spoken-dimension.test.ts`, with the harness of `editor/plan/use-plan-authoring.test.ts`. The metric cases can use `spiedSession` of `wall-run-test-support.ts`, which is always metric; the imperial cases need a real session over a project with `units: 'imperial'`.
- **Public signatures:** none change.
- **RED cases:** metric, one step of 100 mm: "Dimension measured 10.0 cm". Metric, one step right and one up: "Dimension measured 14.1 cm" (today a number with many decimals). Imperial, the same two spans: `Dimension measured 3 7/8"` and `Dimension measured 5 5/8"`. Each text ends in what the label of the new dimension on the plan shows.
- **Fixtures to update in RED:** `editor/plan/use-plan-authoring.test.ts`: give the project of `fakeSession` `meta: { units: 'metric' }`, because the announcement now reads the units and "authors a dimension from a start and end Enter with the candidate nudged between" would throw without them. `use-plan-authoring-run-scope.test.ts` has a real session and matches only the first words, and `authoring-tool-handlers.test.ts` only presses Escape under this tool, so neither changes. The journey line is in "After the cycles".
- **Implementer may touch:** `editor/plan/authoring-tool-handlers.ts`.
- **GREEN approach:** `formatAdaptiveLength` and `preferencesForUnits` of `core`, with `session.getProject().meta.units`. Remove `DISTANCE_UNIT` and its comment. "Candidate at x, y" keeps its whole millimeters: ADR-0273 sets that sentence.
- **Commits:** `test: a measured dimension is spoken in the units of the project` / `fix: speak the length of a dimension as its label shows it`
- [x] RED, GREEN, BLUE

### Cycle 10: A bearing never reads 360 degrees

- **Behavior:** a bearing is shown and spoken as a whole number from 0 to 359. A bearing that rounds to 360 reads 0.
- **Test files:** `editor/plan/draw-readout.test.ts`; `editor/plan/overlay-announce.test.ts`.
- **Public signature** (`editor/plan/angles.ts`):

```ts
/** A bearing in whole degrees from 0 to 359. */
export function wholeBearing(bearingDeg: number): number
```

- **RED cases:** `formatReadout` of 359.52 ends in "0°"; 359.4 ends in "359°"; 0 and 90 are as before. A wall from (0, 0) to (5000, -40) reads "0°". `angleLockAnnouncement(359.8)` is "Locked to 0 degrees". `wholeBearing(359.5)` is 0, `wholeBearing(360)` is 0, and no result is `-0`.
- **Fixtures to update:** none.
- **Implementer may touch:** `editor/plan/angles.ts`, `editor/plan/draw-readout.ts`, `editor/plan/overlay-announce.ts`.
- **Siblings checked:** the drag readout uses `formatReadout`. `formatDegrees` writes an angle that a person typed, where 360 can be meant, and stays.
- **Commits:** `test: a bearing that rounds up to a full turn reads as zero` / `fix: show and speak a bearing just under a full turn as 0 degrees`
- [x] RED, GREEN, BLUE

---

## After the cycles (coordinator)

- **Browser journey to change:** `e2e/tests/keyboard-authoring.spec.ts:170` expects "Dimension measured 100 mm" and becomes `Dimension measured 3 7/8"`, because a new project is imperial (`app/create-initial-project.ts`). `test(e2e):` commit. `pnpm build` before a local run.
- **New journeys** (one file each, `e2e/tests/journeys/`): copy a wall, show the 3D-only view and the plan again, and paste, with clipboard reading refused; calibrate an image twice, with an undo between the clicks of the second time.
- **Story baselines:** `editor-underlaymenupanel--empty`, `editor-underlaymenupanel--with-underlay`, and `editor-underlayrow--default` do not show the known distance, so none should move. Add a story `WhileCalibrating` for the row, because the field has a new control: a `test:` commit for the story and one new Linux baseline from CI. The story `Metric` of the known distance field (cycle 5) needs a second one. No scene baseline moves.
- **Look at it once in a browser:** the unit picker in the narrow flyout of the tracing image (it must not wrap or overflow), and that the focus stays on "Add steps" after a press of it by keyboard with the porch on another floor.
- **Record:** if a review moves one of the files that ADR-0327 lists, correct its `sourceFiles` in a `docs:` commit.
- **Issue:** #1380 is closed by this work. The other defects need no issue if they land with it.

## Open questions and the defaults taken

1. **After a calibration: Select, or stay active?** Select. Most images are calibrated once.
2. **Does a copy last into another project of the same tab?** Yes. The system clipboard already carried it there.
3. **Buttons of a porch on another floor: change the floor, or be unavailable?** Change the floor.
4. **Does a redo select the element again?** No. A redo restores the project, and the selection is not part of it (ADR-0020).
5. **A bare known distance when the units of the project change:** the number stays, the picker shows the new default unit, and the number is read in it. A length kept from an earlier change of unit no longer counts.

## Left out

- "Candidate at x, y" stays in whole millimeters without a unit (ADR-0273).
- The limit sentence says "100 m" in an imperial project too, as every other length field does (issue #1594).
- The tool state machines (issue #1526) and a 3D selection that stays when the 3D pane hides (issue #1366).
- The system clipboard still wins over the in-app clipboard when both hold elements.
