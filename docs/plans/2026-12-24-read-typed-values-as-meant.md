# Read Typed Values as Meant Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review`, then `/refactor` or an empty marker commit. The coordinator runs `green:proof`.

**Goal:** A value that a user types in the inspector, the Site section, or a tool field is stored as the user meant it, and is never lost without a word.

**Architecture:** Eleven confirmed defects, ten cycles. The length parser and the pitch reader take two more forms (`core/units`, `editor/elements/pitch-entry.ts`). The shared fields (`LengthField`, `AngleField`, and a new `NameField`) follow their stored value, so no React key holds a value any more. The plan canvas ends the edit of a focused field before a tool sees the press. In `core/`, an empty room name counts as no name, and the dispatcher takes a key with the value undefined for an absent key. There is no schema step.

**Tech Stack:** TypeScript, React, Vitest with Testing Library and user-event, Playwright and Storybook (after the cycles).

**Design:** `docs/knowledge/decisions/ADR-0319-a-typed-entry-keeps-its-text-unit-and-focus-until-it-is-applied-and-an-empty-room-name-is-no-name.md`. Read it first; "decision N" below is one of its numbered decisions.

## Global Constraints

- `core/` imports no React and no Three.js. All changes of the project go through `dispatch(command)`.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers. `editor/plan/plan-view.tsx` (591 lines) is over the limit already, so it only gets an import and one call. `use-length-entry.ts` (256), `opening-inspector.tsx` (329), and `site-editor.tsx` (245) are near or over it: put new parts in new files.
- A test drives a field with the steps of a user (click, type, Tab, Enter) or sends a command. It does not read a ref, a key, or a hook's state.
- New tests go in new files where the plan says so. `length-field.test.tsx` and `tool-rail.test.tsx` are near the file limit.
- `Current` below lists existing tests that must stay green with the same expectations. Only the tests named under "Sweeps and fixtures" change.
- `green:proof` counts only the test files that the RED commits of a cycle change (ADR-0225). Each line that GREEN adds or rewrites must be run by a test in one of those files, also a line of a path that only a `Current` test runs, such as the live branch of a handler. For such a path the RED step adds a case to a file that runs it. A test that comes out of the review of a cycle goes before the `fix:` commit of that cycle, not after its `refactor:`.
- US spelling, no em-dashes, no names of other products, invented buildings only.
- Conventional Commits, subject at most 100 characters, no trailers. Commit with `git commit --no-verify` after eslint, prettier, typecheck, and commitlint by hand; never `git stash`. Node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`). Heavy commands go through `heavy.sh` with the sandbox off.
- `refactor:` commits do not edit test bodies.
- Record number: only ADR-0319.

## Facts found in the code

1. Every draft is right about its defect. One is wrong on a detail: "Escape still drops it" in the draft on typed furniture entries. Today Escape does nothing in a field that is not live. Only live fields handle it (`use-live-entry.ts`). Cycle 7 adds it, before cycle 8 makes it matter.
2. `Furniture.rotation` is degrees (`core/model/types.ts`), and the plan, the 3D view, the footprint, and the `R` key read degrees. Stairs, chimneys, and bays give `AngleField` radians and are right. Only the furniture inspector is wrong.
3. Keys that hold a value a field can change: `opening-inspector.tsx` (width, height, sill height, type), `wall-inspector.tsx` (thickness), `room-inspector.tsx` (name, ceiling height, sub-purpose), `furniture-inspector-key.ts` (name), and `siteEditorKey` in `tool-rail.tsx`. `Inspector` keys the entry by the selected element already.
4. The plan canvas selects and places in `pointerdown`. The browser sends the blur after that, with `mousedown`. A field that unmounts in between gets no blur in React. The 3D view acts on `pointerup`, so its press comes after the blur.
5. `fireEvent` in jsdom does not move the focus at `pointerdown`, which is what a browser does too.
6. `userEvent` honors `preventDefault` on `mousedown` and then leaves the focus where it is.
7. `DEG_TO_RAD` and back is not exact for 25 of the 360 whole degrees; rounded to nine decimals it is exact for all of them, and for each hundredth of a degree.

## Work in other lanes

- `feat/finish-one-room` and `feat/give-a-room-its-own-finish` change `updateRoomRecord` and `holdsAnyField` in `room-commands.ts`, add `empty-room-record.ts`, and edit ADR-0203 and the format specification near the lines of this branch. Keep the edits of cycles 9 and 10 small. That lane keeps an empty record while a finish names it, or while its room would bind to another record without it. Once cycle 9 has landed, such a record holds `name: undefined` after its name is cleared, until the file is saved and opened again. It must not give way: only a string with no text marks a record that does.
- The same lane adds `use-inspector-key.ts`, which keeps the inspector of a room mounted when its first field gives it another id. Do not build that here. The tests of cycle 3 use a room that has a record.
- `fix/keep-user-data-safe` owns `room-sub-purpose-editor.tsx` and its key. Do not touch them.
- The stone sill lane adds length fields to `editor/elements/opening/opening-inspector.tsx`, and the building period lane edits `tool-rail.tsx` and `room-inspector.tsx`. Merge by hand; the rule for a new field is decision 3.

## Review Focus

1. Cycle 4: the exact length is applied only while the text is the one the unit change wrote. One typed character ends that. A second unit change starts from the exact length too, and not from the rounded text.
2. Cycle 4: `preventDefault` must not stop a unit button from being pressed when the focus is somewhere else, or with the keyboard.
3. Cycle 5: neither coordinate is ever sent with a number that is not in the fields. An empty partner is not 0.
4. Cycle 8: the press that ends the edit may also start a drag of the same element. The drag must use the element as it is after the commit. The jamb drag of an opening does not do so today.
5. Cycle 9: a record with no fields at all, or with `name: undefined`, keeps its place in the binding order.
6. Cycle 10: `[undefined]` and `[]` are different lists.

---

## The cycles

### Cycle 1: The angle of a furniture piece is in degrees

- **Behavior:** typing 90 in "Angle (deg)" of a piece turns it a quarter turn, and a piece turned with `R` shows its angle in degrees (decision 1).
- **Kind:** red-green-blue.
- **Test files:** `editor/elements/furniture/furniture-inspector.test.tsx` (over a live session), `editor/plan/furniture-inspector.test.tsx`, `editor/plan/angles.test.ts` (new if there is none).
- **Public signatures:**

  ```ts
  // editor/plan/angles.ts
  /** The degrees to store for an angle in radians, without the rounding error of the conversion. */
  export function storedDegrees(radians: number): number
  // exists: rotateFurniture(floorId: string, furnitureId: string, rotation: number)  // degrees
  ```

- **RED cases:**
  1. On `renderPieceOnGround()`: clear "Angle (deg)", type `90{Enter}`; the piece of the session has `rotation` exactly 90.
  2. The same with 30: exactly 30.
  3. The same with -45 and with 22.5.
  4. `session.dispatch(rotateFurniture('g', FURNITURE_ID, 90))`: the field shows "90".
  5. A piece stored at 15 shows "15".
  6. `storedDegrees(d * DEG_TO_RAD)` is `d` for each whole degree from 0 to 359, and for 0.01 and 359.99.
- **Sweeps and fixtures in the same step:** `editor/plan/furniture-inspector.test.tsx`: `EXPECTED_ANGLE_RADIANS` becomes 45 degrees in both dispatch tests, and the display test gives the piece `rotation: 90` in place of `QUARTER_TURN_RADIANS`. Grep `rotateFurniture` and `rotation:` in the furniture tests of `editor/` for more radian values.
- **Implementer may touch:** `editor/plan/angles.ts`, `editor/plan/furniture-inspector.tsx`, `editor/elements/bay/bay-size-fields.tsx`.
- **GREEN approach:** pass `rotation={furniture.rotation * DEG_TO_RAD}` and send `rotateFurniture(..., storedDegrees(rotation))`. Move `STORED_DEGREE_PLACES` out of the bay fields into `storedDegrees` and use it there.
- **Commits:** `test: turn a furniture piece by the degrees typed in its angle field`, `fix: read and write the angle of a furniture piece in degrees`.
- [ ] RED, GREEN, BLUE

### Cycle 2: A hyphen between feet and inches separates them

- **Behavior:** `6'-8"` is 2032 mm, in each length field and in the calibration of a tracing image (decision 2).
- **Kind:** red-green-blue. Hard: one pattern with many forms.
- **Test files:** `core/units/parse-length-hyphen.test.ts` (new), and one case in the test of `editor/plan/use-underlay.ts` that commits a calibration.
- **Public signatures:** `parseLength(input: string, options?: { assumeUnit?: 'mm' | 'cm' | 'm' | 'in' | 'ft' }): number`, which throws on text it cannot read; `commitCalibration` in `editor/plan/use-underlay.ts`.
- **RED cases:**

  | Text                                                 | Result                            |
  | ---------------------------------------------------- | --------------------------------- |
  | `6'-8"`, `6' - 8"`, `6 ft-8 in`, `6 feet - 8 inches` | 2032                              |
  | `6'-8 1/2"`, `6'-8-1/2"`, `6'-8.5"`                  | 2044.7                            |
  | `6'-0"`                                              | 1828.8                            |
  | `-6'-8"`                                             | -2032                             |
  | `-8"`                                                | -203.2                            |
  | `8-1/2"`                                             | 215.9                             |
  | `--8"`, `6'--8"`, `6'-`, `6'-"`, `- -8"`, `8" - 6'`  | throws                            |
  | `6'-8` with `assumeUnit` 'ft'                        | throws (half typed, see ADR-0294) |

  And: a calibration line with the typed length `10'-6"` stores a scale for 3200.4 mm.

- **Sweeps and fixtures in the same step:** none. `Current`: `core/units/parse-length.test.ts`.
- **Implementer may touch:** `core/units/parse-length.ts`.
- **GREEN approach:** in `IMPERIAL_PATTERN` capture an optional hyphen in front of the inches on its own, and make the inch text start with a digit or a point. A captured hyphen with no feet in front of it is unreadable. The sign stays the first character only. Do not strip hyphens before matching: `8-1/2"` needs its own.
- **Commits:** `test: read a hyphen between feet and inches as a separator`, `fix: read 6'-8" as six feet eight inches`.
- [ ] RED, GREEN, BLUE

### Cycle 3: A field keeps its unit and focus after its value is applied

- **Behavior:** Enter in a field of an opening, a wall, a room, or a furniture piece leaves the focus in it and the picked unit pressed, and Tab goes on to the next field (decision 3).
- **Kind:** red-green-blue. Hard.
- **Test files:** `editor/shell/inspector-keeps-field.test.tsx` (new, over `renderInspectorOn(project)`), `editor/plan/name-field.test.tsx` (new), `editor/plan/opening-inspector-chip-refusal.test.tsx` (new).
- **Public signatures:**

  ```ts
  // editor/plan/name-field.tsx (new)
  export interface NameFieldProps {
    inputId: string
    /** The stored name; empty when there is none. The text follows it unless an edit is pending. */
    name: string
    /** Called on Enter or blur, only when the text was edited since the last commit. */
    onCommit: (name: string) => void
  }
  export function NameField(props: NameFieldProps): ReactElement
  // exist: renderInspectorOn(project, options?) gives { selection, session, activeFloor }
  ```

- **RED cases**, each in the whole `Inspector`:
  1. A window in a metric project: pick `cm` in "Width unit", type `90{Enter}` in "Width". The input is the same element, has the focus, shows "90", `cm` is still pressed, and the project holds 900.
  2. Then type `95{Enter}`: the project holds 950.
  3. Type a width and press Tab until the focus is in "Height"; the focus stays there and the width is stored.
  4. Undo after case 1: "Width" shows the width from before, in cm.
  5. The same as case 1 for "Thickness" of a wall and for "Ceiling height" of a room that has a record.
  6. "Name" of a furniture piece: `Bench{Enter}` keeps the focus and the element, and a Backspace after it edits the text. The piece is still in the project.
  7. "Name" of a room that has a record: the same, and undo shows the old name.
  8. Another selected element shows its own values and not a text half typed for the first one.
  9. A fraction chip that a rule refuses shows its sentence; after the opening changes (another width through the session, or another type) the sentence is gone.
  10. `NameField`: Tab through an unedited field calls nothing; an edited one calls once for Enter followed by blur; a new `name` replaces an unedited text and leaves an edited one.
- **Sweeps and fixtures in the same step:** `editor/elements/furniture/furniture-inspector.test.tsx`: "mounts the fields again when the name of the piece changes" becomes "shows the new name when the name of the piece changes" with the same input element. Delete `editor/plan/furniture-inspector-key.test.ts`; case 6 and that test cover what it held. `Current`: `room-name-editor.test.tsx` with its composing test, `furniture-inspector-composing.test.tsx`, `opening-inspector-fraction-chips.test.tsx`, `widest-opening-width.test.tsx`.
- **Implementer may touch:** new `editor/plan/name-field.tsx` with its story `editor/plan/name-field.stories.tsx`; `editor/plan/furniture-inspector.tsx`, `editor/plan/room-name-editor.tsx`, `editor/plan/opening-inspector.tsx`, `editor/plan/furniture-inspector-key.ts` (delete); `editor/elements/{opening/opening-inspector,wall/wall-inspector,room/room-inspector,furniture/furniture-inspector}.tsx`.
- **GREEN approach:** key the opening, wall, and furniture fields by the element id alone. The name and ceiling editors of a room get no key: the id of a room can change under an edit, and `Inspector` mounts another room anew. `NameField` is the present furniture `NameField` over `useFollowingText`, with `isComposingKey`; `RoomNameEditor` renders it. `DimensionField` keeps a chip refusal with the `Opening` it was refused on and shows it only while that object is current, as `use-press-refusal.ts` does. Rewrite the comments that explain the remount. The story lands in the same commit as `NameField`: `scripts/story-coverage/story-coverage.test.ts` fails for a component module with no story beside it, so run that test in this cycle.
- **Commits:** `test: keep the focus and the unit of a field after its value is applied`, `fix: keep the unit and the focus of a field when its value is applied`.
- [ ] RED, GREEN, BLUE

### Cycle 4: A typed length survives a unit change and a press beside the unit buttons

- **Behavior:** decision 4. A length that was typed and not applied is still stored at the next blur or Enter, whatever the user did with the unit buttons.
- **Kind:** red-green-blue. Hard. One cycle for two defects: both come from the flag `switchingUnit`.
- **Test file:** `editor/plan/length-field-unit-press.test.tsx` (new), `editor/plan/length-field-units-change.test.tsx`, `editor/plan/length-field-live-end.test.tsx`.
- **Public signatures:** `LengthField` with `LengthFieldProps` (unchanged: `inputId`, `label`, `valueMm`, `preferences`, `onCommitMm`, `onClear?`, `notice?`, `liveEdit?`, `readOnly?`). The unit buttons are in `role="group"` named `<label> unit`.
- **RED cases** (metric, 1524 stored, unless named):
  1. Type 2, press `cm`: the text is "200", nothing is sent. Tab: one commit of 2000.
  2. Type 2, press `cm`, press Enter: one commit of 2000, and the blur after it sends nothing.
  3. Type 3.5, press the mouse on the group beside the buttons, then Tab: one commit of 3500.
  4. Type 3.5, press on `cm` and let go outside it, then Tab: one commit of 3500 and `m` is still picked.
  5. Imperial, `in` picked: type `8 1/16`, press `ft`, Tab: one commit of 204.7875.
  6. Case 5, but change the text after the unit change to `0.7`: one commit of 213.36.
  7. Type `abc`, press `cm`, Tab: the field shows the stored value in cm, with no mark, and sends nothing.
  8. Type -1 with an owner that refuses it, press `cm`, Tab: the field shows "-100" and the sentence of the rule.
  9. With `onClear`: empty the field, press `cm`: it stays empty. Tab: `onClear` once, `onCommitMm` never.
  10. No edit: press `cm`, Tab: nothing is sent, and the text is the stored value in cm.
  11. After a press on a unit button the input still has the focus if it had it. A press with the focus in another field picks the unit too, and so does Space on a focused unit button.
  12. An edit is pending after a unit change and `valueMm` changes from elsewhere: the text stays.
  13. Imperial, `in` picked: type `8 1/16`, press `ft` (shows "0.672"), press `in`, Tab: one commit of 204.7875.
  14. 1524 stored, `cm` picked: type 152.44, press `mm` (shows "1524", as the stored value would), Tab: one commit of 1524.4.
  15. Case 12 goes on: Tab sends one commit of 2000. When the stored value changes to 2000 and not to 900, Tab sends nothing and the text stays "200".
  16. Case 5 with an owner that refuses the length, and Enter in place of Tab: one commit of 204.7875 and the sentence of the rule. Press `in`: the sentence stays. Enter: a second commit of 204.7875.
  17. Case 11: a press on a unit button with the focus in another field moves the focus to that button.
  18. A live field: type 1.2, press the mouse on the group beside the buttons: 1200 is sent once and the live edit commits once. This file also runs the unit change of a live field, which GREEN rewrites.
- **Sweeps and fixtures in the same step:** `length-field-units-change.test.tsx`, "records no commit when focus leaves the field after a unit was picked over an edit", pins the defect: rename it and expect one commit of 2000. `Current`: "re-expresses a freshly typed value on a unit change without committing", "shows the new value when it changes after the unit was switched following a rejected entry", "shows the stored length, not the rounded one, in another unit" in `length-field-shown-text.test.tsx`, and all `length-field-*.test.tsx`, the live ones above all.
- **Implementer may touch:** `editor/plan/use-length-entry.ts`, `editor/plan/length-field.tsx`, one new module beside them for the pending length.
- **GREEN approach:** remove the flag. In a field that is not live, the mouse press on the unit area calls `preventDefault` when the input of this field has the focus. `changeUnit` writes the length again in the new unit and keeps `edited`; it holds the exact millimeters together with the text it wrote. While the text is still that one, both the next `changeUnit` and a commit take those millimeters, and a commit does so before it asks `showsValue`. When they equal `valueMm`, nothing is sent and the stored text is shown: a user who typed the shown text again and picked another unit changed nothing. Typing, a settled commit, a change of the unit system, and anything else that shows the stored value clear them; a refused commit keeps them with the text. Unreadable text falls back to the stored value and ends the edit; an emptied field with `onClear` stays empty and edited. A live field calls `live.leave()` and does not prevent the press.
- **Commits:** `test: keep a typed length through a unit change and a press beside the units`, `fix: store a typed length after the unit is changed or the unit area is pressed`.
- [ ] RED, GREEN, BLUE

### Cycle 5: The degree fields of the site take what is typed

- **Behavior:** decision 5, and decision 3 for the site. A minus sign can be typed first in "Longitude", a north bearing of 25 reads back as "25", and Enter leaves the focus in the field.
- **Kind:** red-green-blue. Hard. One cycle for two defects: both come from a number input that is controlled by a computed number.
- **Test files:** `editor/metadata/site-editor-typed-degrees.test.tsx` (new), `editor/shell/tool-rail-site-fields.test.tsx` (new; take the providers of `tool-rail.test.tsx`), `editor/metadata/coordinate-entry.test.ts` (new).
- **Public signatures:**

  ```ts
  // editor/metadata/coordinate-entry.ts (new)
  export const COORDINATE_HINT =
    'Enter degrees as a number, such as 41.5. South and west are negative.'
  /** The degrees of a typed coordinate, or undefined when the text is no plain decimal. */
  export function parseCoordinate(text: string): number | undefined
  // unchanged: SiteEditor({ site, units, dispatch })
  ```

  The three fields are text inputs with the labels "Latitude", "Longitude", and "North bearing (degrees)".

- **RED cases:**
  1. Type `-87.6` key by key into an emptied "Longitude": the text after each key is what was typed. Enter: one `setSiteLocation` with longitude -87.6 and the stored latitude.
  2. Type `-` and Tab: nothing is sent, the text stays, the input is marked invalid and described by `COORDINATE_HINT`.
  3. Then edit "Latitude" and press Enter: nothing is sent while "Longitude" is unreadable. Correct "Longitude" and press Enter: one command with both numbers.
  4. Empty "Latitude" and edit "Longitude": nothing is sent. The latitude is never 0 for that reason.
  5. A location off the globe shows `SITE_LOCATION_MESSAGE` as today.
  6. For bearings 25, 29, 57, 115, and 359: type it, Enter, and the field shows the same text; a `SiteEditor` mounted on the stored radians shows it too.
  7. `parseCoordinate`: "41.5", "-87.6", ".5", "-.5", " 41 ", "41." read; "", "-", ".", "4 1", "41N", "1e3" do not.
  8. In the tool rail with a live session: Enter in "Latitude", "Longitude", "North bearing (degrees)", and "Timezone" keeps the focus and the input element; undo shows the value from before in each.
  9. Tab through all fields with no edit sends nothing, and Enter over an unedited latitude of a site with no location sends nothing.
- **Sweeps and fixtures in the same step:** `site-editor.test.tsx` lines 24 to 38: `toHaveValue('42.36')`, `'-71.06'`, `'90'` as text. `site-editor.stories.tsx`: the same two in the play function. The composing test keeps its cases; check that its Enter follows an edit. `e2e/tests/environment-panel.spec.ts` uses `fill`, which works on a text input.
- **Implementer may touch:** `editor/metadata/site-editor.tsx`, new `editor/metadata/coordinate-entry.ts`, new `editor/metadata/site-text-field.tsx` with its story `editor/metadata/site-text-field.stories.tsx`; new `editor/plan/plain-decimal.ts`; `editor/plan/angle-field.tsx` (import only); `editor/shell/tool-rail.tsx`.
- **GREEN approach:** `SiteTextField` holds the text of latitude, longitude, and timezone through `useFollowingText`, shown with the design system's `Field` as "Ground level" beside it is. A location commit reads both texts, sends once when both are numbers and `isSiteLocation` allows them, and then settles both; otherwise the edits stay pending. North bearing is `AngleField` with its own label. Share the signed decimal pattern of `angle-field.tsx` through `plain-decimal.ts`. Remove `siteEditorKey` and its comment. `LabeledNumberInput` and `LabeledTextInput` go away. The story of `SiteTextField` shows a plain and a refused text and lands in the same commit; run `scripts/story-coverage/story-coverage.test.ts` in this cycle too.
- **Commits:** `test: type the coordinates and the north bearing of a site as text`, `fix: take a minus sign in the site coordinates and show the north bearing as typed`.
- [ ] RED, GREEN, BLUE

### Cycle 6: A decimal may start with its point

- **Behavior:** `.5` is a half in each length field and in the roof pitch fields (decision 2).
- **Kind:** red-green-blue.
- **Test files:** `core/units/parse-length-leading-point.test.ts` (new), `editor/elements/pitch-entry.test.ts`.
- **Public signatures:** `parseLength` (cycle 2); `isPitchNumber(text): boolean`, `parsePitch(text, units): number | null`, `parsePitchOrLevel(text, units): number | null`.
- **RED cases:**
  1. `.5` with `assumeUnit` m, cm, mm, ft, in: 500, 5, 0.5, 152.4, 12.7.
  2. `.5 m`, `.5m`, `-.5 m`, `.5'`, `.5 ft`, `.5"`, `6' .5"`, `6'-.5"`.
  3. `.`, `-.`, `3.`, `.5.5`, `. 5 m` throw. `3.` is half typed for a live field.
  4. `parsePitch('.5', 'imperial')` is 0.5 / 12, `parsePitchOrLevel('.0', 'imperial')` is 0, `isPitchNumber('.5')` is true, and `isPitchNumber('.')` and `isPitchNumber('6.')` are false.
- **Sweeps and fixtures in the same step:** none expected; grep the tests of `parse-length` and `pitch-entry` for `.5` in the refused lists.
- **Implementer may touch:** `core/units/parse-length.ts`, `editor/elements/pitch-entry.ts`.
- **GREEN approach:** one source text for an unsigned decimal, `(?:\d+(?:\.\d+)?|\.\d+)`, used by the three patterns of `parse-length.ts`. The pitch reader gets the same form.
- **Commits:** `test: read a decimal that starts with its point`, `fix: read .5 as a half in length and pitch fields`.
- [ ] RED, GREEN, BLUE

### Cycle 7: Escape gives back the stored value

- **Behavior:** decision 7, for the fields that apply at Enter or blur.
- **Kind:** red-green-blue. It comes before cycle 8, which needs a way out of an entry.
- **Test file:** `editor/plan/escape-restores-field.test.tsx` (new), one case in `editor/metadata/site-editor-typed-degrees.test.tsx`.
- **Public signatures:** `LengthField`, `AngleField`, `NameField`, `SiteEditor` as above.
- **RED cases**, for a `LengthField`, an `AngleField`, a `NameField`, and the latitude, longitude, and timezone of the site:
  1. Type another value and press Escape: the field shows the stored value and keeps the focus. Tab sends nothing.
  2. After a refused Enter, Escape takes the sentence and the mark away.
  3. An Escape inside a text composition changes nothing (`isComposing`).
  4. `LengthField`: type a value, press another unit, press Escape: the stored value in the new unit.
  5. An Escape with no edit sends nothing and changes nothing.
  6. A live length field still discards its edit.
- **Sweeps and fixtures in the same step:** `editor/plan/length-field-without-live-edit.test.tsx` and `editor/plan/angle-field-without-live-edit.test.tsx`, the first test of each, pin the opposite. Take the Escape step and "and keeps its text on Escape" out of them: the pause still sends nothing and keeps the text, and Enter still sends once. Cases 1 to 5 replace what they said about Escape. `Current`: `editor/elements/pitch-field-without-live-edit.test.tsx`, because the product uses only `LivePitchField` and this cycle does not touch `PitchField`.
- **Implementer may touch:** `editor/plan/use-length-entry.ts`, `editor/plan/angle-field.tsx`, `editor/plan/name-field.tsx`, `editor/metadata/site-text-field.tsx`.
- **GREEN approach:** each field has a function that shows the stored text and ends the edit (`showStored`, `settleOn(shown)`); call it on Escape after the `isComposingKey` check. Live handlers come last in the spread and stay as they are.
- **Commits:** `test: give back the stored value on Escape in an inspector field`, `fix: drop an entry that is not applied on Escape`.
- [ ] RED, GREEN, BLUE

### Cycle 8: A press on the plan applies the entry of the focused field first

- **Behavior:** decision 6. A name or a size typed for a piece is stored on that piece when the next one is placed.
- **Kind:** red-green-blue. Hard: order of events and of undo steps.
- **Test file:** `editor/plan/plan-press-applies-entry.test.tsx` (new). Mount `PlanView` and `Inspector` together in the providers of `plan-view-active-tool.test.tsx`, with `ShellProviders`, `planProbeElement`, and `planPointer` from `plan-pointer-test-support.ts`. Arm a piece with a small test component that calls `useFurniturePlacement().armItem(libraryItem())`.
- **Public signatures:** `PlanView()`, `Inspector()`, `useFurniturePlacement()`, `libraryItem(overrides?)` from `editor/library/library-test-support`, `planPointer(probed, activeFloor)`.
- **RED cases** (a press is `pointermove`, `pointerdown`, `pointerup` with no call of `blur`):
  1. Place a piece, type a name with no Enter, place the next piece: the first has the name, the second does not.
  2. The same with "Width" and with "Angle (deg)".
  3. Undo after case 1 removes the second piece and leaves the name; undo again gives the old name.
  4. Place a window, type "Width", place the next window: the first has the width.
  5. Under Select with a piece selected: type a name, press on another piece. The first has the name and the second is selected.
  6. Under Select: type a width for the selected piece and drag that piece by its middle. It has the new width and the new place.
  7. Type a name, press Escape, place the next piece: the first keeps its old name.
  8. A refused width (0) and a press: the press still places the next piece, and the first keeps its width.
  9. The focus on a button of the page stays there through a press with `fireEvent`: only a text entry is ended.
  10. Under Select with a window selected: type a wider "Width" with no Enter, press on one of its jamb handles where the plan still draws it, and drag. The other jamb stays where the typed width put it. Do it for each jamb. Undo gives the typed width, and undo again the width from before.

  Case 10 is the one that catches a drag of the element as it was drawn last. Case 6 cannot: the move of a piece sends only a position, which a typed width does not change.

- **Sweeps and fixtures in the same step:** none expected. Tests that press the plan with a focused field are in `editor/shell/`; run `editor/shell` and `editor/plan` once after the change. `Current`: `use-opening-resizing-live.test.tsx` and `drag-and-resize-opening-beside-a-bay.test.tsx`.
- **Implementer may touch:** `editor/plan/plan-view.tsx` (one import, one call), new `editor/plan/end-focused-entry.ts`, `editor/plan/use-opening-resizing.ts`.
- **GREEN approach:** a function that blurs `document.activeElement` when `isTextEntry` says it is one. Call it first in the canvas `onPointerDown` (in `useReportedPointer`), before `oneDragAtATime` sees the press. The blur reaches the field's own handler, so nothing new commits. In `use-opening-resizing.ts`, `grabJamb` takes the width and the position from the opening in `session.getProject()`, which it already reads as `model`, after `keptOnHostWall` with the walls of its floor, as `resolveMoveTarget` does for a move. `resolveResize` then works from those and not from `opening.width` and `opening.center` of the scene node, which only finds the handle and names the opening. A press on an opening that is gone from the project takes nothing. The other drags need no change: they send positions only, or read the session at the press. Do not add a delay.
- **Commits:** `test: apply a typed entry before a press on the plan acts`, `fix: store the entry of the focused field before a press on the plan`.
- [ ] RED, GREEN, BLUE

### Cycle 9: An empty room name is no name

- **Behavior:** decisions 8 and 9. Clearing a room's name leaves no empty record behind, and a stored empty record no longer takes a room from a named one.
- **Kind:** red-green-blue. Hard: stored data and the binding rule.
- **Test files:** `core/commands/room-empty-name.test.ts` (new, over `dispatcherFor`), `core/topology/room-records-empty-name.test.ts` (new), `core/model/room-name.test.ts` (new), one case in `core/export/svg/svg-plan-exporter.test.ts` or its room label test.
- **Public signatures:**

  ```ts
  // core/model/room-name.ts (new)
  /** The name of a room, or undefined when the text is empty or holds spaces only. */
  export function roomNameOf(name: string | undefined): string | undefined
  // exist
  setRoomName(target: RoomTarget, name: string)
  bindRoomRecords(rooms, records, facetHosts?): { recordByRoom: ReadonlyMap<number, string>; unbound: readonly string[] }
  // core/commands/testing/room-record-fixtures.ts: dispatcherFor, twoLoopsWithoutRecords, twoLoopsWithRecordHolding,
  // newRecordTarget, onlyRoomOn, loopFloor, drawPartition, GROUND_FLOOR_ID, PARLOR_RECORD_ID
  ```

- **RED cases:**
  1. A room with no record, `setRoomName(target, '')`: the outcome is `unchanged` and there is no record. The same with `'   '`.
  2. A record with only a name, cleared: the record is gone; undo brings it back.
  3. A record with a name and a purpose, name cleared: its `name` is undefined, and the purpose is kept.
  4. A stored record `{ name: '', purpose: 'kitchen' }`, purpose cleared: the record is gone.
  5. A room divided by a partition; the west part gets and loses a name, the east part is "Kitchen". Remove the partition: the room is "Kitchen". Do it with the west part larger, and with the west record first.
  6. A document that already holds an empty record for the west part (`name: ''`, nothing else) and "Kitchen" for the east part: after the partition is removed the room is "Kitchen", and the empty record is still in the list, unbound.
  7. `bindRoomRecords`: a record that holds only an empty name loses to one with a name that matches fewer faces, and to one that matches by its anchor only. It still binds when no other record wants the room.
  8. `bindRoomRecords`: a record with no field at all, one with `name: undefined` and nothing else, and one with `{ name: '', ceilingHeight: 2700 }` keep their place in the order.
  9. A room whose record holds `name: ''` has no name in the scene graph, and the SVG export writes its area alone.
  10. `roomNameOf(' Pantry ')` is `' Pantry '`: a name is stored as typed.
- **Sweeps and fixtures in the same step:** none expected; grep `name: ''` in the room fixtures. `Current`: `room-records.test.ts`, "prefers the earlier record when two records tie", and `tests/format/room-records-*.test.ts`.
- **Implementer may touch:** new `core/model/room-name.ts`, `core/index.ts` if it is needed outside, `core/commands/handlers/room-commands.ts`, `core/topology/room-records.ts`, `core/topology/rooms.ts`.
- **GREEN approach:** the handler patches `roomNameOf(params.name)`, and `holdsAnyField` reads the name through it. `bindRoomRecords` runs its present steps over the other records first, then over the records that hold only an empty name, on the rooms that are left. Such a record has a string with no text as its `name` and no other field with a value; the key alone is no sign of it. `unbound` stays in input order. `mergeOverride` sets a name only when `roomNameOf` gives one, which corrects the plan label and the export at once.
- **Commits:** `test: read an empty room name as no name`, `fix: keep an empty room name from taking the room of a named record`.
- [ ] RED, GREEN, BLUE

### Cycle 10: Clearing an empty field changes nothing

- **Behavior:** decision 10. No undo step appears, and redo stays.
- **Kind:** red-green-blue.
- **Test files:** `core/commands/clear-empty-field.test.ts` (new, over `dispatcherFor`), `core/commands/dispatch-unchanged.test.ts`.
- **Public signatures:** `dispatcher.dispatch(command)` gives `{ status: 'unchanged' }`; `history()`, `canUndo()`, `canRedo()`; `setRoomPurpose`, `setRoomSubPurpose`, `setRoomPeriod`, `setRoomStyle`, `setRoomCeilingHeight`, each `(target, value | undefined)`; `setRoomName(target, name: string)`.
- **RED cases:**
  1. A record that holds only a name; clear each of the five fields: `unchanged`, no history entry, and the record has no new key.
  2. Rename the room, undo, clear its purpose: `canRedo()` is true and redo gives the new name.
  3. Clearing a field that has a value is still one step.
  4. On the shelf of `dispatch-unchanged.test.ts`: a handler that replaces a record by the same record plus a key with undefined is `unchanged`; one that turns `[]` into `[undefined]` is not; one that turns `{ a: 1 }` into `{ b: 1 }` is not; nor is one that turns `{ a: undefined }` into `{ a: 1 }`.
  5. A record that holds only a purpose: `setRoomName(target, '')` and `setRoomName(target, '  ')` are `unchanged`, add no history entry, and keep redo. A user gets there by typing a letter into an empty "Name", deleting it, and pressing Enter.
- **Sweeps and fixtures in the same step:** none expected; grep tests of `core/commands` for an applied outcome of a clear on an empty field.
- **Implementer may touch:** `core/commands/same-content.ts`.
- **GREEN approach:** compare records over the keys that have a value other than undefined on either side; compare lists by length and item. `sameFields` keeps its signature, since `floor-changes.ts` uses it for floors.
- **Commits:** `test: leave the undo history alone when an empty field is cleared`, `fix: take a key with no value for an absent key when a dispatch is compared`.
- [ ] RED, GREEN, BLUE

---

## After the cycles

The coordinator does this part. `test(e2e):` commits are exempt from the commit-sequence audit.

- **Browser journeys**, against a fresh `pnpm build` on a port of its own:
  1. `e2e/tests/environment-panel.spec.ts` or a new spec beside it: type `-87.6` into "Longitude" with `pressSequentially` in each browser project, press Enter, reload, and read it back. Do the same with a southern latitude.
  2. A new journey: place a library piece, type a name with no Enter, place the next one, select the first, and read the name. This is the only check of the real order of `pointerdown` and blur.
  3. Extend `e2e/tests/furniture-inspector-focus.spec.ts`: type a name, press Enter and Backspace, and the piece is still there. The same for "Width" of a window with `cm` picked.
  4. Press beside the unit buttons after typing a length, then click elsewhere: the length is stored. Run it in WebKit too, where a button takes no focus from a click.
- **Story pictures expected to move** (linux, through the refresh workflow): `Editor/SiteEditor`, both stories, because the three degree fields and "Timezone" take the look of "Ground level"; stories of the tool rail or the whole shell that show the Site section. The stories of `NameField` and `SiteTextField` are new and need their first pictures. Furniture, opening, room, and wall inspector stories must not move. A picture outside this list needs an explanation before it is committed.
- **Issues:** check #1684 against cycle 5, and close it only if nothing of it is left. #1761 stays open.
- **When `feat/give-a-room-its-own-finish` has landed:** a name typed for a room with no record must keep the focus after Enter. Add that case to `inspector-keeps-field.test.tsx` in the branch that lands second, and take the first known limit out of ADR-0319.

## Open questions and their defaults

1. Furniture angles stored in radians by the defect are not changed. Default: the user types them again (decision 1).
2. The arrow keys no longer step the site degrees. Default: accept, as in all other fields.
3. A unit change leaves an edit pending and does not store it. Default: store at Enter or blur.
4. Escape in fields that are not live is new. Default: add it, because a press on the plan now applies the entry.
5. An empty stored record is left in the file when it is opened. Default: leave it, since it does no harm once it binds last.
6. `6'-8` with no inch mark is refused. Default: refuse, as ADR-0294 asks for half-typed text.
